/* SK KeyCode — Coding Practice Arena Controller (Web Worker Grading & Certificate Milestone) */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;
  var DIFFICULTIES = ['All', 'Easy', 'Medium', 'Hard', 'Difficult'];
  var CERT_GOAL = 10;

  var problems = [];
  var solvedSlugs = {};
  var activeFilter = 'All';
  var searchQuery = '';
  var selectedSlug = '';
  var selectedLang = 'javascript';
  var editorCtrl = null;
  var lastSubmissionResult = null;
  var grading = false;

  function draftKey(slug, lang) {
    return 'sk_practice_draft_' + slug + '_' + lang;
  }

  function getStarterFor(problem, lang) {
    var starters = (problem && problem.starterCode) || {};
    if (starters[lang]) return starters[lang];
    var fn = (problem && problem.functionName) || 'solve';
    if (lang === 'python') return 'def ' + fn + '(*args):\n    # Write your solution\n    pass\n';
    if (lang === 'cpp') return '#include <iostream>\nusing namespace std;\n// Interactive submission for C++ requires external SANDBOX_RUNNER_URL\n';
    if (lang === 'java') return '// Java grading requires external SANDBOX_RUNNER_URL\n';
    return 'function ' + fn + '() {\n  // Write your solution\n}\n';
  }

  function diffColorStyle(diff) {
    if (diff === 'Easy') return 'color:#15803d';
    if (diff === 'Medium') return 'color:#1d4ed8';
    if (diff === 'Hard') return 'color:#dc2626';
    return 'color:#0f2942';
  }

  function renderCertMilestone() {
    var box = document.getElementById('pr-cert-banner');
    if (!box) return;
    var user = global.SKAuth.getState().user;
    var solvedCount = Object.keys(solvedSlugs).length;
    var pct = Math.min(100, Math.round((solvedCount / CERT_GOAL) * 100));
    var unlocked = solvedCount >= CERT_GOAL;

    box.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">' +
        '<div>' +
          '<strong style="font-size:0.96rem;color:#0f172a">' +
            (unlocked ? '\uD83C\uDFC6 Certificate Unlocked (' + solvedCount + '/' + CERT_GOAL + ' Challenges Solved!)' : 'Certificate Milestone: ' + solvedCount + ' / ' + CERT_GOAL + ' Unique Challenges Solved') +
          '</strong>' +
          '<div style="font-size:0.82rem;color:var(--text-secondary);margin-top:2px">' +
            (user
              ? (unlocked ? 'Your verified Gold Certificate is unlocked in your portfolio!' : 'Solve ' + Math.max(0, CERT_GOAL - solvedCount) + ' more challenges cleanly to unlock your official SK Classes certificate.')
              : 'Sign in with your Student ID to save challenge completions toward your verified Gold Certificate.') +
          '</div>' +
        '</div>' +
        (user
          ? '<a href="/portfolio/' + encodeURIComponent(user.studentId) + '#certificate" class="sk-submit-btn" style="padding:8px 14px;font-size:0.82rem">' + (unlocked ? 'View &amp; Download Certificate' : 'Check Portfolio Progress') + '</a>'
          : '<a href="/auth/login?redirect=/practice" class="sk-submit-btn" style="padding:8px 14px;font-size:0.82rem">Sign In to Track Progress</a>') +
      '</div>' +
      '<div class="pr-cert-bar-track"><div class="pr-cert-bar-fill" style="width:' + pct + '%"></div></div>';
  }

  function renderFilters() {
    var box = document.getElementById('pr-filters');
    if (!box) return;
    box.innerHTML = DIFFICULTIES.map(function (diff) {
      return '<button type="button" class="lrn-cat-btn ' + (diff === activeFilter ? 'active' : '') + '" data-pr-filter="' + diff + '">' + diff + '</button>';
    }).join('');
    box.querySelectorAll('[data-pr-filter]').forEach(function (btn) {
      btn.onclick = function () {
        activeFilter = btn.getAttribute('data-pr-filter');
        renderFilters();
        renderList();
      };
    });
  }

  function renderList() {
    var listMount = document.getElementById('pr-list-mount');
    if (!listMount) return;
    var q = searchQuery.trim().toLowerCase();
    var filtered = problems.filter(function (p) {
      if (activeFilter !== 'All' && p.difficulty !== activeFilter) return false;
      if (q && p.title.toLowerCase().indexOf(q) === -1 && (p.category || '').toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    if (!filtered.length) {
      listMount.innerHTML = '<div style="padding:16px;color:var(--text-secondary);font-size:0.86rem">No challenges matched your filter.</div>';
      return;
    }

    listMount.innerHTML = filtered.map(function (p) {
      var isSolved = Boolean(solvedSlugs[p.slug]);
      return (
        '<button type="button" class="pr-problem-item ' + (p.slug === selectedSlug ? 'active' : '') + '" data-pr-slug="' + e(p.slug) + '">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px">' +
            '<span style="font-size:0.74rem;font-weight:700;' + diffColorStyle(p.difficulty) + '">' + e(p.difficulty) + ' &bull; ' + e(p.category || 'DSA') + '</span>' +
            (isSolved ? '<span style="font-size:0.72rem;font-weight:700;color:#15803d">&#10003; Solved</span>' : '') +
          '</div>' +
          '<div style="font-weight:700;font-size:0.88rem;margin-top:3px">' + e(p.title) + '</div>' +
        '</button>'
      );
    }).join('');

    listMount.querySelectorAll('[data-pr-slug]').forEach(function (btn) {
      btn.onclick = function () {
        selectedSlug = btn.getAttribute('data-pr-slug');
        lastSubmissionResult = null;
        renderList();
        renderWorkspace();
      };
    });
  }

  async function renderWorkspace() {
    var ws = document.getElementById('pr-workspace');
    if (!ws) return;
    var problem = problems.find(function (p) { return p.slug === selectedSlug; }) || problems[0];
    if (!problem) {
      ws.innerHTML = '<p style="color:var(--text-secondary)">No challenges loaded.</p>';
      return;
    }
    selectedSlug = problem.slug;

    var savedCode = '';
    try { savedCode = global.localStorage.getItem(draftKey(problem.slug, selectedLang)) || ''; } catch (_) {}
    var initialCode = savedCode || getStarterFor(problem, selectedLang);

    var examplesHtml = (problem.examples || []).map(function (ex, idx) {
      return (
        '<div style="background:var(--bg-card);border:1px solid var(--border);border-radius:10px;padding:10px 12px;font-family:var(--font-mono);font-size:0.82rem;margin-top:8px">' +
          '<div><strong>Example ' + (idx + 1) + ':</strong> Input: <code>' + e(typeof ex.input === 'string' ? ex.input : JSON.stringify(ex.input)) + '</code></div>' +
          '<div>Expected Output: <code>' + e(typeof ex.output === 'string' ? ex.output : JSON.stringify(ex.output)) + '</code></div>' +
          (ex.explanation ? '<div style="color:var(--text-secondary);margin-top:4px">' + e(ex.explanation) + '</div>' : '') +
        '</div>'
      );
    }).join('');

    ws.innerHTML =
      '<div>' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">' +
          '<span style="font-size:0.78rem;font-weight:700;' + diffColorStyle(problem.difficulty) + '">' + e(problem.difficulty) + ' &bull; ' + e(problem.category || 'DSA') + '</span>' +
          (solvedSlugs[problem.slug] ? '<span class="lrn-badge" style="background:#f0fdf4;border-color:#86efac;color:#15803d">&#10003; Completed</span>' : '') +
        '</div>' +
        '<h2 style="font-family:var(--font-jakarta);font-size:1.35rem;font-weight:700">' + e(problem.title) + '</h2>' +
        '<p style="color:var(--text-secondary);font-size:0.92rem;line-height:1.6;margin-top:6px">' + e(problem.description) + '</p>' +
        examplesHtml +
      '</div>' +
      '<div class="pr-sig-banner">' +
        '<span>Required entry function: <code>' + e(problem.functionName || 'solve') + '</code></span>' +
        '<span style="color:#1e40af;font-weight:600">Graded cleanly via Browser Web Worker + Server Validation</span>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
        '<select id="pr-lang-select" class="lab-select">' +
          '<option value="javascript"' + (selectedLang === 'javascript' ? ' selected' : '') + '>JavaScript (Web Worker Grading)</option>' +
          '<option value="python"' + (selectedLang === 'python' ? ' selected' : '') + '>Python 3 (Pyodide WASM Grading)</option>' +
          '<option value="cpp"' + (selectedLang === 'cpp' ? ' selected' : '') + '>C++ (External Sandbox Only)</option>' +
          '<option value="java"' + (selectedLang === 'java' ? ' selected' : '') + '>Java (External Sandbox Only)</option>' +
        '</select>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
          '<button type="button" id="pr-reset-btn" class="lab-save-btn">Reset Starter</button>' +
          '<button type="button" id="pr-submit-btn" class="sk-submit-btn"' + (grading ? ' disabled' : '') + '>' + (grading ? 'Running & Grading...' : 'Submit Solution') + '</button>' +
        '</div>' +
      '</div>' +
      '<div id="pr-editor-mount" class="sk-editor-mount" style="min-height:320px;height:320px"></div>' +
      '<div id="pr-results-mount"></div>';

    if (editorCtrl) editorCtrl.dispose();
    editorCtrl = await global.SKMonaco.mountEditor(document.getElementById('pr-editor-mount'), {
      language: selectedLang,
      value: initialCode,
      height: 320,
      onChange: function (val) {
        try { global.localStorage.setItem(draftKey(problem.slug, selectedLang), val); } catch (_) {}
      },
    });

    document.getElementById('pr-lang-select').onchange = function (ev) {
      selectedLang = ev.target.value;
      renderWorkspace();
    };

    document.getElementById('pr-reset-btn').onclick = function () {
      var starter = getStarterFor(problem, selectedLang);
      editorCtrl.setValue(starter);
      try { global.localStorage.removeItem(draftKey(problem.slug, selectedLang)); } catch (_) {}
      global.SKToast.info('Starter template restored.');
    };

    document.getElementById('pr-submit-btn').onclick = function () {
      submitSolution(problem);
    };

    renderResults();
  }

  function renderResults() {
    var box = document.getElementById('pr-results-mount');
    if (!box) return;
    if (!lastSubmissionResult) {
      box.innerHTML = '';
      return;
    }

    var r = lastSubmissionResult;
    if (r.errorMsg) {
      box.innerHTML =
        '<div style="border-radius:12px;border:1px solid #fecaca;background:#fef2f2;padding:14px;color:#991b1b;font-size:0.86rem">' +
          '<strong>' + e(r.errorTitle || 'Grading Error') + ':</strong> ' + e(r.errorMsg) +
        '</div>';
      return;
    }

    var passedAll = r.status === 'ACCEPTED';
    box.innerHTML =
      '<div style="border-radius:12px;border:1px solid ' + (passedAll ? '#86efac' : '#fecaca') + ';background:var(--bg-card);padding:14px;display:flex;flex-direction:column;gap:8px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center">' +
          '<strong style="color:' + (passedAll ? '#15803d' : '#dc2626') + '">' +
            (passedAll ? '\u2713 ACCEPTED' : '\u2717 WRONG ANSWER') + ' (' + r.passedCount + ' / ' + r.totalCount + ' cases)' +
          '</strong>' +
          '<span style="font-size:0.78rem;color:var(--text-secondary)">Runtime: ' + (r.runtimeMs || 0) + ' ms</span>' +
        '</div>' +
        (r.results || []).map(function (c, i) {
          return (
            '<div class="pr-case-row">' +
              '<span><strong>Case #' + (i + 1) + '</strong> Input: <code>' + e(c.input) + '</code></span>' +
              '<span>Expected: <code>' + e(c.expected) + '</code> | Actual: <code>' + e(c.actual) + '</code></span>' +
              '<span style="font-weight:700;color:' + (c.passed ? '#15803d' : '#dc2626') + '">' + (c.passed ? 'PASS' : 'FAIL') + '</span>' +
            '</div>'
          );
        }).join('') +
      '</div>';
  }

  async function submitSolution(problem) {
    if (grading || !editorCtrl) return;
    var user = global.SKAuth.getState().user;
    if (!user) {
      global.SKToast.error('Please sign in first to submit solutions and track portfolio XP.');
      return;
    }

    var btn = document.getElementById('pr-submit-btn');
    var code = editorCtrl.getValue();
    grading = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Running in Web Worker...'; }

    try {
      if (selectedLang === 'javascript' || selectedLang === 'python') {
        var workerRes = await global.SKRunners.evaluatePracticeCases(
          selectedLang,
          code,
          problem,
          function (msg) { if (btn) btn.textContent = msg; }
        );
        if (!workerRes.ok) {
          lastSubmissionResult = { errorTitle: 'Execution Error', errorMsg: workerRes.stderr || 'Worker evaluation failed.' };
          renderResults();
          global.SKToast.error(workerRes.stderr || 'Execution error');
          return;
        }

        if (btn) btn.textContent = 'Verifying Test Cases...';
        var subData = await global.SKApi.apiFetch('/api/practice/submit', {
          method: 'POST',
          body: JSON.stringify({
            problemSlug: problem.slug,
            language: selectedLang,
            code: code,
            clientEvaluation: {
              results: workerRes.results,
              runtimeMs: workerRes.runtimeMs || 0,
            },
          }),
        });
        lastSubmissionResult = subData;
        if (subData.status === 'ACCEPTED') {
          solvedSlugs[problem.slug] = true;
          await global.SKApi.apiFetch('/api/progress/problem-solved', {
            method: 'POST',
            body: JSON.stringify({
              problemSlug: problem.slug,
              problemTitle: problem.title,
              difficulty: problem.difficulty || 'Medium',
            }),
          }).catch(function () {});

          if (Object.keys(solvedSlugs).length >= CERT_GOAL) {
            await global.SKApi.apiFetch('/api/progress/certificate/claim', { method: 'POST' }).catch(function () {});
          }
          renderCertMilestone();
          renderList();
          global.SKToast.success('Accepted! ' + subData.passedCount + '/' + subData.totalCount + ' cases passed (+XP synced)');
        } else {
          global.SKToast.error('Wrong Answer: ' + subData.passedCount + '/' + subData.totalCount + ' cases passed.');
        }
        renderResults();
      } else {
        // C++ / Java -> honest error or external runner via Flask /api/practice/submit
        var remote = await global.SKApi.apiFetch('/api/practice/submit', {
          method: 'POST',
          body: JSON.stringify({
            problemSlug: problem.slug,
            language: selectedLang,
            code: code,
          }),
        });
        lastSubmissionResult = remote;
        renderResults();
      }
    } catch (err) {
      lastSubmissionResult = { errorTitle: 'Submission Notice', errorMsg: err && err.message ? err.message : 'Submission failed.' };
      renderResults();
      global.SKToast.error(err && err.message ? err.message : 'Submission failed.');
    } finally {
      grading = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Submit Solution'; }
    }
  }

  document.addEventListener('DOMContentLoaded', async function () {
    renderFilters();
    renderCertMilestone();

    var searchEl = document.getElementById('pr-search');
    if (searchEl) {
      searchEl.addEventListener('input', function () {
        searchQuery = searchEl.value;
        renderList();
      });
    }

    await global.SKAuth.refreshSession();
    try {
      var pRes = await global.SKApi.apiFetch('/api/practice/problems');
      problems = (pRes && pRes.problems) || [];
      if (problems.length && !selectedSlug) selectedSlug = problems[0].slug;
    } catch (err) {
      document.getElementById('pr-list-mount').innerHTML = '<div style="color:#dc2626">' + e(err && err.message ? err.message : 'Failed to load problems.') + '</div>';
    }

    if (global.SKAuth.getState().user) {
      try {
        var prog = await global.SKApi.apiFetch('/api/progress/me');
        ((prog && prog.solvedProblems) || []).forEach(function (sp) {
          if (sp && sp.problemSlug) solvedSlugs[sp.problemSlug] = true;
        });
      } catch (_) {}
    }

    renderCertMilestone();
    renderList();
    renderWorkspace();
  });
})(window);
