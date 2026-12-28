const { getRunner, newRecordId, emptyToNull, toIdString, toDateOrNull } = require('./common');

function mapSessionRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    jti: row.jti,
    userId: row.user_id,
    userAgent: row.user_agent || '',
    revokedAt: row.revoked_at || null,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSignupVerificationRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    email: row.email,
    otpHash: row.otp_hash,
    attempts: Number(row.attempts || 0),
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapResetTokenRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    tokenHash: row.token_hash,
    otpHash: row.otp_hash || null,
    purpose: row.purpose || 'STUDENT_OTP',
    attempts: Number(row.attempts || 0),
    verifiedAt: row.verified_at || null,
    userId: row.user_id,
    usedAt: row.used_at || null,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function createSession({ jti, userId, userAgent = '', expiresAt }, conn = null) {
  const id = newRecordId();
  const uid = toIdString(userId);
  const db = getRunner(conn);
  // Best-effort cleanup of expired sessions for this user (replaces Mongo TTL index)
  await db.execute('DELETE FROM sessions WHERE user_id = ? AND expires_at <= UTC_TIMESTAMP(3)', [uid]);
  await db.execute(
    'INSERT INTO sessions (id, jti, user_id, user_agent, revoked_at, expires_at) VALUES (?, ?, ?, ?, NULL, ?)',
    [id, String(jti), uid, String(userAgent || '').slice(0, 300), toDateOrNull(expiresAt)]
  );
  const [rows] = await db.execute('SELECT * FROM sessions WHERE id = ? LIMIT 1', [id]);
  return mapSessionRow(rows[0]);
}

async function findSessionByJti(jti, conn = null) {
  const clean = emptyToNull(jti);
  if (!clean) return null;
  const [rows] = await getRunner(conn).execute('SELECT * FROM sessions WHERE jti = ? LIMIT 1', [clean]);
  return mapSessionRow(rows[0]);
}

async function revokeSessionByJti(jti, conn = null) {
  const clean = emptyToNull(jti);
  if (!clean) return 0;
  const [res] = await getRunner(conn).execute(
    'UPDATE sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE jti = ? AND revoked_at IS NULL',
    [clean]
  );
  return res.affectedRows;
}

async function revokeActiveSessionsForUser(userId, { exceptJti = null } = {}, conn = null) {
  const uid = toIdString(userId);
  if (!uid) return 0;
  const db = getRunner(conn);
  if (exceptJti) {
    const [res] = await db.execute(
      'UPDATE sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE user_id = ? AND jti <> ? AND revoked_at IS NULL',
      [uid, String(exceptJti)]
    );
    return res.affectedRows;
  }
  const [res] = await db.execute(
    'UPDATE sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE user_id = ? AND revoked_at IS NULL',
    [uid]
  );
  return res.affectedRows;
}

async function upsertSignupVerification({ email, otpHash, expiresAt }, conn = null) {
  const normalized = String(email).toLowerCase().trim();
  const id = newRecordId();
  const db = getRunner(conn);
  await db.execute('DELETE FROM signup_verifications WHERE expires_at <= UTC_TIMESTAMP(3)');
  await db.execute(
    `INSERT INTO signup_verifications (id, email, otp_hash, attempts, expires_at)
     VALUES (?, ?, ?, 0, ?)
     ON DUPLICATE KEY UPDATE
       otp_hash = VALUES(otp_hash),
       attempts = 0,
       expires_at = VALUES(expires_at)`,
    [id, normalized, String(otpHash), toDateOrNull(expiresAt)]
  );
  const [rows] = await db.execute('SELECT * FROM signup_verifications WHERE email = ? LIMIT 1', [normalized]);
  return mapSignupVerificationRow(rows[0]);
}

async function findSignupVerificationByEmail(email, conn = null) {
  const normalized = emptyToNull(email)?.toLowerCase();
  if (!normalized) return null;
  const [rows] = await getRunner(conn).execute(
    'SELECT * FROM signup_verifications WHERE email = ? LIMIT 1',
    [normalized]
  );
  return mapSignupVerificationRow(rows[0]);
}

async function incrementSignupVerificationAttempts(id, conn = null) {
  await getRunner(conn).execute(
    'UPDATE signup_verifications SET attempts = attempts + 1 WHERE id = ?',
    [toIdString(id)]
  );
}

