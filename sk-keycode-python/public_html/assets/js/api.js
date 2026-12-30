/* SK KeyCode — API Fetch Wrapper, Token Storage & Safe HTML Utilities */
(function (global) {
  'use strict';

  var TOKEN_KEY = 'sk_token';
  var AUTH_CACHE_KEY = 'sk-keycode-auth';

  function getToken() {
    try {
      return global.localStorage.getItem(TOKEN_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function setToken(token) {
    try {
      if (token) {
        global.localStorage.setItem(TOKEN_KEY, token);
      } else {
        global.localStorage.removeItem(TOKEN_KEY);
      }
    } catch (_) {}
  }

  function getCachedAuth() {
    try {
      var raw = global.localStorage.getItem(AUTH_CACHE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && parsed.user ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function setCachedAuth(user, token) {
    try {
      if (user) {
        global.localStorage.setItem(
          AUTH_CACHE_KEY,
          JSON.stringify({ user: user, token: token || getToken() || null })
        );
      } else {
        global.localStorage.removeItem(AUTH_CACHE_KEY);
      }
    } catch (_) {}
    if (typeof token === 'string' && token) {
      setToken(token);
    }
  }

  function clearAuthStorage() {
    try {
      global.localStorage.removeItem(TOKEN_KEY);
      global.localStorage.removeItem(AUTH_CACHE_KEY);
    } catch (_) {}
  }

  function getAuthHeaders(extra, skipJsonContentType) {
    var headers = {};
    if (!skipJsonContentType) {
      headers['Content-Type'] = 'application/json';
    }
    var token = getToken();
    if (token) {
      headers['Authorization'] = 'Bearer ' + token;
    }
    if (extra) {
      Object.keys(extra).forEach(function (k) {
        headers[k] = extra[k];
      });
    }
    return headers;
  }

  async function apiFetch(pathOrUrl, options) {
    var opts = options || {};
    var url =
      pathOrUrl.indexOf('http://') === 0 || pathOrUrl.indexOf('https://') === 0
        ? pathOrUrl
        : global.SKConfig.apiUrl(pathOrUrl);

    var isFormData = typeof FormData !== 'undefined' && opts.body instanceof FormData;
    var headers = getAuthHeaders(opts.headers, isFormData);

    var res = await global.fetch(url, Object.assign({}, opts, {
      credentials: 'include',
      headers: headers,
    }));

    if (res.status === 204) {
      return null;
    }

    var text = await res.text();
    var data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (_) {
        data = { raw: text };
      }
    }

    if (!res.ok) {
      var errMsg =
        (data && (data.error || data.message)) ||
        'Request failed with status ' + res.status;
      var err = new Error(errMsg);
      err.status = res.status;
      err.payload = data;
      throw err;
    }

    return data;
  }

  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeHref(url) {
    var raw = String(url || '').trim();
    if (!raw) return '#';
    if (raw.charAt(0) === '/' || raw.charAt(0) === '#') return raw;
    if (/^https?:\/\//i.test(raw)) return raw;
    return '#';
  }

  function sanitizeImageSrc(url) {
    var raw = String(url || '').trim();
    if (!raw) return '';
    if (raw.charAt(0) === '/') return raw;
    if (/^https?:\/\//i.test(raw)) return raw;
    if (/^data:image\/(png|jpeg|jpg|webp);base64,[a-z0-9+/=]+$/i.test(raw)) return raw;
    return '';
  }

  function formatDateIN(val) {
    if (!val) return '-';
    var d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function formatDateTimeIN(val) {
    if (!val) return '-';
    var d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function loadExternalScript(src, globalName) {
    if (globalName && global[globalName]) {
      return Promise.resolve(global[globalName]);
    }
    var existing = document.querySelector('script[data-sk-src="' + src + '"]');
    if (existing) {
      return new Promise(function (resolve, reject) {
        if (existing.getAttribute('data-loaded') === 'true') {
          resolve(globalName ? global[globalName] : true);
          return;
        }
        existing.addEventListener('load', function () {
          resolve(globalName ? global[globalName] : true);
        });
        existing.addEventListener('error', function () {
          reject(new Error('Failed to load script: ' + src));
        });
      });
    }
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.setAttribute('data-sk-src', src);
      s.onload = function () {
        s.setAttribute('data-loaded', 'true');
        resolve(globalName ? global[globalName] : true);
      };
      s.onerror = function () {
        reject(new Error('Failed to load external script: ' + src));
      };
      document.head.appendChild(s);
    });
  }

  function loadExternalCss(href) {
    if (document.querySelector('link[href="' + href + '"]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }

  global.SKApi = {
    TOKEN_KEY: TOKEN_KEY,
    AUTH_CACHE_KEY: AUTH_CACHE_KEY,
    getToken: getToken,
    setToken: setToken,
    getCachedAuth: getCachedAuth,
    setCachedAuth: setCachedAuth,
    clearAuthStorage: clearAuthStorage,
    getAuthHeaders: getAuthHeaders,
    apiFetch: apiFetch,
    escapeHtml: escapeHtml,
    sanitizeHref: sanitizeHref,
    sanitizeImageSrc: sanitizeImageSrc,
    formatDateIN: formatDateIN,
    formatDateTimeIN: formatDateTimeIN,
    loadExternalScript: loadExternalScript,
    loadExternalCss: loadExternalCss,
  };
})(window);
