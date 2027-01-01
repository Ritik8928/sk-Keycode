/* SK KeyCode — Isolated Pyodide WASM Python 3 Web Worker (Genuinely Resumable Interactive STDIN) */
'use strict';

var PYODIDE_INDEX = 'https://cdn.jsdelivr.net/pyodide/v0.26.2/full/';
var PYODIDE_PROMISE = null;
var activeRun = null;

function ensurePyodide() {
  if (PYODIDE_PROMISE) return PYODIDE_PROMISE;
  self.postMessage({ type: 'status', status: 'loading', message: 'Initializing Python 3 WASM runtime...' });
  importScripts(PYODIDE_INDEX + 'pyodide.js');
  if (typeof loadPyodide !== 'function') {
    throw new Error('Pyodide runtime script could not initialize.');
  }
  PYODIDE_PROMISE = loadPyodide({ indexURL: PYODIDE_INDEX });
  return PYODIDE_PROMISE;
}

var PYTHON_RUNTIME_BOOTSTRAP = [
  'import ast as _ast',
  'import builtins as _builtins',
  'import contextlib as _contextlib',
  'import inspect as _inspect',
  'import io as _io',
  'import json as _json',
  'import sys as _sys',
  'import time as _time',
  'import traceback as _traceback',
  '',
  '_SK_DUNDER_SKIP = frozenset({',
  '    "__init__", "__new__", "__del__", "__repr__", "__str__", "__bytes__",',
  '    "__format__", "__lt__", "__le__", "__eq__", "__ne__", "__gt__", "__ge__",',
  '    "__hash__", "__bool__", "__getattr__", "__getattribute__", "__setattr__",',
  '    "__delattr__", "__dir__", "__get__", "__set__", "__delete__", "__len__",',
  '    "__length_hint__", "__getitem__", "__setitem__", "__delitem__", "__iter__",',
  '    "__next__", "__reversed__", "__contains__", "__enter__", "__exit__",',
  '    "__await__", "__aiter__", "__anext__", "__aenter__", "__aexit__", "__call__",',
  '})',
  '',
  'async def _sk_maybe_await(val):',
  '    if _inspect.isawaitable(val):',
  '        return await val',
  '    return val',
  '',
  'def _sk_collect_scope_calls(node):',
  '    calls = []',
  '    shadowed = set()',
  '    if isinstance(node, (_ast.FunctionDef, _ast.AsyncFunctionDef)):',
  '        for a in node.args.posonlyargs + node.args.args + node.args.kwonlyargs:',
  '            shadowed.add(a.arg)',
  '        if node.args.vararg:',
  '            shadowed.add(node.args.vararg.arg)',
  '        if node.args.kwarg:',
  '            shadowed.add(node.args.kwarg.arg)',
  '    def walk(cur):',
  '        if cur is not node and isinstance(cur, (_ast.FunctionDef, _ast.AsyncFunctionDef, _ast.ClassDef, _ast.Lambda)):',
  '            return',
  '        if isinstance(cur, _ast.Assign):',
  '            for t in cur.targets:',
  '                if isinstance(t, _ast.Name):',
  '                    shadowed.add(t.id)',
  '        elif isinstance(cur, _ast.AnnAssign) and isinstance(cur.target, _ast.Name):',
  '            shadowed.add(cur.target.id)',
  '        elif isinstance(cur, (_ast.Import, _ast.ImportFrom)):',
  '            for alias in cur.names:',
  '                shadowed.add(alias.asname or alias.name.split(".")[0])',
  '        if isinstance(cur, _ast.Call):',
  '            calls.append(cur)',
  '        for ch in _ast.iter_child_nodes(cur):',
  '            walk(ch)',
  '    for st in getattr(node, "body", []):',
  '        walk(st)',
  '    return calls, shadowed',
  '',
  'def _sk_is_direct_stdin_call(call_node, shadowed):',
  '    f = call_node.func',
  '    if isinstance(f, _ast.Name) and f.id == "input" and "input" not in shadowed:',
  '        return "input"',
  '    if isinstance(f, _ast.Attribute) and f.attr in ("readline", "read"):',
  '        v = f.value',
  '        if (',
  '            isinstance(v, _ast.Attribute)',
  '            and v.attr == "stdin"',
  '            and isinstance(v.value, _ast.Name)',
  '            and v.value.id == "sys"',
  '            and "sys" not in shadowed',
  '        ):',
  '            return f.attr',
  '    return None',
  '',
  'def _sk_prepare_user_code(src_code):',
  '    tree = _ast.parse(src_code, "<main.py>", "exec")',
  '    fn_nodes = []',
  '    def gather(cur, in_class=False):',
  '        if isinstance(cur, _ast.ClassDef):',
  '            for ch in cur.body:',
  '                gather(ch, True)',
  '            return',
  '        if isinstance(cur, (_ast.FunctionDef, _ast.AsyncFunctionDef)):',
  '            fn_nodes.append((cur, in_class))',
  '        for ch in _ast.iter_child_nodes(cur):',
  '            gather(ch, False)',
  '    gather(tree, False)',
  '    fn_meta = []',
  '    for fn, in_cls in fn_nodes:',
  '        calls, shadowed = _sk_collect_scope_calls(fn)',
  '        fn_meta.append((fn, in_cls, calls, shadowed))',
  '    async_fn_names = set()',
  '    async_method_names = set()',
  '    async_fn_ids = set()',
  '    changed = True',
  '    while changed:',
  '        changed = False',
  '        for fn, in_cls, calls, shadowed in fn_meta:',
  '            if fn.name in _SK_DUNDER_SKIP or id(fn) in async_fn_ids:',
  '                continue',
  '            needs = False',
  '            for c in calls:',
  '                if _sk_is_direct_stdin_call(c, shadowed):',
  '                    needs = True',
  '                    break',
  '                cf = c.func',
  '                if isinstance(cf, _ast.Name) and cf.id in async_fn_names and cf.id not in shadowed:',
  '                    needs = True',
  '                    break',
  '                if isinstance(cf, _ast.Attribute) and cf.attr in async_method_names:',
  '                    needs = True',
  '                    break',
  '            if needs:',
  '                async_fn_ids.add(id(fn))',
  '                if in_cls:',
  '                    async_method_names.add(fn.name)',
  '                else:',
  '                    async_fn_names.add(fn.name)',
  '                changed = True',
  '    class _Tx(_ast.NodeTransformer):',
  '        def __init__(self, mod_shadowed):',
  '            self.scope_stack = [mod_shadowed]',
  '            self.in_sync_fn_stack = [False]',
  '        def visit_Lambda(self, node):',
  '            return node',
  '        def visit_ClassDef(self, node):',
  '            self.scope_stack.append(set())',
  '            self.in_sync_fn_stack.append(False)',
  '            res = self.generic_visit(node)',
  '            self.in_sync_fn_stack.pop()',
  '            self.scope_stack.pop()',
  '            return res',
  '        def _visit_fn(self, node):',
  '            _, fn_shadowed = _sk_collect_scope_calls(node)',
  '            will_async = isinstance(node, _ast.AsyncFunctionDef) or (id(node) in async_fn_ids)',
  '            self.scope_stack.append(fn_shadowed)',
  '            self.in_sync_fn_stack.append(not will_async)',
  '            node.args = self.visit(node.args)',
  '            node.body = [self.visit(s) for s in node.body]',
  '            node.decorator_list = [self.visit(d) for d in node.decorator_list]',
  '            self.in_sync_fn_stack.pop()',
  '            self.scope_stack.pop()',
  '            if will_async and isinstance(node, _ast.FunctionDef):',
  '                new_fn = _ast.AsyncFunctionDef(',
  '                    name=node.name,',
  '                    args=node.args,',
  '                    body=node.body,',
  '                    decorator_list=node.decorator_list,',
  '                    returns=node.returns,',
  '                    type_comment=getattr(node, "type_comment", None),',
  '                )',
  '                return _ast.copy_location(new_fn, node)',
  '            return node',
  '        def visit_FunctionDef(self, node):',
  '            return self._visit_fn(node)',
  '        def visit_AsyncFunctionDef(self, node):',
  '            return self._visit_fn(node)',
  '        def visit_Call(self, node):',
  '            node = self.generic_visit(node)',
  '            if self.in_sync_fn_stack[-1]:',
  '                return node',
  '            shadowed = set().union(*self.scope_stack)',
  '            stdin_kind = _sk_is_direct_stdin_call(node, shadowed)',
  '            if stdin_kind == "input":',
  '                call_n = _ast.copy_location(',
  '                    _ast.Call(func=_ast.Name(id="_sk_input_async", ctx=_ast.Load()), args=node.args, keywords=node.keywords),',
  '                    node,',
  '                )',
  '                return _ast.copy_location(_ast.Await(value=call_n), node)',
  '            if stdin_kind in ("readline", "read"):',
  '                call_n = _ast.copy_location(',
  '                    _ast.Call(func=_ast.Name(id=f"_sk_stdin_{stdin_kind}_async", ctx=_ast.Load()), args=node.args, keywords=node.keywords),',
  '                    node,',
  '                )',
  '                return _ast.copy_location(_ast.Await(value=call_n), node)',
  '            f = node.func',
  '            if isinstance(f, _ast.Name) and f.id in async_fn_names and f.id not in shadowed:',
  '                wrapped = _ast.copy_location(',
  '                    _ast.Call(func=_ast.Name(id="_sk_maybe_await", ctx=_ast.Load()), args=[node], keywords=[]),',
  '                    node,',
  '                )',
  '                return _ast.copy_location(_ast.Await(value=wrapped), node)',
  '            if isinstance(f, _ast.Attribute) and f.attr in async_method_names:',
  '                wrapped = _ast.copy_location(',
  '                    _ast.Call(func=_ast.Name(id="_sk_maybe_await", ctx=_ast.Load()), args=[node], keywords=[]),',
  '                    node,',
  '                )',
  '                return _ast.copy_location(_ast.Await(value=wrapped), node)',
  '            return node',
  '    _, mod_shadowed = _sk_collect_scope_calls(tree)',
  '    out_tree = _Tx(mod_shadowed).visit(tree)',
  '    _ast.fix_missing_locations(out_tree)',
  '    return compile(out_tree, "<main.py>", "exec", flags=_ast.PyCF_ALLOW_TOP_LEVEL_AWAIT)',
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
  '    def pop_prefilled(self):',
  '        if self.idx < len(self.lines):',
  '            val = self.lines[self.idx]',
  '            self.idx += 1',
  '            return val, True',
  '        return None, False',
  '    def pop_remaining_prefilled_text(self):',
  '        rem = self.lines[self.idx:]',
  '        self.idx = len(self.lines)',
  '        return "\\n".join(rem)',
  '',
  'class _SkLiveWriter(_io.TextIOBase):',
  '    def __init__(self, emit_fn):',
  '        self._emit = emit_fn',
  '        self._pending = []',
  '        self._pending_len = 0',
  '        self._all = []',
  '        self._last_flush = _time.monotonic()',
  '    def write(self, s):',
  '        if not s:',
  '            return 0',
  '        text = str(s)',
  '        self._pending.append(text)',
  '        self._pending_len += len(text)',
  '        self._all.append(text)',
  '        now = _time.monotonic()',
  '        if self._pending_len >= 2048 or ("\\n" in text and (self._pending_len >= 64 or (now - self._last_flush) >= 0.016)):',
  '            self.flush()',
  '        return len(text)',
  '    def flush(self):',
  '        if self._pending:',
  '            chunk = "".join(self._pending)',
  '            self._pending.clear()',
  '            self._pending_len = 0',
  '            self._last_flush = _time.monotonic()',
  '            if chunk:',
  '                self._emit(chunk)',
  '    def getvalue(self):',
  '        return "".join(self._all)',
  '',
  'class _SkSyncStdinProxy(_io.TextIOBase):',
  '    def __init__(self, queue, stdout_writer):',
  '        self._q = queue',
  '        self._out = stdout_writer',
  '    def readline(self, size=-1):',
  '        val, ok = self._q.pop_prefilled()',
  '        if ok:',
  '            return val + "\\n"',
  '        return ""',
  '    def read(self, size=-1):',
  '        return self._q.pop_remaining_prefilled_text()',
  '',
  'def _sk_format_traceback(exc):',
  '    lines = _traceback.format_exception(type(exc), exc, exc.__traceback__)',
  '    filtered = []',
  '    started = False',
  '    skip_next_code_line = False',
  '    for line in lines:',
  '        if skip_next_code_line:',
  '            skip_next_code_line = False',
  '            if line.startswith("    "):',
  '                continue',
  '        if "<_sk_runtime>" in line or "<_sk_exec>" in line:',
  '            skip_next_code_line = True',
  '            continue',
  '        if "<main.py>" in line:',
  '            started = True',
  '        if started or line == lines[0] or line == lines[-1] or not line.lstrip().startswith("File \\"/lib/"):',
  '            filtered.append(line)',
  '    return "".join(filtered if started or len(filtered) > 1 else lines)',
  '',
  'async def _sk_execute_interactive(run_id, src_code, stdin_text, extra_json, allow_prompt, emit_stdout_cb, wait_input_cb):',
  '    stdout_writer = _SkLiveWriter(lambda ch: emit_stdout_cb(run_id, ch))',
  '    stderr_buf = _io.StringIO()',
  '    orig_stdin = _sys.stdin',
  '    orig_input = _builtins.input',
  '    extra = _json.loads(extra_json)',
  '    queue = _SkInputQueue(stdin_text, extra, allow_prompt)',
  '    stdin_proxy = _SkSyncStdinProxy(queue, stdout_writer)',
  '',
  '    async def _sk_input_async(prompt=""):',
  '        p_str = "" if prompt is None else str(prompt)',
  '        stdout_writer.flush()',
  '        val, ok = queue.pop_prefilled()',
  '        if ok:',
  '            stdout_writer.write(f"{p_str}{val}\\n")',
  '            stdout_writer.flush()',
  '            return val',
  '        if not queue.can_prompt:',
  '            if p_str:',
  '                stdout_writer.write(p_str)',
  '                stdout_writer.flush()',
  '            raise EOFError("EOF when reading a line")',
  '        raw_val = await wait_input_cb(run_id, p_str)',
  '        if raw_val is None:',
  '            if p_str:',
  '                stdout_writer.write(p_str + "\\n")',
  '                stdout_writer.flush()',
  '            raise EOFError("EOF when reading a line")',
  '        val_str = str(raw_val)',
  '        stdout_writer.write(f"{p_str}{val_str}\\n")',
  '        stdout_writer.flush()',
  '        return val_str',
  '',
  '    async def _sk_stdin_readline_async(size=-1):',
  '        stdout_writer.flush()',
  '        val, ok = queue.pop_prefilled()',
  '        if ok:',
  '            stdout_writer.write(val + "\\n")',
  '            stdout_writer.flush()',
  '            return val + "\\n"',
  '        if not queue.can_prompt:',
  '            return ""',
  '        raw_val = await wait_input_cb(run_id, "")',
  '        if raw_val is None:',
  '            return ""',
  '        val_str = str(raw_val)',
  '        stdout_writer.write(val_str + "\\n")',
  '        stdout_writer.flush()',
  '        return val_str + "\\n"',
  '',
  '    async def _sk_stdin_read_async(size=-1):',
  '        rem = queue.pop_remaining_prefilled_text()',
  '        if rem or not queue.can_prompt:',
  '            return rem',
  '        chunks = []',
  '        while True:',
  '            raw_val = await wait_input_cb(run_id, "")',
  '            if raw_val is None:',
  '                break',
  '            s = str(raw_val)',
  '            chunks.append(s)',
  '            stdout_writer.write(s + "\\n")',
  '            stdout_writer.flush()',
  '        return "\\n".join(chunks)',
  '',
  '    def _sk_sync_fallback_input(prompt=""):',
  '        p_str = "" if prompt is None else str(prompt)',
  '        val, ok = queue.pop_prefilled()',
  '        if ok:',
  '            stdout_writer.write(f"{p_str}{val}\\n")',
  '            stdout_writer.flush()',
  '            return val',
  '        if p_str:',
  '            stdout_writer.write(p_str)',
  '            stdout_writer.flush()',
  '        raise EOFError("EOF when reading a line")',
  '',
  '    _builtins.input = _sk_sync_fallback_input',
  '    _sys.stdin = stdin_proxy',
  '    status_ok = True',
  '    try:',
  '        compiled = _sk_prepare_user_code(src_code)',
  '        user_ns = {',
  '            "__name__": "__main__",',
  '            "_sk_input_async": _sk_input_async,',
  '            "_sk_stdin_readline_async": _sk_stdin_readline_async,',
  '            "_sk_stdin_read_async": _sk_stdin_read_async,',
  '            "_sk_maybe_await": _sk_maybe_await,',
  '        }',
  '        with _contextlib.redirect_stdout(stdout_writer), _contextlib.redirect_stderr(stderr_buf):',
  '            maybe_coro = eval(compiled, user_ns)',
  '            if _inspect.isawaitable(maybe_coro):',
  '                await maybe_coro',
  '    except BaseException as exc:',
  '        status_ok = False',
  '        stderr_buf.write(_sk_format_traceback(exc))',
  '    finally:',
  '        stdout_writer.flush()',
  '        _builtins.input = orig_input',
  '        _sys.stdin = orig_stdin',
  '    return _json.dumps({',
  '        "ok": status_ok,',
  '        "stdout": stdout_writer.getvalue(),',
  '        "stderr": stderr_buf.getvalue(),',
  '    })',
].join('\n');

