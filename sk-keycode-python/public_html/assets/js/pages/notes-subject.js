/* SK KeyCode — Subject Syllabus Page Controller */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;

  function resolveSubjectSlug() {
    var params = new URLSearchParams(global.location.search);
    if (params.get('subject')) return params.get('subject');
    var parts = global.location.pathname.replace(/^\/+|\/+$/g, '').split('/');
    if (parts[0] === 'notes' && parts[1] && parts[1] !== 'subject.html') {
      return decodeURIComponent(parts[1]);
    }
    return '';
  }

  document.addEventListener('DOMContentLoaded', async function () {
    var mount = document.getElementById('notes-subject-content');
    var slug = resolveSubjectSlug();
    if (!slug) {
      mount.innerHTML = '<div class="subj-hero"><h1>Subject not specified</h1><a href="/notes" class="sk-join-btn">Browse Notes</a></div>';
      return;
    }

    try {
      var d = await global.SKApi.apiFetch('/api/notes/subjects/' + encodeURIComponent(slug));
      var subj = d && d.subject;
      if (!subj) throw new Error('Subject not found');
      document.title = subj.name + ' Notes — SK KeyCode';
      var topics = subj.topics || [];
      var filter = '';

      function renderTopicCards() {
        var listEl = document.getElementById('subj-list-mount');
        if (!listEl) return;
        var visible = filter.trim()
          ? topics.filter(function (t) {
              var q = filter.trim().toLowerCase();
              return t.title.toLowerCase().indexOf(q) !== -1 || (t.summary || '').toLowerCase().indexOf(q) !== -1;
            })
          : topics;

        if (!visible.length) {
          listEl.innerHTML = '<div style="padding:18px;border-radius:12px;border:1px solid var(--border);background:var(--bg-surface);color:var(--text-secondary)">No matching chapters found.</div>';
          return;
        }

        listEl.innerHTML = visible.map(function (t, idx) {
          return (
            '<a href="/notes/' + encodeURIComponent(subj.slug) + '/' + encodeURIComponent(t.slug) + '" class="subj-topic-card">' +
              '<div style="display:flex;align-items:center;gap:14px">' +
                '<div class="subj-index">' + (idx + 1) + '</div>' +
                '<div>' +
                  '<div style="font-weight:700;font-size:0.98rem">' + e(t.title) + '</div>' +
                  '<div style="font-size:0.84rem;color:var(--text-secondary)">' + e(t.summary) + '</div>' +
                '</div>' +
              '</div>' +
              '<div style="display:flex;align-items:center;gap:8px;flex-shrink:0">' +
                '<span class="lrn-badge">' + e(t.difficulty || 'Beginner') + '</span>' +
                '<span class="lrn-badge" style="background:var(--bg-card);border-color:var(--border);color:var(--text-secondary)">' + e(t.readTime || '10 min') + '</span>' +
                '<span style="color:#dc2626;font-weight:700">&rarr;</span>' +
              '</div>' +
            '</a>'
          );
        }).join('');
      }

      mount.innerHTML =
        '<div class="subj-hero">' +
          '<div>' +
            '<div style="font-size:0.78rem;font-weight:700;color:#dc2626;text-transform:uppercase;margin-bottom:6px">' + e(subj.category || 'Course') + ' &bull; ' + topics.length + ' Chapters</div>' +
            '<h1 class="lrn-title">' + e(subj.name) + '</h1>' +
            '<p class="lrn-subtitle">' + e(subj.description) + '</p>' +
          '</div>' +
          '<input id="subj-filter-input" class="sk-input" style="max-width:280px" placeholder="Filter ' + e(subj.name) + ' chapters..." value="' + e(filter) + '" />' +
        '</div>' +
        '<div class="subj-topic-list" id="subj-list-mount"></div>';

      renderTopicCards();
      var inp = document.getElementById('subj-filter-input');
      if (inp) {
        inp.oninput = function () {
          filter = inp.value;
          renderTopicCards();
        };
      }
    } catch (err) {
      if (err && (err.status === 401 || err.status === 403)) {
        mount.innerHTML =
          '<div class="subj-hero" style="display:block">' +
            '<div style="font-size:0.78rem;font-weight:700;color:#dc2626;text-transform:uppercase;margin-bottom:6px">STUDENT ACCESS</div>' +
            '<h1 class="lrn-title">Sign in to read ' + e(slug.toUpperCase()) + ' chapters</h1>' +
            '<p class="lrn-subtitle" style="margin-bottom:16px">Full chapter syllabi and interactive Markdown lessons require your SK Classes Student ID session.</p>' +
            '<a href="/auth/login?redirect=' + encodeURIComponent(global.location.pathname) + '" class="sk-submit-btn">Sign In with Student ID &rarr;</a>' +
          '</div>';
      } else {
        mount.innerHTML = '<div class="subj-hero"><h1>Subject not found</h1><p style="color:#dc2626">' + e(err && err.message ? err.message : '') + '</p></div>';
      }
    }
  });
})(window);
