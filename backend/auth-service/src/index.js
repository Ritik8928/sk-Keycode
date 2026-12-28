const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { z } = require('zod');

const { getConnectionStatus, requireDbMiddleware, startServiceWithDb, withTransaction } = require('../../shared/db');
const { isValidRecordId, isDuplicateEntryError } = require('../../shared/repositories/common');
const userRepo = require('../../shared/repositories/userRepo');
const sessionRepo = require('../../shared/repositories/sessionRepo');
const activityRepo = require('../../shared/repositories/activityRepo');
const notificationRepo = require('../../shared/repositories/notificationRepo');
const submissionRepo = require('../../shared/repositories/submissionRepo');
const portfolioRepo = require('../../shared/repositories/portfolioRepo');
const dashboardRepo = require('../../shared/repositories/dashboardRepo');
const {
  authenticateToken,
  optionalAuth,
  requireAdmin,
  isOwnerOrAdmin,
  createSessionForUser,
  revokeSessionFromRequest,
  hashResetToken,
  cookieParser,
} = require('../../shared/authMiddleware');
const {
  ensureDefaultCourses,
  generateNextRegistrationId,
  generateNextOfficialStudentId,
  buildComposedUser,
  loadFullUserByObjectId,
  ensureCompanionDocs,
} = require('../../shared/studentServiceHelpers');
const {
  createAnnouncementNotification,
  buildNotificationFilterForUser,
  serializeNotification,
} = require('../../shared/notificationHelpers');
const { sendBrevoEmail, maskEmail, escapeHtml } = require('../../shared/brevoMailer');

const app = express();
const PORT = process.env.PORT || 4001;

app.set('trust proxy', 1);
app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)
      : true,
    credentials: true,
  })
);
app.use(morgan('dev'));
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));

app.use(requireDbMiddleware);

// Clean sliding-window rate limiter for login and password-recovery endpoints
const rateBuckets = new Map();
function createRateLimiter({ windowMs = 15 * 60 * 1000, maxPerTarget = 12, maxPerIp = 50, keyPrefix, targetFn, message }) {
  return (req, res, next) => {
    const now = Date.now();
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets.entries()) {
        if (v.resetAt <= now) rateBuckets.delete(k);
      }
    }
    const ip = String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
    const targetVal = targetFn ? String(targetFn(req) || '').toLowerCase().trim() : '';
    const keys = [`${keyPrefix}:ip:${ip}`];
    if (targetVal) keys.push(`${keyPrefix}:target:${ip}:${targetVal}`);

    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const limit = i === 0 ? maxPerIp : maxPerTarget;
      let bucket = rateBuckets.get(k);
      if (!bucket || bucket.resetAt <= now) {
        bucket = { count: 0, resetAt: now + windowMs };
        rateBuckets.set(k, bucket);
      }
      bucket.count += 1;
      const remaining = Math.max(0, limit - bucket.count);
      res.setHeader('X-RateLimit-Limit', String(limit));
      res.setHeader('X-RateLimit-Remaining', String(remaining));
      if (bucket.count > limit) {
        const retrySec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
        res.setHeader('Retry-After', String(retrySec));
        return res.status(429).json({ error: message || 'Too many attempts. Please wait and try again later.' });
      }
    }
    return next();
  };
}

const loginRateLimiter = createRateLimiter({
  keyPrefix: 'login',
  windowMs: 15 * 60 * 1000,
  maxPerTarget: 10,
  maxPerIp: 60,
  targetFn: (req) => req.body?.identifier || req.body?.email || 'anon',
  message: 'Too many login attempts. Please wait 15 minutes before trying again.',
});

const forgotPwRateLimiter = createRateLimiter({
  keyPrefix: 'forgot_pw',
  windowMs: 15 * 60 * 1000,
  maxPerTarget: 5,
  maxPerIp: 30,
  targetFn: (req) => req.body?.email || req.body?.identifier || 'anon',
  message: 'Too many password recovery attempts. Please wait 15 minutes before trying again.',
});

const registerRateLimiter = createRateLimiter({
  keyPrefix: 'register',
  windowMs: 15 * 60 * 1000,
  maxPerTarget: 8,
  maxPerIp: 25,
  targetFn: (req) => req.body?.email || 'anon',
  message: 'Too many signup verification attempts. Please wait 15 minutes before trying again.',
});

function validateStrongAdminPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8 || pw.length > 128) {
    return 'Password must be between 8 and 128 characters.';
  }
  if (!/[A-Z]/.test(pw) || !/[a-z]/.test(pw) || !/[0-9]/.test(pw)) {
    return 'Password must contain uppercase, lowercase, and numeric characters.';
  }
  return null;
}

function resolveSafeFrontendOrigin(candidateOrigin, req) {
  const defaultOrigin = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/$/, '');
  const allowed = new Set(
    [
      defaultOrigin,
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : []),
    ]
      .map((s) => String(s || '').trim().replace(/\/$/, ''))
      .filter(Boolean)
  );
  const raw = String(candidateOrigin || req?.headers?.origin || '').trim().replace(/\/$/, '');
  if (raw && allowed.has(raw)) return raw;
  return defaultOrigin;
}

function normalizePhone(rawPhone) {
  if (!rawPhone) return null;
  const digits = String(rawPhone).replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits;
}

function getAdminConfig() {
  return {
    fixedAdminUserId: (process.env.ADMIN_USER_ID || 'AdminSK4679').trim(),
    verifiedAdminEmail: (process.env.ADMIN_EMAIL || 'skclassess1@gmail.com').toLowerCase().trim(),
    initialPassword: (process.env.ADMIN_INITIAL_PASSWORD || '').trim(),
  };
}

const registerSchema = z
  .object({
    firstName: z.string().trim().max(50).optional().nullable(),
    middleName: z.string().trim().max(50).optional().nullable(),
    lastName: z.string().trim().max(50).optional().nullable(),
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
    email: z.string().trim().email('Invalid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters').max(128),
    confirmPassword: z.string().optional(),
    course: z.string().optional(),
    batchTiming: z.string().optional(),
    phone: z.string().optional().nullable(),
    whatsapp: z.string().optional().nullable(),
    city: z.string().optional().nullable(),
    state: z.string().optional().nullable(),
    pincode: z.string().optional().nullable(),
    address: z.string().optional().nullable(),
    fatherName: z.string().optional().nullable(),
    motherName: z.string().optional().nullable(),
    dob: z.string().optional().nullable(),
    gender: z.string().optional().nullable(),
    education: z.string().optional().nullable(),
    source: z.string().optional().nullable(),
    admissionMessage: z.string().optional().nullable(),
    applicationId: z.string().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.confirmPassword !== undefined && data.confirmPassword !== data.password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Passwords do not match',
        path: ['confirmPassword'],
      });
    }
    if (data.dob) {
      const dobDate = new Date(data.dob);
      if (Number.isNaN(dobDate.getTime()) || dobDate > new Date()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Please enter a valid date of birth',
          path: ['dob'],
        });
      }
    }
  });

function validatePublicRegistrationPayload(d) {
  const normalizedPhone = normalizePhone(d.phone);
  if (!d.phone || !normalizedPhone || normalizedPhone.length < 10 || normalizedPhone.length > 15) {
    return 'Please enter a valid 10-digit mobile number';
  }
  if (d.dob !== undefined && d.dob !== null && String(d.dob).trim() !== '') {
    const dobDate = new Date(d.dob);
    if (Number.isNaN(dobDate.getTime()) || dobDate > new Date()) {
      return 'Please enter a valid date of birth';
    }
  }
  return null;
}

const loginSchema = z.object({
  identifier: z.string().min(1, 'Email or User ID is required').optional(),
  email: z.string().optional(),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
  loginType: z.enum(['STUDENT', 'ADMIN']).optional(),
});

const googleAuthSchema = z.object({
  credential: z.string().min(10).optional(),
  accessToken: z.string().min(10).optional(),
  course: z.string().optional(),
  batchTiming: z.string().optional(),
  city: z.string().optional(),
});

const projectSchema = z.object({
  title: z.string().min(2, 'Project title is required').max(120),
  description: z.string().min(8, 'Description must be at least 8 characters').max(1200),
  techStack: z.string().min(2, 'Tech stack is required').max(250),
  repoUrl: z.string().optional().nullable(),
  liveUrl: z.string().optional().nullable(),
});

const certificateItemSchema = z.object({
  title: z.string().min(2).max(160),
  issuer: z.string().max(160).optional().default('SK Classes'),
  issueDate: z.string().max(60).optional().default(''),
  credentialUrl: z.string().max(400).optional().default(''),
});

const educationItemSchema = z.object({
  degree: z.string().min(2).max(160),
  institution: z.string().max(200).optional().default(''),
  year: z.string().max(40).optional().default(''),
  grade: z.string().max(60).optional().default(''),
});

const portfolioUpdateSchema = z.object({
  profilePhoto: z.string().max(600000).optional(),
  headline: z.string().max(180).optional(),
  bio: z.string().max(2000).optional(),
  portfolioDescription: z.string().max(2000).optional(),
  skills: z.array(z.string().max(60)).max(30).optional(),
  programmingLanguages: z.array(z.string().max(60)).max(30).optional(),
  certificates: z.array(certificateItemSchema).max(25).optional(),
  educationDetails: z.array(educationItemSchema).max(15).optional(),
  githubUrl: z.string().max(300).optional().nullable(),
  linkedinUrl: z.string().max(300).optional().nullable(),
  websiteUrl: z.string().max(300).optional().nullable(),
  phone: z.string().max(30).optional().nullable(),
  whatsapp: z.string().max(30).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  state: z.string().max(100).optional().nullable(),
});

async function ensureDedicatedAdminAccount() {
  const { fixedAdminUserId, verifiedAdminEmail, initialPassword } = getAdminConfig();
  let adminDoc = await userRepo.findAdminAccount(fixedAdminUserId);

  if (!adminDoc) {
    const seedPw = initialPassword || crypto.randomBytes(24).toString('hex');
    const adminHash = await bcrypt.hash(seedPw, 12);
    adminDoc = await userRepo.createUser({
      studentId: fixedAdminUserId,
      adminUserId: fixedAdminUserId,
      name: 'Prof. Sahil Ibrahim Khan',
      email: verifiedAdminEmail,
      passwordHash: adminHash,
      authProvider: 'local',
      hasPassword: true,
      role: 'ADMIN',
      status: 'ACTIVE',
    });
  } else {
    const updates = {};
    const isLegacyAdmin = adminDoc.studentId === 'ADM-2026-00001' || !adminDoc.adminUserId;
    if (adminDoc.studentId !== fixedAdminUserId) updates.studentId = fixedAdminUserId;
    if (adminDoc.adminUserId !== fixedAdminUserId) updates.adminUserId = fixedAdminUserId;
    if (adminDoc.email !== verifiedAdminEmail) {
      const clash = await userRepo.existsEmail(verifiedAdminEmail, adminDoc.id);
      if (!clash) updates.email = verifiedAdminEmail;
    }
    if (isLegacyAdmin && !adminDoc.passwordChangedAt && initialPassword) {
      updates.passwordHash = await bcrypt.hash(initialPassword, 12);
      updates.hasPassword = true;
    }
    if (Object.keys(updates).length > 0) {
      adminDoc = await userRepo.updateUserById(adminDoc.id, updates);
      await portfolioRepo.updatePortfolioAndProfileTx(adminDoc.id, {
        profileUpdates: { studentId: adminDoc.studentId, email: adminDoc.email },
        portfolioUpdates: { studentId: adminDoc.studentId, email: adminDoc.email },
      });
    }
  }

  await ensureCompanionDocs(adminDoc, {
    course: 'Institute Administration',
    batchTiming: 'All Batches',
    city: 'Navi Mumbai',
    state: 'Maharashtra',
    headline: 'Founder & Professor @ SK Classes',
    bio: 'Managing admissions, student personal IDs, and student portfolios at SK Classes.',
    skills: ['C++', 'Java', 'Python', 'System Design'],
    programmingLanguages: ['C++', 'Java', 'Python', 'TypeScript'],
  });
}

