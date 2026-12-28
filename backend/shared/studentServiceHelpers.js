const { toIdString } = require('./repositories/common');
const userRepo = require('./repositories/userRepo');

const DEFAULT_COURSES = [
  {
    slug: 'c-and-cpp-mastery',
    title: 'C & C++ Mastery',
    category: 'Languages',
    description: 'Memory-level systems programming, pointers, OOP, RAII, and C++ STL.',
    level: 'Beginner to Intermediate',
    duration: '12 Weeks',
    batchTimings: ['Morning', 'Evening', 'Weekend'],
    order: 1,
  },
  {
    slug: 'java-dsa-track',
    title: 'Java + DSA Track',
    category: 'CS & AI',
    description: 'Core Java, OOP, Collections, and 100+ Data Structures & Algorithms problems.',
    level: 'Intermediate',
    duration: '16 Weeks',
    batchTimings: ['Morning', 'Afternoon', 'Evening'],
    order: 2,
  },
  {
    slug: 'python-and-sql-pro',
    title: 'Python & SQL Pro',
    category: 'Databases',
    description: 'Python 3, automation, SQL, MySQL, MongoDB, and Data Science foundations.',
    level: 'Beginner to Pro',
    duration: '10 Weeks',
    batchTimings: ['Morning', 'Evening', 'Weekend'],
    order: 3,
  },
  {
    slug: 'full-stack-web-development',
    title: 'Full Stack Web Development',
    category: 'Web & Frontend',
    description: 'HTML5, CSS3, TypeScript, React.js, Next.js, Node.js, Express, and MongoDB.',
    level: 'Beginner to Pro',
    duration: '20 Weeks',
    batchTimings: ['Morning', 'Afternoon', 'Evening', 'Weekend'],
    order: 4,
  },
];

async function ensureDefaultCourses(conn = null) {
  for (const c of DEFAULT_COURSES) {
    await userRepo.ensureCourseSeeded(c, conn);
  }
}

/**
 * Generates sequential User Registration IDs in format S### (e.g., S001, S002).
 */
async function generateNextRegistrationId(conn = null) {
  const existing = await userRepo.listStudentIdsMatchingPattern('^S[0-9]+$', conn);

  let maxSerial = 0;
  for (const row of existing) {
    for (const val of [row.registrationId, row.studentId]) {
      if (typeof val === 'string' && /^S\d+$/.test(val)) {
        const num = Number.parseInt(val.slice(1), 10);
        if (Number.isFinite(num) && num > maxSerial) maxSerial = num;
      }
    }
  }

  let serial = maxSerial + 1;
  while (true) {
    const candidate = `S${String(serial).padStart(3, '0')}`;
    const exists = await userRepo.existsStudentIdentifier(candidate, conn);
    if (!exists) return candidate;
    serial += 1;
  }
}

/**
 * Generates sequential Official Student IDs in format SKS-0001-2026 (serial + registration year).
 */
async function generateNextOfficialStudentId(year = new Date().getFullYear(), conn = null) {
  const safeYear = Number.parseInt(String(year), 10) || new Date().getFullYear();
  const sqlPattern = `^SKS-[0-9]+-${safeYear}$`;
  const jsRegex = new RegExp(`^SKS-(\\d+)-${safeYear}$`);
  const existing = await userRepo.listStudentIdsMatchingPattern(sqlPattern, conn);

  let maxSerial = 0;
  for (const row of existing) {
    for (const val of [row.officialStudentId, row.studentId]) {
      if (typeof val === 'string') {
        const m = val.match(jsRegex);
        if (m) {
          const num = Number.parseInt(m[1], 10);
          if (Number.isFinite(num) && num > maxSerial) maxSerial = num;
        }
      }
    }
  }

  let serial = maxSerial + 1;
  while (true) {
    const candidate = `SKS-${String(serial).padStart(4, '0')}-${safeYear}`;
    const exists = await userRepo.existsStudentIdentifier(candidate, conn);
    if (!exists) return candidate;
    serial += 1;
  }
}

