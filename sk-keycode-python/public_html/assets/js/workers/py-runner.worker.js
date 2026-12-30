/* SK KeyCode — Isolated Pyodide WASM Python 3 Web Worker */
'use strict';

var PYODIDE_INDEX = 'https://cdn.jsdelivr.net/pyodide/v0.26.2/full/';
var PYODIDE_PROMISE = null;

function ensurePyodide() {
  if (PYODIDE_PROMISE) return PYODIDE_PROMISE;
  self.postMessage({ status: 'loading', message: 'Initializing Python 3 WASM runtime...' });
  importScripts(PYODIDE_INDEX + 'pyodide.js');
  if (typeof loadPyodide !== 'function') {
    throw new Error('Pyodide runtime script could not initialize.');
  }
  PYODIDE_PROMISE = loadPyodide({ indexURL: PYODIDE_INDEX });
  return PYODIDE_PROMISE;
}

self.onmessage = function (ev) {
  var msg = ev.data || {};
  var mode = msg.mode || 'run';
  var code = String(msg.code || '');
  var stdinText = String(msg.stdin || '');
  var start = performance.now();

  ensurePyodide()
    .then(function (pyodide) {
      pyodide.globals.set('_SK_CODE', code);
      pyodide.globals.set('_SK_STDIN', stdinText);

      if (mode === 'practice') {
        var fnName = String(msg.functionName || 'solve').replace(/[^a-zA-Z0-9_]/g, '');
        var testCasesJson = JSON.stringify(Array.isArray(msg.testCases) ? msg.testCases : []);
        pyodide.globals.set('_SK_FN_NAME', fnName);
        pyodide.globals.set('_SK_CASES_JSON', testCasesJson);

        var outJson = pyodide.runPython([
          'import json, copy, io, contextlib',
          '_ns = {}',
          'exec(compile(_SK_CODE, "<solution>", "exec"), _ns)',
          '_fn = _ns.get(_SK_FN_NAME)',
          'if not callable(_fn): raise RuntimeError(f"Function \'{_SK_FN_NAME}\' was not found in your submission.")',
          '_cases = json.loads(_SK_CASES_JSON)',
          '_results = []',
          'for _tc in _cases:',
          '    try:',
          '        _args = copy.deepcopy(_tc.get("args", []))',
          '        with contextlib.redirect_stdout(io.StringIO()):',
          '            _val = _fn(*_args)',
          '        _results.append({"actual": json.dumps(_val)})',
          '    except Exception as _exc:',
          '        _results.append({"actual": f"ERROR: {type(_exc).__name__}: {_exc}"})',
          'json.dumps(_results)',
        ].join('\n'));

        self.postMessage({
          ok: true,
          results: JSON.parse(String(outJson)),
          runtimeMs: Math.round(performance.now() - start),
        });
        return;
      }

      var rawOut = pyodide.runPython([
        'import io, sys, contextlib',
        '_stdout = io.StringIO()',
        '_stderr = io.StringIO()',
        '_orig_stdin = sys.stdin',
        'sys.stdin = io.StringIO(_SK_STDIN)',
        'try:',
        '    with contextlib.redirect_stdout(_stdout), contextlib.redirect_stderr(_stderr):',
        '        exec(compile(_SK_CODE, "<main.py>", "exec"), {"__name__": "__main__"})',
        'finally:',
        '    sys.stdin = _orig_stdin',
        'import json',
        'json.dumps({"stdout": _stdout.getvalue(), "stderr": _stderr.getvalue()})',
      ].join('\n'));

      var parsed = JSON.parse(String(rawOut));
      self.postMessage({
        ok: true,
        output: parsed.stdout || '(Program finished cleanly with no stdout)',
        stderr: parsed.stderr || '',
        runtimeMs: Math.round(performance.now() - start),
      });
    })
    .catch(function (err) {
      self.postMessage({
        ok: false,
        output: '',
        stderr: err && err.message ? String(err.message) : String(err),
        runtimeMs: Math.round(performance.now() - start),
      });
    });
};
