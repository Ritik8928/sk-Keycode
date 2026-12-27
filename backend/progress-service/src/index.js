const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { z } = require('zod');

const { getConnectionStatus, requireDbMiddleware, startServiceWithMongo, mongoose } = require('../../shared/db');
const { Assignment, Portfolio, StudentProfile, StudentProgress, Submission, User } = require('../../shared/models');
const { authenticateToken, requireAdmin, isOwnerOrAdmin, cookieParser } = require('../../shared/authMiddleware');

const app = express();
const PORT = process.env.PORT || 4004;

app.set('trust proxy', 1);
app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)
      : true,
    credentials: true,
  })
);
app.use(morgan('dev'));
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

app.use(requireDbMiddleware);

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

async function resolveTargetUserId(paramId) {
  const cleaned = String(paramId || '').trim();
  if (!cleaned) return null;
  if (!mongoose.isValidObjectId(cleaned)) {
    const upper = cleaned.toUpperCase();
    const u = await User.findOne(
      { $or: [{ studentId: upper }, { registrationId: upper }, { officialStudentId: upper }] },
      { _id: 1 }
    ).lean();
    return u ? u._id.toString() : null;
  }
  return cleaned;
}

async function ensureProgressDoc(userId) {
  const today = todayStr();
  const doc = await StudentProgress.findOneAndUpdate(
    { userId },
    {
      $setOnInsert: {
        userId,
        streakDays: 1,
        lastActiveDate: today,
        totalSolved: 0,
        totalNotesRead: 0,
        xp: 0,
        completedLessons: [],
        solvedProblems: [],
        activities: [],
      },
    },
    { upsert: true, new: true }
  );
  return doc;
}

function calcNextStreak(doc) {
  const today = todayStr();
  if (doc.lastActiveDate === today) return doc.streakDays || 1;
  const prev = new Date(doc.lastActiveDate);
  const curr = new Date(today);
  const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
  return diffDays === 1 ? (doc.streakDays || 0) + 1 : 1;
}

function formatProgressResponse(doc, challengeCertificate = null) {
  const activities = (doc.activities || [])
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 20)
    .map((a) => ({
      id: a._id ? a._id.toString() : `${a.type}-${a.title}`,
      type: a.type,
      title: a.title,
      xpEarned: a.xpEarned,
      createdAt: a.createdAt,
    }));

  return {
    stats: {
      userId: doc.userId.toString(),
      streakDays: doc.streakDays,
      lastActiveDate: doc.lastActiveDate,
      totalSolved: doc.totalSolved,
      totalNotesRead: doc.totalNotesRead,
      xp: doc.xp,
    },
    completedTopics: doc.completedLessons || [],
    solvedProblems: doc.solvedProblems || [],
    activities,
    challengeCertificate,
  };
}

async function getUniqueSolvedCount(userId, progressDoc) {
  const solvedSet = new Set(
    (progressDoc?.solvedProblems || []).map((p) => p.problemSlug).filter(Boolean)
  );
  const acceptedSubs = await Submission.find(
    { userId, status: 'ACCEPTED' },
    { problemSlug: 1 }
  ).lean();
  for (const s of acceptedSubs) {
    if (s.problemSlug) solvedSet.add(s.problemSlug);
  }
  const uniqueCount = solvedSet.size;
  if (progressDoc && uniqueCount > (progressDoc.totalSolved || 0)) {
    progressDoc.totalSolved = uniqueCount;
    await progressDoc.save();
  }
  return Math.max(uniqueCount, progressDoc?.totalSolved || 0);
}

