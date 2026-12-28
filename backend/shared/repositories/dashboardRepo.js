const { getRunner } = require('./common');
const { escapeLikePattern } = require('./curriculumRepo');
const { mapUserRow } = require('./userRepo');

async function listOfficialStudents({ conn = null } = {}) {
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM users
     WHERE role = 'STUDENT' AND is_official_student = 1
     ORDER BY official_registered_at DESC, created_at DESC`
  );
  return rows.map(mapUserRow);
}

async function listAllUsers({ conn = null } = {}) {
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM users ORDER BY official_registered_at DESC, created_at DESC`
  );
  return rows.map(mapUserRow);
}

async function listSelfRegisteredStudents({ status = '', dateFrom = '', dateTo = '', q = '' } = {}, conn = null) {
  const conditions = ["role = 'STUDENT'", 'is_self_registered = 1'];
  const params = [];

  if (status) {
    conditions.push('status = ?');
    params.push(String(status));
  }
  if (dateFrom) {
    const start = new Date(`${dateFrom}T00:00:00.000Z`);
    if (Number.isNaN(start.getTime())) {
      const err = new Error('Invalid start date');
      err.statusCode = 400;
      throw err;
    }
    conditions.push('created_at >= ?');
    params.push(start);
  }
  if (dateTo) {
    const end = new Date(`${dateTo}T23:59:59.999Z`);
    if (Number.isNaN(end.getTime())) {
      const err = new Error('Invalid end date');
      err.statusCode = 400;
      throw err;
    }
    conditions.push('created_at <= ?');
    params.push(end);
  }
  if (q) {
    const pattern = `%${escapeLikePattern(String(q).trim().toLowerCase())}%`;
    conditions.push(
      `(LOWER(name) LIKE ? ESCAPE '\\\\' OR LOWER(COALESCE(first_name, '')) LIKE ? ESCAPE '\\\\' OR LOWER(COALESCE(last_name, '')) LIKE ? ESCAPE '\\\\' OR LOWER(email) LIKE ? ESCAPE '\\\\' OR LOWER(COALESCE(registration_id, '')) LIKE ? ESCAPE '\\\\' OR LOWER(student_id) LIKE ? ESCAPE '\\\\')`
    );
    params.push(pattern, pattern, pattern, pattern, pattern, pattern);
  }

  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM users WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC`,
    params
  );
  return rows.map(mapUserRow);
}

function countsByMonthMap(rows) {
  const map = new Map();
  for (const row of rows) {
    const key = `${row.yr}-${String(row.mo).padStart(2, '0')}`;
    map.set(key, Number(row.cnt || 0));
  }
  return map;
}

async function getAdminDashboardData(conn = null) {
  const db = getRunner(conn);
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));

  const [[userStats]] = await db.execute(
    `SELECT
       SUM(CASE WHEN role = 'STUDENT' AND is_self_registered = 1 THEN 1 ELSE 0 END) AS totalRegistrations,
       SUM(CASE WHEN role = 'STUDENT' AND is_official_student = 1 THEN 1 ELSE 0 END) AS officialStudents,
       SUM(CASE WHEN role = 'STUDENT' AND is_official_student = 1 AND status = 'ACTIVE' THEN 1 ELSE 0 END) AS activeStudents
     FROM users`
  );

  const [[enqStats]] = await db.execute(
    `SELECT
       COUNT(*) AS totalContactEnquiries,
       SUM(CASE WHEN status IN ('PENDING', 'NEW') THEN 1 ELSE 0 END) AS pendingContactEnquiries,
       SUM(CASE WHEN status IN ('IN_PROGRESS', 'CONTACTED') THEN 1 ELSE 0 END) AS inProgressContactEnquiries,
       SUM(CASE WHEN status IN ('RESOLVED', 'CONVERTED', 'CLOSED') THEN 1 ELSE 0 END) AS resolvedContactEnquiries
     FROM enquiries`
  );

  const [[admStats]] = await db.execute(
    `SELECT
       COUNT(*) AS totalJoinUs,
       SUM(CASE WHEN status = 'IN_PROCESS' THEN 1 ELSE 0 END) AS pendingJoinUs,
       SUM(CASE WHEN status = 'APPROVED' THEN 1 ELSE 0 END) AS approvedJoinUs,
       SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END) AS rejectedJoinUs
     FROM admissions`
  );

  const [regMonths] = await db.execute(
    `SELECT YEAR(created_at) AS yr, MONTH(created_at) AS mo, COUNT(*) AS cnt
     FROM users
     WHERE role = 'STUDENT' AND is_self_registered = 1 AND created_at >= ?
     GROUP BY yr, mo`,
    [monthStart]
  );

  const [offMonths] = await db.execute(
    `SELECT YEAR(created_at) AS yr, MONTH(created_at) AS mo, COUNT(*) AS cnt
     FROM users
     WHERE role = 'STUDENT' AND is_official_student = 1 AND created_at >= ?
     GROUP BY yr, mo`,
    [monthStart]
  );

  const [enqMonths] = await db.execute(
    `SELECT YEAR(created_at) AS yr, MONTH(created_at) AS mo, COUNT(*) AS cnt
     FROM enquiries
     WHERE created_at >= ?
     GROUP BY yr, mo`,
    [monthStart]
  );

  const [admMonths] = await db.execute(
    `SELECT YEAR(submitted_at) AS yr, MONTH(submitted_at) AS mo, COUNT(*) AS cnt
     FROM admissions
     WHERE submitted_at >= ?
     GROUP BY yr, mo`,
    [monthStart]
  );

  const [recentRegistrationsRows] = await db.execute(
    `SELECT id, student_id, registration_id, first_name, middle_name, last_name, name, email, status, created_at
     FROM users
     WHERE role = 'STUDENT' AND is_self_registered = 1
     ORDER BY created_at DESC
     LIMIT 5`
  );

  const [recentEnquiriesRows] = await db.execute(
    `SELECT id, name, email, phone, subject, course, status, created_at
     FROM enquiries
     ORDER BY created_at DESC
     LIMIT 5`
  );

  const [recentAdmissionsRows] = await db.execute(
    `SELECT id, application_id, full_name, email, mobile, course, batch_timing, status, submitted_at
     FROM admissions
     ORDER BY submitted_at DESC
     LIMIT 5`
  );

  const registrationCounts = countsByMonthMap(regMonths);
  const officialCounts = countsByMonthMap(offMonths);
  const enquiryCounts = countsByMonthMap(enqMonths);
  const joinUsCounts = countsByMonthMap(admMonths);

  const monthly = [];
  for (let offset = 0; offset < 12; offset += 1) {
    const date = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + offset, 1));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    monthly.push({
      month: key,
      label: date.toLocaleString('en', { month: 'short', timeZone: 'UTC' }),
      registrations: registrationCounts.get(key) || 0,
      officialStudents: officialCounts.get(key) || 0,
      enquiries: (enquiryCounts.get(key) || 0) + (joinUsCounts.get(key) || 0),
      joinUs: joinUsCounts.get(key) || 0,
    });
  }

  return {
    counts: {
      totalRegistrations: Number(userStats?.totalRegistrations || 0),
      officialStudents: Number(userStats?.officialStudents || 0),
      activeStudents: Number(userStats?.activeStudents || 0),
      totalContactEnquiries: Number(enqStats?.totalContactEnquiries || 0),
      pendingContactEnquiries: Number(enqStats?.pendingContactEnquiries || 0),
      inProgressContactEnquiries: Number(enqStats?.inProgressContactEnquiries || 0),
      resolvedContactEnquiries: Number(enqStats?.resolvedContactEnquiries || 0),
      totalJoinUs: Number(admStats?.totalJoinUs || 0),
      pendingJoinUs: Number(admStats?.pendingJoinUs || 0),
      approvedJoinUs: Number(admStats?.approvedJoinUs || 0),
      rejectedJoinUs: Number(admStats?.rejectedJoinUs || 0),
    },
    monthly,
    recentRegistrations: recentRegistrationsRows.map((u) => ({
      id: u.id,
      studentId: u.student_id,
      registrationId: u.registration_id || u.student_id,
      firstName: u.first_name || null,
      middleName: u.middle_name || null,
      lastName: u.last_name || null,
      name: u.name,
      email: u.email,
      status: u.status,
      createdAt: u.created_at,
    })),
    recentEnquiriesRaw: recentEnquiriesRows.map((e) => ({
      id: e.id,
      name: e.name,
      email: e.email,
      phone: e.phone || '',
      subject: e.subject || e.course || 'General Enquiry',
      course: e.course,
      status: e.status,
      createdAt: e.created_at,
    })),
    recentAdmissionsRaw: recentAdmissionsRows.map((a) => ({
      id: a.id,
      applicationId: a.application_id,
      fullName: a.full_name,
      email: a.email,
      mobile: a.mobile,
      course: a.course,
      batchTiming: a.batch_timing,
      status: a.status,
      submittedAt: a.submitted_at,
    })),
  };
}

module.exports = {
  listOfficialStudents,
  listAllUsers,
  listSelfRegisteredStudents,
  getAdminDashboardData,
};
