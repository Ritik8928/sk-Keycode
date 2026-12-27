const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { z } = require('zod');

const { getConnectionStatus, requireDbMiddleware, startServiceWithMongo, mongoose } = require('../../shared/db');
const { Activity, ContactMessage, Enquiry } = require('../../shared/models');
const { authenticateToken, optionalAuth, requireAdmin, cookieParser } = require('../../shared/authMiddleware');
const { sendBrevoEmail, escapeHtml } = require('../../shared/brevoMailer');

const app = express();
const PORT = process.env.PORT || 4006;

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

const contactSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().optional().nullable(),
  subject: z.string().min(3, 'Subject is required'),
  message: z.string().min(10, 'Message must be at least 10 characters'),
});

const enquirySchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  email: z.string().trim().email('Valid email is required').max(254),
  phone: z
    .string()
    .trim()
    .min(7, 'Valid mobile number is required')
    .max(20)
    .refine((val) => {
      const digits = val.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15;
    }, 'Please enter a valid 10-digit mobile number'),
  subject: z.string().trim().max(160).optional().default(''),
  course: z.string().trim().max(120).optional().default('General Enquiry'),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(5000),
});

const CANONICAL_ENQUIRY_STATUSES = ['PENDING', 'IN_PROGRESS', 'RESOLVED'];

function normalizeEnquiryStatus(status) {
  const value = String(status || '').trim().toUpperCase();
  if (value === 'NEW') return 'PENDING';
  if (value === 'CONTACTED') return 'IN_PROGRESS';
  if (value === 'CONVERTED' || value === 'CLOSED') return 'RESOLVED';
  if (CANONICAL_ENQUIRY_STATUSES.includes(value)) return value;
  return 'PENDING';
}

function getStatusQueryValues(status) {
  const canonical = normalizeEnquiryStatus(status);
  if (canonical === 'PENDING') return ['PENDING', 'NEW'];
  if (canonical === 'IN_PROGRESS') return ['IN_PROGRESS', 'CONTACTED'];
  return ['RESOLVED', 'CONVERTED', 'CLOSED'];
}

function serializeEnquiry(doc) {
  const obj = typeof doc?.toObject === 'function' ? doc.toObject() : { ...doc };
  const status = normalizeEnquiryStatus(obj.status);
  const subject = obj.subject || obj.course || 'General Enquiry';
  const course = obj.course || obj.subject || 'General Enquiry';
  const history = Array.isArray(obj.statusHistory) && obj.statusHistory.length > 0
    ? obj.statusHistory.map((item) => ({
        status: normalizeEnquiryStatus(item.status),
        changedAt: item.changedAt || obj.createdAt,
        changedBy: item.changedBy || 'SYSTEM',
        note: item.note || '',
      }))
    : [
        {
          status,
          changedAt: obj.updatedAt || obj.createdAt,
          changedBy: 'SYSTEM',
          note: 'Enquiry recorded',
        },
      ];
  return {
    ...obj,
    id: obj._id.toString(),
    subject,
    course,
    status,
    statusHistory: history,
  };
}

async function ensureLegacyEnquiry(message) {
  await Enquiry.init();
  const initialStatus = message.status === 'RESOLVED' ? 'RESOLVED' : 'PENDING';
  return Enquiry.findOneAndUpdate(
    { legacyContactMessageId: message._id.toString() },
    {
      $setOnInsert: {
        legacyContactMessageId: message._id.toString(),
        name: message.name,
        email: message.email,
        phone: message.phone || '',
        subject: message.subject || 'General Enquiry',
        course: message.subject || 'General Enquiry',
        message: message.message,
        status: initialStatus,
        statusHistory: [
          {
            status: initialStatus,
            changedAt: message.createdAt || new Date(),
            changedBy: 'APPLICANT',
            note: 'Contact enquiry submitted',
          },
        ],
        createdAt: message.createdAt,
        updatedAt: message.updatedAt,
      },
    },
    { upsert: true, new: true, timestamps: false }
  );
}