async function generateNextStudentId(role = 'STUDENT', conn = null) {
  const year = new Date().getFullYear();
  if (role !== 'ADMIN') {
    return generateNextOfficialStudentId(year, conn);
  }
  const prefix = `ADM-${year}-`;
  const existing = await userRepo.listStudentIdsMatchingPattern(`^ADM-${year}-[0-9]+$`, conn);
  let maxSerial = 0;
  for (const row of existing) {
    if (typeof row.studentId === 'string' && row.studentId.startsWith(prefix)) {
      const tail = Number.parseInt(row.studentId.slice(prefix.length), 10);
      if (Number.isFinite(tail) && tail > maxSerial) maxSerial = tail;
    }
  }
  let serial = maxSerial + 1;
  while (true) {
    const candidate = `${prefix}${String(serial).padStart(5, '0')}`;
    const exists = await userRepo.existsStudentIdentifier(candidate, conn);
    if (!exists) return candidate;
    serial += 1;
  }
}

const AUTO_HEADLINE_RE = /^.+ Student @ SK Classes$/;
const AUTO_BIO_RE = /^(Verified via Google Auth • )?Learning .+ at SK Classes — Key of Success\.$/;

function cleanAutoText(val, pattern) {
  const s = String(val || '').trim();
  if (!s || pattern.test(s)) return '';
  return s;
}

