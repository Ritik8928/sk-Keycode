const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { z } = require('zod');
const initSqlJs = require('sql.js');
const JSCPP = require('JSCPP');
const Sk = require('skulpt');

const { getConnectionStatus, requireDbMiddleware, startServiceWithDb } = require('../../shared/db');
const { isValidRecordId } = require('../../shared/repositories/common');
const snippetRepo = require('../../shared/repositories/snippetRepo');
const { authenticateToken, cookieParser } = require('../../shared/authMiddleware');

const app = express();
const PORT = process.env.PORT || 4003;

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

const runSchema = z.object({
  language: z.enum(['javascript', 'python', 'cpp', 'c', 'java', 'sql']),
  code: z.string().min(1, 'Code cannot be empty').max(50000),
  stdin: z.string().optional().default(''),
});

const snippetSchema = z.object({
  title: z.string().min(1).max(120),
  language: z.string().min(1),
  code: z.string().min(1),
  stdin: z.string().optional().nullable(),
  output: z.string().optional().nullable(),
  executionTimeMs: z.number().int().optional().nullable(),
});

let sqlEnginePromise = null;
function getSqlJs() {
  if (!sqlEnginePromise) {
    sqlEnginePromise = initSqlJs();
  }
  return sqlEnginePromise;
}

function executeJavaScript(code, stdin) {
  return new Promise((resolve) => {
    const start = Date.now();
    const payload = JSON.stringify({ code, stdin: stdin || '' });
    const runner = `
const vm = require('vm');
const { code, stdin } = ${payload};
const logs = [];
const errors = [];
const inputLines = (stdin || '').split(/\\r?\\n/);
let inputIdx = 0;
const sandbox = {
  console: {
    log: (...args) => logs.push(args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')),
    info: (...args) => logs.push(args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')),
    error: (...args) => errors.push(args.map((a) => String(a)).join(' ')),
    warn: (...args) => logs.push(args.map((a) => String(a)).join(' ')),
    table: (data) => logs.push(JSON.stringify(data, null, 2)),
  },
  readline: () => (inputIdx < inputLines.length ? inputLines[inputIdx++] : ''),
  prompt: () => (inputIdx < inputLines.length ? inputLines[inputIdx++] : ''),
  JSON, Math, Date, Array, Object, String, Number, Boolean, Map, Set, RegExp, parseInt, parseFloat, isNaN,
};
try {
  vm.createContext(sandbox);
  const result = vm.runInContext(code, sandbox, { timeout: 2500 });
  if (logs.length === 0 && result !== undefined) {
    logs.push(typeof result === 'object' ? JSON.stringify(result, null, 2) : String(result));
  }
  process.stdout.write(JSON.stringify({ stdout: logs.join('\\n') || '(Program exited with no output)', stderr: errors.join('\\n'), exitCode: 0 }));
} catch (err) {
  process.stdout.write(JSON.stringify({ stdout: logs.join('\\n'), stderr: err && err.message ? err.message : String(err), exitCode: 1 }));
}
`;
    let stdout = '';
    let stderr = '';
    let finished = false;
    const proc = spawn(process.execPath, ['-e', runner], {
      env: {},
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        proc.kill('SIGKILL');
        resolve({
          stdout: '',
          stderr: 'Execution timed out (limit: 3s)',
          exitCode: 124,
          executionTimeMs: Date.now() - start,
          runtime: 'Node.js Isolated Sandbox',
        });
      }
    }, 3000);
    proc.stdout.on('data', (d) => {
      if (stdout.length < 65536) stdout += d.toString();
    });
    proc.stderr.on('data', (d) => {
      if (stderr.length < 16384) stderr += d.toString();
    });
    proc.on('error', (err) => {
      clearTimeout(timer);
      if (!finished) {
        finished = true;
        const restricted = err && ['EPERM', 'EAGAIN', 'ENOENT'].includes(err.code);
        resolve({
          stdout: '',
          stderr: restricted
            ? `JavaScript sandbox subprocess is unavailable in this hosting environment (${err.code}).`
            : err.message,
          exitCode: 1,
          executionTimeMs: Date.now() - start,
          runtime: restricted ? 'Node.js Sandbox Unavailable' : 'Node.js Isolated Sandbox',
        });
      }
    });
    proc.on('close', () => {
      clearTimeout(timer);
      if (finished) return;
      finished = true;
      try {
        const parsed = JSON.parse(stdout);
        resolve({
          stdout: parsed.stdout,
          stderr: parsed.stderr,
          exitCode: parsed.exitCode,
          executionTimeMs: Date.now() - start,
          runtime: 'Node.js Isolated Sandbox',
        });
      } catch {
        resolve({
          stdout,
          stderr: stderr || 'Execution failed',
          exitCode: 1,
          executionTimeMs: Date.now() - start,
          runtime: 'Node.js Isolated Sandbox',
        });
      }
    });
  });
}