function shouldSeedDemoAccounts() {
  const nodeEnv = String(process.env.NODE_ENV || '').trim().toLowerCase();
  if (nodeEnv === 'production') {
    return false;
  }
  const disableRaw = String(process.env.DISABLE_DEMO_SEED || '').trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(disableRaw)) {
    return false;
  }
  return true;
}

async function seedDefaultAccountsIfEmpty() {
  await ensureDefaultCourses();
  await ensureDedicatedAdminAccount();
  const studentCount = await userRepo.countStudents();
  if (studentCount > 0) {
    return { seededDemoAccounts: false, reason: 'existing_students' };
  }

  if (!shouldSeedDemoAccounts()) {
    const nodeEnv = String(process.env.NODE_ENV || '').trim().toLowerCase();
    const reason = nodeEnv === 'production' ? 'production_mode' : 'disabled_by_env';
    console.warn(
      `[auth-service] Demo student seeding skipped (${reason}): database has 0 student accounts, and demo accounts will never be auto-created in production.`
    );
    return { seededDemoAccounts: false, reason };
  }

  const studentHash = await bcrypt.hash('Student@123', 12);

  await withTransaction(async (conn) => {
    const aarav = await userRepo.createUser(
      {
        studentId: 'SKS-0001-2026',
        officialStudentId: 'SKS-0001-2026',
        isSelfRegistered: false,
        isOfficialStudent: true,
        officialRegisteredAt: new Date(),
        firstName: 'Aarav',
        lastName: 'Sharma',
        name: 'Aarav Sharma',
        email: 'aarav@skclasses.com',
        passwordHash: studentHash,
        role: 'STUDENT',
        status: 'ACTIVE',
      },
      conn
    );
    await ensureCompanionDocs(
      aarav,
      {
        applicationId: 'APP00001',
        officialStudentId: 'SKS-0001-2026',
        firstName: 'Aarav',
        lastName: 'Sharma',
        fatherName: 'Rajesh Sharma',
        motherName: 'Sunita Sharma',
        dob: '2004-05-14',
        gender: 'Male',
        phone: '9876543210',
        whatsapp: '9876543210',
        address: '101 Vidya Bhavan Road, Shivajinagar',
        city: 'Pune',
        state: 'Maharashtra',
        pincode: '411005',
        course: 'Full Stack',
        batchTiming: 'Evening',
        education: 'Graduate',
        source: 'Google',
        headline: 'Full Stack & DSA Student @ SK Classes',
        bio: 'Enrolled in Full Stack Evening Batch at SK Classes.',
        skills: ['TypeScript', 'React.js', 'Node.js', 'DSA', 'SQL'],
        programmingLanguages: ['JavaScript', 'TypeScript', 'Python', 'C++'],
        githubUrl: 'https://github.com/aarav-sk',
        linkedinUrl: 'https://linkedin.com/in/aarav-sk',
      },
      conn
    );

    const riya = await userRepo.createUser(
      {
        studentId: 'SKS-0002-2026',
        officialStudentId: 'SKS-0002-2026',
        isSelfRegistered: false,
        isOfficialStudent: true,
        officialRegisteredAt: new Date(),
        firstName: 'Riya',
        lastName: 'Verma',
        name: 'Riya Verma',
        email: 'riya@skclasses.com',
        passwordHash: studentHash,
        role: 'STUDENT',
        status: 'ACTIVE',
      },
      conn
    );
    await ensureCompanionDocs(
      riya,
      {
        applicationId: 'APP00002',
        officialStudentId: 'SKS-0002-2026',
        firstName: 'Riya',
        lastName: 'Verma',
        fatherName: 'Suresh Verma',
        motherName: 'Meena Verma',
        dob: '2004-06-15',
        gender: 'Female',
        phone: '9822334455',
        whatsapp: '9822334455',
        address: '42 MG Road, Bandra West',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400050',
        course: 'Python & Machine Learning',
        batchTiming: 'Morning',
        education: 'Graduate',
        source: 'Friend',
        headline: 'Python & ML Scholar @ SK Classes',
        bio: 'Enrolled in Python & Machine Learning Morning Batch at SK Classes.',
        skills: ['Python', 'Machine Learning', 'Data Science', 'SQL', 'MongoDB'],
        programmingLanguages: ['Python', 'SQL'],
        githubUrl: 'https://github.com/riya-ml',
      },
      conn
    );
  });

  return { seededDemoAccounts: true, reason: 'development_empty_db' };
}

function splitNameParts(fullName, explicit = {}) {
  const cleanFull = String(fullName || '').trim();
  const tokens = cleanFull.split(/\s+/).filter(Boolean);
  const firstName =
    (explicit.firstName && String(explicit.firstName).trim()) || tokens[0] || cleanFull;
  const lastName =
    (explicit.lastName && String(explicit.lastName).trim()) ||
    (tokens.length > 1 ? tokens[tokens.length - 1] : null);
  const middleName =
    (explicit.middleName && String(explicit.middleName).trim()) ||
    (tokens.length > 2 ? tokens.slice(1, -1).join(' ') : null);
  return { firstName, middleName, lastName };
}

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'auth-service',
    port: PORT,
    database: getConnectionStatus(),
  });
});

async function createRegisteredStudentAccount(d, req, res) {
  const normalizedEmail = d.email.toLowerCase().trim();
  const normalizedPhone = normalizePhone(d.phone);
  const normalizedWhatsapp = normalizePhone(d.whatsapp) || normalizedPhone;
  const passwordHash = await bcrypt.hash(d.password, 12);
  const chosenCourse = d.course || null;
  const { firstName, middleName, lastName } = splitNameParts(d.name, d);

  let userDoc = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      userDoc = await withTransaction(async (conn) => {
        const registrationId = await generateNextRegistrationId(conn);
        const created = await userRepo.createUser(
          {
            studentId: registrationId,
            registrationId,
            officialStudentId: null,
            isSelfRegistered: true,
            isOfficialStudent: false,
            firstName,
            middleName,
            lastName,
            name: d.name.trim(),
            email: normalizedEmail,
            passwordHash,
            authProvider: 'local',
            hasPassword: true,
            role: 'STUDENT',
            status: 'ACTIVE',
            lastLoginAt: new Date(),
          },
          conn
        );

        await ensureCompanionDocs(
          created,
          {
            registrationId: created.registrationId,
            firstName,
            middleName,
            lastName,
            applicationId: d.applicationId || null,
            fatherName: d.fatherName || null,
            motherName: d.motherName || null,
            dob: d.dob || null,
            gender: d.gender || null,
            phone: normalizedPhone,
            whatsapp: normalizedWhatsapp,
            address: d.address || null,
            city: d.city || null,
            state: d.state || null,
            pincode: d.pincode || null,
            course: chosenCourse,
            batchTiming: d.batchTiming || null,
            education: d.education || null,
            source: d.source || null,
            admissionMessage: d.admissionMessage || null,
          },
          conn
        );

        await activityRepo.createActivity(
          {
            type: 'STUDENT_REGISTERED',
            description: `${created.name} created a user account (${created.registrationId})`,
            relatedRecordId: created.id,
            actorUserId: created.id,
            actorRole: 'STUDENT',
          },
          conn
        );

        return created;
      });
      break;
    } catch (err) {
      if (isDuplicateEntryError(err) && !String(err.message || '').includes('uq_users_email') && attempt < 4) {
        continue;
      }
      throw err;
    }
  }

  const token = await createSessionForUser(userDoc, req, res);
  const fullUser = await loadFullUserByObjectId(userDoc.id);
  return { token, user: fullUser };
}

async function checkRegistrationDuplicates(d) {
  const normalizedEmail = d.email.toLowerCase().trim();
  const existingEmail = await userRepo.findByEmail(normalizedEmail);
  if (existingEmail) {
    return { status: 409, error: 'An account with this email already exists' };
  }
  const normalizedPhone = normalizePhone(d.phone);
  if (d.phone && (!normalizedPhone || normalizedPhone.length < 10 || normalizedPhone.length > 15)) {
    return { status: 400, error: 'Please enter a valid 10-digit mobile number' };
  }
  if (normalizedPhone) {
    const phoneUsed = await userRepo.existsPhone(normalizedPhone);
    if (phoneUsed) {
      return { status: 409, error: 'An account with this mobile number already exists' };
    }
  }
  return null;
}

app.post('/api/auth/register/send-otp', registerRateLimiter, async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message, issues: parsed.error.issues });
    }
    const d = parsed.data;
    const publicErr = validatePublicRegistrationPayload(d);
    if (publicErr) {
      return res.status(400).json({ error: publicErr });
    }
    const normalizedEmail = d.email.toLowerCase().trim();

    const dupErr = await checkRegistrationDuplicates(d);
    if (dupErr) {
      return res.status(dupErr.status).json({ error: dupErr.error });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = hashResetToken(otp);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await sessionRepo.upsertSignupVerification({ email: normalizedEmail, otpHash, expiresAt });

    const emailResult = await sendBrevoEmail({
      toEmail: normalizedEmail,
      toName: d.name.trim(),
      subject: `${otp} is your SK Classes Sign-Up Verification OTP`,
      htmlContent: `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 8px;">SK Classes — Verify Your Email</h2>
          <p style="color:#475569;font-size:14px;">Welcome <strong>${escapeHtml(d.name.trim())}</strong>!</p>
          <p style="color:#475569;font-size:14px;">Enter the 6-digit OTP below to verify your email address and activate your personal SK Classes Student ID:</p>
          <div style="margin:20px 0;padding:16px;text-align:center;background:#0f172a;color:#ffffff;font-size:28px;font-weight:700;letter-spacing:8px;border-radius:10px;">
            ${otp}
          </div>
          <p style="color:#64748b;font-size:12px;">This OTP expires in 15 minutes.</p>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:18px 0;" />
          <p style="color:#64748b;font-size:12px;margin:0;">SK Classes &bull; Prof. Sahil Ibrahim Khan &bull; Patel Mohalla, Near Jama Masjid, Panvel, Navi Mumbai</p>
        </div>
      `,
      textContent: `Welcome ${d.name.trim()}! Your SK Classes Sign-Up verification OTP is ${otp}. Valid for 15 minutes.`,
    });

    const isProd = process.env.NODE_ENV === 'production';
    const payload = {
      sent: true,
      emailSent: Boolean(emailResult.sent),
      maskedEmail: maskEmail(normalizedEmail),
      message: emailResult.sent
        ? `Verification OTP sent to ${maskEmail(normalizedEmail)}.`
        : 'Verification OTP generated. Authorize server IP in Brevo to enable live email delivery.',
    };
    if (!emailResult.sent && emailResult.reason) {
      payload.emailNotice = emailResult.reason;
    }
    if (!isProd && !emailResult.sent) {
      payload.devOtp = otp;
    }
    return res.json(payload);
  } catch (err) {
    console.error('Register send-otp error:', err);
    return res.status(500).json({ error: 'Could not send verification OTP' });
  }
});

