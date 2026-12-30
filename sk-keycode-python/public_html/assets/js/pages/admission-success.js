/* SK KeyCode — Admission Receipt Page Logic */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', async function () {
    var params = new URLSearchParams(global.location.search);
    var appId = params.get('id') || '';
    var receiptToken = params.get('token') || '';
    var idEl = document.getElementById('adm-success-id');
    var previewMount = document.getElementById('adm-preview-mount');
    var downloadBtn = document.getElementById('adm-download-pdf');

    var record = null;

    if (appId) {
      try {
        var qs = receiptToken ? '?token=' + encodeURIComponent(receiptToken) : '';
        var d = await global.SKApi.apiFetch('/api/admission/' + encodeURIComponent(appId) + qs);
        record = (d && (d.admission || d.application || d)) || null;
      } catch (_) {}
    }

    if (!record) {
      try {
        var raw = global.localStorage.getItem('sk-keycode-admission-draft');
        var parsed = raw ? JSON.parse(raw) : null;
        if (parsed && parsed.lastSubmitted) record = parsed.lastSubmitted;
      } catch (_) {}
    }

    if (!record) {
      idEl.textContent = appId || 'NOT FOUND';
      previewMount.innerHTML =
        '<div style="padding:20px;border-radius:12px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:0.9rem">' +
          'Admission receipt details could not be loaded. Please check your Application ID or submit a new admission form.' +
        '</div>';
      return;
    }

    idEl.textContent = record.applicationId || appId;
    previewMount.innerHTML = global.SKPdf.renderAdmissionPreviewHtml(record);
    downloadBtn.disabled = false;
    global.SKPdf.launchConfetti();

    downloadBtn.onclick = async function () {
      downloadBtn.disabled = true;
      downloadBtn.textContent = 'Generating Official A4 PDF...';
      try {
        await global.SKPdf.generateAdmissionPDF(record);
        global.SKToast.success('Admission Receipt PDF downloaded!');
      } catch (err) {
        global.SKToast.error(err && err.message ? err.message : 'PDF export failed.');
      } finally {
        downloadBtn.disabled = false;
        downloadBtn.textContent = 'Download Official Admission PDF';
      }
    };
  });
})(window);
