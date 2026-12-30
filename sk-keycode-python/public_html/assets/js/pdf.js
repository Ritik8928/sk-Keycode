/* SK KeyCode — Admission Receipt PDF & A4 Landscape Gold Certificate Exporter */
(function (global) {
  'use strict';

  var INSTITUTE_REG_NO = 'PAN-SK-2019-IT041';

  async function ensureJsPdf() {
    await global.SKApi.loadExternalScript(
      'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js',
      'jspdf'
    );
    if (!global.jspdf || !global.jspdf.jsPDF) {
      throw new Error('PDF library failed to initialize.');
    }
    return global.jspdf.jsPDF;
  }

  async function ensureHtml2Canvas() {
    await global.SKApi.loadExternalScript(
      'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',
      'html2canvas'
    );
    if (!global.html2canvas) {
      throw new Error('Canvas export library failed to initialize.');
    }
    return global.html2canvas;
  }

  function launchConfetti() {
    global.SKApi.loadExternalScript(
      'https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js',
      'confetti'
    ).then(function (confettiFn) {
      if (typeof confettiFn === 'function') {
        confettiFn({ particleCount: 90, spread: 70, origin: { y: 0.62 } });
      }
    }).catch(function () {});
  }

  function loadGrayscaleStampDataUrl(url) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        try {
          var canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || 300;
          canvas.height = img.naturalHeight || 300;
          var ctx = canvas.getContext('2d');
          if (!ctx) return resolve(null);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
          var imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          var d = imgData.data;
          for (var i = 0; i < d.length; i += 4) {
            var g = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
            d[i] = g;
            d[i + 1] = g;
            d[i + 2] = g;
          }
          ctx.putImageData(imgData, 0, 0);
          resolve(canvas.toDataURL('image/jpeg', 0.92));
        } catch (_) {
          resolve(null);
        }
      };
      img.onerror = function () { resolve(null); };
      img.src = url;
    });
  }

  function displayFullName(data) {
    if (data.fullName && String(data.fullName).trim()) return String(data.fullName).trim();
    var parts = [data.firstName, data.middleName, data.lastName].filter(Boolean);
    if (parts.length) return parts.join(' ');
    return String(data.name || '-');
  }

  async function generateAdmissionPDF(data) {
    var JsPDF = await ensureJsPdf();
    var cfg = global.SKConfig.INSTITUTE_CONFIG;
    var doc = new JsPDF({ unit: 'mm', format: 'a4' });
    var stampData = await loadGrayscaleStampDataUrl('/images/sk-stamp.jpg');

    var black = [17, 17, 17];
    var grayText = [68, 68, 68];
    var mutedText = [102, 102, 102];
    var lightFill = [245, 245, 245];
    var appId = data.applicationId || 'APP-SKC-PENDING';
    var dateText = data.createdAt
      ? new Date(data.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      : new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, 210, 297, 'F');
    doc.setDrawColor.apply(doc, black);
    doc.setLineWidth(0.5);
    doc.rect(8, 8, 194, 281);
    doc.setLineWidth(0.2);
    doc.rect(10, 10, 190, 277);

    // Header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor.apply(doc, black);
    doc.text(cfg.name.toUpperCase(), 15, 22);

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor.apply(doc, grayText);
    doc.text(cfg.tagline + ' • IT & Computer Science Institute', 15, 27);
    doc.text(cfg.address, 15, 31.5);
    doc.text('Phone: ' + cfg.phone + ' | Email: ' + cfg.email, 15, 36);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor.apply(doc, black);
    doc.text('Institute Reg. No:', 195, 20, { align: 'right' });
    doc.setFont('courier', 'bold');
    doc.text(INSTITUTE_REG_NO, 195, 24.5, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor.apply(doc, grayText);
    doc.text('Official Admission Record', 195, 29.5, { align: 'right' });

    doc.setDrawColor.apply(doc, black);
    doc.setLineWidth(0.45);
    doc.line(14, 40, 196, 40);

    doc.setFillColor.apply(doc, lightFill);
    doc.rect(14, 43, 182, 9, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor.apply(doc, black);
    doc.text('ADMISSION APPLICATION FORM / OFFICIAL RECEIPT', 105, 49, { align: 'center' });

    doc.setFillColor(255, 255, 255);
    doc.rect(14, 54, 182, 11, 'S');
    doc.setFontSize(8.5);
    doc.setTextColor.apply(doc, grayText);
    doc.text('APPLICATION ID:', 18, 60.8);
    doc.setFont('courier', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor.apply(doc, black);
    doc.text(appId, 47, 60.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor.apply(doc, grayText);
    doc.text('DATE:', 142, 60.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor.apply(doc, black);
    doc.text(dateText, 192, 60.8, { align: 'right' });

    // Table 1: Applicant Info
    var y = 70;
    doc.setFillColor.apply(doc, lightFill);
    doc.rect(14, y, 182, 7.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('1. APPLICANT INFORMATION', 18, y + 5.2);
    y += 7.5;

    var applicantRows = [
      ['Full Name', displayFullName(data), 'Gender', data.gender || 'N/A'],
      ['Email Address', data.email || '-', 'Mobile Number', data.mobile || '-'],
      ['WhatsApp No.', data.whatsapp || data.mobile || '-', 'City / Town', data.city || '-'],
      ['Date of Birth', data.dob ? new Date(data.dob).toLocaleDateString('en-IN') : 'N/A', 'Guardian Phone', data.guardianPhone || 'N/A'],
      ['Education Level', data.education || '-', 'Academic Track', data.course || '-'],
    ];

    applicantRows.forEach(function (row) {
      doc.setDrawColor.apply(doc, black);
      doc.rect(14, y, 91, 9);
      doc.rect(105, y, 91, 9);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor.apply(doc, mutedText);
      doc.text(String(row[0]).toUpperCase(), 17, y + 3.4);
      doc.text(String(row[2]).toUpperCase(), 108, y + 3.4);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor.apply(doc, black);
      doc.text(String(row[1]).slice(0, 38), 17, y + 7.4);
      doc.text(String(row[3]).slice(0, 34), 108, y + 7.4);
      y += 9;
    });

    y += 5;
    doc.setFillColor.apply(doc, lightFill);
    doc.rect(14, y, 182, 7.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('2. COURSE & ENROLMENT DETAILS', 18, y + 5.2);
    y += 7.5;

    var statusText = data.status ? String(data.status).replace(/_/g, ' ') : 'IN PROCESS';
    var courseRows = [
      ['Selected Course', data.course || '-', 'Preferred Batch', (data.batchTiming || '-') + ' Batch'],
      ['Enquiry Source', data.source || 'Website', 'Application Status', statusText],
    ];
    courseRows.forEach(function (row) {
      doc.rect(14, y, 91, 9);
      doc.rect(105, y, 91, 9);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor.apply(doc, mutedText);
      doc.text(String(row[0]).toUpperCase(), 17, y + 3.4);
      doc.text(String(row[2]).toUpperCase(), 108, y + 3.4);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor.apply(doc, black);
      doc.text(String(row[1]).slice(0, 38), 17, y + 7.4);
      doc.text(String(row[3]).slice(0, 34), 108, y + 7.4);
      y += 9;
    });

    if (data.message) {
      doc.rect(14, y, 182, 13);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor.apply(doc, mutedText);
      doc.text('APPLICANT STATEMENT / GOAL', 17, y + 3.6);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.3);
      doc.setTextColor.apply(doc, black);
      doc.text(String(data.message).slice(0, 145), 17, y + 8.5, { maxWidth: 175 });
      y += 13;
    }

    y += 5;
    doc.rect(14, y, 182, 34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor.apply(doc, black);
    doc.text('3. STUDENT & GUARDIAN DECLARATION', 18, y + 5.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor.apply(doc, grayText);
    doc.text(
      'I confirm that all information provided in this admission application is accurate to the best of my knowledge. I agree to abide by the academic discipline, attendance guidelines, and classroom code of conduct of ' +
        cfg.name + ', Panvel, Navi Mumbai.',
      18,
      y + 11,
      { maxWidth: 174, lineHeightFactor: 1.45 }
    );
    doc.setFont('helvetica', 'bold');
    doc.setTextColor.apply(doc, black);
    doc.line(22, y + 29, 78, y + 29);
    doc.setFontSize(7.5);
    doc.text('Signature of Applicant', 50, y + 32.5, { align: 'center' });
    doc.line(132, y + 29, 188, y + 29);
    doc.text('Parent / Guardian Signature', 160, y + 32.5, { align: 'center' });

    var authY = Math.max(y + 40, 224);
    doc.rect(14, authY, 182, 44);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor.apply(doc, mutedText);
    doc.text('OFFICE VERIFICATION & AUTHORIZED SEAL', 18, authY + 5.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor.apply(doc, grayText);
    doc.text('Submission Recorded By: SK KeyCode Admission Portal', 18, authY + 13);
    doc.text('Verification Center: ' + cfg.address, 18, authY + 18, { maxWidth: 100 });
    doc.text('Contact Desk: ' + cfg.phone + ' | ' + cfg.email, 18, authY + 26);

    if (stampData) {
      doc.addImage(stampData, 'JPEG', 120, authY + 7, 29, 29);
    } else {
      doc.circle(134.5, authY + 21.5, 13.5, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.text('SK CLASSES', 134.5, authY + 20.5, { align: 'center' });
      doc.text('PANVEL', 134.5, authY + 24, { align: 'center' });
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor.apply(doc, black);
    doc.line(153, authY + 29, 192, authY + 29);
    doc.text(cfg.ceoName, 172.5, authY + 34, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor.apply(doc, grayText);
    doc.text('Director & CEO, ' + cfg.name, 172.5, authY + 38.5, { align: 'center' });

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.2);
    doc.setTextColor.apply(doc, mutedText);
    doc.text(
      'Computer-generated official admission form copy • SK KeyCode Platform (' + cfg.name + ', Panvel)',
      105,
      283.5,
      { align: 'center' }
    );

    doc.save('SK-Classes-Admission-' + appId.replace(/[^a-zA-Z0-9_-]/g, '') + '.pdf');
  }

  function renderAdmissionPreviewHtml(data) {
    var e = global.SKApi.escapeHtml;
    var cfg = global.SKConfig.INSTITUTE_CONFIG;
    var appId = data.applicationId || 'APP-SKC-PENDING';
    var dateText = data.createdAt
      ? new Date(data.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      : new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    var statusLabel = data.status ? String(data.status).replace(/_/g, ' ') : 'IN PROCESS';
    var dobText = data.dob ? new Date(data.dob).toLocaleDateString('en-IN') : 'N/A';

    return (
      '<div style="background:#ffffff;color:#111111;border:2px solid #111111;padding:24px;border-radius:4px;max-width:794px;margin:20px auto 0;font-family:\'Helvetica Neue\',Arial,sans-serif;box-shadow:0 4px 16px rgba(15,23,42,0.08);text-align:left">' +
        '<div style="border-bottom:2px solid #111111;padding-bottom:14px;display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px">' +
          '<div>' +
            '<div style="font-size:1.25rem;font-weight:900;letter-spacing:0.04em">' + e(cfg.name.toUpperCase()) + '</div>' +
            '<div style="font-size:0.78rem;color:#444444;margin-top:2px">' + e(cfg.tagline) + ' &bull; ' + e(cfg.address) + '</div>' +
            '<div style="font-size:0.76rem;color:#444444;margin-top:2px">Phone: ' + e(cfg.phone) + ' | Email: ' + e(cfg.email) + '</div>' +
          '</div>' +
          '<div style="text-align:right">' +
            '<div style="font-size:0.76rem;font-weight:700">Institute Reg. No: <span style="font-family:monospace">' + INSTITUTE_REG_NO + '</span></div>' +
            '<div style="font-size:0.76rem;color:#444444;margin-top:2px">Application ID: <strong>' + e(appId) + '</strong></div>' +
            '<div style="font-size:0.74rem;color:#444444">Date: ' + e(dateText) + '</div>' +
          '</div>' +
        '</div>' +
        '<div style="text-align:center;font-weight:800;font-size:0.9rem;letter-spacing:0.06em;padding:8px 0;background:#f4f4f4;border:1px solid #111111;margin-top:14px">' +
          'OFFICIAL ADMISSION APPLICATION SUMMARY' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));border:1px solid #111111;border-top:none">' +
          [
            ['Applicant Name', displayFullName(data)],
            ['Mobile Number', data.mobile || '-'],
            ['Email Address', data.email || '-'],
            ['City / Location', data.city || '-'],
            ['Selected Course', data.course || '-'],
            ['Preferred Batch', (data.batchTiming || '-') + ' Batch'],
            ['Education / Gender', (data.education || '-') + ' • ' + (data.gender || 'N/A')],
            ['Date of Birth / Status', dobText + ' • ' + statusLabel],
          ].map(function (item) {
            return '<div style="padding:10px 12px;border:1px solid #d4d4d4">' +
              '<div style="font-size:0.68rem;font-weight:700;color:#666666;text-transform:uppercase">' + e(item[0]) + '</div>' +
              '<div style="font-size:0.88rem;font-weight:600;margin-top:2px">' + e(item[1]) + '</div>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<div style="margin-top:16px;padding-top:14px;border-top:1px solid #111111;display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap">' +
          '<div style="font-size:0.78rem;color:#444444;max-width:440px;line-height:1.5">' +
            '<strong>Declaration:</strong> I agree to abide by the academic rules and classroom code of conduct of ' + e(cfg.name) + '.' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:16px">' +
            '<img src="/images/sk-stamp.jpg" alt="SK Classes Seal" style="width:68px;height:68px;border-radius:50%;filter:grayscale(100%);object-fit:contain;border:1px solid #d4d4d4" />' +
            '<div style="text-align:center">' +
              '<div style="border-top:1px solid #111111;padding-top:4px;font-size:0.78rem;font-weight:700">' + e(cfg.ceoName) + '</div>' +
              '<div style="font-size:0.72rem;color:#555555">Director & CEO, ' + e(cfg.name) + '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderCertificateCardHtml(opts) {
    var e = global.SKApi.escapeHtml;
    var issuedStr = opts.issuedAt
      ? new Date(opts.issuedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })
      : new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
    var courseLabel = opts.courseTitle || 'Practical Software Engineering';
    return (
      '<div class="sk-cert-stage" style="overflow-x:auto;padding-bottom:6px">' +
        '<div data-sk-cert-root="1" style="position:relative;width:1123px;min-width:1123px;height:794px;background:#faf8f3;color:#0f172a;font-family:var(--font-inter);border:2px solid #b48a3e;padding:24px;box-sizing:border-box;display:flex">' +
          '<div style="flex:1;border:4px double #b48a3e;padding:38px 52px;display:flex;flex-direction:column;justify-content:space-between;background:radial-gradient(circle at top right,rgba(180,138,62,0.08),transparent 42%),radial-gradient(circle at bottom left,rgba(15,41,66,0.06),transparent 42%)">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #d6c39c;padding-bottom:16px">' +
              '<div style="display:flex;align-items:center;gap:14px">' +
                '<img src="/logo.svg" alt="SK Logo" style="width:44px;height:44px;object-fit:contain" />' +
                '<div>' +
                  '<div style="font-family:var(--font-jakarta);font-size:1.3rem;font-weight:800;letter-spacing:0.04em;color:#0f2942">SK CLASSES</div>' +
                  '<div style="font-size:0.78rem;color:#78633b;font-weight:700;letter-spacing:0.12em;text-transform:uppercase">Key of Success &bull; Panvel</div>' +
                '</div>' +
              '</div>' +
              '<div style="text-align:right">' +
                '<div style="font-size:0.74rem;text-transform:uppercase;letter-spacing:0.1em;color:#64748b;font-weight:700">Verified Student Credential</div>' +
                '<div style="font-family:var(--font-mono);font-size:0.86rem;font-weight:700;color:#0f2942">ID: ' + e(opts.studentId || '-') + '</div>' +
              '</div>' +
            '</div>' +
            '<div style="text-align:center;margin:auto 0;padding:12px 0">' +
              '<div style="font-size:0.85rem;font-weight:700;letter-spacing:0.26em;text-transform:uppercase;color:#b48a3e;margin-bottom:12px">Certificate of Completion</div>' +
              '<p style="font-size:1rem;color:#475569;margin-bottom:14px">This proud recognition is awarded to</p>' +
              '<div style="font-family:var(--font-playfair);font-size:3rem;font-weight:700;color:#0f2942;line-height:1.15;margin-bottom:16px">' + e(opts.studentName || 'Student') + '</div>' +
              '<p style="font-size:1.05rem;line-height:1.7;color:#334155;max-width:760px;margin:0 auto">' +
                'for demonstrating dedication, hands-on engineering discipline, and solving <strong>' + Number(opts.solvedCount || 0) + '</strong> verified coding challenges in ' +
                '<strong>' + e(courseLabel) + '</strong> on SK KeyCode.' +
              '</p>' +
            '</div>' +
            '<div style="display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:28px;border-top:1px solid #d6c39c;padding-top:18px">' +
              '<div>' +
                '<div style="font-size:0.75rem;text-transform:uppercase;color:#64748b;font-weight:700">Date of Issue</div>' +
                '<div style="font-size:0.95rem;font-weight:700;color:#0f172a;margin-top:2px">' + e(issuedStr) + '</div>' +
                '<div style="font-family:var(--font-mono);font-size:0.74rem;color:#64748b;margin-top:6px">Cert No: ' + e(opts.certificateId || '-') + '</div>' +
              '</div>' +
              '<div style="text-align:center">' +
                '<img src="/images/sk-stamp.jpg" alt="SK Official Stamp" style="width:94px;height:94px;border-radius:50%;filter:grayscale(100%);object-fit:contain;border:1px solid #d6c39c;background:#fff;padding:4px" />' +
              '</div>' +
              '<div style="text-align:right">' +
                '<div style="font-family:var(--font-playfair);font-size:1.35rem;font-weight:700;color:#0f2942">Prof. Sahil Khan</div>' +
                '<div style="border-top:1px solid #0f2942;display:inline-block;padding-top:4px;margin-top:4px;font-size:0.8rem;font-weight:700;color:#475569">Founder &amp; CEO, SK Classes</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  async function downloadCertificatePdf(rootElement, certificateId) {
    var html2canvas = await ensureHtml2Canvas();
    var JsPDF = await ensureJsPdf();
    var target = (rootElement && rootElement.querySelector('[data-sk-cert-root]')) || rootElement;
    if (!target) throw new Error('Certificate element not mounted.');

    var canvas = await html2canvas(target, {
      scale: 2.5,
      useCORS: true,
      backgroundColor: '#faf8f3',
    });
    var imgData = canvas.toDataURL('image/jpeg', 0.96);
    var pdf = new JsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
    pdf.addImage(imgData, 'JPEG', 0, 0, 297, 210);
    pdf.save('SK-Classes-Certificate-' + String(certificateId || 'verified').replace(/[^a-zA-Z0-9_-]/g, '') + '.pdf');
  }

  global.SKPdf = {
    generateAdmissionPDF: generateAdmissionPDF,
    renderAdmissionPreviewHtml: renderAdmissionPreviewHtml,
    renderCertificateCardHtml: renderCertificateCardHtml,
    downloadCertificatePdf: downloadCertificatePdf,
    launchConfetti: launchConfetti,
  };
})(window);
