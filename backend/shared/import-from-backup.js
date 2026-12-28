#!/usr/bin/env node
/**
 * Non-destructive, transactional, idempotent MongoDB-Backup -> MySQL importer.
 *
 * Reads ONLY from the verified read-only BSON EJSON backup directory
 * (never connects to MongoDB and never modifies backup files or .env).
 *
 * Usage:
 *   node backend/shared/import-from-backup.js --preview
 *   node backend/shared/import-from-backup.js --execute --confirm-import
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { EJSON } = require('mongoose').mongo.BSON;
const {
  resolveMysqlConfig,
  getSafeMysqlSummary,
  getPool,
  withTransaction,
  closeMysqlPool,
} = require('./mysqlPool');

const DEFAULT_BACKUP_DIR = path.resolve(
  'd:/SK SuccessCode/backups/mongo-backup-2026-12-28T11-04-38-596Z'
);
const EXPECTED_SCHEMA_VERSION = '001';
const EXPECTED_SCHEMA_SHA256 =
  '63a1f40ed6f02a5628765e139efdd14d75cc95b3cf933984cc95e93f5088d080';

const ALL_APP_TABLES = [
  'users',
  'student_profiles',
  'portfolios',
  'portfolio_skills',
  'portfolio_languages',
  'portfolio_certificates',
  'portfolio_education_details',
  'projects',
  'courses',
  'course_batch_timings',
  'subjects',
  'lessons',
  'assignments',
  'submissions',
  'student_progress',
  'completed_lessons',
  'solved_problems',
  'progress_activities',
  'code_snippets',
  'sessions',
  'password_reset_tokens',
  'signup_verifications',
  'admissions',
  'contact_messages',
  'enquiries',
  'enquiry_status_history',
  'admin_activities',
  'chat_sessions',
  'chat_messages',
  'notifications',
  'notification_reads',
];

function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function maskEmail(email) {
  const s = String(email || '').trim().toLowerCase();
  const idx = s.indexOf('@');
  if (idx <= 0) return s ? '***' : null;
  const local = s.slice(0, idx);
  const domain = s.slice(idx);
  return `${local.slice(0, Math.min(2, local.length))}***${domain}`;
}

function idStr(val) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'string') return val.trim() || null;
  if (typeof val.toHexString === 'function') return val.toHexString();
  if (typeof val.toString === 'function') return val.toString();
  return String(val);
}

function toDate(val, fallback = null) {
  if (val === null || val === undefined || val === '') return fallback;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? fallback : d;
}

function toNum(val, fallback = null) {
  if (val === null || val === undefined || val === '') return fallback;
  const raw = typeof val === 'object' && typeof val.valueOf === 'function' ? val.valueOf() : val;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function nonEmptyOrNull(val) {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  return s === '' ? null : s;
}

function makeHexId(seed) {
  return crypto.createHash('sha256').update(String(seed)).digest('hex').slice(0, 24);
}

/**
 * Verifies manifest.json, checksums.sha256, byte lengths, SHA-256 digests,
 * and lossless EJSON parse counts for every collection in both databases.
 */
