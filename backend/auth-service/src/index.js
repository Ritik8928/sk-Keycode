const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { z } = require('zod');

const { connectDB, getConnectionStatus, requireDbMiddleware, startServiceWithMongo, mongoose } = require('../../shared/db');
const {
  Activity,
  AdmissionApplication,
  Enquiry,
  Notification,
  User,
  StudentProfile,
  Portfolio,
  Project,
  StudentProgress,
  Submission,
  CodeSnippet,
  Session,
  PasswordResetToken,
  SignupVerification,
  ChatSession,
} = require('../../shared/models');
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
  generateNextStudentId,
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

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
  let adminDoc =
    (await User.findOne({ $or: [{ adminUserId: fixedAdminUserId }, { studentId: fixedAdminUserId }], role: 'ADMIN' })) ||
    (await User.findOne({ role: 'ADMIN' }));

  if (!adminDoc) {
    const seedPw = initialPassword || crypto.randomBytes(24).toString('hex');
    const adminHash = await bcrypt.hash(seedPw, 12);
    adminDoc = await User.create({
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
    let changed = false;
    const isLegacyAdmin = adminDoc.studentId === 'ADM-2026-00001' || !adminDoc.adminUserId;
    if (adminDoc.studentId !== fixedAdminUserId) {
      adminDoc.studentId = fixedAdminUserId;
      changed = true;
    }
    if (adminDoc.adminUserId !== fixedAdminUserId) {
      adminDoc.adminUserId = fixedAdminUserId;
      changed = true;
    }
    if (adminDoc.email !== verifiedAdminEmail) {
      const clash = await User.findOne({ email: verifiedAdminEmail, _id: { $ne: adminDoc._id } }).lean();
      if (!clash) {
        adminDoc.email = verifiedAdminEmail;
        changed = true;
      }
    }
    if (isLegacyAdmin && !adminDoc.passwordChangedAt && initialPassword) {
      adminDoc.passwordHash = await bcrypt.hash(initialPassword, 12);
      adminDoc.hasPassword = true;
      changed = true;
    }
    if (changed) {
      await adminDoc.save();
    }
    await StudentProfile.updateOne(
      { userId: adminDoc._id },
      { $set: { studentId: adminDoc.studentId, email: adminDoc.email } }
    );
    await Portfolio.updateOne(
      { userId: adminDoc._id },
      { $set: { studentId: adminDoc.studentId, email: adminDoc.email } }
    );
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

async function seedDefaultAccountsIfEmpty() {
  await ensureDefaultCourses();
  await ensureDedicatedAdminAccount();
  const studentCount = await User.countDocuments({ role: 'STUDENT' });
  if (studentCount > 0) return;

  const studentHash = await bcrypt.hash('Student@123', 12);

  const aarav = await User.create({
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
  });
  await ensureCompanionDocs(aarav, {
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
  });

  const riya = await User.create({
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
  });
  await ensureCompanionDocs(riya, {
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
  });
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
    const registrationId = await generateNextRegistrationId();
    try {
      userDoc = await User.create({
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
      });
      break;
    } catch (err) {
      if (err?.code === 11000 && (err?.keyPattern?.studentId || err?.keyPattern?.registrationId) && attempt < 4) {
        continue;
      }
      throw err;
    }
  }

  await ensureCompanionDocs(userDoc, {
    registrationId: userDoc.registrationId,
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
  });
  await Activity.create({
    type: 'STUDENT_REGISTERED',
    description: `${userDoc.name} created a user account (${userDoc.registrationId})`,
    relatedRecordId: userDoc._id.toString(),
    actorUserId: userDoc._id,
    actorRole: 'STUDENT',
  });

  const token = await createSessionForUser(userDoc, req, res);
  const fullUser = await loadFullUserByObjectId(userDoc._id);
  return { token, user: fullUser };
}

async function checkRegistrationDuplicates(d) {
  const normalizedEmail = d.email.toLowerCase().trim();
  const existingEmail = await User.findOne({ email: normalizedEmail }).lean();
  if (existingEmail) {
    return { status: 409, error: 'An account with this email already exists' };
  }
  const normalizedPhone = normalizePhone(d.phone);
  if (d.phone && (!normalizedPhone || normalizedPhone.length < 10 || normalizedPhone.length > 15)) {
    return { status: 400, error: 'Please enter a valid 10-digit mobile number' };
  }
  if (normalizedPhone) {
    const [existingProfilePhone, existingPortfolioPhone] = await Promise.all([
      StudentProfile.exists({ phone: normalizedPhone }),
      Portfolio.exists({ 'contactInfo.phone': normalizedPhone }),
    ]);
    if (existingProfilePhone || existingPortfolioPhone) {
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

    await SignupVerification.findOneAndUpdate(
      { email: normalizedEmail },
      { $set: { email: normalizedEmail, otpHash, attempts: 0, expiresAt } },
      { upsert: true, new: true }
    );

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

    const verDoc = await SignupVerification.findOne({ email: normalizedEmail });
    if (!verDoc || new Date(verDoc.expiresAt) <= new Date()) {
      return res.status(400).json({ error: 'Verification OTP expired or not found. Please request a new OTP.' });
    }
    if ((verDoc.attempts || 0) >= 5) {
      return res.status(429).json({ error: 'Too many invalid OTP attempts. Please request a new OTP.' });
    }

    if (hashResetToken(otp) !== verDoc.otpHash) {
      verDoc.attempts = (verDoc.attempts || 0) + 1;
      await verDoc.save();
      return res.status(400).json({ error: 'Incorrect verification OTP. Please check your email and try again.' });
    }

    await SignupVerification.deleteOne({ _id: verDoc._id });
    const result = await createRegisteredStudentAccount(d, req, res);
    return res.status(201).json({ ...result, emailVerified: true });
  } catch (err) {
    console.error('Register verify-otp error:', err);
    if (err?.code === 11000 && err?.keyPattern?.email) {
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

    let user = null;

    if (loginType === 'ADMIN') {
      user = await User.findOne({
        role: 'ADMIN',
        $or: [{ adminUserId: rawId }, { studentId: rawId }, { studentId: rawId.toUpperCase() }],
      });
    } else {
      const upper = rawId.toUpperCase();
      user = rawId.includes('@')
        ? await User.findOne({ email: rawId.toLowerCase() })
        : await User.findOne({
            $or: [
              { studentId: upper },
              { registrationId: upper },
              { officialStudentId: upper },
              { studentId: rawId },
              { adminUserId: rawId },
            ],
          });
      if (loginType === 'STUDENT' && user && user.role === 'ADMIN') {
        return res.status(403).json({ error: 'Please use the Admin Login option to sign in as administrator.' });
      }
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

    user.lastLoginAt = new Date();
    await user.save();
    await ensureCompanionDocs(user);

    const token = await createSessionForUser(user, req, res, { rememberMe: Boolean(parsed.data.rememberMe) });
    const fullUser = await loadFullUserByObjectId(user._id);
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

    const upperRaw = rawId.toUpperCase();
    const user = rawId.includes('@')
      ? await User.findOne({ email: rawId.toLowerCase() })
      : await User.findOne({
          $or: [
            { studentId: upperRaw },
            { registrationId: upperRaw },
            { officialStudentId: upperRaw },
            { studentId: rawId },
            { adminUserId: rawId },
          ],
        });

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

    await PasswordResetToken.deleteMany({ userId: user._id, usedAt: null });
    await PasswordResetToken.create({
      tokenHash,
      otpHash,
      attempts: 0,
      userId: user._id,
      expiresAt,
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

    const upperRaw = rawId.toUpperCase();
    const user = rawId.includes('@')
      ? await User.findOne({ email: rawId.toLowerCase() })
      : await User.findOne({
          $or: [{ studentId: upperRaw }, { registrationId: upperRaw }, { officialStudentId: upperRaw }],
        });

    if (!user || user.status !== 'ACTIVE') {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }

    const resetDoc = await PasswordResetToken.findOne({
      userId: user._id,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!resetDoc || !resetDoc.otpHash) {
      return res.status(400).json({ error: 'OTP expired or not found. Please request a new OTP.' });
    }
    if ((resetDoc.attempts || 0) >= 5) {
      return res.status(429).json({ error: 'Too many invalid OTP attempts. Please request a new OTP.' });
    }

    const incomingHash = hashResetToken(otp);
    if (incomingHash !== resetDoc.otpHash) {
      resetDoc.attempts = (resetDoc.attempts || 0) + 1;
      await resetDoc.save();
      return res.status(400).json({ error: 'Incorrect OTP. Please try again.' });
    }

    const verifiedToken = crypto.randomBytes(32).toString('hex');
    resetDoc.tokenHash = hashResetToken(verifiedToken);
    resetDoc.verifiedAt = new Date();
    await resetDoc.save();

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
      resetDoc = await PasswordResetToken.findOne({ tokenHash: hashResetToken(token) });
    } else if (rawId && /^\d{6}$/.test(otp)) {
      const upperRaw = rawId.toUpperCase();
      const targetUser = rawId.includes('@')
        ? await User.findOne({ email: rawId.toLowerCase() }, { _id: 1 }).lean()
        : await User.findOne(
            { $or: [{ studentId: upperRaw }, { registrationId: upperRaw }, { officialStudentId: upperRaw }] },
            { _id: 1 }
          ).lean();
      if (targetUser) {
        resetDoc = await PasswordResetToken.findOne({
          userId: targetUser._id,
          otpHash: hashResetToken(otp),
          usedAt: null,
        }).sort({ createdAt: -1 });
      }
    }

    if (!resetDoc || resetDoc.usedAt || new Date(resetDoc.expiresAt) <= new Date()) {
      return res.status(400).json({ error: 'Verification token or OTP is invalid or has expired' });
    }

    const user = await User.findById(resetDoc.userId);
    if (!user) {
      return res.status(404).json({ error: 'Account not found' });
    }
    if (user.role === 'ADMIN' && resetDoc.purpose !== 'ADMIN_RESET') {
      return res.status(403).json({ error: 'Admin password must be reset via Admin recovery.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.hasPassword = true;
    if (user.authProvider === 'google') {
      user.authProvider = 'both';
    }
    user.passwordChangedAt = new Date();
    user.lastLoginAt = new Date();
    await user.save();

    resetDoc.usedAt = new Date();
    await resetDoc.save();

    await Session.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });

    if (signInAfterReset) {
      const authToken = await createSessionForUser(user, req, res, { rememberMe: true });
      const fullUser = await loadFullUserByObjectId(user._id);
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

    const adminUser = await User.findById(req.user.userId);
    if (!adminUser || adminUser.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Admin account required' });
    }

    const matches = await bcrypt.compare(currentPassword, adminUser.passwordHash);
    if (!matches) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    adminUser.passwordHash = await bcrypt.hash(newPassword, 12);
    adminUser.hasPassword = true;
    adminUser.passwordChangedAt = new Date();
    await adminUser.save();

    // Invalidate ALL active admin sessions and clear session cookie
    await Session.updateMany(
      { userId: adminUser._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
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
    const adminUser = await User.findOne({ role: 'ADMIN', email: verifiedAdminEmail });
    if (!adminUser || adminUser.status !== 'ACTIVE') {
      return res.status(404).json({ error: 'Dedicated admin account is unavailable' });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15-minute expiry

    await PasswordResetToken.deleteMany({ userId: adminUser._id, purpose: 'ADMIN_RESET', usedAt: null });
    await PasswordResetToken.create({
      tokenHash,
      purpose: 'ADMIN_RESET',
      attempts: 0,
      userId: adminUser._id,
      expiresAt,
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
    const resetDoc = await PasswordResetToken.findOne({ tokenHash, purpose: 'ADMIN_RESET' });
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
    const adminUser = await User.findById(resetDoc.userId);
    if (!adminUser || adminUser.role !== 'ADMIN' || adminUser.email !== verifiedAdminEmail) {
      return res.status(403).json({ error: 'Unauthorized password reset target' });
    }

    adminUser.passwordHash = await bcrypt.hash(newPassword, 12);
    adminUser.hasPassword = true;
    adminUser.passwordChangedAt = new Date();
    await adminUser.save();

    resetDoc.usedAt = new Date();
    await resetDoc.save();

    await Session.updateMany(
      { userId: adminUser._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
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
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    if (existingUser.status !== 'ACTIVE') {
      const err = new Error('Your account is currently suspended or inactive. Contact SK Classes admin.');
      err.statusCode = 403;
      throw err;
    }
    existingUser.lastLoginAt = new Date();
    if (!existingUser.authProvider || existingUser.authProvider === 'local') {
      existingUser.authProvider = existingUser.hasPassword === false ? 'google' : 'both';
    }
    await existingUser.save();
    await ensureCompanionDocs(existingUser);
    if (picture) {
      await Portfolio.updateOne(
        { userId: existingUser._id, $or: [{ profilePhoto: '' }, { profilePhoto: { $exists: false } }] },
        { $set: { profilePhoto: picture } }
      );
    }
    const token = await createSessionForUser(existingUser, req, res, { rememberMe: true });
    const fullUser = await loadFullUserByObjectId(existingUser._id);
    const needsPasswordSetup = existingUser.hasPassword === false;
    return { token, user: fullUser, isNewUser: false, needsPasswordSetup };
  }

  const randomSecret = crypto.randomBytes(24).toString('hex');
  const passwordHash = await bcrypt.hash(randomSecret, 12);
  const chosenCourse = course || null;
  const { firstName, middleName, lastName } = splitNameParts(name);

  let createdUser = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const registrationId = await generateNextRegistrationId();
    try {
      createdUser = await User.create({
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
      });
      break;
    } catch (err) {
      if (err?.code === 11000 && (err?.keyPattern?.studentId || err?.keyPattern?.registrationId) && attempt < 4) {
        continue;
      }
      throw err;
    }
  }

  await ensureCompanionDocs(createdUser, {
    registrationId: createdUser.registrationId,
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
  });
  await Activity.create({
    type: 'STUDENT_REGISTERED',
    description: `${createdUser.name} created a user account with Google (${createdUser.registrationId})`,
    relatedRecordId: createdUser._id.toString(),
    actorUserId: createdUser._id,
    actorRole: 'STUDENT',
  });

  const token = await createSessionForUser(createdUser, req, res, { rememberMe: true });
  const fullUser = await loadFullUserByObjectId(createdUser._id);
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
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (user.role === 'ADMIN') {
      const pwErr = validateStrongAdminPassword(newPassword);
      if (pwErr) return res.status(400).json({ error: pwErr });
    }
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.hasPassword = true;
    user.authProvider = user.authProvider === 'google' ? 'both' : user.authProvider || 'local';
    user.passwordChangedAt = new Date();
    await user.save();

    await Session.updateMany(
      { userId: user._id, jti: { $ne: req.user.jti }, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );

    const fullUser = await loadFullUserByObjectId(user._id);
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

    const userDoc = await User.findById(targetUserId);
    if (!userDoc) return res.status(404).json({ error: 'User not found' });
    await ensureCompanionDocs(userDoc);

    const setFields = {};
    const profileSync = {};
    if (d.profilePhoto !== undefined) setFields.profilePhoto = d.profilePhoto.trim();
    if (d.headline !== undefined) setFields.headline = d.headline.trim();
    if (d.portfolioDescription !== undefined || d.bio !== undefined) {
      setFields.portfolioDescription = String(d.portfolioDescription ?? d.bio ?? '').trim();
    }
    if (Array.isArray(d.skills)) {
      setFields.skills = d.skills.map((s) => s.trim()).filter(Boolean);
    }
    if (Array.isArray(d.programmingLanguages)) {
      setFields.programmingLanguages = d.programmingLanguages.map((s) => s.trim()).filter(Boolean);
    }
    if (Array.isArray(d.certificates)) {
      setFields.certificates = d.certificates;
    }
    if (Array.isArray(d.educationDetails)) {
      setFields.educationDetails = d.educationDetails;
    }
    if (d.phone !== undefined) {
      const rawPhone = String(d.phone || '').trim();
      const nextPhone = normalizePhone(rawPhone);
      if (rawPhone && (!nextPhone || nextPhone.length < 10 || nextPhone.length > 15)) {
        return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number' });
      }
      if (nextPhone) {
        const phoneClash = await StudentProfile.exists({ phone: nextPhone, userId: { $ne: userDoc._id } });
        if (phoneClash) {
          return res.status(409).json({ error: 'Another student account already uses this mobile number' });
        }
      }
      setFields['contactInfo.phone'] = nextPhone || '';
      profileSync.phone = nextPhone || null;
    }
    if (d.whatsapp !== undefined) {
      const rawWa = String(d.whatsapp || '').trim();
      const nextWa = normalizePhone(rawWa) || rawWa;
      setFields['contactInfo.whatsapp'] = nextWa;
      profileSync.whatsapp = nextWa || null;
    }
    if (d.city !== undefined) {
      const nextCity = String(d.city || '').trim();
      setFields['contactInfo.city'] = nextCity;
      profileSync.city = nextCity || null;
    }
    if (d.state !== undefined) {
      const nextState = String(d.state || '').trim();
      setFields['contactInfo.state'] = nextState;
      profileSync.state = nextState || null;
    }
    if (d.githubUrl !== undefined) setFields['contactInfo.githubUrl'] = (d.githubUrl || '').trim();
    if (d.linkedinUrl !== undefined) setFields['contactInfo.linkedinUrl'] = (d.linkedinUrl || '').trim();
    if (d.websiteUrl !== undefined) setFields['contactInfo.websiteUrl'] = (d.websiteUrl || '').trim();

    if (Object.keys(setFields).length > 0) {
      await Portfolio.updateOne({ userId: userDoc._id }, { $set: setFields });
    }
    if (Object.keys(profileSync).length > 0) {
      await StudentProfile.updateOne({ userId: userDoc._id }, { $set: profileSync });
    }
    if (Object.keys(setFields).length > 0 || Object.keys(profileSync).length > 0) {
      await Activity.create({
        type: 'STUDENT_DETAILS_UPDATED',
        description: `${userDoc.name} updated their profile details`,
        relatedRecordId: userDoc._id.toString(),
        actorUserId: req.user.userId,
        actorRole: req.user.role,
      });
    }

    const fullUser = await loadFullUserByObjectId(userDoc._id);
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
    const projects = await Project.find({ userId: targetUserId }).sort({ createdAt: -1 }).lean();
    return res.json({
      projects: projects.map((p) => ({
        id: p._id.toString(),
        userId: p.userId.toString(),
        title: p.title,
        description: p.description,
        techStack: p.techStack,
        repoUrl: p.repoUrl || null,
        liveUrl: p.liveUrl || null,
        createdAt: p.createdAt,
      })),
    });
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

    const portfolio = await Portfolio.findOne({ userId: targetUserId }).lean();
    const project = await Project.create({
      userId: targetUserId,
      portfolioId: portfolio?._id || null,
      title: parsed.data.title.trim(),
      description: parsed.data.description.trim(),
      techStack: parsed.data.techStack.trim(),
      repoUrl: parsed.data.repoUrl ? parsed.data.repoUrl.trim() : null,
      liveUrl: parsed.data.liveUrl ? parsed.data.liveUrl.trim() : null,
    });

    return res.status(201).json({
      project: {
        id: project._id.toString(),
        userId: project.userId.toString(),
        title: project.title,
        description: project.description,
        techStack: project.techStack,
        repoUrl: project.repoUrl,
        liveUrl: project.liveUrl,
        createdAt: project.createdAt,
      },
    });
  } catch (err) {
    console.error('Create project error:', err);
    return res.status(500).json({ error: 'Failed to add portfolio project' });
  }
});

app.patch('/api/auth/projects/:id', authenticateToken, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid project ID' });
    }
    const existing = await Project.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Project not found' });
    }
    if (existing.userId.toString() !== req.user.userId && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Forbidden: You can only modify your own projects.' });
    }
    const parsed = projectSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    Object.assign(existing, {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title.trim() } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description.trim() } : {}),
      ...(parsed.data.techStack !== undefined ? { techStack: parsed.data.techStack.trim() } : {}),
      ...(parsed.data.repoUrl !== undefined ? { repoUrl: parsed.data.repoUrl?.trim() || null } : {}),
      ...(parsed.data.liveUrl !== undefined ? { liveUrl: parsed.data.liveUrl?.trim() || null } : {}),
    });
    await existing.save();
    return res.json({ project: { ...existing.toObject(), id: existing._id.toString() } });
  } catch (err) {
    console.error('Update project error:', err);
    return res.status(500).json({ error: 'Failed to update project' });
  }
});

app.delete('/api/auth/projects/:id', authenticateToken, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid project ID' });
    }
    const existing = await Project.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Project not found' });
    }
    if (existing.userId.toString() !== req.user.userId && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Forbidden: You can only delete your own projects.' });
    }
    await Project.deleteOne({ _id: existing._id });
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
  const userIds = users.map((u) => u._id);
  const [profiles, portfolios, projects, progresses, admissions] = await Promise.all([
    StudentProfile.find({ userId: { $in: userIds } }).lean(),
    Portfolio.find({ userId: { $in: userIds } }).lean(),
    Project.find({ userId: { $in: userIds } }).lean(),
    StudentProgress.find({ userId: { $in: userIds } }).lean(),
    AdmissionApplication.find({ submittedByUserId: { $in: userIds } })
      .sort({ status: 1, submittedAt: -1 })
      .lean(),
  ]);

  const profileMap = new Map(profiles.map((p) => [p.userId.toString(), p]));
  const portfolioMap = new Map(portfolios.map((p) => [p.userId.toString(), p]));
  const progressMap = new Map(progresses.map((p) => [p.userId.toString(), p]));
  const admissionMap = new Map();
  for (const adm of admissions) {
    if (adm.submittedByUserId) {
      const k = adm.submittedByUserId.toString();
      if (!admissionMap.has(k)) admissionMap.set(k, adm);
    }
  }
  const projectMap = new Map();
  for (const pr of projects) {
    const k = pr.userId.toString();
    if (!projectMap.has(k)) projectMap.set(k, []);
    projectMap.get(k).push(pr);
  }

  return users.map((u) => {
    const uid = u._id.toString();
    return buildComposedUser(
      u,
      profileMap.get(uid),
      portfolioMap.get(uid),
      projectMap.get(uid) || [],
      progressMap.get(uid),
      admissionMap.get(uid) || null
    );
  });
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
    const users = await User.find({ role: 'STUDENT', isOfficialStudent: true })
      .sort({ officialRegisteredAt: -1, createdAt: -1 })
      .lean();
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
    const sid = req.params.studentId.trim().toUpperCase();
    const user = await User.findOne({
      $or: [{ studentId: sid }, { registrationId: sid }, { officialStudentId: sid }],
    }).lean();
    if (!user) {
      return res.status(404).json({ error: 'Student portfolio not found' });
    }

    if (
      !isOwnerOrAdmin(req.user, user._id.toString()) &&
      !isOwnerOrAdmin(req.user, user.studentId) &&
      !isOwnerOrAdmin(req.user, user.registrationId) &&
      !isOwnerOrAdmin(req.user, user.officialStudentId)
    ) {
      return res.status(403).json({
        error: 'Access denied: A student portfolio can only be viewed by its owner or SK Classes Admin.',
      });
    }

    const portfolio = await loadFullUserByObjectId(user._id);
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
    const docs = await Notification.find(filter).sort({ createdAt: -1 }).limit(50).lean();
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
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid notification ID' });
    }
    const visibility = buildNotificationFilterForUser(req.user);
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, ...visibility },
      { $addToSet: { readByUserIds: req.user.userId } },
      { new: true }
    ).lean();
    if (!updated) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    const allDocs = await Notification.find(visibility).select({ readByUserIds: 1 }).lean();
    const uid = String(req.user.userId);
    const unreadCount = allDocs.filter(
      (d) => !(Array.isArray(d.readByUserIds) && d.readByUserIds.some((id) => id.toString() === uid))
    ).length;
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
    const visibility = buildNotificationFilterForUser(req.user);
    await Notification.updateMany(visibility, {
      $addToSet: { readByUserIds: req.user.userId },
    });
    return res.json({ markedAll: true, unreadCount: 0 });
  } catch (err) {
    console.error('Mark all notifications read error:', err);
    return res.status(500).json({ error: 'Failed to mark all notifications as read' });
  }
});