async function executePythonSkulpt(code, stdin) {
  const start = Date.now();
  let stdout = '';
  const inputLines = (stdin || '').split(/\r?\n/);
  let inputIdx = 0;

  Sk.configure({
    output: (text) => {
      stdout += text;
    },
    read: (x) => {
      if (!Sk.builtinFiles || !Sk.builtinFiles.files || Sk.builtinFiles.files[x] === undefined) {
        throw new Error(`Module or file not found: '${x}'`);
      }
      return Sk.builtinFiles.files[x];
    },
    inputfun: () => (inputIdx < inputLines.length ? inputLines[inputIdx++] : ''),
    __future__: Sk.python3,
    execLimit: 3500,
  });

  try {
    await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody('<stdin>', false, code, true));
    return {
      stdout: stdout.trimEnd() || '(Program exited with no output)',
      stderr: '',
      exitCode: 0,
      executionTimeMs: Date.now() - start,
      runtime: 'Python 3 Sandbox (Skulpt)',
    };
  } catch (err) {
    return {
      stdout: stdout.trimEnd(),
      stderr: err ? err.toString() : 'Python execution error',
      exitCode: 1,
      executionTimeMs: Date.now() - start,
      runtime: 'Python 3 Sandbox (Skulpt)',
    };
  }
}

function formatJscppDiagnostic(language, code, rawErr) {
  const langUpper = String(language || 'cpp').toUpperCase();
  const compilerName = language === 'cpp' ? 'g++' : 'gcc';
  const rawMsg = rawErr ? (rawErr.message || String(rawErr)) : 'Compilation/Runtime error';
  const hints = [
    `Fallback runtime note: native ${compilerName} is unavailable on this host, so ${langUpper} executes via the JSCPP subset interpreter (full GCC/STL compilation is not supported).`,
  ];

  if (language === 'cpp') {
    if (/\bstd::/.test(code)) {
      hints.push(
        "Syntax hint: JSCPP does not support 'std::' namespace prefixes (e.g. 'std::cout' or 'std::endl'). Add 'using namespace std;' and use 'cout' / 'cin' / 'endl' directly."
      );
    }
    if (
      /#\s*include\s*<\s*(?:vector|map|unordered_map|set|unordered_set|algorithm|bits\/stdc\+\+\.h|string|queue|stack|deque|sstream)\s*>/.test(
        code
      )
    ) {
      hints.push(
        'Header hint: C++ STL container/algorithm headers (<vector>, <map>, <algorithm>, <string>, <bits/stdc++.h>) are unsupported without a native g++ compiler.'
      );
    }
  }

  return `${hints.join('\n')}\n\nJSCPP detail:\n${rawMsg}`;
}

function executeCppOrCJSCPP(language, code, stdin) {
  const start = Date.now();
  let stdout = '';
  const runtimeLabel = `${language.toUpperCase()} Fallback Subset (JSCPP — no g++/GCC STL)`;
  try {
    const exitCode = JSCPP.run(code, stdin || '', {
      stdio: {
        write: (s) => {
          stdout += s;
        },
      },
      unsigned_overflow: 'warn',
      maxExecutionTime: 3000,
    });
    return {
      stdout: stdout.trimEnd() || '(Program exited with no output)',
      stderr: '',
      exitCode: typeof exitCode === 'number' ? exitCode : 0,
      executionTimeMs: Date.now() - start,
      runtime: runtimeLabel,
    };
  } catch (err) {
    return {
      stdout: stdout.trimEnd(),
      stderr: formatJscppDiagnostic(language, code, err),
      exitCode: 1,
      executionTimeMs: Date.now() - start,
      runtime: runtimeLabel,
    };
  }
}

function formatSqlTables(results) {
  if (!results || results.length === 0) {
    return 'Query executed successfully (0 rows returned).';
  }
  return results
    .map((table) => {
      const cols = table.columns || [];
      const rows = table.values || [];
      const widths = cols.map((c, idx) =>
        Math.max(c.length, ...rows.map((r) => String(r[idx] ?? 'NULL').length))
      );
      const sep = '+' + widths.map((w) => '-'.repeat(w + 2)).join('+') + '+';
      const fmtRow = (vals) =>
        '| ' + vals.map((v, i) => String(v ?? 'NULL').padEnd(widths[i])).join(' | ') + ' |';
      return [sep, fmtRow(cols), sep, ...rows.map(fmtRow), sep, `(${rows.length} row${rows.length === 1 ? '' : 's'})`].join(
        '\n'
      );
    })
    .join('\n\n');
}

