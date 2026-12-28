const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { z } = require('zod');

const { getConnectionStatus, requireDbMiddleware, startServiceWithDb, withTransaction } = require('../../shared/db');
const { isDuplicateEntryError } = require('../../shared/repositories/common');
const admissionRepo = require('../../shared/repositories/admissionRepo');
const activityRepo = require('../../shared/repositories/activityRepo');
const { authenticateToken, optionalAuth, requireAdmin, getSessionSecret, cookieParser } = require('../../shared/authMiddleware');
const { createApplicationDecisionNotification } = require('../../shared/notificationHelpers');

const app = express();
const PORT = process.env.PORT || 4008;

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
app.use(express.json({ limit: '1mb' }));

app.use(requireDbMiddleware);

const admissionSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  fatherName: z.string().min(2, "Father's name is required"),
  motherName: z.string().optional().nullable(),
  dob: z.string().min(1, 'Date of birth is required'),
  gender: z.enum(['Male', 'Female', 'Other']),
  email: z.string().email('Valid email is required'),
  mobile: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  whatsapp: z.string().optional().nullable(),
  address: z.string().min(5, 'Full address is required'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  pincode: z.string().regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code'),
  course: z.string().min(1, 'Course selection is required'),
  batchTiming: z.string().min(1, 'Preferred batch timing is required'),
  education: z.string().min(1, 'Current education is required'),
  source: z.string().optional().nullable(),
  message: z.string().optional().nullable(),
});

const applyBuckets = new Map();
function admissionRateLimit(req, res, next) {
  const now = Date.now();
  if (applyBuckets.size > 3000) {
    for (const [k, v] of applyBuckets.entries()) {
      if (v.resetAt <= now) applyBuckets.delete(k);
    }
  }
  const ip = String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
  const key = `adm:${ip}`;
  let bucket = applyBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + 15 * 60 * 1000 };
    applyBuckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > 20) {
    return res.status(429).json({ error: 'Too many admission requests. Please wait a few minutes and try again.' });
  }
  return next();
}

function createReceiptToken(applicationId) {
  return crypto.createHmac('sha256', getSessionSecret()).update(`receipt:${applicationId}`).digest('hex');
}

function verifyReceiptToken(applicationId, token) {
  if (!token || typeof token !== 'string') return false;
  const expected = createReceiptToken(applicationId);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(token.trim(), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'admission-service', port: PORT, database: getConnectionStatus() });
});

app.post('/api/admission/apply', admissionRateLimit, optionalAuth, async (req, res) => {
  try {
    const parsed = admissionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0].message,
        issues: parsed.error.issues,
      });
    }

    const data = parsed.data;
    const dobDate = new Date(data.dob);
    if (Number.isNaN(dobDate.getTime())) {
      return res.status(400).json({ error: 'Invalid date of birth' });
    }

    const recentDuplicate = await admissionRepo.findRecentDuplicateAdmission({
      email: data.email.trim().toLowerCase(),
      mobile: data.mobile.trim(),
      course: data.course,
      sinceDate: new Date(Date.now() - 60 * 1000),
    });
    if (recentDuplicate) {
      return res.status(409).json({
        error: `Application ${recentDuplicate.applicationId} was already submitted just now.`,
      });
    }

    let created = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        created = await withTransaction(async (conn) => {
          const applicationId = await admissionRepo.generateNextApplicationId(conn);
          const appRow = await admissionRepo.createAdmission(
            {
              applicationId,
              submittedByUserId: req.user?.userId || null,
              fullName: data.fullName.trim(),
              fatherName: data.fatherName.trim(),
              motherName: data.motherName ? data.motherName.trim() : null,
              dob: dobDate,
              gender: data.gender,
              email: data.email.trim().toLowerCase(),
              mobile: data.mobile.trim(),
              whatsapp: data.whatsapp && data.whatsapp.trim() ? data.whatsapp.trim() : data.mobile.trim(),
              address: data.address.trim(),
              city: data.city.trim(),
              state: data.state.trim(),
              pincode: data.pincode.trim(),
              course: data.course,
              batchTiming: data.batchTiming,
              education: data.education,
              source: data.source || null,
              message: data.message ? data.message.trim() : null,
              status: 'IN_PROCESS',
            },
            conn
          );

          await activityRepo.createActivity(
            {
              type: 'ADMISSION_SUBMITTED',
              description: `New Join Us application ${appRow.applicationId} submitted by ${appRow.fullName} (${appRow.course})`,
              relatedRecordId: appRow.id,
              actorUserId: req.user?.userId || null,
              actorRole: req.user?.role || 'SYSTEM',
            },
            conn
          );

          return appRow;
        });
        break;
      } catch (err) {
        if (isDuplicateEntryError(err) && attempt < 4) continue;
        throw err;
      }
    }

    const receiptToken = createReceiptToken(created.applicationId);
    return res.status(201).json({
      applicationId: created.applicationId,
      receiptToken,
      submittedAt: created.submittedAt,
      applicantName: created.fullName,
      course: created.course,
      application: created,
    });
  } catch (err) {
    console.error('Admission apply error:', err);
    return res.status(500).json({ error: 'Failed to submit admission application' });
  }
});