/**
 * Admin Routes (JWT Session + ADMIN role)
 */
const SELF_REGISTERED_FILTER = {
  role: 'STUDENT',
  $or: [
    { isSelfRegistered: true },
    { isSelfRegistered: { $exists: false }, isOfficialStudent: { $ne: true } },
  ],
};

app.get('/api/auth/admin/registrations', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 100);
    const status = String(req.query.status || '').trim().toUpperCase();
    const dateFrom = String(req.query.dateFrom || '').trim();
    const dateTo = String(req.query.dateTo || '').trim();
    if (status && !['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid account status' });
    }

    const andConditions = [SELF_REGISTERED_FILTER];
    if (status) andConditions.push({ status });
    if (dateFrom || dateTo) {
      const createdRange = {};
      if (dateFrom) {
        const start = new Date(`${dateFrom}T00:00:00.000Z`);
        if (Number.isNaN(start.getTime())) {
          return res.status(400).json({ error: 'Invalid start date' });
        }
        createdRange.$gte = start;
      }
      if (dateTo) {
        const end = new Date(`${dateTo}T23:59:59.999Z`);
        if (Number.isNaN(end.getTime())) {
          return res.status(400).json({ error: 'Invalid end date' });
        }
        createdRange.$lte = end;
      }
      andConditions.push({ createdAt: createdRange });
    }
    if (q) {
      const match = new RegExp(escapeRegExp(q), 'i');
      andConditions.push({
        $or: [
          { name: match },
          { firstName: match },
          { lastName: match },
          { email: match },
          { registrationId: match },
          { studentId: match },
        ],
      });
    }

    const filter = andConditions.length === 1 ? andConditions[0] : { $and: andConditions };
    const users = await User.find(filter).sort({ createdAt: -1 }).lean();
    const composed = await composeUsersBatch(users);
    const registrations = composed.map((student) => ({
      ...student,
      registrationId: student.registrationId || student.studentId,
      registeredAt: student.createdAt,
    }));

    return res.json({ registrations });
  } catch (err) {
    console.error('Admin registrations error:', err);
    return res.status(500).json({ error: 'Failed to load registrations' });
  }
});

