/* SK KeyCode — Dedicated Full-Page SK AI Mentor Controller */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;
  var sessionId = '';
  var sending = false;
  var typeTimer = null;
  var renderSeq = 0;
  var lastFailedPrompt = '';
  var messages = [
    {
      role: 'assistant',
      content: 'Welcome to **SK AI Mentor**! Ask any C, C++, Java, Python, SQL, Full Stack, DSA doubt, or SK Classes Panvel admission query.',
    },
  ];

  function getOrCreateSessionId() {
    var user = global.SKAuth.getState().user;
    var key = user ? 'sk_chat_session_' + user.studentId : 'sk_chat_session_guest';
    try {
      var ex = global.localStorage.getItem(key);
      if (ex) return ex;
      var created = 'sk_' + (user ? user.studentId : 'guest') + '_' + Date.now();
      global.localStorage.setItem(key, created);
      return created;
    } catch (_) {
      return 'sk_guest_' + Date.now();
    }
  }

  function rotateSessionId() {
    var user = global.SKAuth.getState().user;
    var key = user ? 'sk_chat_session_' + user.studentId : 'sk_chat_session_guest';
    var created = 'sk_' + (user ? user.studentId : 'guest') + '_' + Date.now();
    try { global.localStorage.setItem(key, created); } catch (_) {}
    sessionId = created;
    return created;
  }

  async function renderMessages() {
    var box = document.getElementById('cb-messages');
    if (!box) return;
    var seq = ++renderSeq;
    var htmlParts = [];
    for (var i = 0; i < messages.length; i++) {
      var m = messages[i];
      if (m.role === 'user') {
        htmlParts.push('<div class="sk-chat-msg-user">' + e(m.content) + '</div>');
      } else if (m.isError) {
        htmlParts.push(
          '<div class="sk-chat-msg-error" style="max-width:85%">' +
            '<div>' + e(m.content) + '</div>' +
            (lastFailedPrompt ? '<button type="button" class="sk-chat-retry-btn" data-cb-retry="1">Retry</button>' : '') +
          '</div>'
        );
      } else if (m.content) {
        var md = await global.SKMarkdown.renderMarkdown(m.content);
        if (seq !== renderSeq) return;
        htmlParts.push('<div class="sk-chat-msg-bot" style="max-width:85%;padding:14px 18px">' + md + '</div>');
      } else {
        htmlParts.push('<div class="sk-chat-msg-bot"><div class="sk-typing-dots"><span></span><span></span><span></span></div></div>');
      }
    }
    if (seq !== renderSeq) return;
    box.innerHTML = htmlParts.join('');
    box.scrollTop = box.scrollHeight;
    box.querySelectorAll('[data-cb-retry]').forEach(function (btn) {
      btn.onclick = function () {
        if (lastFailedPrompt && !sending) sendMessage(lastFailedPrompt);
      };
    });
  }

  function animateReply(fullText) {
    return new Promise(function (resolve) {
      if (typeTimer) global.clearInterval(typeTimer);
      var tokens = fullText.split(/(\s+)/);
      var idx = 0;
      var step = Math.max(2, Math.ceil(tokens.length / 28));
      var target = messages.length - 1;
      if (tokens.length <= 4) {
        messages[target] = { role: 'assistant', content: fullText };
        renderMessages();
        resolve();
        return;
      }
      typeTimer = global.setInterval(function () {
        idx = Math.min(tokens.length, idx + step);
        messages[target] = { role: 'assistant', content: tokens.slice(0, idx).join('') };
        renderMessages();
        if (idx >= tokens.length) {
          global.clearInterval(typeTimer);
          typeTimer = null;
          resolve();
        }
      }, 26);
    });
  }

  async function sendMessage(overrideText) {
    var inp = document.getElementById('cb-input');
    var btn = document.getElementById('cb-send-btn');
    var text = String(overrideText !== undefined ? overrideText : (inp ? inp.value : '')).trim();
    if (!text || sending) return;
    if (!sessionId) sessionId = getOrCreateSessionId();

    if (inp) inp.value = '';
    lastFailedPrompt = text;
    sending = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
    if (inp) inp.disabled = true;

    messages.push({ role: 'user', content: text });
    messages.push({ role: 'assistant', content: '' });
    renderMessages();

    var controller = typeof global.AbortController === 'function' ? new global.AbortController() : null;
    var timerId = controller ? global.setTimeout(function () { controller.abort(); }, 35000) : null;

    try {
      var sendJson = function (sid) {
        return global.fetch(global.SKConfig.apiUrl('/api/chatbot/message'), {
          method: 'POST',
          credentials: 'include',
          headers: global.SKApi.getAuthHeaders(),
          signal: controller ? controller.signal : undefined,
          body: JSON.stringify({ sessionId: sid, message: text, pageContext: '/chatbot' }),
        });
      };

      var res = await sendJson(sessionId);
      if (res.status === 403) {
        res = await sendJson(rotateSessionId());
      }
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(data.error || 'Chatbot service returned HTTP ' + res.status);

      var reply = String(data.reply || data.message || '').trim();
      if (!reply) throw new Error('AI Tutor returned an empty response.');
      lastFailedPrompt = '';
      await animateReply(reply);
    } catch (err) {
      var errText = err && err.name === 'AbortError'
        ? 'Request timed out waiting for AI Tutor response. Please retry.'
        : (err && err.message ? err.message : 'AI Tutor service unavailable.');
      messages[messages.length - 1] = {
        role: 'assistant',
        isError: true,
        content: errText,
      };
      renderMessages();
    } finally {
      if (timerId) global.clearTimeout(timerId);
      sending = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Send'; }
      if (inp) { inp.disabled = false; inp.focus(); }
    }
  }

  document.addEventListener('DOMContentLoaded', async function () {
    await global.SKAuth.refreshSession();
    sessionId = getOrCreateSessionId();

    try {
      var res = await global.fetch(
        global.SKConfig.apiUrl('/api/chatbot/history/' + encodeURIComponent(sessionId)),
        { credentials: 'include', headers: global.SKApi.getAuthHeaders({}, true) }
      );
      if (res.status === 403) {
        rotateSessionId();
      } else if (res.ok) {
        var d = await res.json();
        if (d && Array.isArray(d.messages) && d.messages.length) {
          messages = d.messages;
        }
      }
    } catch (_) {}

    renderMessages();

    document.querySelectorAll('[data-cb-prompt]').forEach(function (chip) {
      chip.onclick = function () { sendMessage(chip.getAttribute('data-cb-prompt')); };
    });

    document.getElementById('cb-form').onsubmit = function (ev) {
      ev.preventDefault();
      sendMessage();
    };

    document.getElementById('cb-clear-btn').onclick = function () {
      if (typeTimer) global.clearInterval(typeTimer);
      messages = [{ role: 'assistant', content: 'Fresh session started! What would you like to learn today?' }];
      renderMessages();
      global.fetch(
        global.SKConfig.apiUrl('/api/chatbot/history/' + encodeURIComponent(sessionId)),
        { method: 'DELETE', credentials: 'include', headers: global.SKApi.getAuthHeaders({}, true) }
      ).catch(function () {});
    };
  });
})(window);
