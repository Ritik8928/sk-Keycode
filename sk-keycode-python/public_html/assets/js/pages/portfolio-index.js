/* SK KeyCode — SK Community Directory Controller */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;

  document.addEventListener('DOMContentLoaded', async function () {
    var root = document.getElementById('pf-dir-root');
    var user = await global.SKAuth.refreshSession();

    if (!user) {
      root.innerHTML =
        '<div class="pf-card" style="max-width:620px;margin:40px auto;background:#f9fafb;border-color:#e5e7eb">' +
          '<div style="font-weight:800;color:var(--accent);font-size:0.8rem;margin-bottom:4px">PRIVATE STUDENT PORTFOLIOS</div>' +
          '<h1 style="font-size:1.4rem;font-weight:800">Sign In Required</h1>' +
          '<p style="color:var(--text-secondary);font-size:0.9rem">Student portfolios are private. Only the student and SK Classes Admin can view a portfolio.</p>' +
          '<div><a href="/auth/login" class="sk-submit-btn">Login with Student ID &rarr;</a></div>' +
        '</div>';
      return;
    }

    if (user.role !== 'ADMIN') {
      global.location.replace('/portfolio/' + encodeURIComponent(user.studentId));
      return;
    }

    var students = [];
    try {
      var d = await global.SKApi.apiFetch('/api/students/directory');
      students = (d && d.students) || [];
    } catch (_) {}

    root.innerHTML =
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:18px;margin-bottom:26px">' +
        '<div>' +
          '<div style="color:var(--accent);font-weight:700;font-size:0.78rem;margin-bottom:6px">ADMIN PANEL &mdash; SK COMMUNITY</div>' +
          '<h1 style="font-family:var(--font-jakarta);font-size:1.65rem;font-weight:700">SK Community</h1>' +
          '<p style="color:var(--text-secondary);font-size:0.92rem">Official directory displaying only students registered by Admin through the New Student Register section.</p>' +
        '</div>' +
        '<form id="pf-lookup-form" style="display:flex;gap:8px">' +
          '<input id="pf-lookup-inp" class="sk-input" style="min-width:240px" placeholder="Lookup Official ID (e.g. SKS-0001-2026)" />' +
          '<button type="submit" class="sk-submit-btn">Open</button>' +
        '</form>' +
      '</div>' +
      (students.length === 0
        ? '<p style="color:var(--text-secondary)">No official students registered yet. Add students through the New Student Register section in the Admin Panel.</p>'
        : '<div class="pf-dir-grid">' +
            students.map(function (st) {
              var displayId = st.officialStudentId || st.studentId;
              return (
                '<div class="pf-card">' +
                  '<div style="display:flex;justify-content:space-between;align-items:center">' +
                    '<span class="lrn-badge" style="font-family:var(--font-mono)">' + e(displayId) + '</span>' +
                    '<span style="font-size:0.76rem;color:var(--text-secondary);font-weight:600">' + e(st.batchTiming || 'Evening') + ' Batch</span>' +
                  '</div>' +
                  '<div>' +
                    '<h2 style="font-size:1.08rem;font-weight:700">' + e(st.name) + '</h2>' +
                    '<div style="font-size:0.84rem;color:var(--primary);font-weight:600">' + e(st.course || 'SK Classes Student') + (st.city ? ' &bull; ' + e(st.city) : '') + '</div>' +
                  '</div>' +
                  '<p style="font-size:0.84rem;color:var(--text-secondary)">' + e(st.applicationId ? 'App ID: ' + st.applicationId : st.email) + '</p>' +
                  '<div style="display:flex;flex-wrap:wrap;gap:6px">' +
                    (st.skills || []).slice(0, 4).map(function (sk) {
                      return '<span class="pf-pill">' + e(sk) + '</span>';
                    }).join('') +
                  '</div>' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:6px">' +
                    '<span style="font-size:0.8rem;color:var(--text-secondary)">' + ((st.projects || []).length) + ' Projects</span>' +
                    '<a href="/portfolio/' + encodeURIComponent(displayId) + '" style="color:#dc2626;font-weight:600;font-size:0.86rem">View &amp; Edit &rarr;</a>' +
                  '</div>' +
                '</div>'
              );
            }).join('') +
          '</div>');

    var lf = document.getElementById('pf-lookup-form');
    if (lf) {
      lf.onsubmit = function (ev) {
        ev.preventDefault();
        var cleaned = (document.getElementById('pf-lookup-inp').value || '').trim().toUpperCase();
        if (cleaned) global.location.assign('/portfolio/' + encodeURIComponent(cleaned));
      };
    }
  });
})(window);
