/* SK KeyCode — Unified Browser Web Worker & Optional External Sandbox Runner */
(function (global) {
  'use strict';

  var WORKER_PATHS = {
    javascript: '/assets/js/workers/js-runner.worker.js',
    sql: '/assets/js/workers/sql-runner.worker.js',
    python: '/assets/js/workers/py-runner.worker.js',
    cpp: '/assets/js/workers/cpp-runner.worker.js',
    c: '/assets/js/workers/cpp-runner.worker.js',
  };

  var REUSABLE_LANGS = { python: true, sql: true };
  var persistentWorkers = {};

  function terminatePersistentWorker(lang) {
    var key = String(lang || '').toLowerCase();
    var w = persistentWorkers[key];
    if (w) {
      try { w.terminate(); } catch (_) {}
      delete persistentWorkers[key];
    }
  }

  function runWorkerWithTimeout(workerPath, payload, timeoutMs, onStatus, poolKey) {
    return new Promise(function (resolve) {
      var settled = false;
      var worker;
      var timer;
      var reusable = Boolean(poolKey && REUSABLE_LANGS[poolKey]);

      var finish = function (res, forceKill) {
        if (settled) return;
        settled = true;
        if (timer) global.clearTimeout(timer);
        if (worker) {
          worker.onmessage = null;
          worker.onerror = null;
          if (!reusable || forceKill) {
            try { worker.terminate(); } catch (_) {}
            if (reusable && persistentWorkers[poolKey] === worker) {
              delete persistentWorkers[poolKey];
            }
          }
        }
        resolve(res);
      };

      try {
        if (reusable && persistentWorkers[poolKey]) {
          worker = persistentWorkers[poolKey];
        } else {
          worker = new global.Worker(workerPath);
          if (reusable) persistentWorkers[poolKey] = worker;
        }
      } catch (err) {
        finish({
          ok: false,
          output: '',
          stderr: 'Web Worker initialization failed: ' + (err && err.message ? err.message : String(err)),
          runtimeMs: 0,
        }, true);
        return;
      }

      timer = global.setTimeout(function () {
        finish({
          ok: false,
          output: '',
          stderr: 'Time Limit Exceeded (' + timeoutMs + 'ms) — terminated inside isolated browser Web Worker.',
          runtimeMs: timeoutMs,
        }, true);
      }, timeoutMs);

      worker.onmessage = function (ev) {
        var data = ev.data || {};
        if (data.status === 'loading') {
          if (typeof onStatus === 'function') onStatus(data.message || 'Loading WASM runtime...');
          return;
        }
        finish(data, false);
      };

      worker.onerror = function (err) {
        finish({
          ok: false,
          output: '',
          stderr: (err && err.message) || 'Worker execution failed cleanly.',
          runtimeMs: 0,
        }, true);
      };

      worker.postMessage(payload);
    });
  }

  async function tryExternalSandboxRun(language, code, stdin) {
    if (!global.SKAuth || !global.SKAuth.getState().user) {
      return { handled: false, status: 0, data: {} };
    }
    try {
      var res = await global.fetch(global.SKConfig.apiUrl('/api/editor/run'), {
        method: 'POST',
        credentials: 'include',
        headers: global.SKApi.getAuthHeaders(),
        body: JSON.stringify({ language: language, code: code, stdin: stdin || '' }),
      });
      var data = await res.json().catch(function () { return {}; });
      if (res.ok && data && data.executed === true) {
        return {
          handled: true,
          result: {
            ok: data.exitCode === 0,
            output: data.stdout || data.output || '',
            stderr: data.stderr || '',
            runtimeMs: data.executionTimeMs || data.runtimeMs || 0,
            mode: 'external_sandbox',
          },
        };
      }
      return { handled: false, status: res.status, data: data };
    } catch (_) {
      return { handled: false, status: 0, data: {} };
    }
  }

  async function runCodeLab(language, code, stdin, onStatus, options) {
    var lang = String(language || 'javascript').toLowerCase();
    var opts = options || {};

    if (lang === 'javascript') {
      return runWorkerWithTimeout(WORKER_PATHS.javascript, { mode: 'run', code: code, stdin: stdin || '' }, 3000, onStatus);
    }

    if (lang === 'sql') {
      return runWorkerWithTimeout(WORKER_PATHS.sql, { code: code }, 8000, onStatus, 'sql');
    }

    if (lang === 'python') {
      return runWorkerWithTimeout(
        WORKER_PATHS.python,
        {
          mode: 'run',
          code: code,
          stdin: stdin || '',
          inputs: Array.isArray(opts.inputs) ? opts.inputs : [],
          allowPrompt: Boolean(opts.allowPrompt),
        },
        18000,
        onStatus,
        'python'
      );
    }

    if (lang === 'c' || lang === 'cpp') {
      if (typeof onStatus === 'function') onStatus('Checking sandbox runner / JSCPP interpreter...');
      var remoteCpp = await tryExternalSandboxRun(lang, code, stdin);
      if (remoteCpp.handled) return remoteCpp.result;
      return runWorkerWithTimeout(WORKER_PATHS.cpp, { code: code, stdin: stdin || '' }, 5000, onStatus);
    }

    if (lang === 'java') {
      if (typeof onStatus === 'function') onStatus('Checking configured Java sandbox...');
      var remoteJava = await tryExternalSandboxRun('java', code, stdin);
      if (remoteJava.handled) return remoteJava.result;
      var msg =
        (remoteJava.data && (remoteJava.data.error || remoteJava.data.message)) ||
        'JDK Unavailable: Live Java compilation requires an external SANDBOX_RUNNER_URL service. Shared cPanel hosting does not execute arbitrary JDK processes inside Flask.';
      return {
        ok: false,
        output: '',
        stderr: msg,
        unsupportedLanguage: 'java',
        runtimeMs: 0,
      };
    }

    return {
      ok: false,
      output: '',
      stderr: 'Unsupported language: ' + lang,
      runtimeMs: 0,
    };
  }

  async function evaluatePracticeCases(language, code, problem, onStatus) {
    var lang = String(language || 'javascript').toLowerCase();
    var fnName = (problem && problem.functionName) || 'solve';
    var testCases = (problem && problem.testCases) || [];

    if (lang === 'javascript') {
      return runWorkerWithTimeout(
        WORKER_PATHS.javascript,
        { mode: 'practice', code: code, functionName: fnName, testCases: testCases },
        3500,
        onStatus
      );
    }

    if (lang === 'python') {
      return runWorkerWithTimeout(
        WORKER_PATHS.python,
        { mode: 'practice', code: code, functionName: fnName, testCases: testCases },
        20000,
        onStatus,
        'python'
      );
    }

    return {
      ok: false,
      stderr:
        'Challenge auto-grading on shared cPanel hosting runs client-side in isolated Web Workers for JavaScript and Python. C++ and Java grading require an external SANDBOX_RUNNER_URL service.',
      unsupportedPracticeLang: lang,
      runtimeMs: 0,
    };
  }

  global.SKRunners = {
    runCodeLab: runCodeLab,
    evaluatePracticeCases: evaluatePracticeCases,
    terminateWorker: terminatePersistentWorker,
  };
})(window);