app.get('/api/admission/admin/list', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const status = req.query.status ? String(req.query.status) : undefined;
    const applications = await admissionRepo.listAdmissions({ status });
    return res.json({ applications });
  } catch (err) {
    console.error('Admin admission list error:', err);
    return res.status(500).json({ error: 'Failed to load applications' });
  }
});

app.patch('/api/admission/admin/:applicationId/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const nextStatus = String(req.body?.status || '').trim().toUpperCase();
    if (!['APPROVED', 'REJECTED'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid status. Only APPROVED or REJECTED actions are allowed.' });
    }

    const outcome = await withTransaction(async (conn) => {
      const application = await admissionRepo.findAdmissionByApplicationId(req.params.applicationId, conn, {
        lock: true,
      });
      if (!application) return { errorStatus: 404, error: 'Application not found' };

      const currentStatus = String(application.status || 'IN_PROCESS').toUpperCase();
      if (currentStatus === 'APPROVED' || currentStatus === 'REJECTED') {
        return {
          errorStatus: 409,
          error: `Application ${application.applicationId} has already been ${currentStatus.toLowerCase()} and cannot be modified.`,
        };
      }

      const decidedBy = req.user.email || req.user.studentId || req.user.userId;
      const updated = await admissionRepo.updateAdmissionStatus(
        application.applicationId,
        { status: nextStatus, decidedAt: new Date(), decidedBy },
        conn
      );

      await activityRepo.createActivity(
        {
          type: 'ADMIN_ACTION',
          description: `Join Us application ${application.applicationId} (${application.fullName}) was ${nextStatus.toLowerCase()} by administrator`,
          relatedRecordId: application.id,
          actorUserId: req.user.userId,
          actorRole: req.user.role,
        },
        conn
      );

      await createApplicationDecisionNotification(updated, nextStatus, req.user.userId, conn);
      return { application: updated };
    });

    if (outcome.errorStatus) {
      return res.status(outcome.errorStatus).json({ error: outcome.error });
    }

    return res.json({ application: outcome.application });
  } catch (err) {
    console.error('Update status error:', err);
    return res.status(500).json({ error: 'Failed to update application status' });
  }
});

app.get('/api/admission/:applicationId', optionalAuth, async (req, res) => {
  try {
    const applicationId = String(req.params.applicationId || '').trim().toUpperCase();
    const application = await admissionRepo.findAdmissionByApplicationId(applicationId);
    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }
    const tokenParam = typeof req.query.token === 'string' ? req.query.token : '';
    const hasReceiptToken = verifyReceiptToken(application.applicationId, tokenParam);
    const isAdminUser = req.user?.role === 'ADMIN';
    const isSubmittingUser =
      Boolean(req.user?.userId) &&
      Boolean(application.submittedByUserId) &&
      String(application.submittedByUserId) === req.user.userId;

    if (!hasReceiptToken && !isAdminUser && !isSubmittingUser) {
      return res.status(403).json({
        error: 'Access denied: A valid admission receipt token or admin session is required.',
      });
    }
    return res.json({ application });
  } catch (err) {
    console.error('Fetch application error:', err);
    return res.status(500).json({ error: 'Failed to fetch application' });
  }
});

if (require.main === module) {
  startServiceWithDb({ app, port: PORT, serviceName: 'admission-service' });
}

module.exports = { app };
