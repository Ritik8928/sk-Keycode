/* SK KeyCode — Isolated C/C++ JSCPP Subset Interpreter Web Worker */
'use strict';

var JSCPP_URL = 'https://cdn.jsdelivr.net/npm/jscpp@2.0.5/dist/JSCPP.es5.min.js';
var JSCPP_LOADED = false;

function ensureJscpp() {
  if (JSCPP_LOADED && typeof JSCPP !== 'undefined') return JSCPP;
  importScripts(JSCPP_URL);
  if (typeof JSCPP === 'undefined') {
    throw new Error('JSCPP browser C/C++ interpreter script failed to load.');
  }
  JSCPP_LOADED = true;
  return JSCPP;
}

function formatJscppDiagnostic(message, source) {
  var msg = String(message || 'C/C++ compilation or runtime error');
  var hints = [];
  if (msg.indexOf('std') !== -1 || /std::/.test(source)) {
    hints.push(
      'JSCPP subset note: Avoid std:: namespace prefixes unless supported, or add "using namespace std;" and use standard iostream cin/cout.'
    );
  }
  if (/#include\s*<(vector|map|unordered_map|set|algorithm|bits\/stdc\+\+\.h)>/.test(source)) {
    hints.push(
      'STL container headers (<vector>, <map>, <algorithm>, <bits/stdc++.h>) require an external GCC sandbox; JSCPP supports core C/C++ control flow, pointers, structs, arrays, and iostream/stdio.'
    );
  }
  return hints.length ? msg + '\n\n' + hints.join('\n') : msg;
}

self.onmessage = function (ev) {
  var msg = ev.data || {};
  var code = String(msg.code || '');
  var stdinText = String(msg.stdin || '');
  var start = performance.now();

  try {
    var runtime = ensureJscpp();
    var output = '';
    var exitCode = runtime.run(code, stdinText, {
      stdio: {
        write: function (s) {
          output += s;
        },
      },
      unsigned_overflow: 'warn',
      maxTimeout: 2500,
    });

    self.postMessage({
      ok: true,
      output:
        (output || '(Program finished cleanly with no stdout)') +
        '\n\n[Process exited with code ' + exitCode + ' | Browser JSCPP C/C++ subset interpreter]',
      stderr: '',
      isFallbackSubset: true,
      runtimeMs: Math.round(performance.now() - start),
    });
  } catch (err) {
    self.postMessage({
      ok: false,
      output: '',
      stderr: formatJscppDiagnostic(err && err.message ? err.message : String(err), code),
      isFallbackSubset: true,
      runtimeMs: Math.round(performance.now() - start),
    });
  }
};