app.post('/api/auth/register/verify-otp', registerRateLimiter, async (req, res) => {
  try {
    const otp = String(req.body?.otp || '').trim();
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ error: 'Please enter the 6-digit verification OTP' });
    }
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message, issues: parsed.error.issues });
    }
    const d = parsed.data;
    const publicErr = validatePublicRegistrationPayload(d);
    if (publicErr) {
      return res.status(400).json({ error: publicErr });
    }
    const normalizedEmail = d.email.toLowerCase().trim();

    const dupErr = await checkRegistrationDuplicates(d);
    if (dupErr) {
      return res.status(dupErr.status).json({ error: dupErr.error });
    }

    const verDoc = await sessionRepo.findSignupVerificationByEmail(normalizedEmail);
    if (!verDoc || new Date(verDoc.expiresAt) <= new Date()) {
      return res.status(400).json({ error: 'Verification OTP expired or not found. Please request a new OTP.' });
    }
    if ((verDoc.attempts || 0) >= 5) {
      return res.status(429).json({ error: 'Too many invalid OTP attempts. Please request a new OTP.' });
    }

    if (hashResetToken(otp) !== verDoc.otpHash) {
      await sessionRepo.incrementSignupVerificationAttempts(verDoc.id);
      return res.status(400).json({ error: 'Incorrect verification OTP. Please check your email and try again.' });
    }

    await sessionRepo.deleteSignupVerificationById(verDoc.id);
    const result = await createRegisteredStudentAccount(d, req, res);
    return res.status(201).json({ ...result, emailVerified: true });
  } catch (err) {
    console.error('Register verify-otp error:', err);
    if (isDuplicateEntryError(err) && String(err.message || '').includes('uq_users_email')) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    return res.status(500).json({ error: 'Failed to verify OTP and complete sign up' });
  }
});

app.post('/api/auth/register', async (_req, res) => {
  return res.status(400).json({
    error: 'Email OTP verification is required to create a student account. Please complete signup via /auth/register.',
  });
});

app.post('/api/auth/login', loginRateLimiter, async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const rawId = (parsed.data.identifier || parsed.data.email || '').trim();
    const loginType = parsed.data.loginType;
    if (!rawId) {
      return res.status(400).json({ error: 'Email or User ID is required' });
    }

    const user = await userRepo.findByLoginIdentifier(rawId, { loginType });
    if (loginType === 'STUDENT' && user && user.role === 'ADMIN') {
      return res.status(403).json({ error: 'Please use the Admin Login option to sign in as administrator.' });
    }

    if (!user) {
      return res.status(401).json({
        error: loginType === 'ADMIN' ? 'Invalid Admin User ID or password' : 'Invalid credentials',
      });
    }
    if (user.status !== 'ACTIVE') {
      return res.status(403).json({
        error: `Your account is ${user.status.toLowerCase()}. Please contact SK Classes Admin.`,
      });
    }
    if (user.hasPassword === false) {
      return res.status(401).json({
        error: 'This account uses Google Sign-In. Please sign in with Google and set a password first.',
      });
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    await userRepo.updateUserById(user.id, { lastLoginAt: new Date() });
    await ensureCompanionDocs(user);

    const token = await createSessionForUser(user, req, res, { rememberMe: Boolean(parsed.data.rememberMe) });
    const fullUser = await loadFullUserByObjectId(user.id);
    return res.json({ token, user: fullUser });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Login failed' });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  try {
    await revokeSessionFromRequest(req, res);
    return res.json({ loggedOut: true });
  } catch (err) {
    console.error('Logout error:', err);
    return res.json({ loggedOut: true });
  }
});

app.post('/api/auth/forgot-password', forgotPwRateLimiter, async (req, res) => {
  try {
    const rawId = String(req.body?.identifier || req.body?.email || '').trim();
    if (!rawId) {
      return res.status(400).json({ error: 'Email or Student ID is required' });
    }

    const user = await userRepo.findByLoginIdentifier(rawId);

    if (user && user.role === 'ADMIN') {
      return res.status(403).json({
        error: 'Admin password recovery is only available through the Admin Forgot Password option.',
      });
    }

    const genericMessage =
      'If a matching SK KeyCode student account exists, a 6-digit OTP has been sent to the registered email.';

    if (!user || user.status !== 'ACTIVE') {
      return res.json({ message: genericMessage, emailSent: false });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const rawToken = crypto.randomBytes(32).toString('hex');
    const otpHash = hashResetToken(otp);
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await withTransaction(async (conn) => {
      await sessionRepo.deleteUnusedPasswordResetTokens(user.id, {}, conn);
      await sessionRepo.createPasswordResetToken(
        {
          tokenHash,
          otpHash,
          purpose: 'STUDENT_OTP',
          attempts: 0,
          userId: user.id,
          expiresAt,
        },
        conn
      );
    });

    const emailResult = await sendBrevoEmail({
      toEmail: user.email,
      toName: user.name,
      subject: `${otp} is your SK Classes password reset OTP`,
      htmlContent: `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 8px;">SK Classes — Password Reset OTP</h2>
          <p style="color:#475569;font-size:14px;">Hi <strong>${escapeHtml(user.name)}</strong> (${escapeHtml(user.studentId)}),</p>
          <p style="color:#475569;font-size:14px;">Use the 6-digit verification code below to reset your SK KeyCode password and access your account:</p>
          <div style="margin:20px 0;padding:16px;text-align:center;background:#0f172a;color:#ffffff;font-size:28px;font-weight:700;letter-spacing:8px;border-radius:10px;">
            ${otp}
          </div>
          <p style="color:#64748b;font-size:12px;">This OTP expires in 15 minutes. If you did not request a password reset, please ignore this email.</p>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:18px 0;" />
          <p style="color:#64748b;font-size:12px;margin:0;">SK Classes &bull; Prof. Sahil Ibrahim Khan &bull; Patel Mohalla, Near Jama Masjid, Panvel, Navi Mumbai</p>
        </div>
      `,
      textContent: `Hi ${user.name} (${user.studentId}), your SK Classes password reset OTP is ${otp}. Valid for 15 minutes.`,
    });

    const isProd = process.env.NODE_ENV === 'production';
    const responsePayload = {
      message: genericMessage,
      maskedEmail: maskEmail(user.email),
      emailSent: Boolean(emailResult.sent),
    };
    if (!emailResult.sent && emailResult.reason) {
      responsePayload.emailNotice = emailResult.reason;
    }
    if (!isProd) {
      responsePayload.devResetToken = rawToken;
      responsePayload.devResetUrl = `/auth/reset-password?token=${rawToken}`;
      if (!emailResult.sent) {
        responsePayload.devOtp = otp;
      }
    }

    return res.json(responsePayload);
  } catch (err) {
    console.error('Forgot password error:', err);
    return res.status(500).json({ error: 'Could not process password reset request' });
  }
});

app.post('/api/auth/verify-otp', forgotPwRateLimiter, async (req, res) => {
  try {
    const rawId = String(req.body?.identifier || req.body?.email || '').trim();
    const otp = String(req.body?.otp || '').trim();

    if (!rawId || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ error: 'Valid Email/Student ID and 6-digit OTP are required' });
    }

    const user = rawId.includes('@')
      ? await userRepo.findByEmail(rawId)
      : await userRepo.findByAnyStudentId(rawId);

    if (!user || user.status !== 'ACTIVE') {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }

    const resetDoc = await sessionRepo.findLatestActiveOtpReset(user.id);

    if (!resetDoc || !resetDoc.otpHash) {
      return res.status(400).json({ error: 'OTP expired or not found. Please request a new OTP.' });
    }
    if ((resetDoc.attempts || 0) >= 5) {
      return res.status(429).json({ error: 'Too many invalid OTP attempts. Please request a new OTP.' });
    }

    const incomingHash = hashResetToken(otp);
    if (incomingHash !== resetDoc.otpHash) {
      await sessionRepo.updatePasswordResetToken(resetDoc.id, { attempts: (resetDoc.attempts || 0) + 1 });
      return res.status(400).json({ error: 'Incorrect OTP. Please try again.' });
    }

    const verifiedToken = crypto.randomBytes(32).toString('hex');
    await sessionRepo.updatePasswordResetToken(resetDoc.id, {
      tokenHash: hashResetToken(verifiedToken),
      verifiedAt: new Date(),
    });

    return res.json({
      verified: true,
      resetToken: verifiedToken,
      message: 'OTP verified! Set a new password to access your account.',
    });
  } catch (err) {
    console.error('Verify OTP error:', err);
    return res.status(500).json({ error: 'Failed to verify OTP' });
  }
});

