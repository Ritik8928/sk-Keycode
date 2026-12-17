const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { z } = require('zod');

const { getConnectionStatus, requireDbMiddleware, startServiceWithMongo, mongoose } = require('../../shared/db');
const { ContactMessage } = require('../../shared/models');
const { authenticateToken, optionalAuth, requireAdmin, cookieParser } = require('../../shared/authMiddleware');
const { sendBrevoEmail, escapeHtml } = require('../../shared/brevoMailer');

const app = express();
const PORT = process.env.PORT || 4006;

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

const contactSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().optional().nullable(),
  subject: z.string().min(3, 'Subject is required'),
  message: z.string().min(10, 'Message must be at least 10 characters'),
});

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
    const saved = await ContactMessage.create({
      userId: req.user?.userId || null,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone ? phone.trim() : null,
      subject: subject.trim(),
      message: message.trim(),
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
    const updated = await ContactMessage.findByIdAndUpdate(req.params.id, { $set: { status } }, { new: true }).lean();
    if (!updated) return res.status(404).json({ error: 'Contact ticket not found' });
    return res.json({ message: { ...updated, id: updated._id.toString() } });
  } catch (err) {
    console.error('Update contact status error:', err);
    return res.status(500).json({ error: 'Failed to update contact status' });
  }
});

startServiceWithMongo({ app, port: PORT, serviceName: 'contact-service' });