async function ensureChallengeCertificateIfEligible(userId, progressDoc) {
  const solvedCount = await getUniqueSolvedCount(userId, progressDoc);
  if (solvedCount < 10) {
    return { eligible: false, solvedCount, certificate: null, newlyUnlocked: false };
  }

  const [userDoc, profileDoc, portfolioDoc] = await Promise.all([
    User.findById(userId).lean(),
    StudentProfile.findOne({ userId }).lean(),
    Portfolio.findOne({ userId }),
  ]);

  if (!userDoc || !portfolioDoc) {
    return { eligible: true, solvedCount, certificate: null, newlyUnlocked: false };
  }

  let existing = (portfolioDoc.certificates || []).find(
    (c) => c.certificateUuid && String(c.certificateUuid).startsWith('SKC-CERT-')
  );
  let newlyUnlocked = false;

  if (!existing) {
    const year = new Date().getFullYear();
    const certificateUuid = `SKC-CERT-${year}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const courseLabel = '10 Coding Challenges Mastery Program';
    portfolioDoc.certificates.push({
      certificateUuid,
      title: '10 Coding Challenges Completion Certificate',
      issuer: 'SK Classes',
      courseName: courseLabel,
      teacherName: 'Sahil Khan',
      issueDate: todayStr(),
      solvedCount,
      credentialUrl: `/portfolio/${userDoc.studentId}#certificate`,
    });
    await portfolioDoc.save();
    existing = portfolioDoc.certificates[portfolioDoc.certificates.length - 1];
    newlyUnlocked = true;
  }

  const certObj = {
    certificateUuid: existing.certificateUuid,
    title: existing.title,
    issuer: existing.issuer || 'SK Classes',
    courseName: existing.courseName || '10 Coding Challenges Mastery Program',
    teacherName: existing.teacherName || 'Sahil Khan',
    issueDate: existing.issueDate || todayStr(),
    solvedCount: Math.max(solvedCount, existing.solvedCount || 10),
    studentName: userDoc.name,
    studentId: userDoc.studentId,
    enrolledCourse: profileDoc?.course || 'Full Stack',
    credentialUrl: existing.credentialUrl || `/portfolio/${userDoc.studentId}#certificate`,
  };

  return { eligible: true, solvedCount, certificate: certObj, newlyUnlocked };
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'progress-service', port: PORT, database: getConnectionStatus() });
});

app.get('/api/progress/me', authenticateToken, async (req, res) => {
  try {
    const doc = await ensureProgressDoc(req.user.userId);
    const certState = await ensureChallengeCertificateIfEligible(req.user.userId, doc);
    return res.json(formatProgressResponse(doc, certState.certificate));
  } catch (err) {
    console.error('Progress me error:', err);
    return res.status(500).json({ error: 'Failed to load progress' });
  }
});

app.post('/api/progress/certificate/claim', authenticateToken, async (req, res) => {
  try {
    const doc = await ensureProgressDoc(req.user.userId);
    const certState = await ensureChallengeCertificateIfEligible(req.user.userId, doc);
    if (!certState.eligible || !certState.certificate) {
      return res.status(403).json({
        error: `Solve at least 10 coding challenges to unlock your SK Classes Certificate (${certState.solvedCount}/10 completed).`,
        solvedCount: certState.solvedCount,
        requiredCount: 10,
      });
    }
    return res.json({
      unlocked: true,
      solvedCount: certState.solvedCount,
      certificate: certState.certificate,
    });
  } catch (err) {
    console.error('Claim certificate error:', err);
    return res.status(500).json({ error: 'Failed to issue certificate' });
  }
});

app.get('/api/progress/admin/overview', authenticateToken, requireAdmin, async (_req, res) => {
  try {
    const docs = await StudentProgress.find({}).sort({ xp: -1 }).lean();
    return res.json({
      progressRecords: docs.map((d) => ({
        userId: d.userId.toString(),
        xp: d.xp,
        streakDays: d.streakDays,
        totalNotesRead: d.totalNotesRead,
        totalSolved: d.totalSolved,
        lastActiveDate: d.lastActiveDate,
      })),
    });
  } catch {
    return res.status(500).json({ error: 'Failed to load student progress overview' });
  }
});

app.get('/api/progress/:userId', authenticateToken, async (req, res) => {
  try {
    const rawParam = req.params.userId.trim();
    const targetUserId = rawParam === 'me' ? req.user.userId : await resolveTargetUserId(rawParam);

    if (!targetUserId || !isOwnerOrAdmin(req.user, targetUserId)) {
      return res.status(403).json({
        error: 'Forbidden: You can only view your own learning progress.',
      });
    }

    const doc = await ensureProgressDoc(targetUserId);
    const certState = await ensureChallengeCertificateIfEligible(targetUserId, doc);
    return res.json(formatProgressResponse(doc, certState.certificate));
  } catch (err) {
    console.error('Progress fetch error:', err);
    return res.status(500).json({ error: 'Failed to load progress' });
  }
});

