/* SK KeyCode — Accessible Toast Notification System */
(function (global) {
  'use strict';

  var stackEl = null;

  function ensureStack() {
    if (stackEl && document.body.contains(stackEl)) return stackEl;
    stackEl = document.createElement('div');
    stackEl.className = 'sk-toast-stack';
    stackEl.setAttribute('role', 'status');
    stackEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(stackEl);
    return stackEl;
  }

  function show(message, kind, durationMs) {
    var type = kind || 'info';
    var ttl = typeof durationMs === 'number' ? durationMs : 3800;
    var root = ensureStack();

    var toast = document.createElement('div');
    toast.className = 'sk-toast sk-toast-' + type;

    var textSpan = document.createElement('span');
    textSpan.textContent = String(message || '');

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sk-toast-close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    });

    toast.appendChild(textSpan);
    toast.appendChild(closeBtn);
    root.appendChild(toast);

    global.setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, ttl);
  }

  global.SKToast = {
    show: show,
    success: function (msg, ms) { show(msg, 'success', ms); },
    error: function (msg, ms) { show(msg, 'error', ms || 4600); },
    info: function (msg, ms) { show(msg, 'info', ms); },
  };
})(window);
