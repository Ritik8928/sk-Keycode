const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { z } = require('zod');

const { getConnectionStatus, requireDbMiddleware, startServiceWithDb, withTransaction } = require('../../shared/db');
const { isValidRecordId } = require('../../shared/repositories/common');
const activityRepo = require('../../shared/repositories/activityRepo');
const contactEnquiryRepo = require('../../shared/repositories/contactEnquiryRepo');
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

const { CANONICAL_ENQUIRY_STATUSES, normalizeEnquiryStatus } = contactEnquiryRepo;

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
    const recentDuplicate = await contactEnquiryRepo.findRecentDuplicateContactMessage({
      email: email.trim().toLowerCase(),
      subject: subject.trim(),
      message: message.trim(),
      sinceDate: new Date(Date.now() - 60 * 1000),
    });
    if (recentDuplicate) {
      return res.status(409).json({
        error: 'Duplicate submission detected. Your enquiry was already received moments ago.',
      });
    }

    const { saved } = await withTransaction(async (conn) => {
      const msgRow = await contactEnquiryRepo.createContactMessage(
        {
          userId: req.user?.userId || null,
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone ? phone.trim() : null,
          subject: subject.trim(),
          message: message.trim(),
        },
        conn
      );
      const enquiry = await contactEnquiryRepo.ensureLegacyEnquiry(msgRow, conn);
      await activityRepo.createActivity(
        {
          type: 'ENQUIRY_SUBMITTED',
          description: `New course enquiry from ${enquiry.name} (${enquiry.course})`,
          relatedRecordId: enquiry.id,
          actorUserId: req.user?.userId || null,
          actorRole: req.user?.role || 'SYSTEM',
        },
        conn
      );
      return { saved: msgRow };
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
            <tr><td style="padding:6px 0;color:#64748b;"><strong>Ticket ID</strong></td><td style="font-family:monospace;color:#0f172a;">${escapeHtml(saved.id)}</td></tr>
          </table>
          <div style="padding:14px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;color:#1e293b;font-size:14px;line-height:1.55;white-space:pre-wrap;">${escapeHtml(saved.message)}</div>
          <p style="color:#64748b;font-size:12px;margin-top:16px;">Reply directly to this email to respond to ${escapeHtml(saved.name)}.</p>
        </div>
      `,
      textContent: `New SK Classes Enquiry from ${saved.name} (${saved.email}, Phone: ${saved.phone || 'N/A'})\nSubject: ${saved.subject}\n\n${saved.message}\n\nTicket: ${saved.id}`,
    });

    return res.status(201).json({
      success: true,
      message: 'Thank you for contacting SK Classes! Our team will respond within 24 hours.',
      ticketId: saved.id,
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

    const recentDuplicate = await contactEnquiryRepo.findRecentDuplicateEnquiry({
      email: normalizedEmail,
      subject: resolvedSubject,
      message: data.message,
      sinceDate: new Date(Date.now() - 60 * 1000),
    });
    if (recentDuplicate) {
      return res.status(409).json({
        error: 'Duplicate submission detected. Your enquiry was already received moments ago.',
      });
    }

    const enquiry = await withTransaction(async (conn) => {
      const created = await contactEnquiryRepo.createEnquiry(
        {
          name: data.name,
          email: normalizedEmail,
          phone: data.phone,
          subject: resolvedSubject,
          course: resolvedCourse,
          message: data.message,
          status: 'PENDING',
          history: [
            {
              status: 'PENDING',
              changedAt: new Date(),
              changedBy: req.user?.email || 'APPLICANT',
              note: 'Enquiry submitted',
            },
          ],
        },
        conn
      );
      await activityRepo.createActivity(
        {
          type: 'ENQUIRY_SUBMITTED',
          description: `New enquiry from ${created.name} (${resolvedSubject})`,
          relatedRecordId: created.id,
          actorUserId: req.user?.userId || null,
          actorRole: req.user?.role || 'SYSTEM',
        },
        conn
      );
      return created;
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
          <p style="color:#64748b;font-size:12px;">Enquiry ID: ${escapeHtml(enquiry.id)}</p>
        </div>
      `,
      textContent: `New SK Classes Enquiry from ${enquiry.name} (${enquiry.email}, Mobile: ${enquiry.phone})\nSubject: ${resolvedSubject}\nCourse: ${resolvedCourse}\n\n${enquiry.message}\n\nEnquiry ID: ${enquiry.id}`,
    });

    return res.status(201).json({
      success: true,
      message: 'Thank you for your enquiry! Our team will respond soon.',
      enquiry,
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

    const enquiries = await contactEnquiryRepo.listEnquiries({
      rawStatus,
      search,
      dateFrom,
      dateTo,
    });
    return res.json({ enquiries });
  } catch (err) {
    if (err?.statusCode === 400) {
      return res.status(400).json({ error: err.message });
    }
    console.error('Admin enquiry list error:', err);
    return res.status(500).json({ error: 'Failed to fetch enquiries' });
  }
});

