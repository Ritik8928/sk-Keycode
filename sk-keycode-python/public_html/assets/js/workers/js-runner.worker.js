/* SK KeyCode — Isolated JavaScript Execution Web Worker (No DOM, Network APIs Disabled) */
'use strict';

// Mask network and dynamic script loading APIs inside the worker scope
var SHADOWED_APIS = [
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'importScripts',
  'indexedDB',
  'caches',
  'BroadcastChannel',
];
SHADOWED_APIS.forEach(function (name) {
  try {
    Object.defineProperty(self, name, {
      value: undefined,
      writable: false,
      configurable: false,
    });
  } catch (_) {
    try {
      self[name] = undefined;
    } catch (_) {}
  }
});

function formatValue(v) {
  if (typeof v === 'string') return v;
  if (v === undefined) return 'undefined';
  if (v === null) return 'null';
  if (typeof v === 'object') {
    try {
      return JSON.stringify(v, null, 2);
    } catch (_) {
      return String(v);
    }
  }
  return String(v);
}

self.onmessage = function (ev) {
  var msg = ev.data || {};
  var mode = msg.mode || 'run';
  var code = String(msg.code || '');
  var stdinText = String(msg.stdin || '');
  var stdinLines = stdinText.length ? stdinText.replace(/\r\n/g, '\n').split('\n') : [];
  var stdinIdx = 0;

  var logs = [];
  var stderrLogs = [];

  var sandboxConsole = {
    log: function () {
      logs.push(Array.prototype.slice.call(arguments).map(formatValue).join(' '));
    },
    info: function () {
      logs.push(Array.prototype.slice.call(arguments).map(formatValue).join(' '));
    },
    warn: function () {
      logs.push('[warn] ' + Array.prototype.slice.call(arguments).map(formatValue).join(' '));
    },
    error: function () {
      stderrLogs.push(Array.prototype.slice.call(arguments).map(formatValue).join(' '));
    },
    table: function (data) {
      logs.push(formatValue(data));
    },
  };

  var readlineFn = function () {
    return stdinIdx < stdinLines.length ? stdinLines[stdinIdx++] : '';
  };

  var start = performance.now();

  try {
    if (mode === 'practice') {
      var fnName = String(msg.functionName || 'solve').replace(/[^a-zA-Z0-9_$]/g, '');
      var testCases = Array.isArray(msg.testCases) ? msg.testCases : [];
      var factory = new Function(
        'console',
        'readline',
        'readLine',
        'fetch',
        'XMLHttpRequest',
        'WebSocket',
        'EventSource',
        'importScripts',
        '"use strict";\n' +
          code +
          '\nreturn typeof ' + fnName + ' === "function" ? ' + fnName + ' : null;'
      );
      var targetFn = factory(
        sandboxConsole,
        readlineFn,
        readlineFn,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined
      );

      if (typeof targetFn !== 'function') {
        self.postMessage({
          ok: false,
          stderr: 'Function "' + fnName + '" was not found in your JavaScript submission.',
          runtimeMs: Math.round(performance.now() - start),
        });
        return;
      }

      var results = testCases.map(function (tc) {
        try {
          var args = Array.isArray(tc.args) ? tc.args : [];
          var clonedArgs = JSON.parse(JSON.stringify(args));
          var val = targetFn.apply(null, clonedArgs);
          return { actual: JSON.stringify(val) };
        } catch (caseErr) {
          return {
            actual: 'ERROR: ' + (caseErr && caseErr.message ? caseErr.message : String(caseErr)),
          };
        }
      });

      self.postMessage({
        ok: true,
        results: results,
        stdout: logs.join('\n'),
        runtimeMs: Math.round(performance.now() - start),
      });
      return;
    }

    // CodeLab free-run mode
    var runner = new Function(
      'console',
      'readline',
      'readLine',
      'prompt',
      'fetch',
      'XMLHttpRequest',
      'WebSocket',
      'EventSource',
      'importScripts',
      '"use strict";\n' + code
    );
    var returnVal = runner(
      sandboxConsole,
      readlineFn,
      readlineFn,
      readlineFn,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined
    );

    if (logs.length === 0 && returnVal !== undefined) {
      logs.push(formatValue(returnVal));
    }

    self.postMessage({
      ok: true,
      output: logs.join('\n') || '(Program finished cleanly with no stdout)',
      stderr: stderrLogs.join('\n'),
      runtimeMs: Math.round(performance.now() - start),
    });
  } catch (err) {
    self.postMessage({
      ok: false,
      output: logs.join('\n'),
      stderr: (err && err.stack ? err.message : String(err)),
      runtimeMs: Math.round(performance.now() - start),
    });
  }
};
