/* SK KeyCode — Homepage Interactive Tabs, Demand Bars & FAQ Accordion */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;

  var TRACKS = [
    {
      id: 'foundations',
      label: 'Foundations & Logic',
      title: 'Core Programming & Logical Thinking',
      summary: 'Build clear problem-solving fundamentals from basic control flow, functions, and modular design to clean debugging habits.',
      href: '/notes',
      cta: 'Explore Study Notes',
      topics: ['Logical Control Flow', 'Modular Functions', 'Clean Debugging Habits', 'Structured Data Modeling', 'File & Input Processing', 'Guided Lab Exercises'],
    },
    {
      id: 'problem-solving',
      label: 'DSA & Problem Solving',
      title: 'Data Structures & Problem Solving',
      summary: 'Progress from structured problem decomposition and recursion to arrays, trees, graphs, and efficient algorithmic thinking.',
      href: '/practice',
      cta: 'Open Coding Practice',
      topics: ['Arrays & Strings', 'Recursion & Backtracking', 'Linked Lists & Stacks', 'Sorting & Searching', 'Trees & Graph Traversal', 'Timed Challenge Prep'],
    },
    {
      id: 'applications',
      label: 'Application Engineering',
      title: 'Modern Web & Application Design',
      summary: 'Design responsive user interfaces, well-structured data workflows, account security, and complete student projects.',
      href: '/notes',
      cta: 'Browse Curriculum',
      topics: ['Responsive Page Layout', 'Interactive Form Design', 'Data Workflows', 'Account Access Design', 'Portfolio Publishing', 'Project Walkthroughs'],
    },
    {
      id: 'career-prep',
      label: 'University & Career',
      title: 'Academic Practicals & Placement Readiness',
      summary: 'Prepare for school boards, university practical vivas, and technical interviews with supervised weekly assignments.',
      href: '/admission',
      cta: 'Apply for Batch',
      topics: ['Small Batch Mentorship', 'Weekly Evaluated Tasks', '1-on-1 Code Reviews', 'Viva & Exam Readiness', 'Verified Certificates', 'Progress Tracking'],
    },
  ];

  var DEMAND = [
    { year: '2025', score: 68, pct: '68%' },
    { year: '2026', score: 74, pct: '74%' },
    { year: '2027', score: 81, pct: '81%' },
    { year: '2028', score: 87, pct: '87%' },
    { year: '2029', score: 92, pct: '92%' },
    { year: '2030', score: 97, pct: '97%' },
  ];

  var FAQS = [
    {
      q: 'How does the SK Classes admission and Student ID system work?',
      a: 'When you submit the online Join Us form, you receive an instant Application ID and downloadable PDF receipt. Once approved by Admin, your official Student ID unlocks assignments, attendance, and full portal progress tracking.',
    },
    {
      q: 'Can I register now and start learning before offline classes begin?',
      a: 'Yes! Creating a student account unlocks instant access to 397+ structured study chapters, interactive CodeLab practice, 100 guided challenges, and SK AI Mentor.',
    },
    {
      q: 'What tools are included inside the SK KeyCode learning portal?',
      a: 'Every learner gets structured chapter notes, an interactive practice CodeLab, auto-graded problem sets with progress tracking, assignments, announcements, and an AI study assistant.',
    },
    {
      q: 'How do I unlock the verified SK Classes Certificate?',
      a: 'Complete at least 10 unique coding challenges cleanly on your account to unlock your official signed and stamped Certificate of Completion, downloadable as an A4 PDF directly from your portfolio.',
    },
    {
      q: 'Where is SK Classes located and what batch timings are available?',
      a: 'Campus: Patel Mohalla, Near Jama Masjid, Panvel, Navi Mumbai, 410206. Batches run in Morning, Afternoon, and Evening slots with personal group mentorship by Prof. Sahil Ibrahim Khan.',
    },
  ];

  var activeTrackId = TRACKS[0].id;
  var openFaqIdx = 0;

  function renderTracks() {
    var tabsEl = document.getElementById('sk-track-tabs');
    var panelEl = document.getElementById('sk-track-panel');
    if (!tabsEl || !panelEl) return;

    tabsEl.innerHTML = TRACKS.map(function (t) {
      return '<button type="button" class="track-tab ' + (t.id === activeTrackId ? 'active' : '') + '" data-track="' + e(t.id) + '">' + e(t.label) + '</button>';
    }).join('');

    tabsEl.querySelectorAll('[data-track]').forEach(function (btn) {
      btn.onclick = function () {
        activeTrackId = btn.getAttribute('data-track');
        renderTracks();
      };
    });

    var current = TRACKS.find(function (t) { return t.id === activeTrackId; }) || TRACKS[0];
    panelEl.innerHTML =
      '<div>' +
        '<div class="section-eyebrow">Curriculum Track</div>' +
        '<h3 style="font-family:var(--font-jakarta);font-size:1.3rem;font-weight:700;margin-bottom:8px">' + e(current.title) + '</h3>' +
        '<p style="font-size:0.92rem;color:var(--text-secondary);line-height:1.6;margin-bottom:18px">' + e(current.summary) + '</p>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
          '<a href="' + current.href + '" class="btn-primary">' + e(current.cta) + ' &rarr;</a>' +
          '<a href="/admission" class="btn-secondary">Enroll Batch</a>' +
        '</div>' +
      '</div>' +
      '<div class="track-topics">' +
        current.topics.map(function (tp) {
          return '<div class="track-topic-item">&bull; ' + e(tp) + '</div>';
        }).join('') +
      '</div>';
  }

  function renderDemand() {
    var barsEl = document.getElementById('sk-demand-bars');
    if (!barsEl) return;
    barsEl.innerHTML = DEMAND.map(function (d) {
      return (
        '<div class="bar-col">' +
          '<div class="bar-fill" style="height:' + d.score + '%">' + e(d.pct) + '</div>' +
          '<span class="bar-year">' + e(d.year) + '</span>' +
        '</div>'
      );
    }).join('');
  }

  function renderFaqs() {
    var box = document.getElementById('sk-faq-list');
    if (!box) return;
    box.innerHTML = FAQS.map(function (item, idx) {
      var isOpen = idx === openFaqIdx;
      return (
        '<div class="faq-item">' +
          '<button type="button" class="faq-btn" data-faq="' + idx + '">' +
            '<span>' + e(item.q) + '</span>' +
            '<span style="color:#dc2626;font-size:1.1rem">' + (isOpen ? '&minus;' : '+') + '</span>' +
          '</button>' +
          (isOpen ? '<div class="faq-ans">' + e(item.a) + '</div>' : '') +
        '</div>'
      );
    }).join('');

    box.querySelectorAll('[data-faq]').forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute('data-faq'));
        openFaqIdx = openFaqIdx === idx ? -1 : idx;
        renderFaqs();
      };
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderTracks();
    renderDemand();
    renderFaqs();
  });
})(window);
