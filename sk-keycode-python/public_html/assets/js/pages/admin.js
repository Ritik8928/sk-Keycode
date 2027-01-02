/* SK KeyCode — Stabilized 12-Section Admin Console Controller */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;
  var core = global.SKAdminCore;
  var st = core.state;
  var layoutMounted = false;

  var SECTIONS = [
    { id: 'dashboard', label: 'Dashboard', sub: 'Live enrollment metrics, monthly trends, and recent records.' },
    { id: 'students', label: 'New Student Register', sub: 'Select a registered user, assign a course, and generate their permanent SKS-000-000 Student ID.' },
    { id: 'registrations', label: 'Registrations', sub: 'Review registered learner accounts with Registration IDs and register students.' },
    { id: 'enquiries', label: 'Admissions & Enquiries', sub: 'Review Join Us applications, generate receipts, and manage enquiries.' },
    { id: 'courses', label: 'Courses & Subjects', sub: 'Maintain published courses and curriculum subject categories.' },
    { id: 'notes', label: 'Notes & Lessons', sub: 'Publish, edit, or organize structured chapter notes.' },
    { id: 'assignments', label: 'Assignments', sub: 'Create coursework assignments and view status updates.' },
    { id: 'announcements', label: 'Announcements', sub: 'Publish Global (all registered users) or Local (SK Classes students only) announcements & website recommendations.' },
    { id: 'users', label: 'Users & Roles', sub: 'Manage account permissions while keeping the primary Admin locked.' },
    { id: 'reports', label: 'CSV Reports', sub: 'Export verified student, registration, admission, and enquiry records.' },
    { id: 'settings', label: 'Settings & Health', sub: 'Institute portal details and live database connectivity status.' },
    { id: 'security', label: 'Admin Security', sub: 'Rotate the administrator password cleanly across all sessions.' },
  ];

  function pillClass(status) {
    var s = String(status || '').toUpperCase();
    if (s === 'ACTIVE' || s === 'APPROVED' || s === 'RESOLVED') return 'adm-pill-ok';
    if (s === 'REJECTED' || s === 'SUSPENDED') return 'adm-pill-danger';
    if (s === 'IN_PROGRESS') return 'adm-pill-info';
    return 'adm-pill-warn';
  }

  function isProtectedSuperAdmin(u) {
    if (!u) return false;
    var sid = String(u.studentId || '').trim();
    var aid = String(u.adminUserId || '').trim();
    var em = String(u.email || '').trim().toLowerCase();
    return Boolean((u.role === 'ADMIN' && aid === 'AdminSK4679') || sid === 'AdminSK4679' || (u.role === 'ADMIN' && em === 'skclassess1@gmail.com'));
  }

  function paginateList(list, pageKey) {
    var arr = Array.isArray(list) ? list : [];
    var size = Math.max(1, Number(st.pageSize || 10));
    var total = arr.length;
    var totalPages = Math.max(1, Math.ceil(total / size));
    var cur = Number((st.pages && st.pages[pageKey]) || 1);
    if (cur < 1) cur = 1;
    if (cur > totalPages) cur = totalPages;
    if (st.pages) st.pages[pageKey] = cur;
    var start = (cur - 1) * size;
    return {
      items: arr.slice(start, start + size),
      page: cur,
      total: total,
      totalPages: totalPages,
      startNum: total ? start + 1 : 0,
      endNum: Math.min(total, start + size),
      key: pageKey,
    };
  }

  function renderPaginationHtml(pg) {
    if (!pg || pg.total <= Number(st.pageSize || 10)) return '';
    var btns = '';
    for (var p = 1; p <= pg.totalPages; p++) {
      if (pg.totalPages > 7 && Math.abs(p - pg.page) > 2 && p !== 1 && p !== pg.totalPages) {
        if (p === 2 || p === pg.totalPages - 1) {
          btns += '<span style="padding:0 4px;color:var(--text-secondary)">...</span>';
        }
        continue;
      }
      btns += '<button type="button" class="adm-page-btn' + (p === pg.page ? ' active' : '') + '" data-adm-page-key="' + e(pg.key) + '" data-adm-page-val="' + p + '">' + p + '</button>';
    }
    return '<div class="adm-pagination">' +
      '<div class="adm-page-info">Showing ' + pg.startNum + '–' + pg.endNum + ' of ' + pg.total + '</div>' +
      '<div class="adm-page-btns">' +
        '<button type="button" class="adm-page-btn" data-adm-page-key="' + e(pg.key) + '" data-adm-page-val="' + (pg.page - 1) + '"' + (pg.page <= 1 ? ' disabled' : '') + '>Prev</button>' +
        btns +
        '<button type="button" class="adm-page-btn" data-adm-page-key="' + e(pg.key) + '" data-adm-page-val="' + (pg.page + 1) + '"' + (pg.page >= pg.totalPages ? ' disabled' : '') + '>Next</button>' +
      '</div>' +
    '</div>';
  }

  function getEligibleUsersForStudentReg() {
    var q = String(st.nsUserSearch || '').trim().toLowerCase();
    return (st.allUsers || []).filter(function (u) {
      if (u.role !== 'STUDENT' || u.isOfficialStudent || u.officialStudentId) return false;
      if (!q) return true;
      return String(u.name || '').toLowerCase().indexOf(q) !== -1 ||
        String(u.email || '').toLowerCase().indexOf(q) !== -1 ||
        String(u.registrationId || u.studentId || '').toLowerCase().indexOf(q) !== -1;
    });
  }

  function getPublishedCourses() {
    return (Array.isArray(st.courses) ? st.courses : []).filter(function (c) {
      return Boolean(c && c.isPublished);
    });
  }

  function findPublishedCourseMatch(selectedCourse) {
    var sel = String(selectedCourse || '').trim().toLowerCase();
    if (!sel) return null;
    return getPublishedCourses().find(function (c) {
      var title = String(c.title || '').trim().toLowerCase();
      var slug = String(c.slug || '').trim().toLowerCase();
      return title === sel || (slug && slug === sel);
    }) || null;
  }

  function renderCourseOptionsHtml(selectedCourse, allowEmpty, emptyLabel) {
    var list = getPublishedCourses();
    var matchedDoc = findPublishedCourseMatch(selectedCourse);
    var matchedTitle = matchedDoc ? String(matchedDoc.title || '').trim() : '';
    if (!list.length) {
      return '<option value="">No published courses available</option>';
    }
    var opts = allowEmpty ? '<option value="">' + e(emptyLabel || '-- Select Course * --') + '</option>' : '';
    list.forEach(function (c) {
      var title = String(c.title || '').trim();
      if (!title) return;
      var selected = Boolean(matchedTitle && title.toLowerCase() === matchedTitle.toLowerCase());
      opts += '<option value="' + e(title) + '"' + (selected ? ' selected' : '') + '>' + e(title) + '</option>';
    });
    return opts;
  }

  function renderSelectedUserPreviewHtml(u) {
    if (!u) {
      return '<span style="color:var(--text-secondary)">Select a registered user above to verify their Registration ID and profile details before assigning a Student ID.</span>';
    }
    return (
      '<div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center">' +
        '<span><strong>Registration ID:</strong> <code style="font-family:var(--font-mono);font-weight:700;color:#c62828">' + e(u.registrationId || u.studentId || '-') + '</code></span>' +
        '<span><strong>Name:</strong> ' + e(u.name) + '</span>' +
        '<span><strong>Email:</strong> ' + e(u.email) + '</span>' +
        '<span><strong>Mobile:</strong> ' + e(u.phone || '-') + '</span>' +
      '</div>'
    );
  }

  function getFilteredStudents() {
    var q = st.stuSearch.trim().toLowerCase();
    if (!q) return st.officialStudents;
    return st.officialStudents.filter(function (s) {
      return s.name.toLowerCase().indexOf(q) !== -1 ||
        s.email.toLowerCase().indexOf(q) !== -1 ||
        String(s.officialStudentId || s.studentId).toLowerCase().indexOf(q) !== -1 ||
        String(s.registrationId || '').toLowerCase().indexOf(q) !== -1 ||
        String(s.course || '').toLowerCase().indexOf(q) !== -1;
    });
  }

  function getFilteredRegistrations() {
    var rq = st.regSearch.trim().toLowerCase();
    return st.registrations.filter(function (r) {
      if (st.regStatus && r.status !== st.regStatus) return false;
      if (
        rq &&
        r.name.toLowerCase().indexOf(rq) === -1 &&
        r.email.toLowerCase().indexOf(rq) === -1 &&
        String(r.registrationId || r.studentId || '').toLowerCase().indexOf(rq) === -1 &&
        String(r.officialStudentId || '').toLowerCase().indexOf(rq) === -1
      ) return false;
      return true;
    });
  }

  function renderStudentsRowsHtml(list) {
    var pg = paginateList(list, 'students');
    if (!pg.items.length) {
      return '<tr><td colspan="8" style="text-align:center;color:var(--text-secondary);padding:20px">No matching official students found.</td></tr>';
    }
    return pg.items.map(function (s) {
      var sid = s.officialStudentId || s.studentId;
      return '<tr>' +
        '<td style="font-family:var(--font-mono);font-weight:700">' + e(sid) + '</td>' +
        '<td style="font-family:var(--font-mono);color:var(--text-secondary)">' + e(s.registrationId || '-') + '</td>' +
        '<td>' + e(s.name) + '</td>' +
        '<td>' + e(s.email) + '</td>' +
        '<td>' + e(s.course || '-') + '</td>' +
        '<td>' + e(s.batchTiming || '-') + '</td>' +
        '<td><span class="' + pillClass(s.status) + '">' + e(s.status) + '</span></td>' +
        '<td><div class="adm-row-actions">' +
          '<a href="/portfolio/' + encodeURIComponent(sid) + '" class="adm-mini-btn">Portal</a>' +
          '<button type="button" class="adm-mini-btn primary" data-edit-stu="' + e(s.id) + '">Edit</button>' +
          '<button type="button" class="adm-mini-btn danger" data-del-stu="' + e(s.id) + '">Del</button>' +
        '</div></td>' +
      '</tr>';
    }).join('');
  }

  function renderRegistrationsRowsHtml(regs) {
    var pg = paginateList(regs, 'registrations');
    if (!pg.items.length) {
      return '<tr><td colspan="8" style="text-align:center;color:var(--text-secondary);padding:20px">No matching registered accounts found.</td></tr>';
    }
    return pg.items.map(function (r) {
      var isOff = Boolean(r.isOfficialStudent && r.officialStudentId);
      var regCode = r.registrationId || r.studentId || '-';
      return '<tr>' +
        '<td style="font-family:var(--font-mono);font-weight:700">' + e(regCode) + '</td>' +
        '<td>' + e(r.name) + '</td>' +
        '<td>' + e(r.email) + '</td>' +
        '<td>' + (isOff ? '<span class="adm-pill-ok">' + e(r.officialStudentId) + '</span>' : '<span class="adm-pill-info">-</span>') + '</td>' +
        '<td>' + e(isOff && r.course ? r.course : '-') + '</td>' +
        '<td><span class="' + pillClass(r.status) + '">' + e(r.status) + '</span></td>' +
        '<td>' + e(global.SKApi.formatDateIN(r.createdAt)) + '</td>' +
        '<td><div class="adm-row-actions">' +
          '<a href="/portfolio/' + encodeURIComponent(r.officialStudentId || r.registrationId || r.studentId) + '" class="adm-mini-btn">View</a>' +
          (!isOff ? '<button type="button" class="adm-mini-btn primary" data-promote-stu="' + e(r.id) + '">Register Student</button>' : '') +
          '<button type="button" class="adm-mini-btn" data-edit-stu="' + e(r.id) + '">Edit</button>' +
          '<button type="button" class="adm-mini-btn danger" data-del-stu="' + e(r.id) + '">Del</button>' +
        '</div></td>' +
      '</tr>';
    }).join('');
  }

  function renderLessonsRowsHtml(curSubj) {
    var topics = (curSubj && curSubj.topics) || [];
    var pg = paginateList(topics, 'notes');
    if (!pg.items.length) {
      return '<tr><td colspan="4" style="text-align:center;color:var(--text-secondary);padding:20px">No lessons published for this subject yet.</td></tr>';
    }
    return pg.items.map(function (t) {
      return '<tr>' +
        '<td style="font-family:var(--font-mono)">' + e(t.slug) + '</td>' +
        '<td>' + e(t.title) + '</td>' +
        '<td>' + e(t.difficulty || 'Beginner') + '</td>' +
        '<td><div class="adm-row-actions">' +
          '<a href="/notes/' + encodeURIComponent(curSubj.slug) + '/' + encodeURIComponent(t.slug) + '" class="adm-mini-btn">Open</a>' +
          '<button type="button" class="adm-mini-btn primary" data-edit-lesson="' + e(t.id) + '" data-edit-subj="' + e(curSubj.slug) + '" data-edit-slug="' + e(t.slug) + '">Edit</button>' +
          '<button type="button" class="adm-mini-btn danger" data-del-lesson="' + e(t.id) + '">Delete</button>' +
        '</div></td>' +
      '</tr>';
    }).join('');
  }

  function buildSectionHtml() {
    var secMeta = SECTIONS.find(function (s) { return s.id === st.section; }) || SECTIONS[0];
    var headHtml =
      '<div class="adm-section-head">' +
        '<div><h1 class="adm-section-title">' + e(secMeta.label) + '</h1><p class="adm-section-sub">' + e(secMeta.sub) + '</p></div>' +
      '</div>';

    var dash = st.dashboard || { metrics: {}, monthly: [] };
    var m = dash.metrics || {};

    if (st.section === 'dashboard') {
      return headHtml +
        '<div class="adm-stats-grid">' +
          '<div class="adm-stat-card"><div class="adm-stat-val">' + Number(m.totalRegistrations || st.registrations.length) + '</div><div class="adm-stat-lbl">Self Registrations</div></div>' +
          '<div class="adm-stat-card"><div class="adm-stat-val">' + Number(m.officialStudents || st.officialStudents.length) + '</div><div class="adm-stat-lbl">Official SKS Students</div></div>' +
          '<div class="adm-stat-card"><div class="adm-stat-val">' + Number(m.activeStudents || 0) + '</div><div class="adm-stat-lbl">Active Accounts</div></div>' +
          '<div class="adm-stat-card"><div class="adm-stat-val">' + Number(m.totalJoinUs || st.admissions.length) + '</div><div class="adm-stat-lbl">Join Us Applications</div></div>' +
          '<div class="adm-stat-card"><div class="adm-stat-val">' + Number(m.pendingEnquiries || 0) + '</div><div class="adm-stat-lbl">Pending Enquiries</div></div>' +
        '</div>' +
        '<div class="adm-dash-grid">' +
          '<div class="adm-panel"><h2 style="font-size:1rem;font-weight:700;margin-bottom:12px">12-Month Growth Analytics</h2><div class="adm-chart-box"><canvas id="adm-monthly-canvas"></canvas></div></div>' +
          '<div class="adm-panel"><h2 style="font-size:1rem;font-weight:700;margin-bottom:12px">Recent Admin &amp; Portal Activity</h2>' +
            '<div class="adm-activity-list">' +
              (st.activities.length
                ? st.activities.slice(0, 12).map(function (a) {
                    return '<div style="padding:9px 11px;border-radius:8px;background:#f7f7f8;border:1px solid var(--border);font-size:0.81rem"><strong>' + e(a.type) + '</strong><div style="margin-top:2px">' + e(a.description) + '</div><small style="color:var(--text-secondary)">' + e(global.SKApi.formatDateTimeIN(a.createdAt)) + '</small></div>';
                  }).join('')
                : '<p style="font-size:0.84rem;color:var(--text-secondary)">No recent activities recorded.</p>') +
            '</div>' +
          '</div>' +
        '</div>';
    }

    if (st.section === 'students') {
      var list = getFilteredStudents();
      var stuPg = paginateList(list, 'students');
      var eligibleUsers = getEligibleUsersForStudentReg();
      var publishedCourses = getPublishedCourses();
      var selectedRegUser = eligibleUsers.find(function (u) { return u.id === st.nsSelectedUserId; }) || null;
      return headHtml +
        '<div class="adm-panel">' +
          '<h2 style="font-size:1rem;font-weight:700;margin-bottom:4px">New Student Registration (Assign SKS-000-000)</h2>' +
          '<p style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:12px">Select an existing registered website user and assign a published course from the catalog. A permanent Student ID (<code style="font-family:var(--font-mono)">SKS-000-000</code>) is generated once per student.</p>' +
          '<form id="adm-create-stu-form" class="adm-create-grid">' +
            '<input id="adm-ns-user-search" aria-label="Search Registered User" class="sk-input" placeholder="Filter user by name, email or SK-00-000..." value="' + e(st.nsUserSearch || '') + '" />' +
            '<select id="adm-ns-user" aria-label="Select Registered User" name="userId" required class="sk-select adm-span-2">' +
              (eligibleUsers.length
                ? '<option value="">-- Select Registered User (' + eligibleUsers.length + ' eligible) * --</option>' +
                  eligibleUsers.map(function (u) {
                    var regLbl = u.registrationId || u.studentId || '-';
                    return '<option value="' + e(u.id) + '"' + (st.nsSelectedUserId === u.id ? ' selected' : '') + '>' +
                      e(u.name) + ' — ' + e(u.email) + ' (' + e(regLbl) + ')' +
                    '</option>';
                  }).join('')
                : '<option value="">No unregistered users available (all registered users are already students)</option>') +
            '</select>' +
            '<select id="adm-ns-course" aria-label="Select Course" name="course" required class="sk-select">' +
              renderCourseOptionsHtml('', true) +
            '</select>' +
            '<select id="adm-ns-batch" aria-label="Batch Timing" name="batchTiming" class="sk-select"><option value="Morning">Morning</option><option value="Afternoon">Afternoon</option><option value="Evening" selected>Evening</option><option value="Weekend">Weekend</option></select>' +
            '<input id="adm-ns-app" aria-label="Linked Application ID" name="applicationId" class="sk-input" placeholder="Linked APP##### (Optional)" />' +
            '<div id="adm-ns-user-preview" style="grid-column:1/-1;background:#ffffff;border:1px solid var(--border);border-radius:8px;padding:10px 12px;font-size:0.83rem">' +
              renderSelectedUserPreviewHtml(selectedRegUser) +
            '</div>' +
            '<div class="adm-form-actions"><button type="submit" id="adm-ns-submit-btn" class="sk-submit-btn"' + (eligibleUsers.length && publishedCourses.length ? '' : ' disabled') + '>Register New Student</button></div>' +
          '</form>' +
          '<div class="adm-toolbar"><h3 style="font-size:0.98rem;font-weight:700">Official Students (<span id="adm-stu-count">' + list.length + '</span>)</h3>' +
            '<div class="adm-toolbar-controls"><input id="adm-stu-search" name="stuSearch" aria-label="Search official students" class="sk-input adm-filter-input" placeholder="Filter by SKS ID, SK ID, name, course..." value="' + e(st.stuSearch) + '" /></div></div>' +
          '<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Student ID</th><th>Registration ID</th><th>Name</th><th>Email</th><th>Course</th><th>Batch</th><th>Status</th><th>Actions</th></tr></thead><tbody id="adm-stu-tbody">' +
            renderStudentsRowsHtml(list) +
          '</tbody></table></div>' +
          '<div id="adm-stu-pg">' + renderPaginationHtml(stuPg) + '</div>' +
        '</div>';
    }

    if (st.section === 'registrations') {
      var regs = getFilteredRegistrations();
      var regPg = paginateList(regs, 'registrations');
      return headHtml +
        '<div class="adm-panel">' +
          '<div class="adm-toolbar" style="margin-top:0">' +
            '<h2 style="font-size:1rem;font-weight:700">Registered Accounts (<span id="adm-reg-count">' + regs.length + '</span>)</h2>' +
            '<div class="adm-toolbar-controls">' +
              '<input id="adm-reg-search" name="regSearch" aria-label="Search registrations" class="sk-input adm-filter-input" placeholder="Search SK ID, SKS ID, name or email..." value="' + e(st.regSearch) + '" />' +
              '<select id="adm-reg-status" name="regStatus" aria-label="Filter registration status" class="sk-select adm-filter-select"><option value="">All Status</option><option value="ACTIVE"' + (st.regStatus === 'ACTIVE' ? ' selected' : '') + '>ACTIVE</option><option value="INACTIVE"' + (st.regStatus === 'INACTIVE' ? ' selected' : '') + '>INACTIVE</option><option value="SUSPENDED"' + (st.regStatus === 'SUSPENDED' ? ' selected' : '') + '>SUSPENDED</option></select>' +
            '</div>' +
          '</div>' +
          '<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Registration ID</th><th>Name</th><th>Email</th><th>Student ID</th><th>Course</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead><tbody id="adm-reg-tbody">' +
            renderRegistrationsRowsHtml(regs) +
          '</tbody></table></div>' +
          '<div id="adm-reg-pg">' + renderPaginationHtml(regPg) + '</div>' +
        '</div>';
    }

    if (st.section === 'enquiries') {
      var admPg = paginateList(st.admissions, 'admissions');
      var enqPg = paginateList(st.enquiries, 'contact');
      return headHtml +
        '<div class="adm-panel">' +
          '<div class="adm-filter-tabs">' +
            '<button type="button" class="adm-filter-tab ' + (st.enqTab === 'admissions' ? 'active' : '') + '" data-enq-tab="admissions">Join Us Admissions (' + st.admissions.length + ')</button>' +
            '<button type="button" class="adm-filter-tab ' + (st.enqTab === 'contact' ? 'active' : '') + '" data-enq-tab="contact">Contact Enquiries (' + st.enquiries.length + ')</button>' +
          '</div>' +
          (st.enqTab === 'admissions'
            ? ('<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>App ID</th><th>Applicant</th><th>Mobile</th><th>Course / Batch</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead><tbody>' +
                (admPg.items.length
                  ? admPg.items.map(function (a) {
                      var decided = a.status === 'APPROVED' || a.status === 'REJECTED';
                      return '<tr><td style="font-family:var(--font-mono);font-weight:700">' + e(a.applicationId) + '</td><td>' + e(a.fullName || a.name) + '</td><td>' + e(a.mobile) + '</td><td>' + e(a.course) + ' (' + e(a.batchTiming) + ')</td><td><span class="' + pillClass(a.status) + '">' + e(a.status || 'IN_PROCESS') + '</span></td><td style="font-size:0.78rem">' + e(global.SKApi.formatDateTimeIN(a.submittedAt || a.createdAt)) + '</td>' +
                        '<td><div class="adm-row-actions"><button type="button" class="adm-mini-btn" data-adm-detail="' + e(a.applicationId) + '">Details</button><button type="button" class="adm-mini-btn" data-adm-pdf="' + e(a.applicationId) + '">PDF</button><button type="button" class="adm-mini-btn primary" data-adm-status="APPROVED" data-adm-id="' + e(a.applicationId) + '"' + (decided ? ' disabled' : '') + '>Approve</button><button type="button" class="adm-mini-btn danger" data-adm-status="REJECTED" data-adm-id="' + e(a.applicationId) + '"' + (decided ? ' disabled' : '') + '>Reject</button></div></td></tr>';
                    }).join('')
                  : '<tr><td colspan="7" style="text-align:center;color:var(--text-secondary);padding:20px">No admission applications recorded.</td></tr>') +
              '</tbody></table></div>' + renderPaginationHtml(admPg))
            : ('<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Name</th><th>Email / Phone</th><th>Subject &amp; Course</th><th>Status</th><th>Date</th><th>Action</th></tr></thead><tbody>' +
                (enqPg.items.length
                  ? enqPg.items.map(function (qItem) {
                      return '<tr><td><strong>' + e(qItem.name) + '</strong></td><td>' + e(qItem.email) + '<br/><small>' + e(qItem.phone) + '</small></td><td class="adm-cell-wrap">' + e(qItem.subject) + '<br/><small>' + e(qItem.course || '') + '</small></td><td><span class="' + pillClass(qItem.status) + '">' + e(qItem.status) + '</span></td><td>' + e(global.SKApi.formatDateIN(qItem.createdAt)) + '</td>' +
                        '<td><select aria-label="Enquiry status" class="sk-select" style="padding:5px 8px;font-size:0.78rem;width:auto" data-enq-status="' + e(qItem.id) + '"><option value="PENDING"' + (qItem.status === 'PENDING' ? ' selected' : '') + '>PENDING</option><option value="IN_PROGRESS"' + (qItem.status === 'IN_PROGRESS' ? ' selected' : '') + '>IN_PROGRESS</option><option value="RESOLVED"' + (qItem.status === 'RESOLVED' ? ' selected' : '') + '>RESOLVED</option></select></td></tr>';
                    }).join('')
                  : '<tr><td colspan="6" style="text-align:center;color:var(--text-secondary);padding:20px">No enquiries recorded.</td></tr>') +
              '</tbody></table></div>' + renderPaginationHtml(enqPg))) +
        '</div>';
    }

    if (st.section === 'courses') {
      return headHtml +
        '<div class="adm-panel">' +
          '<h2 style="font-size:1rem;font-weight:700;margin-bottom:10px">Create Course</h2>' +
          '<form id="adm-course-form" class="adm-create-grid">' +
            '<input id="adm-cr-title" aria-label="Course Title" name="title" required class="sk-input" placeholder="Course Title *" />' +
            '<input id="adm-cr-cat" aria-label="Course Category" name="category" class="sk-input" value="Web Dev" placeholder="Category" />' +
            '<input id="adm-cr-lvl" aria-label="Course Level" name="level" class="sk-input" value="Beginner" placeholder="Level" />' +
            '<input id="adm-cr-dur" aria-label="Course Duration" name="duration" class="sk-input" value="3 Months" placeholder="Duration" />' +
            '<input id="adm-cr-desc" aria-label="Course Description" name="description" class="sk-input" placeholder="Short description" />' +
            '<button type="submit" class="sk-submit-btn">Add Course</button>' +
          '</form>' +
          '<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Slug</th><th>Title</th><th>Category</th><th>Duration</th><th>Status</th><th>Action</th></tr></thead><tbody>' +
            st.courses.map(function (c) {
              var pubBadge = c.isPublished ? '<span class="adm-pill-ok">Published</span>' : '<span class="adm-pill-warn">Unpublished</span>';
              return '<tr><td style="font-family:var(--font-mono)">' + e(c.slug) + '</td><td>' + e(c.title) + '</td><td>' + e(c.category) + '</td><td>' + e(c.duration) + '</td><td>' + pubBadge + '</td><td><button type="button" class="adm-mini-btn danger" data-del-course="' + e(c.id) + '">Delete</button></td></tr>';
            }).join('') +
          '</tbody></table></div>' +
          '<hr style="margin:22px 0;border:none;border-top:1px solid var(--border)" />' +
          '<h2 style="font-size:1rem;font-weight:700;margin-bottom:10px">Create Subject</h2>' +
          '<form id="adm-subject-form" class="adm-create-grid">' +
            '<input id="adm-sj-name" aria-label="Subject Name" name="name" required class="sk-input" placeholder="Subject Name *" />' +
            '<input id="adm-sj-cat" aria-label="Subject Category" name="category" class="sk-input" value="Programming" placeholder="Category" />' +
            '<input id="adm-sj-desc" aria-label="Subject Summary" name="description" class="sk-input" placeholder="Subject summary" />' +
            '<div class="adm-form-actions"><button type="submit" class="sk-submit-btn">Add Subject</button></div>' +
          '</form>' +
          '<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Slug</th><th>Name</th><th>Category</th><th>Chapters</th><th>Action</th></tr></thead><tbody>' +
            st.subjects.map(function (s) {
              return '<tr><td style="font-family:var(--font-mono)">' + e(s.slug) + '</td><td>' + e(s.name) + '</td><td>' + e(s.category) + '</td><td>' + ((s.topics || []).length) + '</td><td><button type="button" class="adm-mini-btn danger" data-del-subj="' + e(s.id) + '">Delete</button></td></tr>';
            }).join('') +
          '</tbody></table></div>' +
        '</div>';
    }

    if (st.section === 'notes') {
      var curSubj = st.subjects.find(function (s) { return s.slug === st.selectedSubjectSlug; }) || st.subjects[0];
      return headHtml +
        '<div class="adm-panel">' +
          '<h2 style="font-size:1rem;font-weight:700;margin-bottom:10px">Add Chapter Note / Lesson</h2>' +
          '<form id="adm-lesson-form" class="adm-create-grid">' +
            '<select name="subjectSlug" id="adm-note-subj-sel" aria-label="Select Subject" class="sk-select">' +
              st.subjects.map(function (s) { return '<option value="' + e(s.slug) + '"' + (curSubj && curSubj.slug === s.slug ? ' selected' : '') + '>' + e(s.name) + '</option>'; }).join('') +
            '</select>' +
            '<input id="adm-ls-title" aria-label="Chapter Title" name="title" required class="sk-input" placeholder="Chapter Title *" />' +
            '<select id="adm-ls-diff" aria-label="Difficulty" name="difficulty" class="sk-select"><option value="Beginner">Beginner</option><option value="Intermediate">Intermediate</option><option value="Advanced">Advanced</option></select>' +
            '<input id="adm-ls-lang" aria-label="Code language" name="language" class="sk-input" value="javascript" placeholder="Code language" />' +
            '<input id="adm-ls-sum" aria-label="Chapter summary" name="summary" class="sk-input" placeholder="One-line summary" />' +
            '<input id="adm-ls-read" aria-label="Estimated read time" name="readTime" class="sk-input" value="10 min read" placeholder="Read time" />' +
            '<textarea id="adm-ls-md" aria-label="Markdown Content" name="contentMarkdown" required rows="3" class="sk-textarea" style="grid-column:1/-1" placeholder="Markdown content..."></textarea>' +
            '<textarea id="adm-ls-code" aria-label="Code Snapshot" name="codeExample" rows="2" class="sk-textarea" style="grid-column:1/-1;font-family:var(--font-mono)" placeholder="Code example snapshot..."></textarea>' +
            '<div class="adm-form-actions"><button type="submit" class="sk-submit-btn">Publish Lesson Note</button></div>' +
          '</form>' +
          '<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Slug</th><th>Title</th><th>Difficulty</th><th>Actions</th></tr></thead><tbody id="adm-notes-tbody">' +
            renderLessonsRowsHtml(curSubj) +
          '</tbody></table></div>' +
          '<div id="adm-notes-pg">' + renderPaginationHtml(paginateList((curSubj && curSubj.topics) || [], 'notes')) + '</div>' +
        '</div>';
    }

    if (st.section === 'assignments') {
      return headHtml +
        '<div class="adm-panel">' +
          '<h2 style="font-size:1rem;font-weight:700;margin-bottom:10px">Publish Student Assignment</h2>' +
          '<form id="adm-asg-form" class="adm-create-grid">' +
            '<input id="adm-asg-title" aria-label="Assignment Title" name="title" required class="sk-input" placeholder="Assignment Title *" />' +
            '<input id="adm-asg-cat" aria-label="Category" name="category" class="sk-input" value="Programming" placeholder="Category" />' +
            '<select id="adm-asg-diff" aria-label="Difficulty" name="difficulty" class="sk-select"><option value="Beginner">Beginner</option><option value="Intermediate">Intermediate</option><option value="Hard">Hard</option></select>' +
            '<input id="adm-asg-marks" aria-label="Maximum Marks" name="maxMarks" type="number" class="sk-input" value="100" placeholder="Max Marks" />' +
            '<input id="adm-asg-due" aria-label="Due Date" name="dueDate" type="date" class="sk-input" />' +
            '<input id="adm-asg-desc" aria-label="Short Description" name="description" required class="sk-input" placeholder="Short description *" />' +
            '<textarea id="adm-asg-inst" aria-label="Instructions" name="instructions" rows="2" class="sk-textarea" style="grid-column:1/-1" placeholder="Instructions & submission rubric..."></textarea>' +
            '<div class="adm-form-actions"><button type="submit" class="sk-submit-btn">Publish Assignment &amp; Notify Students</button></div>' +
          '</form>' +
          '<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Title</th><th>Category</th><th>Difficulty</th><th>Max Marks</th><th>Action</th></tr></thead><tbody>' +
            (st.assignments.length
              ? st.assignments.map(function (a) {
                  return '<tr><td><strong>' + e(a.title) + '</strong></td><td>' + e(a.category) + '</td><td>' + e(a.difficulty) + '</td><td>' + Number(a.maxMarks || 100) + '</td><td><button type="button" class="adm-mini-btn danger" data-del-asg="' + e(a.id) + '">Delete</button></td></tr>';
                }).join('')
              : '<tr><td colspan="5" style="text-align:center;color:var(--text-secondary);padding:20px">No assignments published yet.</td></tr>') +
          '</tbody></table></div>' +
        '</div>';
    }

    if (st.section === 'announcements') {
      var annPg = paginateList(st.announcements, 'announcements');
      return headHtml +
        '<div class="adm-panel">' +
          '<h2 style="font-size:1rem;font-weight:700;margin-bottom:10px">Publish Global / Local Announcement or Website Recommendation</h2>' +
          '<form id="adm-ann-form" class="adm-create-grid">' +
            '<div class="adm-ann-aud-grid" id="adm-ann-aud-cards">' +
              '<label class="adm-aud-option active" id="adm-aud-opt-global">' +
                '<input type="radio" name="audience" value="GLOBAL" checked />' +
                '<div>' +
                  '<div class="adm-aud-title">Global Announcement</div>' +
                  '<div class="adm-aud-desc">Visible to all registered website users (general users, newly registered accounts, and SK Classes students). Use for website updates, recommendations, and public notices.</div>' +
                '</div>' +
              '</label>' +
              '<label class="adm-aud-option" id="adm-aud-opt-local">' +
                '<input type="radio" name="audience" value="LOCAL_STUDENTS" />' +
                '<div>' +
                  '<div class="adm-aud-title">Local Announcement — SK Classes Students Only</div>' +
                  '<div class="adm-aud-desc">Visible exclusively to official registered SK Classes student accounts (SKS-####-YYYY). Hidden from general website users.</div>' +
                '</div>' +
              '</label>' +
            '</div>' +
            '<div class="adm-aud-preview" id="adm-ann-aud-preview">' +
              '<strong>Audience Preview:</strong> This <span id="adm-pv-type">Admin Announcement</span> will be delivered to <strong>All Registered Website Users (Global — General Users + SK Classes Students)</strong>.' +
            '</div>' +
            '<input id="adm-ann-title" aria-label="Announcement Title" name="title" required minlength="3" maxlength="255" class="sk-input" placeholder="Title *" />' +
            '<select id="adm-ann-type" aria-label="Notification Type" name="type" class="sk-select">' +
              '<option value="ANNOUNCEMENT">Admin Announcement</option>' +
              '<option value="WEBSITE_RECOMMENDATION">Website Recommendation</option>' +
            '</select>' +
            '<select id="adm-ann-pri" aria-label="Priority" name="priority" class="sk-select">' +
              '<option value="NORMAL">NORMAL</option>' +
              '<option value="IMPORTANT">IMPORTANT</option>' +
              '<option value="URGENT">URGENT</option>' +
            '</select>' +
            '<textarea id="adm-ann-msg" aria-label="Announcement Message" name="message" required minlength="5" rows="2" class="sk-textarea" style="grid-column:1/-1" placeholder="Announcement or website recommendation details..."></textarea>' +
            '<div style="grid-column:1/-1;display:flex;justify-content:flex-end"><button type="submit" class="sk-submit-btn" style="max-width:260px">Publish to Selected Audience</button></div>' +
          '</form>' +
          '<div class="adm-table-wrap"><table class="adm-table adm-ann-table"><thead><tr><th>Title</th><th>Type</th><th>Audience</th><th>Priority</th><th>Status</th><th>Reads</th><th>Published</th><th>Actions</th></tr></thead><tbody>' +
            (annPg.items.length
              ? annPg.items.map(function (an) {
                  var isGlobal = an.audience === 'GLOBAL';
                  var isRec = an.type === 'WEBSITE_RECOMMENDATION';
                  var active = an.isActive !== false;
                  return '<tr>' +
                    '<td class="adm-cell-wrap"><strong>' + e(an.title) + '</strong><div style="font-size:0.78rem;color:var(--text-secondary);margin-top:2px">' + e(an.message) + '</div></td>' +
                    '<td><span class="' + (isRec ? 'adm-pill-danger' : 'adm-pill-info') + '">' + (isRec ? 'Recommendation' : 'Announcement') + '</span></td>' +
                    '<td><span class="' + (isGlobal ? 'adm-pill-ok' : 'adm-pill-warn') + '">' + (isGlobal ? 'Global Users' : 'SK Classes Students') + '</span></td>' +
                    '<td><span class="' + pillClass(an.priority === 'URGENT' ? 'REJECTED' : 'IN_PROGRESS') + '">' + e(an.priority) + '</span></td>' +
                    '<td><span class="' + (active ? 'adm-pill-ok' : 'adm-pill-danger') + '">' + (active ? 'Active' : 'Inactive') + '</span></td>' +
                    '<td>' + Number(an.readCount || 0) + '</td>' +
                    '<td style="font-size:0.77rem">' +
                      '<div>' + e(global.SKApi.formatDateTimeIN(an.createdAt)) + '</div>' +
                      (an.updatedAt && an.updatedAt !== an.createdAt ? '<div style="font-size:0.7rem;color:var(--text-secondary)">Updated: ' + e(global.SKApi.formatDateTimeIN(an.updatedAt)) + '</div>' : '') +
                    '</td>' +
                    '<td><div class="adm-row-actions">' +
                      '<button type="button" class="adm-mini-btn primary" data-edit-ann="' + e(an.id) + '">Edit</button>' +
                      '<button type="button" class="adm-mini-btn" data-toggle-ann="' + e(an.id) + '" data-next-active="' + (active ? '0' : '1') + '">' + (active ? 'Deactivate' : 'Activate') + '</button>' +
                      '<button type="button" class="adm-mini-btn danger" data-del-ann="' + e(an.id) + '">Delete</button>' +
                    '</div></td>' +
                  '</tr>';
                }).join('')
              : '<tr><td colspan="8" style="text-align:center;color:var(--text-secondary);padding:20px">No announcements published yet.</td></tr>') +
          '</tbody></table></div>' +
          renderPaginationHtml(annPg) +
        '</div>';
    }

    if (st.section === 'users') {
      var curAdmin = global.SKAuth.getState().user;
      var curAdminId = curAdmin ? curAdmin.id : '';
      var usersPg = paginateList(st.allUsers, 'users');
      return headHtml +
        '<div class="adm-panel">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px">' +
            '<div><h2 style="font-size:1rem;font-weight:700">All Users &amp; Role Management (' + st.allUsers.length + ')</h2>' +
            '<p style="font-size:0.8rem;color:var(--text-secondary);margin-top:2px">Granting or revoking Administrator access requires explicit confirmation and 6-digit Email OTP verification sent to the target user.</p></div>' +
          '</div>' +
          '<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Registration ID</th><th>Student ID</th><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Role Control</th></tr></thead><tbody>' +
            (usersPg.items.length
              ? usersPg.items.map(function (u) {
                  var isProtected = isProtectedSuperAdmin(u);
                  var isSelf = curAdminId && u.id === curAdminId;
                  var ctrlHtml = '';
                  if (isProtected) {
                    ctrlHtml = '<span class="adm-pill-info" title="Primary Super Admin (Protected)">Super Admin (Protected)</span>';
                  } else if (u.role === 'ADMIN') {
                    ctrlHtml = isSelf
                      ? '<span style="font-size:0.76rem;color:var(--text-secondary)">Current Admin Session</span>'
                      : '<button type="button" class="adm-mini-btn danger" data-role-action="REVOKE_ADMIN" data-role-uid="' + e(u.id) + '">Remove Admin</button>';
                  } else {
                    ctrlHtml = '<button type="button" class="adm-mini-btn primary" data-role-action="GRANT_ADMIN" data-role-uid="' + e(u.id) + '">Grant Admin</button>';
                  }
                  var stuCol = u.role === 'ADMIN' ? (u.adminUserId || u.studentId) : (u.officialStudentId || '-');
                  return '<tr><td style="font-family:var(--font-mono)">' + e(u.registrationId || '-') + '</td><td style="font-family:var(--font-mono)">' + e(stuCol) + '</td><td>' + e(u.name) + '</td><td>' + e(u.email) + '</td><td><span class="' + (u.role === 'ADMIN' ? 'adm-pill-warn' : 'adm-pill-info') + '">' + e(u.role) + '</span></td><td><span class="' + pillClass(u.status) + '">' + e(u.status) + '</span></td>' +
                    '<td>' + ctrlHtml + '</td></tr>';
                }).join('')
              : '<tr><td colspan="7" style="text-align:center;color:var(--text-secondary);padding:20px">No user records available.</td></tr>') +
          '</tbody></table></div>' +
          renderPaginationHtml(usersPg) +
        '</div>';
    }

    if (st.section === 'reports') {
      return headHtml +
        '<div class="adm-panel">' +
          '<h2 style="font-size:1rem;font-weight:700;margin-bottom:12px">CSV Reports &amp; Data Export</h2>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">' +
            '<div class="adm-stat-card"><strong>Official Students CSV</strong><p style="font-size:0.8rem;color:var(--text-secondary);margin:6px 0 12px">' + st.officialStudents.length + ' official student rows</p><button type="button" class="adm-mini-btn primary" id="adm-csv-stu">Download CSV</button></div>' +
            '<div class="adm-stat-card"><strong>Self Registrations CSV</strong><p style="font-size:0.8rem;color:var(--text-secondary);margin:6px 0 12px">' + st.registrations.length + ' registration rows</p><button type="button" class="adm-mini-btn primary" id="adm-csv-reg">Download CSV</button></div>' +
            '<div class="adm-stat-card"><strong>Admissions CSV</strong><p style="font-size:0.8rem;color:var(--text-secondary);margin:6px 0 12px">' + st.admissions.length + ' application rows</p><button type="button" class="adm-mini-btn primary" id="adm-csv-adm">Download CSV</button></div>' +
            '<div class="adm-stat-card"><strong>Contact Enquiries CSV</strong><p style="font-size:0.8rem;color:var(--text-secondary);margin:6px 0 12px">' + st.enquiries.length + ' contact rows</p><button type="button" class="adm-mini-btn primary" id="adm-csv-enq">Download CSV</button></div>' +
          '</div>' +
        '</div>';
    }

    if (st.section === 'settings') {
      return headHtml +
        '<div class="adm-panel">' +
          '<h2 style="font-size:1rem;font-weight:700;margin-bottom:12px">Institute &amp; System Status</h2>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px">' +
            '<div class="adm-stat-card"><small style="color:var(--text-secondary)">Institute</small><br/><strong>SK Classes &bull; Key of Success</strong></div>' +
            '<div class="adm-stat-card"><small style="color:var(--text-secondary)">Campus Location</small><br/><strong>Panvel, Navi Mumbai 410206</strong></div>' +
            '<div class="adm-stat-card"><small style="color:var(--text-secondary)">Database Status</small><br/><strong id="adm-health-status">Checking availability...</strong></div>' +
            '<div class="adm-stat-card"><small style="color:var(--text-secondary)">Official Domain</small><br/><strong>skclasses.in</strong></div>' +
          '</div>' +
        '</div>';
    }

    return headHtml +
      '<div class="adm-panel">' +
        '<h2 style="font-size:1rem;font-weight:700;margin-bottom:8px">Change Administrator Password</h2>' +
        '<p style="font-size:0.85rem;color:var(--text-secondary);margin-bottom:14px">Password requires minimum 8 characters including uppercase, lowercase, and a number.</p>' +
        '<form id="adm-pw-form" style="max-width:420px;display:flex;flex-direction:column;gap:12px">' +
          '<input id="adm-pw-cur" aria-label="Current Admin Password" name="currentPassword" type="password" required autocomplete="current-password" class="sk-input" placeholder="Current Admin Password *" />' +
          '<input id="adm-pw-new" aria-label="New Strong Password" name="newPassword" type="password" required minlength="8" autocomplete="new-password" class="sk-input" placeholder="New Strong Password *" />' +
          '<input id="adm-pw-conf" aria-label="Confirm New Password" name="confirmPassword" type="password" required minlength="8" autocomplete="new-password" class="sk-input" placeholder="Confirm New Password *" />' +
          '<button type="submit" class="sk-submit-btn">Update Admin Password</button>' +
        '</form>' +
      '</div>';
  }

  function updateSidebarActiveState() {
    document.querySelectorAll('[data-adm-sec]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-adm-sec') === st.section);
    });
  }

  function renderContentOnly() {
    var contentMount = document.getElementById('adm-content-mount');
    if (!contentMount) return;
    if (core.state.chartInstance && st.section !== 'dashboard') {
      core.state.chartInstance.destroy();
      core.state.chartInstance = null;
    }
    contentMount.innerHTML = buildSectionHtml();
    updateSidebarActiveState();
    bindContentEvents();
  }

  function renderAdminShell() {
    var root = document.getElementById('admin-root');
    var user = global.SKAuth.getState().user;
    if (!user || user.role !== 'ADMIN') {
      layoutMounted = false;
      root.innerHTML =
        '<div class="adm-panel" style="max-width:520px;margin:40px auto;text-align:center">' +
          '<h1 style="font-size:1.35rem;font-weight:700;margin-bottom:8px">Admin Authorization Required</h1>' +
          '<p style="color:var(--text-secondary);font-size:0.9rem;margin-bottom:18px">Sign in with your verified SK Classes Administrator account to access the control console.</p>' +
          '<a href="/auth/login?mode=admin&redirect=/admin" class="sk-submit-btn">Open Admin Login</a>' +
        '</div>';
      return;
    }

    if (!layoutMounted) {
      root.innerHTML =
        '<div class="adm-layout adm-shell">' +
          '<aside class="adm-sidebar">' +
            '<div class="adm-side-brand">' +
              '<img src="/logo.svg" alt="SK" width="28" height="28" />' +
              '<div><div style="font-weight:700;font-size:0.94rem">SK Classes Admin</div><div style="font-size:0.72rem;color:var(--accent);font-family:var(--font-mono)">' + e(user.studentId) + '</div></div>' +
            '</div>' +
            '<nav class="adm-side-nav" aria-label="Admin sections">' +
              SECTIONS.map(function (s) {
                return '<button type="button" class="adm-nav-btn ' + (st.section === s.id ? 'active' : '') + '" data-adm-sec="' + s.id + '">' + e(s.label) + '</button>';
              }).join('') +
            '</nav>' +
            '<div style="border-top:1px solid var(--border);padding-top:12px;display:flex;flex-direction:column;gap:8px">' +
              '<button type="button" id="adm-refresh-all" class="adm-mini-btn adm-refresh-btn">Refresh Data</button>' +
              '<a href="/portfolio" class="adm-mini-btn adm-refresh-btn">SK Community Directory</a>' +
            '</div>' +
          '</aside>' +
          '<div class="adm-content-col" id="adm-content-mount"></div>' +
        '</div>';
      layoutMounted = true;
      bindSidebarEvents();
    }

    renderContentOnly();
  }

  function bindSidebarEvents() {
    document.querySelectorAll('[data-adm-sec]').forEach(function (btn) {
      btn.onclick = function () {
        var nextSec = btn.getAttribute('data-adm-sec');
        if (nextSec && nextSec !== st.section) {
          st.section = nextSec;
          renderContentOnly();
        }
      };
    });

    var refBtn = document.getElementById('adm-refresh-all');
    if (refBtn) {
      refBtn.onclick = async function () {
        if (refBtn.disabled) return;
        refBtn.disabled = true;
        refBtn.textContent = 'Refreshing...';
        await core.refreshAll();
        refBtn.disabled = false;
        refBtn.textContent = 'Refresh Data';
        renderContentOnly();
      };
    }
  }

  function bindRowActionDelegation() {
    document.querySelectorAll('[data-edit-stu]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-edit-stu');
        var stu = st.allUsers.find(function (u) { return u.id === id; });
        if (!stu) return;
        var isOfficialStu = Boolean(stu.isOfficialStudent || stu.officialStudentId);
        var hasLegacyCourse = Boolean(stu.course && !findPublishedCourseMatch(stu.course));
        core.openAdminModal(
          '<h3 class="sk-modal-title">Edit Student (' + e(stu.officialStudentId || stu.registrationId || stu.studentId) + ')</h3>' +
          '<p style="font-size:0.8rem;color:var(--text-secondary);margin-top:4px">Registration ID: <code style="font-family:var(--font-mono)">' + e(stu.registrationId || '-') + '</code> &bull; Student ID: <code style="font-family:var(--font-mono)">' + e(stu.officialStudentId || '-') + '</code></p>' +
          (hasLegacyCourse ? '<p style="font-size:0.78rem;color:#b45309;margin-top:4px">Current saved course (<strong>' + e(stu.course) + '</strong>) is not in published courses. Please select a published course before saving.</p>' : '') +
          '<form id="adm-modal-stu-form" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px">' +
            '<input aria-label="Full Name" name="name" required class="sk-input" value="' + e(stu.name) + '" placeholder="Name" />' +
            '<input aria-label="Email Address" name="email" type="email" required class="sk-input" value="' + e(stu.email) + '" placeholder="Email" />' +
            '<input aria-label="Phone" name="phone" class="sk-input" value="' + e(stu.phone || '') + '" placeholder="Phone" />' +
            '<input aria-label="City" name="city" class="sk-input" value="' + e(stu.city || '') + '" placeholder="City" />' +
            '<select aria-label="Course" name="course"' + (isOfficialStu ? ' required' : '') + ' class="sk-select">' +
              renderCourseOptionsHtml(isOfficialStu ? (stu.course || '') : '', true, isOfficialStu ? '-- Select Published Course * --' : '-- Not Assigned --') +
            '</select>' +
            '<select aria-label="Batch Timing" name="batchTiming" class="sk-select"><option value="Morning"' + (stu.batchTiming === 'Morning' ? ' selected' : '') + '>Morning</option><option value="Afternoon"' + (stu.batchTiming === 'Afternoon' ? ' selected' : '') + '>Afternoon</option><option value="Evening"' + ((stu.batchTiming || 'Evening') === 'Evening' ? ' selected' : '') + '>Evening</option><option value="Weekend"' + (stu.batchTiming === 'Weekend' ? ' selected' : '') + '>Weekend</option></select>' +
            '<select aria-label="Account Status" name="status" class="sk-select" style="grid-column:1/-1"><option value="ACTIVE"' + (stu.status === 'ACTIVE' ? ' selected' : '') + '>ACTIVE</option><option value="INACTIVE"' + (stu.status === 'INACTIVE' ? ' selected' : '') + '>INACTIVE</option><option value="SUSPENDED"' + (stu.status === 'SUSPENDED' ? ' selected' : '') + '>SUSPENDED</option></select>' +
            '<div style="grid-column:1/-1;display:flex;justify-content:flex-end;gap:8px;margin-top:6px"><button type="button" class="adm-mini-btn" id="adm-modal-x">Cancel</button><button type="submit" class="sk-submit-btn">Save</button></div>' +
          '</form>'
        );
        document.getElementById('adm-modal-x').onclick = function () { core.openAdminModal(''); };
        document.getElementById('adm-modal-stu-form').onsubmit = async function (ev) {
          ev.preventDefault();
          var fd = new FormData(ev.target);
          try {
            await global.SKApi.apiFetch('/api/auth/admin/students/' + encodeURIComponent(id), {
              method: 'PATCH',
              body: JSON.stringify(Object.fromEntries(fd.entries())),
            });
            core.openAdminModal('');
            global.SKToast.success('Student updated!');
            await core.refreshAll();
            renderContentOnly();
          } catch (err) {
            global.SKToast.error(err && err.message ? err.message : 'Update failed.');
          }
        };
      };
    });

    document.querySelectorAll('[data-del-stu]').forEach(function (btn) {
      btn.onclick = async function () {
        var id = btn.getAttribute('data-del-stu');
        if (!global.confirm('Delete this student account permanently?')) return;
        btn.disabled = true;
        try {
          await global.SKApi.apiFetch('/api/auth/admin/students/' + encodeURIComponent(id), { method: 'DELETE' });
          global.SKToast.success('Student deleted.');
          await core.refreshAll();
          renderContentOnly();
        } catch (err) {
          btn.disabled = false;
          global.SKToast.error(err && err.message ? err.message : 'Delete failed.');
        }
      };
    });

    document.querySelectorAll('[data-promote-stu]').forEach(function (btn) {
      btn.onclick = function () {
        var uid = btn.getAttribute('data-promote-stu');
        var reg = st.allUsers.find(function (u) { return u.id === uid; });
        if (!reg) return;
        core.openAdminModal(
          '<h3 class="sk-modal-title">Register ' + e(reg.name) + ' as Official Student</h3>' +
          '<p style="font-size:0.82rem;color:var(--text-secondary);margin-top:4px">Registration ID: <code style="font-family:var(--font-mono);font-weight:700">' + e(reg.registrationId || reg.studentId) + '</code> &bull; Generates permanent <code style="font-family:var(--font-mono)">SKS-000-000</code></p>' +
          '<form id="adm-promote-form" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px">' +
            '<input aria-label="Full Name" name="name" required class="sk-input" value="' + e(reg.name) + '" placeholder="Full Name" />' +
            '<input aria-label="Email" name="email" type="email" required readonly class="sk-input" value="' + e(reg.email) + '" />' +
            '<input aria-label="Mobile" name="phone" class="sk-input" value="' + e(reg.phone || '') + '" placeholder="Mobile" />' +
            '<select aria-label="Course" name="course" required class="sk-select">' + renderCourseOptionsHtml('', true) + '</select>' +
            '<select aria-label="Batch Timing" name="batchTiming" class="sk-select"><option value="Morning">Morning</option><option value="Afternoon">Afternoon</option><option value="Evening" selected>Evening</option><option value="Weekend">Weekend</option></select>' +
            '<input aria-label="City" name="city" class="sk-input" value="' + e(reg.city || 'Panvel') + '" placeholder="City" />' +
            '<div style="grid-column:1/-1;display:flex;justify-content:flex-end;gap:8px;margin-top:6px"><button type="button" class="adm-mini-btn" id="adm-modal-x">Cancel</button><button type="submit" class="sk-submit-btn">Register Student &amp; Assign SKS ID</button></div>' +
          '</form>'
        );
        document.getElementById('adm-modal-x').onclick = function () { core.openAdminModal(''); };
        document.getElementById('adm-promote-form').onsubmit = async function (ev) {
          ev.preventDefault();
          var fd = new FormData(ev.target);
          var payload = Object.assign({ userId: reg.id }, Object.fromEntries(fd.entries()));
          try {
            var res = await global.SKApi.apiFetch('/api/auth/admin/students', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            core.openAdminModal('');
            global.SKToast.success('Assigned Student ID ' + ((res.student && res.student.officialStudentId) || 'SKS-000-000') + '!');
            await core.refreshAll();
            renderContentOnly();
          } catch (err) {
            global.SKToast.error(err && err.message ? err.message : 'Student registration failed.');
          }
        };
      };
    });

    document.querySelectorAll('[data-edit-lesson]').forEach(function (btn) {
      btn.onclick = async function () {
        var lid = btn.getAttribute('data-edit-lesson');
        var subjSlug = btn.getAttribute('data-edit-subj');
        var topicSlug = btn.getAttribute('data-edit-slug');
        try {
          var detail = await global.SKApi.apiFetch('/api/notes/subjects/' + encodeURIComponent(subjSlug) + '/' + encodeURIComponent(topicSlug));
          var tp = detail && detail.topic;
          if (!tp) return;
          core.openAdminModal(
            '<h3 class="sk-modal-title">Edit Lesson Note (' + e(tp.slug) + ')</h3>' +
            '<form id="adm-modal-lesson-form" style="display:flex;flex-direction:column;gap:10px;margin-top:12px">' +
              '<input aria-label="Lesson Title" name="title" required class="sk-input" value="' + e(tp.title) + '" placeholder="Title" />' +
              '<select aria-label="Difficulty" name="difficulty" class="sk-select"><option value="Beginner"' + (tp.difficulty === 'Beginner' ? ' selected' : '') + '>Beginner</option><option value="Intermediate"' + (tp.difficulty === 'Intermediate' ? ' selected' : '') + '>Intermediate</option><option value="Advanced"' + (tp.difficulty === 'Advanced' ? ' selected' : '') + '>Advanced</option></select>' +
              '<input aria-label="Summary" name="summary" class="sk-input" value="' + e(tp.summary || '') + '" placeholder="Summary" />' +
              '<textarea aria-label="Markdown Content" name="contentMarkdown" rows="5" required class="sk-textarea">' + e(tp.contentMarkdown || '') + '</textarea>' +
              '<textarea aria-label="Code Example" name="codeExample" rows="3" class="sk-textarea" style="font-family:var(--font-mono)">' + e(tp.codeExample || '') + '</textarea>' +
              '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px"><button type="button" class="adm-mini-btn" id="adm-modal-x">Cancel</button><button type="submit" class="sk-submit-btn">Save Lesson</button></div>' +
            '</form>'
          );
          document.getElementById('adm-modal-x').onclick = function () { core.openAdminModal(''); };
          document.getElementById('adm-modal-lesson-form').onsubmit = async function (ev) {
            ev.preventDefault();
            var fd = new FormData(ev.target);
            try {
              await global.SKApi.apiFetch('/api/notes/admin/lessons/' + encodeURIComponent(lid), {
                method: 'PATCH',
                body: JSON.stringify(Object.fromEntries(fd.entries())),
              });
              core.openAdminModal('');
              global.SKToast.success('Lesson updated!');
              await core.refreshAll();
              renderContentOnly();
            } catch (err) {
              global.SKToast.error(err && err.message ? err.message : 'Lesson update failed.');
            }
          };
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Could not load lesson details.');
        }
      };
    });

    document.querySelectorAll('[data-del-lesson]').forEach(function (btn) {
      btn.onclick = async function () {
        var id = btn.getAttribute('data-del-lesson');
        btn.disabled = true;
        try {
          await global.SKApi.apiFetch('/api/notes/admin/lessons/' + encodeURIComponent(id), { method: 'DELETE' });
          global.SKToast.success('Lesson deleted.');
          await core.refreshAll();
          renderContentOnly();
        } catch (err) {
          btn.disabled = false;
          global.SKToast.error(err && err.message ? err.message : 'Delete failed.');
        }
      };
    });
  }

  function bindContentEvents() {
    if (st.section === 'dashboard') {
      var canvas = document.getElementById('adm-monthly-canvas');
      if (canvas && st.dashboard && st.dashboard.monthly) {
        core.renderMonthlyChart(canvas, st.dashboard.monthly);
      }
    }

    if (st.section === 'settings') {
      var hEl = document.getElementById('adm-health-status');
      global.fetch('/readyz').then(function (r) { return r.json(); }).then(function (d) {
        if (hEl) hEl.textContent = d && d.ready ? 'Connected & Operational' : 'Unavailable';
      }).catch(function () {
        if (hEl) hEl.textContent = 'Unavailable';
      });
    }

    var stuSearch = document.getElementById('adm-stu-search');
    if (stuSearch) {
      stuSearch.oninput = function () {
        st.stuSearch = stuSearch.value;
        st.pages.students = 1;
        var filtered = getFilteredStudents();
        var tb = document.getElementById('adm-stu-tbody');
        var cnt = document.getElementById('adm-stu-count');
        var pgEl = document.getElementById('adm-stu-pg');
        if (tb) tb.innerHTML = renderStudentsRowsHtml(filtered);
        if (cnt) cnt.textContent = String(filtered.length);
        if (pgEl) pgEl.innerHTML = renderPaginationHtml(paginateList(filtered, 'students'));
        bindPaginationButtons();
        bindRowActionDelegation();
      };
    }

    var regSearch = document.getElementById('adm-reg-search');
    var regStatus = document.getElementById('adm-reg-status');
    var updateRegsTable = function () {
      st.pages.registrations = 1;
      var filtered = getFilteredRegistrations();
      var tb = document.getElementById('adm-reg-tbody');
      var cnt = document.getElementById('adm-reg-count');
      var pgEl = document.getElementById('adm-reg-pg');
      if (tb) tb.innerHTML = renderRegistrationsRowsHtml(filtered);
      if (cnt) cnt.textContent = String(filtered.length);
      if (pgEl) pgEl.innerHTML = renderPaginationHtml(paginateList(filtered, 'registrations'));
      bindPaginationButtons();
      bindRowActionDelegation();
    };
    if (regSearch) {
      regSearch.oninput = function () { st.regSearch = regSearch.value; updateRegsTable(); };
    }
    if (regStatus) {
      regStatus.onchange = function () { st.regStatus = regStatus.value; updateRegsTable(); };
    }

    var nsUserSearch = document.getElementById('adm-ns-user-search');
    var nsUserSel = document.getElementById('adm-ns-user');
    var nsUserPreview = document.getElementById('adm-ns-user-preview');
    var nsSubmitBtn = document.getElementById('adm-ns-submit-btn');
    var refreshNsUserSelector = function () {
      var listU = getEligibleUsersForStudentReg();
      if (nsUserSel) {
        if (!listU.length) {
          nsUserSel.innerHTML = '<option value="">No matching unregistered users found</option>';
          st.nsSelectedUserId = '';
        } else {
          if (!listU.some(function (u) { return u.id === st.nsSelectedUserId; })) {
            st.nsSelectedUserId = '';
          }
          nsUserSel.innerHTML =
            '<option value="">-- Select Registered User (' + listU.length + ' eligible) * --</option>' +
            listU.map(function (u) {
              var regLbl = u.registrationId || u.studentId || '-';
              return '<option value="' + e(u.id) + '"' + (st.nsSelectedUserId === u.id ? ' selected' : '') + '>' +
                e(u.name) + ' — ' + e(u.email) + ' (' + e(regLbl) + ')' +
              '</option>';
            }).join('');
        }
      }
      if (nsSubmitBtn) nsSubmitBtn.disabled = !listU.length || !getPublishedCourses().length;
      if (nsUserPreview) {
        var matchedU = listU.find(function (u) { return u.id === st.nsSelectedUserId; }) || null;
        nsUserPreview.innerHTML = renderSelectedUserPreviewHtml(matchedU);
      }
    };
    if (nsUserSearch) {
      nsUserSearch.oninput = function () {
        st.nsUserSearch = nsUserSearch.value;
        refreshNsUserSelector();
      };
    }
    if (nsUserSel) {
      nsUserSel.onchange = function () {
        st.nsSelectedUserId = nsUserSel.value;
        if (nsUserPreview) {
          var matchedU = (st.allUsers || []).find(function (u) { return u.id === st.nsSelectedUserId; }) || null;
          nsUserPreview.innerHTML = renderSelectedUserPreviewHtml(matchedU);
        }
      };
    }

    var createStu = document.getElementById('adm-create-stu-form');
    if (createStu) {
      createStu.onsubmit = async function (ev) {
        ev.preventDefault();
        var submitBtn = createStu.querySelector('[type="submit"]');
        if (submitBtn && submitBtn.disabled) return;
        var fd = new FormData(createStu);
        var payload = Object.fromEntries(fd.entries());
        if (!String(payload.userId || '').trim()) {
          return global.SKToast.error('Please select a registered user first.');
        }
        if (!String(payload.course || '').trim()) {
          return global.SKToast.error('Please select a course for the student.');
        }
        if (submitBtn) submitBtn.disabled = true;
        try {
          var createdRes = await global.SKApi.apiFetch('/api/auth/admin/students', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          st.nsSelectedUserId = '';
          st.nsUserSearch = '';
          var assignedSid = (createdRes && createdRes.student && createdRes.student.officialStudentId) || 'SKS-000-000';
          global.SKToast.success('Registered student! Assigned Student ID: ' + assignedSid);
          await core.refreshAll();
          renderContentOnly();
        } catch (err) {
          if (submitBtn) submitBtn.disabled = false;
          global.SKToast.error(err && err.message ? err.message : 'Student registration failed.');
        }
      };
    }

    document.querySelectorAll('[data-enq-tab]').forEach(function (btn) {
      btn.onclick = function () {
        st.enqTab = btn.getAttribute('data-enq-tab');
        renderContentOnly();
      };
    });

    document.querySelectorAll('[data-adm-detail]').forEach(function (btn) {
      btn.onclick = function () {
        var appId = btn.getAttribute('data-adm-detail');
        var rec = st.admissions.find(function (a) { return a.applicationId === appId; });
        if (!rec) return;
        core.openAdminModal(
          '<h3 class="sk-modal-title">Admission Application (' + e(rec.applicationId) + ')</h3>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;font-size:0.84rem">' +
            '<div><strong>Name:</strong> ' + e(rec.fullName || rec.name) + '</div>' +
            '<div><strong>Father:</strong> ' + e(rec.fatherName || '-') + '</div>' +
            '<div><strong>Mobile:</strong> ' + e(rec.mobile) + '</div>' +
            '<div><strong>Email:</strong> ' + e(rec.email) + '</div>' +
            '<div><strong>Course:</strong> ' + e(rec.course) + '</div>' +
            '<div><strong>Batch:</strong> ' + e(rec.batchTiming) + '</div>' +
            '<div><strong>Status:</strong> <span class="' + pillClass(rec.status) + '">' + e(rec.status || 'IN_PROCESS') + '</span></div>' +
            '<div><strong>Submitted:</strong> ' + e(global.SKApi.formatDateTimeIN(rec.submittedAt || rec.createdAt)) + '</div>' +
            (rec.decidedAt ? '<div><strong>Decided At:</strong> ' + e(global.SKApi.formatDateTimeIN(rec.decidedAt)) + '</div>' : '') +
            (rec.decidedBy ? '<div><strong>Reviewed By:</strong> ' + e(rec.decidedBy) + '</div>' : '') +
            '<div style="grid-column:1/-1"><strong>Address:</strong> ' + e([rec.address, rec.city, rec.state, rec.pincode].filter(Boolean).join(', ')) + '</div>' +
          '</div>' +
          '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" class="adm-mini-btn" id="adm-modal-x">Close</button></div>'
        );
        document.getElementById('adm-modal-x').onclick = function () { core.openAdminModal(''); };
      };
    });

    document.querySelectorAll('[data-adm-pdf]').forEach(function (btn) {
      btn.onclick = function () {
        var appId = btn.getAttribute('data-adm-pdf');
        var rec = st.admissions.find(function (a) { return a.applicationId === appId; });
        if (rec) global.SKPdf.generateAdmissionPDF(rec);
      };
    });

    async function submitAdmissionDecision(appId, nextStatus, reason, triggerBtn) {
      if (triggerBtn) triggerBtn.disabled = true;
      try {
        var bodyPayload = { status: nextStatus };
        if (nextStatus === 'REJECTED' && reason) {
          bodyPayload.reason = reason;
        }
        await global.SKApi.apiFetch('/api/admission/admin/' + encodeURIComponent(appId) + '/status', {
          method: 'PATCH',
          body: JSON.stringify(bodyPayload),
        });
        global.SKToast.success('Admission ' + appId + ' updated to ' + nextStatus);
        await core.refreshAll();
        renderContentOnly();
      } catch (err) {
        if (triggerBtn) triggerBtn.disabled = false;
        global.SKToast.error(err && err.message ? err.message : 'Status update failed.');
      }
    }

    document.querySelectorAll('[data-adm-status]').forEach(function (btn) {
      btn.onclick = async function () {
        if (btn.disabled) return;
        var appId = btn.getAttribute('data-adm-id');
        var nextStatus = btn.getAttribute('data-adm-status');
        if (nextStatus === 'APPROVED') {
          await submitAdmissionDecision(appId, nextStatus, '', btn);
          return;
        }

        core.openAdminModal(
          '<h3 class="sk-modal-title">Reject Admission Enquiry (' + e(appId) + ')</h3>' +
          '<p style="font-size:0.84rem;color:var(--text-secondary);margin-top:6px">Confirm rejection of this Join Us enquiry. An in-app status notification will be sent to the applicant.</p>' +
          '<form id="adm-reject-form" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">' +
            '<label for="adm-reject-reason" style="font-size:0.82rem;font-weight:600;color:#202124">Rejection Reason (Optional)</label>' +
            '<textarea id="adm-reject-reason" name="reason" rows="3" maxlength="300" class="sk-textarea" placeholder="Explain briefly why the application was rejected (included in applicant notification if entered)..."></textarea>' +
            '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">' +
              '<button type="button" class="adm-mini-btn" id="adm-modal-x">Cancel</button>' +
              '<button type="submit" class="adm-mini-btn danger" id="adm-reject-confirm">Confirm Reject</button>' +
            '</div>' +
          '</form>'
        );
        document.getElementById('adm-modal-x').onclick = function () { core.openAdminModal(''); };
        document.getElementById('adm-reject-form').onsubmit = async function (ev) {
          ev.preventDefault();
          var confirmBtn = document.getElementById('adm-reject-confirm');
          var reasonVal = String(document.getElementById('adm-reject-reason').value || '').trim();
          core.openAdminModal('');
          await submitAdmissionDecision(appId, 'REJECTED', reasonVal, confirmBtn || btn);
        };
      };
    });

    document.querySelectorAll('[data-enq-status]').forEach(function (sel) {
      sel.onchange = async function () {
        var eid = sel.getAttribute('data-enq-status');
        sel.disabled = true;
        try {
          await global.SKApi.apiFetch('/api/enquiry/admin/' + encodeURIComponent(eid) + '/status', {
            method: 'PATCH',
            body: JSON.stringify({ status: sel.value }),
          });
          global.SKToast.success('Enquiry status updated.');
          await core.refreshAll();
          renderContentOnly();
        } catch (err) {
          sel.disabled = false;
          global.SKToast.error(err && err.message ? err.message : 'Update failed.');
        }
      };
    });

    var bindCreateDelete = function (formId, url, delAttr, delPrefix, doneMsg) {
      var form = document.getElementById(formId);
      if (form) {
        form.onsubmit = async function (ev) {
          ev.preventDefault();
          var submitBtn = form.querySelector('[type="submit"]');
          if (submitBtn && submitBtn.disabled) return;
          if (submitBtn) submitBtn.disabled = true;
          var fd = new FormData(form);
          try {
            await global.SKApi.apiFetch(url, { method: 'POST', body: JSON.stringify(Object.fromEntries(fd.entries())) });
            global.SKToast.success(doneMsg);
            await core.refreshAll();
            renderContentOnly();
          } catch (err) {
            if (submitBtn) submitBtn.disabled = false;
            global.SKToast.error(err && err.message ? err.message : 'Operation failed.');
          }
        };
      }
      if (delAttr) {
        document.querySelectorAll('[' + delAttr + ']').forEach(function (btn) {
          btn.onclick = async function () {
            var id = btn.getAttribute(delAttr);
            btn.disabled = true;
            try {
              await global.SKApi.apiFetch(delPrefix + encodeURIComponent(id), { method: 'DELETE' });
              global.SKToast.success('Deleted cleanly.');
              await core.refreshAll();
              renderContentOnly();
            } catch (err) {
              btn.disabled = false;
              global.SKToast.error(err && err.message ? err.message : 'Delete failed.');
            }
          };
        });
      }
    };

    bindCreateDelete('adm-course-form', '/api/notes/admin/courses', 'data-del-course', '/api/notes/admin/courses/', 'Course created!');
    bindCreateDelete('adm-subject-form', '/api/notes/admin/subjects', 'data-del-subj', '/api/notes/admin/subjects/', 'Subject created!');
    bindCreateDelete('adm-lesson-form', '/api/notes/admin/lessons', null, '', 'Lesson note published!');
    bindCreateDelete('adm-asg-form', '/api/notes/admin/assignments', 'data-del-asg', '/api/notes/admin/assignments/', 'Assignment published!');
    bindCreateDelete('adm-ann-form', '/api/auth/admin/announcements', 'data-del-ann', '/api/auth/admin/announcements/', 'Announcement published!');

    var annAudRadios = document.querySelectorAll('#adm-ann-form input[name="audience"]');
    var annTypeSel = document.getElementById('adm-ann-type');
    var updateAnnAudiencePreview = function () {
      var checked = document.querySelector('#adm-ann-form input[name="audience"]:checked');
      var audVal = checked ? checked.value : 'GLOBAL';
      var optG = document.getElementById('adm-aud-opt-global');
      var optL = document.getElementById('adm-aud-opt-local');
      if (optG) optG.classList.toggle('active', audVal === 'GLOBAL');
      if (optL) optL.classList.toggle('active', audVal !== 'GLOBAL');
      var pv = document.getElementById('adm-ann-aud-preview');
      if (pv) {
        var typeText = annTypeSel && annTypeSel.value === 'WEBSITE_RECOMMENDATION' ? 'Website Recommendation' : 'Admin Announcement';
        pv.className = 'adm-aud-preview' + (audVal === 'LOCAL_STUDENTS' ? ' local' : '');
        pv.innerHTML = audVal === 'GLOBAL'
          ? '<strong>Audience Preview:</strong> This <span>' + e(typeText) + '</span> will be visible to <strong>All Registered Website Users (Global — General Users + Newly Registered Accounts + SK Classes Students)</strong>.'
          : '<strong>Audience Preview:</strong> This <span>' + e(typeText) + '</span> will be visible <strong>EXCLUSIVELY to Official SK Classes Students (SKS-####-YYYY)</strong>. General website users will NOT see it.';
      }
    };
    annAudRadios.forEach(function (r) { r.onchange = updateAnnAudiencePreview; });
    if (annTypeSel) annTypeSel.onchange = updateAnnAudiencePreview;

    document.querySelectorAll('[data-toggle-ann]').forEach(function (btn) {
      btn.onclick = async function () {
        var id = btn.getAttribute('data-toggle-ann');
        var nextActive = btn.getAttribute('data-next-active') === '1';
        btn.disabled = true;
        try {
          await global.SKApi.apiFetch('/api/auth/admin/announcements/' + encodeURIComponent(id), {
            method: 'PATCH',
            body: JSON.stringify({ isActive: nextActive }),
          });
          global.SKToast.success(nextActive ? 'Announcement activated.' : 'Announcement deactivated.');
          global.SKNotifications.refresh({ force: true });
          await core.refreshAll();
          renderContentOnly();
        } catch (err) {
          btn.disabled = false;
          global.SKToast.error(err && err.message ? err.message : 'Status update failed.');
        }
      };
    });

    document.querySelectorAll('[data-edit-ann]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-edit-ann');
        var an = st.announcements.find(function (x) { return x.id === id; });
        if (!an) return;
        var curAud = an.audience === 'GLOBAL' ? 'GLOBAL' : 'LOCAL_STUDENTS';
        var curType = an.type === 'WEBSITE_RECOMMENDATION' ? 'WEBSITE_RECOMMENDATION' : 'ANNOUNCEMENT';
        var curActive = an.isActive !== false;
        core.openAdminModal(
          '<div class="sk-modal-head">' +
            '<div><span class="sk-modal-tag">EDIT NOTIFICATION</span><h3 class="sk-modal-title">Edit Announcement / Recommendation</h3></div>' +
            '<button type="button" class="sk-notif-close-x" id="adm-edit-ann-close" aria-label="Close">&times;</button>' +
          '</div>' +
          '<form id="adm-modal-ann-form" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px">' +
            '<input aria-label="Title" name="title" required minlength="3" maxlength="255" class="sk-input" style="grid-column:1/-1" value="' + e(an.title) + '" placeholder="Title" />' +
            '<select aria-label="Audience" name="audience" class="sk-select">' +
              '<option value="GLOBAL"' + (curAud === 'GLOBAL' ? ' selected' : '') + '>Global (All Registered Users)</option>' +
              '<option value="LOCAL_STUDENTS"' + (curAud === 'LOCAL_STUDENTS' ? ' selected' : '') + '>Local (SK Classes Students Only)</option>' +
            '</select>' +
            '<select aria-label="Type" name="type" class="sk-select">' +
              '<option value="ANNOUNCEMENT"' + (curType === 'ANNOUNCEMENT' ? ' selected' : '') + '>Admin Announcement</option>' +
              '<option value="WEBSITE_RECOMMENDATION"' + (curType === 'WEBSITE_RECOMMENDATION' ? ' selected' : '') + '>Website Recommendation</option>' +
            '</select>' +
            '<select aria-label="Priority" name="priority" class="sk-select">' +
              '<option value="NORMAL"' + (an.priority === 'NORMAL' ? ' selected' : '') + '>NORMAL</option>' +
              '<option value="IMPORTANT"' + (an.priority === 'IMPORTANT' ? ' selected' : '') + '>IMPORTANT</option>' +
              '<option value="URGENT"' + (an.priority === 'URGENT' ? ' selected' : '') + '>URGENT</option>' +
            '</select>' +
            '<label style="display:flex;align-items:center;gap:8px;font-size:0.84rem;font-weight:600;padding:0 4px">' +
              '<input type="checkbox" name="isActive"' + (curActive ? ' checked' : '') + ' /> Active (Visible in Bell)' +
            '</label>' +
            '<textarea aria-label="Message" name="message" required minlength="5" rows="4" class="sk-textarea" style="grid-column:1/-1">' + e(an.message) + '</textarea>' +
            '<div style="grid-column:1/-1;display:flex;justify-content:flex-end;gap:8px;margin-top:6px">' +
              '<button type="button" class="adm-mini-btn" id="adm-edit-ann-cancel">Cancel</button>' +
              '<button type="submit" class="sk-submit-btn">Save Changes</button>' +
            '</div>' +
          '</form>'
        );
        document.getElementById('adm-edit-ann-close').onclick = function () { core.openAdminModal(''); };
        document.getElementById('adm-edit-ann-cancel').onclick = function () { core.openAdminModal(''); };
        document.getElementById('adm-modal-ann-form').onsubmit = async function (ev) {
          ev.preventDefault();
          var f = ev.target;
          var payload = {
            title: f.title.value.trim(),
            audience: f.audience.value,
            type: f.type.value,
            priority: f.priority.value,
            isActive: Boolean(f.isActive.checked),
            message: f.message.value.trim(),
          };
          try {
            await global.SKApi.apiFetch('/api/auth/admin/announcements/' + encodeURIComponent(id), {
              method: 'PATCH',
              body: JSON.stringify(payload),
            });
            core.openAdminModal('');
            global.SKToast.success('Announcement updated!');
            global.SKNotifications.refresh({ force: true });
            await core.refreshAll();
            renderContentOnly();
          } catch (err) {
            global.SKToast.error(err && err.message ? err.message : 'Update failed.');
          }
        };
      };
    });

    var subjSel = document.getElementById('adm-note-subj-sel');
    if (subjSel) {
      subjSel.onchange = function () {
        st.selectedSubjectSlug = subjSel.value;
        st.pages.notes = 1;
        var curSubj = st.subjects.find(function (s) { return s.slug === st.selectedSubjectSlug; }) || st.subjects[0];
        var tb = document.getElementById('adm-notes-tbody');
        var pgEl = document.getElementById('adm-notes-pg');
        if (tb) tb.innerHTML = renderLessonsRowsHtml(curSubj);
        if (pgEl) pgEl.innerHTML = renderPaginationHtml(paginateList((curSubj && curSubj.topics) || [], 'notes'));
        bindPaginationButtons();
        bindRowActionDelegation();
      };
    }

    bindPaginationButtons();

    document.querySelectorAll('[data-role-action]').forEach(function (btn) {
      btn.onclick = function () {
        var uid = btn.getAttribute('data-role-uid');
        var action = btn.getAttribute('data-role-action');
        var target = st.allUsers.find(function (u) { return u.id === uid; });
        if (target && action) {
          openRoleOtpModal(target, action);
        }
      };
    });

    var csvStu = document.getElementById('adm-csv-stu');
    if (csvStu) csvStu.onclick = function () {
      core.downloadCsv('sk-official-students.csv', ['Student ID', 'Registration ID', 'Name', 'Email', 'Course', 'Batch', 'City', 'Status'],
        st.officialStudents.map(function (s) { return [s.officialStudentId || s.studentId, s.registrationId || '-', s.name, s.email, s.course || '-', s.batchTiming, s.city, s.status]; }));
    };
    var csvReg = document.getElementById('adm-csv-reg');
    if (csvReg) csvReg.onclick = function () {
      core.downloadCsv('sk-registrations.csv', ['Registration ID', 'Student ID', 'Name', 'Email', 'Course', 'Status', 'Joined'],
        st.registrations.map(function (r) { return [r.registrationId || r.studentId, r.officialStudentId || '-', r.name, r.email, (r.isOfficialStudent && r.course) ? r.course : '-', r.status, r.createdAt]; }));
    };
    var csvAdm = document.getElementById('adm-csv-adm');
    if (csvAdm) csvAdm.onclick = function () {
      core.downloadCsv('sk-admissions.csv', ['App ID', 'Name', 'Mobile', 'Email', 'Course', 'Batch', 'City', 'Status'],
        st.admissions.map(function (a) { return [a.applicationId, a.fullName || a.name, a.mobile, a.email, a.course, a.batchTiming, a.city, a.status]; }));
    };
    var csvEnq = document.getElementById('adm-csv-enq');
    if (csvEnq) csvEnq.onclick = function () {
      core.downloadCsv('sk-enquiries.csv', ['Name', 'Email', 'Phone', 'Course', 'Subject', 'Status', 'Date'],
        st.enquiries.map(function (qItem) { return [qItem.name, qItem.email, qItem.phone, qItem.course, qItem.subject, qItem.status, qItem.createdAt]; }));
    };

    var pwForm = document.getElementById('adm-pw-form');
    if (pwForm) {
      pwForm.onsubmit = async function (ev) {
        ev.preventDefault();
        var submitBtn = pwForm.querySelector('[type="submit"]');
        var fd = new FormData(pwForm);
        var cur = String(fd.get('currentPassword') || '');
        var np = String(fd.get('newPassword') || '');
        var cp = String(fd.get('confirmPassword') || '');
        if (np !== cp) return global.SKToast.error('Passwords do not match.');
        if (submitBtn) submitBtn.disabled = true;
        try {
          await global.SKApi.apiFetch('/api/auth/admin/change-password', {
            method: 'POST',
            body: JSON.stringify({ currentPassword: cur, newPassword: np, confirmPassword: cp }),
          });
          global.SKToast.success('Administrator password changed. Please sign in again.');
          pwForm.reset();
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Password change failed.');
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      };
    }

    bindRowActionDelegation();
  }

  function bindPaginationButtons() {
    document.querySelectorAll('[data-adm-page-key]').forEach(function (btn) {
      btn.onclick = function () {
        if (btn.disabled) return;
        var key = btn.getAttribute('data-adm-page-key');
        var val = Number(btn.getAttribute('data-adm-page-val') || 1);
        if (key && st.pages) {
          st.pages[key] = val;
          renderContentOnly();
        }
      };
    });
  }

  function openRoleOtpModal(targetUser, action) {
    var isGrant = action === 'GRANT_ADMIN';
    var modalState = {
      step: 'confirm',
      maskedEmail: targetUser.email,
      errorMsg: '',
      loading: false,
      cooldown: 0,
      timer: null,
    };

    function cleanupTimer() {
      if (modalState.timer) {
        global.clearInterval(modalState.timer);
        modalState.timer = null;
      }
    }

    function startResendCooldown() {
      cleanupTimer();
      modalState.cooldown = 30;
      modalState.timer = global.setInterval(function () {
        modalState.cooldown -= 1;
        var rbtn = document.getElementById('adm-role-resend-btn');
        if (!rbtn) {
          if (modalState.cooldown <= 0) cleanupTimer();
          return;
        }
        if (modalState.cooldown <= 0) {
          cleanupTimer();
          rbtn.disabled = modalState.loading;
          rbtn.textContent = 'Resend OTP';
        } else {
          rbtn.disabled = true;
          rbtn.textContent = 'Resend OTP in ' + modalState.cooldown + 's';
        }
      }, 1000);
    }

    function renderRoleModal() {
      var title = isGrant ? 'Confirm Administrator Role Assignment' : 'Confirm Administrator Role Removal';
      var warnClass = isGrant ? 'adm-warning-box' : 'adm-warning-box danger';
      var warnText = isGrant
        ? 'You are about to grant full SK KeyCode Administrator privileges to ' + e(targetUser.name) + ' (' + e(targetUser.officialStudentId || targetUser.studentId) + '). Administrators can manage all student accounts, admissions, enquiries, notes, announcements, CSV exports, and role permissions.'
        : 'You are about to revoke Administrator privileges from ' + e(targetUser.name) + ' (' + e(targetUser.officialStudentId || targetUser.studentId) + '). All active admin sessions and tokens for this account will be revoked immediately, reverting the user to STUDENT access.';

      if (modalState.step === 'confirm') {
        core.openAdminModal(
          '<div class="sk-modal-head">' +
            '<div><span class="sk-modal-tag">' + (isGrant ? 'GRANT ADMIN' : 'REMOVE ADMIN') + '</span>' +
            '<h3 class="sk-modal-title">' + e(title) + '</h3></div>' +
            '<button type="button" class="sk-notif-close-x" id="adm-role-close" aria-label="Close">&times;</button>' +
          '</div>' +
          '<div class="' + warnClass + '">' + warnText + '</div>' +
          '<p style="font-size:0.83rem;color:var(--text-secondary);margin-bottom:10px">A single-use 6-digit OTP will be sent via Brevo to <strong>' + e(targetUser.email) + '</strong>. No role change occurs until OTP verification succeeds.</p>' +
          '<label style="display:flex;align-items:flex-start;gap:8px;font-size:0.83rem;margin:10px 0;cursor:pointer">' +
            '<input type="checkbox" id="adm-role-ack" style="margin-top:3px" />' +
            '<span>I confirm this permission change and authorize sending the security verification OTP.</span>' +
          '</label>' +
          (modalState.errorMsg ? '<div class="adm-otp-error">' + e(modalState.errorMsg) + '</div>' : '') +
          '<div class="sk-modal-footer">' +
            '<button type="button" class="adm-mini-btn" id="adm-role-cancel">Cancel</button>' +
            '<button type="button" class="adm-mini-btn ' + (isGrant ? 'primary' : 'danger') + '" id="adm-role-send-otp"' + (modalState.loading ? ' disabled' : '') + '>' + (modalState.loading ? 'Sending OTP...' : 'Send Verification OTP') + '</button>' +
          '</div>'
        );

        var closeFn = function () { cleanupTimer(); core.openAdminModal(''); };
        document.getElementById('adm-role-close').onclick = closeFn;
        document.getElementById('adm-role-cancel').onclick = closeFn;
        document.getElementById('adm-role-send-otp').onclick = async function () {
          if (modalState.loading) return;
          var ack = document.getElementById('adm-role-ack');
          if (!ack || !ack.checked) {
            modalState.errorMsg = 'Please check the confirmation acknowledgement box before sending the OTP.';
            renderRoleModal();
            return;
          }
          modalState.loading = true;
          modalState.errorMsg = '';
          renderRoleModal();
          try {
            var res = await global.SKApi.apiFetch('/api/auth/admin/users/' + encodeURIComponent(targetUser.id) + '/role/request-otp', {
              method: 'POST',
              body: JSON.stringify({ action: action, confirmed: true }),
            });
            if (!res || !res.sent || !res.emailSent) {
              throw new Error((res && (res.error || res.emailNotice)) || 'Brevo email delivery failed. Role change aborted.');
            }
            modalState.maskedEmail = res.maskedEmail || targetUser.email;
            modalState.step = 'otp';
            modalState.errorMsg = '';
            startResendCooldown();
            global.SKToast.success('Verification OTP sent to ' + modalState.maskedEmail);
          } catch (err) {
            modalState.errorMsg = err && err.message ? err.message : 'Failed to send role verification OTP.';
            global.SKToast.error(modalState.errorMsg);
          } finally {
            modalState.loading = false;
            renderRoleModal();
          }
        };
        return;
      }

      core.openAdminModal(
        '<div class="sk-modal-head">' +
          '<div><span class="sk-modal-tag">EMAIL OTP VERIFICATION</span>' +
          '<h3 class="sk-modal-title">' + (isGrant ? 'Verify &amp; Grant Admin' : 'Verify &amp; Remove Admin') + '</h3></div>' +
          '<button type="button" class="sk-notif-close-x" id="adm-role-close" aria-label="Close">&times;</button>' +
        '</div>' +
        '<p style="font-size:0.84rem;color:var(--text-secondary);margin-bottom:12px">Enter the 6-digit single-use OTP sent via Brevo to <strong>' + e(modalState.maskedEmail) + '</strong> (expires in 10 minutes).</p>' +
        '<form id="adm-role-otp-form" style="display:flex;flex-direction:column;gap:10px">' +
          '<input id="adm-role-otp-input" class="sk-input" inputmode="numeric" maxlength="6" required placeholder="Enter 6-digit OTP" style="text-align:center;font-family:var(--font-mono);font-size:1.15rem;letter-spacing:0.35em;font-weight:700" />' +
          (modalState.errorMsg ? '<div class="adm-otp-error">' + e(modalState.errorMsg) + '</div>' : '') +
          '<div class="sk-modal-footer" style="justify-content:space-between;margin-top:6px">' +
            '<button type="button" class="adm-mini-btn" id="adm-role-resend-btn"' + (modalState.cooldown > 0 || modalState.loading ? ' disabled' : '') + '>' + (modalState.cooldown > 0 ? 'Resend OTP in ' + modalState.cooldown + 's' : 'Resend OTP') + '</button>' +
            '<div style="display:flex;gap:8px">' +
              '<button type="button" class="adm-mini-btn" id="adm-role-cancel">Cancel</button>' +
              '<button type="submit" class="adm-mini-btn ' + (isGrant ? 'primary' : 'danger') + '"' + (modalState.loading ? ' disabled' : '') + '>' + (modalState.loading ? 'Verifying...' : (isGrant ? 'Verify & Grant Admin' : 'Verify & Remove Admin')) + '</button>' +
            '</div>' +
          '</div>' +
        '</form>'
      );

      var closeVerify = function () { cleanupTimer(); core.openAdminModal(''); };
      document.getElementById('adm-role-close').onclick = closeVerify;
      document.getElementById('adm-role-cancel').onclick = closeVerify;

      var otpInp = document.getElementById('adm-role-otp-input');
      if (otpInp) {
        otpInp.oninput = function () { otpInp.value = otpInp.value.replace(/\D/g, '').slice(0, 6); };
        otpInp.focus();
      }

      document.getElementById('adm-role-resend-btn').onclick = async function () {
        if (modalState.loading || modalState.cooldown > 0) return;
        modalState.loading = true;
        modalState.errorMsg = '';
        renderRoleModal();
        try {
          var res = await global.SKApi.apiFetch('/api/auth/admin/users/' + encodeURIComponent(targetUser.id) + '/role/request-otp', {
            method: 'POST',
            body: JSON.stringify({ action: action, confirmed: true }),
          });
          if (!res || !res.sent || !res.emailSent) {
            throw new Error((res && (res.error || res.emailNotice)) || 'Brevo email delivery failed.');
          }
          startResendCooldown();
          global.SKToast.success('Fresh verification OTP sent to ' + modalState.maskedEmail);
        } catch (err) {
          modalState.errorMsg = err && err.message ? err.message : 'Failed to resend OTP.';
          global.SKToast.error(modalState.errorMsg);
        } finally {
          modalState.loading = false;
          renderRoleModal();
        }
      };

      document.getElementById('adm-role-otp-form').onsubmit = async function (ev) {
        ev.preventDefault();
        if (modalState.loading) return;
        var otpVal = (document.getElementById('adm-role-otp-input').value || '').trim();
        if (!/^\d{6}$/.test(otpVal)) {
          modalState.errorMsg = 'Please enter the exact 6-digit numeric OTP.';
          renderRoleModal();
          return;
        }
        modalState.loading = true;
        modalState.errorMsg = '';
        renderRoleModal();
        try {
          var res = await global.SKApi.apiFetch('/api/auth/admin/users/' + encodeURIComponent(targetUser.id) + '/role/verify-otp', {
            method: 'POST',
            body: JSON.stringify({ action: action, otp: otpVal }),
          });
          cleanupTimer();
          core.openAdminModal('');
          global.SKToast.success((res && res.message) || 'Role updated successfully.');
          await core.refreshAll();
          renderContentOnly();
        } catch (err) {
          modalState.errorMsg = err && err.message ? err.message : 'OTP verification failed.';
          modalState.loading = false;
          renderRoleModal();
        }
      };
    }

    renderRoleModal();
  }

  document.addEventListener('DOMContentLoaded', async function () {
    var user = await global.SKAuth.refreshSession();
    if (user && user.role === 'ADMIN') {
      await core.refreshAll();
    }
    renderAdminShell();
  });
})(window);