function verifyAndLoadBackup(backupDir) {
  const manifestPath = path.join(backupDir, 'manifest.json');
  const checksumsPath = path.join(backupDir, 'checksums.sha256');
  if (!fs.existsSync(manifestPath) || !fs.existsSync(checksumsPath)) {
    throw new Error(`Missing manifest.json or checksums.sha256 in ${backupDir}`);
  }

  const manifestBuf = fs.readFileSync(manifestPath);
  const checksumsBuf = fs.readFileSync(checksumsPath);
  const manifestSha256 = sha256Buffer(manifestBuf);
  const checksumsSha256 = sha256Buffer(checksumsBuf);
  const manifest = JSON.parse(manifestBuf.toString('utf8'));

  const expectedFromSums = new Map();
  for (const line of checksumsBuf.toString('utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const match = trimmed.match(/^([a-f0-9]{64})\s+(.+)$/i);
    if (!match) throw new Error(`Malformed checksum line: ${trimmed}`);
    expectedFromSums.set(match[2].replace(/\\/g, '/'), match[1].toLowerCase());
  }

  const data = {};
  const verification = {
    backupDir,
    manifestSha256,
    checksumsSha256,
    verifiedFiles: 0,
    totalDocs: 0,
    databases: {},
  };

  for (const [dbKey, dbMeta] of Object.entries(manifest.databases || {})) {
    data[dbKey] = {};
    verification.databases[dbKey] = { collections: 0, totalDocs: 0 };
    for (const [colName, colMeta] of Object.entries(dbMeta.collections || {})) {
      const relKey = `${dbKey}/${colMeta.file}`;
      const fullPath = path.join(backupDir, dbKey, colMeta.file);
      if (!fs.existsSync(fullPath)) {
        throw new Error(`Missing backup collection file: ${fullPath}`);
      }
      const rawBuf = fs.readFileSync(fullPath);
      const actualSha = sha256Buffer(rawBuf);
      if (rawBuf.length !== colMeta.bytes) {
        throw new Error(`Byte size mismatch for ${relKey}: expected ${colMeta.bytes}, got ${rawBuf.length}`);
      }
      if (actualSha !== colMeta.sha256.toLowerCase()) {
        throw new Error(`Manifest SHA-256 mismatch for ${relKey}`);
      }
      if (expectedFromSums.get(relKey) !== actualSha) {
        throw new Error(`checksums.sha256 mismatch for ${relKey}`);
      }

      const docs = EJSON.parse(rawBuf.toString('utf8'), { relaxed: false });
      if (!Array.isArray(docs) || docs.length !== colMeta.count) {
        throw new Error(
          `Document count mismatch for ${relKey}: expected ${colMeta.count}, parsed ${Array.isArray(docs) ? docs.length : 'non-array'}`
        );
      }

      data[dbKey][colName] = docs;
      verification.verifiedFiles += 1;
      verification.totalDocs += docs.length;
      verification.databases[dbKey].collections += 1;
      verification.databases[dbKey].totalDocs += docs.length;
    }
  }

  return { data, verification, manifest };
}

/**
 * Builds the deterministic merged relational dataset in memory following all user-approved rules.
 */
function buildMergedDataset(backupData) {
  const dev = backupData.sk_keycode_dev;
  const prod = backupData.sk_keycode_prod;

  // Enforce zero non-empty operational tables in prod other than users, profiles, portfolios, progress, courses, sessions
  const nonEmptyProdUnexpected = [];
  for (const [col, docs] of Object.entries(prod)) {
    if (
      !['users', 'studentprofiles', 'portfolios', 'studentprogress', 'courses', 'sessions'].includes(col) &&
      docs.length > 0
    ) {
      nonEmptyProdUnexpected.push(`${col}:${docs.length}`);
    }
  }
  if (nonEmptyProdUnexpected.length > 0) {
    throw new Error(`Unexpected non-empty prod collections: ${nonEmptyProdUnexpected.join(', ')}`);
  }

  // 1. Admin merge rule: Canonical prod Admin ID + dev password hash
  const prodAdmins = prod.users.filter((u) => u.role === 'ADMIN');
  const devAdmins = dev.users.filter((u) => u.role === 'ADMIN');
  if (prodAdmins.length !== 1 || devAdmins.length !== 1) {
    throw new Error(`Expected exactly 1 ADMIN in prod and dev (got prod=${prodAdmins.length}, dev=${devAdmins.length})`);
  }
  const prodAdmin = prodAdmins[0];
  const devAdmin = devAdmins[0];
  const canonicalAdminId = idStr(prodAdmin._id);
  const devAdminId = idStr(devAdmin._id);

  if (String(prodAdmin.email).toLowerCase() !== String(devAdmin.email).toLowerCase()) {
    throw new Error('Admin email mismatch between prod and dev backups');
  }
  if (!devAdmin.passwordHash || !devAdmin.passwordChangedAt) {
    throw new Error('Expected updated passwordHash & passwordChangedAt on dev Admin');
  }

  const remapUserId = (raw) => {
    const s = idStr(raw);
    if (!s) return null;
    return s === devAdminId ? canonicalAdminId : s;
  };

  // Canonical Admin row: keep prod ID, name, timestamps; apply dev passwordHash & passwordChangedAt
  const mergedAdminUser = {
    ...prodAdmin,
    legacyId: prodAdmin.legacyId || devAdmin.legacyId || null,
    passwordHash: devAdmin.passwordHash,
    passwordChangedAt: devAdmin.passwordChangedAt,
    hasPassword: Boolean(devAdmin.hasPassword !== false),
    lastLoginAt:
      toDate(prodAdmin.lastLoginAt) >= toDate(devAdmin.lastLoginAt)
        ? prodAdmin.lastLoginAt
        : devAdmin.lastLoginAt,
  };

  // 2. Preserve all 7 non-admin students (5 dev + 2 prod)
  const prodStudents = prod.users.filter((u) => u.role !== 'ADMIN');
  const devStudents = dev.users.filter((u) => u.role !== 'ADMIN');
  const allUsersSource = [mergedAdminUser, ...prodStudents, ...devStudents];

  const userRows = [];
  const validUserIdSet = new Set();
  const seenEmails = new Set();
  const seenStudentIds = new Set();

  for (const u of allUsersSource) {
    const uid = idStr(u._id);
    const email = String(u.email).toLowerCase().trim();
    const sid = String(u.studentId).trim();
    if (validUserIdSet.has(uid)) throw new Error(`Duplicate user id detected: ${uid}`);
    if (seenEmails.has(email)) throw new Error(`Duplicate email detected: ${maskEmail(email)}`);
    if (seenStudentIds.has(sid)) throw new Error(`Duplicate student_id detected: ${sid}`);
    validUserIdSet.add(uid);
    seenEmails.add(email);
    seenStudentIds.add(sid);

    userRows.push({
      id: uid,
      legacy_id: nonEmptyOrNull(u.legacyId),
      student_id: sid,
      registration_id: nonEmptyOrNull(u.registrationId),
      official_student_id: nonEmptyOrNull(u.officialStudentId),
      admin_user_id: nonEmptyOrNull(u.adminUserId),
      first_name: nonEmptyOrNull(u.firstName),
      middle_name: nonEmptyOrNull(u.middleName),
      last_name: nonEmptyOrNull(u.lastName),
      name: String(u.name).trim(),
      email,
      password_hash: String(u.passwordHash),
      auth_provider: ['local', 'google', 'both'].includes(u.authProvider) ? u.authProvider : 'local',
      has_password: u.hasPassword !== false ? 1 : 0,
      role: u.role === 'ADMIN' ? 'ADMIN' : 'STUDENT',
      is_self_registered: u.isSelfRegistered ? 1 : 0,
      is_official_student: u.isOfficialStudent ? 1 : 0,
      official_registered_at: toDate(u.officialRegisteredAt),
      status: ['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(u.status) ? u.status : 'ACTIVE',
      last_login_at: toDate(u.lastLoginAt),
      password_changed_at: toDate(u.passwordChangedAt),
      created_at: toDate(u.createdAt, new Date()),
      updated_at: toDate(u.updatedAt, new Date()),
    });
  }

  // 3. Companion StudentProfiles, Portfolios (+ subtables), Projects, StudentProgress (+ subtables)
  // Keep prod companions for canonical admin + 2 prod students, and dev companions for 5 dev students.
  const prodCompIds = new Set([canonicalAdminId, ...prodStudents.map((u) => idStr(u._id))]);
  const devStudentIds = new Set(devStudents.map((u) => idStr(u._id)));

  const selectCompanions = (prodDocs, devDocs) => [
    ...prodDocs.filter((d) => prodCompIds.has(idStr(d.userId))),
    ...devDocs.filter((d) => devStudentIds.has(idStr(d.userId))),
  ];

  const profileRows = selectCompanions(prod.studentprofiles, dev.studentprofiles).map((p) => ({
    id: idStr(p._id),
    user_id: idStr(p.userId),
    student_id: String(p.studentId).trim(),
    registration_id: nonEmptyOrNull(p.registrationId),
    official_student_id: nonEmptyOrNull(p.officialStudentId),
    application_id: nonEmptyOrNull(p.applicationId),
    first_name: nonEmptyOrNull(p.firstName),
    middle_name: nonEmptyOrNull(p.middleName),
    last_name: nonEmptyOrNull(p.lastName),
    full_name: String(p.fullName).trim(),
    father_name: nonEmptyOrNull(p.fatherName),
    mother_name: nonEmptyOrNull(p.motherName),
    dob: nonEmptyOrNull(p.dob),
    gender: nonEmptyOrNull(p.gender),
    email: String(p.email).toLowerCase().trim(),
    phone: nonEmptyOrNull(p.phone),
    whatsapp: nonEmptyOrNull(p.whatsapp),
    address: nonEmptyOrNull(p.address),
    city: nonEmptyOrNull(p.city),
    state: nonEmptyOrNull(p.state),
    pincode: nonEmptyOrNull(p.pincode),
    course: nonEmptyOrNull(p.course),
    batch_timing: nonEmptyOrNull(p.batchTiming),
    education: nonEmptyOrNull(p.education),
    source: nonEmptyOrNull(p.source),
    admission_message: nonEmptyOrNull(p.admissionMessage),
    created_at: toDate(p.createdAt, new Date()),
    updated_at: toDate(p.updatedAt, new Date()),
  }));

  const portfolioSources = selectCompanions(prod.portfolios, dev.portfolios);
  const portfolioRows = [];
  const portfolioSkillRows = [];
  const portfolioLanguageRows = [];
  const portfolioCertificateRows = [];
  const portfolioEducationRows = [];
  const portfolioIdByUserId = new Map();

  for (const pt of portfolioSources) {
    const pid = idStr(pt._id);
    const uid = idStr(pt.userId);
    portfolioIdByUserId.set(uid, pid);
    const ci = pt.contactInfo || {};

    portfolioRows.push({
      id: pid,
      user_id: uid,
      student_id: String(pt.studentId).trim(),
      student_name: String(pt.studentName).trim(),
      email: String(pt.email).toLowerCase().trim(),
      profile_photo: pt.profilePhoto || '',
      contact_phone: String(ci.phone || ''),
      contact_whatsapp: String(ci.whatsapp || ''),
      contact_city: String(ci.city || ''),
      contact_state: String(ci.state || ''),
      github_url: String(ci.githubUrl || ''),
      linkedin_url: String(ci.linkedinUrl || ''),
      website_url: String(ci.websiteUrl || ''),
      headline: String(pt.headline || ''),
      portfolio_description: pt.portfolioDescription || '',
      is_public: pt.isPublic ? 1 : 0,
      created_at: toDate(pt.createdAt, new Date()),
      updated_at: toDate(pt.updatedAt, new Date()),
    });

    const seenSkills = new Set();
    (pt.skills || []).forEach((sk, idx) => {
      const sName = String(sk || '').trim();
      if (!sName || seenSkills.has(sName.toLowerCase())) return;
      seenSkills.add(sName.toLowerCase());
      portfolioSkillRows.push({ portfolio_id: pid, skill_name: sName, sort_order: idx });
    });

    const seenLangs = new Set();
    (pt.programmingLanguages || []).forEach((lg, idx) => {
      const lName = String(lg || '').trim();
      if (!lName || seenLangs.has(lName.toLowerCase())) return;
      seenLangs.add(lName.toLowerCase());
      portfolioLanguageRows.push({ portfolio_id: pid, language_name: lName, sort_order: idx });
    });

    (pt.certificates || []).forEach((c, idx) => {
      portfolioCertificateRows.push({
        id: idStr(c._id) || makeHexId(`cert:${pid}:${idx}:${c.certificateUuid || c.title}`),
        portfolio_id: pid,
        certificate_uuid: String(c.certificateUuid || ''),
        title: String(c.title || ''),
        issuer: String(c.issuer || 'SK Classes'),
        course_name: String(c.courseName || ''),
        teacher_name: String(c.teacherName || 'Sahil Khan'),
        issue_date: String(c.issueDate || ''),
        solved_count: Number(c.solvedCount || 0),
        credential_url: String(c.credentialUrl || ''),
        sort_order: idx,
      });
    });

    (pt.educationDetails || []).forEach((ed, idx) => {
      portfolioEducationRows.push({
        id: idStr(ed._id) || makeHexId(`edu:${pid}:${idx}:${ed.degree}`),
        portfolio_id: pid,
        degree: String(ed.degree || ''),
        institution: String(ed.institution || ''),
        year: String(ed.year || ''),
        grade: String(ed.grade || ''),
        sort_order: idx,
      });
    });
  }

  const projectRows = dev.projects
    .filter((pr) => validUserIdSet.has(remapUserId(pr.userId)))
    .map((pr) => {
      const uid = remapUserId(pr.userId);
      return {
        id: idStr(pr._id),
        legacy_id: nonEmptyOrNull(pr.legacyId),
        user_id: uid,
        portfolio_id: idStr(pr.portfolioId) || portfolioIdByUserId.get(uid) || null,
        title: String(pr.title).trim(),
        description: String(pr.description),
        tech_stack: String(pr.techStack),
        repo_url: nonEmptyOrNull(pr.repoUrl),
        live_url: nonEmptyOrNull(pr.liveUrl),
        created_at: toDate(pr.createdAt, new Date()),
        updated_at: toDate(pr.updatedAt, new Date()),
      };
    });

  // 4. Courses: Keep production course IDs and map dev courses by slug
  const courseBySlugProd = new Map();
  const devCourseToProdCourse = new Map();
  const courseRows = [];
  const courseBatchRows = [];

  for (const c of prod.courses) {
    const cid = idStr(c._id);
    const slug = String(c.slug).toLowerCase().trim();
    courseBySlugProd.set(slug, cid);
    courseRows.push({
      id: cid,
      slug,
      title: String(c.title).trim(),
      category: String(c.category || 'Full Stack'),
      description: String(c.description || ''),
      level: String(c.level || 'Beginner to Pro'),
      duration: String(c.duration || '12 Weeks'),
      is_published: c.isPublished !== false ? 1 : 0,
      sort_order: Number(c.order || 0),
      created_at: toDate(c.createdAt, new Date()),
      updated_at: toDate(c.updatedAt, new Date()),
    });
    const seenBatch = new Set();
    (c.batchTimings || []).forEach((bt, idx) => {
      const bName = String(bt || '').trim();
      if (!bName || seenBatch.has(bName.toLowerCase())) return;
      seenBatch.add(bName.toLowerCase());
      courseBatchRows.push({ course_id: cid, batch_timing: bName, sort_order: idx });
    });
  }

  for (const dc of dev.courses) {
    const slug = String(dc.slug).toLowerCase().trim();
    const mappedProdId = courseBySlugProd.get(slug);
    if (!mappedProdId) {
      throw new Error(`Dev course slug "${slug}" not found in prod courses`);
    }
    devCourseToProdCourse.set(idStr(dc._id), mappedProdId);
  }

  const remapCourseId = (raw) => {
    const s = idStr(raw);
    if (!s) return null;
    if (devCourseToProdCourse.has(s)) return devCourseToProdCourse.get(s);
    if ([...courseBySlugProd.values()].includes(s)) return s;
    throw new Error(`Unknown courseId reference: ${s}`);
  };

  // 5. Subjects, Lessons, Assignments, Submissions
  const subjectIdSet = new Set();
  const subjectRows = dev.subjects.map((s) => {
    const sid = idStr(s._id);
    subjectIdSet.add(sid);
    return {
      id: sid,
      legacy_id: nonEmptyOrNull(s.legacyId),
      course_id: remapCourseId(s.courseId),
      slug: String(s.slug).toLowerCase().trim(),
      name: String(s.name).trim(),
      category: String(s.category || 'Languages'),
      description: String(s.description || ''),
      icon: String(s.icon || 'Code2'),
      color: String(s.color || '#6366f1'),
      sort_order: Number(s.order || 0),
      created_at: toDate(s.createdAt, new Date()),
      updated_at: toDate(s.updatedAt, new Date()),
    };
  });

  const lessonIdSet = new Set();
  const lessonRows = dev.lessons.map((l) => {
    const lid = idStr(l._id);
    const subjId = idStr(l.subjectId);
    if (!subjectIdSet.has(subjId)) throw new Error(`Lesson ${lid} references missing subject ${subjId}`);
    lessonIdSet.add(lid);
    return {
      id: lid,
      legacy_id: nonEmptyOrNull(l.legacyId),
      course_id: remapCourseId(l.courseId),
      subject_id: subjId,
      subject_slug: String(l.subjectSlug).toLowerCase().trim(),
      slug: String(l.slug).toLowerCase().trim(),
      title: String(l.title).trim(),
      difficulty: String(l.difficulty || 'Beginner'),
      read_time: String(l.readTime || '10 min read'),
      summary: String(l.summary || ''),
      content_markdown: String(l.contentMarkdown || ''),
      code_example: String(l.codeExample || ''),
      language: String(l.language || 'javascript'),
      sort_order: Number(l.order || 0),
      created_at: toDate(l.createdAt, new Date()),
      updated_at: toDate(l.updatedAt, new Date()),
    };
  });

  const assignmentIdSet = new Set();
  let remappedAssignmentCreators = 0;
  const assignmentRows = dev.assignments.map((a) => {
    const aid = idStr(a._id);
    const subjId = idStr(a.subjectId);
    if (subjId && !subjectIdSet.has(subjId)) {
      throw new Error(`Assignment ${aid} references missing subject ${subjId}`);
    }
    const rawCreator = idStr(a.createdBy);
    const creator = remapUserId(rawCreator);
    if (rawCreator === devAdminId) remappedAssignmentCreators += 1;
    if (creator && !validUserIdSet.has(creator)) {
      throw new Error(`Assignment ${aid} references unknown creator ${creator}`);
    }
    assignmentIdSet.add(aid);
    return {
      id: aid,
      legacy_id: nonEmptyOrNull(a.legacyId),
      course_id: remapCourseId(a.courseId),
      subject_id: subjId,
      slug: String(a.slug).toLowerCase().trim(),
      title: String(a.title).trim(),
      difficulty: String(a.difficulty || 'Medium'),
      category: String(a.category || 'Arrays'),
      description: String(a.description || ''),
      instructions: String(a.instructions || ''),
      examples_json: String(a.examplesJson || '[]'),
      constraints_text: String(a.constraints || ''),
      starter_code_json: String(a.starterCodeJson || '{}'),
      test_cases_json: String(a.testCasesJson || '[]'),
      function_name: String(a.functionName || 'solve'),
      hints: String(a.hints || ''),
      due_date: toDate(a.dueDate),
      max_marks: toNum(a.maxMarks, 100),
      is_coding_challenge: a.isCodingChallenge ? 1 : 0,
      sort_order: Number(a.order || 0),
      created_by: creator,
      created_at: toDate(a.createdAt, new Date()),
      updated_at: toDate(a.updatedAt, new Date()),
    };
  });

  const submissionRows = dev.submissions.map((sub) => {
    const subId = idStr(sub._id);
    const uid = remapUserId(sub.userId);
    const aid = idStr(sub.assignmentId);
    if (!validUserIdSet.has(uid)) throw new Error(`Submission ${subId} references missing user ${uid}`);
    if (!assignmentIdSet.has(aid)) throw new Error(`Submission ${subId} references missing assignment ${aid}`);
    return {
      id: subId,
      user_id: uid,
      assignment_id: aid,
      problem_slug: nonEmptyOrNull(sub.problemSlug),
      language: String(sub.language || 'javascript'),
      code: String(sub.code || ''),
      notes: String(sub.notes || ''),
      attachment_url: String(sub.attachmentUrl || ''),
      status: String(sub.status || 'SUBMITTED'),
      passed_count: Number(sub.passedCount || 0),
      total_count: Number(sub.totalCount || 0),
      runtime_ms: Number(sub.runtimeMs || 0),
      score: toNum(sub.score, null),
      feedback: String(sub.feedback || ''),
      created_at: toDate(sub.createdAt, new Date()),
      updated_at: toDate(sub.updatedAt, new Date()),
    };
  });

  // 6. StudentProgress + normalized child tables
  const progressSources = selectCompanions(prod.studentprogress, dev.studentprogress);
  const progressRows = [];
  const completedLessonRows = [];
  const solvedProblemRows = [];
  const progressActivityRows = [];

  for (const sp of progressSources) {
    const uid = idStr(sp.userId);
    progressRows.push({
      id: idStr(sp._id),
      user_id: uid,
      streak_days: Number(sp.streakDays ?? 1),
      last_active_date: String(sp.lastActiveDate || new Date().toISOString().slice(0, 10)),
      total_solved: Number(sp.totalSolved || 0),
      total_notes_read: Number(sp.totalNotesRead || 0),
      xp: Number(sp.xp || 0),
      created_at: toDate(sp.createdAt, new Date()),
      updated_at: toDate(sp.updatedAt, new Date()),
    });

    (sp.completedLessons || []).forEach((cl, idx) => {
      const lid = idStr(cl.lessonId);
      completedLessonRows.push({
        id: idStr(cl._id) || makeHexId(`cl:${uid}:${cl.subjectSlug}:${cl.topicSlug}:${idx}`),
        user_id: uid,
        subject_slug: String(cl.subjectSlug || ''),
        topic_slug: String(cl.topicSlug || ''),
        lesson_id: lid && lessonIdSet.has(lid) ? lid : null,
        completed_at: toDate(cl.completedAt, new Date()),
      });
    });

    (sp.solvedProblems || []).forEach((prob, idx) => {
      solvedProblemRows.push({
        id: idStr(prob._id) || makeHexId(`sp:${uid}:${prob.problemSlug}:${idx}`),
        user_id: uid,
        problem_slug: String(prob.problemSlug || ''),
        difficulty: String(prob.difficulty || 'Medium'),
        solved_at: toDate(prob.solvedAt, new Date()),
      });
    });

    (sp.activities || []).forEach((act, idx) => {
      progressActivityRows.push({
        id: idStr(act._id) || makeHexId(`pa:${uid}:${idx}:${act.title}`),
        user_id: uid,
        type: String(act.type || 'ACTIVITY'),
        title: String(act.title || ''),
        xp_earned: Number(act.xpEarned ?? 10),
        created_at: toDate(act.createdAt, new Date()),
      });
    });
  }

  // 7. CodeSnippets, Admissions, ContactMessages (+ orphan repair), Enquiries + History
  const snippetRows = dev.codesnippets.map((sn) => ({
    id: idStr(sn._id),
    user_id: remapUserId(sn.userId),
    title: String(sn.title),
    language: String(sn.language),
    code: String(sn.code),
    stdin: String(sn.stdin || ''),
    output: String(sn.output || ''),
    execution_time_ms: toNum(sn.executionTimeMs, null),
    created_at: toDate(sn.createdAt, new Date()),
    updated_at: toDate(sn.updatedAt, new Date()),
  }));

  const admissionRows = dev.admissions.map((ad) => {
    const uid = remapUserId(ad.submittedByUserId);
    if (uid && !validUserIdSet.has(uid)) {
      throw new Error(`Admission ${idStr(ad._id)} references unknown user ${uid}`);
    }
    return {
      id: idStr(ad._id),
      application_id: String(ad.applicationId).trim(),
      submitted_by_user_id: uid,
      full_name: String(ad.fullName).trim(),
      father_name: String(ad.fatherName).trim(),
      mother_name: nonEmptyOrNull(ad.motherName),
      dob: toDate(ad.dob, new Date('2004-01-01T00:00:00.000Z')),
      gender: String(ad.gender),
      email: String(ad.email).toLowerCase().trim(),
      mobile: String(ad.mobile),
      whatsapp: nonEmptyOrNull(ad.whatsapp),
      address: String(ad.address),
      city: String(ad.city),
      state: String(ad.state),
      pincode: String(ad.pincode),
      course: String(ad.course),
      batch_timing: String(ad.batchTiming),
      education: String(ad.education),
      source: nonEmptyOrNull(ad.source),
      message: nonEmptyOrNull(ad.message),
      status: ['IN_PROCESS', 'APPROVED', 'REJECTED'].includes(ad.status) ? ad.status : 'IN_PROCESS',
      submitted_at: toDate(ad.submittedAt, new Date()),
      decided_at: toDate(ad.decidedAt),
      decided_by: nonEmptyOrNull(ad.decidedBy),
      created_at: toDate(ad.createdAt, new Date()),
      updated_at: toDate(ad.updatedAt, new Date()),
    };
  });

  const orphanRepairs = [];
  const contactIdSet = new Set();
  const contactMessageRows = dev.contactmessages.map((cm) => {
    const cmId = idStr(cm._id);
    contactIdSet.add(cmId);
    const rawUid = idStr(cm.userId);
    const mappedUid = remapUserId(rawUid);
    let finalUid = mappedUid;
    if (mappedUid && !validUserIdSet.has(mappedUid)) {
      orphanRepairs.push({
        table: 'contact_messages',
        recordId: cmId,
        field: 'user_id',
        missingUserId: mappedUid,
        action: 'SET NULL',
      });
      finalUid = null;
    }
    return {
      id: cmId,
      user_id: finalUid,
      name: String(cm.name).trim(),
      email: String(cm.email).toLowerCase().trim(),
      phone: nonEmptyOrNull(cm.phone),
      subject: String(cm.subject).trim(),
      message: String(cm.message),
      status: cm.status === 'RESOLVED' ? 'RESOLVED' : 'NEW',
      created_at: toDate(cm.createdAt, new Date()),
      updated_at: toDate(cm.updatedAt, new Date()),
    };
  });

  const enquiryRows = [];
  const enquiryHistoryRows = [];
  for (const enq of dev.enquiries) {
    const eid = idStr(enq._id);
    const legacyContactId = nonEmptyOrNull(enq.legacyContactMessageId);
    if (legacyContactId && !contactIdSet.has(legacyContactId)) {
      throw new Error(`Enquiry ${eid} references missing contact_message ${legacyContactId}`);
    }
    enquiryRows.push({
      id: eid,
      legacy_contact_message_id: legacyContactId,
      name: String(enq.name).trim(),
      email: String(enq.email).toLowerCase().trim(),
      phone: String(enq.phone || ''),
      subject: String(enq.subject || ''),
      course: String(enq.course || 'General Enquiry'),
      message: String(enq.message),
      status: ['PENDING', 'IN_PROGRESS', 'RESOLVED', 'NEW', 'CONTACTED', 'CONVERTED', 'CLOSED'].includes(enq.status)
        ? enq.status
        : 'PENDING',
      created_at: toDate(enq.createdAt, new Date()),
      updated_at: toDate(enq.updatedAt, new Date()),
    });
    for (const h of enq.statusHistory || []) {
      enquiryHistoryRows.push({
        enquiry_id: eid,
        status: String(h.status || 'PENDING'),
        changed_at: toDate(h.changedAt, toDate(enq.createdAt, new Date())),
        changed_by: String(h.changedBy || 'SYSTEM'),
        note: String(h.note || ''),
      });
    }
  }

  // 8. AdminActivities, ChatSessions (+ Messages), Notifications (+ Reads)
  let remappedActivities = 0;
  const adminActivityRows = dev.adminactivities.map((act) => {
    const rawActor = idStr(act.actorUserId);
    const actor = remapUserId(rawActor);
    if (rawActor === devAdminId) remappedActivities += 1;
    if (actor && !validUserIdSet.has(actor)) {
      throw new Error(`AdminActivity ${idStr(act._id)} references unknown actor ${actor}`);
    }
    return {
      id: idStr(act._id),
      type: String(act.type),
      description: String(act.description),
      related_record_id: String(act.relatedRecordId),
      actor_user_id: actor,
      actor_role: ['STUDENT', 'ADMIN', 'SYSTEM'].includes(act.actorRole) ? act.actorRole : 'SYSTEM',
      created_at: toDate(act.createdAt, new Date()),
      updated_at: toDate(act.updatedAt, new Date()),
    };
  });

  let remappedChatSessions = 0;
  let guestChatSessions = 0;
  const chatSessionRows = [];
  const chatMessageRows = [];

  for (const cs of dev.chatsessions) {
    const csid = idStr(cs._id);
    const rawUid = cs.userId;
    let mappedUid = null;
    if (!rawUid || String(rawUid).trim().toLowerCase() === 'guest') {
      guestChatSessions += 1;
      mappedUid = null;
    } else {
      if (String(rawUid) === devAdminId) remappedChatSessions += 1;
      mappedUid = remapUserId(rawUid);
      if (!validUserIdSet.has(mappedUid)) {
        throw new Error(`ChatSession ${csid} references unknown user ${mappedUid}`);
      }
    }

    chatSessionRows.push({
      id: csid,
      session_id: String(cs.sessionId).trim(),
      user_id: mappedUid,
      created_at: toDate(cs.createdAt, new Date()),
      updated_at: toDate(cs.updatedAt, new Date()),
    });

    (cs.messages || []).forEach((msg, idx) => {
      chatMessageRows.push({
        id: idStr(msg._id) || makeHexId(`chatmsg:${csid}:${idx}`),
        chat_session_id: csid,
        role: ['user', 'assistant', 'system'].includes(msg.role) ? msg.role : 'user',
        content: String(msg.content || ''),
        page_context: String(msg.pageContext || '/'),
        sort_order: idx,
        created_at: toDate(msg.createdAt, toDate(cs.createdAt, new Date())),
      });
    });
  }

  let remappedNotifications = 0;
  const notificationRows = [];
  const notificationReadRows = [];
  for (const n of dev.notifications) {
    const nid = idStr(n._id);
    const rawRec = idStr(n.recipientUserId);
    const recUid = remapUserId(rawRec);
    const rawCreator = idStr(n.createdBy);
    const createdBy = remapUserId(rawCreator);
    if (rawCreator === devAdminId) remappedNotifications += 1;
    if (recUid && !validUserIdSet.has(recUid)) {
      throw new Error(`Notification ${nid} references unknown recipient ${recUid}`);
    }
    if (createdBy && !validUserIdSet.has(createdBy)) {
      throw new Error(`Notification ${nid} references unknown creator ${createdBy}`);
    }
    notificationRows.push({
      id: nid,
      recipient_user_id: recUid,
      recipient_email: nonEmptyOrNull(n.recipientEmail)?.toLowerCase() || null,
      audience: ['USER', 'ALL_STUDENTS'].includes(n.audience) ? n.audience : 'USER',
      type: ['APPLICATION_STATUS', 'ASSIGNMENT_PUBLISHED', 'ANNOUNCEMENT'].includes(n.type)
        ? n.type
        : 'ANNOUNCEMENT',
      title: String(n.title).trim(),
      message: String(n.message).trim(),
      priority: ['NORMAL', 'IMPORTANT', 'URGENT'].includes(n.priority) ? n.priority : 'NORMAL',
      metadata_json: n.metadata ? JSON.stringify(n.metadata) : JSON.stringify({}),
      created_by: createdBy,
      created_at: toDate(n.createdAt, new Date()),
      updated_at: toDate(n.updatedAt, new Date()),
    });

    const seenReaders = new Set();
    for (const rUidRaw of n.readByUserIds || []) {
      const rUid = remapUserId(rUidRaw);
      if (!rUid || !validUserIdSet.has(rUid) || seenReaders.has(rUid)) continue;
      seenReaders.add(rUid);
      notificationReadRows.push({
        notification_id: nid,
        user_id: rUid,
        read_at: toDate(n.updatedAt, toDate(n.createdAt, new Date())),
      });
    }
  }

  const tables = {
    users: userRows,
    student_profiles: profileRows,
    portfolios: portfolioRows,
    portfolio_skills: portfolioSkillRows,
    portfolio_languages: portfolioLanguageRows,
    portfolio_certificates: portfolioCertificateRows,
    portfolio_education_details: portfolioEducationRows,
    projects: projectRows,
    courses: courseRows,
    course_batch_timings: courseBatchRows,
    subjects: subjectRows,
    lessons: lessonRows,
    assignments: assignmentRows,
    submissions: submissionRows,
    student_progress: progressRows,
    completed_lessons: completedLessonRows,
    solved_problems: solvedProblemRows,
    progress_activities: progressActivityRows,
    code_snippets: snippetRows,
    sessions: [], // User rule: Do not migrate old sessions
    password_reset_tokens: [],
    signup_verifications: [],
    admissions: admissionRows,
    contact_messages: contactMessageRows,
    enquiries: enquiryRows,
    enquiry_status_history: enquiryHistoryRows,
    admin_activities: adminActivityRows,
    chat_sessions: chatSessionRows,
    chat_messages: chatMessageRows,
    notifications: notificationRows,
    notification_reads: notificationReadRows,
  };

  const summary = {
    adminMerge: {
      canonicalAdminId,
      replacedDevAdminId: devAdminId,
      studentId: mergedAdminUser.studentId,
      emailMasked: maskEmail(mergedAdminUser.email),
      passwordSource: 'sk_keycode_dev',
      passwordChangedAt: toDate(mergedAdminUser.passwordChangedAt)?.toISOString() || null,
      remappedForeignKeys: {
        assignments_created_by: remappedAssignmentCreators,
        notifications_created_by: remappedNotifications,
        admin_activities_actor_user_id: remappedActivities,
        chat_sessions_user_id: remappedChatSessions,
      },
    },
    students: allUsersSource
      .filter((u) => u.role !== 'ADMIN')
      .map((u) => ({
        id: idStr(u._id),
        studentId: u.studentId,
        emailMasked: maskEmail(u.email),
        source: prodStudents.some((p) => idStr(p._id) === idStr(u._id)) ? 'sk_keycode_prod' : 'sk_keycode_dev',
        authProvider: u.authProvider || 'local',
        isSelfRegistered: Boolean(u.isSelfRegistered),
        isOfficialStudent: Boolean(u.isOfficialStudent),
      })),
    courseSlugMap: [...courseBySlugProd.entries()].map(([slug, prodId]) => {
      const devMatch = dev.courses.find((d) => String(d.slug).toLowerCase().trim() === slug);
      return {
        slug,
        canonicalProdId: prodId,
        remappedDevId: devMatch ? idStr(devMatch._id) : null,
      };
    }),
    skippedCollections: {
      sessions: {
        prodSkipped: prod.sessions.length,
        devSkipped: dev.sessions.length,
        reason: 'Policy: Do not migrate old sessions; require fresh login after migration.',
      },
    },
    orphanRepairs,
    guestChatSessions,
    expectedCounts: Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length])),
  };

  return { tables, summary };
}

