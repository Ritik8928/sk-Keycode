const { withTransaction } = require('../mysqlPool');
const {
  getRunner,
  newRecordId,
  toIdString,
  emptyToNull,
  dedupeStringsCI,
} = require('./common');
const userRepo = require('./userRepo');

async function listProjectsByUserId(userId, conn = null) {
  const uid = toIdString(userId);
  if (!uid) return [];
  const [rows] = await getRunner(conn).execute(
    'SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC',
    [uid]
  );
  return rows.map((p) => ({
    id: p.id,
    userId: p.user_id,
    title: p.title,
    description: p.description,
    techStack: p.tech_stack,
    repoUrl: p.repo_url || null,
    liveUrl: p.live_url || null,
    createdAt: p.created_at,
  }));
}

async function findProjectById(id, conn = null) {
  const pid = toIdString(id);
  if (!pid) return null;
  const [rows] = await getRunner(conn).execute('SELECT * FROM projects WHERE id = ? LIMIT 1', [pid]);
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    userId: r.user_id,
    portfolioId: r.portfolio_id || null,
    title: r.title,
    description: r.description,
    techStack: r.tech_stack,
    repoUrl: r.repo_url || null,
    liveUrl: r.live_url || null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

async function createProject({ userId, portfolioId = null, title, description, techStack, repoUrl = null, liveUrl = null }, conn = null) {
  const id = newRecordId();
  const uid = toIdString(userId);
  const pid = toIdString(portfolioId);
  await getRunner(conn).execute(
    `INSERT INTO projects (id, user_id, portfolio_id, title, description, tech_stack, repo_url, live_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      uid,
      pid,
      String(title).trim(),
      String(description).trim(),
      String(techStack).trim(),
      emptyToNull(repoUrl),
      emptyToNull(liveUrl),
    ]
  );
  return findProjectById(id, conn);
}

async function updateProjectById(id, updates = {}, conn = null) {
  const pid = toIdString(id);
  if (!pid) return null;
  const sets = [];
  const params = [];
  if (updates.title !== undefined) {
    sets.push('title = ?');
    params.push(String(updates.title).trim());
  }
  if (updates.description !== undefined) {
    sets.push('description = ?');
    params.push(String(updates.description).trim());
  }
  if (updates.techStack !== undefined) {
    sets.push('tech_stack = ?');
    params.push(String(updates.techStack).trim());
  }
  if (updates.repoUrl !== undefined) {
    sets.push('repo_url = ?');
    params.push(emptyToNull(updates.repoUrl));
  }
  if (updates.liveUrl !== undefined) {
    sets.push('live_url = ?');
    params.push(emptyToNull(updates.liveUrl));
  }
  if (sets.length > 0) {
    params.push(pid);
    await getRunner(conn).execute(`UPDATE projects SET ${sets.join(', ')} WHERE id = ?`, params);
  }
  return findProjectById(pid, conn);
}

async function deleteProjectById(id, conn = null) {
  const pid = toIdString(id);
  if (!pid) return 0;
  const [res] = await getRunner(conn).execute('DELETE FROM projects WHERE id = ?', [pid]);
  return res.affectedRows;
}

const PROFILE_COL_MAP = {
  studentId: ['student_id', (v) => String(v).trim()],
  registrationId: ['registration_id', emptyToNull],
  officialStudentId: ['official_student_id', emptyToNull],
  applicationId: ['application_id', emptyToNull],
  firstName: ['first_name', emptyToNull],
  middleName: ['middle_name', emptyToNull],
  lastName: ['last_name', emptyToNull],
  fullName: ['full_name', (v) => String(v).trim()],
  fatherName: ['father_name', emptyToNull],
  motherName: ['mother_name', emptyToNull],
  dob: ['dob', emptyToNull],
  gender: ['gender', emptyToNull],
  email: ['email', (v) => String(v).toLowerCase().trim()],
  phone: ['phone', emptyToNull],
  whatsapp: ['whatsapp', emptyToNull],
  address: ['address', emptyToNull],
  city: ['city', emptyToNull],
  state: ['state', emptyToNull],
  pincode: ['pincode', emptyToNull],
  course: ['course', emptyToNull],
  batchTiming: ['batch_timing', emptyToNull],
  education: ['education', emptyToNull],
  source: ['source', emptyToNull],
  admissionMessage: ['admission_message', emptyToNull],
};

const PORTFOLIO_SCALAR_MAP = {
  studentId: ['student_id', (v) => String(v).trim()],
  studentName: ['student_name', (v) => String(v).trim()],
  email: ['email', (v) => String(v).toLowerCase().trim()],
  profilePhoto: ['profile_photo', (v) => String(v ?? '')],
  headline: ['headline', (v) => String(v ?? '')],
  portfolioDescription: ['portfolio_description', (v) => String(v ?? '')],
  phone: ['contact_phone', (v) => String(v ?? '')],
  whatsapp: ['contact_whatsapp', (v) => String(v ?? '')],
  city: ['contact_city', (v) => String(v ?? '')],
  state: ['contact_state', (v) => String(v ?? '')],
  githubUrl: ['github_url', (v) => String(v ?? '')],
  linkedinUrl: ['linkedin_url', (v) => String(v ?? '')],
  websiteUrl: ['website_url', (v) => String(v ?? '')],
  isPublic: ['is_public', (v) => (v ? 1 : 0)],
};

async function setProfilePhotoIfEmpty(userId, picture, conn = null) {
  const uid = toIdString(userId);
  const cleanPic = emptyToNull(picture);
  if (!uid || !cleanPic) return;
  await getRunner(conn).execute(
    "UPDATE portfolios SET profile_photo = ? WHERE user_id = ? AND (profile_photo IS NULL OR profile_photo = '')",
    [cleanPic, uid]
  );
}

async function updateProfileByUserId(userId, profileUpdates = {}, conn = null) {
  const uid = toIdString(userId);
  const sets = [];
  const params = [];
  for (const [prop, val] of Object.entries(profileUpdates)) {
    const spec = PROFILE_COL_MAP[prop];
    if (!spec || val === undefined) continue;
    sets.push(`\`${spec[0]}\` = ?`);
    params.push(spec[1](val));
  }
  if (sets.length === 0) return;
  params.push(uid);
  await getRunner(conn).execute(`UPDATE student_profiles SET ${sets.join(', ')} WHERE user_id = ?`, params);
}