app.post('/api/auth/reset-password', forgotPwRateLimiter, async (req, res) => {
  try {
    const token = String(req.body?.token || '').trim();
    const rawId = String(req.body?.identifier || req.body?.email || '').trim();
    const otp = String(req.body?.otp || '').trim();
    const newPassword = String(req.body?.password || req.body?.newPassword || '');
    const signInAfterReset = Boolean(req.body?.signIn);

    if (newPassword.length < 6 || newPassword.length > 128) {
      return res.status(400).json({ error: 'Password must be between 6 and 128 characters' });
    }

    let resetDoc = null;
    if (token) {
      resetDoc = await sessionRepo.findResetByTokenHash(hashResetToken(token));
    } else if (rawId && /^\d{6}$/.test(otp)) {
      const targetUser = rawId.includes('@')
        ? await userRepo.findByEmail(rawId)
        : await userRepo.findByAnyStudentId(rawId);
      if (targetUser) {
        resetDoc = await sessionRepo.findLatestResetByOtpHash(targetUser.id, hashResetToken(otp));
      }
    }

    if (!resetDoc || resetDoc.usedAt || new Date(resetDoc.expiresAt) <= new Date()) {
      return res.status(400).json({ error: 'Verification token or OTP is invalid or has expired' });
    }

    const user = await userRepo.findById(resetDoc.userId);
    if (!user) {
      return res.status(404).json({ error: 'Account not found' });
    }
    if (user.role === 'ADMIN' && resetDoc.purpose !== 'ADMIN_RESET') {
      return res.status(403).json({ error: 'Admin password must be reset via Admin recovery.' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    const updatedUser = await withTransaction(async (conn) => {
      const nextProvider = user.authProvider === 'google' ? 'both' : user.authProvider || 'local';
      const u = await userRepo.updateUserById(
        user.id,
        {
          passwordHash,
          hasPassword: true,
          authProvider: nextProvider,
          passwordChangedAt: new Date(),
          lastLoginAt: new Date(),
        },
        conn
      );
      await sessionRepo.updatePasswordResetToken(resetDoc.id, { usedAt: new Date() }, conn);
      await sessionRepo.revokeActiveSessionsForUser(user.id, {}, conn);
      return u;
    });

    if (signInAfterReset) {
      const authToken = await createSessionForUser(updatedUser, req, res, { rememberMe: true });
      const fullUser = await loadFullUserByObjectId(updatedUser.id);
      return res.json({
        reset: true,
        signedIn: true,
        token: authToken,
        user: fullUser,
        message: 'Password updated! Signing you into your account.',
      });
    }

    return res.json({ reset: true, message: 'Password updated successfully. You can now sign in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    return res.status(500).json({ error: 'Failed to reset password' });
  }
});

// Dedicated Admin Change Password (inside Admin Dashboard)
app.post('/api/auth/admin/change-password', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    const confirmPassword = String(req.body?.confirmPassword || '');

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ error: 'Current password, new password, and confirmation are required' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'New password and confirm password do not match' });
    }
    if (newPassword === currentPassword) {
      return res.status(400).json({ error: 'New password must be different from your current password' });
    }
    const pwErr = validateStrongAdminPassword(newPassword);
    if (pwErr) {
      return res.status(400).json({ error: pwErr });
    }

    const adminUser = await userRepo.findById(req.user.userId);
    if (!adminUser || adminUser.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Admin account required' });
    }

    const matches = await bcrypt.compare(currentPassword, adminUser.passwordHash);
    if (!matches) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await withTransaction(async (conn) => {
      await userRepo.updateUserById(
        adminUser.id,
        { passwordHash: newHash, hasPassword: true, passwordChangedAt: new Date() },
        conn
      );
      await sessionRepo.revokeActiveSessionsForUser(adminUser.id, {}, conn);
    });
    res.clearCookie('sk_session', { path: '/' });

    return res.json({
      updated: true,
      sessionsRevoked: true,
      message: 'Admin password updated and all active sessions signed out. Please log in again.',
    });
  } catch (err) {
    console.error('Admin change-password error:', err);
    return res.status(500).json({ error: 'Failed to change admin password' });
  }
});

// Dedicated Admin Forgot Password (strictly verified admin email only + single-use reset link via Brevo)
app.post('/api/auth/admin/forgot-password', forgotPwRateLimiter, async (req, res) => {
  try {
    const submittedEmail = String(req.body?.email || '').toLowerCase().trim();
    const { fixedAdminUserId, verifiedAdminEmail } = getAdminConfig();

    if (!submittedEmail || !submittedEmail.includes('@')) {
      return res.status(400).json({ error: 'Valid verified admin email address is required' });
    }
    if (submittedEmail !== verifiedAdminEmail) {
      return res.status(403).json({
        error: 'Unauthorized email address. Admin password recovery is strictly limited to the verified SK Classes admin email.',
      });
    }

    await ensureDedicatedAdminAccount();
    const adminUser = await userRepo.findByEmail(verifiedAdminEmail);
    if (!adminUser || adminUser.role !== 'ADMIN' || adminUser.status !== 'ACTIVE') {
      return res.status(404).json({ error: 'Dedicated admin account is unavailable' });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await withTransaction(async (conn) => {
      await sessionRepo.deleteUnusedPasswordResetTokens(adminUser.id, { purpose: 'ADMIN_RESET' }, conn);
      await sessionRepo.createPasswordResetToken(
        {
          tokenHash,
          purpose: 'ADMIN_RESET',
          attempts: 0,
          userId: adminUser.id,
          expiresAt,
        },
        conn
      );
    });

    const safeOrigin = resolveSafeFrontendOrigin(req.body?.origin, req);
    const resetLink = `${safeOrigin}/auth/reset-password?token=${encodeURIComponent(rawToken)}&role=admin`;

    const emailResult = await sendBrevoEmail({
      toEmail: verifiedAdminEmail,
      toName: adminUser.name || 'SK Classes Admin',
      subject: `SK Classes Admin Password Reset Request (${fixedAdminUserId})`,
      htmlContent: `
        <div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 8px;">SK Classes — Admin Password Recovery</h2>
          <p style="color:#475569;font-size:14px;">A password reset was requested for Admin ID <strong>${escapeHtml(fixedAdminUserId)}</strong>.</p>
          <p style="color:#475569;font-size:14px;">Click the single-use secure button below to set a new administrator password. This link expires in <strong>15 minutes</strong>:</p>
          <div style="margin:22px 0;text-align:center;">
            <a href="${escapeHtml(resetLink)}" style="display:inline-block;padding:12px 24px;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:700;border-radius:10px;">
              Reset Admin Password
            </a>
          </div>
          <p style="color:#64748b;font-size:12px;word-break:break-all;">Or copy this link into your browser:<br />${escapeHtml(resetLink)}</p>
          <p style="color:#dc2626;font-size:12px;margin-top:12px;">For your security, your existing password is never stored in plain text or emailed. If you did not request this, ignore this message.</p>
        </div>
      `,
      textContent: `SK Classes Admin Password Recovery (${fixedAdminUserId}): Use this single-use 15-minute link to reset your admin password: ${resetLink}`,
    });

    return res.json({
      sent: true,
      emailSent: Boolean(emailResult.sent),
      emailNotice: !emailResult.sent ? emailResult.reason : undefined,
      expiresInMinutes: 15,
      message: emailResult.sent
        ? `Password reset link sent to ${verifiedAdminEmail} via Brevo (expires in 15 minutes).`
        : 'Single-use admin reset link created. Authorize Brevo IP to complete email delivery.',
    });
  } catch (err) {
    console.error('Admin forgot-password error:', err);
    return res.status(500).json({ error: 'Failed to initiate admin password recovery' });
  }
});

// Dedicated Admin Reset Password Completion
app.post('/api/auth/admin/reset-password', forgotPwRateLimiter, async (req, res) => {
  try {
    const token = String(req.body?.token || '').trim();
    const newPassword = String(req.body?.newPassword || req.body?.password || '');
    const confirmPassword = String(req.body?.confirmPassword || newPassword);

    if (!token) {
      return res.status(400).json({ error: 'Reset token is required' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'New password and confirmation do not match' });
    }
    const pwErr = validateStrongAdminPassword(newPassword);
    if (pwErr) {
      return res.status(400).json({ error: pwErr });
    }

    const tokenHash = hashResetToken(token);
    const resetDoc = await sessionRepo.findResetByTokenHash(tokenHash, { purpose: 'ADMIN_RESET' });
    if (!resetDoc) {
      return res.status(400).json({ error: 'Invalid admin password reset link' });
    }
    if (resetDoc.usedAt) {
      return res.status(400).json({ error: 'This password reset link has already been used. Please request a new one.' });
    }
    if (new Date(resetDoc.expiresAt) <= new Date()) {
      return res.status(400).json({ error: 'This password reset link has expired (valid for 15 minutes).' });
    }

    const { verifiedAdminEmail, fixedAdminUserId } = getAdminConfig();
    const adminUser = await userRepo.findById(resetDoc.userId);
    if (!adminUser || adminUser.role !== 'ADMIN' || adminUser.email !== verifiedAdminEmail) {
      return res.status(403).json({ error: 'Unauthorized password reset target' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await withTransaction(async (conn) => {
      await userRepo.updateUserById(
        adminUser.id,
        { passwordHash, hasPassword: true, passwordChangedAt: new Date() },
        conn
      );
      await sessionRepo.updatePasswordResetToken(resetDoc.id, { usedAt: new Date() }, conn);
      await sessionRepo.revokeActiveSessionsForUser(adminUser.id, {}, conn);
    });
    res.clearCookie('sk_session', { path: '/' });

    const notifyRes = await sendBrevoEmail({
      toEmail: verifiedAdminEmail,
      toName: adminUser.name || 'SK Classes Admin',
      subject: `Security Alert: SK Classes Admin (${fixedAdminUserId}) Password Changed`,
      htmlContent: `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 10px;">Admin Password Changed Successfully</h2>
          <p style="color:#475569;font-size:14px;">The password for SK Classes Admin ID <strong>${escapeHtml(fixedAdminUserId)}</strong> was just updated at <strong>${escapeHtml(new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }))} IST</strong>.</p>
          <p style="color:#475569;font-size:14px;">All previous admin sessions have been signed out automatically.</p>
          <p style="color:#dc2626;font-size:12px;margin-top:14px;">If you did not perform this change, immediately recover access from Admin Forgot Password using this verified email address.</p>
        </div>
      `,
      textContent: `Security Notice: The password for SK Classes Admin (${fixedAdminUserId}) was changed and all prior sessions were signed out.`,
    });

    return res.json({
      reset: true,
      notified: Boolean(notifyRes.sent),
      message: 'Admin password updated successfully! You can now sign in with your new password.',
    });
  } catch (err) {
    console.error('Admin reset-password error:', err);
    return res.status(500).json({ error: 'Failed to reset admin password' });
  }
});

async function upsertGoogleAuthenticatedUser(
  { email, name, picture, course, batchTiming, city },
  req,
  res
) {
  const existingUser = await userRepo.findByEmail(email);
  if (existingUser) {
    if (existingUser.status !== 'ACTIVE') {
      const err = new Error('Your account is currently suspended or inactive. Contact SK Classes admin.');
      err.statusCode = 403;
      throw err;
    }
    const nextAuthProvider =
      !existingUser.authProvider || existingUser.authProvider === 'local'
        ? existingUser.hasPassword === false
          ? 'google'
          : 'both'
        : existingUser.authProvider;

    const updated = await userRepo.updateUserById(existingUser.id, {
      lastLoginAt: new Date(),
      authProvider: nextAuthProvider,
    });
    await ensureCompanionDocs(updated);
    if (picture) {
      await portfolioRepo.setProfilePhotoIfEmpty(updated.id, picture);
    }
    const token = await createSessionForUser(updated, req, res, { rememberMe: true });
    const fullUser = await loadFullUserByObjectId(updated.id);
    const needsPasswordSetup = updated.hasPassword === false;
    return { token, user: fullUser, isNewUser: false, needsPasswordSetup };
  }

  const randomSecret = crypto.randomBytes(24).toString('hex');
  const passwordHash = await bcrypt.hash(randomSecret, 12);
  const chosenCourse = course || null;
  const { firstName, middleName, lastName } = splitNameParts(name);

  let createdUser = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      createdUser = await withTransaction(async (conn) => {
        const registrationId = await generateNextRegistrationId(conn);
        const created = await userRepo.createUser(
          {
            studentId: registrationId,
            registrationId,
            officialStudentId: null,
            isSelfRegistered: true,
            isOfficialStudent: false,
            firstName,
            middleName,
            lastName,
            name,
            email,
            passwordHash,
            authProvider: 'google',
            hasPassword: false,
            role: 'STUDENT',
            status: 'ACTIVE',
            lastLoginAt: new Date(),
          },
          conn
        );

        await ensureCompanionDocs(
          created,
          {
            registrationId: created.registrationId,
            firstName,
            middleName,
            lastName,
            profilePhoto: picture || '',
            course: chosenCourse,
            batchTiming: batchTiming || null,
            city: city || null,
            source: 'Google Authentication',
            headline: '',
            bio: '',
            skills: [],
            programmingLanguages: [],
          },
          conn
        );

        await activityRepo.createActivity(
          {
            type: 'STUDENT_REGISTERED',
            description: `${created.name} created a user account with Google (${created.registrationId})`,
            relatedRecordId: created.id,
            actorUserId: created.id,
            actorRole: 'STUDENT',
          },
          conn
        );

        return created;
      });
      break;
    } catch (err) {
      if (isDuplicateEntryError(err) && !String(err.message || '').includes('uq_users_email') && attempt < 4) {
        continue;
      }
      throw err;
    }
  }

  const token = await createSessionForUser(createdUser, req, res, { rememberMe: true });
  const fullUser = await loadFullUserByObjectId(createdUser.id);
  return { token, user: fullUser, isNewUser: true, needsPasswordSetup: true };
}

async function verifyGoogleIdToken(idToken, configuredClientId) {
  const verifyRes = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
  );
  if (!verifyRes.ok) {
    throw Object.assign(new Error('Google ID token verification failed'), { statusCode: 401 });
  }
  const tokenInfo = await verifyRes.json();
  if (configuredClientId && tokenInfo.aud !== configuredClientId) {
    throw Object.assign(new Error('Google Client ID mismatch'), { statusCode: 401 });
  }
  if (!tokenInfo.email || tokenInfo.email_verified === 'false') {
    throw Object.assign(new Error('Verified Google email is required'), { statusCode: 401 });
  }
  return {
    email: String(tokenInfo.email).toLowerCase().trim(),
    name: String(tokenInfo.name || tokenInfo.email.split('@')[0]).trim(),
    picture: tokenInfo.picture ? String(tokenInfo.picture) : '',
  };
}

app.get('/api/auth/google/url', (req, res) => {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  if (!clientId) {
    return res.status(400).json({ error: 'Google Client ID is not configured on backend' });
  }
  const origin = resolveSafeFrontendOrigin(req.query.origin, req);
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${origin}/svc/auth/api/auth/google/callback`;
  const rawRedirect = String(req.query.redirect || '');
  const safeRedirect = rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '';
  const statePayload = Buffer.from(
    JSON.stringify({
      redirect: safeRedirect,
      course: String(req.query.course || ''),
      batchTiming: String(req.query.batchTiming || ''),
      city: String(req.query.city || ''),
      origin,
    })
  ).toString('base64url');

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'select_account',
    state: statePayload,
  });
  return res.json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` });
});