const contactBuckets = new Map();
function contactRateLimit(req, res, next) {
  const now = Date.now();
  if (contactBuckets.size > 3000) {
    for (const [k, v] of contactBuckets.entries()) {
      if (v.resetAt <= now) contactBuckets.delete(k);
    }
  }
  const ip = String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
  const key = `contact:${ip}`;
  let bucket = contactBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + 15 * 60 * 1000 };
    contactBuckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > 15) {
    return res.status(429).json({ error: 'Too many messages submitted. Please wait 15 minutes and try again.' });
  }
  return next();
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'contact-service', port: PORT, database: getConnectionStatus() });
});

app.post('/api/contact', contactRateLimit, optionalAuth, async (req, res) => {
  try {
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const { name, email, phone, subject, message } = parsed.data;
    const recentDuplicate = await ContactMessage.findOne({
      email: email.trim().toLowerCase(),
      subject: subject.trim(),
      message: message.trim(),
      createdAt: { $gte: new Date(Date.now() - 60 * 1000) },
    }).lean();
    if (recentDuplicate) {
      return res.status(409).json({
        error: 'Duplicate submission detected. Your enquiry was already received moments ago.',
      });
    }

    const saved = await ContactMessage.create({
      userId: req.user?.userId || null,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone ? phone.trim() : null,
      subject: subject.trim(),
      message: message.trim(),
    });
    const enquiry = await ensureLegacyEnquiry(saved);
    await Activity.create({
      type: 'ENQUIRY_SUBMITTED',
      description: `New course enquiry from ${enquiry.name} (${enquiry.course})`,
      relatedRecordId: enquiry._id.toString(),
      actorUserId: req.user?.userId || null,
      actorRole: req.user?.role || 'SYSTEM',
    });

    const ownerEmail = (process.env.OWNER_EMAIL || 'skclassess1@gmail.com').trim();
    const notifyRes = await sendBrevoEmail({
      toEmail: ownerEmail,
      toName: 'Sahil Ibrahim Khan (SK Classes)',
      replyTo: { email: saved.email, name: saved.name },
      subject: `[SK Classes Enquiry] ${saved.subject} — from ${saved.name}`,
      htmlContent: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 12px;">New Contact Enquiry — SK Classes</h2>
          <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">
            <tr><td style="padding:6px 0;color:#64748b;width:110px;"><strong>Name</strong></td><td style="color:#0f172a;">${escapeHtml(saved.name)}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;"><strong>Email</strong></td><td style="color:#0f172a;">${escapeHtml(saved.email)}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;"><strong>Phone</strong></td><td style="color:#0f172a;">${escapeHtml(saved.phone || 'Not provided')}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;"><strong>Subject</strong></td><td style="color:#0f172a;">${escapeHtml(saved.subject)}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;"><strong>Ticket ID</strong></td><td style="font-family:monospace;color:#0f172a;">${escapeHtml(saved._id.toString())}</td></tr>
          </table>
          <div style="padding:14px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;color:#1e293b;font-size:14px;line-height:1.55;white-space:pre-wrap;">${escapeHtml(saved.message)}</div>
          <p style="color:#64748b;font-size:12px;margin-top:16px;">Reply directly to this email to respond to ${escapeHtml(saved.name)}.</p>
        </div>
      `,
      textContent: `New SK Classes Enquiry from ${saved.name} (${saved.email}, Phone: ${saved.phone || 'N/A'})\nSubject: ${saved.subject}\n\n${saved.message}\n\nTicket: ${saved._id.toString()}`,
    });

    return res.status(201).json({
      success: true,
      message: 'Thank you for contacting SK Classes! Our team will respond within 24 hours.',
      ticketId: saved._id.toString(),
      ownerNotified: Boolean(notifyRes.sent),
    });
  } catch (err) {
    console.error('Contact submit error:', err);
    return res.status(500).json({ error: 'Failed to submit contact message' });
  }
});

app.post('/api/enquiry', contactRateLimit, optionalAuth, async (req, res) => {
  try {
    const parsed = enquirySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    const data = parsed.data;
    const resolvedSubject = (data.subject || data.course || '').trim();
    if (resolvedSubject.length < 2) {
      return res.status(400).json({ error: 'Please provide an enquiry subject (at least 2 characters).' });
    }
    const resolvedCourse = (data.course || 'General Enquiry').trim() || 'General Enquiry';
    const normalizedEmail = data.email.toLowerCase();

    const recentDuplicate = await Enquiry.findOne({
      email: normalizedEmail,
      subject: resolvedSubject,
      message: data.message,
      createdAt: { $gte: new Date(Date.now() - 60 * 1000) },
    }).lean();
    if (recentDuplicate) {
      return res.status(409).json({
        error: 'Duplicate submission detected. Your enquiry was already received moments ago.',
      });
    }

    const enquiry = await Enquiry.create({
      name: data.name,
      email: normalizedEmail,
      phone: data.phone,
      subject: resolvedSubject,
      course: resolvedCourse,
      message: data.message,
      status: 'PENDING',
      statusHistory: [
        {
          status: 'PENDING',
          changedAt: new Date(),
          changedBy: req.user?.email || 'APPLICANT',
          note: 'Enquiry submitted',
        },
      ],
    });
    await Activity.create({
      type: 'ENQUIRY_SUBMITTED',
      description: `New enquiry from ${enquiry.name} (${resolvedSubject})`,
      relatedRecordId: enquiry._id.toString(),
      actorUserId: req.user?.userId || null,
      actorRole: req.user?.role || 'SYSTEM',
    });

    const ownerEmail = (process.env.OWNER_EMAIL || 'skclassess1@gmail.com').trim();
    const notifyRes = await sendBrevoEmail({
      toEmail: ownerEmail,
      toName: 'Sahil Ibrahim Khan (SK Classes)',
      replyTo: { email: enquiry.email, name: enquiry.name },
      subject: `[SK Classes Enquiry] ${resolvedSubject} — from ${enquiry.name}`,
      htmlContent: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 12px;">New Enquiry — SK Classes</h2>
          <p><strong>Name:</strong> ${escapeHtml(enquiry.name)}</p>
          <p><strong>Email:</strong> ${escapeHtml(enquiry.email)}</p>
          <p><strong>Mobile:</strong> ${escapeHtml(enquiry.phone)}</p>
          <p><strong>Subject:</strong> ${escapeHtml(resolvedSubject)}</p>
          <p><strong>Course:</strong> ${escapeHtml(resolvedCourse)}</p>
          <div style="padding:14px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;color:#1e293b;font-size:14px;line-height:1.55;white-space:pre-wrap;">${escapeHtml(enquiry.message)}</div>
          <p style="color:#64748b;font-size:12px;">Enquiry ID: ${escapeHtml(enquiry._id.toString())}</p>
        </div>
      `,
      textContent: `New SK Classes Enquiry from ${enquiry.name} (${enquiry.email}, Mobile: ${enquiry.phone})\nSubject: ${resolvedSubject}\nCourse: ${resolvedCourse}\n\n${enquiry.message}\n\nEnquiry ID: ${enquiry._id.toString()}`,
    });

    return res.status(201).json({
      success: true,
      message: 'Thank you for your enquiry! Our team will respond soon.',
      enquiry: serializeEnquiry(enquiry),
      ownerNotified: Boolean(notifyRes.sent),
    });
  } catch (err) {
    console.error('Enquiry submit error:', err);
    return res.status(500).json({ error: 'Failed to submit enquiry' });
  }
});

