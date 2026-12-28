const { withTransaction } = require('../mysqlPool');
const {
  getRunner,
  newRecordId,
  toIdString,
  emptyToNull,
  toDateOrNull,
  buildInPlaceholders,
  dedupeStringsCI,
} = require('./common');

function mapUserRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    legacyId: row.legacy_id || null,
    studentId: row.student_id,
    registrationId: row.registration_id || null,
    officialStudentId: row.official_student_id || null,
    adminUserId: row.admin_user_id || null,
    firstName: row.first_name || null,
    middleName: row.middle_name || null,
    lastName: row.last_name || null,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    authProvider: row.auth_provider || 'local',
    hasPassword: Boolean(row.has_password),
    role: row.role || 'STUDENT',
    isSelfRegistered: Boolean(row.is_self_registered),
    isOfficialStudent: Boolean(row.is_official_student),
    officialRegisteredAt: row.official_registered_at || null,
    status: row.status || 'ACTIVE',
    lastLoginAt: row.last_login_at || null,
    passwordChangedAt: row.password_changed_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapProfileRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    userId: row.user_id,
    studentId: row.student_id,
    registrationId: row.registration_id || null,
    officialStudentId: row.official_student_id || null,
    applicationId: row.application_id || null,
    firstName: row.first_name || null,
    middleName: row.middle_name || null,
    lastName: row.last_name || null,
    fullName: row.full_name,
    fatherName: row.father_name || null,
    motherName: row.mother_name || null,
    dob: row.dob || null,
    gender: row.gender || null,
    email: row.email,
    phone: row.phone || null,
    whatsapp: row.whatsapp || null,
    address: row.address || null,
    city: row.city || null,
    state: row.state || null,
    pincode: row.pincode || null,
    course: row.course || null,
    batchTiming: row.batch_timing || null,
    education: row.education || null,
    source: row.source || null,
    admissionMessage: row.admission_message || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPortfolioRow(row, children = {}) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    userId: row.user_id,
    studentId: row.student_id,
    studentName: row.student_name,
    email: row.email,
    profilePhoto: row.profile_photo || '',
    contactInfo: {
      phone: row.contact_phone || '',
      whatsapp: row.contact_whatsapp || '',
      city: row.contact_city || '',
      state: row.contact_state || '',
      githubUrl: row.github_url || '',
      linkedinUrl: row.linkedin_url || '',
      websiteUrl: row.website_url || '',
    },
    headline: row.headline || '',
    portfolioDescription: row.portfolio_description || '',
    skills: children.skills || [],
    programmingLanguages: children.programmingLanguages || [],
    certificates: (children.certificates || []).map((c) => ({
      id: c.id,
      _id: c.id,
      certificateUuid: c.certificate_uuid || '',
      title: c.title,
      issuer: c.issuer || 'SK Classes',
      courseName: c.course_name || '',
      teacherName: c.teacher_name || 'Sahil Khan',
      issueDate: c.issue_date || '',
      solvedCount: Number(c.solved_count || 0),
      credentialUrl: c.credential_url || '',
    })),
    educationDetails: (children.educationDetails || []).map((ed) => ({
      id: ed.id,
      _id: ed.id,
      degree: ed.degree,
      institution: ed.institution || '',
      year: ed.year || '',
      grade: ed.grade || '',
    })),
    isPublic: Boolean(row.is_public),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapProjectRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    legacyId: row.legacy_id || null,
    userId: row.user_id,
    portfolioId: row.portfolio_id || null,
    title: row.title,
    description: row.description,
    techStack: row.tech_stack,
    repoUrl: row.repo_url || null,
    liveUrl: row.live_url || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapProgressRow(row, children = {}) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    userId: row.user_id,
    streakDays: Number(row.streak_days ?? 1),
    lastActiveDate: row.last_active_date,
    totalSolved: Number(row.total_solved || 0),
    totalNotesRead: Number(row.total_notes_read || 0),
    xp: Number(row.xp || 0),
    completedLessons: children.completedLessons || [],
    solvedProblems: children.solvedProblems || [],
    activities: children.activities || [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAdmissionRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    applicationId: row.application_id,
    submittedByUserId: row.submitted_by_user_id || null,
    fullName: row.full_name,
    fatherName: row.father_name,
    motherName: row.mother_name || null,
    dob: row.dob,
    gender: row.gender,
    email: row.email,
    mobile: row.mobile,
    whatsapp: row.whatsapp || null,
    address: row.address,
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    course: row.course,
    batchTiming: row.batch_timing,
    education: row.education,
    source: row.source || null,
    message: row.message || null,
    status: row.status,
    submittedAt: row.submitted_at,
    decidedAt: row.decided_at || null,
    decidedBy: row.decided_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function findById(id, conn = null) {
  const cleanId = toIdString(id);
  if (!cleanId) return null;
  const [rows] = await getRunner(conn).execute('SELECT * FROM users WHERE id = ? LIMIT 1', [cleanId]);
  return mapUserRow(rows[0]);
}

async function findByEmail(email, conn = null) {
  const normalized = emptyToNull(email)?.toLowerCase();
  if (!normalized) return null;
  const [rows] = await getRunner(conn).execute('SELECT * FROM users WHERE email = ? LIMIT 1', [normalized]);
  return mapUserRow(rows[0]);
}

async function findByAnyStudentId(sid, conn = null) {
  const clean = emptyToNull(sid);
  if (!clean) return null;
  const upper = clean.toUpperCase();
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM users
     WHERE student_id = ? OR UPPER(student_id) = ? OR UPPER(registration_id) = ? OR UPPER(official_student_id) = ?
     LIMIT 1`,
    [clean, upper, upper, upper]
  );
  return mapUserRow(rows[0]);
}

async function findByLoginIdentifier(rawId, { loginType } = {}, conn = null) {
  const clean = emptyToNull(rawId);
  if (!clean) return null;
  const db = getRunner(conn);

  if (loginType === 'ADMIN') {
    const [rows] = await db.execute(
      `SELECT * FROM users
       WHERE role = 'ADMIN' AND (admin_user_id = ? OR student_id = ? OR UPPER(student_id) = ?)
       LIMIT 1`,
      [clean, clean, clean.toUpperCase()]
    );
    return mapUserRow(rows[0]);
  }

  if (clean.includes('@')) {
    return findByEmail(clean, conn);
  }

  const upper = clean.toUpperCase();
  const [rows] = await db.execute(
    `SELECT * FROM users
     WHERE UPPER(student_id) = ? OR UPPER(registration_id) = ? OR UPPER(official_student_id) = ? OR student_id = ? OR admin_user_id = ?
     LIMIT 1`,
    [upper, upper, upper, clean, clean]
  );
  return mapUserRow(rows[0]);
}

async function findAdminAccount(fixedAdminUserId, conn = null) {
  const db = getRunner(conn);
  if (fixedAdminUserId) {
    const [rows] = await db.execute(
      `SELECT * FROM users WHERE role = 'ADMIN' AND (admin_user_id = ? OR student_id = ?) LIMIT 1`,
      [fixedAdminUserId, fixedAdminUserId]
    );
    if (rows[0]) return mapUserRow(rows[0]);
  }
  const [rows] = await db.execute("SELECT * FROM users WHERE role = 'ADMIN' ORDER BY created_at ASC LIMIT 1");
  return mapUserRow(rows[0]);
}

async function existsEmail(email, excludeUserId = null, conn = null) {
  const normalized = emptyToNull(email)?.toLowerCase();
  if (!normalized) return false;
  const db = getRunner(conn);
  if (excludeUserId) {
    const [rows] = await db.execute(
      'SELECT 1 FROM users WHERE email = ? AND id <> ? LIMIT 1',
      [normalized, toIdString(excludeUserId)]
    );
    return rows.length > 0;
  }
  const [rows] = await db.execute('SELECT 1 FROM users WHERE email = ? LIMIT 1', [normalized]);
  return rows.length > 0;
}

async function existsPhone(phone, excludeUserId = null, conn = null) {
  const clean = emptyToNull(phone);
  if (!clean) return false;
  const db = getRunner(conn);
  if (excludeUserId) {
    const uid = toIdString(excludeUserId);
    const [profRows] = await db.execute(
      'SELECT 1 FROM student_profiles WHERE phone = ? AND user_id <> ? LIMIT 1',
      [clean, uid]
    );
    if (profRows.length > 0) return true;
    const [portRows] = await db.execute(
      'SELECT 1 FROM portfolios WHERE contact_phone = ? AND user_id <> ? LIMIT 1',
      [clean, uid]
    );
    return portRows.length > 0;
  }
  const [profRows] = await db.execute('SELECT 1 FROM student_profiles WHERE phone = ? LIMIT 1', [clean]);
  if (profRows.length > 0) return true;
  const [portRows] = await db.execute('SELECT 1 FROM portfolios WHERE contact_phone = ? LIMIT 1', [clean]);
  return portRows.length > 0;
}

async function existsStudentIdentifier(candidate, conn = null) {
  const clean = emptyToNull(candidate);
  if (!clean) return false;
  const [rows] = await getRunner(conn).execute(
    'SELECT 1 FROM users WHERE student_id = ? OR registration_id = ? OR official_student_id = ? LIMIT 1',
    [clean, clean, clean]
  );
  return rows.length > 0;
}

async function countStudents(conn = null) {
  const [rows] = await getRunner(conn).execute("SELECT COUNT(*) AS cnt FROM users WHERE role = 'STUDENT'");
  return Number(rows[0]?.cnt || 0);
}

async function createUser(fields, conn = null) {
  const id = toIdString(fields.id) || newRecordId();
  const db = getRunner(conn);
  await db.execute(
    `INSERT INTO users (
      id, legacy_id, student_id, registration_id, official_student_id, admin_user_id,
      first_name, middle_name, last_name, name, email, password_hash, auth_provider,
      has_password, role, is_self_registered, is_official_student, official_registered_at,
      status, last_login_at, password_changed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      emptyToNull(fields.legacyId),
      String(fields.studentId).trim(),
      emptyToNull(fields.registrationId),
      emptyToNull(fields.officialStudentId),
      emptyToNull(fields.adminUserId),
      emptyToNull(fields.firstName),
      emptyToNull(fields.middleName),
      emptyToNull(fields.lastName),
      String(fields.name).trim(),
      String(fields.email).toLowerCase().trim(),
      String(fields.passwordHash),
      ['local', 'google', 'both'].includes(fields.authProvider) ? fields.authProvider : 'local',
      fields.hasPassword === false ? 0 : 1,
      fields.role === 'ADMIN' ? 'ADMIN' : 'STUDENT',
      fields.isSelfRegistered ? 1 : 0,
      fields.isOfficialStudent ? 1 : 0,
      toDateOrNull(fields.officialRegisteredAt),
      ['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(fields.status) ? fields.status : 'ACTIVE',
      toDateOrNull(fields.lastLoginAt),
      toDateOrNull(fields.passwordChangedAt),
    ]
  );
  return findById(id, conn);
}

const USER_UPDATE_MAP = {
  studentId: ['student_id', (v) => String(v).trim()],
  registrationId: ['registration_id', emptyToNull],
  officialStudentId: ['official_student_id', emptyToNull],
  adminUserId: ['admin_user_id', emptyToNull],
  firstName: ['first_name', emptyToNull],
  middleName: ['middle_name', emptyToNull],
  lastName: ['last_name', emptyToNull],
  name: ['name', (v) => String(v).trim()],
  email: ['email', (v) => String(v).toLowerCase().trim()],
  passwordHash: ['password_hash', (v) => String(v)],
  authProvider: ['auth_provider', (v) => v],
  hasPassword: ['has_password', (v) => (v ? 1 : 0)],
  role: ['role', (v) => v],
  isSelfRegistered: ['is_self_registered', (v) => (v ? 1 : 0)],
  isOfficialStudent: ['is_official_student', (v) => (v ? 1 : 0)],
  officialRegisteredAt: ['official_registered_at', toDateOrNull],
  status: ['status', (v) => v],
  lastLoginAt: ['last_login_at', toDateOrNull],
  passwordChangedAt: ['password_changed_at', toDateOrNull],
};

async function updateUserById(userId, updates, conn = null) {
  const cleanId = toIdString(userId);
  if (!cleanId) return null;
  const sets = [];
  const params = [];
  for (const [prop, val] of Object.entries(updates || {})) {
    const spec = USER_UPDATE_MAP[prop];
    if (!spec || val === undefined) continue;
    sets.push(`\`${spec[0]}\` = ?`);
    params.push(spec[1](val));
  }
  if (sets.length === 0) return findById(cleanId, conn);
  params.push(cleanId);
  await getRunner(conn).execute(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, params);
  return findById(cleanId, conn);
}

async function listStudentIdsMatchingPattern(pattern, conn = null) {
  const [rows] = await getRunner(conn).execute(
    `SELECT student_id, registration_id, official_student_id
     FROM users
     WHERE student_id REGEXP ? OR registration_id REGEXP ? OR official_student_id REGEXP ?`,
    [pattern, pattern, pattern]
  );
  return rows.map((r) => ({
    studentId: r.student_id,
    registrationId: r.registration_id,
    officialStudentId: r.official_student_id,
  }));
}

async function loadPortfolioChildrenBatch(portfolioIds, conn = null) {
  if (!portfolioIds || portfolioIds.length === 0) {
    return {
      skillsByPort: new Map(),
      langsByPort: new Map(),
      certsByPort: new Map(),
      eduByPort: new Map(),
    };
  }
  const db = getRunner(conn);
  const ph = buildInPlaceholders(portfolioIds);
  const [skillRows] = await db.execute(
    `SELECT portfolio_id, skill_name FROM portfolio_skills WHERE portfolio_id IN (${ph}) ORDER BY sort_order ASC, id ASC`,
    portfolioIds
  );
  const [langRows] = await db.execute(
    `SELECT portfolio_id, language_name FROM portfolio_languages WHERE portfolio_id IN (${ph}) ORDER BY sort_order ASC, id ASC`,
    portfolioIds
  );
  const [certRows] = await db.execute(
    `SELECT * FROM portfolio_certificates WHERE portfolio_id IN (${ph}) ORDER BY sort_order ASC`,
    portfolioIds
  );
  const [eduRows] = await db.execute(
    `SELECT * FROM portfolio_education_details WHERE portfolio_id IN (${ph}) ORDER BY sort_order ASC`,
    portfolioIds
  );

  const skillsByPort = new Map();
  for (const r of skillRows) {
    if (!skillsByPort.has(r.portfolio_id)) skillsByPort.set(r.portfolio_id, []);
    skillsByPort.get(r.portfolio_id).push(r.skill_name);
  }
  const langsByPort = new Map();
  for (const r of langRows) {
    if (!langsByPort.has(r.portfolio_id)) langsByPort.set(r.portfolio_id, []);
    langsByPort.get(r.portfolio_id).push(r.language_name);
  }
  const certsByPort = new Map();
  for (const r of certRows) {
    if (!certsByPort.has(r.portfolio_id)) certsByPort.set(r.portfolio_id, []);
    certsByPort.get(r.portfolio_id).push(r);
  }
  const eduByPort = new Map();
  for (const r of eduRows) {
    if (!eduByPort.has(r.portfolio_id)) eduByPort.set(r.portfolio_id, []);
    eduByPort.get(r.portfolio_id).push(r);
  }

  return { skillsByPort, langsByPort, certsByPort, eduByPort };
}

async function ensurePortfolioChildrenOnInsert(conn, portfolioId, extra = {}) {
  const skills = dedupeStringsCI(extra.skills);
  for (let i = 0; i < skills.length; i += 1) {
    await conn.execute(
      'INSERT IGNORE INTO portfolio_skills (portfolio_id, skill_name, sort_order) VALUES (?, ?, ?)',
      [portfolioId, skills[i].slice(0, 120), i]
    );
  }

  const langs = dedupeStringsCI(extra.programmingLanguages);
  for (let i = 0; i < langs.length; i += 1) {
    await conn.execute(
      'INSERT IGNORE INTO portfolio_languages (portfolio_id, language_name, sort_order) VALUES (?, ?, ?)',
      [portfolioId, langs[i].slice(0, 120), i]
    );
  }

  const certs = Array.isArray(extra.certificates) ? extra.certificates : [];
  for (let i = 0; i < certs.length; i += 1) {
    const c = certs[i];
    await conn.execute(
      `INSERT INTO portfolio_certificates
       (id, portfolio_id, certificate_uuid, title, issuer, course_name, teacher_name, issue_date, solved_count, credential_url, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        toIdString(c.id || c._id) || newRecordId(),
        portfolioId,
        String(c.certificateUuid || ''),
        String(c.title || ''),
        String(c.issuer || 'SK Classes'),
        String(c.courseName || ''),
        String(c.teacherName || 'Sahil Khan'),
        String(c.issueDate || ''),
        Number(c.solvedCount || 0),
        String(c.credentialUrl || ''),
        i,
      ]
    );
  }

  const edus = Array.isArray(extra.educationDetails)
    ? extra.educationDetails
    : extra.education
    ? [{ degree: extra.education, institution: '', year: '', grade: '' }]
    : [];
  for (let i = 0; i < edus.length; i += 1) {
    const ed = edus[i];
    await conn.execute(
      `INSERT INTO portfolio_education_details
       (id, portfolio_id, degree, institution, year, grade, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        toIdString(ed.id || ed._id) || newRecordId(),
        portfolioId,
        String(ed.degree || ''),
        String(ed.institution || ''),
        String(ed.year || ''),
        String(ed.grade || ''),
        i,
      ]
    );
  }
}

async function findProfileByUserId(userId, conn = null) {
  const uid = toIdString(userId);
  if (!uid) return null;
  const [rows] = await getRunner(conn).execute(
    'SELECT * FROM student_profiles WHERE user_id = ? LIMIT 1',
    [uid]
  );
  return mapProfileRow(rows[0]);
}

async function addPortfolioCertificate(portfolioId, cert, conn = null) {
  const pid = toIdString(portfolioId);
  const db = getRunner(conn);
  const id = toIdString(cert.id || cert._id) || newRecordId();
  const [maxRows] = await db.execute(
    'SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM portfolio_certificates WHERE portfolio_id = ?',
    [pid]
  );
  const nextOrder = Number(maxRows[0]?.maxOrder ?? -1) + 1;
  await db.execute(
    `INSERT INTO portfolio_certificates
     (id, portfolio_id, certificate_uuid, title, issuer, course_name, teacher_name, issue_date, solved_count, credential_url, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      pid,
      String(cert.certificateUuid || ''),
      String(cert.title || ''),
      String(cert.issuer || 'SK Classes'),
      String(cert.courseName || ''),
      String(cert.teacherName || 'Sahil Khan'),
      String(cert.issueDate || ''),
      Number(cert.solvedCount || 0),
      String(cert.credentialUrl || ''),
      nextOrder,
    ]
  );
  const [rows] = await db.execute('SELECT * FROM portfolio_certificates WHERE id = ? LIMIT 1', [id]);
  const r = rows[0];
  return {
    id: r.id,
    _id: r.id,
    certificateUuid: r.certificate_uuid || '',
    title: r.title,
    issuer: r.issuer || 'SK Classes',
    courseName: r.course_name || '',
    teacherName: r.teacher_name || 'Sahil Khan',
    issueDate: r.issue_date || '',
    solvedCount: Number(r.solved_count || 0),
    credentialUrl: r.credential_url || '',
  };
}

async function getPortfolioByUserId(userId, conn = null, { lock = false } = {}) {
  const uid = toIdString(userId);
  if (!uid) return null;
  const db = getRunner(conn);
  const lockSql = lock && conn ? ' FOR UPDATE' : '';
  const [rows] = await db.execute(`SELECT * FROM portfolios WHERE user_id = ? LIMIT 1${lockSql}`, [uid]);
  const row = rows[0];
  if (!row) return null;
  const children = await loadPortfolioChildrenBatch([row.id], conn);
  return mapPortfolioRow(row, {
    skills: children.skillsByPort.get(row.id) || [],
    programmingLanguages: children.langsByPort.get(row.id) || [],
    certificates: children.certsByPort.get(row.id) || [],
    educationDetails: children.eduByPort.get(row.id) || [],
  });
}

async function ensureCompanionDocs(user, extra = {}, externalConn = null) {
  const uid = toIdString(user.id || user._id);
  const run = async (conn) => {
    const [existingProf] = await conn.execute(
      'SELECT id FROM student_profiles WHERE user_id = ? LIMIT 1',
      [uid]
    );
    if (existingProf.length === 0) {
      await conn.execute(
        `INSERT INTO student_profiles (
          id, user_id, student_id, registration_id, official_student_id, application_id,
          first_name, middle_name, last_name, full_name, father_name, mother_name, dob, gender,
          email, phone, whatsapp, address, city, state, pincode, course, batch_timing, education, source, admission_message
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          newRecordId(),
          uid,
          user.studentId,
          emptyToNull(user.registrationId || extra.registrationId),
          emptyToNull(user.officialStudentId || extra.officialStudentId),
          emptyToNull(extra.applicationId),
          emptyToNull(user.firstName || extra.firstName),
          emptyToNull(user.middleName || extra.middleName),
          emptyToNull(user.lastName || extra.lastName),
          user.name,
          emptyToNull(extra.fatherName),
          emptyToNull(extra.motherName),
          emptyToNull(extra.dob),
          emptyToNull(extra.gender),
          String(user.email).toLowerCase().trim(),
          emptyToNull(extra.phone),
          emptyToNull(extra.whatsapp || extra.phone),
          emptyToNull(extra.address),
          emptyToNull(extra.city),
          emptyToNull(extra.state),
          emptyToNull(extra.pincode),
          emptyToNull(extra.course),
          emptyToNull(extra.batchTiming),
          emptyToNull(extra.education),
          emptyToNull(extra.source),
          emptyToNull(extra.admissionMessage),
        ]
      );
    }

    const [existingPort] = await conn.execute(
      'SELECT id FROM portfolios WHERE user_id = ? LIMIT 1',
      [uid]
    );
    if (existingPort.length === 0) {
      const portfolioId = newRecordId();
      await conn.execute(
        `INSERT INTO portfolios (
          id, user_id, student_id, student_name, email, profile_photo,
          contact_phone, contact_whatsapp, contact_city, contact_state,
          github_url, linkedin_url, website_url, headline, portfolio_description, is_public
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          portfolioId,
          uid,
          user.studentId,
          user.name,
          String(user.email).toLowerCase().trim(),
          String(extra.profilePhoto || ''),
          String(extra.phone || ''),
          String(extra.whatsapp || extra.phone || ''),
          String(extra.city || ''),
          String(extra.state || ''),
          String(extra.githubUrl || ''),
          String(extra.linkedinUrl || ''),
          String(extra.websiteUrl || ''),
          String(extra.headline || ''),
          String(extra.bio || ''),
          0,
        ]
      );
      await ensurePortfolioChildrenOnInsert(conn, portfolioId, extra);
    }

    const [existingProg] = await conn.execute(
      'SELECT id FROM student_progress WHERE user_id = ? LIMIT 1',
      [uid]
    );
    if (existingProg.length === 0) {
      await conn.execute(
        `INSERT INTO student_progress (
          id, user_id, streak_days, last_active_date, total_solved, total_notes_read, xp
        ) VALUES (?, ?, 1, ?, 0, 0, 0)`,
        [newRecordId(), uid, new Date().toISOString().slice(0, 10)]
      );
    }

    return getPortfolioByUserId(uid, conn);
  };

  if (externalConn) return run(externalConn);
  return withTransaction(run);
}

async function findMatchingAdmissionForUser(user, profile, conn = null) {
  if (!user) return null;
  const db = getRunner(conn);
  if (profile?.applicationId) {
    const [exactRows] = await db.execute(
      'SELECT * FROM admissions WHERE application_id = ? LIMIT 1',
      [profile.applicationId]
    );
    if (exactRows[0]) return mapAdmissionRow(exactRows[0]);
  }
  const uid = toIdString(user.id || user._id);
  const [rows] = await db.execute(
    `SELECT * FROM admissions
     WHERE submitted_by_user_id = ? OR LOWER(email) = LOWER(?)
     ORDER BY FIELD(status, 'APPROVED', 'IN_PROCESS', 'REJECTED'), submitted_at DESC
     LIMIT 1`,
    [uid, String(user.email || '')]
  );
  return mapAdmissionRow(rows[0]);
}

async function loadUserRelatedData(user, conn = null) {
  if (!user) return null;
  const uid = toIdString(user.id || user._id);
  const db = getRunner(conn);
  const [profRows] = await db.execute('SELECT * FROM student_profiles WHERE user_id = ? LIMIT 1', [uid]);
  const [portRows] = await db.execute('SELECT * FROM portfolios WHERE user_id = ? LIMIT 1', [uid]);
  const [projRows] = await db.execute(
    'SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC',
    [uid]
  );
  const [progRows] = await db.execute('SELECT * FROM student_progress WHERE user_id = ? LIMIT 1', [uid]);

  const profile = mapProfileRow(profRows[0]);
  let portfolio = null;
  if (portRows[0]) {
    const ch = await loadPortfolioChildrenBatch([portRows[0].id], conn);
    portfolio = mapPortfolioRow(portRows[0], {
      skills: ch.skillsByPort.get(portRows[0].id) || [],
      programmingLanguages: ch.langsByPort.get(portRows[0].id) || [],
      certificates: ch.certsByPort.get(portRows[0].id) || [],
      educationDetails: ch.eduByPort.get(portRows[0].id) || [],
    });
  }
  const projects = projRows.map(mapProjectRow);
  const progress = mapProgressRow(progRows[0]);
  const admission = await findMatchingAdmissionForUser(user, profile, conn);

  return { user, profile, portfolio, projects, progress, admission };
}

async function loadUsersRelatedBatch(users, conn = null) {
  if (!users || users.length === 0) return [];
  const db = getRunner(conn);
  const userIds = users.map((u) => toIdString(u.id || u._id));
  const ph = buildInPlaceholders(userIds);

  const [profRows] = await db.execute(`SELECT * FROM student_profiles WHERE user_id IN (${ph})`, userIds);
  const [portRows] = await db.execute(`SELECT * FROM portfolios WHERE user_id IN (${ph})`, userIds);
  const [projRows] = await db.execute(
    `SELECT * FROM projects WHERE user_id IN (${ph}) ORDER BY created_at DESC`,
    userIds
  );
  const [progRows] = await db.execute(`SELECT * FROM student_progress WHERE user_id IN (${ph})`, userIds);
  const [admRows] = await db.execute(
    `SELECT * FROM admissions WHERE submitted_by_user_id IN (${ph})
     ORDER BY FIELD(status, 'APPROVED', 'IN_PROCESS', 'REJECTED'), submitted_at DESC`,
    userIds
  );

  const portIds = portRows.map((p) => p.id);
  const portChildren = await loadPortfolioChildrenBatch(portIds, conn);

  const profMap = new Map(profRows.map((r) => [r.user_id, mapProfileRow(r)]));
  const portMap = new Map(
    portRows.map((r) => [
      r.user_id,
      mapPortfolioRow(r, {
        skills: portChildren.skillsByPort.get(r.id) || [],
        programmingLanguages: portChildren.langsByPort.get(r.id) || [],
        certificates: portChildren.certsByPort.get(r.id) || [],
        educationDetails: portChildren.eduByPort.get(r.id) || [],
      }),
    ])
  );
  const progMap = new Map(progRows.map((r) => [r.user_id, mapProgressRow(r)]));

  const projMap = new Map();
  for (const r of projRows) {
    if (!projMap.has(r.user_id)) projMap.set(r.user_id, []);
    projMap.get(r.user_id).push(mapProjectRow(r));
  }

  const admMap = new Map();
  for (const r of admRows) {
    if (r.submitted_by_user_id && !admMap.has(r.submitted_by_user_id)) {
      admMap.set(r.submitted_by_user_id, mapAdmissionRow(r));
    }
  }

  return users.map((u) => {
    const uid = toIdString(u.id || u._id);
    return {
      user: u,
      profile: profMap.get(uid) || null,
      portfolio: portMap.get(uid) || null,
      projects: projMap.get(uid) || [],
      progress: progMap.get(uid) || null,
      admission: admMap.get(uid) || null,
    };
  });
}

async function ensureCourseSeeded(course, externalConn = null) {
  const run = async (conn) => {
    const slug = String(course.slug).toLowerCase().trim();
    const [existing] = await conn.execute('SELECT id FROM courses WHERE slug = ? LIMIT 1', [slug]);
    if (existing.length > 0) return existing[0].id;

    const id = toIdString(course.id) || newRecordId();
    await conn.execute(
      `INSERT INTO courses (id, slug, title, category, description, level, duration, is_published, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        slug,
        String(course.title || '').trim(),
        String(course.category || 'Full Stack'),
        String(course.description || ''),
        String(course.level || 'Beginner to Pro'),
        String(course.duration || '12 Weeks'),
        course.isPublished === false ? 0 : 1,
        Number(course.order ?? 0),
      ]
    );
    const batches = dedupeStringsCI(course.batchTimings);
    for (let i = 0; i < batches.length; i += 1) {
      await conn.execute(
        'INSERT IGNORE INTO course_batch_timings (course_id, batch_timing, sort_order) VALUES (?, ?, ?)',
        [id, batches[i], i]
      );
    }
    return id;
  };

  if (externalConn) return run(externalConn);
  return withTransaction(run);
}