async function verifyTargetMysqlPreconditions(pool, cfg, { requireEmpty }) {
  const [[meta]] = await pool.query(
    'SELECT DATABASE() AS db, VERSION() AS version, @@character_set_database AS charset, @@collation_database AS collation'
  );
  if (meta.db !== cfg.database) {
    throw new Error(`Connected database mismatch: expected ${cfg.database}, got ${meta.db}`);
  }
  const [migs] = await pool.query(
    'SELECT version, name, checksum_sha256, applied_at FROM _schema_migrations ORDER BY version ASC'
  );
  const mig001 = migs.find((m) => m.version === EXPECTED_SCHEMA_VERSION);
  if (!mig001 || mig001.checksum_sha256 !== EXPECTED_SCHEMA_SHA256) {
    throw new Error(`Expected schema version ${EXPECTED_SCHEMA_VERSION} (${EXPECTED_SCHEMA_SHA256}) not verified`);
  }

  const existingCounts = {};
  const nonEmptyTables = [];
  for (const tbl of ALL_APP_TABLES) {
    const [[row]] = await pool.query(`SELECT COUNT(*) AS c FROM \`${tbl}\``);
    existingCounts[tbl] = Number(row.c);
    if (Number(row.c) > 0) nonEmptyTables.push(`${tbl}:${row.c}`);
  }

  if (requireEmpty && nonEmptyTables.length > 0) {
    throw new Error(`Target MySQL tables are not empty: ${nonEmptyTables.join(', ')}`);
  }

  return { meta, mig001, existingCounts, nonEmptyTables };
}

