
/* SK KeyCode - Shared Auth Helpers (Password Strength, Wave Artwork, Eye Toggles, Google OAuth) */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;

  // Track pending Google OAuth button
  var pendingGoogleButton = null;

  function evaluateStrength(pw) {
    var s = String(pw || '');
    if (!s) return { pct: 0, color: '#e2e8f0', label: '' };

    var score = 0;
    if (s.length >= 6) score++;
    if (s.length >= 8) score++;
    if (/[A-Z]/.test(s) && /[a-z]/.test(s)) score++;
    if (/\d/.test(s)) score++;
    if (/[^A-Za-z0-9]/.test(s)) score++;

    if (score <= 2) return { pct: 34, color: '#ef4444', label: 'Weak' };
    if (score <= 3) return { pct: 68, color: '#f59e0b', label: 'Good' };
    return { pct: 100, color: '#10b981', label: 'Strong' };
  }

  function renderWavePanel(containerId, eyebrow, headlineLines, quote) {
    var el = document.getElementById(containerId);
    if (!el) return;

    el.innerHTML =
      '<div class="auth-wave-panel">' +
      '<svg aria-hidden="true" viewBox="0 0 400 500" style="position:absolute;inset:0;width:100%;height:100%;opacity:0.22;pointer-events:none">' +
      '<circle cx="330" cy="70" r="140" fill="none" stroke="#9e9ea4" stroke-width="1.2"/>' +
      '<circle cx="330" cy="70" r="210" fill="none" stroke="#666666" stroke-width="0.9"/>' +
      '<path d="M-20 380 Q 140 290, 280 390 T 460 360" fill="none" stroke="#ff5252" stroke-width="1.5"/>' +
      '</svg>' +
      '<div class="auth-wave-eyebrow-row">' +
      '<span class="auth-wave-eyebrow">' + e(eyebrow) + '</span>' +
      '<span class="auth-wave-rule"></span>' +
      '</div>' +
      '<div class="auth-wave-bottom">' +
      '<h2 class="auth-wave-headline">' +
      headlineLines.map(function (line) {
        return '<div>' + e(line) + '</div>';
      }).join('') +
      '</h2>' +
      '<p class="auth-wave-quote">' + e(quote) + '</p>' +
      '</div>' +
      '</div>';
  }

  function bindEyeToggle(btnId, inputIds) {
    var btn = document.getElementById(btnId);
    if (!btn) return;

    var eyeSvg = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';

    var offSvg = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>';

    btn.innerHTML = eyeSvg;

    btn.addEventListener('click', function () {
      var list = Array.isArray(inputIds) ? inputIds : [inputIds];
      var first = document.getElementById(list[0]);
      if (!first) return;

      var showing = first.type === 'text';

      list.forEach(function (id) {
        var inp = document.getElementById(id);
        if (inp) inp.type = showing ? 'password' : 'text';
      });

      btn.innerHTML = showing ? eyeSvg : offSvg;
      btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
    });
  }

  // Restore Google button to its original state without clobbering existing markup
  function resetGoogleButton(btnEl) {
    if (!btnEl) return;

    btnEl.disabled = false;
    if (btnEl.dataset.origHtml) {
      btnEl.innerHTML = btnEl.dataset.origHtml;
    }
  }

  // Reload page only when restored from browser Back / Forward cache
  global.addEventListener('pageshow', function (event) {
    if (event.persisted) {
      global.location.reload();
      return;
    }

    var googleBtn = document.getElementById('login-google-btn');

    if (googleBtn) {
      if (!googleBtn.dataset.origHtml && !googleBtn.disabled) {
        googleBtn.dataset.origHtml = googleBtn.innerHTML;
      }
      resetGoogleButton(googleBtn);
    }

    pendingGoogleButton = null;
  });

  async function launchGoogleOAuth(btnEl, redirectPath) {
    if (btnEl) {
      if (!btnEl.dataset.origHtml && !btnEl.disabled) {
        btnEl.dataset.origHtml = btnEl.innerHTML;
      }
      btnEl.disabled = true;
      btnEl.textContent = 'Connecting to Google...';
      pendingGoogleButton = btnEl;
    }

    try {
      var origin = global.location.origin;
      var redir = redirectPath
        ? '&redirect=' + encodeURIComponent(redirectPath)
        : '';

      var data = await global.SKApi.apiFetch(
        '/api/auth/google/url?origin=' + encodeURIComponent(origin) + redir
      );

      if (!data || !data.url) {
        throw new Error('Google OAuth URL not returned.');
      }

      global.location.assign(data.url);

    } catch (err) {
      global.SKToast.error(
        err && err.message
          ? err.message
          : 'Google Sign-In is unavailable.'
      );

      resetGoogleButton(btnEl);
      pendingGoogleButton = null;
    }
  }

  global.SKAuthUI = {
    evaluateStrength: evaluateStrength,
    renderWavePanel: renderWavePanel,
    bindEyeToggle: bindEyeToggle,
    launchGoogleOAuth: launchGoogleOAuth,
  };

})(window);