app.get('/api/enquiry/admin/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid enquiry ID' });
    }
    const enquiry = await contactEnquiryRepo.findEnquiryById(req.params.id);
    if (!enquiry) return res.status(404).json({ error: 'Enquiry not found' });
    return res.json({ enquiry });
  } catch (err) {
    console.error('Admin get enquiry error:', err);
    return res.status(500).json({ error: 'Failed to fetch enquiry details' });
  }
});

app.patch('/api/enquiry/admin/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid enquiry ID' });
    }
    const rawStatus = String(req.body?.status || '').trim().toUpperCase();
    const validInput = [...CANONICAL_ENQUIRY_STATUSES, 'NEW', 'CONTACTED', 'CONVERTED', 'CLOSED'];
    if (!validInput.includes(rawStatus)) {
      return res.status(400).json({ error: 'Invalid enquiry status' });
    }
    const nextStatus = normalizeEnquiryStatus(rawStatus);
    const note = String(req.body?.note || '').trim().slice(0, 300);

    const outcome = await contactEnquiryRepo.syncEnquiryStatusTx(req.params.id, {
      nextStatus,
      changedBy: req.user.email || req.user.userId,
      note,
    });
    if (!outcome) return res.status(404).json({ error: 'Enquiry not found' });

    if (outcome.changed) {
      await activityRepo.createActivity({
        type: 'ENQUIRY_STATUS_CHANGED',
        description: `${outcome.enquiry.name}'s enquiry status changed from ${outcome.previousStatus} to ${nextStatus}`,
        relatedRecordId: outcome.enquiry.id,
        actorUserId: req.user.userId,
        actorRole: req.user.role,
      });
    }

    return res.json({ enquiry: outcome.enquiry });
  } catch (err) {
    console.error('Update enquiry status error:', err);
    return res.status(500).json({ error: 'Failed to update enquiry status' });
  }
});

app.get('/api/contact/admin/list', authenticateToken, requireAdmin, async (_req, res) => {
  try {
    const messages = await contactEnquiryRepo.listContactMessages();
    return res.json({ messages });
  } catch (err) {
    console.error('Contact list error:', err);
    return res.status(500).json({ error: 'Failed to fetch contact messages' });
  }
});

app.patch('/api/contact/admin/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid contact ticket ID' });
    }
    const { status } = req.body;
    if (!['NEW', 'RESOLVED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const updatedMsg = await withTransaction(async (conn) => {
      const contactMessage = await contactEnquiryRepo.findContactMessageById(req.params.id, conn, {
        lock: true,
      });
      if (!contactMessage) return null;

      if (contactMessage.status === status) return contactMessage;

      const updatedTicket = await contactEnquiryRepo.updateContactMessageStatus(
        contactMessage.id,
        status,
        conn
      );
      const enquiry = await contactEnquiryRepo.ensureLegacyEnquiry(updatedTicket, conn);
      const nextEnquiryStatus = status === 'RESOLVED' ? 'RESOLVED' : 'PENDING';
      const previousEnquiryStatus = normalizeEnquiryStatus(enquiry.status);

      if (previousEnquiryStatus !== nextEnquiryStatus) {
        await conn.execute('UPDATE enquiries SET status = ? WHERE id = ?', [
          nextEnquiryStatus,
          enquiry.id,
        ]);
        await contactEnquiryRepo.appendEnquiryStatusHistory(
          enquiry.id,
          {
            status: nextEnquiryStatus,
            changedAt: new Date(),
            changedBy: req.user.email || req.user.userId,
            note: `Updated via contact ticket (${status})`,
          },
          conn
        );
        await activityRepo.createActivity(
          {
            type: 'ENQUIRY_STATUS_CHANGED',
            description: `${enquiry.name}'s enquiry status changed from ${previousEnquiryStatus} to ${nextEnquiryStatus}`,
            relatedRecordId: enquiry.id,
            actorUserId: req.user.userId,
            actorRole: req.user.role,
          },
          conn
        );
      }

      return updatedTicket;
    });

    if (!updatedMsg) return res.status(404).json({ error: 'Contact ticket not found' });

    return res.json({ message: updatedMsg });
  } catch (err) {
    console.error('Update contact status error:', err);
    return res.status(500).json({ error: 'Failed to update contact status' });
  }
});

async function migrateLegacyContactMessages() {
  return contactEnquiryRepo.syncLegacyContactMessagesOnStartup();
}

if (require.main === module) {
  startServiceWithDb({
    app,
    port: PORT,
    serviceName: 'contact-service',
    onConnected: migrateLegacyContactMessages,
  });
}

module.exports = { app, onConnected: migrateLegacyContactMessages };