app.get('/api/auth/google/callback', async (req, res) => {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  let stateObj = { redirect: '', course: '', batchTiming: '', city: '', origin: 'http://localhost:3000' };
  try {
    if (req.query.state) {
      stateObj = { ...stateObj, ...JSON.parse(Buffer.from(String(req.query.state), 'base64url').toString('utf8')) };
    }
  } catch {
    // ignore malformed state
  }
  const safeOrigin = resolveSafeFrontendOrigin(stateObj.origin, req);

  try {
    if (req.query.error || !req.query.code) {
      return res.redirect(`${safeOrigin}/auth/login?error=${encodeURIComponent(String(req.query.error || 'google_cancelled'))}`);
    }
    if (!clientId || !clientSecret) {
      return res.redirect(`${safeOrigin}/auth/login?error=google_not_configured`);
    }

    const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${safeOrigin}/svc/auth/api/auth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(req.query.code),
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }).toString(),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.id_token) {
      return res.redirect(`${safeOrigin}/auth/login?error=google_token_exchange_failed`);
    }

    const verified = await verifyGoogleIdToken(tokenData.id_token, clientId);
    const result = await upsertGoogleAuthenticatedUser(
      {
        ...verified,
        course: stateObj.course,
        batchTiming: stateObj.batchTiming,
        city: stateObj.city,
      },
      req,
      res
    );

    const defaultDest =
      stateObj.redirect && stateObj.redirect.startsWith('/') && !stateObj.redirect.startsWith('//')
        ? stateObj.redirect
        : result.user.role === 'ADMIN'
          ? '/admin'
          : `/portfolio/${result.user.studentId}`;

    if (result.needsPasswordSetup) {
      return res.redirect(`${safeOrigin}/auth/set-password?next=${encodeURIComponent(defaultDest)}`);
    }

    return res.redirect(`${safeOrigin}${defaultDest}`);
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    return res.redirect(`${safeOrigin}/auth/login?error=google_auth_failed`);
  }
});

app.post('/api/auth/set-password', authenticateToken, async (req, res) => {
  try {
    const newPassword = String(req.body?.password || req.body?.newPassword || '');
    if (newPassword.length < 6 || newPassword.length > 128) {
      return res.status(400).json({ error: 'Password must be between 6 and 128 characters' });
    }
    const user = await userRepo.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (user.role === 'ADMIN') {
      const pwErr = validateStrongAdminPassword(newPassword);
      if (pwErr) return res.status(400).json({ error: pwErr });
    }
    const passwordHash = await bcrypt.hash(newPassword, 12);
    const nextProvider = user.authProvider === 'google' ? 'both' : user.authProvider || 'local';

    await withTransaction(async (conn) => {
      await userRepo.updateUserById(
        user.id,
        {
          passwordHash,
          hasPassword: true,
          authProvider: nextProvider,
          passwordChangedAt: new Date(),
        },
        conn
      );
      await sessionRepo.revokeActiveSessionsForUser(user.id, { exceptJti: req.user.jti }, conn);
    });

    const fullUser = await loadFullUserByObjectId(user.id);
    return res.json({
      updated: true,
      message: 'New password saved! You can now sign in with either Google or your password.',
      user: fullUser,
    });
  } catch (err) {
    console.error('Set password error:', err);
    return res.status(500).json({ error: 'Failed to save new password' });
  }
});

app.post('/api/auth/google', async (req, res) => {
  try {
    const parsed = googleAuthSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    const { credential, accessToken, course, batchTiming, city } = parsed.data;
    const configuredClientId = (process.env.GOOGLE_CLIENT_ID || '').trim();

    let verifiedEmail = '';
    let verifiedName = '';
    let verifiedPicture = '';

    if (credential) {
      const verified = await verifyGoogleIdToken(credential, configuredClientId);
      verifiedEmail = verified.email;
      verifiedName = verified.name;
      verifiedPicture = verified.picture;
    } else if (accessToken) {
      if (configuredClientId) {
        const tiRes = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
        );
        if (!tiRes.ok) {
          return res.status(401).json({ error: 'Google access token verification failed' });
        }
        const ti = await tiRes.json();
        if (ti.aud !== configuredClientId && ti.azp !== configuredClientId) {
          return res.status(401).json({ error: 'Google Client ID mismatch' });
        }
      }
      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!userInfoRes.ok) {
        return res.status(401).json({ error: 'Google access token verification failed' });
      }
      const profile = await userInfoRes.json();
      if (!profile.email || profile.email_verified === false) {
        return res.status(401).json({ error: 'Verified Google email is required' });
      }
      verifiedEmail = String(profile.email).toLowerCase().trim();
      verifiedName = String(profile.name || verifiedEmail.split('@')[0]).trim();
      verifiedPicture = profile.picture ? String(profile.picture) : '';
    } else {
      return res.status(400).json({ error: 'Verified Google token is required' });
    }

    const result = await upsertGoogleAuthenticatedUser(
      {
        email: verifiedEmail,
        name: verifiedName,
        picture: verifiedPicture,
        course,
        batchTiming,
        city,
      },
      req,
      res
    );

    return res.status(result.isNewUser ? 201 : 200).json(result);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('Google auth error:', err);
    return res.status(500).json({ error: 'Google authentication failed' });
  }
});

app.get('/api/auth/session', optionalAuth, async (req, res) => {
  try {
    if (!req.user?.userId) {
      return res.json({ authenticated: false, user: null });
    }
    const fullUser = await loadFullUserByObjectId(req.user.userId);
    if (!fullUser) {
      return res.json({ authenticated: false, user: null });
    }
    return res.json({ authenticated: true, user: fullUser });
  } catch (err) {
    console.error('Session check error:', err);
    return res.json({ authenticated: false, user: null });
  }
});

app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const fullUser = await loadFullUserByObjectId(req.user.userId);
    if (!fullUser) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({ user: fullUser });
  } catch (err) {
    console.error('Me error:', err);
    return res.status(500).json({ error: 'Failed to load profile' });
  }
});

/**
 * STRICT ISOLATION: A student can ONLY edit their OWN Portfolio document
 * (userId strictly extracted from verified req.user.userId — never from request body).
 * Locked identity/admission fields (studentId, email, role, status, fatherName, etc.) remain Admin-controlled.
 */
