const {
  getRunner,
  newRecordId,
  toIdString,
  emptyToNull,
  toDateOrNull,
} = require('./common');

function mapAdmissionRow(row) {
  if (!row) return null;
  return {
    id: row.id,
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

async function generateNextApplicationId(conn = null) {
  const db = getRunner(conn);
  const [rows] = await db.execute(
    "SELECT application_id FROM admissions WHERE application_id REGEXP '^APP[0-9]+$'"
  );
  let maxSerial = 0;
  for (const r of rows) {
    if (typeof r.application_id === 'string' && /^APP\d+$/.test(r.application_id)) {
      const num = Number.parseInt(r.application_id.slice(3), 10);
      if (Number.isFinite(num) && num > maxSerial) maxSerial = num;
    }
  }
  let serial = maxSerial + 1;
  while (true) {
    const candidate = `APP${String(serial).padStart(5, '0')}`;
    const [exists] = await db.execute(
      'SELECT 1 FROM admissions WHERE application_id = ? LIMIT 1',
      [candidate]
    );
    if (exists.length === 0) return candidate;
    serial += 1;
  }
}

async function findRecentDuplicateAdmission({ email, mobile, course, sinceDate }, conn = null) {
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM admissions
     WHERE email = ? AND mobile = ? AND course = ? AND submitted_at >= ?
     ORDER BY submitted_at DESC LIMIT 1`,
    [String(email).toLowerCase().trim(), String(mobile).trim(), String(course), toDateOrNull(sinceDate)]
  );
  return mapAdmissionRow(rows[0]);
}

async function createAdmission(fields, conn = null) {
  const id = toIdString(fields.id) || newRecordId();
  const db = getRunner(conn);
  const submittedAt = toDateOrNull(fields.submittedAt, new Date());

  await db.execute(
    `INSERT INTO admissions (
      id, application_id, submitted_by_user_id, full_name, father_name, mother_name,
      dob, gender, email, mobile, whatsapp, address, city, state, pincode,
      course, batch_timing, education, source, message, status, submitted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      String(fields.applicationId).trim(),
      toIdString(fields.submittedByUserId),
      String(fields.fullName).trim(),
      String(fields.fatherName).trim(),
      emptyToNull(fields.motherName),
      toDateOrNull(fields.dob),
      String(fields.gender),
      String(fields.email).toLowerCase().trim(),
      String(fields.mobile).trim(),
      emptyToNull(fields.whatsapp),
      String(fields.address).trim(),
      String(fields.city).trim(),
      String(fields.state).trim(),
      String(fields.pincode).trim(),
      String(fields.course),
      String(fields.batchTiming),
      String(fields.education),
      emptyToNull(fields.source),
      emptyToNull(fields.message),
      fields.status || 'IN_PROCESS',
      submittedAt,
    ]
  );

  const [rows] = await db.execute('SELECT * FROM admissions WHERE id = ? LIMIT 1', [id]);
  return mapAdmissionRow(rows[0]);
}

async function listAdmissions({ status } = {}, conn = null) {
  const db = getRunner(conn);
  if (status) {
    const [rows] = await db.execute(
      'SELECT * FROM admissions WHERE status = ? ORDER BY submitted_at DESC',
      [String(status)]
    );
    return rows.map(mapAdmissionRow);
  }
  const [rows] = await db.execute('SELECT * FROM admissions ORDER BY submitted_at DESC');
  return rows.map(mapAdmissionRow);
}

async function findAdmissionByApplicationId(applicationId, conn = null, { lock = false } = {}) {
  const clean = emptyToNull(applicationId);
  if (!clean) return null;
  const lockSql = lock && conn ? ' FOR UPDATE' : '';
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM admissions WHERE application_id = ? LIMIT 1${lockSql}`,
    [clean]
  );
  return mapAdmissionRow(rows[0]);
}

async function updateAdmissionStatus(applicationId, { status, decidedAt, decidedBy }, conn = null) {
  const db = getRunner(conn);
  await db.execute(
    'UPDATE admissions SET status = ?, decided_at = ?, decided_by = ? WHERE application_id = ?',
    [String(status), toDateOrNull(decidedAt, new Date()), emptyToNull(decidedBy), String(applicationId)]
  );
  return findAdmissionByApplicationId(applicationId, conn);
}

module.exports = {
  mapAdmissionRow,
  generateNextApplicationId,
  findRecentDuplicateAdmission,
  createAdmission,
  listAdmissions,
  findAdmissionByApplicationId,
  updateAdmissionStatus,
};