async function deleteUserCascade(userId, externalConn = null) {
  const uid = toIdString(userId);
  if (!uid) return false;
  const run = async (conn) => {
    // chat_sessions has ON DELETE SET NULL so guest chats are preserved if anonymized,
    // matching existing behavior that removes authenticated user's chat sessions on deletion.
    await conn.execute('DELETE FROM chat_sessions WHERE user_id = ?', [uid]);
    await conn.execute('DELETE FROM notifications WHERE recipient_user_id = ?', [uid]);
    const [res] = await conn.execute('DELETE FROM users WHERE id = ?', [uid]);
    return res.affectedRows > 0;
  };

  if (externalConn) return run(externalConn);
  return withTransaction(run);
}

module.exports = {
  mapUserRow,
  mapProfileRow,
  mapPortfolioRow,
  mapProjectRow,
  mapProgressRow,
  mapAdmissionRow,
  findById,
  findByEmail,
  findByAnyStudentId,
  findByLoginIdentifier,
  findAdminAccount,
  existsEmail,
  existsPhone,
  existsStudentIdentifier,
  countStudents,
  createUser,
  updateUserById,
  listStudentIdsMatchingPattern,
  findProfileByUserId,
  addPortfolioCertificate,
  getPortfolioByUserId,
  ensureCompanionDocs,
  findMatchingAdmissionForUser,
  loadUserRelatedData,
  loadUsersRelatedBatch,
  ensureCourseSeeded,
  deleteUserCascade,
};
