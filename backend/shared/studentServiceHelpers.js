const {
  User,
  StudentProfile,
  Portfolio,
  Project,
  StudentProgress,
  Course,
  AdmissionApplication,
} = require('./models');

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

async function ensureDefaultCourses() {
  for (const c of DEFAULT_COURSES) {
    await Course.updateOne({ slug: c.slug }, { $setOnInsert: c }, { upsert: true });
  }
}

/**
 * Generates sequential User Registration IDs in format S### (e.g., S001, S002).
 */
async function generateNextRegistrationId() {
  const existing = await User.find({
    $or: [{ registrationId: { $regex: '^S\\d+$' } }, { studentId: { $regex: '^S\\d+$' } }],
  })
    .select({ registrationId: 1, studentId: 1 })
    .lean();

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
    const exists = await User.exists({
      $or: [{ registrationId: candidate }, { studentId: candidate }],
    });
    if (!exists) return candidate;
    serial += 1;
  }
}

/**
 * Generates sequential Official Student IDs in format SKS-0001-2026 (serial + registration year).
 */
async function generateNextOfficialStudentId(year = new Date().getFullYear()) {
  const regex = new RegExp(`^SKS-(\\d+)-${year}$`);
  const existing = await User.find({
    $or: [{ officialStudentId: { $regex: regex } }, { studentId: { $regex: regex } }],
  })
    .select({ officialStudentId: 1, studentId: 1 })
    .lean();

  let maxSerial = 0;
  for (const row of existing) {
    for (const val of [row.officialStudentId, row.studentId]) {
      if (typeof val === 'string') {
        const m = val.match(regex);
        if (m) {
          const num = Number.parseInt(m[1], 10);
          if (Number.isFinite(num) && num > maxSerial) maxSerial = num;
        }
      }
    }
  }

  let serial = maxSerial + 1;
  while (true) {
    const candidate = `SKS-${String(serial).padStart(4, '0')}-${year}`;
    const exists = await User.exists({
      $or: [{ officialStudentId: candidate }, { studentId: candidate }],
    });
    if (!exists) return candidate;
    serial += 1;
  }
}

