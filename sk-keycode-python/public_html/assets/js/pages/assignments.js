/* SK KeyCode — Assignments Page Controller */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;
  var assignments = [];
  var openId = null;
  var submittedIds = {};
  var submitting = false;

  async function loadAndRender() {
    var box = document.getElementById('assignments-list');
    var backEl = document.getElementById('asg-back-portal');
    var user = global.SKAuth.getState().user;

    if (!user) {
      if (backEl) backEl.href = '/auth/login';
      box.innerHTML =
        '<div class="asg-card">' +
          '<div style="font-size:0.76rem;font-weight:700;color:var(--primary);margin-bottom:8px">STUDENT ACCESS REQUIRED</div>' +
          '<h2 style="font-size:1.15rem;margin-bottom:8px">Sign in to view published assignments</h2>' +
          '<p style="color:var(--text-secondary);font-size:0.9rem;margin-bottom:16px">Sign in with your SK Classes account to view published assignments and submit your work.</p>' +
          '<a href="/auth/login?redirect=/assignments" class="sk-submit-btn">Sign In to View Assignments</a>' +
        '</div>';
      return;
    }

    if (backEl) {
      backEl.href = user.role === 'ADMIN' ? '/admin' : '/portfolio/' + encodeURIComponent(user.studentId);
      backEl.textContent = user.role === 'ADMIN' ? '\u2190 Back to Admin Panel' : '\u2190 Back to Student Portal';
    }

    try {
      var d = await global.SKApi.apiFetch('/api/notes/assignments');
      assignments = (d && d.assignments) || [];
      renderList();
    } catch (err) {
      box.innerHTML = '<div class="asg-card" style="color:#dc2626">' + e(err && err.message ? err.message : 'Failed to load assignments.') + '</div>';
    }
  }

  function renderList() {
    var box = document.getElementById('assignments-list');
    if (!assignments.length) {
      box.innerHTML = '<div class="asg-card">No custom coursework assignments have been published yet.</div>';
      return;
    }

    var params = new URLSearchParams(global.location.search);
    var hl = String(params.get('highlight') || '').trim().toLowerCase();

    box.innerHTML = assignments.map(function (a) {
      var isHl = hl && (String(a.slug || '').toLowerCase() === hl || String(a.id || '').toLowerCase() === hl);
      var isOpen = openId === a.id;
      var isDone = Boolean(submittedIds[a.id] || a.mySubmission);
      return (
        '<article class="asg-card ' + (isHl ? 'highlighted' : '') + '" style="margin-bottom:14px">' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:12px">' +
            '<div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">' +
                '<span class="lrn-badge">' + e(a.category || 'Coursework') + '</span>' +
                '<span class="lrn-badge">' + e(a.difficulty || 'Beginner') + '</span>' +
                '<span class="lrn-badge">Max Marks: ' + Number(a.maxMarks || 100) + '</span>' +
                (a.dueDate ? '<span class="lrn-badge">Due: ' + e(global.SKApi.formatDateIN(a.dueDate)) + '</span>' : '') +
              '</div>' +
              '<h2 style="font-family:var(--font-jakarta);font-size:1.12rem;font-weight:700">' + e(a.title) + '</h2>' +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:8px">' +
              (isDone ? '<span class="lrn-badge" style="background:#f0fdf4;border-color:#86efac;color:#15803d">&#10003; Submitted</span>' : '') +
              '<button type="button" class="sk-submit-btn" data-asg-toggle="' + e(a.id) + '">' + (isOpen ? 'Close Form' : 'Submit Solution') + '</button>' +
            '</div>' +
          '</div>' +
          '<p style="color:var(--text-secondary);font-size:0.9rem;margin-top:8px">' + e(a.description) + '</p>' +
          (a.instructions ? '<div style="margin-top:10px;padding:10px 12px;border-radius:8px;background:var(--bg-card);border:1px solid var(--border);font-size:0.85rem"><strong>Instructions:</strong> ' + e(a.instructions) + '</div>' : '') +
          (isOpen
            ? ('<form data-asg-form="' + e(a.id) + '" style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:10px">' +
                '<textarea rows="3" class="sk-textarea" name="notes" placeholder="Solution notes or explanation..."></textarea>' +
                '<textarea rows="4" class="sk-textarea" style="font-family:var(--font-mono)" name="code" placeholder="Paste code solution (optional)..."></textarea>' +
                '<input class="sk-input" name="attachmentUrl" placeholder="GitHub / Drive attachment URL (optional)" />' +
                '<div><button type="submit" class="sk-submit-btn"' + (submitting ? ' disabled' : '') + '>' + (submitting ? 'Submitting...' : 'Submit Assignment') + '</button></div>' +
              '</form>')
            : '') +
        '</article>'
      );
    }).join('');

    box.querySelectorAll('[data-asg-toggle]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-asg-toggle');
        openId = openId === id ? null : id;
        renderList();
      };
    });

    box.querySelectorAll('[data-asg-form]').forEach(function (form) {
      form.onsubmit = async function (ev) {
        ev.preventDefault();
        if (submitting) return;
        var id = form.getAttribute('data-asg-form');
        var fd = new FormData(form);
        var notes = String(fd.get('notes') || '').trim();
        var code = String(fd.get('code') || '').trim();
        var url = String(fd.get('attachmentUrl') || '').trim();
        if (!notes && !code && !url) {
          global.SKToast.error('Provide solution notes, code, or an attachment link.');
          return;
        }
        submitting = true;
        renderList();
        try {
          await global.SKApi.apiFetch('/api/notes/assignments/' + encodeURIComponent(id) + '/submit', {
            method: 'POST',
            body: JSON.stringify({ notes: notes, code: code, attachmentUrl: url }),
          });
          submittedIds[id] = true;
          openId = null;
          global.SKToast.success('Assignment solution submitted cleanly!');
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Submission failed.');
        } finally {
          submitting = false;
          renderList();
        }
      };
    });
  }

  document.addEventListener('DOMContentLoaded', async function () {
    await global.SKAuth.refreshSession();
    loadAndRender();
  });
})(window);
