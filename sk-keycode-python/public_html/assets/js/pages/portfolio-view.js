/* SK KeyCode — Personal Student Portfolio & Portal Controller */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;
  var safeHref = global.SKApi.sanitizeHref;
  var safeImg = global.SKApi.sanitizeImageSrc;

  var targetStudentKey = '';
  var portfolio = null;
  var progress = { xp: 0, streak: 0, totalSolved: 0, completedLessons: [], solvedProblems: [], activities: [] };
  var totalCurriculumLessons = 397;
  var recentSubmissions = [];
  var canSelfEdit = false;
  var canAdminEdit = false;
  var modalState = null;

  function resolveStudentId() {
    var params = new URLSearchParams(global.location.search);
    if (params.get('studentId')) return params.get('studentId');
    var parts = global.location.pathname.replace(/^\/+|\/+$/g, '').split('/');
    if (parts[0] === 'portfolio' && parts[1] && parts[1] !== 'view.html' && parts[1] !== 'index.html') {
      return decodeURIComponent(parts[1]);
    }
    return '';
  }

  function avatarHtml(st) {
    var src = safeImg(st.profilePhoto);
    if (src) {
      return '<img src="' + e(src) + '" alt="' + e(st.name) + '" class="pf-avatar" />';
    }
    var initials = String(st.name || 'SK').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join('');
    return '<div class="pf-avatar">' + e(initials || 'SK') + '</div>';
  }

  function findUnlockedSkCert() {
    var certs = (portfolio && portfolio.certificates) || [];
    return certs.find(function (c) {
      return String(c.certificateUuid || '').indexOf('SKC-CERT-') === 0;
    }) || null;
  }

  async function savePortfolioLists(patch) {
    try {
      var endpoint = canAdminEdit && !canSelfEdit
        ? '/api/auth/admin/students/' + encodeURIComponent(portfolio.id)
        : '/api/auth/profile';
      var method = canAdminEdit && !canSelfEdit ? 'PATCH' : 'PUT';
      await global.SKApi.apiFetch(endpoint, { method: method, body: JSON.stringify(patch) });
      await loadAll();
      global.SKToast.success('Portfolio updated!');
    } catch (err) {
      global.SKToast.error(err && err.message ? err.message : 'Update failed.');
    }
  }

  function renderPage() {
    var root = document.getElementById('pf-view-root');
    if (!portfolio) return;
    document.title = (portfolio.name || 'Student') + ' (' + (portfolio.officialStudentId || portfolio.studentId) + ') — SK KeyCode';

    var displayId = portfolio.officialStudentId || portfolio.studentId;
    var isOfficial = Boolean(portfolio.isOfficialStudent || portfolio.officialStudentId);
    var stStats = (progress && progress.stats) || (portfolio && portfolio.progress) || {};
    var completedCount = (progress.completedTopics || []).length || Number(stStats.totalNotesRead || 0);
    var solvedCount = Math.max(Number(stStats.totalSolved || 0), (progress.solvedProblems || []).length);
    var lessonPct = Math.min(100, Math.round((completedCount / Math.max(1, totalCurriculumLessons)) * 100));
    var challengePct = Math.min(100, Math.round((solvedCount / 100) * 100));
    var unlockedCert = findUnlockedSkCert() || (progress && progress.challengeCertificate) || null;
    var canEditLists = canSelfEdit || canAdminEdit;

    var customCerts = (portfolio.certificates || []).filter(function (c) {
      return String(c.certificateUuid || '').indexOf('SKC-CERT-') !== 0;
    });

    root.innerHTML =
      '<div class="pf-topbar">' +
        '<a href="' + (canAdminEdit ? '/portfolio' : '/') + '" style="font-size:0.84rem;font-weight:600;color:var(--text-secondary)">&larr; ' + (canAdminEdit ? 'Back to SK Community' : 'Back Home') + '</a>' +
        '<span class="pf-status-badge"><span class="pf-dot ' + (portfolio.status !== 'ACTIVE' ? 'muted' : '') + '"></span>' + e(portfolio.status || 'ACTIVE') + ' &bull; ' + (isOfficial ? 'OFFICIAL STUDENT' : 'REGISTERED') + '</span>' +
      '</div>' +

      '<section class="pf-hero-card">' +
        '<div>' +
          '<div style="display:flex;align-items:center;gap:14px">' +
            avatarHtml(portfolio) +
            '<div>' +
              '<h1 style="font-family:var(--font-jakarta);font-size:clamp(1.2rem,2vw,1.48rem);font-weight:700">' + e(portfolio.name) + '</h1>' +
              '<div style="font-size:0.88rem;color:var(--text-secondary);font-weight:600">' + e(portfolio.headline || (portfolio.course ? portfolio.course + ' Student at SK Classes' : 'SK KeyCode Learner')) + '</div>' +
            '</div>' +
          '</div>' +
          '<p style="font-size:0.88rem;color:var(--text-secondary);line-height:1.55;margin-top:10px">' + e(portfolio.bio || 'Building foundational coding and software engineering discipline at SK Classes Panvel.') + '</p>' +
          '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px">' +
            (portfolio.githubUrl ? '<a href="' + e(safeHref(portfolio.githubUrl)) + '" target="_blank" rel="noopener noreferrer" class="pf-mini-btn">GitHub</a>' : '') +
            (portfolio.linkedinUrl ? '<a href="' + e(safeHref(portfolio.linkedinUrl)) + '" target="_blank" rel="noopener noreferrer" class="pf-mini-btn">LinkedIn</a>' : '') +
            (portfolio.websiteUrl ? '<a href="' + e(safeHref(portfolio.websiteUrl)) + '" target="_blank" rel="noopener noreferrer" class="pf-mini-btn">Website</a>' : '') +
            '<a href="/assignments" class="pf-mini-btn">Course Assignments</a>' +
            (canSelfEdit ? '<button type="button" id="pf-open-self-edit" class="pf-mini-btn primary">Edit Profile</button>' : '') +
            (canAdminEdit ? '<button type="button" id="pf-open-admin-edit" class="pf-mini-btn primary">Admin Edit Student</button>' : '') +
          '</div>' +
        '</div>' +

        '<div class="pf-meta-box">' +
          '<div style="font-size:0.69rem;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-secondary);margin-bottom:8px">Student Portal Summary</div>' +
          '<div class="pf-meta-grid">' +
            '<div><span style="display:block;font-size:0.7rem;color:var(--text-secondary)">Active ID</span><strong style="font-family:var(--font-mono);font-size:0.82rem">' + e(displayId) + '</strong></div>' +
            '<div><span style="display:block;font-size:0.7rem;color:var(--text-secondary)">Course</span><strong style="font-size:0.82rem">' + e(portfolio.course || 'Full Stack') + '</strong></div>' +
            '<div><span style="display:block;font-size:0.7rem;color:var(--text-secondary)">Batch Timing</span><strong style="font-size:0.82rem">' + e(portfolio.batchTiming || 'Evening') + '</strong></div>' +
            '<div><span style="display:block;font-size:0.7rem;color:var(--text-secondary)">City</span><strong style="font-size:0.82rem">' + e(portfolio.city || 'Panvel') + '</strong></div>' +
            '<div><span style="display:block;font-size:0.7rem;color:var(--text-secondary)">App ID</span><strong style="font-family:var(--font-mono);font-size:0.8rem">' + e(portfolio.applicationId || '-') + '</strong></div>' +
            '<div><span style="display:block;font-size:0.7rem;color:var(--text-secondary)">Joined</span><strong style="font-size:0.8rem">' + e(global.SKApi.formatDateIN(portfolio.createdAt)) + '</strong></div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="pf-metrics">' +
        '<div class="pf-stat-card"><div class="pf-stat-val">' + Number(stStats.xp || 0) + '</div><div class="pf-stat-lbl">Coding XP Earned</div></div>' +
        '<div class="pf-stat-card"><div class="pf-stat-val">' + Number(stStats.streakDays || 0) + 'd</div><div class="pf-stat-lbl">Active Streak</div></div>' +
        '<div class="pf-stat-card"><div class="pf-stat-val">' + completedCount + '</div><div class="pf-stat-lbl">Lessons Completed</div></div>' +
        '<div class="pf-stat-card"><div class="pf-stat-val">' + solvedCount + '</div><div class="pf-stat-lbl">Challenges Solved</div></div>' +
      '</section>' +

      '<section class="pf-mastery-grid">' +
        '<div class="pf-stat-card">' +
          '<div style="display:flex;justify-content:space-between;font-size:0.8rem;font-weight:700;margin-bottom:6px"><span>Curriculum Mastery</span><span>' + completedCount + ' / ' + totalCurriculumLessons + ' (' + lessonPct + '%)</span></div>' +
          '<div class="pf-track"><div class="pf-fill" style="width:' + lessonPct + '%"></div></div>' +
        '</div>' +
        '<div class="pf-stat-card">' +
          '<div style="display:flex;justify-content:space-between;font-size:0.8rem;font-weight:700;margin-bottom:6px"><span>Challenge Progress</span><span>' + solvedCount + ' / 100 (' + challengePct + '%)</span></div>' +
          '<div class="pf-track"><div class="pf-fill" style="width:' + challengePct + '%"></div></div>' +
        '</div>' +
      '</section>' +

      '<div class="pf-content-grid">' +
        '<div>' +
          '<section class="pf-section">' +
            '<div class="pf-section-head"><h2 class="pf-section-title">Personal &amp; Contact Information</h2></div>' +
            '<div class="pf-detail-grid">' +
              [
                ['Email Address', portfolio.email],
                ['Phone', portfolio.phone || '-'],
                ['WhatsApp', portfolio.whatsapp || portfolio.phone || '-'],
                ['Father Name', portfolio.fatherName || '-'],
                ['Date of Birth', portfolio.dob ? global.SKApi.formatDateIN(portfolio.dob) : '-'],
                ['Education', portfolio.education || '-'],
                ['Gender', portfolio.gender || '-'],
                ['Address', [portfolio.address, portfolio.city, portfolio.state, portfolio.pincode].filter(Boolean).join(', ') || '-'],
              ].map(function (row) {
                return '<div class="pf-detail-item"><span style="display:block;font-size:0.71rem;color:var(--text-secondary)">' + e(row[0]) + '</span><span style="font-size:0.83rem;font-weight:600;overflow-wrap:anywhere">' + e(row[1]) + '</span></div>';
              }).join('') +
            '</div>' +
          '</section>' +

          '<section class="pf-section">' +
            '<div class="pf-section-head"><h2 class="pf-section-title">Skills &amp; Languages</h2></div>' +
            '<div style="margin-bottom:12px">' +
              '<div style="font-size:0.78rem;font-weight:700;color:var(--text-secondary)">Technical Skills</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">' +
                ((portfolio.skills || []).length
                  ? portfolio.skills.map(function (s, idx) {
                      return '<span class="pf-pill">' + e(s) + (canEditLists ? ' <button type="button" data-rm-skill="' + idx + '" style="border:none;background:none;color:#dc2626;cursor:pointer;font-weight:700">&times;</button>' : '') + '</span>';
                    }).join('')
                  : '<span style="font-size:0.82rem;color:var(--text-secondary)">No skills added yet.</span>') +
              '</div>' +
              (canEditLists
                ? '<form id="pf-add-skill-form" style="display:flex;gap:8px;margin-top:8px"><input id="pf-skill-inp" class="sk-input" style="padding:6px 10px;font-size:0.82rem" placeholder="Add skill (e.g. React, SQL)" /><button type="submit" class="pf-mini-btn primary">Add</button></form>'
                : '') +
            '</div>' +
            '<div style="border-top:1px solid var(--border);padding-top:12px">' +
              '<div style="font-size:0.78rem;font-weight:700;color:var(--text-secondary)">Programming Languages</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">' +
                ((((portfolio.programmingLanguages && portfolio.programmingLanguages.length) ? portfolio.programmingLanguages : portfolio.languages) || []).length
                  ? ((portfolio.programmingLanguages && portfolio.programmingLanguages.length) ? portfolio.programmingLanguages : portfolio.languages).map(function (l, idx) {
                      return '<span class="pf-pill">' + e(l) + (canEditLists ? ' <button type="button" data-rm-lang="' + idx + '" style="border:none;background:none;color:#dc2626;cursor:pointer;font-weight:700">&times;</button>' : '') + '</span>';
                    }).join('')
                  : '<span style="font-size:0.82rem;color:var(--text-secondary)">No programming languages added yet.</span>') +
              '</div>' +
              (canEditLists
                ? '<form id="pf-add-lang-form" style="display:flex;gap:8px;margin-top:8px"><input id="pf-lang-inp" class="sk-input" style="padding:6px 10px;font-size:0.82rem" placeholder="Add language (e.g. Python, C++, SQL)" /><button type="submit" class="pf-mini-btn primary">Add</button></form>'
                : '') +
            '</div>' +
          '</section>' +

          '<section class="pf-section" id="certificate">' +
            '<div class="pf-section-head">' +
              '<h2 class="pf-section-title">Verified SK Certificate &amp; Credentials</h2>' +
              (unlockedCert ? '<button type="button" id="pf-dl-cert-btn" class="pf-mini-btn primary">Download A4 Certificate PDF</button>' : '') +
            '</div>' +
            (unlockedCert
              ? ('<div id="pf-cert-render">' + global.SKPdf.renderCertificateCardHtml({
                  studentName: unlockedCert.studentName || portfolio.name,
                  studentId: displayId,
                  courseTitle: unlockedCert.enrolledCourse || unlockedCert.courseName || 'Software Engineering',
                  solvedCount: unlockedCert.solvedCount || solvedCount,
                  issuedAt: unlockedCert.issueDate,
                  certificateId: unlockedCert.certificateUuid,
                }) + '</div>')
              : ('<div style="padding:12px;border-radius:10px;border:1px solid var(--border);background:var(--bg-card);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">' +
                  '<div><strong style="font-size:0.86rem">Certificate Locked (' + solvedCount + ' / 10 Challenges)</strong><div style="font-size:0.78rem;color:var(--text-secondary)">Solve 10 unique coding challenges to unlock your official SK Classes PDF certificate.</div></div>' +
                  (solvedCount >= 10 && canSelfEdit
                    ? '<button type="button" id="pf-claim-cert-btn" class="pf-mini-btn primary">Claim Verified Certificate</button>'
                    : '<a href="/practice" class="pf-mini-btn primary">Go to Challenges &rarr;</a>') +
                '</div>')) +
            '<div style="margin-top:12px">' +
              customCerts.map(function (c, i) {
                var dtStr = c.issueDate || c.date || '';
                return '<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--border);font-size:0.82rem"><span><strong>' + e(c.title) + '</strong> &bull; ' + e(c.issuer || '') + (dtStr ? ' (' + e(dtStr) + ')' : '') + '</span>' +
                  (canEditLists ? '<button type="button" data-rm-cert="' + i + '" class="pf-mini-btn danger">Remove</button>' : '') + '</div>';
              }).join('') +
              (canEditLists
                ? '<form id="pf-add-cert-form" class="pf-inline-form-cert"><input name="title" class="sk-input" style="padding:6px 9px;font-size:0.8rem" required placeholder="Other cert title" /><input name="issuer" class="sk-input" style="padding:6px 9px;font-size:0.8rem" required placeholder="Issuer" /><input name="date" class="sk-input" style="padding:6px 9px;font-size:0.8rem" placeholder="2026" /><button type="submit" class="pf-mini-btn primary">Add</button></form>'
                : '') +
            '</div>' +
          '</section>' +

          '<section class="pf-section">' +
            '<div class="pf-section-head"><h2 class="pf-section-title">Education</h2></div>' +
            ((portfolio.educationDetails || []).length
              ? portfolio.educationDetails.map(function (ed, idx) {
                  return '<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--border);font-size:0.82rem"><span><strong>' + e(ed.degree) + '</strong> &bull; ' + e(ed.institution) + (ed.year ? ' (' + e(ed.year) + ')' : '') + '</span>' +
                    (canEditLists ? '<button type="button" data-rm-edu="' + idx + '" class="pf-mini-btn danger">Remove</button>' : '') + '</div>';
                }).join('')
              : '<div style="font-size:0.82rem;color:var(--text-secondary)">No custom education entries added yet.</div>') +
            (canEditLists
              ? '<form id="pf-add-edu-form" class="pf-inline-form-edu"><input name="degree" class="sk-input" style="padding:6px 9px;font-size:0.8rem" required placeholder="Degree / Class" /><input name="institution" class="sk-input" style="padding:6px 9px;font-size:0.8rem" required placeholder="School / College" /><input name="year" class="sk-input" style="padding:6px 9px;font-size:0.8rem" placeholder="2026" /><button type="submit" class="pf-mini-btn primary">Add</button></form>'
              : '') +
          '</section>' +
        '</div>' +

        '<div>' +
          '<section class="pf-section">' +
            '<div class="pf-section-head"><h2 class="pf-section-title">Projects Showcase (' + ((portfolio.projects || []).length) + ')</h2>' +
              (canEditLists ? '<button type="button" id="pf-add-proj-btn" class="pf-mini-btn primary">+ Add Project</button>' : '') +
            '</div>' +
            '<div class="pf-projects-grid">' +
              ((portfolio.projects || []).length
                ? portfolio.projects.map(function (p) {
                    return (
                      '<div class="pf-project-card">' +
                        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">' +
                          '<strong style="font-size:0.9rem">' + e(p.title) + '</strong>' +
                          (canEditLists
                            ? '<div style="display:flex;gap:4px"><button type="button" class="pf-mini-btn" data-edit-proj="' + e(p.id) + '">Edit</button><button type="button" class="pf-mini-btn danger" data-del-proj="' + e(p.id) + '">&times;</button></div>'
                            : '') +
                        '</div>' +
                        '<p style="font-size:0.8rem;color:var(--text-secondary);line-height:1.45">' + e(p.description) + '</p>' +
                        '<div style="font-family:var(--font-mono);font-size:0.74rem;color:var(--primary)">' + e(p.techStack) + '</div>' +
                        '<div style="display:flex;gap:8px;font-size:0.76rem;margin-top:4px">' +
                          (p.repoUrl ? '<a href="' + e(safeHref(p.repoUrl)) + '" target="_blank" rel="noopener noreferrer" style="color:var(--primary);font-weight:600">GitHub Repo &rarr;</a>' : '') +
                          (p.liveUrl ? '<a href="' + e(safeHref(p.liveUrl)) + '" target="_blank" rel="noopener noreferrer" style="color:var(--success);font-weight:600">Live Demo &rarr;</a>' : '') +
                        '</div>' +
                      '</div>'
                    );
                  }).join('')
                : '<div style="grid-column:1/-1;font-size:0.84rem;color:var(--text-secondary)">No projects showcased yet.</div>') +
            '</div>' +
          '</section>' +

          '<section class="pf-section">' +
            '<div class="pf-section-head"><h2 class="pf-section-title">Recent Challenge Submissions (' + recentSubmissions.length + ')</h2></div>' +
            (recentSubmissions.length
              ? recentSubmissions.slice(0, 8).map(function (sub) {
                  var ok = sub.status === 'ACCEPTED';
                  return '<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--border);font-size:0.82rem">' +
                    '<span><strong>' + e(sub.problemTitle || sub.problemSlug) + '</strong> <small style="color:var(--text-secondary)">(' + e(sub.language) + ')</small></span>' +
                    '<span style="font-weight:700;color:' + (ok ? '#15803d' : '#dc2626') + '">' + e(sub.status) + '</span></div>';
                }).join('')
              : '<div style="font-size:0.82rem;color:var(--text-secondary)">No code submissions yet. Try <a href="/practice" style="color:var(--primary);font-weight:600">Coding Challenges</a>!</div>') +
          '</section>' +

          (canEditLists ? '<section class="pf-section">' : '<section class="pf-section">') +
            '<div class="pf-section-head"><h2 class="pf-section-title">Recent Progress Activity</h2></div>' +
            ((progress.activities || []).length
              ? progress.activities.slice(0, 8).map(function (act) {
                  return '<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border);font-size:0.82rem"><span>' + e(act.title) + '</span><span style="color:#15803d;font-weight:700">+' + Number(act.xpEarned || 0) + ' XP</span></div>';
                }).join('')
              : '<div style="font-size:0.82rem;color:var(--text-secondary)">Complete chapters or solve challenges to build XP history.</div>') +
          '</section>' +
        '</div>' +
      '</div>';

    bindSectionEvents();
  }

  function bindSectionEvents() {
    var dlBtn = document.getElementById('pf-dl-cert-btn');
    if (dlBtn) {
      dlBtn.onclick = async function () {
        var cert = findUnlockedSkCert() || (progress && progress.challengeCertificate);
        if (!cert) return global.SKToast.error('Certificate details unavailable.');
        dlBtn.disabled = true;
        dlBtn.textContent = 'Generating Certificate PDF...';
        try {
          await global.SKPdf.downloadCertificatePdf(document.getElementById('pf-cert-render'), cert.certificateUuid);
          global.SKToast.success('Official Certificate PDF downloaded!');
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'PDF generation failed.');
        } finally {
          dlBtn.disabled = false;
          dlBtn.textContent = 'Download A4 Certificate PDF';
        }
      };
    }

    var claimBtn = document.getElementById('pf-claim-cert-btn');
    if (claimBtn) {
      claimBtn.onclick = async function () {
        try {
          await global.SKApi.apiFetch('/api/progress/certificate/claim', { method: 'POST' });
          global.SKToast.success('Certificate unlocked!');
          global.SKPdf.launchConfetti();
          await loadAll();
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Could not claim certificate.');
        }
      };
    }

    var skillForm = document.getElementById('pf-add-skill-form');
    if (skillForm) {
      skillForm.onsubmit = function (ev) {
        ev.preventDefault();
        var val = (document.getElementById('pf-skill-inp').value || '').trim();
        if (!val) return;
        var next = (portfolio.skills || []).slice();
        if (next.indexOf(val) === -1) next.push(val);
        savePortfolioLists({ skills: next });
      };
    }

    document.querySelectorAll('[data-rm-skill]').forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute('data-rm-skill'));
        var next = (portfolio.skills || []).filter(function (_, i) { return i !== idx; });
        savePortfolioLists({ skills: next });
      };
    });

    var langForm = document.getElementById('pf-add-lang-form');
    if (langForm) {
      langForm.onsubmit = function (ev) {
        ev.preventDefault();
        var val = (document.getElementById('pf-lang-inp').value || '').trim();
        if (!val) return;
        var currentLangs = (portfolio.programmingLanguages && portfolio.programmingLanguages.length)
          ? portfolio.programmingLanguages
          : (portfolio.languages || []);
        var next = currentLangs.slice();
        if (next.indexOf(val) === -1) next.push(val);
        savePortfolioLists({ programmingLanguages: next });
      };
    }

    document.querySelectorAll('[data-rm-lang]').forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute('data-rm-lang'));
        var currentLangs = (portfolio.programmingLanguages && portfolio.programmingLanguages.length)
          ? portfolio.programmingLanguages
          : (portfolio.languages || []);
        var next = currentLangs.filter(function (_, i) { return i !== idx; });
        savePortfolioLists({ programmingLanguages: next });
      };
    });

    var certForm = document.getElementById('pf-add-cert-form');
    if (certForm) {
      certForm.onsubmit = function (ev) {
        ev.preventDefault();
        var fd = new FormData(certForm);
        var next = (portfolio.certificates || []).slice();
        var yr = String(fd.get('date') || '').trim();
        next.push({
          title: String(fd.get('title') || '').trim(),
          issuer: String(fd.get('issuer') || '').trim(),
          issueDate: yr,
          courseName: String(fd.get('title') || '').trim(),
        });
        savePortfolioLists({ certificates: next });
      };
    }

    document.querySelectorAll('[data-rm-cert]').forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute('data-rm-cert'));
        var customOnly = (portfolio.certificates || []).filter(function (c) { return String(c.certificateUuid || '').indexOf('SKC-CERT-') !== 0; });
        var target = customOnly[idx];
        var next = (portfolio.certificates || []).filter(function (c) { return c !== target; });
        savePortfolioLists({ certificates: next });
      };
    });

    var eduForm = document.getElementById('pf-add-edu-form');
    if (eduForm) {
      eduForm.onsubmit = function (ev) {
        ev.preventDefault();
        var fd = new FormData(eduForm);
        var next = (portfolio.educationDetails || []).slice();
        next.push({ degree: String(fd.get('degree') || '').trim(), institution: String(fd.get('institution') || '').trim(), year: String(fd.get('year') || '').trim() });
        savePortfolioLists({ educationDetails: next });
      };
    }

    document.querySelectorAll('[data-rm-edu]').forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute('data-rm-edu'));
        var next = (portfolio.educationDetails || []).filter(function (_, i) { return i !== idx; });
        savePortfolioLists({ educationDetails: next });
      };
    });

    var addProj = document.getElementById('pf-add-proj-btn');
    if (addProj) addProj.onclick = function () { openModal({ type: 'project', mode: 'add' }); };

    document.querySelectorAll('[data-edit-proj]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-edit-proj');
        var proj = (portfolio.projects || []).find(function (x) { return x.id === id; });
        if (proj) openModal({ type: 'project', mode: 'edit', project: proj });
      };
    });

    document.querySelectorAll('[data-del-proj]').forEach(function (btn) {
      btn.onclick = async function () {
        var id = btn.getAttribute('data-del-proj');
        try {
          await global.SKApi.apiFetch('/api/auth/projects/' + encodeURIComponent(id), { method: 'DELETE' });
          global.SKToast.success('Project deleted.');
          await loadAll();
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Delete failed.');
        }
      };
    });

    var selfEditBtn = document.getElementById('pf-open-self-edit');
    if (selfEditBtn) selfEditBtn.onclick = function () { openModal({ type: 'self' }); };

    var adminEditBtn = document.getElementById('pf-open-admin-edit');
    if (adminEditBtn) adminEditBtn.onclick = function () { openModal({ type: 'admin' }); };
  }

  function openModal(nextModal) {
    modalState = nextModal;
    var root = document.getElementById('pf-modal-root');
    if (!modalState) {
      root.innerHTML = '';
      document.documentElement.classList.remove('sk-modal-open');
      return;
    }
    document.documentElement.classList.add('sk-modal-open');

    var body = '';
    if (modalState.type === 'project') {
      var p = modalState.project || {};
      body =
        '<h3 class="sk-modal-title">' + (modalState.mode === 'edit' ? 'Edit Project' : 'Add Showcase Project') + '</h3>' +
        '<form id="pf-proj-form" style="display:flex;flex-direction:column;gap:10px;margin-top:14px">' +
          '<input name="title" class="sk-input" required placeholder="Project title" value="' + e(p.title || '') + '" />' +
          '<textarea name="description" class="sk-textarea" rows="3" required placeholder="Project description (min 8 chars)">' + e(p.description || '') + '</textarea>' +
          '<input name="techStack" class="sk-input" required placeholder="Tech stack (e.g. Python, Flask, MySQL)" value="' + e(p.techStack || '') + '" />' +
          '<input name="repoUrl" class="sk-input" placeholder="GitHub Repo URL (optional)" value="' + e(p.repoUrl || '') + '" />' +
          '<input name="liveUrl" class="sk-input" placeholder="Live Demo URL (optional)" value="' + e(p.liveUrl || '') + '" />' +
          '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px"><button type="button" class="adm-btn-secondary" id="pf-modal-cancel">Cancel</button><button type="submit" class="sk-submit-btn">Save Project</button></div>' +
        '</form>';
    } else if (modalState.type === 'self') {
      body =
        '<h3 class="sk-modal-title">Edit Personal Portfolio</h3>' +
        '<form id="pf-self-form" style="display:flex;flex-direction:column;gap:10px;margin-top:14px">' +
          '<input name="headline" class="sk-input" placeholder="Headline" value="' + e(portfolio.headline || '') + '" />' +
          '<textarea name="bio" class="sk-textarea" rows="3" placeholder="About you">' + e(portfolio.bio || '') + '</textarea>' +
          '<input name="city" class="sk-input" placeholder="City" value="' + e(portfolio.city || '') + '" />' +
          '<input name="githubUrl" class="sk-input" placeholder="GitHub URL" value="' + e(portfolio.githubUrl || '') + '" />' +
          '<input name="linkedinUrl" class="sk-input" placeholder="LinkedIn URL" value="' + e(portfolio.linkedinUrl || '') + '" />' +
          '<input name="websiteUrl" class="sk-input" placeholder="Portfolio Website URL" value="' + e(portfolio.websiteUrl || '') + '" />' +
          '<div><label style="font-size:0.78rem;color:var(--text-secondary)">Upload Photo (max 300KB):</label><input type="file" id="pf-photo-file" accept="image/*" style="margin-top:4px;font-size:0.8rem" /></div>' +
          '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px"><button type="button" class="adm-btn-secondary" id="pf-modal-cancel">Cancel</button><button type="submit" class="sk-submit-btn">Save Profile</button></div>' +
        '</form>';
    } else if (modalState.type === 'admin') {
      body =
        '<h3 class="sk-modal-title">Admin Edit Student Record</h3>' +
        '<form id="pf-admin-form" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px">' +
          '<input name="name" class="sk-input" required placeholder="Full Name" value="' + e(portfolio.name || '') + '" />' +
          '<input name="email" class="sk-input" type="email" required placeholder="Email" value="' + e(portfolio.email || '') + '" />' +
          '<input name="phone" class="sk-input" placeholder="Phone" value="' + e(portfolio.phone || '') + '" />' +
          '<input name="fatherName" class="sk-input" placeholder="Father Name" value="' + e(portfolio.fatherName || '') + '" />' +
          '<input name="course" class="sk-input" placeholder="Course" value="' + e(portfolio.course || 'Full Stack') + '" />' +
          '<select name="batchTiming" class="sk-select">' +
            ['Morning', 'Afternoon', 'Evening', 'Weekend'].map(function (b) { return '<option value="' + b + '"' + (portfolio.batchTiming === b ? ' selected' : '') + '>' + b + '</option>'; }).join('') +
          '</select>' +
          '<input name="city" class="sk-input" placeholder="City" value="' + e(portfolio.city || '') + '" />' +
          '<select name="status" class="sk-select">' +
            ['ACTIVE', 'INACTIVE', 'SUSPENDED'].map(function (st) { return '<option value="' + st + '"' + (portfolio.status === st ? ' selected' : '') + '>' + st + '</option>'; }).join('') +
          '</select>' +
          '<div style="grid-column:1/-1;display:flex;justify-content:flex-end;gap:8px;margin-top:6px"><button type="button" class="adm-btn-secondary" id="pf-modal-cancel">Cancel</button><button type="submit" class="sk-submit-btn">Save Student Changes</button></div>' +
        '</form>';
    }

    root.innerHTML = '<div class="sk-modal-backdrop" id="pf-modal-bg"><div class="sk-modal-card">' + body + '</div></div>';
    document.getElementById('pf-modal-cancel').onclick = function () { openModal(null); };
    document.getElementById('pf-modal-bg').onclick = function (ev) { if (ev.target.id === 'pf-modal-bg') openModal(null); };

    if (modalState.type === 'project') {
      document.getElementById('pf-proj-form').onsubmit = async function (ev) {
        ev.preventDefault();
        var fd = new FormData(ev.target);
        var payload = {
          title: String(fd.get('title') || '').trim(),
          description: String(fd.get('description') || '').trim(),
          techStack: String(fd.get('techStack') || '').trim(),
          repoUrl: String(fd.get('repoUrl') || '').trim(),
          liveUrl: String(fd.get('liveUrl') || '').trim(),
          userId: portfolio.id,
        };
        try {
          if (modalState.mode === 'edit') {
            await global.SKApi.apiFetch('/api/auth/projects/' + encodeURIComponent(modalState.project.id), {
              method: 'PATCH',
              body: JSON.stringify(payload),
            });
          } else {
            await global.SKApi.apiFetch('/api/auth/projects', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
          }
          openModal(null);
          global.SKToast.success('Project saved!');
          await loadAll();
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Failed to save project.');
        }
      };
    } else if (modalState.type === 'self') {
      var uploadedPhotoData = '';
      var fInp = document.getElementById('pf-photo-file');
      if (fInp) {
        fInp.onchange = function () {
          var file = fInp.files && fInp.files[0];
          if (!file) return;
          if (file.size > 310000) return global.SKToast.error('Photo exceeds 300KB limit.');
          var reader = new FileReader();
          reader.onload = function () { uploadedPhotoData = String(reader.result || ''); };
          reader.readAsDataURL(file);
        };
      }
      document.getElementById('pf-self-form').onsubmit = async function (ev) {
        ev.preventDefault();
        var fd = new FormData(ev.target);
        var patch = {
          headline: String(fd.get('headline') || '').trim(),
          bio: String(fd.get('bio') || '').trim(),
          city: String(fd.get('city') || '').trim(),
          githubUrl: String(fd.get('githubUrl') || '').trim(),
          linkedinUrl: String(fd.get('linkedinUrl') || '').trim(),
          websiteUrl: String(fd.get('websiteUrl') || '').trim(),
        };
        if (uploadedPhotoData) patch.profilePhoto = uploadedPhotoData;
        openModal(null);
        await savePortfolioLists(patch);
      };
    } else if (modalState.type === 'admin') {
      document.getElementById('pf-admin-form').onsubmit = async function (ev) {
        ev.preventDefault();
        var fd = new FormData(ev.target);
        var patch = {
          name: String(fd.get('name') || '').trim(),
          email: String(fd.get('email') || '').trim(),
          phone: String(fd.get('phone') || '').trim(),
          fatherName: String(fd.get('fatherName') || '').trim(),
          course: String(fd.get('course') || '').trim(),
          batchTiming: String(fd.get('batchTiming') || 'Evening'),
          city: String(fd.get('city') || '').trim(),
          status: String(fd.get('status') || 'ACTIVE'),
        };
        try {
          await global.SKApi.apiFetch('/api/auth/admin/students/' + encodeURIComponent(portfolio.id), {
            method: 'PATCH',
            body: JSON.stringify(patch),
          });
          openModal(null);
          global.SKToast.success('Student record updated!');
          await loadAll();
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Admin update failed.');
        }
      };
    }
  }

  async function loadAll() {
    var root = document.getElementById('pf-view-root');
    var currentUser = await global.SKAuth.refreshSession();
    targetStudentKey = resolveStudentId();
    if (!targetStudentKey) {
      root.innerHTML = '<div class="pf-card"><h1>Portfolio ID missing</h1><a href="/portfolio" class="sk-join-btn">Back</a></div>';
      return;
    }

    try {
      var pfRes = await global.SKApi.apiFetch('/api/portfolio/' + encodeURIComponent(targetStudentKey));
      portfolio = pfRes && pfRes.portfolio;
      if (!portfolio) throw new Error('Student portfolio not found.');

      canSelfEdit = Boolean(currentUser && currentUser.id === portfolio.id);
      canAdminEdit = Boolean(currentUser && currentUser.role === 'ADMIN');

      var results = await Promise.all([
        global.SKApi.apiFetch('/api/progress/' + encodeURIComponent(portfolio.id)).catch(function () { return null; }),
        global.SKApi.apiFetch('/api/notes/subjects').catch(function () { return null; }),
        global.SKApi.apiFetch('/api/practice/submissions/' + encodeURIComponent(portfolio.id)).catch(function () { return null; }),
      ]);

      if (results[0] && (results[0].stats || results[0].completedTopics || results[0].progress)) {
        progress = results[0].progress || results[0];
      }
      if (results[1] && Array.isArray(results[1].subjects)) {
        var total = 0;
        results[1].subjects.forEach(function (s) { total += (s.topics || []).length || Number((s._count && s._count.topics) || 0); });
        if (total > 0) totalCurriculumLessons = total;
      }
      if (results[2] && Array.isArray(results[2].submissions)) {
        recentSubmissions = results[2].submissions;
      }

      renderPage();
    } catch (err) {
      var status = err && err.status;
      root.innerHTML =
        '<div class="pf-card" style="max-width:600px;margin:40px auto">' +
          '<h1 style="font-size:1.35rem;font-weight:800">' + (status === 401 || status === 403 ? 'Private Student Portfolio' : 'Portfolio Not Found') + '</h1>' +
          '<p style="color:var(--text-secondary);font-size:0.9rem">' + e(err && err.message ? err.message : 'Unable to load portfolio.') + '</p>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap"><a href="/auth/login" class="sk-submit-btn">Sign In</a><a href="/" class="adm-btn-secondary">Home</a></div>' +
        '</div>';
    }
  }

  document.addEventListener('DOMContentLoaded', loadAll);
})(window);
