/* SK KeyCode — Global Shell (Navbar, Mobile Drawer, Notifications, Command Palette, Footer, Enquiry & ChatWidget) */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;
  var icon = global.SKIcons.svg;
  var cfg = global.SKConfig.INSTITUTE_CONFIG;

  var NAV_ITEMS = [
    { href: '/', label: 'Home' },
    { href: '/notes', label: 'Learn' },
    { href: '/editor', label: 'CodeLab' },
    { href: '/practice', label: 'Challenges' },
    { href: '/chatbot', label: 'SK Tutor' },
    { href: '/about', label: 'About' },
    { href: '/contact', label: 'Contact' },
  ];

  var NOTIF_STORAGE_GUEST = 'sk_chat_session_guest';
  var TYPING_TIMER = null;

  var state = {
    mobileOpen: false,
    notifOpen: false,
    selectedNotif: null,
    cmdOpen: false,
    cmdQuery: '',
    cmdTopics: [],
    chatOpen: false,
    chatSending: false,
    chatSessionId: '',
    chatMessages: [
      {
        role: 'assistant',
        content: 'Hi! Ask me coding doubts or SK Classes course questions — powered by Groq AI.',
      },
    ],
  };

  function currentPath() {
    return (global.location && global.location.pathname) || '/';
  }

  function isNavActive(href) {
    var p = currentPath();
    if (href === '/') return p === '/' || p === '/index.html';
    return p === href || p.indexOf(href + '/') === 0 || p === href + '.html';
  }

  function formatNotifTimestamp(iso) {
    if (!iso) return { dateText: '', timeText: '' };
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return { dateText: '', timeText: '' };
    return {
      dateText: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      timeText: d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    };
  }

  function getNotifCategory(type) {
    var t = String(type || '').toUpperCase();
    if (t === 'ASSIGNMENT') return 'ASSIGNMENT';
    if (t === 'ANNOUNCEMENT') return 'ANNOUNCEMENT';
    if (t === 'ENQUIRY') return 'ENQUIRY';
    if (t === 'ADMISSION' || t === 'ADMISSION_STATUS') return 'APPLICATION';
    return 'NOTICE';
  }

  function buildSocialSvgs() {
    return [
      { label: 'Instagram', href: 'https://instagram.com/skclasses_official', path: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/>' },
      { label: 'LinkedIn', href: 'https://linkedin.com', path: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 11v5"/><path d="M8 8v.01"/><path d="M12 16v-5"/><path d="M16 16v-3a2 2 0 0 0-4 0"/>' },
      { label: 'YouTube', href: 'https://youtube.com', path: '<rect x="2" y="6" width="20" height="12" rx="4"/><path d="m10 9 5 3-5 3Z" fill="currentColor" stroke="none"/>' },
      { label: 'GitHub', href: 'https://github.com', path: '<path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>' },
    ].map(function (s) {
      return (
        '<a href="' + s.href + '" target="_blank" rel="noopener noreferrer" aria-label="' + e(s.label) + '" title="' + e(s.label) + '" class="sk-social-btn">' +
        '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + s.path + '</svg></a>'
      );
    }).join('');
  }

  function mountShellContainers() {
    var skipShell = document.body.dataset.shell === 'none';
    if (skipShell) return null;

    var header = document.getElementById('sk-shell-header');
    if (!header) {
      header = document.createElement('header');
      header.id = 'sk-shell-header';
      header.className = 'sk-navbar';
      document.body.insertBefore(header, document.body.firstChild);
    }

    var main = document.querySelector('main');
    if (main && !main.classList.contains('skMainContent')) {
      main.classList.add('skMainContent');
    }

    var footer = document.getElementById('sk-shell-footer');
    if (!footer) {
      footer = document.createElement('footer');
      footer.id = 'sk-shell-footer';
      footer.className = 'sk-footer';
      document.body.appendChild(footer);
    }

    var overlays = document.getElementById('sk-shell-overlays');
    if (!overlays) {
      overlays = document.createElement('div');
      overlays.id = 'sk-shell-overlays';
      document.body.appendChild(overlays);
    }

    return { header: header, footer: footer, overlays: overlays };
  }

  function renderHeader() {
    var header = document.getElementById('sk-shell-header');
    if (!header) return;

    var auth = global.SKAuth.getState();
    var user = auth.user;
    var isAdmin = user && user.role === 'ADMIN';
    var notifState = { notifications: [], unreadCount: 0, loading: false };
    if (state._notifSnap) notifState = state._notifSnap;

    var items = isAdmin
      ? NAV_ITEMS.concat([{ href: '/portfolio', label: 'SK Community' }])
      : NAV_ITEMS;

    var navHtml = items.map(function (it) {
      return (
        '<a href="' + it.href + '" class="sk-nav-link ' + (isNavActive(it.href) ? 'sk-nav-link-active' : '') + '">' +
        e(it.label) + '</a>'
      );
    }).join('');

    var actionsHtml = '';
    if (!isAdmin) {
      actionsHtml += '<a href="/admission" class="sk-join-btn">' + icon('graduation', 15) + ' Join Us</a>';
    }
    actionsHtml += '<button type="button" class="sk-search-trigger" data-sk-cmd-open="1" title="Quick search (Ctrl+K)">' +
      icon('search', 14) + '<span class="sk-search-kbd">Ctrl+K</span></button>';

    if (user) {
      var targetPortal = isAdmin ? '/admin' : '/portfolio/' + encodeURIComponent(user.studentId || '');
      actionsHtml +=
        '<div class="sk-notif-wrap" id="sk-notif-wrap">' +
          '<button type="button" class="sk-notif-btn" id="sk-notif-toggle" aria-label="Notifications" title="Notifications">' +
            icon('bell', 17) +
            (notifState.unreadCount > 0
              ? '<span class="sk-notif-badge">' + (notifState.unreadCount > 99 ? '99+' : notifState.unreadCount) + '</span>'
              : '') +
          '</button>' +
          (state.notifOpen ? renderNotifDropdownHtml(notifState) : '') +
        '</div>' +
        '<a href="' + targetPortal + '" class="sk-user-pill" title="Open Portal">' +
          icon(isAdmin ? 'shield' : 'user', 15) +
          '<span class="sk-user-role-tag">' + (isAdmin ? 'Admin' : e(user.studentId)) + '</span>' +
          '<span>' + e((user.name || '').split(' ')[0] || 'User') + '</span>' +
        '</a>' +
        '<button type="button" class="sk-logout-btn" id="sk-logout-desktop" title="Sign Out" aria-label="Sign Out"' +
          (auth.isLoggingOut ? ' disabled' : '') + '>' +
          icon(auth.isLoggingOut ? 'loader' : 'logout', 15, auth.isLoggingOut ? 'sk-spin' : '') +
          '<span>' + (auth.isLoggingOut ? 'Signing out...' : 'Logout') + '</span>' +
        '</button>';
    } else {
      actionsHtml += '<a href="/auth/login" class="sk-login-btn">' + icon('login', 15) + ' Login</a>';
    }

    var mobileHtml = '<div class="sk-mobile-drawer' + (state.mobileOpen ? ' open' : '') + '" id="sk-mobile-drawer">' +
      items.map(function (it) {
        return '<a href="' + it.href + '" class="sk-mobile-link ' + (isNavActive(it.href) ? 'active' : '') + '">' + e(it.label) + '</a>';
      }).join('') +
      '<div class="sk-mobile-divider"></div>' +
      (!isAdmin ? '<a href="/admission" class="sk-join-btn" style="justify-content:center">' + icon('graduation', 15) + ' Join Us Today</a>' : '') +
      (user
        ? ('<a href="' + (isAdmin ? '/admin' : '/portfolio/' + encodeURIComponent(user.studentId || '')) + '" class="sk-mobile-link">' +
             e(isAdmin ? 'Admin Dashboard' : 'My Portal (' + user.studentId + ')') + '</a>' +
           '<button type="button" class="sk-logout-btn" id="sk-logout-mobile" style="justify-content:center"' +
             (auth.isLoggingOut ? ' disabled' : '') + '>' +
             icon(auth.isLoggingOut ? 'loader' : 'logout', 15, auth.isLoggingOut ? 'sk-spin' : '') +
             ' ' + (auth.isLoggingOut ? 'Signing out...' : 'Sign Out') + '</button>')
        : '<a href="/auth/login" class="sk-login-btn" style="justify-content:center">' + icon('login', 15) + ' Student / Admin Login</a>') +
    '</div>';

    header.innerHTML =
      '<div class="sk-nav-inner">' +
        '<a href="/" class="sk-brand">' +
          '<div class="sk-brand-logo-wrap"><img src="/logo.svg" alt="SK Classes — Key of Success Logo" class="sk-brand-logo-img" /></div>' +
          '<div class="sk-brand-text"><span class="sk-brand-name">SK KeyCode</span><span class="sk-brand-tag">SK Classes &bull; Key of Success</span></div>' +
        '</a>' +
        '<div class="sk-nav-links">' + navHtml + '</div>' +
        '<div class="sk-nav-actions">' + actionsHtml + '</div>' +
        '<button type="button" class="sk-menu-btn" id="sk-mobile-menu-toggle" aria-label="Toggle Menu">' +
          icon(state.mobileOpen ? 'x' : 'menu', 21) +
        '</button>' +
      '</div>' +
      mobileHtml;

    bindHeaderEvents();
  }

  function renderNotifDropdownHtml(notifState) {
    var listHtml = '';
    if (!notifState.notifications.length) {
      listHtml = '<div class="sk-notif-empty">No notifications yet.</div>';
    } else {
      listHtml = notifState.notifications.slice(0, 12).map(function (n) {
        var ts = formatNotifTimestamp(n.createdAt);
        return (
          '<button type="button" class="sk-notif-item ' + (!n.isRead ? 'sk-notif-item-unread' : '') + '" data-sk-notif-id="' + e(n.id) + '">' +
            '<div class="sk-notif-item-top">' +
              '<span class="sk-notif-type">' + e(getNotifCategory(n.type)) + '</span>' +
              (!n.isRead ? '<span class="sk-notif-dot"></span>' : '') +
            '</div>' +
            '<div class="sk-notif-item-title">' + e(n.title) + '</div>' +
            '<div class="sk-notif-item-msg">' + e(n.message) + '</div>' +
            '<div class="sk-notif-item-meta"><span>' + e(ts.dateText) + '</span><span>' + e(ts.timeText) + '</span></div>' +
          '</button>'
        );
      }).join('');
    }
    return (
      '<div class="sk-notif-dropdown" id="sk-notif-dropdown">' +
        '<div class="sk-notif-head">' +
          '<span>Notifications (' + Number(notifState.unreadCount || 0) + ')</span>' +
          '<div class="sk-notif-head-actions">' +
            (notifState.unreadCount > 0 ? '<button type="button" class="sk-notif-mark-all" id="sk-notif-mark-all">Mark all read</button>' : '') +
            '<button type="button" class="sk-notif-close-x" id="sk-notif-close" aria-label="Close notifications">' + icon('x', 13) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="sk-notif-list">' + listHtml + '</div>' +
      '</div>'
    );
  }

  function bindHeaderEvents() {
    var menuToggle = document.getElementById('sk-mobile-menu-toggle');
    if (menuToggle) {
      menuToggle.onclick = function () {
        state.mobileOpen = !state.mobileOpen;
        renderHeader();
      };
    }

    var cmdBtn = document.querySelector('[data-sk-cmd-open]');
    if (cmdBtn) {
      cmdBtn.onclick = function () { openCommandPalette(); };
    }

    var notifToggle = document.getElementById('sk-notif-toggle');
    if (notifToggle) {
      notifToggle.onclick = function (ev) {
        ev.stopPropagation();
        state.notifOpen = !state.notifOpen;
        renderHeader();
      };
    }

    var notifClose = document.getElementById('sk-notif-close');
    if (notifClose) {
      notifClose.onclick = function () {
        state.notifOpen = false;
        renderHeader();
      };
    }

    var markAllBtn = document.getElementById('sk-notif-mark-all');
    if (markAllBtn) {
      markAllBtn.onclick = function () {
        global.SKNotifications.markAllRead();
      };
    }

    document.querySelectorAll('[data-sk-notif-id]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-sk-notif-id');
        var list = (state._notifSnap && state._notifSnap.notifications) || [];
        var item = list.find(function (n) { return n.id === id; });
        if (item) {
          global.SKNotifications.markRead(item.id);
          state.selectedNotif = item;
          state.notifOpen = false;
          renderHeader();
          renderOverlays();
        }
      };
    });

    var logoutDesktop = document.getElementById('sk-logout-desktop');
    if (logoutDesktop) {
      logoutDesktop.onclick = function () { global.SKAuth.logout(); };
    }
    var logoutMobile = document.getElementById('sk-logout-mobile');
    if (logoutMobile) {
      logoutMobile.onclick = function () {
        state.mobileOpen = false;
        global.SKAuth.logout();
      };
    }
  }

  function renderFooter() {
    var footer = document.getElementById('sk-shell-footer');
    if (!footer) return;
    var year = new Date().getFullYear();

    footer.innerHTML =
      '<div class="sk-footer-divider"></div>' +
      '<div class="sk-footer-inner">' +
        '<div class="sk-footer-grid">' +
          '<div>' +
            '<a href="/" class="sk-footer-brand-row">' +
              '<span class="sk-footer-logo-wrap"><img src="/logo.svg" alt="SK Classes Logo" width="28" height="28" /></span>' +
              '<span><div class="sk-footer-brand-name">SK Classes &bull; SK KeyCode</div><div class="sk-footer-brand-tag">Key of Success &bull; Panvel, Navi Mumbai</div></span>' +
            '</a>' +
            '<p class="sk-footer-desc">Mentored by ' + e(cfg.founderName) + ' (' + e(cfg.designation) + '). Practical computer science notes, live browser CodeLab, 100 curated coding challenges, and offline + live batches.</p>' +
            '<div class="sk-footer-meta">' +
              '<span>' + icon('pin', 14) + ' ' + e(cfg.address) + '</span>' +
              '<span>' + icon('phone', 14) + ' ' + e(cfg.phone) + '</span>' +
              '<span>' + icon('mail', 14) + ' ' + e(cfg.email) + '</span>' +
            '</div>' +
            '<div class="sk-social-row">' + buildSocialSvgs() + '</div>' +
          '</div>' +
          '<div>' +
            '<div class="sk-footer-col-title">Roadmaps</div>' +
            '<div class="sk-footer-link-list">' +
              '<a href="/notes" class="sk-footer-link">All CS Notes</a>' +
              '<a href="/notes/c" class="sk-footer-link">C Programming</a>' +
              '<a href="/notes/python" class="sk-footer-link">Python Mastery</a>' +
              '<a href="/notes/java" class="sk-footer-link">Java &amp; OOP</a>' +
              '<a href="/notes/dsa" class="sk-footer-link">DSA Roadmap</a>' +
              '<a href="/editor" class="sk-footer-link">CodeLab IDE</a>' +
              '<a href="/practice" class="sk-footer-link">100 Challenges</a>' +
            '</div>' +
          '</div>' +
          '<div>' +
            '<div class="sk-footer-col-title">Institute</div>' +
            '<div class="sk-footer-link-list">' +
              '<a href="/about" class="sk-footer-link">About SK Classes</a>' +
              '<a href="/admission" class="sk-footer-link">Admission Form</a>' +
              '<a href="/contact" class="sk-footer-link">Contact &amp; Directions</a>' +
              '<a href="/chatbot" class="sk-footer-link">SK AI Mentor</a>' +
              '<a href="/privacy" class="sk-footer-link">Privacy Policy</a>' +
              '<a href="/auth/login" class="sk-footer-link">Student / Admin Portal</a>' +
            '</div>' +
          '</div>' +
          '<div>' +
            '<div class="sk-footer-col-title">Quick WhatsApp Enquiry</div>' +
            '<form class="sk-footer-enquiry-form" id="sk-footer-quick-enquiry">' +
              '<input type="text" class="sk-footer-input" id="sk-fq-name" placeholder="Your full name" required />' +
              '<input type="tel" class="sk-footer-input" id="sk-fq-phone" placeholder="10-digit WhatsApp mobile" inputmode="numeric" maxlength="10" required />' +
              '<input type="text" class="sk-footer-input" id="sk-fq-topic" placeholder="Course or doubt (e.g. Full Stack)" />' +
              '<button type="submit" class="sk-footer-submit-btn">Send on WhatsApp</button>' +
            '</form>' +
          '</div>' +
        '</div>' +
        '<div class="sk-footer-bottom">' +
          '<span>&copy; ' + year + ' ' + e(cfg.name) + ' &bull; All rights reserved.</span>' +
          '<span>Domain: skclasses.in &bull; SK KeyCode Platform</span>' +
        '</div>' +
      '</div>';

    var form = document.getElementById('sk-footer-quick-enquiry');
    if (form) {
      form.onsubmit = function (ev) {
        ev.preventDefault();
        var name = (document.getElementById('sk-fq-name').value || '').trim();
        var phone = (document.getElementById('sk-fq-phone').value || '').replace(/\D/g, '');
        var topic = (document.getElementById('sk-fq-topic').value || '').trim() || 'Courses & Batch Timings';
        if (name.length < 2) {
          global.SKToast.error('Please enter your name (min 2 characters).');
          return;
        }
        if (phone.length !== 10) {
          global.SKToast.error('Please enter a valid 10-digit WhatsApp mobile number.');
          return;
        }
        var msg = 'Hello Prof. Sahil Khan (SK Classes),\nName: ' + name + '\nMobile: ' + phone + '\nInterested in: ' + topic;
        global.open(global.SKConfig.getWhatsAppEnquiryUrl(msg), '_blank', 'noopener,noreferrer');
      };
    }
  }

  function getOrCreateChatSessionId() {
    var user = global.SKAuth.getState().user;
    var key = user ? 'sk_chat_session_' + user.studentId : NOTIF_STORAGE_GUEST;
    try {
      var existing = global.localStorage.getItem(key);
      if (existing) return existing;
      var created = 'sk_' + (user ? user.studentId : 'guest') + '_' + Date.now();
      global.localStorage.setItem(key, created);
      return created;
    } catch (_) {
      return 'sk_guest_' + Date.now();
    }
  }

  function rotateChatSessionId() {
    var user = global.SKAuth.getState().user;
    var key = user ? 'sk_chat_session_' + user.studentId : NOTIF_STORAGE_GUEST;
    var fresh = 'sk_' + (user ? user.studentId : 'guest') + '_' + Date.now();
    try { global.localStorage.setItem(key, fresh); } catch (_) {}
    state.chatSessionId = fresh;
    return fresh;
  }

  async function loadWidgetHistory() {
    if (!state.chatSessionId) state.chatSessionId = getOrCreateChatSessionId();
    try {
      var res = await global.fetch(
        global.SKConfig.apiUrl('/api/chatbot/history/' + encodeURIComponent(state.chatSessionId)),
        { credentials: 'include', headers: global.SKApi.getAuthHeaders({}, true) }
      );
      if (res.status === 403) {
        rotateChatSessionId();
        return;
      }
      if (!res.ok) return;
      var d = await res.json();
      if (d && Array.isArray(d.messages) && d.messages.length) {
        state.chatMessages = d.messages;
        renderOverlays();
      }
    } catch (_) {}
  }

  async function openCommandPalette() {
    state.cmdOpen = true;
    state.cmdQuery = '';
    renderOverlays();
    var inp = document.getElementById('sk-cmd-input');
    if (inp) inp.focus();
    if (!state.cmdTopics.length) {
      try {
        var d = await global.SKApi.apiFetch('/api/notes/subjects');
        var list = [];
        ((d && d.subjects) || []).forEach(function (s) {
          (s.topics || []).forEach(function (t) {
            list.push({
              title: t.title,
              subject: s.name,
              href: '/notes/' + encodeURIComponent(s.slug) + '/' + encodeURIComponent(t.slug),
            });
          });
        });
        state.cmdTopics = list;
        if (state.cmdOpen) renderCommandResults();
      } catch (_) {}
    }
  }

  function renderCommandResults() {
    var box = document.getElementById('sk-cmd-results');
    if (!box) return;
    var q = (state.cmdQuery || '').trim().toLowerCase();
    var quick = [
      { label: 'Notes Library', href: '/notes' },
      { label: 'CodeLab IDE', href: '/editor' },
      { label: '100 Practice Challenges', href: '/practice' },
      { label: 'Admission Form (Join Us)', href: '/admission' },
      { label: 'SK AI Tutor', href: '/chatbot' },
      { label: 'Contact SK Classes', href: '/contact' },
    ];

    var matchedTopics = q
      ? state.cmdTopics.filter(function (t) {
          return t.title.toLowerCase().indexOf(q) !== -1 || t.subject.toLowerCase().indexOf(q) !== -1;
        }).slice(0, 12)
      : state.cmdTopics.slice(0, 6);

    var html = '<div class="sk-cmd-heading">Quick Navigation</div>';
    quick.forEach(function (item) {
      if (!q || item.label.toLowerCase().indexOf(q) !== -1) {
        html += '<button type="button" class="sk-cmd-item" data-sk-go="' + item.href + '">' + icon('arrowRight', 14) + ' <span>' + e(item.label) + '</span></button>';
      }
    });

    if (matchedTopics.length) {
      html += '<div class="sk-cmd-heading">Chapters &amp; Lessons</div>';
      matchedTopics.forEach(function (t) {
        html += '<button type="button" class="sk-cmd-item" data-sk-go="' + t.href + '">' + icon('book', 14) + ' <span><strong>' + e(t.title) + '</strong> <small style="color:#64748b">&bull; ' + e(t.subject) + '</small></span></button>';
      });
    } else if (q) {
      html += '<div style="padding:18px;text-align:center;color:#64748b;font-size:0.86rem">No matching routes or chapters found.</div>';
    }

    box.innerHTML = html;
    box.querySelectorAll('[data-sk-go]').forEach(function (btn) {
      btn.onclick = function () {
        state.cmdOpen = false;
        global.location.assign(btn.getAttribute('data-sk-go'));
      };
    });
  }

  function renderOverlays() {
    var box = document.getElementById('sk-shell-overlays');
    if (!box) return;

    var onChatbotPage = currentPath() === '/chatbot' || currentPath() === '/chatbot.html';
    var html = '';

    // Notification Detail Modal
    if (state.selectedNotif) {
      var n = state.selectedNotif;
      var ts = formatNotifTimestamp(n.createdAt);
      var meta = n.metadata || {};
      var isAssignment = getNotifCategory(n.type) === 'ASSIGNMENT';
      var isApplication = getNotifCategory(n.type) === 'APPLICATION';
      var user = global.SKAuth.getState().user;
      html +=
        '<div class="sk-modal-backdrop" id="sk-notif-modal-backdrop">' +
          '<div class="sk-modal-card">' +
            '<div class="sk-modal-head">' +
              '<div>' +
                '<span class="sk-modal-tag">' + e(getNotifCategory(n.type)) + '</span>' +
                '<h3 class="sk-modal-title">' + e(n.title) + '</h3>' +
                '<div class="sk-modal-time">' + icon('clock', 12) + ' ' + e(ts.dateText) + ' &bull; ' + e(ts.timeText) + '</div>' +
              '</div>' +
              '<button type="button" class="sk-notif-close-x" id="sk-notif-modal-close" aria-label="Close">' + icon('x', 14) + '</button>' +
            '</div>' +
            '<div class="sk-modal-msg">' + e(n.message) + '</div>' +
            (isAssignment && (meta.category || meta.difficulty || meta.description)
              ? '<div class="sk-modal-extra"><div class="sk-modal-extra-meta">' +
                  (meta.category ? '<span>Category: <strong>' + e(meta.category) + '</strong></span>' : '') +
                  (meta.difficulty ? '<span>Difficulty: <strong>' + e(meta.difficulty) + '</strong></span>' : '') +
                  (meta.maxMarks !== undefined ? '<span>Max Marks: <strong>' + e(meta.maxMarks) + '</strong></span>' : '') +
                '</div>' + (meta.description ? '<div>' + e(meta.description) + '</div>' : '') + '</div>'
              : '') +
            (isApplication && meta.applicationId
              ? '<div class="sk-modal-extra"><div class="sk-modal-extra-meta">' +
                  '<span>Application ID: <strong>' + e(meta.applicationId) + '</strong></span>' +
                  (meta.status ? '<span>Status: <strong>' + e(meta.status) + '</strong></span>' : '') +
                  (meta.course ? '<span>Course: <strong>' + e(meta.course) + '</strong></span>' : '') +
                '</div></div>'
              : '') +
            '<div class="sk-modal-footer">' +
              (isAssignment && (meta.slug || meta.assignmentSlug || meta.assignmentId)
                ? '<a href="/assignments?highlight=' + encodeURIComponent(meta.slug || meta.assignmentSlug || meta.assignmentId) + '" class="sk-join-btn">Open Assignment</a>'
                : '') +
              (isApplication && user && user.studentId
                ? '<a href="/portfolio/' + encodeURIComponent(user.studentId) + '" class="sk-join-btn">Open Student Portal</a>'
                : '') +
              '<button type="button" class="sk-login-btn" id="sk-notif-modal-ok">Close</button>' +
            '</div>' +
          '</div>' +
        '</div>';
    }

    // Command Palette Modal
    if (state.cmdOpen) {
      html +=
        '<div class="sk-cmd-overlay" id="sk-cmd-overlay">' +
          '<div class="sk-cmd-dialog">' +
            '<input type="text" id="sk-cmd-input" class="sk-cmd-input" placeholder="Search notes chapters, CodeLab, Challenges, pages..." value="' + e(state.cmdQuery) + '" />' +
            '<div class="sk-cmd-list" id="sk-cmd-results"></div>' +
          '</div>' +
        '</div>';
    }

    // Floating WhatsApp Enquiry Button
    html +=
      '<a href="' + global.SKConfig.getWhatsAppEnquiryUrl() + '" target="_blank" rel="noopener noreferrer" class="sk-whatsapp-fab" aria-label="Chat with SK Classes on WhatsApp">' +
        icon('message', 16) + '<span>Enquiry</span>' +
      '</a>';

    // Floating Chat Widget (hidden on /chatbot)
    if (!onChatbotPage) {
      if (state.chatOpen) {
        html +=
          '<div class="sk-chat-panel" id="sk-widget-panel">' +
            '<div class="sk-chat-header">' +
              '<div style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:0.88rem;color:#0f2942">' +
                icon('sparkles', 16) + ' <span>SK AI Tutor</span>' +
              '</div>' +
              '<div style="display:flex;align-items:center;gap:6px">' +
                '<a href="/chatbot" title="Open Full Chat" style="font-size:0.75rem;font-weight:600;color:#1d4ed8">Full View</a>' +
                '<button type="button" class="sk-notif-close-x" id="sk-widget-clear" title="Clear session">' + icon('trash', 13) + '</button>' +
                '<button type="button" class="sk-notif-close-x" id="sk-widget-close" aria-label="Close chat">' + icon('x', 13) + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="sk-chat-messages" id="sk-widget-messages"></div>' +
            '<div class="sk-chat-quick">' +
              '<button type="button" class="sk-chat-chip" data-sk-wprompt="How does SK Classes admission work?">Admission guide</button>' +
              '<button type="button" class="sk-chat-chip" data-sk-wprompt="Explain binary search with dry run">Binary Search</button>' +
            '</div>' +
            '<form class="sk-chat-input-row" id="sk-widget-form">' +
              '<input type="text" class="sk-chat-input" id="sk-widget-input" placeholder="Ask coding or admission help..."' + (state.chatSending ? ' disabled' : '') + ' />' +
              '<button type="submit" class="sk-chat-send"' + (state.chatSending ? ' disabled' : '') + '>Send</button>' +
            '</form>' +
          '</div>';
      }
      html +=
        '<button type="button" class="sk-chat-fab" id="sk-widget-fab" aria-label="Toggle SK AI Tutor">' +
          icon('sparkles', 16) + '<span>' + (state.chatOpen ? 'Close AI' : 'SK AI Tutor') + '</span>' +
        '</button>';
    }

    box.innerHTML = html;

    if (state.cmdOpen) {
      renderCommandResults();
      var cmdOverlay = document.getElementById('sk-cmd-overlay');
      var cmdInput = document.getElementById('sk-cmd-input');
      if (cmdOverlay) {
        cmdOverlay.onclick = function (ev) {
          if (ev.target === cmdOverlay) {
            state.cmdOpen = false;
            renderOverlays();
          }
        };
      }
      if (cmdInput) {
        cmdInput.oninput = function () {
          state.cmdQuery = cmdInput.value;
          renderCommandResults();
        };
      }
    }

    if (state.selectedNotif) {
      var mb = document.getElementById('sk-notif-modal-backdrop');
      var mc = document.getElementById('sk-notif-modal-close');
      var mo = document.getElementById('sk-notif-modal-ok');
      var closeModal = function () { state.selectedNotif = null; renderOverlays(); };
      if (mb) mb.onclick = function (ev) { if (ev.target === mb) closeModal(); };
      if (mc) mc.onclick = closeModal;
      if (mo) mo.onclick = closeModal;
    }

    var fab = document.getElementById('sk-widget-fab');
    if (fab) {
      fab.onclick = function () {
        state.chatOpen = !state.chatOpen;
        renderOverlays();
        if (state.chatOpen) {
          loadWidgetHistory();
          var wi = document.getElementById('sk-widget-input');
          if (wi) wi.focus();
        }
      };
    }

    var wClose = document.getElementById('sk-widget-close');
    if (wClose) {
      wClose.onclick = function () { state.chatOpen = false; renderOverlays(); };
    }

    var wClear = document.getElementById('sk-widget-clear');
    if (wClear) {
      wClear.onclick = function () {
        if (TYPING_TIMER) global.clearInterval(TYPING_TIMER);
        state.chatMessages = [{ role: 'assistant', content: 'Chat cleared! How can I help you next?' }];
        renderWidgetMessages();
        global.fetch(
          global.SKConfig.apiUrl('/api/chatbot/history/' + encodeURIComponent(state.chatSessionId || getOrCreateChatSessionId())),
          { method: 'DELETE', credentials: 'include', headers: global.SKApi.getAuthHeaders({}, true) }
        ).catch(function () {});
      };
    }

    document.querySelectorAll('[data-sk-wprompt]').forEach(function (chip) {
      chip.onclick = function () {
        sendWidgetMessage(chip.getAttribute('data-sk-wprompt'));
      };
    });

    var wForm = document.getElementById('sk-widget-form');
    if (wForm) {
      wForm.onsubmit = function (ev) {
        ev.preventDefault();
        var wi = document.getElementById('sk-widget-input');
        if (wi && wi.value.trim()) {
          sendWidgetMessage(wi.value.trim());
        }
      };
    }

    if (state.chatOpen) {
      renderWidgetMessages();
    }
  }

  async function renderWidgetMessages() {
    var container = document.getElementById('sk-widget-messages');
    if (!container) return;

    var parts = [];
    for (var i = 0; i < state.chatMessages.length; i++) {
      var m = state.chatMessages[i];
      if (m.role === 'user') {
        parts.push('<div class="sk-chat-msg-user">' + e(m.content) + '</div>');
      } else if (m.content) {
        var rendered = await global.SKMarkdown.renderMarkdown(m.content);
        parts.push('<div class="sk-chat-msg-bot">' + rendered + '</div>');
      } else {
        parts.push('<div class="sk-chat-msg-bot"><div class="sk-typing-dots"><span></span><span></span><span></span></div></div>');
      }
    }
    container.innerHTML = parts.join('');
    container.scrollTop = container.scrollHeight;
  }

  async function sendWidgetMessage(text) {
    if (!text || state.chatSending) return;
    if (!state.chatSessionId) state.chatSessionId = getOrCreateChatSessionId();

    var inputEl = document.getElementById('sk-widget-input');
    if (inputEl) inputEl.value = '';

    state.chatMessages.push({ role: 'user', content: text });
    state.chatMessages.push({ role: 'assistant', content: '' });
    state.chatSending = true;
    renderWidgetMessages();

    try {
      var sendJson = function (sid) {
        return global.fetch(global.SKConfig.apiUrl('/api/chatbot/message'), {
          method: 'POST',
          credentials: 'include',
          headers: global.SKApi.getAuthHeaders(),
          body: JSON.stringify({
            sessionId: sid,
            message: text,
            pageContext: currentPath(),
          }),
        });
      };

      var res = await sendJson(state.chatSessionId);
      if (res.status === 403) {
        res = await sendJson(rotateChatSessionId());
      }
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) {
        throw new Error(data.error || 'Chatbot service returned HTTP ' + res.status);
      }

      var fullReply = String(data.reply || data.message || '');
      // Progressive word-chunk typing animation for reliable JSON delivery
      await animateWidgetReply(fullReply);
    } catch (err) {
      state.chatMessages[state.chatMessages.length - 1] = {
        role: 'assistant',
        content: 'SK AI Mentor error: ' + (err && err.message ? err.message : 'Unable to reach AI mentor service.'),
      };
      renderWidgetMessages();
    } finally {
      state.chatSending = false;
      var wi = document.getElementById('sk-widget-input');
      if (wi) { wi.disabled = false; wi.focus(); }
      var sb = document.querySelector('#sk-widget-form .sk-chat-send');
      if (sb) sb.disabled = false;
    }
  }

  function animateWidgetReply(fullText) {
    return new Promise(function (resolve) {
      if (TYPING_TIMER) global.clearInterval(TYPING_TIMER);
      var tokens = fullText.split(/(\s+)/);
      var cursor = 0;
      var stepSize = Math.max(2, Math.ceil(tokens.length / 26));
      var lastIdx = state.chatMessages.length - 1;

      if (tokens.length <= 4) {
        state.chatMessages[lastIdx] = { role: 'assistant', content: fullText };
        renderWidgetMessages();
        resolve();
        return;
      }

      TYPING_TIMER = global.setInterval(function () {
        cursor = Math.min(tokens.length, cursor + stepSize);
        state.chatMessages[lastIdx] = {
          role: 'assistant',
          content: tokens.slice(0, cursor).join(''),
        };
        renderWidgetMessages();
        if (cursor >= tokens.length) {
          global.clearInterval(TYPING_TIMER);
          TYPING_TIMER = null;
          resolve();
        }
      }, 28);
    });
  }

  function initShell() {
    var mounted = mountShellContainers();
    if (!mounted) {
      global.SKAuth.refreshSession();
      return;
    }

    renderHeader();
    renderFooter();
    renderOverlays();

    global.SKAuth.subscribe(function () {
      renderHeader();
    });

    global.SKNotifications.subscribe(function (snap) {
      state._notifSnap = snap;
      var wrap = document.getElementById('sk-notif-wrap');
      if (wrap) {
        var btn = document.getElementById('sk-notif-toggle');
        if (btn) {
          var badge = btn.querySelector('.sk-notif-badge');
          if (snap.unreadCount > 0) {
            var countStr = snap.unreadCount > 99 ? '99+' : String(snap.unreadCount);
            if (!badge) {
              badge = document.createElement('span');
              badge.className = 'sk-notif-badge';
              btn.appendChild(badge);
            }
            badge.textContent = countStr;
          } else if (badge) {
            badge.remove();
          }
        }
        if (state.notifOpen) {
          var existingDrop = document.getElementById('sk-notif-dropdown');
          if (existingDrop) {
            existingDrop.outerHTML = renderNotifDropdownHtml(snap);
            bindHeaderEvents();
          }
        }
      } else {
        renderHeader();
      }
    });

    global.SKAuth.refreshSession();

    document.addEventListener('click', function (ev) {
      if (state.notifOpen) {
        var wrap = document.getElementById('sk-notif-wrap');
        if (wrap && !wrap.contains(ev.target)) {
          state.notifOpen = false;
          renderHeader();
        }
      }
    });

    document.addEventListener('keydown', function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && String(ev.key || '').toLowerCase() === 'k') {
        ev.preventDefault();
        if (state.cmdOpen) {
          state.cmdOpen = false;
          renderOverlays();
        } else {
          openCommandPalette();
        }
      } else if (ev.key === 'Escape') {
        var changed = false;
        if (state.cmdOpen) { state.cmdOpen = false; changed = true; }
        if (state.selectedNotif) { state.selectedNotif = null; changed = true; }
        if (state.notifOpen) { state.notifOpen = false; renderHeader(); }
        if (changed) renderOverlays();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initShell);
  } else {
    initShell();
  }

  global.SKShell = {
    openCommandPalette: openCommandPalette,
    openChatWidget: function () {
      state.chatOpen = true;
      renderOverlays();
      loadWidgetHistory();
    },
  };
})(window);
