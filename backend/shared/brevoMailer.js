const https = require('https');

/**
 * Shared Brevo Transactional Email Helper (HTTP API v3 over IPv4)
 * Keeps BREVO_API_KEY strictly on the backend microservices.
 */

function maskEmail(email) {
  const str = String(email || '').trim();
  const [local, domain] = str.split('@');
  if (!local || !domain) return str;
  if (local.length <= 2) return `${local[0] || '*'}*@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, local.length - 2))}@${domain}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function postBrevoJson(apiKey, bodyObj) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(bodyObj);
    const req = https.request(
      'https://api.brevo.com/v3/smtp/email',
      {
        method: 'POST',
        family: 4,
        headers: {
          'api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          let parsed = {};
          try {
            parsed = raw ? JSON.parse(raw) : {};
          } catch {
            parsed = { message: raw };
          }
          resolve({ status: res.statusCode || 500, data: parsed });
        });
      }
    );
    req.on('error', reject);
    req.setTimeout(10000, () => {
      req.destroy(new Error('Brevo API request timed out'));
    });
    req.write(body);
    req.end();
  });
}

async function sendBrevoEmail({ toEmail, toName, subject, htmlContent, textContent, replyTo }) {
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  if (!apiKey || apiKey === 'your_brevo_api_key_here') {
    return { sent: false, reason: 'BREVO_API_KEY is not configured' };
  }

  const senderEmail = (process.env.BREVO_SENDER_EMAIL || process.env.OWNER_EMAIL || 'skclassess1@gmail.com').trim();
  const senderName = (process.env.BREVO_SENDER_NAME || 'SK Classes').trim();

  const payload = {
    sender: { email: senderEmail, name: senderName },
    to: [{ email: toEmail, name: toName || toEmail }],
    subject,
    htmlContent,
    ...(textContent ? { textContent } : {}),
    ...(replyTo ? { replyTo } : {}),
  };

  try {
    const { status, data } = await postBrevoJson(apiKey, payload);
    if (status < 200 || status >= 300) {
      console.error('[Brevo] Send failed:', status, data);
      return { sent: false, reason: data.message || `Brevo API error (${status})` };
    }

    return { sent: true, messageId: data.messageId || null };
  } catch (err) {
    console.error('[Brevo] Network error:', err.message);
    return { sent: false, reason: err.message || 'Brevo network error' };
  }
}

module.exports = {
  sendBrevoEmail,
  maskEmail,
  escapeHtml,
};