async function executeSql(code) {
  const start = Date.now();
  try {
    const SQL = await getSqlJs();
    const db = new SQL.Database();
    db.run(`
      CREATE TABLE admissions (
        id INTEGER PRIMARY KEY,
        application_id TEXT UNIQUE,
        full_name TEXT,
        course TEXT,
        batch_timing TEXT,
        city TEXT,
        state TEXT,
        status TEXT
      );
      INSERT INTO admissions VALUES
        (1, 'APP00001', 'Riya Verma', 'Full Stack', 'Evening', 'Pune', 'Maharashtra', 'IN_PROCESS'),
        (2, 'APP00002', 'Aarav Sharma', 'DSA', 'Morning', 'Mumbai', 'Maharashtra', 'APPROVED'),
        (3, 'APP00003', 'Kabir Mehta', 'Python', 'Weekend', 'Delhi', 'Delhi', 'IN_PROCESS'),
        (4, 'APP00004', 'Ananya Patel', 'Java', 'Evening', 'Ahmedabad', 'Gujarat', 'APPROVED');

      CREATE TABLE courses (
        id INTEGER PRIMARY KEY,
        name TEXT,
        duration_weeks INTEGER,
        fee_inr INTEGER
      );
      INSERT INTO courses VALUES
        (1, 'C & C++ Mastery', 12, 5000),
        (2, 'Java + DSA Track', 16, 6500),
        (3, 'Python & SQL Pro', 10, 5500),
        (4, 'Full Stack', 20, 12000);
    `);

    const results = db.exec(code);
    db.close();
    return {
      stdout: formatSqlTables(results),
      stderr: '',
      exitCode: 0,
      executionTimeMs: Date.now() - start,
      runtime: 'SQLite 3 Engine (sql.js)',
    };
  } catch (err) {
    return {
      stdout: '',
      stderr: err.message || String(err),
      exitCode: 1,
      executionTimeMs: Date.now() - start,
      runtime: 'SQLite 3 Engine (sql.js)',
    };
  }
}

function runCommand(cmd, args, stdin, timeoutMs = 4000) {
  return new Promise((resolve) => {
    const start = Date.now();
    let stdout = '';
    let stderr = '';
    let finished = false;

    let proc;
    try {
      proc = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (err) {
      return resolve({ ok: false, notFound: true, stderr: err.message, executionTimeMs: 0 });
    }

    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        proc.kill('SIGKILL');
        resolve({
          ok: false,
          stdout,
          stderr: 'Execution timed out (limit: 4s)',
          exitCode: 124,
          executionTimeMs: Date.now() - start,
        });
      }
    }, timeoutMs);

    proc.stdout.on('data', (d) => {
      stdout += d.toString();
    });
    proc.stderr.on('data', (d) => {
      stderr += d.toString();
    });

    proc.on('error', (err) => {
      clearTimeout(timer);
      if (!finished) {
        finished = true;
        resolve({ ok: false, notFound: err.code === 'ENOENT', stderr: err.message, executionTimeMs: Date.now() - start });
      }
    });

    proc.on('close', (code) => {
      clearTimeout(timer);
      if (!finished) {
        finished = true;
        const isWinStoreStub =
          code === 9009 || stderr.includes('Microsoft Store') || stderr.includes('App execution aliases');
        resolve({
          ok: code === 0,
          notFound: isWinStoreStub,
          stdout: stdout.trimEnd(),
          stderr: stderr.trimEnd(),
          exitCode: code,
          executionTimeMs: Date.now() - start,
        });
      }
    });

    if (stdin) proc.stdin.write(stdin);
    proc.stdin.end();
  });
}

function executeJavaUnavailable(executionTimeMs = 0) {
  return {
    stdout: '',
    stderr:
      'Java execution is unsupported in this hosting environment because a JDK (javac/java) is not installed on the server.',
    exitCode: 1,
    executionTimeMs,
    runtime: 'JDK Unavailable',
  };
}

function tryCreateTempDir() {
  try {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'sk-exec-'));
  } catch {
    return null;
  }
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'editor-service', port: PORT, database: getConnectionStatus() });
});