async function handleUpdateOwnPortfolio(req, res) {
  try {
    const parsed = portfolioUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const d = parsed.data;
    const targetUserId = req.user.userId;

    const userDoc = await userRepo.findById(targetUserId);
    if (!userDoc) return res.status(404).json({ error: 'User not found' });
    await ensureCompanionDocs(userDoc);

    const portfolioUpdates = {};
    const profileUpdates = {};
    if (d.profilePhoto !== undefined) portfolioUpdates.profilePhoto = d.profilePhoto.trim();
    if (d.headline !== undefined) portfolioUpdates.headline = d.headline.trim();
    if (d.portfolioDescription !== undefined || d.bio !== undefined) {
      portfolioUpdates.portfolioDescription = String(d.portfolioDescription ?? d.bio ?? '').trim();
    }
    if (Array.isArray(d.skills)) {
      portfolioUpdates.skills = d.skills.map((s) => s.trim()).filter(Boolean);
    }
    if (Array.isArray(d.programmingLanguages)) {
      portfolioUpdates.programmingLanguages = d.programmingLanguages.map((s) => s.trim()).filter(Boolean);
    }
    if (Array.isArray(d.certificates)) {
      portfolioUpdates.certificates = d.certificates;
    }
    if (Array.isArray(d.educationDetails)) {
      portfolioUpdates.educationDetails = d.educationDetails;
    }
    if (d.phone !== undefined) {
      const rawPhone = String(d.phone || '').trim();
      const nextPhone = normalizePhone(rawPhone);
      if (rawPhone && (!nextPhone || nextPhone.length < 10 || nextPhone.length > 15)) {
        return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number' });
      }
      if (nextPhone) {
        const phoneClash = await userRepo.existsPhone(nextPhone, userDoc.id);
        if (phoneClash) {
          return res.status(409).json({ error: 'Another student account already uses this mobile number' });
        }
      }
      portfolioUpdates.phone = nextPhone || '';
      profileUpdates.phone = nextPhone || null;
    }
    if (d.whatsapp !== undefined) {
      const rawWa = String(d.whatsapp || '').trim();
      const nextWa = normalizePhone(rawWa) || rawWa;
      portfolioUpdates.whatsapp = nextWa;
      profileUpdates.whatsapp = nextWa || null;
    }
    if (d.city !== undefined) {
      const nextCity = String(d.city || '').trim();
      portfolioUpdates.city = nextCity;
      profileUpdates.city = nextCity || null;
    }
    if (d.state !== undefined) {
      const nextState = String(d.state || '').trim();
      portfolioUpdates.state = nextState;
      profileUpdates.state = nextState || null;
    }
    if (d.githubUrl !== undefined) portfolioUpdates.githubUrl = (d.githubUrl || '').trim();
    if (d.linkedinUrl !== undefined) portfolioUpdates.linkedinUrl = (d.linkedinUrl || '').trim();
    if (d.websiteUrl !== undefined) portfolioUpdates.websiteUrl = (d.websiteUrl || '').trim();

    if (Object.keys(portfolioUpdates).length > 0 || Object.keys(profileUpdates).length > 0) {
      await withTransaction(async (conn) => {
        await portfolioRepo.updatePortfolioAndProfileTx(
          userDoc.id,
          { portfolioUpdates, profileUpdates },
          conn
        );
        await activityRepo.createActivity(
          {
            type: 'STUDENT_DETAILS_UPDATED',
            description: `${userDoc.name} updated their profile details`,
            relatedRecordId: userDoc.id,
            actorUserId: req.user.userId,
            actorRole: req.user.role,
          },
          conn
        );
      });
    }

    const fullUser = await loadFullUserByObjectId(userDoc.id);
    return res.json({ user: fullUser, portfolio: fullUser });
  } catch (err) {
    console.error('Portfolio update error:', err);
    return res.status(500).json({ error: 'Failed to update portfolio' });
  }
}

app.put('/api/auth/profile', authenticateToken, handleUpdateOwnPortfolio);
app.put('/api/portfolio/me', authenticateToken, handleUpdateOwnPortfolio);
app.patch('/api/portfolio/me', authenticateToken, handleUpdateOwnPortfolio);

app.get('/api/portfolio/me', authenticateToken, async (req, res) => {
  try {
    const portfolio = await loadFullUserByObjectId(req.user.userId);
    if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });
    return res.json({ portfolio });
  } catch (err) {
    console.error('Portfolio me error:', err);
    return res.status(500).json({ error: 'Failed to load portfolio' });
  }
});

/**
 * STRICT ISOLATION: Projects CRUD scoped strictly to req.user.userId (or Admin).
 */
app.get('/api/auth/projects', authenticateToken, async (req, res) => {
  try {
    const targetUserId =
      req.user.role === 'ADMIN' && req.query.userId ? String(req.query.userId) : req.user.userId;
    const projects = await portfolioRepo.listProjectsByUserId(targetUserId);
    return res.json({ projects });
  } catch (err) {
    console.error('List projects error:', err);
    return res.status(500).json({ error: 'Failed to load projects' });
  }
});

app.post('/api/auth/projects', authenticateToken, async (req, res) => {
  try {
    const targetUserId =
      req.user.role === 'ADMIN' && req.body?.userId ? String(req.body.userId) : req.user.userId;

    const parsed = projectSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    const portfolio = await userRepo.getPortfolioByUserId(targetUserId);
    const created = await portfolioRepo.createProject({
      userId: targetUserId,
      portfolioId: portfolio?.id || null,
      title: parsed.data.title.trim(),
      description: parsed.data.description.trim(),
      techStack: parsed.data.techStack.trim(),
      repoUrl: parsed.data.repoUrl ? parsed.data.repoUrl.trim() : null,
      liveUrl: parsed.data.liveUrl ? parsed.data.liveUrl.trim() : null,
    });

    return res.status(201).json({
      project: {
        id: created.id,
        userId: created.userId,
        title: created.title,
        description: created.description,
        techStack: created.techStack,
        repoUrl: created.repoUrl,
        liveUrl: created.liveUrl,
        createdAt: created.createdAt,
      },
    });
  } catch (err) {
    console.error('Create project error:', err);
    return res.status(500).json({ error: 'Failed to add portfolio project' });
  }
});

app.patch('/api/auth/projects/:id', authenticateToken, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid project ID' });
    }
    const existing = await portfolioRepo.findProjectById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Project not found' });
    }
    if (existing.userId !== req.user.userId && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Forbidden: You can only modify your own projects.' });
    }
    const parsed = projectSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const updated = await portfolioRepo.updateProjectById(existing.id, {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title.trim() } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description.trim() } : {}),
      ...(parsed.data.techStack !== undefined ? { techStack: parsed.data.techStack.trim() } : {}),
      ...(parsed.data.repoUrl !== undefined ? { repoUrl: parsed.data.repoUrl?.trim() || null } : {}),
      ...(parsed.data.liveUrl !== undefined ? { liveUrl: parsed.data.liveUrl?.trim() || null } : {}),
    });
    return res.json({ project: updated });
  } catch (err) {
    console.error('Update project error:', err);
    return res.status(500).json({ error: 'Failed to update project' });
  }
});

app.delete('/api/auth/projects/:id', authenticateToken, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid project ID' });
    }
    const existing = await portfolioRepo.findProjectById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Project not found' });
    }
    if (existing.userId !== req.user.userId && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Forbidden: You can only delete your own projects.' });
    }
    await portfolioRepo.deleteProjectById(existing.id);
    return res.json({ deleted: true });
  } catch (err) {
    console.error('Delete project error:', err);
    return res.status(500).json({ error: 'Failed to delete project' });
  }
});

/**
 * STRICT PRIVACY: Student Directory is accessible ONLY to Admin.
 */
async function composeUsersBatch(users) {
  if (!users || users.length === 0) return [];
  const bundles = await userRepo.loadUsersRelatedBatch(users);
  return bundles.map((b) =>
    buildComposedUser(b.user, b.profile, b.portfolio, b.projects, b.progress, b.admission)
  );
}

function normalizeEnquiryStatusForDashboard(status) {
  const value = String(status || '').trim().toUpperCase();
  if (value === 'NEW') return 'PENDING';
  if (value === 'CONTACTED') return 'IN_PROGRESS';
  if (value === 'CONVERTED' || value === 'CLOSED') return 'RESOLVED';
  if (['PENDING', 'IN_PROGRESS', 'RESOLVED'].includes(value)) return value;
  return 'PENDING';
}

app.get('/api/students/directory', authenticateToken, requireAdmin, async (_req, res) => {
  try {
    // SK Community displays ONLY students officially registered by Admin via New Student Register
    const users = await dashboardRepo.listOfficialStudents();
    const students = await composeUsersBatch(users);
    return res.json({ students });
  } catch (err) {
    console.error('Directory error:', err);
    return res.status(500).json({ error: 'Failed to load student directory' });
  }
});

/**
 * STRICT PRIVACY: Personal Portfolio by Student ID is ONLY viewable by:
 * 1) The owning student themselves (matching studentId/registrationId/officialStudentId/userId), OR
 * 2) Admin (role === 'ADMIN')
 */
app.get('/api/portfolio/:studentId', authenticateToken, async (req, res) => {
  try {
    const user = await userRepo.findByAnyStudentId(req.params.studentId);
    if (!user) {
      return res.status(404).json({ error: 'Student portfolio not found' });
    }

    if (
      !isOwnerOrAdmin(req.user, user.id) &&
      !isOwnerOrAdmin(req.user, user.studentId) &&
      !isOwnerOrAdmin(req.user, user.registrationId) &&
      !isOwnerOrAdmin(req.user, user.officialStudentId)
    ) {
      return res.status(403).json({
        error: 'Access denied: A student portfolio can only be viewed by its owner or SK Classes Admin.',
      });
    }

    const portfolio = await loadFullUserByObjectId(user.id);
    return res.json({ portfolio });
  } catch (err) {
    console.error('Portfolio fetch error:', err);
    return res.status(500).json({ error: 'Failed to load portfolio' });
  }
});

/**
 * Student Notification Endpoints
 */
app.get('/api/notifications', authenticateToken, async (req, res) => {
  try {
    const filter = buildNotificationFilterForUser(req.user);
    const docs = await notificationRepo.findVisibleNotificationsForUser(filter, { limit: 50 });
    const notifications = docs.map((doc) => serializeNotification(doc, req.user.userId));
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return res.json({ notifications, unreadCount });
  } catch (err) {
    console.error('Load notifications error:', err);
    return res.status(500).json({ error: 'Failed to load notifications' });
  }
});

app.patch('/api/notifications/:id/read', authenticateToken, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid notification ID' });
    }
    const filter = buildNotificationFilterForUser(req.user);
    const updated = await notificationRepo.markNotificationReadForUser(req.params.id, filter);
    if (!updated) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    const unreadCount = await notificationRepo.countUnreadForUser(filter);
    return res.json({
      notification: serializeNotification(updated, req.user.userId),
      unreadCount,
    });
  } catch (err) {
    console.error('Mark notification read error:', err);
    return res.status(500).json({ error: 'Failed to mark notification as read' });
  }
});

app.post('/api/notifications/read-all', authenticateToken, async (req, res) => {
  try {
    const filter = buildNotificationFilterForUser(req.user);
    await notificationRepo.markAllNotificationsReadForUser(filter);
    return res.json({ markedAll: true, unreadCount: 0 });
  } catch (err) {
    console.error('Mark all notifications read error:', err);
    return res.status(500).json({ error: 'Failed to mark all notifications as read' });
  }
});

/**
 * Admin Routes (JWT Session + ADMIN role)
 */
app.get('/api/auth/admin/registrations', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 100);
    const status = String(req.query.status || '').trim().toUpperCase();
    const dateFrom = String(req.query.dateFrom || '').trim();
    const dateTo = String(req.query.dateTo || '').trim();
    if (status && !['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid account status' });
    }

    const users = await dashboardRepo.listSelfRegisteredStudents({ status, dateFrom, dateTo, q });
    const composed = await composeUsersBatch(users);
    const registrations = composed.map((student) => ({
      ...student,
      registrationId: student.registrationId || student.studentId,
      registeredAt: student.createdAt,
    }));

    return res.json({ registrations });
  } catch (err) {
    if (err?.statusCode === 400) {
      return res.status(400).json({ error: err.message });
    }
    console.error('Admin registrations error:', err);
    return res.status(500).json({ error: 'Failed to load registrations' });
  }
});

