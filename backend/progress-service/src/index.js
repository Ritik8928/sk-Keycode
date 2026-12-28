const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { z } = require('zod');

const { getConnectionStatus, requireDbMiddleware, startServiceWithDb, withTransaction } = require('../../shared/db');
const { isValidRecordId } = require('../../shared/repositories/common');
const progressRepo = require('../../shared/repositories/progressRepo');
const submissionRepo = require('../../shared/repositories/submissionRepo');
const userRepo = require('../../shared/repositories/userRepo');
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

async function resolveTargetUserId(paramId) {
  const cleaned = String(paramId || '').trim();
  if (!cleaned) return null;
  if (!isValidRecordId(cleaned)) {
    const u = await userRepo.findByAnyStudentId(cleaned);
    return u ? u.id : null;
  }
  return cleaned;
}

function formatProgressResponse(doc, challengeCertificate = null) {
  const activities = (doc.activities || [])
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 20)
    .map((a) => ({
      id: a.id || `${a.type}-${a.title}`,
      type: a.type,
      title: a.title,
      xpEarned: a.xpEarned,
      createdAt: a.createdAt,
    }));

  return {
    stats: {
      userId: doc.userId,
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

async function getUniqueSolvedCount(userId, progressDoc, conn = null) {
  const solvedSet = new Set(
    (progressDoc?.solvedProblems || []).map((p) => p.problemSlug).filter(Boolean)
  );
  const acceptedSlugs = await submissionRepo.findAcceptedProblemSlugsByUser(userId, conn);
  for (const slug of acceptedSlugs) {
    solvedSet.add(slug);
  }
  const uniqueCount = solvedSet.size;
  if (progressDoc && uniqueCount > (progressDoc.totalSolved || 0)) {
    progressDoc.totalSolved = uniqueCount;
    await progressRepo.updateTotalSolved(userId, uniqueCount, conn);
  }
  return Math.max(uniqueCount, progressDoc?.totalSolved || 0);
}

async function ensureChallengeCertificateIfEligible(userId, progressDoc) {
  return withTransaction(async (conn) => {
    const solvedCount = await getUniqueSolvedCount(userId, progressDoc, conn);
    if (solvedCount < 10) {
      return { eligible: false, solvedCount, certificate: null, newlyUnlocked: false };
    }

    const userDoc = await userRepo.findById(userId, conn);
    const profileDoc = await userRepo.findProfileByUserId(userId, conn);
    const portfolioDoc = await userRepo.getPortfolioByUserId(userId, conn, { lock: true });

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
      existing = await userRepo.addPortfolioCertificate(
        portfolioDoc.id,
        {
          certificateUuid,
          title: '10 Coding Challenges Completion Certificate',
          issuer: 'SK Classes',
          courseName: courseLabel,
          teacherName: 'Sahil Khan',
          issueDate: progressRepo.todayStr(),
          solvedCount,
          credentialUrl: `/portfolio/${userDoc.studentId}#certificate`,
        },
        conn
      );
      newlyUnlocked = true;
    }

    const certObj = {
      certificateUuid: existing.certificateUuid,
      title: existing.title,
      issuer: existing.issuer || 'SK Classes',
      courseName: existing.courseName || '10 Coding Challenges Mastery Program',
      teacherName: existing.teacherName || 'Sahil Khan',
      issueDate: existing.issueDate || progressRepo.todayStr(),
      solvedCount: Math.max(solvedCount, existing.solvedCount || 10),
      studentName: userDoc.name,
      studentId: userDoc.studentId,
      enrolledCourse: profileDoc?.course || 'Full Stack',
      credentialUrl: existing.credentialUrl || `/portfolio/${userDoc.studentId}#certificate`,
    };

    return { eligible: true, solvedCount, certificate: certObj, newlyUnlocked };
  });
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'progress-service', port: PORT, database: getConnectionStatus() });
});

app.get('/api/progress/me', authenticateToken, async (req, res) => {
  try {
    const doc = await progressRepo.loadProgressBundle(req.user.userId);
    const certState = await ensureChallengeCertificateIfEligible(req.user.userId, doc);
    return res.json(formatProgressResponse(doc, certState.certificate));
  } catch (err) {
    console.error('Progress me error:', err);
    return res.status(500).json({ error: 'Failed to load progress' });
  }
});

app.post('/api/progress/certificate/claim', authenticateToken, async (req, res) => {
  try {
    const doc = await progressRepo.loadProgressBundle(req.user.userId);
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
    const progressRecords = await progressRepo.listAllProgressOverview();
    return res.json({ progressRecords });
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

    const doc = await progressRepo.loadProgressBundle(targetUserId);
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
    const { alreadyCompleted, bundle } = await progressRepo.recordNoteCompletionTx(
      req.user.userId,
      parsed.data
    );
    return res.status(alreadyCompleted ? 200 : 201).json({
      alreadyCompleted,
      stats: formatProgressResponse(bundle).stats,
    });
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
    const { alreadySolved, bundle } = await progressRepo.recordProblemSolvedTx(userId, parsed.data);
    const certState = await ensureChallengeCertificateIfEligible(userId, bundle);

    return res.status(alreadySolved ? 200 : 201).json({
      alreadySolved,
      ...formatProgressResponse(bundle, certState.certificate),
      newlyUnlocked: certState.newlyUnlocked,
    });
  } catch (err) {
    if (err?.statusCode === 403) {
      return res.status(403).json({ error: err.message });
    }
    console.error('Problem solved error:', err);
    return res.status(500).json({ error: 'Failed to record problem completion' });
  }
});

if (require.main === module) {
  startServiceWithDb({ app, port: PORT, serviceName: 'progress-service' });
}

module.exports = { app };
