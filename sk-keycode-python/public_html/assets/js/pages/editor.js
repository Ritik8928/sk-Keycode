/* SK KeyCode — CodeLab Browser IDE Page Controller */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;
  var STARTERS = {
    javascript: '// Browser Web Worker JS Sandbox\nfunction twoSum(nums, target) {\n  const map = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (map.has(need)) return [map.get(need), i];\n    map.set(nums[i], i);\n  }\n  return [];\n}\n\nconsole.log("SK KeyCode TwoSum:", twoSum([2, 7, 11, 15], 9));',
    python: '# Pyodide Python 3 WASM Web Worker\ndef fibonacci(n):\n    a, b = 0, 1\n    out = []\n    for _ in range(n):\n        out.append(a)\n        a, b = b, a + b\n    return out\n\nprint("Fibonacci(8):", fibonacci(8))',
    sql: '-- Seeded SQLite Tables: admissions, courses\nSELECT id, full_name, course, batch, city, fees_paid\nFROM admissions\nORDER BY fees_paid DESC;\n\nSELECT course, COUNT(*) AS students, SUM(fees_paid) AS total_fees\nFROM admissions\nGROUP BY course;',
    cpp: '// C++ Browser JSCPP Subset Worker\n#include <iostream>\nusing namespace std;\n\nint main() {\n  int arr[5] = {10, 20, 30, 40, 50};\n  int sum = 0;\n  for (int i = 0; i < 5; i++) sum += arr[i];\n  cout << "Array sum = " << sum << endl;\n  return 0;\n}',
    c: '// C Browser JSCPP Subset Worker\n#include <stdio.h>\n\nint factorial(int n) {\n  return (n <= 1) ? 1 : n * factorial(n - 1);\n}\n\nint main() {\n  printf("5! = %d\\n", factorial(5));\n  return 0;\n}',
    java: '// Java requires an external SANDBOX_RUNNER_URL service\npublic class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello from SK KeyCode Java!");\n  }\n}',
  };

  var BANNERS = {
    javascript: { cls: 'lab-notice-banner', text: 'Isolated Browser Web Worker: network APIs (fetch/XHR/WebSocket) disabled, 3000ms loop watchdog active.' },
    python: { cls: 'lab-notice-banner', text: 'Python 3 executes safely inside an isolated Pyodide WebAssembly Worker (first run downloads runtime once).' },
    sql: { cls: 'lab-notice-banner', text: 'Ephemeral SQLite WebAssembly Worker pre-seeded with SK Classes demo tables: "admissions" and "courses".' },
    cpp: { cls: 'lab-notice-banner lab-notice-warn', text: 'C++ Notice: Runs via browser JSCPP subset interpreter unless SANDBOX_RUNNER_URL is configured; avoid advanced STL headers like <vector> or use external runner.' },
    c: { cls: 'lab-notice-banner lab-notice-warn', text: 'C Notice: Runs via browser JSCPP subset interpreter cleanly inside a Web Worker.' },
    java: { cls: 'lab-notice-banner lab-notice-warn', text: 'Java Status: JDK (javac/java) is unavailable on shared cPanel hosting unless external SANDBOX_RUNNER_URL is configured.' },
  };

  var editorCtrl = null;
  var currentLang = 'javascript';
  var snippets = [];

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
        currentLang = sn.language || 'javascript';
        document.getElementById('ed-lang').value = currentLang;
        document.getElementById('ed-title').value = sn.title || 'Loaded Snippet';
        document.getElementById('ed-stdin').value = sn.stdin || '';
        editorCtrl.setLanguage(currentLang);
        editorCtrl.setValue(sn.code || '');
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

  document.addEventListener('DOMContentLoaded', async function () {
    updateBanner();
    var mount = document.getElementById('ed-editor-mount');
    editorCtrl = await global.SKMonaco.mountEditor(mount, {
      language: currentLang,
      value: STARTERS[currentLang],
      height: 430,
    });

    var langEl = document.getElementById('ed-lang');
    langEl.addEventListener('change', function () {
      currentLang = langEl.value;
      editorCtrl.setLanguage(currentLang);
      editorCtrl.setValue(STARTERS[currentLang] || '');
      updateBanner();
    });

    document.getElementById('ed-reset-btn').onclick = function () {
      editorCtrl.setValue(STARTERS[currentLang] || '');
      global.SKToast.info('Reset to starter template.');
    };

    document.getElementById('ed-clear-out').onclick = function () {
      var out = document.getElementById('ed-output');
      out.classList.remove('error');
      out.textContent = '';
    };

    var runBtn = document.getElementById('ed-run-btn');
    runBtn.onclick = async function () {
      var code = editorCtrl.getValue();
      var stdin = document.getElementById('ed-stdin').value || '';
      var outEl = document.getElementById('ed-output');
      var msEl = document.getElementById('ed-runtime-ms');

      runBtn.disabled = true;
      runBtn.textContent = 'Running...';
      outEl.classList.remove('error');
      outEl.textContent = 'Starting isolated runtime...';

      var res = await global.SKRunners.runCodeLab(currentLang, code, stdin, function (statusMsg) {
        outEl.textContent = statusMsg;
      });

      msEl.textContent = (res.runtimeMs || 0) + ' ms';
      if (res.ok) {
        outEl.classList.remove('error');
        outEl.textContent = (res.output || '') + (res.stderr ? '\n[stderr]\n' + res.stderr : '');
      } else {
        outEl.classList.add('error');
        outEl.textContent = (res.output ? res.output + '\n\n' : '') + (res.stderr || 'Execution failed cleanly.');
      }

      runBtn.disabled = false;
      runBtn.innerHTML = '&#9654; Run Code';
    };

    document.getElementById('ed-save-btn').onclick = async function () {
      var user = global.SKAuth.getState().user;
      if (!user) {
        global.SKToast.error('Please sign in first to save snippets.');
        return;
      }
      var title = (document.getElementById('ed-title').value || '').trim() || 'Untitled Snippet';
      try {
        await global.SKApi.apiFetch('/api/editor/snippets', {
          method: 'POST',
          body: JSON.stringify({
            title: title,
            language: currentLang,
            code: editorCtrl.getValue(),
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