app.get('/api/auth/admin/dashboard', authenticateToken, requireAdmin, async (_req, res) => {
  try {
    const dash = await dashboardRepo.getAdminDashboardData();
    const c = dash.counts;

    const totalEnquiries = c.totalJoinUs + c.totalContactEnquiries;
    const pendingEnquiries = c.pendingJoinUs + c.pendingContactEnquiries;
    const resolvedEnquiries = c.approvedJoinUs + c.rejectedJoinUs + c.resolvedContactEnquiries;

    return res.json({
      metrics: {
        totalRegistrations: c.totalRegistrations,
        officialStudents: c.officialStudents,
        activeStudents: c.activeStudents,
        totalEnquiries,
        pendingEnquiries,
        inProgressEnquiries: c.inProgressContactEnquiries,
        resolvedEnquiries,
        newEnquiries: pendingEnquiries,
        convertedEnquiries: resolvedEnquiries,
        totalJoinUs: c.totalJoinUs,
        pendingJoinUs: c.pendingJoinUs,
        approvedJoinUs: c.approvedJoinUs,
        rejectedJoinUs: c.rejectedJoinUs,
      },
      enquiryStats: {
        pending: pendingEnquiries,
        approved: c.approvedJoinUs,
        rejected: c.rejectedJoinUs,
        inProgress: c.inProgressContactEnquiries,
        resolved: c.resolvedContactEnquiries,
      },
      monthly: dash.monthly,
      recentRegistrations: dash.recentRegistrations,
      recentEnquiries: dash.recentEnquiriesRaw.map((enquiry) => ({
        ...enquiry,
        status: normalizeEnquiryStatusForDashboard(enquiry.status),
      })),
      recentAdmissions: dash.recentAdmissionsRaw,
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    return res.status(500).json({ error: 'Failed to load dashboard data' });
  }
});

app.get('/api/auth/admin/announcements', authenticateToken, requireAdmin, async (_req, res) => {
  try {
    const docs = await notificationRepo.listAnnouncements(100);
    return res.json({
      announcements: docs.map((d) => ({
        id: d.id,
        title: d.title,
        message: d.message,
        priority: d.priority || 'NORMAL',
        readCount: Number(d.readCount || 0),
        createdAt: d.createdAt,
      })),
    });
  } catch (err) {
    console.error('Admin list announcements error:', err);
    return res.status(500).json({ error: 'Failed to load announcements' });
  }
});

app.post('/api/auth/admin/announcements', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const message = String(req.body?.message || '').trim();
    const priority = String(req.body?.priority || 'NORMAL').trim().toUpperCase();
    if (title.length < 3) {
      return res.status(400).json({ error: 'Announcement title must be at least 3 characters' });
    }
    if (message.length < 5) {
      return res.status(400).json({ error: 'Announcement message must be at least 5 characters' });
    }

    const validPriority = ['NORMAL', 'IMPORTANT', 'URGENT'].includes(priority) ? priority : 'NORMAL';
    const created = await withTransaction(async (conn) => {
      const notif = await createAnnouncementNotification(
        {
          title,
          message,
          priority: validPriority,
          adminUserId: req.user.userId,
        },
        conn
      );
      await activityRepo.createActivity(
        {
          type: 'ANNOUNCEMENT_PUBLISHED',
          description: `Admin published announcement: ${notif.title}`,
          relatedRecordId: notif.id,
          actorUserId: req.user.userId,
          actorRole: req.user.role,
        },
        conn
      );
      return notif;
    });

    return res.status(201).json({
      announcement: {
        id: created.id,
        title: created.title,
        message: created.message,
        priority: created.priority,
        readCount: 0,
        createdAt: created.createdAt,
      },
    });
  } catch (err) {
    console.error('Admin create announcement error:', err);
    return res.status(500).json({ error: 'Failed to publish announcement' });
  }
});

app.delete('/api/auth/admin/announcements/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid announcement ID' });
    }
    await notificationRepo.deleteAnnouncementById(req.params.id);
    return res.json({ deleted: true });
  } catch (err) {
    console.error('Delete announcement error:', err);
    return res.status(500).json({ error: 'Failed to delete announcement' });
  }
});

app.get('/api/auth/admin/activities', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const parsedLimit = Number.parseInt(String(req.query.limit || '12'), 10);
    const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 100) : 12;
    const activities = await activityRepo.listRecentActivities(limit);
    return res.json({ activities });
  } catch (err) {
    console.error('Admin activities error:', err);
    return res.status(500).json({ error: 'Failed to load recent activity' });
  }
});

app.get('/api/auth/admin/students', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const scope = String(req.query.scope || 'official').trim().toLowerCase();
    const users = scope === 'all' ? await dashboardRepo.listAllUsers() : await dashboardRepo.listOfficialStudents();
    const composed = await composeUsersBatch(users);

    const filtered = q
      ? composed.filter(
          (u) =>
            u.name.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q) ||
            u.studentId.toLowerCase().includes(q) ||
            (u.officialStudentId || '').toLowerCase().includes(q) ||
            (u.registrationId || '').toLowerCase().includes(q) ||
            (u.applicationId || '').toLowerCase().includes(q) ||
            (u.course || '').toLowerCase().includes(q)
        )
      : composed;

    return res.json({ students: filtered });
  } catch (err) {
    console.error('Admin students error:', err);
    return res.status(500).json({ error: 'Failed to load students' });
  }
});

app.get('/api/auth/admin/students/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const idParam = req.params.id.trim();
    const user = isValidRecordId(idParam)
      ? await userRepo.findById(idParam)
      : await userRepo.findByAnyStudentId(idParam);
    if (!user) return res.status(404).json({ error: 'Student not found' });

    const [fullUser, submissions] = await Promise.all([
      loadFullUserByObjectId(user.id),
      submissionRepo.findSubmissionsByUser(user.id, 30),
    ]);
    return res.json({ student: fullUser, submissions });
  } catch (err) {
    console.error('Admin get student detail error:', err);
    return res.status(500).json({ error: 'Failed to load student details' });
  }
});

app.post('/api/auth/admin/students', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const d = parsed.data;
    const normalizedEmail = d.email.toLowerCase().trim();
    const normalizedPhone = normalizePhone(d.phone);
    const chosenCourse = d.course || 'Full Stack';
    const batchTiming = d.batchTiming || 'Evening';
    const { firstName, middleName, lastName } = splitNameParts(d.name, d);

    const existing = await userRepo.findByEmail(normalizedEmail);
    if (existing) {
      if (existing.role === 'ADMIN' || existing.isOfficialStudent) {
        return res.status(409).json({ error: 'An official student or admin account with this email already exists' });
      }

      // Upgrade existing self-registered user into Official Student while preserving registrationId
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          await withTransaction(async (conn) => {
            const officialStudentId = await generateNextOfficialStudentId(undefined, conn);
            const updatedUser = await userRepo.updateUserById(
              existing.id,
              {
                officialStudentId,
                studentId: officialStudentId,
                isOfficialStudent: true,
                officialRegisteredAt: new Date(),
                ...(d.name && d.name.trim() ? { name: d.name.trim() } : {}),
                firstName: existing.firstName || firstName,
                middleName: existing.middleName || middleName,
                lastName: existing.lastName || lastName,
              },
              conn
            );

            await ensureCompanionDocs(
              updatedUser,
              {
                officialStudentId,
                course: chosenCourse,
                batchTiming,
                city: d.city || null,
                phone: normalizedPhone,
              },
              conn
            );

            await portfolioRepo.updatePortfolioAndProfileTx(
              existing.id,
              {
                profileUpdates: {
                  studentId: officialStudentId,
                  officialStudentId,
                  course: chosenCourse,
                  batchTiming,
                  ...(d.city ? { city: d.city.trim() } : {}),
                  ...(normalizedPhone ? { phone: normalizedPhone, whatsapp: normalizedPhone } : {}),
                },
                portfolioUpdates: {
                  studentId: officialStudentId,
                  studentName: updatedUser.name,
                  ...(d.city ? { city: d.city.trim() } : {}),
                  ...(normalizedPhone ? { phone: normalizedPhone } : {}),
                },
              },
              conn
            );

            await activityRepo.createActivity(
              {
                type: 'STUDENT_REGISTERED',
                description: `${updatedUser.name} was officially registered in SK Classes (${officialStudentId})`,
                relatedRecordId: updatedUser.id,
                actorUserId: req.user.userId,
                actorRole: req.user.role,
              },
              conn
            );

            await notificationRepo.createNotification(
              {
                recipientUserId: updatedUser.id,
                recipientEmail: updatedUser.email,
                audience: 'USER',
                type: 'ANNOUNCEMENT',
                title: `Official SK Classes Student ID Assigned (${officialStudentId})`,
                message: `Welcome ${updatedUser.name}! You have been officially registered by SK Classes Admin for ${chosenCourse} (${batchTiming} Batch). Your Official Student ID is ${officialStudentId}.`,
                priority: 'IMPORTANT',
                metadata: { officialStudentId, course: chosenCourse, batchTiming },
                createdBy: req.user.userId,
              },
              conn
            );
          });
          break;
        } catch (err) {
          if (isDuplicateEntryError(err) && attempt < 4) continue;
          throw err;
        }
      }

      const fullUser = await loadFullUserByObjectId(existing.id);
      return res.status(201).json({ student: fullUser, promotedFromRegistration: true });
    }

    const passwordHash = await bcrypt.hash(d.password, 12);
    let created = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        created = await withTransaction(async (conn) => {
          const officialStudentId = await generateNextOfficialStudentId(undefined, conn);
          const createdRow = await userRepo.createUser(
            {
              studentId: officialStudentId,
              officialStudentId,
              registrationId: null,
              isSelfRegistered: false,
              isOfficialStudent: true,
              officialRegisteredAt: new Date(),
              firstName,
              middleName,
              lastName,
              name: d.name.trim(),
              email: normalizedEmail,
              passwordHash,
              role: 'STUDENT',
              status: 'ACTIVE',
            },
            conn
          );

          await ensureCompanionDocs(
            createdRow,
            {
              officialStudentId: createdRow.officialStudentId,
              firstName,
              middleName,
              lastName,
              applicationId: d.applicationId || null,
              fatherName: d.fatherName || null,
              motherName: d.motherName || null,
              dob: d.dob || null,
              gender: d.gender || null,
              phone: normalizedPhone,
              whatsapp: normalizePhone(d.whatsapp) || normalizedPhone,
              address: d.address || null,
              city: d.city || null,
              state: d.state || null,
              pincode: d.pincode || null,
              course: chosenCourse,
              batchTiming,
              education: d.education || null,
              source: d.source || null,
              admissionMessage: d.admissionMessage || null,
              bio: `Enrolled in ${chosenCourse} (${batchTiming} Batch) at SK Classes.`,
            },
            conn
          );

          await activityRepo.createActivity(
            {
              type: 'STUDENT_REGISTERED',
              description: `${createdRow.name} was officially registered as a student by an administrator (${createdRow.officialStudentId})`,
              relatedRecordId: createdRow.id,
              actorUserId: req.user.userId,
              actorRole: req.user.role,
            },
            conn
          );

          return createdRow;
        });
        break;
      } catch (err) {
        if (isDuplicateEntryError(err) && !String(err.message || '').includes('uq_users_email') && attempt < 4) {
          continue;
        }
        throw err;
      }
    }

    const fullUser = await loadFullUserByObjectId(created.id);
    return res.status(201).json({ student: fullUser });
  } catch (err) {
    console.error('Admin create student error:', err);
    if (isDuplicateEntryError(err) && String(err.message || '').includes('uq_users_email')) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    return res.status(500).json({ error: 'Failed to create student account' });
  }
});