app.get('/api/enquiry/admin/list', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const rawStatus = String(req.query.status || '').trim().toUpperCase();
    const validFilterStatuses = [...CANONICAL_ENQUIRY_STATUSES, 'NEW', 'CONTACTED', 'CONVERTED', 'CLOSED'];
    if (rawStatus && rawStatus !== 'ALL' && !validFilterStatuses.includes(rawStatus)) {
      return res.status(400).json({ error: 'Invalid enquiry status' });
    }

    const search = String(req.query.q || '').trim().slice(0, 100);
    const dateFrom = String(req.query.dateFrom || '').trim();
    const dateTo = String(req.query.dateTo || '').trim();
    const filter = {};
    if (rawStatus && rawStatus !== 'ALL') {
      filter.status = { $in: getStatusQueryValues(rawStatus) };
    }
    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) {
        const start = new Date(`${dateFrom}T00:00:00.000Z`);
        if (Number.isNaN(start.getTime())) return res.status(400).json({ error: 'Invalid start date' });
        filter.createdAt.$gte = start;
      }
      if (dateTo) {
        const end = new Date(`${dateTo}T23:59:59.999Z`);
        if (Number.isNaN(end.getTime())) return res.status(400).json({ error: 'Invalid end date' });
        filter.createdAt.$lte = end;
      }
    }
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const match = new RegExp(escaped, 'i');
      filter.$or = [
        { name: match },
        { email: match },
        { phone: match },
        { subject: match },
        { course: match },
        { message: match },
      ];
    }

    const enquiries = await Enquiry.find(filter).sort({ createdAt: -1 }).lean();
    return res.json({
      enquiries: enquiries.map(serializeEnquiry),
    });
  } catch (err) {
    console.error('Admin enquiry list error:', err);
    return res.status(500).json({ error: 'Failed to fetch enquiries' });
  }
});

