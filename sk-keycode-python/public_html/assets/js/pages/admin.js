/* SK KeyCode — Stabilized 12-Section Admin Console Controller */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;
  var core = global.SKAdminCore;
  var st = core.state;
  var layoutMounted = false;

  var SECTIONS = [
    { id: 'dashboard', label: 'Dashboard', sub: 'Live enrollment metrics, monthly trends, and recent records.' },
    { id: 'students', label: 'New Student Register', sub: 'Assign Official SKS IDs and manage enrolled classroom students.' },
    { id: 'registrations', label: 'Registrations', sub: 'Review self-registered learner accounts and promote students.' },
    { id: 'enquiries', label: 'Admissions & Enquiries', sub: 'Review Join Us applications, generate receipts, and manage enquiries.' },
    { id: 'courses', label: 'Courses & Subjects', sub: 'Maintain published courses and curriculum subject categories.' },
    { id: 'notes', label: 'Notes & Lessons', sub: 'Publish, edit, or organize structured chapter notes.' },
    { id: 'assignments', label: 'Assignments', sub: 'Create coursework assignments and send student notifications.' },
    { id: 'announcements', label: 'Announcements', sub: 'Broadcast announcements and updates to student portals.' },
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

  function getFilteredStudents() {
    var q = st.stuSearch.trim().toLowerCase();
    if (!q) return st.officialStudents;
    return st.officialStudents.filter(function (s) {
      return s.name.toLowerCase().indexOf(q) !== -1 ||
        s.email.toLowerCase().indexOf(q) !== -1 ||
        String(s.officialStudentId || s.studentId).toLowerCase().indexOf(q) !== -1;
    });
  }

  function getFilteredRegistrations() {
    var rq = st.regSearch.trim().toLowerCase();
    return st.registrations.filter(function (r) {
      if (st.regStatus && r.status !== st.regStatus) return false;
      if (rq && r.name.toLowerCase().indexOf(rq) === -1 && r.email.toLowerCase().indexOf(rq) === -1 && String(r.studentId).toLowerCase().indexOf(rq) === -1) return false;
      return true;
    });
  }

  function renderStudentsRowsHtml(list) {
    if (!list.length) {
      return '<tr><td colspan="7" style="text-align:center;color:var(--text-secondary);padding:20px">No matching official students found.</td></tr>';
    }
    return list.map(function (s) {
      var sid = s.officialStudentId || s.studentId;
      return '<tr>' +
        '<td style="font-family:var(--font-mono);font-weight:700">' + e(sid) + '</td>' +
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
    if (!regs.length) {
      return '<tr><td colspan="7" style="text-align:center;color:var(--text-secondary);padding:20px">No matching self-registrations found.</td></tr>';
    }
    return regs.map(function (r) {
      return '<tr>' +
        '<td style="font-family:var(--font-mono);font-weight:700">' + e(r.studentId) + '</td>' +
        '<td>' + e(r.name) + '</td>' +
        '<td>' + e(r.email) + '</td>' +
        '<td>' + (r.isOfficialStudent ? '<span class="adm-pill-ok">' + e(r.officialStudentId) + '</span>' : '<span class="adm-pill-info">Personal ID</span>') + '</td>' +
        '<td><span class="' + pillClass(r.status) + '">' + e(r.status) + '</span></td>' +
        '<td>' + e(global.SKApi.formatDateIN(r.createdAt)) + '</td>' +
        '<td><div class="adm-row-actions">' +
          '<a href="/portfolio/' + encodeURIComponent(r.studentId) + '" class="adm-mini-btn">View</a>' +
          (!r.isOfficialStudent ? '<button type="button" class="adm-mini-btn primary" data-promote-stu="' + e(r.id) + '">Promote SKS</button>' : '') +
          '<button type="button" class="adm-mini-btn" data-edit-stu="' + e(r.id) + '">Edit</button>' +
          '<button type="button" class="adm-mini-btn danger" data-del-stu="' + e(r.id) + '">Del</button>' +
        '</div></td>' +
      '</tr>';
    }).join('');
  }

  function renderLessonsRowsHtml(curSubj) {
    var topics = (curSubj && curSubj.topics) || [];
    if (!topics.length) {
      return '<tr><td colspan="4" style="text-align:center;color:var(--text-secondary);padding:20px">No lessons published for this subject yet.</td></tr>';
    }
    return topics.map(function (t) {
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
                    return '<div style="padding:9px 11px;border-radius:8px;background:#f9fafb;border:1px solid var(--border);font-size:0.81rem"><strong>' + e(a.type) + '</strong><div style="margin-top:2px">' + e(a.description) + '</div><small style="color:var(--text-secondary)">' + e(global.SKApi.formatDateTimeIN(a.createdAt)) + '</small></div>';
                  }).join('')
                : '<p style="font-size:0.84rem;color:var(--text-secondary)">No recent activities recorded.</p>') +
            '</div>' +
          '</div>' +
        '</div>';
    }

    if (st.section === 'students') {
      var list = getFilteredStudents();
      return headHtml +
        '<div class="adm-panel">' +
          '<h2 style="font-size:1rem;font-weight:700;margin-bottom:12px">Register New Official Student (SKS-####-YYYY)</h2>' +
          '<form id="adm-create-stu-form" class="adm-create-grid">' +
            '<input id="adm-ns-name" aria-label="Full Name" name="name" required class="sk-input" placeholder="Full Name *" />' +
            '<input id="adm-ns-email" aria-label="Email Address" name="email" type="email" required class="sk-input" placeholder="Email Address *" />' +
            '<input id="adm-ns-phone" aria-label="10-digit Mobile" name="phone" class="sk-input" placeholder="10-digit Mobile" />' +
            '<input id="adm-ns-pw" aria-label="Initial Password" name="password" type="password" required minlength="6" autocomplete="new-password" class="sk-input" placeholder="Initial Password *" />' +
            '<input id="adm-ns-course" aria-label="Course" name="course" class="sk-input" value="Full Stack" placeholder="Course" />' +
            '<select id="adm-ns-batch" aria-label="Batch Timing" name="batchTiming" class="sk-select"><option value="Morning">Morning</option><option value="Afternoon">Afternoon</option><option value="Evening" selected>Evening</option><option value="Weekend">Weekend</option></select>' +
            '<input id="adm-ns-city" aria-label="City" name="city" class="sk-input" value="Panvel" placeholder="City" />' +
            '<input id="adm-ns-app" aria-label="Linked Application ID" name="applicationId" class="sk-input" placeholder="Linked APP##### (Optional)" />' +
            '<button type="submit" class="sk-submit-btn">Register Official Student</button>' +
          '</form>' +
          '<div class="adm-toolbar"><h3 style="font-size:0.98rem;font-weight:700">Official Students (<span id="adm-stu-count">' + list.length + '</span>)</h3>' +
            '<input id="adm-stu-search" name="stuSearch" aria-label="Search official students" class="sk-input" style="max-width:260px" placeholder="Filter by ID, name or email..." value="' + e(st.stuSearch) + '" /></div>' +
          '<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Official ID</th><th>Name</th><th>Email</th><th>Course</th><th>Batch</th><th>Status</th><th>Actions</th></tr></thead><tbody id="adm-stu-tbody">' +
            renderStudentsRowsHtml(list) +
          '</tbody></table></div>' +
        '</div>';
    }

    if (st.section === 'registrations') {
      var regs = getFilteredRegistrations();
      return headHtml +
        '<div class="adm-panel">' +
          '<div class="adm-toolbar" style="margin-top:0">' +
            '<h2 style="font-size:1rem;font-weight:700">Self-Registered Accounts (<span id="adm-reg-count">' + regs.length + '</span>)</h2>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
              '<input id="adm-reg-search" name="regSearch" aria-label="Search self registrations" class="sk-input" style="max-width:220px" placeholder="Search registrations..." value="' + e(st.regSearch) + '" />' +
              '<select id="adm-reg-status" name="regStatus" aria-label="Filter registration status" class="sk-select" style="width:auto"><option value="">All Status</option><option value="ACTIVE"' + (st.regStatus === 'ACTIVE' ? ' selected' : '') + '>ACTIVE</option><option value="INACTIVE"' + (st.regStatus === 'INACTIVE' ? ' selected' : '') + '>INACTIVE</option><option value="SUSPENDED"' + (st.regStatus === 'SUSPENDED' ? ' selected' : '') + '>SUSPENDED</option></select>' +
            '</div>' +
          '</div>' +
          '<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Personal ID</th><th>Name</th><th>Email</th><th>Official?</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead><tbody id="adm-reg-tbody">' +
            renderRegistrationsRowsHtml(regs) +
          '</tbody></table></div>' +
        '</div>';
    }

    if (st.section === 'enquiries') {
      return headHtml +
        '<div class="adm-panel">' +
          '<div class="adm-filter-tabs">' +
            '<button type="button" class="adm-filter-tab ' + (st.enqTab === 'admissions' ? 'active' : '') + '" data-enq-tab="admissions">Join Us Admissions (' + st.admissions.length + ')</button>' +
            '<button type="button" class="adm-filter-tab ' + (st.enqTab === 'contact' ? 'active' : '') + '" data-enq-tab="contact">Contact Enquiries (' + st.enquiries.length + ')</button>' +
          '</div>' +
          (st.enqTab === 'admissions'
            ? ('<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>App ID</th><th>Applicant</th><th>Mobile</th><th>Course / Batch</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead><tbody>' +
                (st.admissions.length
                  ? st.admissions.map(function (a) {
                      var decided = a.status === 'APPROVED' || a.status === 'REJECTED';
                      return '<tr><td style="font-family:var(--font-mono);font-weight:700">' + e(a.applicationId) + '</td><td>' + e(a.fullName || a.name) + '</td><td>' + e(a.mobile) + '</td><td>' + e(a.course) + ' (' + e(a.batchTiming) + ')</td><td><span class="' + pillClass(a.status) + '">' + e(a.status || 'IN_PROCESS') + '</span></td><td>' + e(global.SKApi.formatDateIN(a.createdAt)) + '</td>' +
                        '<td><div class="adm-row-actions"><button type="button" class="adm-mini-btn" data-adm-detail="' + e(a.applicationId) + '">Details</button><button type="button" class="adm-mini-btn" data-adm-pdf="' + e(a.applicationId) + '">PDF</button><button type="button" class="adm-mini-btn primary" data-adm-status="APPROVED" data-adm-id="' + e(a.applicationId) + '"' + (decided ? ' disabled' : '') + '>Approve</button><button type="button" class="adm-mini-btn danger" data-adm-status="REJECTED" data-adm-id="' + e(a.applicationId) + '"' + (decided ? ' disabled' : '') + '>Reject</button></div></td></tr>';
                    }).join('')
                  : '<tr><td colspan="7" style="text-align:center;color:var(--text-secondary);padding:20px">No admission applications recorded.</td></tr>') +
              '</tbody></table></div>')
            : ('<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Name</th><th>Email / Phone</th><th>Subject &amp; Course</th><th>Status</th><th>Date</th><th>Action</th></tr></thead><tbody>' +
                (st.enquiries.length
                  ? st.enquiries.map(function (qItem) {
                      return '<tr><td><strong>' + e(qItem.name) + '</strong></td><td>' + e(qItem.email) + '<br/><small>' + e(qItem.phone) + '</small></td><td class="adm-cell-wrap">' + e(qItem.subject) + '<br/><small>' + e(qItem.course || '') + '</small></td><td><span class="' + pillClass(qItem.status) + '">' + e(qItem.status) + '</span></td><td>' + e(global.SKApi.formatDateIN(qItem.createdAt)) + '</td>' +
                        '<td><select aria-label="Enquiry status" class="sk-select" style="padding:5px 8px;font-size:0.78rem;width:auto" data-enq-status="' + e(qItem.id) + '"><option value="PENDING"' + (qItem.status === 'PENDING' ? ' selected' : '') + '>PENDING</option><option value="IN_PROGRESS"' + (qItem.status === 'IN_PROGRESS' ? ' selected' : '') + '>IN_PROGRESS</option><option value="RESOLVED"' + (qItem.status === 'RESOLVED' ? ' selected' : '') + '>RESOLVED</option></select></td></tr>';
                    }).join('')
                  : '<tr><td colspan="6" style="text-align:center;color:var(--text-secondary);padding:20px">No enquiries recorded.</td></tr>') +
              '</tbody></table></div>')) +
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
          '<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Slug</th><th>Title</th><th>Category</th><th>Duration</th><th>Action</th></tr></thead><tbody>' +
            st.courses.map(function (c) {
              return '<tr><td style="font-family:var(--font-mono)">' + e(c.slug) + '</td><td>' + e(c.title) + '</td><td>' + e(c.category) + '</td><td>' + e(c.duration) + '</td><td><button type="button" class="adm-mini-btn danger" data-del-course="' + e(c.id) + '">Delete</button></td></tr>';
            }).join('') +
          '</tbody></table></div>' +
          '<hr style="margin:22px 0;border:none;border-top:1px solid var(--border)" />' +
          '<h2 style="font-size:1rem;font-weight:700;margin-bottom:10px">Create Subject</h2>' +
          '<form id="adm-subject-form" class="adm-create-grid">' +
            '<input id="adm-sj-name" aria-label="Subject Name" name="name" required class="sk-input" placeholder="Subject Name *" />' +
            '<input id="adm-sj-cat" aria-label="Subject Category" name="category" class="sk-input" value="Programming" placeholder="Category" />' +
            '<input id="adm-sj-desc" aria-label="Subject Summary" name="description" class="sk-input" placeholder="Subject summary" />' +
            '<button type="submit" class="sk-submit-btn">Add Subject</button>' +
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
            '<button type="submit" class="sk-submit-btn">Publish Lesson Note</button>' +
          '</form>' +
          '<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Slug</th><th>Title</th><th>Difficulty</th><th>Actions</th></tr></thead><tbody id="adm-notes-tbody">' +
            renderLessonsRowsHtml(curSubj) +
          '</tbody></table></div>' +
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
            '<button type="submit" class="sk-submit-btn">Publish Assignment &amp; Notify Students</button>' +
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
      return headHtml +
        '<div class="adm-panel">' +
          '<h2 style="font-size:1rem;font-weight:700;margin-bottom:10px">Broadcast Student Announcement</h2>' +
          '<form id="adm-ann-form" class="adm-create-grid">' +
            '<input id="adm-ann-title" aria-label="Announcement Title" name="title" required class="sk-input" placeholder="Announcement Title *" />' +
            '<select id="adm-ann-pri" aria-label="Priority" name="priority" class="sk-select"><option value="NORMAL">NORMAL</option><option value="IMPORTANT">IMPORTANT</option><option value="URGENT">URGENT</option></select>' +
            '<button type="submit" class="sk-submit-btn">Publish Announcement</button>' +
            '<textarea id="adm-ann-msg" aria-label="Announcement Message" name="message" required rows="2" class="sk-textarea" style="grid-column:1/-1" placeholder="Announcement body..."></textarea>' +
          '</form>' +
          '<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Title</th><th>Priority</th><th>Message</th><th>Reads</th><th>Action</th></tr></thead><tbody>' +
            (st.announcements.length
              ? st.announcements.map(function (an) {
                  return '<tr><td><strong>' + e(an.title) + '</strong></td><td><span class="' + pillClass(an.priority === 'URGENT' ? 'REJECTED' : 'IN_PROGRESS') + '">' + e(an.priority) + '</span></td><td class="adm-cell-wrap">' + e(an.message) + '</td><td>' + Number(an.readCount || 0) + '</td><td><button type="button" class="adm-mini-btn danger" data-del-ann="' + e(an.id) + '">Delete</button></td></tr>';
                }).join('')
              : '<tr><td colspan="5" style="text-align:center;color:var(--text-secondary);padding:20px">No announcements published yet.</td></tr>') +
          '</tbody></table></div>' +
        '</div>';
    }

    if (st.section === 'users') {
      return headHtml +
        '<div class="adm-panel">' +
          '<h2 style="font-size:1rem;font-weight:700;margin-bottom:10px">All Users &amp; Role Management (' + st.allUsers.length + ')</h2>' +
          '<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Role Control</th></tr></thead><tbody>' +
            st.allUsers.map(function (u) {
              var locked = u.role === 'ADMIN' && Boolean(u.adminUserId);
              return '<tr><td style="font-family:var(--font-mono)">' + e(u.officialStudentId || u.studentId) + '</td><td>' + e(u.name) + '</td><td>' + e(u.email) + '</td><td><span class="' + (u.role === 'ADMIN' ? 'adm-pill-warn' : 'adm-pill-info') + '">' + e(u.role) + '</span></td><td><span class="' + pillClass(u.status) + '">' + e(u.status) + '</span></td>' +
                '<td>' + (locked ? '<span style="font-size:0.75rem;color:var(--text-secondary)">Locked Admin ID</span>' : '<button type="button" class="adm-mini-btn primary" data-toggle-role="' + e(u.id) + '" data-next-role="' + (u.role === 'ADMIN' ? 'STUDENT' : 'ADMIN') + '">' + (u.role === 'ADMIN' ? 'Demote to Student' : 'Grant Admin') + '</button>') + '</td></tr>';
            }).join('') +
          '</tbody></table></div>' +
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
        '<div class="adm-layout">' +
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
        core.openAdminModal(
          '<h3 class="sk-modal-title">Edit Student (' + e(stu.officialStudentId || stu.studentId) + ')</h3>' +
          '<form id="adm-modal-stu-form" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px">' +
            '<input aria-label="Full Name" name="name" required class="sk-input" value="' + e(stu.name) + '" placeholder="Name" />' +
            '<input aria-label="Email Address" name="email" type="email" required class="sk-input" value="' + e(stu.email) + '" placeholder="Email" />' +
            '<input aria-label="Phone" name="phone" class="sk-input" value="' + e(stu.phone || '') + '" placeholder="Phone" />' +
            '<input aria-label="City" name="city" class="sk-input" value="' + e(stu.city || '') + '" placeholder="City" />' +
            '<input aria-label="Course" name="course" class="sk-input" value="' + e(stu.course || 'Full Stack') + '" placeholder="Course" />' +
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
          '<h3 class="sk-modal-title">Promote ' + e(reg.name) + ' to Official SKS Student</h3>' +
          '<form id="adm-promote-form" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px">' +
            '<input aria-label="Full Name" name="name" required class="sk-input" value="' + e(reg.name) + '" placeholder="Full Name" />' +
            '<input aria-label="Email" name="email" type="email" required readonly class="sk-input" value="' + e(reg.email) + '" />' +
            '<input aria-label="Mobile" name="phone" class="sk-input" value="' + e(reg.phone || '') + '" placeholder="Mobile" />' +
            '<input aria-label="Course" name="course" class="sk-input" value="' + e(reg.course || 'Full Stack') + '" placeholder="Course" />' +
            '<select aria-label="Batch Timing" name="batchTiming" class="sk-select"><option value="Morning">Morning</option><option value="Afternoon">Afternoon</option><option value="Evening" selected>Evening</option><option value="Weekend">Weekend</option></select>' +
            '<input aria-label="City" name="city" class="sk-input" value="' + e(reg.city || 'Panvel') + '" placeholder="City" />' +
            '<div style="grid-column:1/-1;display:flex;justify-content:flex-end;gap:8px;margin-top:6px"><button type="button" class="adm-mini-btn" id="adm-modal-x">Cancel</button><button type="submit" class="sk-submit-btn">Assign Official SKS ID</button></div>' +
          '</form>'
        );
        document.getElementById('adm-modal-x').onclick = function () { core.openAdminModal(''); };
        document.getElementById('adm-promote-form').onsubmit = async function (ev) {
          ev.preventDefault();
          var fd = new FormData(ev.target);
          var payload = Object.assign({ password: 'TempPromote#2026' }, Object.fromEntries(fd.entries()));
          try {
            var res = await global.SKApi.apiFetch('/api/auth/admin/students', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            core.openAdminModal('');
            global.SKToast.success('Assigned ' + ((res.student && res.student.officialStudentId) || 'Official ID') + '!');
            await core.refreshAll();
            renderContentOnly();
          } catch (err) {
            global.SKToast.error(err && err.message ? err.message : 'Promotion failed.');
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
        var filtered = getFilteredStudents();
        var tb = document.getElementById('adm-stu-tbody');
        var cnt = document.getElementById('adm-stu-count');
        if (tb) tb.innerHTML = renderStudentsRowsHtml(filtered);
        if (cnt) cnt.textContent = String(filtered.length);
        bindRowActionDelegation();
      };
    }

    var regSearch = document.getElementById('adm-reg-search');
    var regStatus = document.getElementById('adm-reg-status');
    var updateRegsTable = function () {
      var filtered = getFilteredRegistrations();
      var tb = document.getElementById('adm-reg-tbody');
      var cnt = document.getElementById('adm-reg-count');
      if (tb) tb.innerHTML = renderRegistrationsRowsHtml(filtered);
      if (cnt) cnt.textContent = String(filtered.length);
      bindRowActionDelegation();
    };
    if (regSearch) {
      regSearch.oninput = function () { st.regSearch = regSearch.value; updateRegsTable(); };
    }
    if (regStatus) {
      regStatus.onchange = function () { st.regStatus = regStatus.value; updateRegsTable(); };
    }

    var createStu = document.getElementById('adm-create-stu-form');
    if (createStu) {
      createStu.onsubmit = async function (ev) {
        ev.preventDefault();
        var submitBtn = createStu.querySelector('[type="submit"]');
        if (submitBtn && submitBtn.disabled) return;
        if (submitBtn) submitBtn.disabled = true;
        var fd = new FormData(createStu);
        try {
          await global.SKApi.apiFetch('/api/auth/admin/students', {
            method: 'POST',
            body: JSON.stringify(Object.fromEntries(fd.entries())),
          });
          global.SKToast.success('Official student registered!');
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

    document.querySelectorAll('[data-adm-status]').forEach(function (btn) {
      btn.onclick = async function () {
        if (btn.disabled) return;
        var appId = btn.getAttribute('data-adm-id');
        var nextStatus = btn.getAttribute('data-adm-status');
        btn.disabled = true;
        try {
          await global.SKApi.apiFetch('/api/admission/admin/' + encodeURIComponent(appId) + '/status', {
            method: 'PATCH',
            body: JSON.stringify({ status: nextStatus }),
          });
          global.SKToast.success('Admission ' + appId + ' updated to ' + nextStatus);
          await core.refreshAll();
          renderContentOnly();
        } catch (err) {
          btn.disabled = false;
          global.SKToast.error(err && err.message ? err.message : 'Status update failed.');
        }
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

    var subjSel = document.getElementById('adm-note-subj-sel');
    if (subjSel) {
      subjSel.onchange = function () {
        st.selectedSubjectSlug = subjSel.value;
        var curSubj = st.subjects.find(function (s) { return s.slug === st.selectedSubjectSlug; }) || st.subjects[0];
        var tb = document.getElementById('adm-notes-tbody');
        if (tb) tb.innerHTML = renderLessonsRowsHtml(curSubj);
        bindRowActionDelegation();
      };
    }

    document.querySelectorAll('[data-toggle-role]').forEach(function (btn) {
      btn.onclick = async function () {
        var uid = btn.getAttribute('data-toggle-role');
        var nextRole = btn.getAttribute('data-next-role');
        btn.disabled = true;
        try {
          await global.SKApi.apiFetch('/api/auth/admin/students/' + encodeURIComponent(uid), {
            method: 'PATCH',
            body: JSON.stringify({ role: nextRole }),
          });
          global.SKToast.success('User role updated to ' + nextRole);
          await core.refreshAll();
          renderContentOnly();
        } catch (err) {
          btn.disabled = false;
          global.SKToast.error(err && err.message ? err.message : 'Role update failed.');
        }
      };
    });

    var csvStu = document.getElementById('adm-csv-stu');
    if (csvStu) csvStu.onclick = function () {
      core.downloadCsv('sk-official-students.csv', ['Official ID', 'Name', 'Email', 'Course', 'Batch', 'City', 'Status'],
        st.officialStudents.map(function (s) { return [s.officialStudentId || s.studentId, s.name, s.email, s.course, s.batchTiming, s.city, s.status]; }));
    };
    var csvReg = document.getElementById('adm-csv-reg');
    if (csvReg) csvReg.onclick = function () {
      core.downloadCsv('sk-registrations.csv', ['Personal ID', 'Official ID', 'Name', 'Email', 'Status', 'Joined'],
        st.registrations.map(function (r) { return [r.studentId, r.officialStudentId || '-', r.name, r.email, r.status, r.createdAt]; }));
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

  document.addEventListener('DOMContentLoaded', async function () {
    var user = await global.SKAuth.refreshSession();
    if (user && user.role === 'ADMIN') {
      await core.refreshAll();
    }
    renderAdminShell();
  });
})(window);
