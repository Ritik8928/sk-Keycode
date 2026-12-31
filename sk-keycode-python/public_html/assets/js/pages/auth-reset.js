/* SK KeyCode — Reset Password Page Controller */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var params = new URLSearchParams(global.location.search);
    var isAdminReset = params.get('mode') === 'admin' || params.get('role') === 'admin';
    var token = params.get('token') || '';

    global.SKAuthUI.renderWavePanel(
      'rp-wave-mount',
      isAdminReset ? 'ADMIN SECURITY RESET' : 'ACCOUNT RECOVERY',
      ['Create A Strong', 'New Password', 'Stay Protected'],
      'All SK KeyCode passwords are protected with encrypted account security.'
    );

    var titleEl = document.getElementById('rp-title');
    var subEl = document.getElementById('rp-subtitle');
    var tokField = document.getElementById('rp-token-field');
    var tokInp = document.getElementById('rp-token');
    var pwInp = document.getElementById('rp-pw');
    var cfInp = document.getElementById('rp-confirm');
    var backEl = document.getElementById('rp-back-link');

    if (tokInp && token) tokInp.value = token;
    if (isAdminReset) {
      titleEl.textContent = 'Reset Admin Password';
      subEl.textContent = 'Choose a strong password (8+ chars, upper, lower & number) for your Admin account';
      tokField.classList.add('sk-hidden');
      pwInp.minLength = 8;
      pwInp.placeholder = 'Min 8 chars (A-Z, a-z, 0-9)';
      cfInp.minLength = 8;
      backEl.href = '/auth/login?mode=admin';
      backEl.textContent = '\u2190 Back to Admin Login';
    }

    global.SKAuthUI.bindEyeToggle('rp-eye-btn', ['rp-pw', 'rp-confirm']);

    var btn = document.getElementById('rp-submit-btn');
    document.getElementById('rp-form').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var tokVal = isAdminReset ? token : (tokInp.value || '').trim();
      var pw = pwInp.value || '';
      var cf = cfInp.value || '';

      if (!tokVal) return global.SKToast.error('Reset token is missing.');
      if (isAdminReset) {
        if (pw.length < 8 || !/[A-Z]/.test(pw) || !/[a-z]/.test(pw) || !/\d/.test(pw)) {
          return global.SKToast.error('Admin password must be at least 8 characters with uppercase, lowercase, and a number.');
        }
      } else if (pw.length < 6) {
        return global.SKToast.error('Password must be at least 6 characters.');
      }
      if (pw !== cf) return global.SKToast.error('Passwords do not match.');

      btn.disabled = true;
      btn.textContent = 'Updating Password...';
      try {
        var endpoint = isAdminReset ? '/api/auth/admin/reset-password' : '/api/auth/reset-password';
        await global.SKApi.apiFetch(endpoint, {
          method: 'POST',
          body: JSON.stringify({ token: tokVal, password: pw }),
        });
        global.SKToast.success('Password updated cleanly! You can now sign in.');
        global.location.assign(isAdminReset ? '/auth/login?mode=admin' : '/auth/login');
      } catch (err) {
        global.SKToast.error(err && err.message ? err.message : 'Password update failed.');
        btn.disabled = false;
        btn.textContent = 'Update Password \u2192';
      }
    });
  });
})(window);