async function deleteSignupVerificationById(id, conn = null) {
  await getRunner(conn).execute('DELETE FROM signup_verifications WHERE id = ?', [toIdString(id)]);
}

async function deleteUnusedPasswordResetTokens(userId, { purpose = null } = {}, conn = null) {
  const uid = toIdString(userId);
  const db = getRunner(conn);
  if (purpose) {
    await db.execute(
      'DELETE FROM password_reset_tokens WHERE user_id = ? AND purpose = ? AND used_at IS NULL',
      [uid, purpose]
    );
    return;
  }
  await db.execute('DELETE FROM password_reset_tokens WHERE user_id = ? AND used_at IS NULL', [uid]);
}

async function createPasswordResetToken(
  { tokenHash, otpHash = null, purpose = 'STUDENT_OTP', attempts = 0, userId, expiresAt },
  conn = null
) {
  const id = newRecordId();
  const uid = toIdString(userId);
  const db = getRunner(conn);
  await db.execute('DELETE FROM password_reset_tokens WHERE expires_at <= UTC_TIMESTAMP(3)');
  await db.execute(
    `INSERT INTO password_reset_tokens
     (id, token_hash, otp_hash, purpose, attempts, user_id, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      String(tokenHash),
      emptyToNull(otpHash),
      purpose === 'ADMIN_RESET' ? 'ADMIN_RESET' : 'STUDENT_OTP',
      Number(attempts || 0),
      uid,
      toDateOrNull(expiresAt),
    ]
  );
  const [rows] = await db.execute('SELECT * FROM password_reset_tokens WHERE id = ? LIMIT 1', [id]);
  return mapResetTokenRow(rows[0]);
}

async function findLatestActiveOtpReset(userId, conn = null) {
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM password_reset_tokens
     WHERE user_id = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(3)
     ORDER BY created_at DESC LIMIT 1`,
    [toIdString(userId)]
  );
  return mapResetTokenRow(rows[0]);
}

async function findResetByTokenHash(tokenHash, { purpose = null } = {}, conn = null) {
  const db = getRunner(conn);
  if (purpose) {
    const [rows] = await db.execute(
      'SELECT * FROM password_reset_tokens WHERE token_hash = ? AND purpose = ? LIMIT 1',
      [String(tokenHash), purpose]
    );
    return mapResetTokenRow(rows[0]);
  }
  const [rows] = await db.execute(
    'SELECT * FROM password_reset_tokens WHERE token_hash = ? LIMIT 1',
    [String(tokenHash)]
  );
  return mapResetTokenRow(rows[0]);
}

async function findLatestResetByOtpHash(userId, otpHash, conn = null) {
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM password_reset_tokens
     WHERE user_id = ? AND otp_hash = ? AND used_at IS NULL
     ORDER BY created_at DESC LIMIT 1`,
    [toIdString(userId), String(otpHash)]
  );
  return mapResetTokenRow(rows[0]);
}

async function updatePasswordResetToken(id, updates = {}, conn = null) {
  const sets = [];
  const params = [];
  if (updates.tokenHash !== undefined) {
    sets.push('token_hash = ?');
    params.push(String(updates.tokenHash));
  }
  if (updates.verifiedAt !== undefined) {
    sets.push('verified_at = ?');
    params.push(toDateOrNull(updates.verifiedAt));
  }
  if (updates.attempts !== undefined) {
    sets.push('attempts = ?');
    params.push(Number(updates.attempts));
  }
  if (updates.usedAt !== undefined) {
    sets.push('used_at = ?');
    params.push(toDateOrNull(updates.usedAt));
  }
  if (sets.length === 0) return;
  params.push(toIdString(id));
  await getRunner(conn).execute(
    `UPDATE password_reset_tokens SET ${sets.join(', ')} WHERE id = ?`,
    params
  );
}

module.exports = {
  mapSessionRow,
  createSession,
  findSessionByJti,
  revokeSessionByJti,
  revokeActiveSessionsForUser,
  upsertSignupVerification,
  findSignupVerificationByEmail,
  incrementSignupVerificationAttempts,
  deleteSignupVerificationById,
  deleteUnusedPasswordResetTokens,
  createPasswordResetToken,
  findLatestActiveOtpReset,
  findResetByTokenHash,
  findLatestResetByOtpHash,
  updatePasswordResetToken,
};
