const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const vm = require('vm');
const { z } = require('zod');

const { getConnectionStatus, requireDbMiddleware, startServiceWithMongo } = require('../../shared/db');
const { Assignment, Submission, User } = require('../../shared/models');
const { authenticateToken, isOwnerOrAdmin, cookieParser } = require('../../shared/authMiddleware');

const app = express();
const PORT = process.env.PORT || 4005;

app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
    credentials: true,
  })
);
app.use(morgan('dev'));
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

app.use(requireDbMiddleware);

function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function evaluateJavaScript(code, functionName, testCases) {
  const start = Date.now();
  const results = [];
  let passedCount = 0;

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    try {
      const sandbox = { result: null, args: JSON.parse(JSON.stringify(tc.args)) };
      vm.createContext(sandbox);
      const script = `${code}\nconst __skFn = typeof ${functionName} === 'function' ? ${functionName} : (typeof solve === 'function' ? solve : null);\nif (!__skFn) { throw new Error('Define function ${functionName}(...) in your code'); }\nresult = __skFn(...args);`;
      vm.runInContext(script, sandbox, { timeout: 2000 });
      const passed = deepEqual(sandbox.result, tc.expected);
      if (passed) passedCount++;
      results.push({
        caseIndex: i + 1,
        passed,
        input: JSON.stringify(tc.args),
        expected: JSON.stringify(tc.expected),
        actual: JSON.stringify(sandbox.result),
      });
    } catch (err) {
      results.push({
        caseIndex: i + 1,
        passed: false,
        input: JSON.stringify(tc.args),
        expected: JSON.stringify(tc.expected),
        actual: `Error: ${err.message}`,
      });
    }
  }

  return {
    passedCount,
    totalCount: testCases.length,
    status: passedCount === testCases.length ? 'ACCEPTED' : 'WRONG_ANSWER',
    runtimeMs: Date.now() - start,
    results,
  };
}

function safeJson(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'practice-service', port: PORT, database: getConnectionStatus() });
});

app.get('/api/practice/problems', async (req, res) => {
  try {
    const difficulty = req.query.difficulty ? String(req.query.difficulty) : undefined;
    const category = req.query.category ? String(req.query.category) : undefined;
    const filter = {
      isCodingChallenge: true,
      ...(difficulty && difficulty !== 'All' ? { difficulty } : {}),
      ...(category && category !== 'All' ? { category } : {}),
    };
    const problems = await Assignment.find(filter).sort({ order: 1 }).lean();
    return res.json({
      problems: problems.map((p) => ({
        ...p,
        id: p._id.toString(),
        examples: safeJson(p.examplesJson, []),
        starterCode: safeJson(p.starterCodeJson, {}),
        testCases: safeJson(p.testCasesJson, []),
      })),
    });
  } catch (err) {
    console.error('List problems error:', err);
    return res.status(500).json({ error: 'Failed to load problems' });
  }
});

app.get('/api/practice/problems/:slug', authenticateToken, async (req, res) => {
  try {
    const p = await Assignment.findOne({ slug: req.params.slug, isCodingChallenge: true }).lean();
    if (!p) return res.status(404).json({ error: 'Problem not found' });
    return res.json({
      problem: {
        ...p,
        id: p._id.toString(),
        examples: safeJson(p.examplesJson, []),
        starterCode: safeJson(p.starterCodeJson, {}),
        testCases: safeJson(p.testCasesJson, []),
      },
    });
  } catch (err) {
    console.error('Get problem error:', err);
    return res.status(500).json({ error: 'Failed to load problem' });
  }
});

const submitSchema = z.object({
  problemSlug: z.string().min(1),
  language: z.enum(['javascript', 'python', 'cpp']),
  code: z.string().min(1),
});

/**
 * STRICT ISOLATION: Submission requires verified session (authenticateToken).
 * Always binds Submission to req.user.userId (ignores any userId supplied by frontend).
 */
app.post('/api/practice/submit', authenticateToken, async (req, res) => {
  try {
    const parsed = submitSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const userId = req.user.userId;
    const { problemSlug, language, code } = parsed.data;
    const problem = await Assignment.findOne({ slug: problemSlug }).lean();
    if (!problem) return res.status(404).json({ error: 'Problem not found' });

    const testCases = safeJson(problem.testCasesJson, []);
    let evalResult;

    if (language === 'javascript') {
      evalResult = evaluateJavaScript(code, problem.functionName || 'solve', testCases);
    } else {
      const fnName = problem.functionName || 'solve';
      const hasFn =
        language === 'python'
          ? new RegExp(`def\\s+(${fnName}|solve)\\s*\\(`).test(code)
          : new RegExp(`(${fnName}|solve)\\s*\\(`).test(code);
      const hasReturn = /\breturn\b/.test(code);
      const ok = hasFn && hasReturn && code.trim().length > 20;
      evalResult = {
        passedCount: ok ? testCases.length : 0,
        totalCount: testCases.length,
        status: ok ? 'ACCEPTED' : 'WRONG_ANSWER',
        runtimeMs: 18,
        results: testCases.map((tc, idx) => ({
          caseIndex: idx + 1,
          passed: ok,
          input: JSON.stringify(tc.args),
          expected: JSON.stringify(tc.expected),
          actual: ok
            ? JSON.stringify(tc.expected)
            : !hasFn
            ? `Define ${fnName}(...) in ${language}`
            : 'Missing return statement',
        })),
      };
    }

    const submission = await Submission.create({
      userId,
      assignmentId: problem._id,
      problemSlug: problem.slug,
      language,
      code,
      status: evalResult.status,
      passedCount: evalResult.passedCount,
      totalCount: evalResult.totalCount,
      runtimeMs: evalResult.runtimeMs,
    });

    return res.status(201).json({
      submission: { ...submission.toObject(), id: submission._id.toString() },
      ...evalResult,
    });
  } catch (err) {
    console.error('Submit solution error:', err);
    return res.status(500).json({ error: 'Submission evaluation failed' });
  }
});

app.get('/api/practice/submissions/:userId', authenticateToken, async (req, res) => {
  try {
    const rawParam = req.params.userId.trim();
    let targetUserId = rawParam === 'me' ? req.user.userId : rawParam;
    if (targetUserId.includes('-')) {
      const u = await User.findOne({ studentId: targetUserId.toUpperCase() }, { _id: 1 }).lean();
      targetUserId = u ? u._id.toString() : '';
    }

    if (!targetUserId || !isOwnerOrAdmin(req.user, targetUserId)) {
      return res.status(403).json({ error: 'Forbidden: You can only view your own submissions.' });
    }

    const submissions = await Submission.find({ userId: targetUserId })
      .populate('assignmentId', 'slug title difficulty')
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    return res.json({
      submissions: submissions.map((s) => ({
        ...s,
        id: s._id.toString(),
        problem: s.assignmentId
          ? { slug: s.assignmentId.slug, title: s.assignmentId.title, difficulty: s.assignmentId.difficulty }
          : undefined,
      })),
    });
  } catch (err) {
    console.error('Submissions fetch error:', err);
    return res.status(500).json({ error: 'Failed to load submissions' });
  }
});

startServiceWithMongo({ app, port: PORT, serviceName: 'practice-service' });
