/* SK KeyCode — Admin State Store, Single-Flight Refresh, Chart.js Analytics & Safe CSV Export */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;

  var state = {
    section: 'dashboard',
    loading: false,
    dashboard: null,
    officialStudents: [],
    allUsers: [],
    registrations: [],
    admissions: [],
    enquiries: [],
    courses: [],
    subjects: [],
    assignments: [],
    announcements: [],
    activities: [],
    selectedSubjectSlug: '',
    regSearch: '',
    regStatus: '',
    stuSearch: '',
    nsUserSearch: '',
    nsSelectedUserId: '',
    enqTab: 'admissions',
    pageSize: 10,
    pages: {
      students: 1,
      registrations: 1,
      admissions: 1,
      contact: 1,
      notes: 1,
      announcements: 1,
      users: 1,
    },
    chartInstance: null,
  };

  var refreshPromise = null;

  function safeCsvCell(value) {
    var s = String(value === null || value === undefined ? '' : value).replace(/\r?\n/g, ' ');
    if (/^[=+\-@\t\r]/.test(s)) {
      s = "'" + s;
    }
    if (/[",]/.test(s)) {
      s = '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function downloadCsv(filename, headers, rows) {
    var lines = [headers.map(safeCsvCell).join(',')];
    rows.forEach(function (r) {
      lines.push(r.map(safeCsvCell).join(','));
    });
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    global.SKToast.success('Exported ' + filename);
  }

  async function refreshAll() {
    if (refreshPromise) return refreshPromise;
    state.loading = true;

    refreshPromise = (async function () {
      try {
        var results = await Promise.all([
          global.SKApi.apiFetch('/api/auth/admin/dashboard').catch(function () { return null; }),
          global.SKApi.apiFetch('/api/auth/admin/students?scope=official').catch(function () { return { students: [] }; }),
          global.SKApi.apiFetch('/api/auth/admin/students?scope=all').catch(function () { return { students: [] }; }),
          global.SKApi.apiFetch('/api/auth/admin/registrations').catch(function () { return { registrations: [] }; }),
          global.SKApi.apiFetch('/api/admission/admin/list').catch(function () { return { applications: [] }; }),
          global.SKApi.apiFetch('/api/enquiry/admin/list').catch(function () { return { enquiries: [] }; }),
          global.SKApi.apiFetch('/api/notes/courses').catch(function () { return { courses: [] }; }),
          global.SKApi.apiFetch('/api/notes/subjects').catch(function () { return { subjects: [] }; }),
          global.SKApi.apiFetch('/api/notes/assignments').catch(function () { return { assignments: [] }; }),
          global.SKApi.apiFetch('/api/auth/admin/announcements').catch(function () { return { announcements: [] }; }),
          global.SKApi.apiFetch('/api/auth/admin/activities').catch(function () { return { activities: [] }; }),
        ]);

        state.dashboard = results[0] || state.dashboard;
        state.officialStudents = (results[1] && results[1].students) || [];
        state.allUsers = (results[2] && results[2].students) || [];
        state.registrations = (results[3] && results[3].registrations) || [];
        state.admissions = (results[4] && (results[4].applications || results[4].admissions)) || [];
        state.enquiries = (results[5] && results[5].enquiries) || [];
        state.courses = (results[6] && results[6].courses) || [];
        state.subjects = (results[7] && results[7].subjects) || [];
        state.assignments = (results[8] && results[8].assignments) || [];
        state.announcements = (results[9] && results[9].announcements) || [];
        state.activities = (results[10] && results[10].activities) || [];

        if (!state.selectedSubjectSlug && state.subjects.length) {
          state.selectedSubjectSlug = state.subjects[0].slug;
        }
      } finally {
        state.loading = false;
        refreshPromise = null;
      }
    })();

    return refreshPromise;
  }

  async function renderMonthlyChart(canvasEl, monthlyData) {
    if (!canvasEl || !Array.isArray(monthlyData) || !monthlyData.length) return;
    if (state.chartInstance) {
      state.chartInstance.destroy();
      state.chartInstance = null;
    }
    try {
      await global.SKApi.loadExternalScript(
        'https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js',
        'Chart'
      );
      if (!document.body.contains(canvasEl)) return;
      if (global.Chart) {
        state.chartInstance = new global.Chart(canvasEl.getContext('2d'), {
          type: 'bar',
          data: {
            labels: monthlyData.map(function (m) { return m.label || m.month; }),
            datasets: [
              { label: 'Registrations', data: monthlyData.map(function (m) { return Number(m.registrations || 0); }), backgroundColor: '#202124' },
              { label: 'Official Students', data: monthlyData.map(function (m) { return Number(m.officialStudents || 0); }), backgroundColor: '#666666' },
              { label: 'Enquiries & Join Us', data: monthlyData.map(function (m) { return Number(m.enquiries || 0); }), backgroundColor: '#c62828' },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 180 },
            scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
          },
        });
      }
    } catch (_) {
      var wrap = canvasEl.parentNode;
      if (wrap) {
        wrap.innerHTML = '<table class="adm-table"><thead><tr><th>Month</th><th>Reg</th><th>Official</th><th>Enquiries</th></tr></thead><tbody>' +
          monthlyData.map(function (m) {
            return '<tr><td>' + e(m.label || m.month) + '</td><td>' + Number(m.registrations || 0) + '</td><td>' + Number(m.officialStudents || 0) + '</td><td>' + Number(m.enquiries || 0) + '</td></tr>';
          }).join('') + '</tbody></table>';
      }
    }
  }

  function openAdminModal(html) {
    var root = document.getElementById('admin-modal-root');
    if (!root) return;
    if (!html) {
      root.innerHTML = '';
      document.documentElement.classList.remove('sk-modal-open');
      return;
    }
    document.documentElement.classList.add('sk-modal-open');
    root.innerHTML = '<div class="sk-modal-backdrop" id="adm-modal-bg"><div class="sk-modal-card">' + html + '</div></div>';
    document.getElementById('adm-modal-bg').onclick = function (ev) {
      if (ev.target.id === 'adm-modal-bg') openAdminModal('');
    };
  }

  global.SKAdminCore = {
    state: state,
    refreshAll: refreshAll,
    downloadCsv: downloadCsv,
    renderMonthlyChart: renderMonthlyChart,
    openAdminModal: openAdminModal,
  };
})(window);