app.post('/api/editor/run', authenticateToken, async (req, res) => {
  try {
    const parsed = runSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const { language, code, stdin } = parsed.data;

    if (language === 'javascript') return res.json(await executeJavaScript(code, stdin));
    if (language === 'sql') return res.json(await executeSql(code));

    const tmpDir = tryCreateTempDir();
    try {
      if (language === 'python') {
        if (tmpDir) {
          const file = path.join(tmpDir, 'main.py');
          fs.writeFileSync(file, code, 'utf8');
          const pyRes = await runCommand('python', [file], stdin);
          if (!pyRes.notFound) {
            return res.json({
              stdout: pyRes.stdout || '(No output)',
              stderr: pyRes.stderr,
              exitCode: pyRes.exitCode,
              executionTimeMs: pyRes.executionTimeMs,
              runtime: 'Python 3',
            });
          }
        }
        return res.json(await executePythonSkulpt(code, stdin));
      }

      if (language === 'cpp' || language === 'c') {
        if (tmpDir) {
          const ext = language === 'cpp' ? 'cpp' : 'c';
          const compiler = language === 'cpp' ? 'g++' : 'gcc';
          const srcFile = path.join(tmpDir, `main.${ext}`);
          const outFile = path.join(tmpDir, process.platform === 'win32' ? 'main.exe' : 'main.out');
          fs.writeFileSync(srcFile, code, 'utf8');
          const comp = await runCommand(compiler, [srcFile, '-o', outFile], '');
          if (!comp.notFound) {
            if (!comp.ok) {
              return res.json({
                stdout: '',
                stderr: comp.stderr || 'Compilation error',
                exitCode: comp.exitCode || 1,
                executionTimeMs: comp.executionTimeMs,
                runtime: compiler.toUpperCase(),
              });
            }
            const runRes = await runCommand(outFile, [], stdin);
            return res.json({
              stdout: runRes.stdout || '(No output)',
              stderr: runRes.stderr,
              exitCode: runRes.exitCode,
              executionTimeMs: runRes.executionTimeMs,
              runtime: compiler.toUpperCase(),
            });
          }
        }
        return res.json(executeCppOrCJSCPP(language, code, stdin));
      }

      if (language === 'java') {
        if (!tmpDir) {
          return res.json(executeJavaUnavailable(0));
        }
        const javaFile = path.join(tmpDir, 'Main.java');
        fs.writeFileSync(javaFile, code, 'utf8');
        const jc = await runCommand('javac', [javaFile], '');
        if (!jc.notFound) {
          if (!jc.ok) {
            return res.json({
              stdout: '',
              stderr: jc.stderr || 'Java compilation error',
              exitCode: jc.exitCode || 1,
              executionTimeMs: jc.executionTimeMs,
              runtime: 'JDK javac',
            });
          }
          const jr = await runCommand('java', ['-cp', tmpDir, 'Main'], stdin);
          if (!jr.notFound) {
            return res.json({
              stdout: jr.stdout || '(No output)',
              stderr: jr.stderr,
              exitCode: jr.exitCode,
              executionTimeMs: jr.executionTimeMs,
              runtime: 'JDK JVM',
            });
          }
          return res.json(executeJavaUnavailable(jr.executionTimeMs || 0));
        }
        return res.json(executeJavaUnavailable(jc.executionTimeMs || 0));
      }

      return res.status(400).json({ error: `Unsupported language: ${language}` });
    } finally {
      if (tmpDir) {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    }
  } catch (err) {
    console.error('Code execution error:', err);
    return res.status(500).json({ error: 'Execution failed' });
  }
});

/**
 * STRICT ISOLATION: Snippets are private to each authenticated student (req.user.userId).
 * Admin can optionally inspect ?userId=..., students ALWAYS see and modify ONLY their own snippets.
 */
app.get('/api/editor/snippets', authenticateToken, async (req, res) => {
  try {
    const targetUserId =
      req.user.role === 'ADMIN' && req.query.userId ? String(req.query.userId) : req.user.userId;
    const snippets = await snippetRepo.listSnippetsByUserId(targetUserId, 30);
    return res.json({ snippets });
  } catch (err) {
    console.error('List snippets error:', err);
    return res.status(500).json({ error: 'Failed to load snippets' });
  }
});

app.post('/api/editor/snippets', authenticateToken, async (req, res) => {
  try {
    const parsed = snippetSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const snippet = await snippetRepo.createSnippet({
      ...parsed.data,
      userId: req.user.userId, // Strictly from verified session!
    });
    return res.status(201).json({ snippet });
  } catch (err) {
    console.error('Save snippet error:', err);
    return res.status(500).json({ error: 'Failed to save snippet' });
  }
});

app.delete('/api/editor/snippets/:id', authenticateToken, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid snippet ID' });
    }
    const existing = await snippetRepo.findSnippetById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Snippet not found' });
    if (existing.userId !== req.user.userId && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Forbidden: You can only delete your own snippets.' });
    }
    await snippetRepo.deleteSnippetById(existing.id);
    return res.json({ deleted: true });
  } catch (err) {
    console.error('Delete snippet error:', err);
    return res.status(500).json({ error: 'Failed to delete snippet' });
  }
});

if (require.main === module) {
  startServiceWithDb({ app, port: PORT, serviceName: 'editor-service' });
}

module.exports = {
  app,
  executeCppOrCJSCPP,
  formatJscppDiagnostic,
};
