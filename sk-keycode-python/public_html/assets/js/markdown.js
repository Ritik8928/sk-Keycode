/* SK KeyCode — Markdown & Syntax Highlighter with DOMPurify XSS Sanitization */
(function (global) {
  'use strict';

  var libsReady = null;

  function ensureLibraries() {
    if (libsReady) return libsReady;
    global.SKApi.loadExternalCss(
      'https://cdn.jsdelivr.net/npm/@highlightjs/cdn-assets@11.9.0/styles/github-dark.min.css'
    );
    libsReady = Promise.all([
      global.SKApi.loadExternalScript(
        'https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js',
        'marked'
      ).catch(function () { return null; }),
      global.SKApi.loadExternalScript(
        'https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.min.js',
        'DOMPurify'
      ).catch(function () { return null; }),
      global.SKApi.loadExternalScript(
        'https://cdn.jsdelivr.net/npm/@highlightjs/cdn-assets@11.9.0/highlight.min.js',
        'hljs'
      ).catch(function () { return null; }),
    ]);
    return libsReady;
  }

  function sanitizeBasicFallback(mdText) {
    var escaped = global.SKApi.escapeHtml(mdText || '');
    // Safe offline markdown formatting on already-escaped text
    return escaped
      .replace(/```([\w+-]*)\n([\s\S]*?)```/g, function (_, lang, code) {
        return '<pre><code class="language-' + (lang || 'plaintext') + '">' + code + '</code></pre>';
      })
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\n\n+/g, '</p><p>')
      .replace(/^/, '<p>')
      .replace(/$/, '</p>');
  }

  async function renderMarkdown(mdText) {
    await ensureLibraries();
    var text = String(mdText || '').trim();
    if (!text) return '';

    var html = '';
    if (global.marked && typeof global.marked.parse === 'function') {
      global.marked.setOptions({ gfm: true, breaks: false });
      html = global.marked.parse(text);
    } else {
      html = sanitizeBasicFallback(text);
    }

    if (global.DOMPurify && typeof global.DOMPurify.sanitize === 'function') {
      html = global.DOMPurify.sanitize(html, {
        USE_PROFILES: { html: true },
        FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
        FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'style'],
      });
    } else {
      // Never inject raw HTML without DOMPurify
      html = sanitizeBasicFallback(text);
    }

    // Wrap tables inside horizontal scroll containers
    var wrap = document.createElement('div');
    wrap.innerHTML = html;
    wrap.querySelectorAll('table').forEach(function (tbl) {
      var box = document.createElement('div');
      box.className = 'tableWrap';
      tbl.parentNode.insertBefore(box, tbl);
      box.appendChild(tbl);
    });
    if (global.hljs && typeof global.hljs.highlightElement === 'function') {
      wrap.querySelectorAll('pre code').forEach(function (block) {
        try {
          global.hljs.highlightElement(block);
        } catch (_) {}
      });
    }
    return wrap.innerHTML;
  }

  async function highlightCodeBlock(code, lang) {
    await ensureLibraries();
    var pre = document.createElement('pre');
    pre.className = 'sk-code-pre';
    var codeEl = document.createElement('code');
    if (lang) {
      codeEl.className = 'language-' + String(lang).replace(/[^a-z0-9_+-]/gi, '');
    }
    codeEl.textContent = String(code || '');
    pre.appendChild(codeEl);

    if (global.hljs && typeof global.hljs.highlightElement === 'function') {
      try {
        global.hljs.highlightElement(codeEl);
      } catch (_) {}
    }
    return pre.outerHTML;
  }

  global.SKMarkdown = {
    ensureLibraries: ensureLibraries,
    renderMarkdown: renderMarkdown,
    highlightCodeBlock: highlightCodeBlock,
  };
})(window);
