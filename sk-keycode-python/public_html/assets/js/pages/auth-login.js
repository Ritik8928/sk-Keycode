/* SK KeyCode — Login Page Controller (Student & Admin Modes + Google OAuth) */
(function (global) {
  'use strict';

  var REMEMBER_KEY = 'sk_remember_identifier';
  var mode = 'student';
  var loading = false;

  function safeInternalRedirect(candidate) {
    var raw = String(candidate || '').trim();
    if (raw.charAt(0) === '/' && raw.indexOf('//') !== 0) return raw;
    return '';
  }

  function setLoginNotice(msg) {
    var box = document.getElementById('login-notice-banner');
    if (!box) return;
    if (msg) {
      box.textContent = String(msg);
      box.classList.remove('sk-hidden');
    } else {
      box.textContent = '';
      box.classList.add('sk-hidden');
    }
  }

  function setLoginError(msg) {
    var box = document.getElementById('login-error-banner');
    if (!box) return;
    if (msg) {
      box.textContent = String(msg);
      box.classList.remove('sk-hidden');
    } else {
      box.textContent = '';
      box.classList.add('sk-hidden');
    }
  }

  function applyModeUI() {
    setLoginError('');
    document.querySelectorAll('[data-login-mode]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-login-mode') === mode);
    });

    var isAdmin = mode === 'admin';
    var titleEl = document.getElementById('login-title');
    var subEl = document.getElementById('login-subtitle');
    var idLabel = document.getElementById('login-id-label');
    var idInput = document.getElementById('login-identifier');
    var forgotLink = document.getElementById('login-forgot-link');
    var googleWrap = document.getElementById('login-google-wrap');

    if (isAdmin) {
      global.SKAuthUI.renderWavePanel(
        'login-wave-mount',
        'SK CLASSES ADMIN PORTAL',
        ['Secure Staff', 'Management &', 'Admissions Desk'],
        'Sign in with your verified SK Classes Administrator User ID or email to oversee admissions, students, notes, and schedules.'
      );
      if (titleEl) titleEl.textContent = 'Admin Console Sign In';
      if (subEl) subEl.textContent = 'Enter your SK Classes Admin ID or registered email address';
      if (idLabel) idLabel.textContent = 'Admin User ID or Email';
      if (idInput) idInput.placeholder = 'AdminSK4679 or admin email';
      if (forgotLink) forgotLink.href = '/auth/forgot-password?mode=admin';
      if (googleWrap) googleWrap.classList.add('sk-hidden');
    } else {
      global.SKAuthUI.renderWavePanel(
        'login-wave-mount',
        'A WISE QUOTE',
        ['Get Everything', 'You Want', 'Start Today'],
        'Every great developer once wrote their first loop. Stay consistent, ask questions cleanly, and build projects worth showing.'
      );
      if (titleEl) titleEl.textContent = 'Welcome Back';
      if (subEl) subEl.textContent = 'Enter your SK Student ID or email to open your learning portal';
      if (idLabel) idLabel.textContent = 'Email or Student ID';
      if (idInput) idInput.placeholder = 'e.g. SKS-0001-2026 or email';
      if (forgotLink) forgotLink.href = '/auth/forgot-password';
      if (googleWrap) googleWrap.classList.remove('sk-hidden');
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var params = new URLSearchParams(global.location.search);
    if (params.get('mode') === 'admin') mode = 'admin';
    var redirectTo = safeInternalRedirect(params.get('redirect'));
    var reason = params.get('reason') || '';

    if (reason === 'enquiry_login_required' || (redirectTo && redirectTo.indexOf('/admission') === 0)) {
      setLoginNotice('Please log in to submit your enquiry.');
    }

    var regLink = document.getElementById('login-register-link');
    if (regLink && redirectTo) {
      var rq = new URLSearchParams();
      rq.set('redirect', redirectTo);
      if (reason) rq.set('reason', reason);
      regLink.href = '/auth/register?' + rq.toString();
    }

    var oauthErr = params.get('error');
    if (oauthErr) {
      var map = {
        google_cancelled: 'Google sign-in was cancelled.',
        google_invalid_state: 'Google OAuth security verification failed or expired. Please try signing in again.',
        google_not_configured: 'Google OAuth credentials are not configured on the server.',
        google_token_exchange_failed: 'Google token verification failed. Please retry.',
        google_auth_failed: 'Google sign-in failed. Please sign in with email & password.',
      };
      var oauthMsg = map[oauthErr] || 'Authentication could not be completed.';
      setLoginError(oauthMsg);
      global.SKToast.error(oauthMsg);
    }

    var idInput = document.getElementById('login-identifier');
    var pwInput = document.getElementById('login-password');
    var remInput = document.getElementById('login-remember');
    try {
      var savedId = global.localStorage.getItem(REMEMBER_KEY);
      if (savedId && idInput && !idInput.value) idInput.value = savedId;
    } catch (_) {}

    global.SKAuthUI.bindEyeToggle('login-eye-btn', 'login-password');
    applyModeUI();

    document.querySelectorAll('[data-login-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        mode = btn.getAttribute('data-login-mode') || 'student';
        applyModeUI();
      });
    });

    var googleBtn = document.getElementById('login-google-btn');
    if (googleBtn) {
      googleBtn.addEventListener('click', function () {
        global.SKAuthUI.launchGoogleOAuth(googleBtn, redirectTo);
      });
    }

    var form = document.getElementById('sk-login-form');
    var submitBtn = document.getElementById('login-submit-btn');
    if (!form) return;

    form.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      if (loading) return;
      setLoginError('');

      var identifier = (idInput.value || '').trim();
      var password = pwInput.value || '';
      if (!identifier || !password) {
        setLoginError('Please enter your credentials.');
        global.SKToast.error('Please enter your credentials.');
        return;
      }

      loading = true;
      submitBtn.disabled = true;
      submitBtn.textContent = mode === 'admin' ? 'Verifying Admin...' : 'Signing In...';

      try {
        var data = await global.SKApi.apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            identifier: identifier,
            password: password,
            loginType: mode === 'admin' ? 'ADMIN' : 'STUDENT',
            rememberMe: Boolean(remInput && remInput.checked),
          }),
        });

        var user = data && data.user;
        if (!user) throw new Error('Invalid server login response.');

        if (mode === 'admin' && user.role !== 'ADMIN') {
          await global.SKApi.apiFetch('/api/auth/logout', { method: 'POST' }).catch(function () {});
          throw new Error('This account is a Student account. Switch to Student Login tab.');
        }

        if (mode === 'student' && user.role === 'ADMIN') {
          await global.SKApi.apiFetch('/api/auth/logout', { method: 'POST' }).catch(function () {});
          throw new Error('Please use the Admin Login option to sign in as administrator.');
        }

        try {
          if (remInput && remInput.checked) {
            global.localStorage.setItem(REMEMBER_KEY, identifier);
          } else {
            global.localStorage.removeItem(REMEMBER_KEY);
          }
        } catch (_) {}

        global.SKAuth.setAuth(user, data.token || '');
        global.SKToast.success('Welcome back, ' + (user.name || 'Developer') + '!');

        var dest = redirectTo || (user.role === 'ADMIN' ? '/admin' : '/portfolio/' + encodeURIComponent(user.studentId));
        global.location.assign(dest);
      } catch (err) {
        var errMsg = err && err.message ? err.message : 'Login failed.';
        setLoginError(errMsg);
        global.SKToast.error(errMsg);
      } finally {
        loading = false;
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign In';
      }
    });
  });
})(window);
