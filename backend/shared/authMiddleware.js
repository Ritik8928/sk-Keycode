const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const { connectDB } = require('./db');
const { toIdString } = require('./repositories/common');
const userRepo = require('./repositories/userRepo');
const sessionRepo = require('./repositories/sessionRepo');

const SESSION_COOKIE_NAME = 'sk_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET || process.env.JWT_SECRET;
  if (secret && secret.trim()) return secret.trim();
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET (or JWT_SECRET) must be set in production');
  }
  return 'sk-classes-super-secret-jwt-key-2026';
}

function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader) return result;
  const parts = String(cookieHeader).split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function extractToken(req) {
  const cookies =
    req.cookies && Object.keys(req.cookies).length > 0
      ? req.cookies
      : parseCookies(req.headers.cookie);
  if (cookies && cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token && token !== 'null' && token !== 'undefined') {
      return token;
    }
  }
  return null;
}

async function verifyRequestSession(req) {
  const token = extractToken(req);
  if (!token) return null;

  let decoded;
  try {
    decoded = jwt.verify(token, getSessionSecret());
  } catch {
    return null;
  }

  try {
    await connectDB();

    const userId = toIdString(decoded.userId || decoded.id || decoded.sub);
    if (!userId || !decoded.jti) return null;

    const session = await sessionRepo.findSessionByJti(decoded.jti);
    if (!session || session.revokedAt || new Date(session.expiresAt) <= new Date()) {
      return null;
    }

    const user = await userRepo.findById(userId);
    if (!user) return null;
    if (user.status !== 'ACTIVE') {
      const err = new Error('Account is inactive or suspended. Contact SK Classes Admin.');
      err.statusCode = 403;
      throw err;
    }

    return {
      id: user.id,
      userId: user.id,
      legacyId: user.legacyId || null,
      studentId: user.studentId,
      registrationId: user.registrationId || null,
      officialStudentId: user.officialStudentId || null,
      email: user.email,
      name: user.name,
      role: user.role,
      isSelfRegistered: Boolean(user.isSelfRegistered),
      isOfficialStudent: Boolean(user.isOfficialStudent),
      status: user.status,
      jti: decoded.jti || null,
    };
  } catch (err) {
    if (err?.statusCode === 403) throw err;
    const transient = new Error('Session verification temporarily unavailable');
    transient.statusCode = 503;
    throw transient;
  }
}

async function authenticateToken(req, res, next) {
  try {
    const authUser = await verifyRequestSession(req);
    if (!authUser) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }
    req.user = authUser;
    return next();
  } catch (err) {
    if (err.statusCode === 403) {
      return res.status(403).json({ error: err.message });
    }
    if (err.statusCode === 503) {
      return res.status(503).json({ error: err.message });
    }
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
}

async function optionalAuth(req, _res, next) {
  try {
    req.user = await verifyRequestSession(req);
  } catch {
    req.user = null;
  }
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  return next();
}

/**
 * Ensures the requesting user matches the resource owner or is ADMIN.
 * Never trusts client-provided userId without matching verified req.user.
 */
function isOwnerOrAdmin(reqUser, targetId) {
  if (!reqUser) return false;
  if (reqUser.role === 'ADMIN') return true;
  if (!targetId) return false;
  const target = String(targetId).trim();
  if (target === 'me') return true;
  const upperTarget = target.toUpperCase();
  return (
    target === reqUser.userId ||
    target === reqUser.id ||
    (reqUser.legacyId && target === reqUser.legacyId) ||
    upperTarget === String(reqUser.studentId || '').toUpperCase() ||
    (reqUser.registrationId && upperTarget === String(reqUser.registrationId).toUpperCase()) ||
    (reqUser.officialStudentId && upperTarget === String(reqUser.officialStudentId).toUpperCase())
  );
}

async function createSessionForUser(user, req, res, options = {}) {
  await connectDB();
  const ttlMs = options.rememberMe ? 30 * 24 * 60 * 60 * 1000 : SESSION_TTL_MS;
  const jwtExpiry = options.rememberMe ? '30d' : '7d';
  const jti = crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');
  const expiresAt = new Date(Date.now() + ttlMs);
  const userIdStr = toIdString(user.id || user._id);

  await sessionRepo.createSession({
    jti,
    userId: userIdStr,
    userAgent: String(req.headers['user-agent'] || '').slice(0, 240),
    expiresAt,
  });

  const token = jwt.sign(
    {
      sub: userIdStr,
      userId: userIdStr,
      id: userIdStr,
      studentId: user.studentId,
      email: user.email,
      name: user.name,
      role: user.role,
      jti,
    },
    getSessionSecret(),
    { expiresIn: jwtExpiry }
  );

  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';

  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(isHttps && process.env.NODE_ENV === 'production'),
    path: '/',
    maxAge: ttlMs,
  });

  return token;
}

async function revokeSessionFromRequest(req, res) {
  const token = extractToken(req);
  if (token) {
    try {
      const decoded = jwt.verify(token, getSessionSecret());
      if (decoded?.jti) {
        await connectDB();
        await sessionRepo.revokeSessionByJti(decoded.jti);
      }
    } catch {
      // ignore invalid tokens on logout
    }
  }
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
}

function hashResetToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

module.exports = {
  SESSION_COOKIE_NAME,
  getSessionSecret,
  extractToken,
  authenticateToken,
  optionalAuth,
  requireAdmin,
  isOwnerOrAdmin,
  createSessionForUser,
  revokeSessionFromRequest,
  hashResetToken,
  cookieParser,
};
