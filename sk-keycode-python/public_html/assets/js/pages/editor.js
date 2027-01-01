/* SK KeyCode — CodeLab Browser IDE Page Controller */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;

  var BANNERS = {
    javascript: {
      cls: 'lab-notice-banner',
      text: 'Isolated Browser Web Worker: network APIs (fetch/XHR/WebSocket) disabled, 3000ms loop watchdog active.',
    },
    python: {
      cls: 'lab-notice-banner',
      text: 'Python 3 executes safely inside an isolated Pyodide WebAssembly Worker with STDIN and interactive input() support.',
    },
    sql: {
      cls: 'lab-notice-banner',
      text: 'Ephemeral SQLite WebAssembly Worker pre-seeded with SK Classes demo tables: "admissions" and "courses".',
    },
    cpp: {
      cls: 'lab-notice-banner lab-notice-warn',
      text: 'C++ executes inside a browser JSCPP interpreter Web Worker (iostream cin/cout, loops, functions, pointers).',
    },
    c: {
      cls: 'lab-notice-banner lab-notice-warn',
      text: 'C executes inside a browser JSCPP interpreter Web Worker (stdio printf/scanf, loops, functions, pointers).',
    },
    java: {
      cls: 'lab-notice-banner',
      text: 'Java executes via the configured external sandbox runner.',
    },
  };

  var editorCtrl = null;
  var currentLang = 'javascript';
  var snippets = [];
  var runSeq = 0;
  var isRunning = false;
  var inputSession = null;

  function updateBanner() {
    var b = BANNERS[currentLang] || BANNERS.javascript;
    var el = document.getElementById('ed-runtime-banner');
    var lbl = document.getElementById('ed-lang-label');
    if (el) {
      el.className = b.cls;
      el.textContent = b.text;
    }
    if (lbl) lbl.textContent = currentLang.toUpperCase();
  }

  function hideInteractivePrompt() {
    var box = document.getElementById('ed-term-prompt-box');
    var inp = document.getElementById('ed-term-input');
    if (box) box.classList.add('sk-hidden');
    if (inp) inp.value = '';
  }

  function showInteractivePrompt(promptText) {
    var box = document.getElementById('ed-term-prompt-box');
    var lbl = document.getElementById('ed-term-label');
    var inp = document.getElementById('ed-term-input');
    if (lbl) lbl.textContent = promptText || 'Input required:';
    if (box) box.classList.remove('sk-hidden');
    if (inp) {
      inp.value = '';
      inp.focus();
    }
  }

  function clearOutputPanel() {
    var out = document.getElementById('ed-output');
    var ms = document.getElementById('ed-runtime-ms');
    hideInteractivePrompt();
    if (out) {
      out.classList.remove('error');
      out.innerHTML = '';
    }
    if (ms) ms.textContent = 'Ready';
  }

  function setRunButtonBusy(busy, labelText) {
    var runBtn = document.getElementById('ed-run-btn');
    isRunning = Boolean(busy);
    if (!runBtn) return;
    runBtn.disabled = isRunning;
    if (isRunning) {
      runBtn.textContent = labelText || 'Running...';
    } else {
      runBtn.innerHTML = '&#9654; Run Code';
    }
  }

  function renderSqlTablesHtml(res) {
    var parts = [];
    if (Array.isArray(res.tables) && res.tables.length) {
      parts = res.tables.map(function (tbl) {
        var cols = Array.isArray(tbl.columns) ? tbl.columns : [];
        var rows = Array.isArray(tbl.rows) ? tbl.rows : [];
        var ths = cols.map(function (c) { return '<th>' + e(c) + '</th>'; }).join('');
        var trs = rows.length
          ? rows.map(function (row) {
              return '<tr>' + row.map(function (cell) {
                if (cell === null || cell === undefined) {
                  return '<td style="color:#9ca3af;font-style:italic">NULL</td>';
                }
                return '<td>' + e(String(cell)) + '</td>';
              }).join('') + '</tr>';
            }).join('')
          : '<tr><td colspan="' + Math.max(1, cols.length) + '" style="color:#9ca3af;text-align:center">0 rows</td></tr>';
        return (
          '<div class="lab-sql-scroll">' +
            '<table class="lab-sql-table">' +
              '<thead><tr>' + ths + '</tr></thead>' +
              '<tbody>' + trs + '</tbody>' +
            '</table>' +
          '</div>' +
          '<div class="lab-sql-meta">(' + rows.length + ' row' + (rows.length === 1 ? '' : 's') + ')</div>'
        );
      });
    }
    if (res.summary) {
      parts.push('<pre class="lab-pre">' + e(res.summary) + '</pre>');
    } else if (!parts.length && res.output) {
      parts.push('<pre class="lab-pre">' + e(res.output) + '</pre>');
    }
    return parts.join('');
  }

  function renderResult(res, lang) {
    var outEl = document.getElementById('ed-output');
    var msEl = document.getElementById('ed-runtime-ms');
    if (!outEl) return;

    if (res.needsInput) {
      outEl.classList.remove('error');
      outEl.innerHTML = res.output
        ? '<pre class="lab-pre">' + e(res.output) + '</pre>'
        : '<div class="lab-output-placeholder">Waiting for program input below...</div>';
      if (msEl) msEl.textContent = 'Awaiting Input';
      showInteractivePrompt(res.prompt || 'Enter input:');
      return;
    }

    hideInteractivePrompt();
    inputSession = null;

    var hasErr = !res.ok || Boolean(res.stderr);
    if (msEl) {
      msEl.textContent = (res.ok ? 'Done' : 'Error') + ' (' + (res.runtimeMs || 0) + ' ms)';
    }

    if (res.ok) {
      outEl.classList.toggle('error', Boolean(res.stderr));
      var html = '';
      if (lang === 'sql' && Array.isArray(res.tables) && res.tables.length) {
        html += renderSqlTablesHtml(res);
      } else if (res.output) {
        html += '<pre class="lab-pre">' + e(res.output) + '</pre>';
      }
      if (res.stderr) {
        html += '<pre class="lab-pre lab-error-text" style="margin-top:8px">' + e(res.stderr) + '</pre>';
      }
      outEl.innerHTML = html || '<div class="lab-output-placeholder">(Program finished cleanly with no stdout)</div>';
    } else {
      outEl.classList.add('error');
      var errHtml = '';
      if (res.output) {
        errHtml += '<pre class="lab-pre" style="margin-bottom:8px;color:#e4e4e7">' + e(res.output) + '</pre>';
      }
      errHtml += '<pre class="lab-pre lab-error-text">' + e(res.stderr || 'Execution failed.') + '</pre>';
      outEl.innerHTML = errHtml;
    }
    if (!hasErr) outEl.classList.remove('error');
  }

  async function syncAvailableLanguages() {
    var langEl = document.getElementById('ed-lang');
    if (!langEl) return;
    try {
      var res = await global.fetch(global.SKConfig.apiUrl('/api/editor/health'), { credentials: 'include' });
      var data = await res.json().catch(function () { return {}; });
      if (data && data.externalSandboxConfigured) {
        if (!langEl.querySelector('option[value="java"]')) {
          var opt = document.createElement('option');
          opt.value = 'java';
          opt.textContent = 'Java (Sandbox Runner)';
          langEl.appendChild(opt);
        }
      }
    } catch (_) {}

    var params = new URLSearchParams(global.location.search);
    var requestedLang = String(params.get('lang') || '').toLowerCase();
    if (requestedLang && langEl.querySelector('option[value="' + requestedLang + '"]')) {
      currentLang = requestedLang;
      langEl.value = requestedLang;
      if (editorCtrl) editorCtrl.setLanguage(currentLang);
      updateBanner();
    }
  }

  async function loadSnippets() {
    var grid = document.getElementById('ed-snippets-grid');
    var hint = document.getElementById('ed-snippets-hint');
    var user = global.SKAuth.getState().user;
    if (!user) {
      if (hint) hint.textContent = 'Sign in to save and reload personal code snippets';
      grid.innerHTML = '';
      return;
    }
    if (hint) hint.textContent = 'Signed in as ' + user.studentId;
    try {
      var d = await global.SKApi.apiFetch('/api/editor/snippets');
      snippets = (d && d.snippets) || [];
      renderSnippets();
    } catch (_) {}
  }

  function renderSnippets() {
    var grid = document.getElementById('ed-snippets-grid');
    if (!grid) return;
    if (!snippets.length) {
      grid.innerHTML = '<div style="grid-column:1/-1;color:var(--text-secondary);font-size:0.86rem">No saved snippets yet. Write code above and click "Save Snippet".</div>';
      return;
    }
    grid.innerHTML = snippets.map(function (s) {
      return (
        '<div class="snippet-card">' +
          '<div style="min-width:0">' +
            '<div style="font-weight:700;font-size:0.88rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + e(s.title) + '</div>' +
            '<div style="font-size:0.74rem;color:var(--text-secondary)">' + e((s.language || '').toUpperCase()) + ' &bull; ' + e(global.SKApi.formatDateIN(s.createdAt)) + '</div>' +
          '</div>' +
          '<div style="display:flex;gap:6px;flex-shrink:0">' +
            '<button type="button" class="lab-save-btn" style="padding:5px 9px;font-size:0.76rem" data-snip-load="' + e(s.id) + '">Load</button>' +
            '<button type="button" class="lab-save-btn" style="padding:5px 9px;font-size:0.76rem;color:#dc2626" data-snip-del="' + e(s.id) + '">Del</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    grid.querySelectorAll('[data-snip-load]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-snip-load');
        var sn = snippets.find(function (x) { return x.id === id; });
        if (!sn || !editorCtrl) return;
        var langEl = document.getElementById('ed-lang');
        if (!langEl || !langEl.querySelector('option[value="' + sn.language + '"]')) {
          global.SKToast.error('Language "' + sn.language + '" does not have an active execution engine here.');
          return;
        }
        currentLang = sn.language;
        langEl.value = currentLang;
        document.getElementById('ed-title').value = sn.title || 'Loaded Snippet';
        document.getElementById('ed-stdin').value = sn.stdin || '';
        editorCtrl.setLanguage(currentLang);
        editorCtrl.setValue(sn.code || '');
        clearOutputPanel();
        updateBanner();
        global.SKToast.info('Loaded "' + sn.title + '"');
      };
    });

    grid.querySelectorAll('[data-snip-del]').forEach(function (btn) {
      btn.onclick = async function () {
        var id = btn.getAttribute('data-snip-del');
        try {
          await global.SKApi.apiFetch('/api/editor/snippets/' + encodeURIComponent(id), { method: 'DELETE' });
          snippets = snippets.filter(function (x) { return x.id !== id; });
          renderSnippets();
          global.SKToast.success('Snippet deleted');
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Failed to delete snippet');
        }
      };
    });
  }

  async function runSession(session, allowPrompt) {
    var activeSeq = session.seq;
    var outEl = document.getElementById('ed-output');
    var msEl = document.getElementById('ed-runtime-ms');

    hideInteractivePrompt();
    setRunButtonBusy(true);
    if (outEl) {
      outEl.classList.remove('error');
      outEl.innerHTML = '<div class="lab-output-placeholder">Executing ' + e(session.language.toUpperCase()) + '...</div>';
    }
    if (msEl) msEl.textContent = 'Running...';

    var res = await global.SKRunners.runCodeLab(
      session.language,
      session.code,
      session.stdin,
      function (statusMsg) {
        if (activeSeq !== runSeq || !outEl) return;
        outEl.innerHTML = '<div class="lab-output-placeholder">' + e(statusMsg) + '</div>';
      },
      {
        inputs: session.inputs,
        allowPrompt: Boolean(allowPrompt),
      }
    );

    if (activeSeq !== runSeq) return;
    setRunButtonBusy(false);
    renderResult(res, session.language);
  }

  document.addEventListener('DOMContentLoaded', async function () {
    updateBanner();
    var mount = document.getElementById('ed-editor-mount');
    editorCtrl = await global.SKMonaco.mountEditor(mount, {
      language: currentLang,
      value: '',
      height: 430,
    });

    await syncAvailableLanguages();

    var langEl = document.getElementById('ed-lang');
    langEl.addEventListener('change', function () {
      currentLang = langEl.value;
      editorCtrl.setLanguage(currentLang);
      hideInteractivePrompt();
      updateBanner();
    });

    document.getElementById('ed-clear-btn').onclick = function () {
      runSeq += 1;
      if (isRunning && global.SKRunners && typeof global.SKRunners.terminateWorker === 'function') {
        global.SKRunners.terminateWorker(currentLang);
      }
      inputSession = null;
      setRunButtonBusy(false);
      editorCtrl.setValue('');
      clearOutputPanel();
      global.SKToast.info('Editor and output cleared.');
    };

    document.getElementById('ed-clear-out').onclick = function () {
      runSeq += 1;
      if (isRunning && global.SKRunners && typeof global.SKRunners.terminateWorker === 'function') {
        global.SKRunners.terminateWorker(currentLang);
      }
      inputSession = null;
      setRunButtonBusy(false);
      clearOutputPanel();
    };

    document.getElementById('ed-run-btn').onclick = async function () {
      if (isRunning) return;
      var code = editorCtrl.getValue();
      var stdin = document.getElementById('ed-stdin').value || '';

      if (!String(code || '').trim()) {
        runSeq += 1;
        inputSession = null;
        renderResult({ ok: false, output: '', stderr: 'No code to execute. Please enter code in the editor first.', runtimeMs: 0 }, currentLang);
        return;
      }

      runSeq += 1;
      inputSession = {
        seq: runSeq,
        language: currentLang,
        code: code,
        stdin: stdin,
        inputs: [],
      };
      await runSession(inputSession, currentLang === 'python');
    };

    document.getElementById('ed-term-prompt-box').onsubmit = async function (ev) {
      ev.preventDefault();
      if (!inputSession || inputSession.seq !== runSeq || isRunning) return;
      var inp = document.getElementById('ed-term-input');
      var val = inp ? inp.value : '';
      inputSession.inputs.push(val);
      await runSession(inputSession, true);
    };

    document.getElementById('ed-term-cancel').onclick = async function () {
      if (!inputSession || inputSession.seq !== runSeq || isRunning) return;
      await runSession(inputSession, false);
    };

    document.getElementById('ed-save-btn').onclick = async function () {
      var user = global.SKAuth.getState().user;
      if (!user) {
        global.SKToast.error('Please sign in first to save snippets.');
        return;
      }
      var title = (document.getElementById('ed-title').value || '').trim() || 'Untitled Snippet';
      var code = editorCtrl.getValue();
      if (!String(code || '').trim()) {
        global.SKToast.error('Please write some code before saving a snippet.');
        return;
      }
      try {
        await global.SKApi.apiFetch('/api/editor/snippets', {
          method: 'POST',
          body: JSON.stringify({
            title: title,
            language: currentLang,
            code: code,
            stdin: document.getElementById('ed-stdin').value || '',
          }),
        });
        global.SKToast.success('Snippet saved to your workspace!');
        loadSnippets();
      } catch (err) {
        global.SKToast.error(err && err.message ? err.message : 'Failed to save snippet.');
      }
    };

    await global.SKAuth.refreshSession();
    loadSnippets();
  });
})(window);