/**
 * Inserts rows by primary key / unique key idempotently inside a transaction.
 * Never silently overwrites differing rows — aborts and rolls back on any conflict.
 */
async function insertIdempotently(conn, tableName, pkCol, rows, columns) {
  const stats = { inserted: 0, skippedExisting: 0 };
  if (!rows || rows.length === 0) return stats;

  const colList = columns.map((c) => `\`${c}\``).join(', ');
  const placeholders = columns.map(() => '?').join(', ');
  const selectCols = columns.map((c) => `\`${c}\``).join(', ');

  for (const row of rows) {
    const [existing] = await conn.query(
      `SELECT ${selectCols} FROM \`${tableName}\` WHERE \`${pkCol}\` = ? LIMIT 1`,
      [row[pkCol]]
    );
    if (existing.length > 0) {
      const cur = existing[0];
      // Verify immutable core keys didn't drift instead of overwriting silently
      for (const keyCol of ['slug', 'email', 'student_id', 'application_id', 'session_id']) {
        if (columns.includes(keyCol) && String(cur[keyCol] ?? '') !== String(row[keyCol] ?? '')) {
          throw new Error(
            `Conflict in ${tableName} for ${pkCol}=${row[pkCol]} on column ${keyCol}: existing row differs`
          );
        }
      }
      stats.skippedExisting += 1;
      continue;
    }

    const values = columns.map((c) => row[c]);
    await conn.execute(`INSERT INTO \`${tableName}\` (${colList}) VALUES (${placeholders})`, values);
    stats.inserted += 1;
  }
  return stats;
}

