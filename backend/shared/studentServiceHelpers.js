const {
  User,
  StudentProfile,
  Portfolio,
  Project,
  StudentProgress,
  Course,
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

async function generateNextStudentId(role = 'STUDENT') {
  const year = new Date().getFullYear();
  const code = role === 'ADMIN' ? 'ADM' : 'SKS';
  const prefix = `${code}-${year}-`;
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

function buildComposedUser(user, profile, portfolio, projects = [], progress = null) {
  if (!user) return null;
  const userId = user._id.toString();
  const contactInfo = portfolio?.contactInfo || {};

  return {
    id: userId,
    userId,
    studentId: user.studentId,
    adminUserId: user.adminUserId || null,
    applicationId: profile?.applicationId || null,
    name: user.name,
    fatherName: profile?.fatherName || null,
    motherName: profile?.motherName || null,
    dob: profile?.dob || null,
    gender: profile?.gender || null,
    email: user.email,
    role: user.role,
    status: user.status,
    authProvider: user.authProvider || 'local',
    hasPassword: user.hasPassword !== false,
    course: profile?.course || 'Full Stack',
    batchTiming: profile?.batchTiming || 'Evening',
    education: profile?.education || null,
    phone: profile?.phone || contactInfo.phone || null,
    whatsapp: profile?.whatsapp || contactInfo.whatsapp || null,
    address: profile?.address || null,
    city: profile?.city || contactInfo.city || null,
    state: profile?.state || contactInfo.state || null,
    pincode: profile?.pincode || null,
    source: profile?.source || null,
    admissionMessage: profile?.admissionMessage || null,
    profilePhoto: portfolio?.profilePhoto || '',
    headline: portfolio?.headline || `${profile?.course || 'Full Stack'} Student @ SK Classes`,
    bio:
      portfolio?.portfolioDescription ||
      `Learning ${profile?.course || 'Full Stack'} at SK Classes — Key of Success.`,
    portfolioDescription:
      portfolio?.portfolioDescription ||
      `Learning ${profile?.course || 'Full Stack'} at SK Classes — Key of Success.`,
    skills: Array.isArray(portfolio?.skills) ? portfolio.skills : [],
    programmingLanguages: Array.isArray(portfolio?.programmingLanguages)
      ? portfolio.programmingLanguages
      : [],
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
      phone: contactInfo.phone || profile?.phone || '',
      whatsapp: contactInfo.whatsapp || profile?.whatsapp || '',
      city: contactInfo.city || profile?.city || '',
      state: contactInfo.state || profile?.state || '',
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

async function loadFullUserByObjectId(userObjId) {
  const [user, profile, portfolio, projects, progress] = await Promise.all([
    User.findById(userObjId).lean(),
    StudentProfile.findOne({ userId: userObjId }).lean(),
    Portfolio.findOne({ userId: userObjId }).lean(),
    Project.find({ userId: userObjId }).sort({ createdAt: -1 }).lean(),
    StudentProgress.findOne({ userId: userObjId }).lean(),
  ]);
  return buildComposedUser(user, profile, portfolio, projects, progress);
}

/**
 * Ensures StudentProfile, Portfolio, and StudentProgress companion docs exist
 * for every User without overwriting already customized values.
 */
async function ensureCompanionDocs(user, extra = {}) {
  const chosenCourse = extra.course || 'Full Stack';
  const batchTiming = extra.batchTiming || 'Evening';

  await StudentProfile.updateOne(
    { userId: user._id },
    {
      $setOnInsert: {
        userId: user._id,
        studentId: user.studentId,
        applicationId: extra.applicationId || null,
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
        headline: extra.headline || `${chosenCourse} Student @ SK Classes`,
        portfolioDescription:
          extra.bio || `Learning ${chosenCourse} at SK Classes — Key of Success.`,
        skills: Array.isArray(extra.skills) ? extra.skills : [chosenCourse],
        programmingLanguages: Array.isArray(extra.programmingLanguages)
          ? extra.programmingLanguages
          : [chosenCourse],
        certificates: Array.isArray(extra.certificates) ? extra.certificates : [],
        educationDetails: Array.isArray(extra.educationDetails)
          ? extra.educationDetails
          : extra.education
          ? [{ degree: extra.education, institution: 'SK Classes', year: '', grade: '' }]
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
  generateNextStudentId,
  buildComposedUser,
  loadFullUserByObjectId,
  ensureCompanionDocs,
};