app.get('/api/enquiry/admin/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid enquiry ID' });
    }
    const enquiry = await Enquiry.findById(req.params.id).lean();
    if (!enquiry) return res.status(404).json({ error: 'Enquiry not found' });
    return res.json({ enquiry: serializeEnquiry(enquiry) });
  } catch (err) {
    console.error('Admin get enquiry error:', err);
    return res.status(500).json({ error: 'Failed to fetch enquiry details' });
  }
});

app.patch('/api/enquiry/admin/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid enquiry ID' });
    }
    const rawStatus = String(req.body?.status || '').trim().toUpperCase();
    const validInput = [...CANONICAL_ENQUIRY_STATUSES, 'NEW', 'CONTACTED', 'CONVERTED', 'CLOSED'];
    if (!validInput.includes(rawStatus)) {
      return res.status(400).json({ error: 'Invalid enquiry status' });
    }
    const nextStatus = normalizeEnquiryStatus(rawStatus);
    const note = String(req.body?.note || '').trim().slice(0, 300);

    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) return res.status(404).json({ error: 'Enquiry not found' });
    const previousStatus = normalizeEnquiryStatus(enquiry.status);
    if (previousStatus !== nextStatus || note) {
      enquiry.status = nextStatus;
      if (!Array.isArray(enquiry.statusHistory) || enquiry.statusHistory.length === 0) {
        enquiry.statusHistory = [
          {
            status: previousStatus,
            changedAt: enquiry.createdAt || new Date(),
            changedBy: 'SYSTEM',
            note: 'Initial enquiry logged',
          },
        ];
      }
      enquiry.statusHistory.push({
        status: nextStatus,
        changedAt: new Date(),
        changedBy: req.user.email || req.user.userId,
        note: note || `Status updated from ${previousStatus} to ${nextStatus}`,
      });
      await enquiry.save();

      if (enquiry.legacyContactMessageId && mongoose.isValidObjectId(enquiry.legacyContactMessageId)) {
        await ContactMessage.updateOne(
          { _id: enquiry.legacyContactMessageId },
          { $set: { status: nextStatus === 'RESOLVED' ? 'RESOLVED' : 'NEW' } }
        );
      }

      await Activity.create({
        type: 'ENQUIRY_STATUS_CHANGED',
        description: `${enquiry.name}'s enquiry status changed from ${previousStatus} to ${nextStatus}`,
        relatedRecordId: enquiry._id.toString(),
        actorUserId: req.user.userId,
        actorRole: req.user.role,
      });
    }

    return res.json({ enquiry: serializeEnquiry(enquiry) });
  } catch (err) {
    console.error('Update enquiry status error:', err);
    return res.status(500).json({ error: 'Failed to update enquiry status' });
  }
});