async function updatePortfolioAndProfileTx(userId, { portfolioUpdates = {}, profileUpdates = {} }, externalConn = null) {
  const uid = toIdString(userId);
  const run = async (conn) => {
    const portfolio = await userRepo.getPortfolioByUserId(uid, conn, { lock: true });
    if (portfolio) {
      const sets = [];
      const params = [];
      for (const [prop, val] of Object.entries(portfolioUpdates)) {
        const spec = PORTFOLIO_SCALAR_MAP[prop];
        if (!spec || val === undefined) continue;
        sets.push(`\`${spec[0]}\` = ?`);
        params.push(spec[1](val));
      }
      if (sets.length > 0) {
        params.push(portfolio.id);
        await conn.execute(`UPDATE portfolios SET ${sets.join(', ')} WHERE id = ?`, params);
      }

      if (Array.isArray(portfolioUpdates.skills)) {
        await conn.execute('DELETE FROM portfolio_skills WHERE portfolio_id = ?', [portfolio.id]);
        const skills = dedupeStringsCI(portfolioUpdates.skills);
        for (let i = 0; i < skills.length; i += 1) {
          await conn.execute(
            'INSERT INTO portfolio_skills (portfolio_id, skill_name, sort_order) VALUES (?, ?, ?)',
            [portfolio.id, skills[i].slice(0, 120), i]
          );
        }
      }

      if (Array.isArray(portfolioUpdates.programmingLanguages)) {
        await conn.execute('DELETE FROM portfolio_languages WHERE portfolio_id = ?', [portfolio.id]);
        const langs = dedupeStringsCI(portfolioUpdates.programmingLanguages);
        for (let i = 0; i < langs.length; i += 1) {
          await conn.execute(
            'INSERT INTO portfolio_languages (portfolio_id, language_name, sort_order) VALUES (?, ?, ?)',
            [portfolio.id, langs[i].slice(0, 120), i]
          );
        }
      }

      if (Array.isArray(portfolioUpdates.certificates)) {
        await conn.execute('DELETE FROM portfolio_certificates WHERE portfolio_id = ?', [portfolio.id]);
        for (let i = 0; i < portfolioUpdates.certificates.length; i += 1) {
          const c = portfolioUpdates.certificates[i];
          await conn.execute(
            `INSERT INTO portfolio_certificates
             (id, portfolio_id, certificate_uuid, title, issuer, course_name, teacher_name, issue_date, solved_count, credential_url, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              toIdString(c.id || c._id) || newRecordId(),
              portfolio.id,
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
      }

      if (Array.isArray(portfolioUpdates.educationDetails)) {
        await conn.execute('DELETE FROM portfolio_education_details WHERE portfolio_id = ?', [portfolio.id]);
        for (let i = 0; i < portfolioUpdates.educationDetails.length; i += 1) {
          const ed = portfolioUpdates.educationDetails[i];
          await conn.execute(
            `INSERT INTO portfolio_education_details
             (id, portfolio_id, degree, institution, year, grade, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              toIdString(ed.id || ed._id) || newRecordId(),
              portfolio.id,
              String(ed.degree || ''),
              String(ed.institution || ''),
              String(ed.year || ''),
              String(ed.grade || ''),
              i,
            ]
          );
        }
      }
    }

    if (Object.keys(profileUpdates).length > 0) {
      await updateProfileByUserId(uid, profileUpdates, conn);
    }
  };

  if (externalConn) return run(externalConn);
  return withTransaction(run);
}

module.exports = {
  listProjectsByUserId,
  findProjectById,
  createProject,
  updateProjectById,
  deleteProjectById,
  setProfilePhotoIfEmpty,
  updateProfileByUserId,
  updatePortfolioAndProfileTx,
};
