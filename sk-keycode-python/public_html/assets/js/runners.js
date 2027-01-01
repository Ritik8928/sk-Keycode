/* SK KeyCode — Unified Browser Web Worker & Optional External Sandbox Runner */
(function (global) {
  'use strict';

  var WORKER_PATHS = {
    javascript: '/assets/js/workers/js-runner.worker.js',
    sql: '/assets/js/workers/sql-runner.worker.js',
    python: '/assets/js/workers/py-runner.worker.js?v=20270102',
    cpp: '/assets/js/workers/cpp-runner.worker.js',
    c: '/assets/js/workers/cpp-runner.worker.js',
  };

  var REUSABLE_LANGS = { python: true, sql: true };
  var persistentWorkers = {};
  var sessionCounter = 0;
  var activePythonSession = null;

  function terminatePersistentWorker(lang) {
    var key = String(lang || '').toLowerCase();
    if (key === 'python' && activePythonSession) {
      var prev = activePythonSession;
      activePythonSession = null;
      prev.abortSilently();
    }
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
        if (data.status === 'loading' || data.status === 'running') {
          if (typeof onStatus === 'function') onStatus(data.message || 'Loading WASM runtime...');
          return;
        }
        if (data.type === 'stdout') {
          return;
        }
        if (data.type === 'input_request') {
          worker.postMessage({ type: 'stdin_eof', runId: data.runId });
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

  function startPythonSession(code, stdin, callbacks) {
    var cb = callbacks || {};
    var EXEC_TIMEOUT_MS = 15000;
    var LOAD_TIMEOUT_MS = 35000;
    var settled = false;
    var awaitingInput = false;
    var runId = 'py_run_' + (++sessionCounter) + '_' + Date.now();
    var accumulatedOutput = '';
    var totalCpuMs = 0;
    var cpuSliceStart = 0;
    var timer = null;
    var worker = null;

    if (activePythonSession) {
      terminatePersistentWorker('python');
    }

    function clearWatchdog() {
      if (timer) {
        global.clearTimeout(timer);
        timer = null;
      }
    }

    function armWatchdog(ms, label) {
      clearWatchdog();
      timer = global.setTimeout(function () {
        finalize(
          {
            ok: false,
            output: accumulatedOutput,
            stderr: label || ('Time Limit Exceeded (' + ms + 'ms) — terminated inside isolated browser Web Worker.'),
            runtimeMs: totalCpuMs + (cpuSliceStart ? Math.round(performance.now() - cpuSliceStart) : ms),
          },
          true
        );
      }, ms);
    }

    function detachWorker(forceKill) {
      if (worker) {
        worker.onmessage = null;
        worker.onerror = null;
        if (forceKill) {
          try { worker.terminate(); } catch (_) {}
          if (persistentWorkers.python === worker) {
            delete persistentWorkers.python;
          }
        }
      }
    }

    function finalize(res, forceKill) {
      if (settled) return;
      settled = true;
      awaitingInput = false;
      clearWatchdog();
      if (activePythonSession === ctrl) {
        activePythonSession = null;
      }
      detachWorker(forceKill);
      if (typeof cb.onDone === 'function') {
        cb.onDone(res);
      }
    }

    var ctrl = {
      submitInput: function (val) {
        if (settled || !awaitingInput || !worker) return false;
        awaitingInput = false;
        cpuSliceStart = performance.now();
        armWatchdog(EXEC_TIMEOUT_MS);
        worker.postMessage({
          type: 'stdin_reply',
          runId: runId,
          value: val === undefined || val === null ? '' : String(val),
        });
        return true;
      },
      sendEof: function () {
        if (settled || !awaitingInput || !worker) return false;
        awaitingInput = false;
        cpuSliceStart = performance.now();
        armWatchdog(EXEC_TIMEOUT_MS);
        worker.postMessage({
          type: 'stdin_eof',
          runId: runId,
        });
        return true;
      },
      cancel: function () {
        if (settled) return;
        settled = true;
        awaitingInput = false;
        clearWatchdog();
        if (activePythonSession === ctrl) {
          activePythonSession = null;
        }
        detachWorker(true);
      },
      abortSilently: function () {
        settled = true;
        awaitingInput = false;
        clearWatchdog();
        detachWorker(false);
      },
    };

    try {
      if (persistentWorkers.python) {
        worker = persistentWorkers.python;
      } else {
        worker = new global.Worker(WORKER_PATHS.python);
        persistentWorkers.python = worker;
      }
    } catch (err) {
      global.setTimeout(function () {
        finalize(
          {
            ok: false,
            output: '',
            stderr: 'Web Worker initialization failed: ' + (err && err.message ? err.message : String(err)),
            runtimeMs: 0,
          },
          true
        );
      }, 0);
      return ctrl;
    }

    activePythonSession = ctrl;
    armWatchdog(
      LOAD_TIMEOUT_MS,
      'Python 3 WASM initialization timed out (' + LOAD_TIMEOUT_MS + 'ms) — check your network connection or try again.'
    );

    worker.onmessage = function (ev) {
      if (settled) return;
      var data = ev.data || {};
      if (data.status === 'loading') {
        if (typeof cb.onStatus === 'function') {
          cb.onStatus(data.message || 'Initializing Python 3 WASM runtime...');
        }
        return;
      }
      if (data.runId && data.runId !== runId) return;

      if (data.status === 'running' || data.type === 'status') {
        if (!cpuSliceStart) cpuSliceStart = performance.now();
        armWatchdog(EXEC_TIMEOUT_MS);
        if (typeof cb.onStatus === 'function' && data.message) {
          cb.onStatus(data.message);
        }
        return;
      }

      if (data.type === 'stdout') {
        var chunk = String(data.text || '');
        accumulatedOutput += chunk;
        if (typeof cb.onStdout === 'function') {
          cb.onStdout(chunk);
        }
        return;
      }

      if (data.type === 'input_request') {
        clearWatchdog();
        if (cpuSliceStart) {
          totalCpuMs += Math.max(0, Math.round(performance.now() - cpuSliceStart));
          cpuSliceStart = 0;
        }
        awaitingInput = true;
        if (typeof cb.onPrompt === 'function') {
          cb.onPrompt(data.prompt === undefined || data.prompt === null ? '' : String(data.prompt));
        }
        return;
      }

      if (data.type === 'done' || typeof data.ok === 'boolean') {
        if (cpuSliceStart) {
          totalCpuMs += Math.max(0, Math.round(performance.now() - cpuSliceStart));
          cpuSliceStart = 0;
        }
        finalize(
          {
            ok: Boolean(data.ok),
            output: data.output !== undefined ? String(data.output) : accumulatedOutput,
            stderr: data.stderr ? String(data.stderr) : '',
            runtimeMs: totalCpuMs || (data.runtimeMs || 0),
          },
          false
        );
      }
    };

    worker.onerror = function (err) {
      finalize(
        {
          ok: false,
          output: accumulatedOutput,
          stderr: (err && err.message) || 'Python worker execution failed cleanly.',
          runtimeMs: totalCpuMs,
        },
        true
      );
    };

    worker.postMessage({
      type: 'run',
      mode: 'run',
      runId: runId,
      code: String(code || ''),
      stdin: String(stdin || ''),
      allowPrompt: true,
    });

    return ctrl;
  }

  global.SKRunners = {
    runCodeLab: runCodeLab,
    startPythonSession: startPythonSession,
    evaluatePracticeCases: evaluatePracticeCases,
    terminateWorker: terminatePersistentWorker,
  };
})(window);
