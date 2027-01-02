/* SK KeyCode — Notes Index Page Controller */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;
  var categories = ['All'];
  var activeCategory = 'All';
  var query = '';
  var subjects = [];

  function normalizeCategory(val) {
    return String(val === null || val === undefined ? '' : val).trim().toLowerCase();
  }

  function buildCategories(subjectList, extraCategories) {
    var seen = Object.create(null);
    var out = ['All'];
    seen.all = true;

    function addCategory(raw) {
      var label = String(raw === null || raw === undefined ? '' : raw).trim();
      if (!label) return;
      var key = label.toLowerCase();
      if (!seen[key]) {
        seen[key] = true;
        out.push(label);
      }
    }

    (subjectList || []).forEach(function (subj) {
      addCategory(subj && (subj.category || subj.categoryName));
    });
    if (Array.isArray(extraCategories)) {
      extraCategories.forEach(addCategory);
    }
    return out;
  }

  function renderCategories() {
    var bar = document.getElementById('notes-cat-bar');
    if (!bar) return;
    var activeKey = normalizeCategory(activeCategory);
    bar.innerHTML = categories.map(function (cat) {
      var isActive = normalizeCategory(cat) === activeKey;
      return '<button type="button" class="lrn-cat-btn ' + (isActive ? 'active' : '') + '" aria-pressed="' + (isActive ? 'true' : 'false') + '" data-cat="' + e(cat) + '">' + e(cat) + '</button>';
    }).join('');

    bar.querySelectorAll('[data-cat]').forEach(function (btn) {
      btn.onclick = function () {
        activeCategory = btn.getAttribute('data-cat') || 'All';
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
    var activeKey = normalizeCategory(activeCategory);
    var filtered = activeKey === 'all'
      ? subjects
      : subjects.filter(function (s) {
          return normalizeCategory(s && (s.category || s.categoryName)) === activeKey;
        });

    if (!filtered.length) {
      var emptyMsg = activeKey === 'all' ? 'No subjects found.' : 'No subjects found in this category.';
      grid.innerHTML = '<div style="grid-column:1/-1;color:var(--text-secondary);padding:20px">' + e(emptyMsg) + '</div>';
      return;
    }

    grid.innerHTML = filtered.map(function (subj) {
      var topics = subj.topics || [];
      var count = (subj._count && subj._count.topics) || topics.length;
      return (
        '<div class="lrn-card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center">' +
            '<span style="color:#202124;font-weight:800">&#128214;</span>' +
            '<span class="lrn-badge">' + count + ' Chapters</span>' +
          '</div>' +
          '<h2 style="font-family:var(--font-jakarta);font-size:1.12rem;font-weight:700">' + e(subj.name) + '</h2>' +
          '<p style="font-size:0.86rem;color:var(--text-secondary);line-height:1.5">' + e(subj.description) + '</p>' +
          '<div class="lrn-topic-preview">' +
            topics.slice(0, 3).map(function (t) { return '<span>&bull; ' + e(t.title) + '</span>'; }).join('') +
          '</div>' +
          '<a href="/notes/' + encodeURIComponent(subj.slug) + '" style="color:#c62828;font-weight:600;font-size:0.88rem;margin-top:6px">Explore ' + e(subj.name) + ' &rarr;</a>' +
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
      var params = new URLSearchParams(global.location.search);
      var requestedCategory = (params.get('category') || '').trim();
      var data = await global.SKApi.apiFetch('/api/notes/subjects');
      subjects = (data && data.subjects) || [];
      categories = buildCategories(subjects, data && data.categories);
      if (requestedCategory) {
        var reqKey = normalizeCategory(requestedCategory);
        var matchedCat = categories.find(function (c) { return normalizeCategory(c) === reqKey; });
        if (matchedCat) {
          activeCategory = matchedCat;
        } else {
          categories.push(requestedCategory);
          activeCategory = requestedCategory;
        }
      }
      renderCategories();
      renderSubjects();
    } catch (err) {
      document.getElementById('notes-subjects-grid').innerHTML =
        '<div style="grid-column:1/-1;color:#c62828">' + e(err && err.message ? err.message : 'Failed to load notes subjects.') + '</div>';
    }
  });
})(window);