function buildComposedUser(user, profile, portfolio, projects = [], progress = null, admission = null) {
  if (!user) return null;
  const userId = toIdString(user.id || user._id);
  const contactInfo = portfolio?.contactInfo || {};

  // Only treat StudentProfile course/batch as explicit if linked to an admission or customized away from legacy defaults
  const hasExplicitProfile = Boolean(profile?.applicationId);
  const rawProfileCourse = profile?.course || null;
  const rawProfileBatch = profile?.batchTiming || null;
  const legacyDefaultCourse =
    !hasExplicitProfile && rawProfileCourse === 'Full Stack' && rawProfileBatch === 'Evening';

  const resolvedApplicationId = profile?.applicationId || admission?.applicationId || null;
  const resolvedCourse =
    (legacyDefaultCourse ? admission?.course : rawProfileCourse) || admission?.course || null;
  const resolvedBatch =
    (legacyDefaultCourse ? admission?.batchTiming : rawProfileBatch) || admission?.batchTiming || null;
  const resolvedEducation = profile?.education || admission?.education || null;
  const resolvedDob =
    profile?.dob || (admission?.dob ? new Date(admission.dob).toISOString().slice(0, 10) : null);
  const resolvedPhone = profile?.phone || contactInfo.phone || admission?.mobile || null;
  const resolvedWhatsapp =
    profile?.whatsapp || contactInfo.whatsapp || admission?.whatsapp || resolvedPhone || null;
  const resolvedCity = profile?.city || contactInfo.city || admission?.city || null;
  const resolvedState = profile?.state || contactInfo.state || admission?.state || null;

  const cleanedHeadline = cleanAutoText(portfolio?.headline, AUTO_HEADLINE_RE);
  const cleanedBio = cleanAutoText(portfolio?.portfolioDescription, AUTO_BIO_RE);

  const rawSkills = Array.isArray(portfolio?.skills) ? portfolio.skills : [];
  const rawLangs = Array.isArray(portfolio?.programmingLanguages) ? portfolio.programmingLanguages : [];
  const isLegacySkillDefault =
    !hasExplicitProfile && rawSkills.length === 1 && rawSkills[0] === 'Full Stack' && resolvedCourse !== 'Full Stack';
  const isLegacyLangDefault =
    !hasExplicitProfile &&
    rawLangs.length === 1 &&
    rawLangs[0] === 'Full Stack' &&
    resolvedCourse !== 'Full Stack';

  return {
    id: userId,
    userId,
    studentId: user.studentId,
    registrationId: user.registrationId || null,
    officialStudentId: user.officialStudentId || null,
    adminUserId: user.adminUserId || null,
    applicationId: resolvedApplicationId,
    firstName: user.firstName || profile?.firstName || null,
    middleName: user.middleName || profile?.middleName || null,
    lastName: user.lastName || profile?.lastName || null,
    name: user.name,
    isSelfRegistered: Boolean(user.isSelfRegistered),
    isOfficialStudent: Boolean(user.isOfficialStudent),
    officialRegisteredAt: user.officialRegisteredAt || null,
    fatherName: profile?.fatherName || admission?.fatherName || null,
    motherName: profile?.motherName || admission?.motherName || null,
    dob: resolvedDob,
    gender: profile?.gender || admission?.gender || null,
    email: user.email,
    role: user.role,
    status: user.status,
    authProvider: user.authProvider || 'local',
    hasPassword: user.hasPassword !== false,
    course: resolvedCourse,
    batchTiming: resolvedBatch,
    education: resolvedEducation,
    phone: resolvedPhone,
    whatsapp: resolvedWhatsapp,
    address: profile?.address || admission?.address || null,
    city: resolvedCity,
    state: resolvedState,
    pincode: profile?.pincode || admission?.pincode || null,
    source: profile?.source || admission?.source || null,
    admissionMessage: profile?.admissionMessage || admission?.message || null,
    profilePhoto: portfolio?.profilePhoto || '',
    headline: cleanedHeadline,
    bio: cleanedBio,
    portfolioDescription: cleanedBio,
    skills: isLegacySkillDefault ? [] : rawSkills,
    programmingLanguages: isLegacyLangDefault ? [] : rawLangs,
    certificates: Array.isArray(portfolio?.certificates)
      ? portfolio.certificates.map((c) => ({
          id: toIdString(c.id || c._id) || undefined,
          certificateUuid: c.certificateUuid || '',
          title: c.title,
          issuer: c.issuer,
          courseName: c.courseName || '',
          teacherName: c.teacherName || 'Sahil Khan',
          issueDate: c.issueDate,
          solvedCount: c.solvedCount || 0,
          credentialUrl: c.credentialUrl,
        }))
      : [],
    educationDetails: Array.isArray(portfolio?.educationDetails)
      ? portfolio.educationDetails.map((ed) => ({
          id: toIdString(ed.id || ed._id) || undefined,
          degree: ed.degree,
          institution: ed.institution,
          year: ed.year,
          grade: ed.grade,
        }))
      : [],
    contactInfo: {
      phone: contactInfo.phone || resolvedPhone || '',
      whatsapp: contactInfo.whatsapp || resolvedWhatsapp || '',
      city: contactInfo.city || resolvedCity || '',
      state: contactInfo.state || resolvedState || '',
      githubUrl: contactInfo.githubUrl || '',
      linkedinUrl: contactInfo.linkedinUrl || '',
      websiteUrl: contactInfo.websiteUrl || '',
    },
    githubUrl: contactInfo.githubUrl || null,
    linkedinUrl: contactInfo.linkedinUrl || null,
    websiteUrl: contactInfo.websiteUrl || null,
    isPublic: Boolean(portfolio?.isPublic),
    projects: (projects || []).map((p) => ({
      id: toIdString(p.id || p._id),
      userId: toIdString(p.userId),
      title: p.title,
      description: p.description,
      techStack: p.techStack,
      repoUrl: p.repoUrl || null,
      liveUrl: p.liveUrl || null,
      createdAt: p.createdAt,
    })),
    progress: progress
      ? {
          xp: progress.xp || 0,
          streakDays: progress.streakDays || 1,
          totalNotesRead: progress.totalNotesRead || 0,
          totalSolved: progress.totalSolved || 0,
          lastActiveDate: progress.lastActiveDate,
        }
      : undefined,
    createdAt: user.createdAt,
  };
}

async function loadFullUserByObjectId(userIdOrObj, conn = null) {
  const uid = toIdString(userIdOrObj);
  if (!uid) return null;
  const user = await userRepo.findById(uid, conn);
  if (!user) return null;
  const bundle = await userRepo.loadUserRelatedData(user, conn);
  return buildComposedUser(
    bundle.user,
    bundle.profile,
    bundle.portfolio,
    bundle.projects,
    bundle.progress,
    bundle.admission
  );
}

/**
 * Ensures StudentProfile, Portfolio, and StudentProgress companion rows exist
 * for every User without overwriting already customized values.
 */
async function ensureCompanionDocs(user, extra = {}, conn = null) {
  return userRepo.ensureCompanionDocs(user, extra, conn);
}

module.exports = {
  DEFAULT_COURSES,
  ensureDefaultCourses,
  generateNextRegistrationId,
  generateNextOfficialStudentId,
  generateNextStudentId,
  buildComposedUser,
  loadFullUserByObjectId,
  ensureCompanionDocs,
};