app.patch('/api/auth/admin/students/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid student ID' });
    }
    const b = req.body || {};
    const userDoc = await userRepo.findById(req.params.id);
    if (!userDoc) return res.status(404).json({ error: 'Student not found' });
    if (userDoc.role === 'ADMIN' || userDoc.adminUserId) {
      return res.status(403).json({ error: 'Dedicated Admin User ID and account are locked against student edits.' });
    }
    await ensureCompanionDocs(userDoc);
    const previousName = userDoc.name;
    const previousEmail = userDoc.email;
    const previousStatus = userDoc.status;
    const previousRole = userDoc.role;
    const existingProfile = await userRepo.findProfileByUserId(userDoc.id);
    const existingPortfolio = await userRepo.getPortfolioByUserId(userDoc.id);

    const userUpdates = {};
    if (b.name !== undefined) {
      const nextName = String(b.name || '').trim();
      if (nextName.length < 2) {
        return res.status(400).json({ error: 'Student name must be at least 2 characters' });
      }
      userUpdates.name = nextName;
    }
    if (b.email !== undefined) {
      const nextEmail = String(b.email || '').toLowerCase().trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address' });
      }
      const emailClash = await userRepo.existsEmail(nextEmail, userDoc.id);
      if (emailClash) {
        return res.status(409).json({ error: 'Another account already uses this email address' });
      }
      userUpdates.email = nextEmail;
    }
    if (b.phone !== undefined) {
      const rawPhone = String(b.phone || '').trim();
      const nextPhone = normalizePhone(rawPhone);
      if (rawPhone && (!nextPhone || nextPhone.length < 10 || nextPhone.length > 15)) {
        return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number' });
      }
      if (nextPhone) {
        const phoneClash = await userRepo.existsPhone(nextPhone, userDoc.id);
        if (phoneClash) {
          return res.status(409).json({ error: 'Another student account already uses this mobile number' });
        }
      }
    }
    if (b.dob) {
      const dobDate = new Date(String(b.dob).trim());
      if (Number.isNaN(dobDate.getTime()) || dobDate > new Date()) {
        return res.status(400).json({ error: 'Please enter a valid date of birth' });
      }
    }
    if (b.status && ['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(b.status)) {
      userUpdates.status = b.status;
    }
    if (b.role && ['STUDENT', 'ADMIN'].includes(b.role)) {
      userUpdates.role = b.role;
      if (b.role === 'ADMIN' && !userDoc.adminUserId) {
        userUpdates.adminUserId = userDoc.studentId;
      }
    }

    const profileUpdates = {};
    if (b.name) profileUpdates.fullName = String(b.name).trim();
    if (b.email) profileUpdates.email = String(b.email).toLowerCase().trim();
    if (b.fatherName !== undefined) profileUpdates.fatherName = b.fatherName ? String(b.fatherName).trim() : null;
    if (b.motherName !== undefined) profileUpdates.motherName = b.motherName ? String(b.motherName).trim() : null;
    if (b.dob !== undefined) profileUpdates.dob = b.dob ? String(b.dob).trim() : null;
    if (b.gender !== undefined) profileUpdates.gender = b.gender ? String(b.gender).trim() : null;
    if (b.phone !== undefined) profileUpdates.phone = normalizePhone(b.phone) || null;
    if (b.whatsapp !== undefined) {
      const normalizedWa = normalizePhone(b.whatsapp);
      profileUpdates.whatsapp = normalizedWa || (b.whatsapp ? String(b.whatsapp).trim() : null);
    }
    if (b.address !== undefined) profileUpdates.address = b.address ? String(b.address).trim() : null;
    if (b.city !== undefined) profileUpdates.city = b.city ? String(b.city).trim() : null;
    if (b.state !== undefined) profileUpdates.state = b.state ? String(b.state).trim() : null;
    if (b.pincode !== undefined) profileUpdates.pincode = b.pincode ? String(b.pincode).trim() : null;
    if (b.course !== undefined) profileUpdates.course = String(b.course);
    if (b.batchTiming !== undefined) profileUpdates.batchTiming = String(b.batchTiming);
    if (b.education !== undefined) profileUpdates.education = b.education ? String(b.education).trim() : null;
    if (b.applicationId !== undefined) {
      profileUpdates.applicationId = b.applicationId ? String(b.applicationId).trim() : null;
    }

    const portfolioUpdates = {};
    if (b.name) portfolioUpdates.studentName = String(b.name).trim();
    if (b.email) portfolioUpdates.email = String(b.email).toLowerCase().trim();
    if (b.profilePhoto !== undefined) portfolioUpdates.profilePhoto = String(b.profilePhoto || '').trim();
    if (b.headline !== undefined) portfolioUpdates.headline = b.headline ? String(b.headline).trim() : '';
    if (b.bio !== undefined || b.portfolioDescription !== undefined) {
      portfolioUpdates.portfolioDescription = String(b.portfolioDescription ?? b.bio ?? '').trim();
    }
    if (Array.isArray(b.skills)) portfolioUpdates.skills = b.skills.map(String);
    if (Array.isArray(b.programmingLanguages)) {
      portfolioUpdates.programmingLanguages = b.programmingLanguages.map(String);
    }
    if (Array.isArray(b.certificates)) portfolioUpdates.certificates = b.certificates;
    if (Array.isArray(b.educationDetails)) portfolioUpdates.educationDetails = b.educationDetails;
    if (b.phone !== undefined) portfolioUpdates.phone = b.phone ? String(b.phone).trim() : '';
    if (b.whatsapp !== undefined) portfolioUpdates.whatsapp = b.whatsapp ? String(b.whatsapp).trim() : '';
    if (b.city !== undefined) portfolioUpdates.city = b.city ? String(b.city).trim() : '';
    if (b.state !== undefined) portfolioUpdates.state = b.state ? String(b.state).trim() : '';
    if (b.githubUrl !== undefined) portfolioUpdates.githubUrl = b.githubUrl ? String(b.githubUrl).trim() : '';
    if (b.linkedinUrl !== undefined) portfolioUpdates.linkedinUrl = b.linkedinUrl ? String(b.linkedinUrl).trim() : '';
    if (b.websiteUrl !== undefined) portfolioUpdates.websiteUrl = b.websiteUrl ? String(b.websiteUrl).trim() : '';

    await withTransaction(async (conn) => {
      const updatedUser = await userRepo.updateUserById(userDoc.id, userUpdates, conn);
      if (b.status && b.status !== 'ACTIVE') {
        await sessionRepo.revokeActiveSessionsForUser(userDoc.id, {}, conn);
      }
      if (Object.keys(portfolioUpdates).length > 0 || Object.keys(profileUpdates).length > 0) {
        await portfolioRepo.updatePortfolioAndProfileTx(
          userDoc.id,
          { portfolioUpdates, profileUpdates },
          conn
        );
      }

      const profileChanged = Object.entries(profileUpdates).some(
        ([key, value]) => JSON.stringify(existingProfile?.[key]) !== JSON.stringify(value)
      );
      const portfolioChanged = Object.entries(portfolioUpdates).some(([key, value]) => {
        if (['phone', 'whatsapp', 'city', 'state', 'githubUrl', 'linkedinUrl', 'websiteUrl'].includes(key)) {
          return JSON.stringify(existingPortfolio?.contactInfo?.[key]) !== JSON.stringify(value);
        }
        return JSON.stringify(existingPortfolio?.[key]) !== JSON.stringify(value);
      });

      if (
        previousName !== updatedUser.name ||
        previousEmail !== updatedUser.email ||
        profileChanged ||
        portfolioChanged
      ) {
        await activityRepo.createActivity(
          {
            type: 'STUDENT_DETAILS_UPDATED',
            description: `${updatedUser.name} had their student details updated by an administrator`,
            relatedRecordId: updatedUser.id,
            actorUserId: req.user.userId,
            actorRole: req.user.role,
          },
          conn
        );
      }
      if (previousStatus !== updatedUser.status) {
        await activityRepo.createActivity(
          {
            type: 'ACCOUNT_STATUS_CHANGED',
            description: `${updatedUser.name}'s account status changed from ${previousStatus} to ${updatedUser.status}`,
            relatedRecordId: updatedUser.id,
            actorUserId: req.user.userId,
            actorRole: req.user.role,
          },
          conn
        );
      }
      if (previousRole !== updatedUser.role) {
        await activityRepo.createActivity(
          {
            type: 'ADMIN_ACTION',
            description: `${updatedUser.name}'s role changed from ${previousRole} to ${updatedUser.role}`,
            relatedRecordId: updatedUser.id,
            actorUserId: req.user.userId,
            actorRole: req.user.role,
          },
          conn
        );
      }
    });

    const fullUser = await loadFullUserByObjectId(userDoc.id);
    return res.json({ student: fullUser });
  } catch (err) {
    console.error('Admin update student error:', err);
    return res.status(500).json({ error: 'Failed to update student' });
  }
});

app.delete('/api/auth/admin/students/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid student ID' });
    }
    if (req.params.id === req.user.userId) {
      return res.status(400).json({ error: 'Cannot delete your own admin account' });
    }
    const target = await userRepo.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'Student not found' });
    }

    await withTransaction(async (conn) => {
      await userRepo.deleteUserCascade(target.id, conn);
      await activityRepo.createActivity(
        {
          type: 'ADMIN_ACTION',
          description: `Administrator deleted student account ${target.name} (${target.studentId})`,
          relatedRecordId: target.id,
          actorUserId: req.user.userId,
          actorRole: req.user.role,
        },
        conn
      );
    });

    return res.json({ deleted: true });
  } catch (err) {
    console.error('Admin delete student error:', err);
    return res.status(500).json({ error: 'Failed to delete student' });
  }
});

if (require.main === module) {
  startServiceWithDb({
    app,
    port: PORT,
    serviceName: 'auth-service',
    onConnected: seedDefaultAccountsIfEmpty,
  });
}

module.exports = {
  app,
  onConnected: seedDefaultAccountsIfEmpty,
  seedDefaultAccountsIfEmpty,
  shouldSeedDemoAccounts,
};
