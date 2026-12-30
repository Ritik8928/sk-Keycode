/* SK KeyCode — Contact & Enquiry Page Logic */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var waLink = document.getElementById('sk-contact-wa');
    if (waLink) waLink.href = global.SKConfig.getWhatsAppEnquiryUrl();

    var phoneInput = document.getElementById('contact-phone');
    if (phoneInput) {
      phoneInput.addEventListener('input', function () {
        phoneInput.value = phoneInput.value.replace(/[^\d+\s-]/g, '').slice(0, 15);
      });
    }

    var form = document.getElementById('sk-contact-form');
    var submitBtn = document.getElementById('sk-contact-submit');
    if (!form) return;

    form.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var name = (document.getElementById('contact-name').value || '').trim();
      var phone = (document.getElementById('contact-phone').value || '').trim();
      var email = (document.getElementById('contact-email').value || '').trim();
      var course = document.getElementById('contact-course').value || 'Full Stack Web Development';
      var subject = (document.getElementById('contact-subject').value || '').trim();
      var message = (document.getElementById('contact-message').value || '').trim();

      var digits = phone.replace(/\D/g, '');
      if (digits.length < 10) {
        global.SKToast.error('Please enter a valid 10-digit mobile number.');
        return;
      }
      if (message.length < 10) {
        global.SKToast.error('Please enter a message of at least 10 characters.');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting Enquiry...';
      try {
        await global.SKApi.apiFetch('/api/enquiry', {
          method: 'POST',
          body: JSON.stringify({
            name: name,
            phone: phone,
            email: email,
            course: course,
            subject: subject,
            message: message,
          }),
        });
        global.SKToast.success('Enquiry submitted! Prof. Sahil Khan or our team will contact you shortly.');
        form.reset();
      } catch (err) {
        global.SKToast.error(err && err.message ? err.message : 'Failed to submit enquiry.');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Enquiry';
      }
    });
  });
})(window);
