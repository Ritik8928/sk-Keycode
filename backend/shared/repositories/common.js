const crypto = require('crypto');
const { getPool } = require('../mysqlPool');

function getRunner(conn) {
  return conn || getPool();
}

function newRecordId() {
  return crypto.randomBytes(12).toString('hex');
}

const HEX24_RE = /^[a-f0-9]{24}$/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidRecordId(val) {
  if (val === null || val === undefined) return false;
  const s = String(val).trim();
  return HEX24_RE.test(s) || UUID_RE.test(s);
}

function toIdString(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'string') {
    const t = val.trim();
    return t || null;
  }
  if (typeof val.toHexString === 'function') return val.toHexString();
  if (typeof val === 'object') {
    if (val._id !== undefined) return toIdString(val._id);
    if (val.id !== undefined) return toIdString(val.id);
    if (val.userId !== undefined) return toIdString(val.userId);
  }
  return String(val);
}

function emptyToNull(val) {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  return s === '' ? null : s;
}

function toDateOrNull(val, fallback = null) {
  if (val === null || val === undefined || val === '') return fallback;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? fallback : d;
}

function toIsoDateOnly(val) {
  if (!val) return null;
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) return val.trim();
  const d = toDateOrNull(val);
  return d ? d.toISOString().slice(0, 10) : null;
}

function sanitizeLimit(val, fallback = 50, max = 500) {
  const n = Number.parseInt(String(val ?? ''), 10);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(n, max);
}

function isDuplicateEntryError(err) {
  return Boolean(err && (err.code === 'ER_DUP_ENTRY' || err.errno === 1062));
}

function parseJsonSafe(raw, fallback) {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function buildInPlaceholders(items) {
  return items.map(() => '?').join(', ');
}

function dedupeStringsCI(list) {
  const out = [];
  const seen = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    const val = String(raw || '').trim();
    if (!val) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(val);
  }
  return out;
}

module.exports = {
  getRunner,
  newRecordId,
  isValidRecordId,
  toIdString,
  emptyToNull,
  toDateOrNull,
  toIsoDateOnly,
  sanitizeLimit,
  isDuplicateEntryError,
  parseJsonSafe,
  buildInPlaceholders,
  dedupeStringsCI,
};
