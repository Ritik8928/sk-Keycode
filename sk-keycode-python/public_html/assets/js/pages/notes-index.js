/* SK KeyCode — Notes Index Page Controller */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;
  var CATEGORIES = ['All', 'Programming', 'Web Dev', 'Backend', 'CS Core', 'Database', 'DevOps & Cloud', 'AI & Future Tech'];
  var activeCategory = 'All';
  var query = '';
  var subjects = [];

  function renderCategories() {
    var bar = document.getElementById('notes-cat-bar');
    if (!bar) return;
    bar.innerHTML = CATEGORIES.map(function (cat) {
      return '<button type="button" class="lrn-cat-btn ' + (cat === activeCategory ? 'active' : '') + '" data-cat="' + e(cat) + '">' + e(cat) + '</button>';
    }).join('');

    bar.querySelectorAll('[data-cat]').forEach(function (btn) {
      btn.onclick = function () {
        activeCategory = btn.getAttribute('data-cat');
        renderCategories();
        renderSubjects();
      };
    });
  }

  function renderSearch() {
    var box = document.getElementById('notes-search-results');
    if (!box) return;
    var q = query.trim().toLowerCase();
    if (!q) {
      box.classList.add('sk-hidden');
      return;
    }
    var matches = [];
    subjects.forEach(function (s) {
      (s.topics || []).forEach(function (t) {
        if (t.title.toLowerCase().indexOf(q) !== -1 || s.name.toLowerCase().indexOf(q) !== -1) {
          matches.push({ subject: s, topic: t });
        }
      });
    });

    box.classList.remove('sk-hidden');
    if (!matches.length) {
      box.innerHTML = '<strong>Search Results (0)</strong><p style="color:var(--text-secondary);font-size:0.88rem">No chapters matched "' + e(query) + '".</p>';
      return;
    }
    box.innerHTML = '<strong>Search Results (' + matches.length + ')</strong>' +
      matches.slice(0, 20).map(function (m) {
        return (
          '<a href="/notes/' + encodeURIComponent(m.subject.slug) + '/' + encodeURIComponent(m.topic.slug) + '" class="lrn-search-item">' +
            '<span><strong>' + e(m.topic.title) + '</strong> <span style="color:var(--text-secondary);font-size:0.82rem">in ' + e(m.subject.name) + '</span></span>' +
            '<span class="lrn-badge">' + e(m.topic.difficulty || 'Beginner') + '</span>' +
          '</a>'
        );
      }).join('');
  }

  function renderSubjects() {
    var grid = document.getElementById('notes-subjects-grid');
    if (!grid) return;
    var filtered = activeCategory === 'All'
      ? subjects
      : subjects.filter(function (s) { return (s.category || 'Programming') === activeCategory; });

    if (!filtered.length) {
      grid.innerHTML = '<div style="grid-column:1/-1;color:var(--text-secondary);padding:20px">No subjects found in this category.</div>';
      return;
    }

    grid.innerHTML = filtered.map(function (subj) {
      var topics = subj.topics || [];
      var count = (subj._count && subj._count.topics) || topics.length;
      return (
        '<div class="lrn-card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center">' +
            '<span style="color:' + e(subj.color || '#1d4ed8') + ';font-weight:800">&#128214;</span>' +
            '<span class="lrn-badge">' + count + ' Chapters</span>' +
          '</div>' +
          '<h2 style="font-family:var(--font-jakarta);font-size:1.12rem;font-weight:700">' + e(subj.name) + '</h2>' +
          '<p style="font-size:0.86rem;color:var(--text-secondary);line-height:1.5">' + e(subj.description) + '</p>' +
          '<div class="lrn-topic-preview">' +
            topics.slice(0, 3).map(function (t) { return '<span>&bull; ' + e(t.title) + '</span>'; }).join('') +
          '</div>' +
          '<a href="/notes/' + encodeURIComponent(subj.slug) + '" style="color:#1d4ed8;font-weight:700;font-size:0.88rem;margin-top:6px">Explore ' + e(subj.name) + ' &rarr;</a>' +
        '</div>'
      );
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', async function () {
    renderCategories();
    var inp = document.getElementById('notes-search-input');
    if (inp) {
      inp.addEventListener('input', function () {
        query = inp.value;
        renderSearch();
      });
    }

    try {
      var data = await global.SKApi.apiFetch('/api/notes/subjects');
      subjects = (data && data.subjects) || [];
      renderSubjects();
    } catch (err) {
      document.getElementById('notes-subjects-grid').innerHTML =
        '<div style="grid-column:1/-1;color:#dc2626">' + e(err && err.message ? err.message : 'Failed to load notes subjects.') + '</div>';
    }
  });
})(window);