app.get('/api/contact/admin/list', authenticateToken, requireAdmin, async (_req, res) => {
  try {
    const messages = await ContactMessage.find({}).sort({ createdAt: -1 }).lean();
    return res.json({ messages: messages.map((m) => ({ ...m, id: m._id.toString() })) });
  } catch (err) {
    console.error('Contact list error:', err);
    return res.status(500).json({ error: 'Failed to fetch contact messages' });
  }
});

app.patch('/api/contact/admin/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid contact ticket ID' });
    }
    const { status } = req.body;
    if (!['NEW', 'RESOLVED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const contactMessage = await ContactMessage.findById(req.params.id);
    if (!contactMessage) return res.status(404).json({ error: 'Contact ticket not found' });
    const previousContactStatus = contactMessage.status;
    if (previousContactStatus !== status) {
      contactMessage.status = status;
      await contactMessage.save();

      const enquiry = await ensureLegacyEnquiry(contactMessage);
      const nextEnquiryStatus = status === 'RESOLVED' ? 'RESOLVED' : 'PENDING';
      const previousEnquiryStatus = normalizeEnquiryStatus(enquiry.status);
      if (previousEnquiryStatus !== nextEnquiryStatus) {
        enquiry.status = nextEnquiryStatus;
        enquiry.statusHistory.push({
          status: nextEnquiryStatus,
          changedAt: new Date(),
          changedBy: req.user.email || req.user.userId,
          note: `Updated via contact ticket (${status})`,
        });
        await enquiry.save();
        await Activity.create({
          type: 'ENQUIRY_STATUS_CHANGED',
          description: `${enquiry.name}'s enquiry status changed from ${previousEnquiryStatus} to ${nextEnquiryStatus}`,
          relatedRecordId: enquiry._id.toString(),
          actorUserId: req.user.userId,
          actorRole: req.user.role,
        });
      }
    }

    return res.json({
      message: { ...contactMessage.toObject(), id: contactMessage._id.toString() },
    });
  } catch (err) {
    console.error('Update contact status error:', err);
    return res.status(500).json({ error: 'Failed to update contact status' });
  }
});

async function migrateLegacyContactMessages() {
  await Enquiry.init();
  const legacyMessages = await ContactMessage.find({})
    .select('_id name email phone subject message status createdAt updatedAt')
    .lean();

  for (const message of legacyMessages) {
    await ensureLegacyEnquiry(message);
  }

  const allEnquiries = await Enquiry.find({});
  for (const enq of allEnquiries) {
    const normalized = normalizeEnquiryStatus(enq.status);
    let dirty = false;
    if (enq.status !== normalized) {
      enq.status = normalized;
      dirty = true;
    }
    if (!enq.subject && enq.course) {
      enq.subject = enq.course;
      dirty = true;
    }
    if (!Array.isArray(enq.statusHistory) || enq.statusHistory.length === 0) {
      enq.statusHistory = [
        {
          status: normalized,
          changedAt: enq.createdAt || new Date(),
          changedBy: 'SYSTEM',
          note: 'Initial enquiry record',
        },
      ];
      dirty = true;
    }
    if (dirty) await enq.save();
  }
}

if (require.main === module) {
  startServiceWithMongo({
    app,
    port: PORT,
    serviceName: 'contact-service',
    onConnected: migrateLegacyContactMessages,
  });
}

module.exports = { app, onConnected: migrateLegacyContactMessages };
