const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { spawn } = require('child_process');
const { z } = require('zod');

const { getConnectionStatus, requireDbMiddleware, startServiceWithMongo, mongoose } = require('../../shared/db');
const { Assignment, Submission, User } = require('../../shared/models');
const { authenticateToken, isOwnerOrAdmin, cookieParser } = require('../../shared/authMiddleware');

const app = express();
const PORT = process.env.PORT || 4005;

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

function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

let SkMod = null;
function getSkulpt() {
  if (!SkMod) {
    try {
      SkMod = require('skulpt');
    } catch {
      SkMod = require('../../editor-service/node_modules/skulpt');
    }
  }
  return SkMod;
}

function toPythonLiteral(val) {
  if (val === null || val === undefined) return 'None';
  if (typeof val === 'boolean') return val ? 'True' : 'False';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'None';
  if (typeof val === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) return `[${val.map(toPythonLiteral).join(', ')}]`;
  return `{${Object.entries(val)
    .map(([k, v]) => `${JSON.stringify(k)}: ${toPythonLiteral(v)}`)
    .join(', ')}}`;
}

function runIsolatedNodeScript(script, timeoutMs = 2500) {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let settled = false;
    const proc = spawn(process.execPath, ['-e', script], {
      env: {},
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        proc.kill('SIGKILL');
        resolve({ ok: false, stdout, stderr: 'Execution timed out (limit: 2.5s)' });
      }
    }, timeoutMs);
    proc.stdout.on('data', (d) => {
      if (stdout.length < 65536) stdout += d.toString();
    });
    proc.stderr.on('data', (d) => {
      if (stderr.length < 16384) stderr += d.toString();
    });
    proc.on('error', (err) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        const spawnBlocked = Boolean(err && ['EPERM', 'EAGAIN', 'ENOENT'].includes(err.code));
        resolve({ ok: false, spawnBlocked, stdout, stderr: err.message });
      }
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        resolve({ ok: code === 0, stdout: stdout.trim(), stderr: stderr.trim() });
      }
    });
  });
}

async function evaluateJavaScript(code, functionName, testCases) {
  const start = Date.now();
  const payload = JSON.stringify({ code, functionName, testCases });
  const runner = `
const vm = require('vm');
const data = ${payload};
const results = [];
let passedCount = 0;
for (let i = 0; i < data.testCases.length; i++) {
  const tc = data.testCases[i];
  try {
    const sandbox = { result: null, args: JSON.parse(JSON.stringify(tc.args)) };
    vm.createContext(sandbox);
    const fn = data.functionName;
    const script = data.code + "\\nconst __skFn = typeof " + fn + " === 'function' ? " + fn + " : (typeof solve === 'function' ? solve : null);\\nif (!__skFn) { throw new Error('Define function ' + fn + '(...) in your code'); }\\nresult = __skFn(...args);";
    vm.runInContext(script, sandbox, { timeout: 2000 });
    const passed = JSON.stringify(sandbox.result) === JSON.stringify(tc.expected);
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
      actual: 'Error: ' + (err && err.message ? err.message : String(err)),
    });
  }
}
process.stdout.write(JSON.stringify({ passedCount, totalCount: data.testCases.length, results }));
`;

  const execRes = await runIsolatedNodeScript(runner, 5000);
  if (execRes.spawnBlocked) {
    const err = new Error(
      `JavaScript challenge execution is unavailable because subprocess sandboxing is restricted (${execRes.stderr || 'spawn blocked'}).`
    );
    err.statusCode = 503;
    throw err;
  }
  if (execRes.ok && execRes.stdout) {
    try {
      const parsed = JSON.parse(execRes.stdout);
      return {
        passedCount: parsed.passedCount,
        totalCount: parsed.totalCount,
        status: parsed.passedCount === parsed.totalCount ? 'ACCEPTED' : 'WRONG_ANSWER',
        runtimeMs: Date.now() - start,
        results: parsed.results,
      };
    } catch {
      // fall through to error formatting
    }
  }
  return {
    passedCount: 0,
    totalCount: testCases.length,
    status: 'WRONG_ANSWER',
    runtimeMs: Date.now() - start,
    results: testCases.map((tc, idx) => ({
      caseIndex: idx + 1,
      passed: false,
      input: JSON.stringify(tc.args),
      expected: JSON.stringify(tc.expected),
      actual: `Error: ${execRes.stderr || 'JavaScript execution failed'}`,
    })),
  };
}

async function evaluatePython(code, functionName, testCases) {
  const start = Date.now();
  const Sk = getSkulpt();
  const results = [];
  let passedCount = 0;

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    try {
      const argsLit = toPythonLiteral(tc.args);
      const harness = `${code}\n__sk_fn = globals().get(${JSON.stringify(functionName)}) or globals().get("solve")\nif __sk_fn is None:\n  raise NameError("Define function ${functionName}(...) in your code")\n__sk_res = __sk_fn(*${argsLit})\n`;
      Sk.configure({
        output: () => {},
        read: (x) => {
          if (!Sk.builtinFiles || !Sk.builtinFiles.files || Sk.builtinFiles.files[x] === undefined) {
            throw new Error(`Module not found: '${x}'`);
          }
          return Sk.builtinFiles.files[x];
        },
        __future__: Sk.python3,
        execLimit: 2500,
      });
      const mod = await Sk.misceval.asyncToPromise(() =>
        Sk.importMainWithBody('<stdin>', false, harness, true)
      );
      const pyVal = mod?.$d?.__sk_res;
      const actualVal = pyVal !== undefined ? Sk.ffi.remapToJs(pyVal) : null;
      const passed = deepEqual(actualVal, tc.expected);
      if (passed) passedCount++;
      results.push({
        caseIndex: i + 1,
        passed,
        input: JSON.stringify(tc.args),
        expected: JSON.stringify(tc.expected),
        actual: JSON.stringify(actualVal),
      });
    } catch (err) {
      results.push({
        caseIndex: i + 1,
        passed: false,
        input: JSON.stringify(tc.args),
        expected: JSON.stringify(tc.expected),
        actual: `Error: ${err ? err.toString() : 'Python execution failed'}`,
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
      evalResult = await evaluateJavaScript(code, problem.functionName || 'solve', testCases);
    } else if (language === 'python') {
      evalResult = await evaluatePython(code, problem.functionName || 'solve', testCases);
    } else {
      return res.status(400).json({
        error: 'Live C++ challenge grading requires a C++ compiler on the server. Please submit in JavaScript or Python for live test execution.',
      });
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
    if (err?.statusCode === 503) {
      return res.status(503).json({ error: err.message });
    }
    console.error('Submit solution error:', err);
    return res.status(500).json({ error: 'Submission evaluation failed' });
  }
});

app.get('/api/practice/submissions/:userId', authenticateToken, async (req, res) => {
  try {
    const rawParam = req.params.userId.trim();
    let targetUserId = rawParam === 'me' ? req.user.userId : rawParam;
    if (!mongoose.isValidObjectId(targetUserId)) {
      const upper = targetUserId.toUpperCase();
      const u = await User.findOne(
        { $or: [{ studentId: upper }, { registrationId: upper }, { officialStudentId: upper }] },
        { _id: 1 }
      ).lean();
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

if (require.main === module) {
  startServiceWithMongo({ app, port: PORT, serviceName: 'practice-service' });
}

module.exports = { app };
