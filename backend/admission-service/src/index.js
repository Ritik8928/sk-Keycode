const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { z } = require('zod');

const { getConnectionStatus, requireDbMiddleware, startServiceWithMongo } = require('../../shared/db');
const { AdmissionApplication } = require('../../shared/models');
const { authenticateToken, optionalAuth, requireAdmin, cookieParser } = require('../../shared/authMiddleware');

const app = express();
const PORT = process.env.PORT || 4008;

app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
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

async function generateNextApplicationId() {
  const year = new Date().getFullYear();
  const prefix = `SKC-${year}-`;
  const count = await AdmissionApplication.countDocuments({ applicationId: { $regex: `^${prefix}` } });
  let serial = count + 1;
  while (true) {
    const candidate = `${prefix}${String(serial).padStart(5, '0')}`;
    const exists = await AdmissionApplication.exists({ applicationId: candidate });
    if (!exists) return candidate;
    serial += 1;
  }
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'admission-service', port: PORT, database: getConnectionStatus() });
});

app.post('/api/admission/apply', optionalAuth, async (req, res) => {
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

    const applicationId = await generateNextApplicationId();
    const created = await AdmissionApplication.create({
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
    });

    const formatted = { ...created.toObject(), id: created._id.toString() };
    return res.status(201).json({
      applicationId: created.applicationId,
      submittedAt: created.submittedAt,
      applicantName: created.fullName,
      course: created.course,
      application: formatted,
    });
  } catch (err) {
    console.error('Admission apply error:', err);
    return res.status(500).json({ error: 'Failed to submit admission application' });
  }
});

app.get('/api/admission/admin/list', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const status = req.query.status ? String(req.query.status) : undefined;
    const applications = await AdmissionApplication.find(status ? { status } : {})
      .sort({ submittedAt: -1 })
      .lean();
    return res.json({
      applications: applications.map((a) => ({ ...a, id: a._id.toString() })),
    });
  } catch (err) {
    console.error('Admin admission list error:', err);
    return res.status(500).json({ error: 'Failed to load applications' });
  }
});

app.patch('/api/admission/admin/:applicationId/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['IN_PROCESS', 'APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const updated = await AdmissionApplication.findOneAndUpdate(
      { applicationId: req.params.applicationId },
      { $set: { status } },
      { new: true }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'Application not found' });
    return res.json({ application: { ...updated, id: updated._id.toString() } });
  } catch (err) {
    console.error('Update status error:', err);
    return res.status(500).json({ error: 'Failed to update application status' });
  }
});

app.get('/api/admission/:applicationId', async (req, res) => {
  try {
    const application = await AdmissionApplication.findOne({
      applicationId: req.params.applicationId,
    }).lean();
    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }
    return res.json({ application: { ...application, id: application._id.toString() } });
  } catch (err) {
    console.error('Fetch application error:', err);
    return res.status(500).json({ error: 'Failed to fetch application' });
  }
});

startServiceWithMongo({ app, port: PORT, serviceName: 'admission-service' });
