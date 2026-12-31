/* SK KeyCode — Forgot Password Controller (Student 3-Step OTP + Admin Reset Link) */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;
  var recoveryMode = 'STUDENT';
  var step = 'request';
  var identifier = '';
  var maskedEmail = '';
  var emailNotice = '';
  var verifiedToken = '';
  var adminEmail = '';
  var adminNotice = '';
  var loading = false;
  var cooldown = 0;
  var timer = null;

  function startCooldown() {
    cooldown = 60;
    if (timer) global.clearInterval(timer);
    timer = global.setInterval(function () {
      cooldown -= 1;
      var btn = document.getElementById('fp-resend-btn');
      if (!btn) return;
      if (cooldown <= 0) {
        global.clearInterval(timer);
        btn.disabled = loading;
        btn.textContent = 'Resend OTP';
      } else {
        btn.disabled = true;
        btn.textContent = 'Resend OTP in ' + cooldown + 's';
      }
    }, 1000);
  }

  function render() {
    var content = document.getElementById('fp-content');
    var backLink = document.getElementById('fp-back-link');
    var secBadge = document.getElementById('fp-sec-badge');
    if (!content) return;

    var isAdmin = recoveryMode === 'ADMIN';
    global.SKAuthUI.renderWavePanel(
      'fp-wave-mount',
      isAdmin ? 'ADMIN SECURITY RECOVERY' : 'EMAIL OTP RECOVERY',
      isAdmin ? ['Verified Admin', 'Single-Use Link', 'Password Reset'] : ['Verify With OTP', 'Access Your', 'Account Safely'],
      isAdmin
        ? 'Admin password recovery is locked to the verified SK Classes administrator email with a 15-minute single-use link sent via Brevo.'
        : 'We send a secure 6-digit verification code to your registered email so only you can reset your password.'
    );

    if (backLink) {
      backLink.href = isAdmin ? '/auth/login?mode=admin' : '/auth/login';
      backLink.textContent = isAdmin ? '\u2190 Back to Admin Login' : '\u2190 Back to Sign In';
    }
    if (secBadge) secBadge.textContent = isAdmin ? 'Brevo Reset Link' : 'Brevo OTP Security';

    if (isAdmin) {
      content.innerHTML =
        '<h1 class="auth-title">Admin Forgot Password</h1>' +
        '<p class="auth-subtitle">Enter the verified SK Classes administrator email to receive a single-use 15-minute reset link via Brevo</p>' +
        '<form class="auth-form" id="fp-admin-form">' +
          '<div class="auth-field"><label class="auth-label" for="fp-admin-email">Verified Admin Email</label>' +
          '<input id="fp-admin-email" type="email" required class="auth-input" placeholder="Enter verified admin email address" value="' + e(adminEmail) + '" /></div>' +
          '<button type="submit" class="auth-submit-btn" id="fp-submit-btn"' + (loading ? ' disabled' : '') + '>' + (loading ? 'Sending Reset Link...' : 'Send Admin Reset Link \u2192') + '</button>' +
        '</form>' +
        (adminNotice ? '<div class="auth-warn-card" style="margin-top:16px"><strong>Recovery Status:</strong> ' + e(adminNotice) + '</div>' : '');

      document.getElementById('fp-admin-form').onsubmit = async function (ev) {
        ev.preventDefault();
        adminEmail = (document.getElementById('fp-admin-email').value || '').trim();
        loading = true;
        render();
        try {
          var d = await global.SKApi.apiFetch('/api/auth/admin/forgot-password', {
            method: 'POST',
            body: JSON.stringify({ email: adminEmail }),
          });
          if (!d || !d.sent || !d.emailSent) {
            throw new Error((d && (d.error || d.emailNotice)) || 'Failed to send admin recovery email via Brevo.');
          }
          adminNotice = d.message || 'Check the verified Admin email inbox for the single-use reset link.';
          global.SKToast.success('Admin reset link sent via Brevo.');
        } catch (err) {
          adminNotice = err && err.message ? err.message : 'Admin recovery email failed.';
          global.SKToast.error(adminNotice);
        } finally {
          loading = false;
          render();
        }
      };
      return;
    }

    var stepper =
      '<div class="auth-step-indicator">' +
        '<span class="auth-step-pill ' + (step === 'request' ? 'active' : 'done') + '">1. Email</span>' +
        '<span class="auth-step-line"></span>' +
        '<span class="auth-step-pill ' + (step === 'otp' ? 'active' : step === 'password' ? 'done' : '') + '">2. OTP</span>' +
        '<span class="auth-step-line"></span>' +
        '<span class="auth-step-pill ' + (step === 'password' ? 'active' : '') + '">3. Password</span>' +
      '</div>';

    if (step === 'request') {
      content.innerHTML = stepper +
        '<h1 class="auth-title">Forgot Password</h1>' +
        '<p class="auth-subtitle">Enter your registered Email or SK Student ID to receive a 6-digit verification OTP</p>' +
        '<form class="auth-form" id="fp-req-form">' +
          '<div class="auth-field"><label class="auth-label" for="fp-id">Email or Student ID</label>' +
          '<input id="fp-id" required class="auth-input" placeholder="Enter your email or SKS ID" value="' + e(identifier) + '" /></div>' +
          '<button type="submit" class="auth-submit-btn"' + (loading ? ' disabled' : '') + '>' + (loading ? 'Sending OTP...' : 'Send 6-Digit OTP \u2192') + '</button>' +
        '</form>';
      document.getElementById('fp-req-form').onsubmit = function (ev) {
        ev.preventDefault();
        identifier = (document.getElementById('fp-id').value || '').trim();
        sendStudentOtp();
      };
    } else if (step === 'otp') {
      content.innerHTML = stepper +
        '<h1 class="auth-title">Enter Email OTP</h1>' +
        '<p class="auth-subtitle">We sent a 6-digit verification code to <strong>' + e(maskedEmail) + '</strong></p>' +
        (emailNotice ? '<div class="auth-warn-card"><strong>Brevo Delivery Note:</strong> ' + e(emailNotice) + '</div>' : '') +
        '<form class="auth-form" id="fp-otp-form">' +
          '<div class="auth-field"><label class="auth-label" for="fp-otp">6-Digit OTP Code</label>' +
          '<input id="fp-otp" inputmode="numeric" maxlength="6" required class="auth-input auth-otp-input" placeholder="000000" /></div>' +
          '<button type="submit" class="auth-submit-btn"' + (loading ? ' disabled' : '') + '>' + (loading ? 'Verifying...' : 'Verify OTP \u2192') + '</button>' +
        '</form>' +
        '<div class="auth-resend-row">' +
          '<button type="button" class="auth-text-btn" id="fp-resend-btn"' + (cooldown > 0 ? ' disabled' : '') + '>' + (cooldown > 0 ? 'Resend OTP in ' + cooldown + 's' : 'Resend OTP') + '</button>' +
          '<button type="button" class="auth-text-btn" id="fp-change-id">Change Email / ID</button>' +
        '</div>';

      var otpInp = document.getElementById('fp-otp');
      otpInp.oninput = function () { otpInp.value = otpInp.value.replace(/\D/g, '').slice(0, 6); };
      document.getElementById('fp-resend-btn').onclick = function () { if (cooldown <= 0) sendStudentOtp(); };
      document.getElementById('fp-change-id').onclick = function () { step = 'request'; render(); };
      document.getElementById('fp-otp-form').onsubmit = async function (ev) {
        ev.preventDefault();
        var otp = (otpInp.value || '').trim();
        if (!/^\d{6}$/.test(otp)) return global.SKToast.error('Enter the 6-digit numeric OTP.');
        loading = true;
        render();
        try {
          var d = await global.SKApi.apiFetch('/api/auth/verify-otp', {
            method: 'POST',
            body: JSON.stringify({ identifier: identifier, otp: otp }),
          });
          verifiedToken = d.resetToken;
          step = 'password';
          global.SKToast.success('OTP verified! Choose your new password.');
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Invalid or expired OTP.');
        } finally {
          loading = false;
          render();
        }
      };
    } else {
      content.innerHTML = stepper +
        '<h1 class="auth-title">Set New Password</h1>' +
        '<p class="auth-subtitle">OTP verified! Enter your new password to access your SK KeyCode account.</p>' +
        '<form class="auth-form" id="fp-reset-form">' +
          '<div class="auth-field"><label class="auth-label" for="fp-pw">New Password</label>' +
          '<div class="auth-input-wrap"><input id="fp-pw" type="password" required minlength="6" class="auth-input auth-input-pw" placeholder="Minimum 6 characters" /><button type="button" class="auth-eye-btn" id="fp-eye"></button></div></div>' +
          '<div class="auth-field"><label class="auth-label" for="fp-cpw">Confirm New Password</label>' +
          '<input id="fp-cpw" type="password" required minlength="6" class="auth-input" placeholder="Re-enter new password" /></div>' +
          '<button type="submit" class="auth-submit-btn"' + (loading ? ' disabled' : '') + '>' + (loading ? 'Updating & Signing In...' : 'Reset Password & Access Account \u2192') + '</button>' +
        '</form>';

      global.SKAuthUI.bindEyeToggle('fp-eye', ['fp-pw', 'fp-cpw']);
      document.getElementById('fp-reset-form').onsubmit = async function (ev) {
        ev.preventDefault();
        var pw = document.getElementById('fp-pw').value || '';
        var cpw = document.getElementById('fp-cpw').value || '';
        if (pw.length < 6) return global.SKToast.error('Password must be at least 6 characters.');
        if (pw !== cpw) return global.SKToast.error('Passwords do not match.');
        loading = true;
        render();
        try {
          var d = await global.SKApi.apiFetch('/api/auth/reset-password', {
            method: 'POST',
            body: JSON.stringify({ token: verifiedToken, password: pw, signIn: true }),
          });
          if (d && d.signedIn && d.user) {
            global.SKAuth.setAuth(d.user, d.token || '');
            global.SKToast.success('Password reset! Welcome back, ' + d.user.name + '.');
            global.location.assign(d.user.role === 'ADMIN' ? '/admin' : '/portfolio/' + encodeURIComponent(d.user.studentId));
            return;
          }
          global.SKToast.success('Password updated! Please sign in.');
          global.location.assign('/auth/login');
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Password reset failed.');
          loading = false;
          render();
        }
      };
    }
  }

  async function sendStudentOtp() {
    if (!identifier) return global.SKToast.error('Enter your registered email or Student ID.');
    loading = true;
    render();
    try {
      var d = await global.SKApi.apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ identifier: identifier }),
      });
      if (d && d.sent === false) {
        throw new Error(d.error || d.emailNotice || 'Failed to deliver recovery OTP email.');
      }
      maskedEmail = d.maskedEmail || 'your registered email';
      emailNotice = d.emailSent ? '' : (d.message || d.emailNotice || '');
      step = 'otp';
      startCooldown();
      global.SKToast.success(d.emailSent ? '6-digit OTP sent to ' + maskedEmail + '!' : (d.message || 'Verification initiated.'));
    } catch (err) {
      global.SKToast.error(err && err.message ? err.message : 'Failed to send OTP.');
    } finally {
      loading = false;
      render();
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var params = new URLSearchParams(global.location.search);
    if (String(params.get('mode') || '').toLowerCase() === 'admin') recoveryMode = 'ADMIN';
    render();
  });
})(window);