app.get('/api/auth/admin/dashboard', authenticateToken, requireAdmin, async (_req, res) => {
  try {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
    const [
      totalRegistrations,
      officialStudents,
      activeStudents,
      totalContactEnquiries,
      pendingContactEnquiries,
      inProgressContactEnquiries,
      resolvedContactEnquiries,
      totalJoinUs,
      pendingJoinUs,
      approvedJoinUs,
      rejectedJoinUs,
      registrationMonths,
      officialStudentMonths,
      enquiryMonths,
      joinUsMonths,
      recentRegistrations,
      recentEnquiriesRaw,
      recentAdmissionsRaw,
    ] = await Promise.all([
      User.countDocuments(SELF_REGISTERED_FILTER),
      User.countDocuments({ role: 'STUDENT', isOfficialStudent: true }),
      User.countDocuments({ role: 'STUDENT', isOfficialStudent: true, status: 'ACTIVE' }),
      Enquiry.countDocuments({}),
      Enquiry.countDocuments({ status: { $in: ['PENDING', 'NEW'] } }),
      Enquiry.countDocuments({ status: { $in: ['IN_PROGRESS', 'CONTACTED'] } }),
      Enquiry.countDocuments({ status: { $in: ['RESOLVED', 'CONVERTED', 'CLOSED'] } }),
      AdmissionApplication.countDocuments({}),
      AdmissionApplication.countDocuments({ status: { $in: ['IN_PROCESS', 'PENDING'] } }),
      AdmissionApplication.countDocuments({ status: 'APPROVED' }),
      AdmissionApplication.countDocuments({ status: 'REJECTED' }),
      User.aggregate([
        { $match: { ...SELF_REGISTERED_FILTER, createdAt: { $gte: monthStart } } },
        {
          $group: {
            _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
      ]),
      User.aggregate([
        { $match: { role: 'STUDENT', isOfficialStudent: true, createdAt: { $gte: monthStart } } },
        {
          $group: {
            _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
      ]),
      Enquiry.aggregate([
        { $match: { createdAt: { $gte: monthStart } } },
        {
          $group: {
            _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
      ]),
      AdmissionApplication.aggregate([
        { $match: { submittedAt: { $gte: monthStart } } },
        {
          $group: {
            _id: { year: { $year: '$submittedAt' }, month: { $month: '$submittedAt' } },
            count: { $sum: 1 },
          },
        },
      ]),
      User.find(SELF_REGISTERED_FILTER)
        .select('_id studentId registrationId firstName middleName lastName name email status createdAt')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Enquiry.find({})
        .select('_id name email phone subject course status createdAt')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      AdmissionApplication.find({})
        .select('_id applicationId fullName email mobile course batchTiming status submittedAt')
        .sort({ submittedAt: -1 })
        .limit(5)
        .lean(),
    ]);

    const countsByMonth = (rows) =>
      new Map(rows.map((row) => [`${row._id.year}-${String(row._id.month).padStart(2, '0')}`, row.count]));
    const registrationCounts = countsByMonth(registrationMonths);
    const officialCounts = countsByMonth(officialStudentMonths);
    const enquiryCounts = countsByMonth(enquiryMonths);
    const joinUsCounts = countsByMonth(joinUsMonths);
    const monthly = [];
    for (let offset = 0; offset < 12; offset += 1) {
      const date = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + offset, 1));
      const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
      monthly.push({
        month: key,
        label: date.toLocaleString('en', { month: 'short', timeZone: 'UTC' }),
        registrations: registrationCounts.get(key) || 0,
        officialStudents: officialCounts.get(key) || 0,
        enquiries: (enquiryCounts.get(key) || 0) + (joinUsCounts.get(key) || 0),
        joinUs: joinUsCounts.get(key) || 0,
      });
    }

    const totalEnquiries = totalJoinUs + totalContactEnquiries;
    const pendingEnquiries = pendingJoinUs + pendingContactEnquiries;
    const resolvedEnquiries = approvedJoinUs + rejectedJoinUs + resolvedContactEnquiries;

    return res.json({
      metrics: {
        totalRegistrations,
        officialStudents,
        activeStudents,
        totalEnquiries,
        pendingEnquiries,
        inProgressEnquiries: inProgressContactEnquiries,
        resolvedEnquiries,
        newEnquiries: pendingEnquiries,
        convertedEnquiries: resolvedEnquiries,
        totalJoinUs,
        pendingJoinUs,
        approvedJoinUs,
        rejectedJoinUs,
      },
      enquiryStats: {
        pending: pendingEnquiries,
        approved: approvedJoinUs,
        rejected: rejectedJoinUs,
        inProgress: inProgressContactEnquiries,
        resolved: resolvedContactEnquiries,
      },
      monthly,
      recentRegistrations: recentRegistrations.map((user) => ({
        ...user,
        id: user._id.toString(),
        registrationId: user.registrationId || user.studentId,
      })),
      recentEnquiries: recentEnquiriesRaw.map((enquiry) => ({
        ...enquiry,
        id: enquiry._id.toString(),
        subject: enquiry.subject || enquiry.course || 'General Enquiry',
        status: normalizeEnquiryStatusForDashboard(enquiry.status),
      })),
      recentAdmissions: recentAdmissionsRaw.map((adm) => ({
        ...adm,
        id: adm._id.toString(),
      })),
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    return res.status(500).json({ error: 'Failed to load dashboard data' });
  }
});

app.get('/api/auth/admin/announcements', authenticateToken, requireAdmin, async (_req, res) => {
  try {
    const docs = await Notification.find({ type: 'ANNOUNCEMENT' }).sort({ createdAt: -1 }).limit(100).lean();
    return res.json({
      announcements: docs.map((d) => ({
        id: d._id.toString(),
        title: d.title,
        message: d.message,
        priority: d.priority || 'NORMAL',
        readCount: Array.isArray(d.readByUserIds) ? d.readByUserIds.length : 0,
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

    const created = await createAnnouncementNotification({
      title,
      message,
      priority: ['NORMAL', 'IMPORTANT', 'URGENT'].includes(priority) ? priority : 'NORMAL',
      adminUserId: req.user.userId,
    });

    await Activity.create({
      type: 'ANNOUNCEMENT_PUBLISHED',
      description: `Admin published announcement: ${created.title}`,
      relatedRecordId: created._id.toString(),
      actorUserId: req.user.userId,
      actorRole: req.user.role,
    });

    return res.status(201).json({
      announcement: {
        id: created._id.toString(),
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
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid announcement ID' });
    }
    await Notification.deleteOne({ _id: req.params.id, type: 'ANNOUNCEMENT' });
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
    const activities = await Activity.find({})
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .lean();
    return res.json({
      activities: activities.map((activity) => ({ ...activity, id: activity._id.toString() })),
    });
  } catch (err) {
    console.error('Admin activities error:', err);
    return res.status(500).json({ error: 'Failed to load recent activity' });
  }
});

app.get('/api/auth/admin/students', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const scope = String(req.query.scope || 'official').trim().toLowerCase();
    const filter = scope === 'all' ? {} : { role: 'STUDENT', isOfficialStudent: true };
    const users = await User.find(filter).sort({ officialRegisteredAt: -1, createdAt: -1 }).lean();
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
    const upper = idParam.toUpperCase();
    const user = mongoose.isValidObjectId(idParam)
      ? await User.findById(idParam).lean()
      : await User.findOne({
          $or: [{ studentId: upper }, { registrationId: upper }, { officialStudentId: upper }],
        }).lean();
    if (!user) return res.status(404).json({ error: 'Student not found' });

    const [fullUser, submissions] = await Promise.all([
      loadFullUserByObjectId(user._id),
      Submission.find({ userId: user._id }).sort({ createdAt: -1 }).limit(30).lean(),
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

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      if (existing.role === 'ADMIN' || existing.isOfficialStudent) {
        return res.status(409).json({ error: 'An official student or admin account with this email already exists' });
      }
      // Upgrade an existing regular signup user (S###) into an Official Student (SKS-0001-2026)
      // while preserving their Registration ID (S###) and signup visibility in Registrations.
      let officialStudentId = null;
      for (let attempt = 0; attempt < 5; attempt++) {
        officialStudentId = await generateNextOfficialStudentId();
        try {
          existing.officialStudentId = officialStudentId;
          existing.studentId = officialStudentId;
          existing.isOfficialStudent = true;
          existing.officialRegisteredAt = new Date();
          if (d.name && d.name.trim()) existing.name = d.name.trim();
          if (firstName) existing.firstName = existing.firstName || firstName;
          if (middleName) existing.middleName = existing.middleName || middleName;
          if (lastName) existing.lastName = existing.lastName || lastName;
          await existing.save();
          break;
        } catch (err) {
          if (err?.code === 11000 && (err?.keyPattern?.studentId || err?.keyPattern?.officialStudentId) && attempt < 4) {
            continue;
          }
          throw err;
        }
      }

      await ensureCompanionDocs(existing, {
        officialStudentId,
        course: chosenCourse,
        batchTiming,
        city: d.city || null,
        phone: normalizedPhone,
      });
      await StudentProfile.updateOne(
        { userId: existing._id },
        {
          $set: {
            studentId: officialStudentId,
            officialStudentId,
            course: chosenCourse,
            batchTiming,
            ...(d.city ? { city: d.city.trim() } : {}),
            ...(normalizedPhone ? { phone: normalizedPhone, whatsapp: normalizedPhone } : {}),
          },
        }
      );
      await Portfolio.updateOne(
        { userId: existing._id },
        {
          $set: {
            studentId: officialStudentId,
            studentName: existing.name,
            ...(d.city ? { 'contactInfo.city': d.city.trim() } : {}),
            ...(normalizedPhone ? { 'contactInfo.phone': normalizedPhone } : {}),
          },
        }
      );
      await Activity.create({
        type: 'STUDENT_REGISTERED',
        description: `${existing.name} was officially registered in SK Classes (${officialStudentId})`,
        relatedRecordId: existing._id.toString(),
        actorUserId: req.user.userId,
        actorRole: req.user.role,
      });
      await Notification.create({
        recipientUserId: existing._id,
        recipientEmail: existing.email,
        audience: 'USER',
        type: 'ANNOUNCEMENT',
        title: `Official SK Classes Student ID Assigned (${officialStudentId})`,
        message: `Welcome ${existing.name}! You have been officially registered by SK Classes Admin for ${chosenCourse} (${batchTiming} Batch). Your Official Student ID is ${officialStudentId}.`,
        priority: 'IMPORTANT',
        metadata: { officialStudentId, course: chosenCourse, batchTiming },
        createdBy: req.user.userId,
      });

      const fullUser = await loadFullUserByObjectId(existing._id);
      return res.status(201).json({ student: fullUser, promotedFromRegistration: true });
    }

    const passwordHash = await bcrypt.hash(d.password, 12);
    let created = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const officialStudentId = await generateNextOfficialStudentId();
      try {
        created = await User.create({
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
        });
        break;
      } catch (err) {
        if (err?.code === 11000 && (err?.keyPattern?.studentId || err?.keyPattern?.officialStudentId) && attempt < 4) {
          continue;
        }
        throw err;
      }
    }

    await ensureCompanionDocs(created, {
      officialStudentId: created.officialStudentId,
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
    });
    await Activity.create({
      type: 'STUDENT_REGISTERED',
      description: `${created.name} was officially registered as a student by an administrator (${created.officialStudentId})`,
      relatedRecordId: created._id.toString(),
      actorUserId: req.user.userId,
      actorRole: req.user.role,
    });

    const fullUser = await loadFullUserByObjectId(created._id);
    return res.status(201).json({ student: fullUser });
  } catch (err) {
    console.error('Admin create student error:', err);
    if (err?.code === 11000 && err?.keyPattern?.email) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    return res.status(500).json({ error: 'Failed to create student account' });
  }
});

app.patch('/api/auth/admin/students/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid student ID' });
    }
    const b = req.body || {};
    const userDoc = await User.findById(req.params.id);
    if (!userDoc) return res.status(404).json({ error: 'Student not found' });
    if (userDoc.role === 'ADMIN' || userDoc.adminUserId) {
      return res.status(403).json({ error: 'Dedicated Admin User ID and account are locked against student edits.' });
    }
    await ensureCompanionDocs(userDoc);
    const previousName = userDoc.name;
    const previousEmail = userDoc.email;
    const previousStatus = userDoc.status;
    const previousRole = userDoc.role;
    const [existingProfile, existingPortfolio] = await Promise.all([
      StudentProfile.findOne({ userId: userDoc._id }).lean(),
      Portfolio.findOne({ userId: userDoc._id }).lean(),
    ]);

    if (b.name !== undefined) {
      const nextName = String(b.name || '').trim();
      if (nextName.length < 2) {
        return res.status(400).json({ error: 'Student name must be at least 2 characters' });
      }
      userDoc.name = nextName;
    }
    if (b.email !== undefined) {
      const nextEmail = String(b.email || '').toLowerCase().trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address' });
      }
      const emailClash = await User.exists({ email: nextEmail, _id: { $ne: userDoc._id } });
      if (emailClash) {
        return res.status(409).json({ error: 'Another account already uses this email address' });
      }
      userDoc.email = nextEmail;
    }
    if (b.phone !== undefined) {
      const rawPhone = String(b.phone || '').trim();
      const nextPhone = normalizePhone(rawPhone);
      if (rawPhone && (!nextPhone || nextPhone.length < 10 || nextPhone.length > 15)) {
        return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number' });
      }
      if (nextPhone) {
        const phoneClash = await StudentProfile.exists({ phone: nextPhone, userId: { $ne: userDoc._id } });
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
      userDoc.status = b.status;
      if (b.status !== 'ACTIVE') {
        await Session.updateMany({ userId: userDoc._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
      }
    }
    if (b.role && ['STUDENT', 'ADMIN'].includes(b.role)) {
      userDoc.role = b.role;
      if (b.role === 'ADMIN' && !userDoc.adminUserId) {
        userDoc.adminUserId = userDoc.studentId;
      }
    }
    await userDoc.save();

    const profileUpdates = {};
    if (b.name) profileUpdates.fullName = String(b.name).trim();
    if (b.email) profileUpdates.email = String(b.email).toLowerCase().trim();
    if (b.fatherName !== undefined) profileUpdates.fatherName = b.fatherName ? String(b.fatherName).trim() : null;
    if (b.motherName !== undefined) profileUpdates.motherName = b.motherName ? String(b.motherName).trim() : null;
    if (b.dob !== undefined) profileUpdates.dob = b.dob ? String(b.dob).trim() : null;
    if (b.gender !== undefined) profileUpdates.gender = b.gender ? String(b.gender).trim() : null;
    if (b.phone !== undefined) {
      const normalized = normalizePhone(b.phone);
      profileUpdates.phone = normalized || null;
    }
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

    if (Object.keys(profileUpdates).length > 0) {
      await StudentProfile.updateOne({ userId: userDoc._id }, { $set: profileUpdates });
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
    if (b.phone !== undefined) portfolioUpdates['contactInfo.phone'] = b.phone ? String(b.phone).trim() : '';
    if (b.whatsapp !== undefined) {
      portfolioUpdates['contactInfo.whatsapp'] = b.whatsapp ? String(b.whatsapp).trim() : '';
    }
    if (b.city !== undefined) portfolioUpdates['contactInfo.city'] = b.city ? String(b.city).trim() : '';
    if (b.state !== undefined) portfolioUpdates['contactInfo.state'] = b.state ? String(b.state).trim() : '';
    if (b.githubUrl !== undefined) {
      portfolioUpdates['contactInfo.githubUrl'] = b.githubUrl ? String(b.githubUrl).trim() : '';
    }
    if (b.linkedinUrl !== undefined) {
      portfolioUpdates['contactInfo.linkedinUrl'] = b.linkedinUrl ? String(b.linkedinUrl).trim() : '';
    }
    if (b.websiteUrl !== undefined) {
      portfolioUpdates['contactInfo.websiteUrl'] = b.websiteUrl ? String(b.websiteUrl).trim() : '';
    }

    if (Object.keys(portfolioUpdates).length > 0) {
      await Portfolio.updateOne({ userId: userDoc._id }, { $set: portfolioUpdates });
    }

    const profileChanged = Object.entries(profileUpdates).some(
      ([key, value]) => JSON.stringify(existingProfile?.[key]) !== JSON.stringify(value)
    );
    const portfolioChanged = Object.entries(portfolioUpdates).some(([key, value]) => {
      const current = key.split('.').reduce((entry, part) => entry?.[part], existingPortfolio);
      return JSON.stringify(current) !== JSON.stringify(value);
    });
    if (
      previousName !== userDoc.name ||
      previousEmail !== userDoc.email ||
      profileChanged ||
      portfolioChanged
    ) {
      await Activity.create({
        type: 'STUDENT_DETAILS_UPDATED',
        description: `${userDoc.name} had their student details updated by an administrator`,
        relatedRecordId: userDoc._id.toString(),
        actorUserId: req.user.userId,
        actorRole: req.user.role,
      });
    }
    if (previousStatus !== userDoc.status) {
      await Activity.create({
        type: 'ACCOUNT_STATUS_CHANGED',
        description: `${userDoc.name}'s account status changed from ${previousStatus} to ${userDoc.status}`,
        relatedRecordId: userDoc._id.toString(),
        actorUserId: req.user.userId,
        actorRole: req.user.role,
      });
    }
    if (previousRole !== userDoc.role) {
      await Activity.create({
        type: 'ADMIN_ACTION',
        description: `${userDoc.name}'s role changed from ${previousRole} to ${userDoc.role}`,
        relatedRecordId: userDoc._id.toString(),
        actorUserId: req.user.userId,
        actorRole: req.user.role,
      });
    }

    const fullUser = await loadFullUserByObjectId(userDoc._id);
    return res.json({ student: fullUser });
  } catch (err) {
    console.error('Admin update student error:', err);
    return res.status(500).json({ error: 'Failed to update student' });
  }
});

app.delete('/api/auth/admin/students/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid student ID' });
    }
    if (req.params.id === req.user.userId) {
      return res.status(400).json({ error: 'Cannot delete your own admin account' });
    }
    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'Student not found' });
    }

    await Promise.all([
      StudentProfile.deleteMany({ userId: target._id }),
      Portfolio.deleteMany({ userId: target._id }),
      Project.deleteMany({ userId: target._id }),
      StudentProgress.deleteMany({ userId: target._id }),
      Submission.deleteMany({ userId: target._id }),
      CodeSnippet.deleteMany({ userId: target._id }),
      Session.deleteMany({ userId: target._id }),
      PasswordResetToken.deleteMany({ userId: target._id }),
      ChatSession.deleteMany({ userId: target._id.toString() }),
      Notification.deleteMany({ recipientUserId: target._id }),
      Notification.updateMany({ readByUserIds: target._id }, { $pull: { readByUserIds: target._id } }),
      User.deleteOne({ _id: target._id }),
    ]);

    await Activity.create({
      type: 'ADMIN_ACTION',
      description: `Administrator deleted student account ${target.name} (${target.studentId})`,
      relatedRecordId: target._id.toString(),
      actorUserId: req.user.userId,
      actorRole: req.user.role,
    });

    return res.json({ deleted: true });
  } catch (err) {
    console.error('Admin delete student error:', err);
    return res.status(500).json({ error: 'Failed to delete student' });
  }
});

if (require.main === module) {
  startServiceWithMongo({
    app,
    port: PORT,
    serviceName: 'auth-service',
    onConnected: seedDefaultAccountsIfEmpty,
  });
}

module.exports = { app, onConnected: seedDefaultAccountsIfEmpty };
