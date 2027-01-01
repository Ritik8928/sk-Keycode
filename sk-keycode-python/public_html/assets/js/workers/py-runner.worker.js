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
  var extraInputs = Array.isArray(msg.inputs) ? msg.inputs : [];
  var allowPrompt = Boolean(msg.allowPrompt);
  var start = performance.now();

  ensurePyodide()
    .then(function (pyodide) {
      pyodide.globals.set('_SK_CODE', code);
      pyodide.globals.set('_SK_STDIN', stdinText);
      pyodide.globals.set('_SK_EXTRA_INPUTS_JSON', JSON.stringify(extraInputs));
      pyodide.globals.set('_SK_ALLOW_PROMPT', allowPrompt);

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
        'import builtins, contextlib, io, json, sys, traceback',
        '',
        'class _SkNeedInput(BaseException):',
        '    def __init__(self, prompt_text):',
        '        super().__init__(prompt_text)',
        '        self.prompt_text = "" if prompt_text is None else str(prompt_text)',
        '',
        'class _SkInputQueue:',
        '    def __init__(self, prefilled, extra, can_prompt):',
        '        text = (prefilled or "").replace("\\r\\n", "\\n")',
        '        base = text.split("\\n") if text != "" else []',
        '        if text.endswith("\\n") and base:',
        '            base = base[:-1]',
        '        self.lines = base + ["" if x is None else str(x) for x in extra]',
        '        self.idx = 0',
        '        self.can_prompt = bool(can_prompt)',
        '',
        '    def consume(self, prompt_text=""):',
        '        if self.idx < len(self.lines):',
        '            val = self.lines[self.idx]',
        '            self.idx += 1',
        '            return val',
        '        if self.can_prompt:',
        '            raise _SkNeedInput(prompt_text)',
        '        raise EOFError("EOF when reading a line")',
        '',
        'class _SkStdinStream(io.TextIOBase):',
        '    def __init__(self, queue):',
        '        self._q = queue',
        '    def readline(self, size=-1):',
        '        if self._q.idx < len(self._q.lines):',
        '            val = self._q.lines[self._q.idx]',
        '            self._q.idx += 1',
        '            return val + "\\n"',
        '        if self._q.can_prompt:',
        '            raise _SkNeedInput("")',
        '        return ""',
        '    def read(self, size=-1):',
        '        rem = self._q.lines[self._q.idx:]',
        '        self._q.idx = len(self._q.lines)',
        '        return "\\n".join(rem)',
        '',
        '_stdout = io.StringIO()',
        '_stderr = io.StringIO()',
        '_orig_stdin = sys.stdin',
        '_orig_input = builtins.input',
        '_extra = json.loads(_SK_EXTRA_INPUTS_JSON)',
        '_queue = _SkInputQueue(_SK_STDIN, _extra, _SK_ALLOW_PROMPT)',
        '_stdin_proxy = _SkStdinStream(_queue)',
        'def _sk_input(prompt=""):',
        '    p_str = "" if prompt is None else str(prompt)',
        '    try:',
        '        val = _queue.consume(p_str)',
        '    except _SkNeedInput:',
        '        if p_str:',
        '            _stdout.write(p_str)',
        '        raise',
        '    _stdout.write(f"{p_str}{val}\\n")',
        '    return val',
        '',
        'builtins.input = _sk_input',
        'sys.stdin = _stdin_proxy',
        '_status_ok = True',
        '_need_input = False',
        '_need_prompt = ""',
        'try:',
        '    with contextlib.redirect_stdout(_stdout), contextlib.redirect_stderr(_stderr):',
        '        compiled = compile(_SK_CODE, "<main.py>", "exec")',
        '        exec(compiled, {"__name__": "__main__"})',
        'except _SkNeedInput as _ni:',
        '    _status_ok = False',
        '    _need_input = True',
        '    _need_prompt = _ni.prompt_text',
        'except BaseException as _exc:',
        '    _status_ok = False',
        '    _tb_lines = traceback.format_exception(type(_exc), _exc, _exc.__traceback__)',
        '    _filtered = []',
        '    _started = False',
        '    for _line in _tb_lines:',
        '        if "<main.py>" in _line:',
        '            _started = True',
        '        if _started or _line == _tb_lines[0] or _line == _tb_lines[-1] or not _line.lstrip().startswith("File \\"/lib/"):',
        '            _filtered.append(_line)',
        '    _stderr.write("".join(_filtered if _started else _tb_lines))',
        'finally:',
        '    builtins.input = _orig_input',
        '    sys.stdin = _orig_stdin',
        'json.dumps({"ok": _status_ok, "needsInput": _need_input, "prompt": _need_prompt, "stdout": _stdout.getvalue(), "stderr": _stderr.getvalue()})',
      ].join('\n'));

      var parsed = JSON.parse(String(rawOut));
      if (parsed.needsInput) {
        self.postMessage({
          ok: false,
          needsInput: true,
          prompt: parsed.prompt || '',
          output: parsed.stdout || '',
          stderr: '',
          runtimeMs: Math.round(performance.now() - start),
        });
        return;
      }
      if (!parsed.ok) {
        self.postMessage({
          ok: false,
          output: parsed.stdout || '',
          stderr: parsed.stderr || 'Python execution failed cleanly.',
          runtimeMs: Math.round(performance.now() - start),
        });
        return;
      }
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
