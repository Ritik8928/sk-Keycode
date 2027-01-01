/* SK KeyCode — Guided 3-Step Admission Form with LocalStorage Draft Persistence */
(function (global) {
  'use strict';

  var DRAFT_KEY = 'sk-keycode-admission-draft';
  var LOGIN_REDIRECT_URL = '/auth/login?redirect=' + encodeURIComponent('/admission') + '&reason=enquiry_login_required';
  var LOGIN_REQUIRED_MSG = 'Please log in to submit your enquiry.';
  var e = global.SKApi.escapeHtml;

  var DEFAULT_DRAFT = {
    firstName: '',
    middleName: '',
    lastName: '',
    fatherName: '',
    motherName: '',
    dob: '',
    gender: 'Male',
    guardianPhone: '',
    email: '',
    mobile: '',
    whatsapp: '',
    sameAsMobile: true,
    address: '',
    city: 'Panvel',
    state: 'Maharashtra',
    pincode: '410206',
    course: 'Full Stack',
    batchTiming: 'Evening',
    education: 'Graduate',
    source: 'Google',
    message: '',
    agreed: false,
  };

  var step = 1;
  var draft = loadDraft();
  var submitting = false;
  var formMounted = false;
  var redirectingToLogin = false;

  function setFormVisibility(visible) {
    var gate = document.getElementById('adm-auth-gate');
    var stepper = document.getElementById('adm-stepper');
    var track = document.getElementById('adm-progress-track');
    var form = document.getElementById('adm-form');
    if (gate) gate.classList.toggle('sk-hidden', visible);
    if (stepper) stepper.classList.toggle('sk-hidden', !visible);
    if (track) track.classList.toggle('sk-hidden', !visible);
    if (form) form.classList.toggle('sk-hidden', !visible);
  }

  function lockAndRedirectToLogin() {
    formMounted = false;
    setFormVisibility(false);
    var gate = document.getElementById('adm-auth-gate');
    if (gate) {
      gate.innerHTML =
        '<h2 style="font-family:var(--font-jakarta);font-size:1.15rem;margin-bottom:8px;color:var(--text-primary)">' + e(LOGIN_REQUIRED_MSG) + '</h2>' +
        '<p style="color:var(--text-secondary);font-size:0.9rem;margin-bottom:18px">Redirecting you to the SK KeyCode Sign In page...</p>' +
        '<a href="' + e(LOGIN_REDIRECT_URL) + '" class="sk-submit-btn" style="display:inline-flex;max-width:240px;margin:0 auto">Sign In to Continue</a>';
    }
    if (!redirectingToLogin) {
      redirectingToLogin = true;
      global.SKToast.info(LOGIN_REQUIRED_MSG);
      global.location.replace(LOGIN_REDIRECT_URL);
    }
  }

  function loadDraft() {
    try {
      var raw = global.localStorage.getItem(DRAFT_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.draft) {
          return Object.assign({}, DEFAULT_DRAFT, parsed.draft);
        }
      }
    } catch (_) {}
    return Object.assign({}, DEFAULT_DRAFT);
  }

  function saveDraft(extraLastSubmitted) {
    try {
      var existingRaw = global.localStorage.getItem(DRAFT_KEY);
      var existing = existingRaw ? JSON.parse(existingRaw) : {};
      global.localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          draft: draft,
          step: step,
          lastSubmitted: extraLastSubmitted !== undefined ? extraLastSubmitted : existing.lastSubmitted || null,
        })
      );
    } catch (_) {}
  }

  function readFieldsIntoDraft() {
    document.querySelectorAll('[data-adm-field]').forEach(function (el) {
      var k = el.getAttribute('data-adm-field');
      if (el.type === 'checkbox') {
        draft[k] = el.checked;
      } else if (el.type === 'radio') {
        if (el.checked) draft[k] = el.value;
      } else {
        draft[k] = el.value;
      }
    });
    if (draft.sameAsMobile) {
      draft.whatsapp = draft.mobile;
    }
    saveDraft();
  }

  function renderStepper() {
    var box = document.getElementById('adm-stepper');
    var bar = document.getElementById('adm-progress-fill');
    var steps = ['Personal Details', 'Contact & Address', 'Course & Declaration'];
    if (box) {
      box.innerHTML = steps.map(function (label, idx) {
        var num = idx + 1;
        var cls = num === step ? 'active' : num < step ? 'done' : '';
        return '<div class="adm-step ' + cls + '"><span class="adm-step-num">' + num + '</span><span>' + e(label) + '</span></div>';
      }).join('');
    }
    if (bar) {
      bar.style.width = ((step / 3) * 100).toFixed(2) + '%';
    }
    var prevBtn = document.getElementById('adm-prev-btn');
    var nextBtn = document.getElementById('adm-next-btn');
    if (prevBtn) prevBtn.style.visibility = step === 1 ? 'hidden' : 'visible';
    if (nextBtn) {
      nextBtn.disabled = submitting;
      nextBtn.textContent = step < 3 ? 'Next Step \u2192' : (submitting ? 'Submitting Application...' : 'Submit Admission Form');
    }
  }

  function renderStepBody() {
    var body = document.getElementById('adm-step-body');
    if (!body) return;
    var todayIso = new Date().toISOString().slice(0, 10);

    if (step === 1) {
      body.innerHTML =
        '<div class="adm-grid">' +
          '<div class="sk-field"><label class="sk-label">First Name *</label><input class="sk-input" data-adm-field="firstName" required placeholder="First name" value="' + e(draft.firstName) + '" /></div>' +
          '<div class="sk-field"><label class="sk-label">Middle Name</label><input class="sk-input" data-adm-field="middleName" placeholder="Optional" value="' + e(draft.middleName) + '" /></div>' +
          '<div class="sk-field"><label class="sk-label">Last Name *</label><input class="sk-input" data-adm-field="lastName" required placeholder="Last name" value="' + e(draft.lastName) + '" /></div>' +
          '<div class="sk-field"><label class="sk-label">Date of Birth *</label><input type="date" class="sk-input" data-adm-field="dob" max="' + todayIso + '" required value="' + e(draft.dob) + '" /></div>' +
          '<div class="sk-field"><label class="sk-label">Father / Guardian Name *</label><input class="sk-input" data-adm-field="fatherName" required placeholder="Father name" value="' + e(draft.fatherName) + '" /></div>' +
          '<div class="sk-field"><label class="sk-label">Mother Name</label><input class="sk-input" data-adm-field="motherName" placeholder="Optional" value="' + e(draft.motherName) + '" /></div>' +
          '<div class="sk-field"><label class="sk-label">Gender *</label>' +
            '<div class="adm-radio-group">' +
              ['Male', 'Female', 'Other'].map(function (g) {
                return '<label class="adm-radio-opt"><input type="radio" name="adm-gender" data-adm-field="gender" value="' + g + '"' + (draft.gender === g ? ' checked' : '') + ' /> ' + g + '</label>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div class="sk-field"><label class="sk-label">Guardian Contact</label><input type="tel" inputmode="numeric" maxlength="10" class="sk-input" data-adm-field="guardianPhone" placeholder="10-digit parent number" value="' + e(draft.guardianPhone) + '" /></div>' +
        '</div>';
    } else if (step === 2) {
      body.innerHTML =
        '<div class="adm-grid">' +
          '<div class="sk-field adm-full"><label class="sk-label">Email Address *</label><input type="email" class="sk-input" data-adm-field="email" required placeholder="student@example.com" value="' + e(draft.email) + '" /></div>' +
          '<div class="sk-field"><label class="sk-label">Mobile Number *</label><div class="adm-prefix-wrap"><span class="adm-prefix">+91</span><input type="tel" inputmode="numeric" maxlength="10" class="adm-prefix-input" data-adm-field="mobile" required placeholder="10-digit mobile" value="' + e(draft.mobile) + '" /></div></div>' +
          '<div class="sk-field"><label class="sk-label">WhatsApp Number *</label><div class="adm-prefix-wrap"><span class="adm-prefix">+91</span><input type="tel" inputmode="numeric" maxlength="10" class="adm-prefix-input" id="adm-wa-input" data-adm-field="whatsapp" required placeholder="10-digit WhatsApp" value="' + e(draft.sameAsMobile ? draft.mobile : draft.whatsapp) + '"' + (draft.sameAsMobile ? ' readonly' : '') + ' /></div><label style="display:flex;align-items:center;gap:6px;font-size:0.8rem;color:var(--text-secondary);margin-top:4px;cursor:pointer"><input type="checkbox" id="adm-same-wa" data-adm-field="sameAsMobile"' + (draft.sameAsMobile ? ' checked' : '') + ' /> Same as mobile number</label></div>' +
          '<div class="sk-field adm-full"><label class="sk-label">Residential Address *</label><input class="sk-input" data-adm-field="address" required placeholder="House/Flat, Street, Landmark" value="' + e(draft.address) + '" /></div>' +
          '<div class="sk-field"><label class="sk-label">City *</label><input class="sk-input" data-adm-field="city" required value="' + e(draft.city) + '" /></div>' +
          '<div class="sk-field"><label class="sk-label">State *</label><input class="sk-input" data-adm-field="state" required value="' + e(draft.state) + '" /></div>' +
          '<div class="sk-field"><label class="sk-label">PIN Code *</label><input inputmode="numeric" maxlength="6" class="sk-input" data-adm-field="pincode" required placeholder="6-digit PIN" value="' + e(draft.pincode) + '" /></div>' +
        '</div>';

      var sameChk = document.getElementById('adm-same-wa');
      var waInp = document.getElementById('adm-wa-input');
      var mobInp = body.querySelector('[data-adm-field="mobile"]');
      if (sameChk && waInp && mobInp) {
        sameChk.addEventListener('change', function () {
          draft.sameAsMobile = sameChk.checked;
          waInp.readOnly = sameChk.checked;
          if (sameChk.checked) waInp.value = mobInp.value;
          saveDraft();
        });
        mobInp.addEventListener('input', function () {
          mobInp.value = mobInp.value.replace(/\D/g, '').slice(0, 10);
          if (sameChk.checked) waInp.value = mobInp.value;
        });
      }
    } else {
      body.innerHTML =
        '<div class="adm-grid">' +
          '<div class="sk-field"><label class="sk-label">Course Selection *</label><select class="sk-select" data-adm-field="course">' +
            ['Full Stack', 'Web Dev', 'Python & DSA', 'C & C++', 'Java', 'Data Science', 'SQL & DBMS'].map(function (c) {
              return '<option value="' + e(c) + '"' + (draft.course === c ? ' selected' : '') + '>' + e(c) + '</option>';
            }).join('') +
          '</select></div>' +
          '<div class="sk-field"><label class="sk-label">Preferred Batch Timing *</label><select class="sk-select" data-adm-field="batchTiming">' +
            ['Morning', 'Afternoon', 'Evening', 'Weekend'].map(function (b) {
              return '<option value="' + e(b) + '"' + (draft.batchTiming === b ? ' selected' : '') + '>' + e(b) + '</option>';
            }).join('') +
          '</select></div>' +
          '<div class="sk-field"><label class="sk-label">Current Education *</label><select class="sk-select" data-adm-field="education">' +
            ['School (8th-10th)', 'Junior College (11th-12th)', 'Undergraduate (BSc/BTech/BCA)', 'Graduate', 'Working Professional'].map(function (ed) {
              return '<option value="' + e(ed) + '"' + (draft.education === ed ? ' selected' : '') + '>' + e(ed) + '</option>';
            }).join('') +
          '</select></div>' +
          '<div class="sk-field"><label class="sk-label">How did you hear about SK Classes?</label><select class="sk-select" data-adm-field="source">' +
            ['Google', 'Instagram / YouTube', 'Friend / Classmate', 'Panvel Campus', 'Other'].map(function (s) {
              return '<option value="' + e(s) + '"' + (draft.source === s ? ' selected' : '') + '>' + e(s) + '</option>';
            }).join('') +
          '</select></div>' +
          '<div class="sk-field adm-full"><label class="sk-label">Learning Goal / Notes (Optional)</label><textarea rows="3" class="sk-textarea" data-adm-field="message" placeholder="Mention specific subjects, college exams, or target career goals...">' + e(draft.message) + '</textarea></div>' +
          '<div class="adm-full"><label style="display:flex;align-items:flex-start;gap:10px;padding:12px 14px;border-radius:10px;background:var(--bg-card);border:1px solid var(--border);cursor:pointer;font-size:0.86rem">' +
            '<input type="checkbox" data-adm-field="agreed"' + (draft.agreed ? ' checked' : '') + ' style="margin-top:3px" />' +
            '<span>I confirm that all details provided above are accurate and agree to follow the classroom &amp; lab guidelines of SK Classes Panvel.</span>' +
          '</label></div>' +
        '</div>';
    }

    body.querySelectorAll('[data-adm-field]').forEach(function (el) {
      el.addEventListener('input', readFieldsIntoDraft);
      el.addEventListener('change', readFieldsIntoDraft);
    });
    renderStepper();
  }

  function validateStep(num) {
    readFieldsIntoDraft();
    if (num === 1) {
      if (!draft.firstName.trim() || !draft.lastName.trim() || !draft.fatherName.trim() || !draft.dob) {
        global.SKToast.error('Please fill First Name, Last Name, Father Name, and Date of Birth.');
        return false;
      }
    } else if (num === 2) {
      var mob = String(draft.mobile || '').replace(/\D/g, '');
      var wa = String(draft.sameAsMobile ? mob : draft.whatsapp || '').replace(/\D/g, '');
      var pin = String(draft.pincode || '').replace(/\D/g, '');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
        global.SKToast.error('Please enter a valid email address.');
        return false;
      }
      if (mob.length !== 10 || wa.length !== 10) {
        global.SKToast.error('Please enter valid 10-digit Mobile and WhatsApp numbers.');
        return false;
      }
      if (draft.address.trim().length < 5 || !draft.city.trim() || !draft.state.trim() || pin.length !== 6) {
        global.SKToast.error('Please enter complete address, city, state, and a 6-digit PIN code.');
        return false;
      }
    } else if (num === 3) {
      if (!draft.agreed) {
        global.SKToast.error('Please accept the student declaration checkbox before submitting.');
        return false;
      }
    }
    return true;
  }

  global.addEventListener('pageshow', function (event) {
    if (event.persisted) {
      global.location.reload();
    }
  });

  document.addEventListener('DOMContentLoaded', async function () {
    setFormVisibility(false);
    var user = await global.SKAuth.refreshSession(true);
    if (!user) {
      lockAndRedirectToLogin();
      return;
    }

    formMounted = true;
    setFormVisibility(true);
    renderStepBody();

    global.SKAuth.subscribe(function (snap) {
      if (snap.isLoggingOut) {
        formMounted = false;
        setFormVisibility(false);
        return;
      }
      if (snap.hydrated && !snap.user && formMounted) {
        lockAndRedirectToLogin();
      }
    });

    document.getElementById('adm-prev-btn').onclick = function () {
      readFieldsIntoDraft();
      if (step > 1) {
        step -= 1;
        renderStepBody();
      }
    };

    document.getElementById('adm-reset-btn').onclick = function () {
      draft = Object.assign({}, DEFAULT_DRAFT);
      step = 1;
      saveDraft(null);
      renderStepBody();
      global.SKToast.info('Admission form draft cleared.');
    };

    document.getElementById('adm-form').onsubmit = async function (ev) {
      ev.preventDefault();
      if (submitting) return;
      if (!validateStep(step)) return;

      if (step < 3) {
        step += 1;
        saveDraft();
        renderStepBody();
        return;
      }

      submitting = true;
      renderStepper();

      var fullName = [draft.firstName.trim(), draft.middleName.trim(), draft.lastName.trim()]
        .filter(Boolean)
        .join(' ');
      var cleanMobile = String(draft.mobile).replace(/\D/g, '').slice(0, 10);
      var cleanWa = String(draft.sameAsMobile ? cleanMobile : draft.whatsapp).replace(/\D/g, '').slice(0, 10);

      try {
        var res = await global.SKApi.apiFetch('/api/admission/apply', {
          method: 'POST',
          body: JSON.stringify({
            firstName: draft.firstName.trim(),
            middleName: draft.middleName.trim() || null,
            lastName: draft.lastName.trim(),
            fullName: fullName,
            fatherName: draft.fatherName.trim(),
            motherName: draft.motherName.trim() || null,
            dob: draft.dob,
            gender: draft.gender,
            guardianPhone: String(draft.guardianPhone || '').replace(/\D/g, '').slice(0, 10) || null,
            email: draft.email.trim().toLowerCase(),
            mobile: cleanMobile,
            whatsapp: cleanWa,
            address: draft.address.trim(),
            city: draft.city.trim(),
            state: draft.state.trim(),
            pincode: String(draft.pincode).replace(/\D/g, '').slice(0, 6),
            course: draft.course,
            batchTiming: draft.batchTiming,
            education: draft.education,
            source: draft.source,
            message: draft.message.trim() || null,
          }),
        });

        var record = res.admission || res.application || res;
        var appId = (record && record.applicationId) || res.applicationId;
        var receiptToken = res.receiptToken || '';
        saveDraft(Object.assign({}, record, { applicationId: appId }));
        global.SKToast.success('Application submitted! ID: ' + appId);
        var url = '/admission/success?id=' + encodeURIComponent(appId) + (receiptToken ? '&token=' + encodeURIComponent(receiptToken) : '');
        global.location.assign(url);
      } catch (err) {
        if (err && err.status === 401) {
          global.SKAuth.clearAuth();
          lockAndRedirectToLogin();
          return;
        }
        global.SKToast.error(err && err.message ? err.message : 'Failed to submit admission application.');
      } finally {
        submitting = false;
        renderStepper();
      }
    };
  });
})(window);