var runtimeBootstrapped = false;

function ensureRuntimeBootstrapped(pyodide) {
  if (runtimeBootstrapped) return;
  pyodide.globals.set('_SK_BOOTSTRAP_SRC', PYTHON_RUNTIME_BOOTSTRAP);
  pyodide.runPython('exec(compile(_SK_BOOTSTRAP_SRC, "<_sk_runtime>", "exec"), globals())');
  runtimeBootstrapped = true;
}

self.onmessage = function (ev) {
  var msg = ev.data || {};

  if (msg.type === 'stdin_reply') {
    if (activeRun && activeRun.runId === msg.runId && typeof activeRun.resolveInput === 'function') {
      var resolveFn = activeRun.resolveInput;
      activeRun.resolveInput = null;
      resolveFn(msg.value === undefined || msg.value === null ? '' : String(msg.value));
    }
    return;
  }

  if (msg.type === 'stdin_eof') {
    if (activeRun && activeRun.runId === msg.runId && typeof activeRun.resolveInput === 'function') {
      var eofFn = activeRun.resolveInput;
      activeRun.resolveInput = null;
      eofFn(null);
    }
    return;
  }

  var mode = msg.mode || 'run';
  var code = String(msg.code || '');
  var stdinText = String(msg.stdin || '');
  var extraInputs = Array.isArray(msg.inputs) ? msg.inputs : [];
  var allowPrompt = Boolean(msg.allowPrompt);
  var runId = msg.runId || ('py_' + Date.now());
  var start = performance.now();

  ensurePyodide()
    .then(function (pyodide) {
      if (mode === 'practice') {
        var fnName = String(msg.functionName || 'solve').replace(/[^a-zA-Z0-9_]/g, '');
        var testCasesJson = JSON.stringify(Array.isArray(msg.testCases) ? msg.testCases : []);
        pyodide.globals.set('_SK_CODE', code);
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

      ensureRuntimeBootstrapped(pyodide);
      activeRun = { runId: runId, resolveInput: null };

      var emitStdoutCb = function (rid, chunk) {
        if (!activeRun || activeRun.runId !== rid) return;
        self.postMessage({ type: 'stdout', runId: rid, text: String(chunk || '') });
      };

      var waitInputCb = function (rid, promptText) {
        return new Promise(function (resolve) {
          if (!activeRun || activeRun.runId !== rid) {
            resolve(null);
            return;
          }
          activeRun.resolveInput = resolve;
          self.postMessage({
            type: 'input_request',
            runId: rid,
            prompt: promptText === undefined || promptText === null ? '' : String(promptText),
          });
        });
      };

      pyodide.globals.set('_SK_CUR_RUN_ID', String(runId));
      pyodide.globals.set('_SK_CODE', code);
      pyodide.globals.set('_SK_STDIN', stdinText);
      pyodide.globals.set('_SK_EXTRA_INPUTS_JSON', JSON.stringify(extraInputs));
      pyodide.globals.set('_SK_ALLOW_PROMPT', allowPrompt);
      pyodide.globals.set('_SK_EMIT_STDOUT_CB', emitStdoutCb);
      pyodide.globals.set('_SK_WAIT_INPUT_CB', waitInputCb);

      self.postMessage({ type: 'status', status: 'running', runId: runId, message: 'Executing PYTHON...' });

      return pyodide.runPythonAsync(
        '_sk_execute_interactive(_SK_CUR_RUN_ID, _SK_CODE, _SK_STDIN, _SK_EXTRA_INPUTS_JSON, _SK_ALLOW_PROMPT, _SK_EMIT_STDOUT_CB, _SK_WAIT_INPUT_CB)'
      ).then(function (rawOut) {
        var parsed = JSON.parse(String(rawOut));
        var isCurrent = activeRun && activeRun.runId === runId;
        if (isCurrent) activeRun = null;
        if (!isCurrent) return;

        self.postMessage({
          type: 'done',
          runId: runId,
          ok: Boolean(parsed.ok),
          output: parsed.stdout || '',
          stderr: parsed.stderr || '',
          runtimeMs: Math.round(performance.now() - start),
        });
      });
    })
    .catch(function (err) {
      var isCurrent = !activeRun || activeRun.runId === runId;
      activeRun = null;
      if (!isCurrent) return;
      self.postMessage({
        type: 'done',
        runId: runId,
        ok: false,
        output: '',
        stderr: err && err.message ? String(err.message) : String(err),
        runtimeMs: Math.round(performance.now() - start),
      });
    });
};
