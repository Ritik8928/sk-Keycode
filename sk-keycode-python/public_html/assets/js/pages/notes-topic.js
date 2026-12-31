/* SK KeyCode — Lesson Topic Markdown Reader & Mark Complete Controller */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;

  function resolveSlugs() {
    var params = new URLSearchParams(global.location.search);
    if (params.get('subject') && params.get('topic')) {
      return { subject: params.get('subject'), topic: params.get('topic') };
    }
    var parts = global.location.pathname.replace(/^\/+|\/+$/g, '').split('/');
    if (parts[0] === 'notes' && parts.length >= 3) {
      return { subject: decodeURIComponent(parts[1]), topic: decodeURIComponent(parts[2]) };
    }
    return { subject: '', topic: '' };
  }

  document.addEventListener('DOMContentLoaded', async function () {
    var slugs = resolveSlugs();
    var sideEl = document.getElementById('topic-sidebar');
    var articleEl = document.getElementById('topic-article');

    if (!slugs.subject || !slugs.topic) {
      sideEl.classList.add('sk-hidden');
      articleEl.innerHTML = '<a href="/notes" style="color:var(--text-secondary)">&larr; All Subjects</a><h1>Lesson not found</h1>';
      return;
    }

    try {
      var d = await global.SKApi.apiFetch(
        '/api/notes/subjects/' + encodeURIComponent(slugs.subject) + '/' + encodeURIComponent(slugs.topic)
      );
      var topic = d && d.topic;
      if (!topic) throw new Error('Topic not found');

      document.title = topic.title + ' — ' + topic.subject.name + ' | SK KeyCode';
      var siblings = d.siblings || [];
      var prevTopic = d.prevTopic;
      var nextTopic = d.nextTopic;

      sideEl.innerHTML =
        '<div style="font-size:0.78rem;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-secondary);margin-bottom:10px">' +
          e(topic.subject.name) + ' (' + siblings.length + ')' +
        '</div>' +
        '<div>' +
          siblings.map(function (s, idx) {
            return '<a href="/notes/' + encodeURIComponent(topic.subject.slug) + '/' + encodeURIComponent(s.slug) + '" class="topic-side-link ' + (s.slug === topic.slug ? 'active' : '') + '">' + (idx + 1) + '. ' + e(s.title) + '</a>';
          }).join('') +
        '</div>';

      var renderedMarkdown = await global.SKMarkdown.renderMarkdown(topic.contentMarkdown || '');
      var highlightedCode = await global.SKMarkdown.highlightCodeBlock(topic.codeExample || '', topic.language || 'javascript');

      articleEl.innerHTML =
        '<a href="/notes/' + encodeURIComponent(topic.subject.slug) + '" style="display:inline-flex;align-items:center;gap:6px;font-size:0.86rem;color:var(--text-secondary);margin-bottom:12px">&larr; ' + e(topic.subject.name) + '</a>' +
        '<h1 class="lrn-title" style="margin-bottom:10px">' + e(topic.title) + '</h1>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px;font-size:0.8rem">' +
          '<span class="lrn-badge">' + e(topic.difficulty || 'Beginner') + '</span>' +
          '<span class="lrn-badge">' + e(topic.readTime || '10 min read') + '</span>' +
          '<span class="lrn-badge">Language: ' + e((topic.language || 'text').toUpperCase()) + '</span>' +
        '</div>' +
        '<div class="topic-markdown">' + renderedMarkdown + '</div>' +
        '<div class="topic-code-section">' +
          '<div class="topic-code-head"><strong>Interactive Code Snapshot</strong><a href="/editor" style="color:#dc2626;font-weight:600">Try in Code Editor &rarr;</a></div>' +
          highlightedCode +
        '</div>' +
        '<div class="topic-footer-actions">' +
          '<button type="button" id="topic-complete-btn" class="sk-submit-btn">Mark Lesson Complete (+25 XP)</button>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
            (prevTopic ? '<a href="/notes/' + encodeURIComponent(topic.subject.slug) + '/' + encodeURIComponent(prevTopic.slug) + '" class="adm-btn-secondary">&larr; ' + e(prevTopic.title) + '</a>' : '') +
            (nextTopic ? '<a href="/notes/' + encodeURIComponent(topic.subject.slug) + '/' + encodeURIComponent(nextTopic.slug) + '" class="sk-submit-btn">' + e(nextTopic.title) + ' &rarr;</a>' : '') +
          '</div>' +
        '</div>';

      var btn = document.getElementById('topic-complete-btn');
      btn.onclick = async function () {
        var user = global.SKAuth.getState().user;
        if (!user) {
          global.SKToast.error('Please sign in with your Student ID to save lesson progress.');
          return;
        }
        btn.disabled = true;
        try {
          var res = await global.SKApi.apiFetch('/api/progress/note-complete', {
            method: 'POST',
            body: JSON.stringify({
              subjectSlug: topic.subject.slug,
              topicSlug: topic.slug,
              topicTitle: topic.title,
            }),
          });
          btn.textContent = 'Completed \u2713';
          global.SKToast.success(
            res && res.alreadyCompleted
              ? 'Already marked complete!'
              : 'Topic completed! +25 XP added to your portfolio profile.'
          );
        } catch (err) {
          btn.disabled = false;
          global.SKToast.error(err && err.message ? err.message : 'Failed to record completion.');
        }
      };
    } catch (err) {
      sideEl.classList.add('sk-hidden');
      if (err && (err.status === 401 || err.status === 403)) {
        articleEl.innerHTML =
          '<a href="/notes" style="color:var(--text-secondary)">&larr; All Subjects</a>' +
          '<div style="margin-top:14px">' +
            '<div style="font-size:0.78rem;font-weight:700;color:#dc2626;text-transform:uppercase;margin-bottom:6px">STUDENT ACCESS</div>' +
            '<h1 class="lrn-title" style="margin-bottom:8px">Sign in to view this lesson chapter</h1>' +
            '<p style="color:var(--text-secondary);font-size:0.92rem;margin-bottom:16px">Sign in with your SK Classes Student ID to read full Markdown explanations, syntax-highlighted code snapshots, and save +25 XP progress.</p>' +
            '<a href="/auth/login?redirect=' + encodeURIComponent(global.location.pathname) + '" class="sk-submit-btn">Sign In to Continue &rarr;</a>' +
          '</div>';
      } else {
        articleEl.innerHTML =
          '<a href="/notes/' + encodeURIComponent(slugs.subject) + '">&larr; Back</a>' +
          '<h1>Topic not found</h1><p style="color:#dc2626">' + e(err && err.message ? err.message : '') + '</p>';
      }
    }
  });
})(window);
