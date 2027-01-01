/* SK KeyCode — Registration & 6-Digit Email OTP Controller */
(function (global) {
  'use strict';

  var step = 'details';
  var loading = false;
  var cooldown = 0;
  var cooldownTimer = null;

  function safeInternalRedirect(candidate) {
    var raw = String(candidate || '').trim();
    if (raw.charAt(0) === '/' && raw.indexOf('//') !== 0) return raw;
    return '';
  }

  function renderPanelWave() {
    global.SKAuthUI.renderWavePanel(
      'reg-wave-mount',
      step === 'otp' ? 'EMAIL VERIFICATION' : 'A WISE QUOTE',
      step === 'otp' ? ['Verify Email', 'Activate Your', 'Student ID'] : ['Start Coding', 'Build Your Future', 'With Discipline'],
      'Every skilled developer started with one verified account, consistent daily learning, and real code built by hand.'
    );
  }

  function updateStrength() {
    var pw = document.getElementById('reg-password').value || '';
    var cf = document.getElementById('reg-confirm').value || '';
    var row = document.getElementById('reg-strength-row');
    var fill = document.getElementById('reg-strength-fill');
    var sLbl = document.getElementById('reg-strength-label');
    var mLbl = document.getElementById('reg-match-label');

    if (!pw && !cf) {
      row.classList.add('sk-hidden');
      return;
    }
    row.classList.remove('sk-hidden');
    if (pw) {
      var info = global.SKAuthUI.evaluateStrength(pw);
      fill.style.width = info.pct + '%';
      fill.style.background = info.color;
      sLbl.textContent = info.label;
      sLbl.style.color = info.color;
    } else {
      fill.style.width = '0%';
      sLbl.textContent = '';
    }
    if (cf) {
      var matches = pw === cf;
      mLbl.textContent = matches ? 'Passwords match' : 'Passwords do not match';
      mLbl.style.color = matches ? '#10b981' : '#ef4444';
    } else {
      mLbl.textContent = '';
    }
  }

  function startCooldown() {
    cooldown = 60;
    if (cooldownTimer) global.clearInterval(cooldownTimer);
    var btn = document.getElementById('reg-resend-btn');
    var tick = function () {
      if (!btn) return;
      if (cooldown <= 0) {
        btn.disabled = loading;
        btn.textContent = 'Resend OTP';
        global.clearInterval(cooldownTimer);
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Resend OTP in ' + cooldown + 's';
      cooldown -= 1;
    };
    tick();
    cooldownTimer = global.setInterval(tick, 1000);
  }

  function collectPayload() {
    var firstName = (document.getElementById('reg-first-name').value || '').trim();
    var middleName = (document.getElementById('reg-middle-name').value || '').trim();
    var lastName = (document.getElementById('reg-last-name').value || '').trim();
    var dob = document.getElementById('reg-dob').value || '';
    var email = (document.getElementById('reg-email').value || '').trim().toLowerCase();
    var mobile = (document.getElementById('reg-mobile').value || '').replace(/\D/g, '');
    var password = document.getElementById('reg-password').value || '';
    var confirmPassword = document.getElementById('reg-confirm').value || '';
    var name = [firstName, middleName, lastName].filter(Boolean).join(' ');
    return {
      firstName: firstName,
      middleName: middleName || null,
      lastName: lastName,
      name: name,
      dob: dob,
      email: email,
      phone: mobile,
      whatsapp: mobile,
      city: '',
      password: password,
      confirmPassword: confirmPassword,
    };
  }

  async function sendSignupOtp() {
    if (loading) return;
    var p = collectPayload();
    if (!p.firstName || !p.lastName) return global.SKToast.error('Please enter your first and last name.');
    if (!p.dob) return global.SKToast.error('Please select your date of birth.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) return global.SKToast.error('Please enter a valid email address.');
    if (p.phone.length !== 10) return global.SKToast.error('Please enter a valid 10-digit mobile number.');
    if (p.password.length < 6) return global.SKToast.error('Password must be at least 6 characters.');
    if (p.password !== p.confirmPassword) return global.SKToast.error('Passwords do not match.');

    loading = true;
    var btn = document.getElementById('reg-send-otp-btn');
    if (btn) { btn.disabled = true; btn.textContent = 'Sending Verification OTP...'; }

    try {
      var data = await global.SKApi.apiFetch('/api/auth/register/send-otp', {
        method: 'POST',
        body: JSON.stringify(p),
      });
      if (!data || !data.sent || !data.emailSent) {
        throw new Error((data && (data.error || data.emailNotice)) || 'Verification OTP email could not be delivered via Brevo.');
      }
      document.getElementById('reg-masked-email').textContent = data.maskedEmail || p.email;
      var noteEl = document.getElementById('reg-email-note');
      noteEl.classList.add('sk-hidden');
      global.SKToast.success('Verification OTP sent to ' + (data.maskedEmail || p.email) + '!');

      step = 'otp';
      document.getElementById('reg-step-details').classList.add('sk-hidden');
      document.getElementById('reg-step-otp').classList.remove('sk-hidden');
      renderPanelWave();
      startCooldown();
    } catch (err) {
      global.SKToast.error(err && err.message ? err.message : 'Failed to send verification OTP.');
    } finally {
      loading = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Sign Up & Verify Email'; }
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var params = new URLSearchParams(global.location.search);
    var redirectTo = safeInternalRedirect(params.get('redirect'));
    var reason = params.get('reason') || '';
    var loginLink = document.getElementById('reg-login-link');
    if (loginLink && redirectTo) {
      var lq = new URLSearchParams();
      lq.set('redirect', redirectTo);
      if (reason) lq.set('reason', reason);
      loginLink.href = '/auth/login?' + lq.toString();
    }

    renderPanelWave();
    var dobEl = document.getElementById('reg-dob');
    if (dobEl) dobEl.max = new Date().toISOString().slice(0, 10);

    var mobEl = document.getElementById('reg-mobile');
    if (mobEl) mobEl.addEventListener('input', function () { mobEl.value = mobEl.value.replace(/\D/g, '').slice(0, 10); });

    var otpEl = document.getElementById('reg-otp');
    if (otpEl) otpEl.addEventListener('input', function () { otpEl.value = otpEl.value.replace(/\D/g, '').slice(0, 6); });

    global.SKAuthUI.bindEyeToggle('reg-eye-pw', 'reg-password');
    global.SKAuthUI.bindEyeToggle('reg-eye-confirm', 'reg-confirm');

    document.getElementById('reg-password').addEventListener('input', updateStrength);
    document.getElementById('reg-confirm').addEventListener('input', updateStrength);

    document.getElementById('reg-details-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      sendSignupOtp();
    });

    document.getElementById('reg-resend-btn').addEventListener('click', function () {
      if (cooldown <= 0) sendSignupOtp();
    });

    document.getElementById('reg-edit-btn').addEventListener('click', function () {
      step = 'details';
      document.getElementById('reg-step-otp').classList.add('sk-hidden');
      document.getElementById('reg-step-details').classList.remove('sk-hidden');
      document.getElementById('reg-otp').value = '';
      renderPanelWave();
    });

    document.getElementById('reg-otp-form').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      if (loading) return;
      var otp = (otpEl.value || '').trim();
      if (!/^\d{6}$/.test(otp)) {
        global.SKToast.error('Please enter the 6-digit numeric verification OTP.');
        return;
      }

      loading = true;
      var verifyBtn = document.getElementById('reg-verify-btn');
      verifyBtn.disabled = true;
      verifyBtn.textContent = 'Verifying & Creating ID...';

      try {
        var payload = Object.assign({}, collectPayload(), { otp: otp });
        var data = await global.SKApi.apiFetch('/api/auth/register/verify-otp', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        global.SKAuth.setAuth(data.user, data.token || '');
        global.SKToast.success('Email verified! Your Personal Student ID is ' + data.user.studentId);
        global.location.assign(redirectTo || ('/portfolio/' + encodeURIComponent(data.user.studentId)));
      } catch (err) {
        global.SKToast.error(err && err.message ? err.message : 'Verification failed.');
      } finally {
        loading = false;
        verifyBtn.disabled = false;
        verifyBtn.textContent = 'Verify OTP & Create Account';
      }
    });
  });
})(window);