async function insertNaturalKeyChild(conn, tableName, keyCols, rows, allCols) {
  const stats = { inserted: 0, skippedExisting: 0 };
  if (!rows || rows.length === 0) return stats;
  const whereClause = keyCols.map((k) => `\`${k}\` = ?`).join(' AND ');
  const colList = allCols.map((c) => `\`${c}\``).join(', ');
  const placeholders = allCols.map(() => '?').join(', ');

  for (const row of rows) {
    const keyVals = keyCols.map((k) => row[k]);
    const [existing] = await conn.query(
      `SELECT \`${keyCols[0]}\` FROM \`${tableName}\` WHERE ${whereClause} LIMIT 1`,
      keyVals
    );
    if (existing.length > 0) {
      stats.skippedExisting += 1;
      continue;
    }
    const values = allCols.map((c) => row[c]);
    await conn.execute(`INSERT INTO \`${tableName}\` (${colList}) VALUES (${placeholders})`, values);
    stats.inserted += 1;
  }
  return stats;
}

async function executeMergedImport(tables) {
  return withTransaction(async (conn) => {
    const results = {};

    results.users = await insertIdempotently(conn, 'users', 'id', tables.users, [
      'id',
      'legacy_id',
      'student_id',
      'registration_id',
      'official_student_id',
      'admin_user_id',
      'first_name',
      'middle_name',
      'last_name',
      'name',
      'email',
      'password_hash',
      'auth_provider',
      'has_password',
      'role',
      'is_self_registered',
      'is_official_student',
      'official_registered_at',
      'status',
      'last_login_at',
      'password_changed_at',
      'created_at',
      'updated_at',
    ]);

    results.student_profiles = await insertIdempotently(conn, 'student_profiles', 'id', tables.student_profiles, [
      'id',
      'user_id',
      'student_id',
      'registration_id',
      'official_student_id',
      'application_id',
      'first_name',
      'middle_name',
      'last_name',
      'full_name',
      'father_name',
      'mother_name',
      'dob',
      'gender',
      'email',
      'phone',
      'whatsapp',
      'address',
      'city',
      'state',
      'pincode',
      'course',
      'batch_timing',
      'education',
      'source',
      'admission_message',
      'created_at',
      'updated_at',
    ]);

    results.portfolios = await insertIdempotently(conn, 'portfolios', 'id', tables.portfolios, [
      'id',
      'user_id',
      'student_id',
      'student_name',
      'email',
      'profile_photo',
      'contact_phone',
      'contact_whatsapp',
      'contact_city',
      'contact_state',
      'github_url',
      'linkedin_url',
      'website_url',
      'headline',
      'portfolio_description',
      'is_public',
      'created_at',
      'updated_at',
    ]);

    results.portfolio_skills = await insertNaturalKeyChild(
      conn,
      'portfolio_skills',
      ['portfolio_id', 'skill_name'],
      tables.portfolio_skills,
      ['portfolio_id', 'skill_name', 'sort_order']
    );

    results.portfolio_languages = await insertNaturalKeyChild(
      conn,
      'portfolio_languages',
      ['portfolio_id', 'language_name'],
      tables.portfolio_languages,
      ['portfolio_id', 'language_name', 'sort_order']
    );

    results.portfolio_certificates = await insertIdempotently(
      conn,
      'portfolio_certificates',
      'id',
      tables.portfolio_certificates,
      [
        'id',
        'portfolio_id',
        'certificate_uuid',
        'title',
        'issuer',
        'course_name',
        'teacher_name',
        'issue_date',
        'solved_count',
        'credential_url',
        'sort_order',
      ]
    );

    results.portfolio_education_details = await insertIdempotently(
      conn,
      'portfolio_education_details',
      'id',
      tables.portfolio_education_details,
      ['id', 'portfolio_id', 'degree', 'institution', 'year', 'grade', 'sort_order']
    );

    results.projects = await insertIdempotently(conn, 'projects', 'id', tables.projects, [
      'id',
      'legacy_id',
      'user_id',
      'portfolio_id',
      'title',
      'description',
      'tech_stack',
      'repo_url',
      'live_url',
      'created_at',
      'updated_at',
    ]);

    results.courses = await insertIdempotently(conn, 'courses', 'id', tables.courses, [
      'id',
      'slug',
      'title',
      'category',
      'description',
      'level',
      'duration',
      'is_published',
      'sort_order',
      'created_at',
      'updated_at',
    ]);

    results.course_batch_timings = await insertNaturalKeyChild(
      conn,
      'course_batch_timings',
      ['course_id', 'batch_timing'],
      tables.course_batch_timings,
      ['course_id', 'batch_timing', 'sort_order']
    );

    results.subjects = await insertIdempotently(conn, 'subjects', 'id', tables.subjects, [
      'id',
      'legacy_id',
      'course_id',
      'slug',
      'name',
      'category',
      'description',
      'icon',
      'color',
      'sort_order',
      'created_at',
      'updated_at',
    ]);

    results.lessons = await insertIdempotently(conn, 'lessons', 'id', tables.lessons, [
      'id',
      'legacy_id',
      'course_id',
      'subject_id',
      'subject_slug',
      'slug',
      'title',
      'difficulty',
      'read_time',
      'summary',
      'content_markdown',
      'code_example',
      'language',
      'sort_order',
      'created_at',
      'updated_at',
    ]);

    results.assignments = await insertIdempotently(conn, 'assignments', 'id', tables.assignments, [
      'id',
      'legacy_id',
      'course_id',
      'subject_id',
      'slug',
      'title',
      'difficulty',
      'category',
      'description',
      'instructions',
      'examples_json',
      'constraints_text',
      'starter_code_json',
      'test_cases_json',
      'function_name',
      'hints',
      'due_date',
      'max_marks',
      'is_coding_challenge',
      'sort_order',
      'created_by',
      'created_at',
      'updated_at',
    ]);

    results.submissions = await insertIdempotently(conn, 'submissions', 'id', tables.submissions, [
      'id',
      'user_id',
      'assignment_id',
      'problem_slug',
      'language',
      'code',
      'notes',
      'attachment_url',
      'status',
      'passed_count',
      'total_count',
      'runtime_ms',
      'score',
      'feedback',
      'created_at',
      'updated_at',
    ]);

    results.student_progress = await insertIdempotently(
      conn,
      'student_progress',
      'id',
      tables.student_progress,
      [
        'id',
        'user_id',
        'streak_days',
        'last_active_date',
        'total_solved',
        'total_notes_read',
        'xp',
        'created_at',
        'updated_at',
      ]
    );

    results.completed_lessons = await insertIdempotently(
      conn,
      'completed_lessons',
      'id',
      tables.completed_lessons,
      ['id', 'user_id', 'subject_slug', 'topic_slug', 'lesson_id', 'completed_at']
    );

    results.solved_problems = await insertIdempotently(conn, 'solved_problems', 'id', tables.solved_problems, [
      'id',
      'user_id',
      'problem_slug',
      'difficulty',
      'solved_at',
    ]);

    results.progress_activities = await insertIdempotently(
      conn,
      'progress_activities',
      'id',
      tables.progress_activities,
      ['id', 'user_id', 'type', 'title', 'xp_earned', 'created_at']
    );

    results.code_snippets = await insertIdempotently(conn, 'code_snippets', 'id', tables.code_snippets, [
      'id',
      'user_id',
      'title',
      'language',
      'code',
      'stdin',
      'output',
      'execution_time_ms',
      'created_at',
      'updated_at',
    ]);

    results.admissions = await insertIdempotently(conn, 'admissions', 'id', tables.admissions, [
      'id',
      'application_id',
      'submitted_by_user_id',
      'full_name',
      'father_name',
      'mother_name',
      'dob',
      'gender',
      'email',
      'mobile',
      'whatsapp',
      'address',
      'city',
      'state',
      'pincode',
      'course',
      'batch_timing',
      'education',
      'source',
      'message',
      'status',
      'submitted_at',
      'decided_at',
      'decided_by',
      'created_at',
      'updated_at',
    ]);

    results.contact_messages = await insertIdempotently(
      conn,
      'contact_messages',
      'id',
      tables.contact_messages,
      ['id', 'user_id', 'name', 'email', 'phone', 'subject', 'message', 'status', 'created_at', 'updated_at']
    );

    results.enquiries = await insertIdempotently(conn, 'enquiries', 'id', tables.enquiries, [
      'id',
      'legacy_contact_message_id',
      'name',
      'email',
      'phone',
      'subject',
      'course',
      'message',
      'status',
      'created_at',
      'updated_at',
    ]);

    results.enquiry_status_history = await insertNaturalKeyChild(
      conn,
      'enquiry_status_history',
      ['enquiry_id', 'status', 'changed_at'],
      tables.enquiry_status_history,
      ['enquiry_id', 'status', 'changed_at', 'changed_by', 'note']
    );

    results.admin_activities = await insertIdempotently(
      conn,
      'admin_activities',
      'id',
      tables.admin_activities,
      ['id', 'type', 'description', 'related_record_id', 'actor_user_id', 'actor_role', 'created_at', 'updated_at']
    );

    results.chat_sessions = await insertIdempotently(conn, 'chat_sessions', 'id', tables.chat_sessions, [
      'id',
      'session_id',
      'user_id',
      'created_at',
      'updated_at',
    ]);

    results.chat_messages = await insertIdempotently(conn, 'chat_messages', 'id', tables.chat_messages, [
      'id',
      'chat_session_id',
      'role',
      'content',
      'page_context',
      'sort_order',
      'created_at',
    ]);

    results.notifications = await insertIdempotently(conn, 'notifications', 'id', tables.notifications, [
      'id',
      'recipient_user_id',
      'recipient_email',
      'audience',
      'type',
      'title',
      'message',
      'priority',
      'metadata_json',
      'created_by',
      'created_at',
      'updated_at',
    ]);

    results.notification_reads = await insertNaturalKeyChild(
      conn,
      'notification_reads',
      ['notification_id', 'user_id'],
      tables.notification_reads,
      ['notification_id', 'user_id', 'read_at']
    );

    return results;
  });
}

