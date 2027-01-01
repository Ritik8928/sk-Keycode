/* SK KeyCode — Post-OAuth Set Password Page Controller */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;

  document.addEventListener('DOMContentLoaded', async function () {
    global.SKAuthUI.renderWavePanel(
      'sp-wave-mount',
      'ACCOUNT SECURITY',
      ['Secure Your', 'Student Portal', 'With A Password'],
      'Your Google account is connected. Set a personal password so you can also sign in anytime with your Student ID or email.'
    );

    var params = new URLSearchParams(global.location.search);
    var nextPath = params.get('next') || '';
    if (nextPath && (nextPath.charAt(0) !== '/' || nextPath.indexOf('//') === 0)) {
      nextPath = '';
    }

    var content = document.getElementById('sp-content');
    var user = await global.SKAuth.refreshSession(true);

    if (!user) {
      content.innerHTML =
        '<h1 class="auth-title">Set New Password</h1>' +
        '<div class="auth-warn-card">Please sign in with Google first to set your account password.</div>' +
        '<a href="/auth/login" class="auth-submit-btn">Go to Sign In</a>';
      return;
    }

    var skipDest = nextPath || (
      user.role === 'ADMIN'
        ? '/admin'
        : (user.studentId ? '/portfolio/' + encodeURIComponent(user.studentId) : '/notes')
    );

    content.innerHTML =
      '<h1 class="auth-title">Set New Password</h1>' +
      '<p class="auth-subtitle">Create a password for your SK KeyCode account so you can log in with email, Student ID, or Google.</p>' +
      '<div class="auth-verified-pill">' +
        '<span style="color:#16a34a;font-weight:800">&#10003;</span>' +
        '<div><div style="font-size:0.86rem;font-weight:700;color:#0f172a">' + e(user.name) + '</div>' +
        '<div style="font-size:0.76rem;color:#475569">' + e(user.email) + ' &bull; ' + e(user.studentId) + '</div></div>' +
      '</div>' +
      '<form class="auth-form" id="sp-form">' +
        '<div class="auth-field"><label class="auth-label" for="sp-pw">New Password</label>' +
        '<div class="auth-input-wrap"><input id="sp-pw" type="password" required minlength="6" class="auth-input auth-input-pw" placeholder="Create a password (min 6 chars)" />' +
        '<button type="button" class="auth-eye-btn" id="sp-eye"></button></div></div>' +
        '<div class="auth-strength-row sk-hidden" id="sp-srow"><div class="auth-strength-track"><div class="auth-strength-fill" id="sp-sfill"></div></div><span class="auth-strength-label" id="sp-slbl"></span></div>' +
        '<div class="auth-field"><label class="auth-label" for="sp-cpw">Confirm New Password</label>' +
        '<input id="sp-cpw" type="password" required minlength="6" class="auth-input" placeholder="Re-enter your new password" /></div>' +
        '<button type="submit" class="auth-submit-btn" id="sp-submit">Save Password &amp; Continue</button>' +
        '<a href="' + e(skipDest) + '" style="text-align:center;font-size:0.82rem;color:#475569;padding-top:4px">' + (nextPath ? 'Skip for now &amp; continue' : 'Skip for now &amp; open Profile') + '</a>' +
      '</form>';

    global.SKAuthUI.bindEyeToggle('sp-eye', ['sp-pw', 'sp-cpw']);

    var pwInp = document.getElementById('sp-pw');
    pwInp.addEventListener('input', function () {
      var info = global.SKAuthUI.evaluateStrength(pwInp.value);
      var row = document.getElementById('sp-srow');
      if (!pwInp.value) return row.classList.add('sk-hidden');
      row.classList.remove('sk-hidden');
      document.getElementById('sp-sfill').style.width = info.pct + '%';
      document.getElementById('sp-sfill').style.background = info.color;
      document.getElementById('sp-slbl').textContent = info.label;
      document.getElementById('sp-slbl').style.color = info.color;
    });

    document.getElementById('sp-form').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var pw = pwInp.value || '';
      var cpw = document.getElementById('sp-cpw').value || '';
      if (pw.length < 6) return global.SKToast.error('Password must be at least 6 characters.');
      if (pw !== cpw) return global.SKToast.error('Passwords do not match.');
      var btn = document.getElementById('sp-submit');
      btn.disabled = true;
      btn.textContent = 'Saving Password...';
      try {
        await global.SKApi.apiFetch('/api/auth/set-password', {
          method: 'POST',
          body: JSON.stringify({ password: pw }),
        });
        global.SKToast.success('Account password saved!');
        global.location.assign(nextPath || skipDest);
      } catch (err) {
        global.SKToast.error(err && err.message ? err.message : 'Failed to save password.');
        btn.disabled = false;
        btn.textContent = 'Save Password & Continue';
      }
    });
  });
})(window);