const noteCompleteSchema = z.object({
  subjectSlug: z.string().min(1),
  topicSlug: z.string().min(1),
  topicTitle: z.string().optional(),
});

app.post('/api/progress/note-complete', authenticateToken, async (req, res) => {
  try {
    const parsed = noteCompleteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const userId = req.user.userId;
    const { subjectSlug, topicSlug, topicTitle } = parsed.data;

    const doc = await ensureProgressDoc(userId);
    const already = (doc.completedLessons || []).some(
      (l) => l.subjectSlug === subjectSlug && l.topicSlug === topicSlug
    );

    if (already) {
      return res.json({ alreadyCompleted: true, stats: formatProgressResponse(doc).stats });
    }

    doc.completedLessons.push({ subjectSlug, topicSlug, completedAt: new Date() });
    doc.activities.push({
      type: 'NOTE_COMPLETED',
      title: `Completed note: ${topicTitle || topicSlug}`,
      xpEarned: 25,
      createdAt: new Date(),
    });
    doc.streakDays = calcNextStreak(doc);
    doc.lastActiveDate = todayStr();
    doc.xp = (doc.xp || 0) + 25;
    doc.totalNotesRead = (doc.totalNotesRead || 0) + 1;
    await doc.save();

    return res.status(201).json({ alreadyCompleted: false, stats: formatProgressResponse(doc).stats });
  } catch (err) {
    console.error('Note complete error:', err);
    return res.status(500).json({ error: 'Failed to record note completion' });
  }
});

const problemSolvedSchema = z.object({
  problemSlug: z.string().min(1),
  problemTitle: z.string().optional(),
  difficulty: z.string().default('Medium'),
});

app.post('/api/progress/problem-solved', authenticateToken, async (req, res) => {
  try {
    const parsed = problemSolvedSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const userId = req.user.userId;
    const { problemSlug, problemTitle, difficulty } = parsed.data;

    const doc = await ensureProgressDoc(userId);
    const already = (doc.solvedProblems || []).some((p) => p.problemSlug === problemSlug);
    if (already) {
      const certState = await ensureChallengeCertificateIfEligible(userId, doc);
      return res.json({
        alreadySolved: true,
        ...formatProgressResponse(doc, certState.certificate),
        newlyUnlocked: certState.newlyUnlocked,
      });
    }

    const acceptedSubmission = await Submission.findOne(
      { userId, problemSlug, status: 'ACCEPTED' },
      { _id: 1 }
    ).lean();
    if (!acceptedSubmission) {
      return res.status(403).json({
        error: 'An accepted submission in Challenges is required before recording problem completion.',
      });
    }

    const problemDoc = await Assignment.findOne({ slug: problemSlug }, { difficulty: 1, title: 1 }).lean();
    const resolvedDifficulty = problemDoc?.difficulty || difficulty;
    const resolvedTitle = problemDoc?.title || problemTitle || problemSlug;

    const xpMap = { Easy: 30, Medium: 60, Hard: 100, Difficult: 120 };
    const xp = xpMap[resolvedDifficulty] || 50;

    doc.solvedProblems.push({ problemSlug, difficulty: resolvedDifficulty, solvedAt: new Date() });
    doc.activities.push({
      type: 'PROBLEM_SOLVED',
      title: `Solved: ${resolvedTitle} (${resolvedDifficulty})`,
      xpEarned: xp,
      createdAt: new Date(),
    });
    doc.streakDays = calcNextStreak(doc);
    doc.lastActiveDate = todayStr();
    doc.xp = (doc.xp || 0) + xp;
    doc.totalSolved = (doc.totalSolved || 0) + 1;
    await doc.save();

    const certState = await ensureChallengeCertificateIfEligible(userId, doc);

    return res.status(201).json({
      alreadySolved: false,
      ...formatProgressResponse(doc, certState.certificate),
      newlyUnlocked: certState.newlyUnlocked,
    });
  } catch (err) {
    console.error('Problem solved error:', err);
    return res.status(500).json({ error: 'Failed to record problem completion' });
  }
});

if (require.main === module) {
  startServiceWithMongo({ app, port: PORT, serviceName: 'progress-service' });
}

module.exports = { app };