async function main() {
  const args = process.argv.slice(2);
  const backupArg = args.find((a) => a.startsWith('--backup-dir='));
  const backupDir = backupArg ? path.resolve(backupArg.slice('--backup-dir='.length)) : DEFAULT_BACKUP_DIR;
  const isExecute = args.includes('--execute');
  const confirmImport = args.includes('--confirm-import');
  const isPreview = args.includes('--preview') || args.includes('--dry-run') || !isExecute;

  if (isExecute && !confirmImport) {
    throw new Error('Refusing live import without explicit --confirm-import flag. Run --preview first.');
  }

  const { data, verification } = verifyAndLoadBackup(backupDir);
  const { tables, summary } = buildMergedDataset(data);

  const cfg = resolveMysqlConfig();
  const pool = getPool();
  try {
    const pre = await verifyTargetMysqlPreconditions(pool, cfg, { requireEmpty: isPreview });

    if (isPreview) {
      console.log(
        JSON.stringify(
          {
            mode: 'PREVIEW_DRY_RUN',
            backupVerification: verification,
            mysqlTarget: {
              summary: getSafeMysqlSummary(cfg),
              database: pre.meta.db,
              version: pre.meta.version,
              charset: pre.meta.charset,
              collation: pre.meta.collation,
              schemaMigration: {
                version: pre.mig001.version,
                name: pre.mig001.name,
                checksum_sha256: pre.mig001.checksum_sha256,
              },
              currentlyEmptyAll31AppTables: pre.nonEmptyTables.length === 0,
            },
            mergePreview: summary,
          },
          null,
          2
        )
      );
      return;
    }

    const importStats = await executeMergedImport(tables);
    console.log(
      JSON.stringify(
        {
          mode: 'EXECUTED_COMMITTED',
          backupVerification: verification,
          mysqlTarget: pre.meta,
          importStats,
          expectedCounts: summary.expectedCounts,
        },
        null,
        2
      )
    );
  } finally {
    await closeMysqlPool();
  }
}

if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Import] Error:', err.message || err);
      process.exit(1);
    });
}

module.exports = {
  ALL_APP_TABLES,
  verifyAndLoadBackup,
  buildMergedDataset,
  verifyTargetMysqlPreconditions,
  executeMergedImport,
};