async function generateNextStudentId(role = 'STUDENT') {
  const year = new Date().getFullYear();
  if (role !== 'ADMIN') {
    return generateNextOfficialStudentId(year);
  }
  const prefix = `ADM-${year}-`;
  const latest = await User.findOne({ studentId: { $regex: `^${prefix}\\d+$` } })
    .sort({ studentId: -1 })
    .select({ studentId: 1 })
    .lean();
  let serial = 1;
  if (latest?.studentId) {
    const tail = Number.parseInt(latest.studentId.slice(prefix.length), 10);
    if (Number.isFinite(tail) && tail >= 1) {
      serial = tail + 1;
    }
  }
  while (true) {
    const candidate = `${prefix}${String(serial).padStart(5, '0')}`;
    const exists = await User.exists({ studentId: candidate });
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
  const userId = user._id.toString();
  const contactInfo = portfolio?.contactInfo || {};

  // Only treat StudentProfile course/batch as explicit if linked to an admission or customized away from legacy defaults
  const hasExplicitProfile = Boolean(profile?.applicationId);
  const rawProfileCourse = profile?.course || null;
  const rawProfileBatch = profile?.batchTiming || null;
  const legacyDefaultCourse = !hasExplicitProfile && rawProfileCourse === 'Full Stack' && rawProfileBatch === 'Evening';

  const resolvedApplicationId = profile?.applicationId || admission?.applicationId || null;
  const resolvedCourse =
    (legacyDefaultCourse ? admission?.course : rawProfileCourse) || admission?.course || null;
  const resolvedBatch =
    (legacyDefaultCourse ? admission?.batchTiming : rawProfileBatch) || admission?.batchTiming || null;
  const resolvedEducation = profile?.education || admission?.education || null;
  const resolvedDob =
    profile?.dob || (admission?.dob ? new Date(admission.dob).toISOString().slice(0, 10) : null);
  const resolvedPhone = profile?.phone || contactInfo.phone || admission?.mobile || null;
  const resolvedWhatsapp = profile?.whatsapp || contactInfo.whatsapp || admission?.whatsapp || resolvedPhone || null;
  const resolvedCity = profile?.city || contactInfo.city || admission?.city || null;
  const resolvedState = profile?.state || contactInfo.state || admission?.state || null;

  const cleanedHeadline = cleanAutoText(portfolio?.headline, AUTO_HEADLINE_RE);
  const cleanedBio = cleanAutoText(portfolio?.portfolioDescription, AUTO_BIO_RE);

  const rawSkills = Array.isArray(portfolio?.skills) ? portfolio.skills : [];
  const rawLangs = Array.isArray(portfolio?.programmingLanguages) ? portfolio.programmingLanguages : [];
  const isLegacySkillDefault =
    !hasExplicitProfile && rawSkills.length === 1 && rawSkills[0] === 'Full Stack' && resolvedCourse !== 'Full Stack';
  const isLegacyLangDefault =
    !hasExplicitProfile && rawLangs.length === 1 && rawLangs[0] === 'Full Stack' && resolvedCourse !== 'Full Stack';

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
          id: c._id ? c._id.toString() : undefined,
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
          id: ed._id ? ed._id.toString() : undefined,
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
      id: p._id.toString(),
      userId: p.userId.toString(),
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

async function findMatchingAdmissionForUser(user, profile) {
  if (!user) return null;
  if (profile?.applicationId) {
    const exact = await AdmissionApplication.findOne({ applicationId: profile.applicationId }).lean();
    if (exact) return exact;
  }
  return AdmissionApplication.findOne({
    $or: [{ submittedByUserId: user._id }, { email: user.email }],
  })
    .sort({ status: 1, submittedAt: -1 })
    .lean();
}

async function loadFullUserByObjectId(userObjId) {
  const [user, profile, portfolio, projects, progress] = await Promise.all([
    User.findById(userObjId).lean(),
    StudentProfile.findOne({ userId: userObjId }).lean(),
    Portfolio.findOne({ userId: userObjId }).lean(),
    Project.find({ userId: userObjId }).sort({ createdAt: -1 }).lean(),
    StudentProgress.findOne({ userId: userObjId }).lean(),
  ]);
  const admission = await findMatchingAdmissionForUser(user, profile);
  return buildComposedUser(user, profile, portfolio, projects, progress, admission);
}

/**
 * Ensures StudentProfile, Portfolio, and StudentProgress companion docs exist
 * for every User without overwriting already customized values.
 */
async function ensureCompanionDocs(user, extra = {}) {
  const chosenCourse = extra.course || null;
  const batchTiming = extra.batchTiming || null;

  await StudentProfile.updateOne(
    { userId: user._id },
    {
      $setOnInsert: {
        userId: user._id,
        studentId: user.studentId,
        registrationId: user.registrationId || extra.registrationId || null,
        officialStudentId: user.officialStudentId || extra.officialStudentId || null,
        applicationId: extra.applicationId || null,
        firstName: user.firstName || extra.firstName || null,
        middleName: user.middleName || extra.middleName || null,
        lastName: user.lastName || extra.lastName || null,
        fullName: user.name,
        fatherName: extra.fatherName || null,
        motherName: extra.motherName || null,
        dob: extra.dob || null,
        gender: extra.gender || null,
        email: user.email,
        phone: extra.phone || null,
        whatsapp: extra.whatsapp || extra.phone || null,
        address: extra.address || null,
        city: extra.city || null,
        state: extra.state || null,
        pincode: extra.pincode || null,
        course: chosenCourse,
        batchTiming,
        education: extra.education || null,
        source: extra.source || null,
        admissionMessage: extra.admissionMessage || null,
      },
    },
    { upsert: true }
  );

  const portfolioRes = await Portfolio.findOneAndUpdate(
    { userId: user._id },
    {
      $setOnInsert: {
        userId: user._id,
        studentId: user.studentId,
        studentName: user.name,
        email: user.email,
        profilePhoto: extra.profilePhoto || '',
        contactInfo: {
          phone: extra.phone || '',
          whatsapp: extra.whatsapp || extra.phone || '',
          city: extra.city || '',
          state: extra.state || '',
          githubUrl: extra.githubUrl || '',
          linkedinUrl: extra.linkedinUrl || '',
          websiteUrl: extra.websiteUrl || '',
        },
        headline: extra.headline || '',
        portfolioDescription: extra.bio || '',
        skills: Array.isArray(extra.skills) ? extra.skills : [],
        programmingLanguages: Array.isArray(extra.programmingLanguages)
          ? extra.programmingLanguages
          : [],
        certificates: Array.isArray(extra.certificates) ? extra.certificates : [],
        educationDetails: Array.isArray(extra.educationDetails)
          ? extra.educationDetails
          : extra.education
          ? [{ degree: extra.education, institution: '', year: '', grade: '' }]
          : [],
        isPublic: false,
      },
    },
    { upsert: true, new: true }
  );

  await StudentProgress.updateOne(
    { userId: user._id },
    {
      $setOnInsert: {
        userId: user._id,
        streakDays: 1,
        lastActiveDate: new Date().toISOString().slice(0, 10),
        totalSolved: 0,
        totalNotesRead: 0,
        xp: 0,
        completedLessons: [],
        solvedProblems: [],
        activities: [],
      },
    },
    { upsert: true }
  );

  return portfolioRes;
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
