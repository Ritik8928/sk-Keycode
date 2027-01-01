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
  var WIDGET_RENDER_SEQ = 0;
  var LAST_AUTH_USER_KEY = '';
  var LAST_FAILED_WIDGET_PROMPT = '';

  var state = {
    mobileOpen: false,
    notifOpen: false,
    selectedNotif: null,
    chatOpen: false,
    chatSending: false,
    chatSessionId: '',
    chatHistoryLoadedFor: '',
    chatMessages: [
      {
        role: 'assistant',
        content: 'Hi! Ask me coding doubts or SK Classes course questions — powered by Groq AI.',
      },
    ],
  };

  function getEnquiryLoginUrl() {
    return '/auth/login?redirect=' + encodeURIComponent('/admission') + '&reason=enquiry_login_required';
  }

  function isProtectedEnquiryAnchor(anchor) {
    if (!anchor) return false;
    if (anchor.classList && anchor.classList.contains('sk-whatsapp-fab')) {
      return true;
    }
    var rawHref = anchor.getAttribute('href') || '';
    if (!rawHref || rawHref.charAt(0) === '#') return false;
    try {
      var parsed = new URL(rawHref, global.location.origin);
      if (parsed.origin !== global.location.origin) return false;
      return parsed.pathname === '/admission' || parsed.pathname === '/admission.html' || parsed.pathname === '/admission/';
    } catch (_) {
      return false;
    }
  }

  function currentPath() {
    return (global.location && global.location.pathname) || '/';
  }

  function isPasswordSetupAllowedPath(pathname) {
    var p = String(pathname || currentPath()).toLowerCase();
    return (
      p === '/auth/set-password' ||
      p === '/auth/set-password.html' ||
      p === '/auth/login' ||
      p === '/auth/login.html'
    );
  }

  function getForcedSetPasswordUrl() {
    var curTarget = ((global.location && global.location.pathname) || '/') + ((global.location && global.location.search) || '');
    if (
      curTarget &&
      curTarget !== '/' &&
      curTarget.charAt(0) === '/' &&
      curTarget.indexOf('//') !== 0 &&
      curTarget.indexOf('/auth/') !== 0
    ) {
      return '/auth/set-password?next=' + encodeURIComponent(curTarget);
    }
    return '/auth/set-password';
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
    if (t === 'WEBSITE_RECOMMENDATION' || t === 'RECOMMENDATION') return 'Recommendation';
    if (t === 'APPLICATION_STATUS') return 'Admission Update';
    if (t === 'ANNOUNCEMENT') return 'Announcement';
    return 'Announcement';
  }

  function getNotifTypeClass(n) {
    var t = String((n && n.type) || '').toUpperCase();
    if (t === 'APPLICATION_STATUS') {
      var st = String((n && n.metadata && n.metadata.status) || '').toUpperCase();
      return st === 'REJECTED' ? 'sk-notif-type-rejected' : 'sk-notif-type-approved';
    }
    if (t === 'WEBSITE_RECOMMENDATION' || t === 'RECOMMENDATION') return 'sk-notif-type-rec';
    return 'sk-notif-type-ann';
  }

  function getNotifBadgeLabel(n) {
    if (n && n.type === 'APPLICATION_STATUS' && n.metadata) {
      var parts = [];
      if (n.metadata.applicationId) parts.push(String(n.metadata.applicationId));
      if (n.metadata.statusLabel) parts.push(String(n.metadata.statusLabel));
      if (parts.length) return parts.join(' • ');
    }
    return getNotifAudienceLabel(n && n.audience);
  }

  function getNotifAudienceLabel(audience) {
    var a = String(audience || '').toUpperCase();
    if (a === 'GLOBAL') return 'Global';
    if (a === 'LOCAL_STUDENTS' || a === 'ALL_STUDENTS') return 'SK Classes Students';
    return '';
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

    var rightHtml = '';
    var onAdminPage = currentPath().indexOf('/admin') === 0;
    if (!isAdmin) {
      rightHtml += '<a href="/admission" class="sk-join-btn sk-desktop-join-btn">' + icon('graduation', 15) + ' Join Us</a>';
    }

    if (!(isAdmin && onAdminPage)) {
      rightHtml +=
        '<div class="sk-notif-wrap" id="sk-notif-wrap">' +
          '<button type="button" class="sk-notif-btn" id="sk-notif-toggle" aria-label="Notifications" title="Notifications">' +
            icon('bell', 17) +
            (user && notifState.unreadCount > 0
              ? '<span class="sk-notif-badge">' + (notifState.unreadCount > 99 ? '99+' : notifState.unreadCount) + '</span>'
              : '') +
          '</button>' +
          (state.notifOpen ? renderNotifDropdownHtml(notifState, user) : '') +
        '</div>';
    }

    if (user) {
      var targetPortal = isAdmin ? '/admin' : '/portfolio/' + encodeURIComponent(user.studentId || '');
      rightHtml +=
        '<div class="sk-nav-auth-group">' +
          '<a href="' + targetPortal + '" class="sk-user-pill" title="Open Portal">' +
            icon(isAdmin ? 'shield' : 'user', 15) +
            '<span class="sk-user-role-tag">' + (isAdmin ? 'Admin' : e(user.studentId)) + '</span>' +
            '<span>' + e((user.name || '').split(' ')[0] || 'User') + '</span>' +
          '</a>' +
          '<button type="button" class="sk-logout-btn" id="sk-logout-desktop" title="Sign Out" aria-label="Sign Out"' +
            (auth.isLoggingOut ? ' disabled' : '') + '>' +
            icon(auth.isLoggingOut ? 'loader' : 'logout', 15, auth.isLoggingOut ? 'sk-spin' : '') +
            '<span>' + (auth.isLoggingOut ? 'Signing out...' : 'Logout') + '</span>' +
          '</button>' +
        '</div>';
    } else {
      rightHtml +=
        '<div class="sk-nav-auth-group">' +
          '<a href="/auth/login" class="sk-login-btn">' + icon('login', 15) + ' Sign In</a>' +
        '</div>';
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
        : '<a href="/auth/login" class="sk-login-btn" style="justify-content:center">' + icon('login', 15) + ' Sign In</a>') +
    '</div>';

    header.innerHTML =
      '<div class="sk-nav-inner">' +
        '<a href="/" class="sk-brand">' +
          '<div class="sk-brand-logo-wrap"><img src="/logo.svg" alt="SK Classes — Key of Success Logo" class="sk-brand-logo-img" /></div>' +
          '<div class="sk-brand-text"><span class="sk-brand-name">SK <span class="sk-brand-name-accent">KeyCode</span></span><span class="sk-brand-tag">SK Classes &bull; Key of Success</span></div>' +
        '</a>' +
        '<div class="sk-nav-links">' + navHtml + '</div>' +
        '<div class="sk-nav-right">' +
          rightHtml +
          '<button type="button" class="sk-menu-btn" id="sk-mobile-menu-toggle" aria-label="Toggle Menu">' +
            icon(state.mobileOpen ? 'x' : 'menu', 21) +
          '</button>' +
        '</div>' +
      '</div>' +
      mobileHtml;

    bindHeaderEvents();
  }

  function renderNotifDropdownHtml(notifState, user) {
    if (!user) {
      return (
        '<div class="sk-notif-dropdown" id="sk-notif-dropdown">' +
          '<div class="sk-notif-head">' +
            '<span>Notifications</span>' +
            '<div class="sk-notif-head-actions">' +
              '<button type="button" class="sk-notif-close-x" id="sk-notif-close" aria-label="Close notifications">' + icon('x', 13) + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="sk-notif-empty" style="padding:22px 16px">' +
            '<p style="margin-bottom:12px;color:#334155;font-size:0.82rem;line-height:1.5">Sign in to view Admin Announcements and Website Recommendations tailored to your account.</p>' +
            '<a href="/auth/login" class="sk-login-btn" style="display:inline-flex">' + icon('login', 14) + ' Sign In</a>' +
          '</div>' +
        '</div>'
      );
    }

    var listHtml = '';
    if (!notifState.notifications.length) {
      listHtml = '<div class="sk-notif-empty">No active notifications, admission updates, or announcements right now.</div>';
    } else {
      listHtml = notifState.notifications.slice(0, 12).map(function (n) {
        var ts = formatNotifTimestamp(n.createdAt);
        var audLabel = getNotifBadgeLabel(n);
        var pri = String(n.priority || 'NORMAL').toUpperCase();
        var priHtml = (pri === 'URGENT' || pri === 'IMPORTANT') ? '<span class="sk-notif-pri-pill">' + e(pri) + '</span>' : '';
        return (
          '<button type="button" class="sk-notif-item ' + (!n.isRead ? 'sk-notif-item-unread' : '') + '" data-sk-notif-id="' + e(n.id) + '">' +
            '<div class="sk-notif-item-top">' +
              '<div style="display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap">' +
                '<span class="sk-notif-type ' + getNotifTypeClass(n) + '">' + e(getNotifCategory(n.type)) + '</span>' +
                (audLabel ? '<span class="sk-notif-aud-pill">' + e(audLabel) + '</span>' : '') +
                priHtml +
              '</div>' +
              '<span style="display:inline-flex;align-items:center;gap:4px">' +
                '<span class="sk-notif-status-pill ' + (!n.isRead ? 'unread' : 'read') + '">' + (!n.isRead ? 'Unread' : 'Read') + '</span>' +
                (!n.isRead ? '<span class="sk-notif-dot"></span>' : '') +
              '</span>' +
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
            '<p class="sk-footer-desc">Mentored by ' + e(cfg.founderName) + ' (' + e(cfg.designation) + '). Practical computer science mentorship, structured study notes, interactive CodeLab, 100 guided challenges, and classroom + online batches.</p>' +
            '<div class="sk-footer-meta">' +
              '<span>' + icon('pin', 14) + ' ' + e(cfg.address) + '</span>' +
              '<span>' + icon('phone', 14) + ' ' + e(cfg.phone) + '</span>' +
              '<span>' + icon('mail', 14) + ' ' + e(cfg.email) + '</span>' +
            '</div>' +
            '<div class="sk-social-row">' + buildSocialSvgs() + '</div>' +
          '</div>' +
          '<div>' +
            '<div class="sk-footer-col-title">Learning Paths</div>' +
            '<div class="sk-footer-link-list">' +
              '<a href="/notes" class="sk-footer-link">All Study Notes</a>' +
              '<a href="/notes/c" class="sk-footer-link">Foundations Track</a>' +
              '<a href="/notes/python" class="sk-footer-link">Problem Solving Track</a>' +
              '<a href="/notes/java" class="sk-footer-link">Core Engineering Track</a>' +
              '<a href="/notes/dsa" class="sk-footer-link">Structured Roadmaps</a>' +
              '<a href="/editor" class="sk-footer-link">Interactive CodeLab</a>' +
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
    if (state.chatHistoryLoadedFor === state.chatSessionId) return;
    try {
      var res = await global.fetch(
        global.SKConfig.apiUrl('/api/chatbot/history/' + encodeURIComponent(state.chatSessionId)),
        { credentials: 'include', headers: global.SKApi.getAuthHeaders({}, true) }
      );
      if (res.status === 403) {
        rotateChatSessionId();
        state.chatHistoryLoadedFor = state.chatSessionId;
        return;
      }
      if (!res.ok) return;
      var d = await res.json();
      state.chatHistoryLoadedFor = state.chatSessionId;
      if (d && Array.isArray(d.messages) && d.messages.length && !state.chatSending) {
        state.chatMessages = d.messages;
        renderWidgetMessages();
      }
    } catch (_) {}
  }

  function renderOverlays() {
    var box = document.getElementById('sk-shell-overlays');
    if (!box) return;

    var onChatbotPage = currentPath() === '/chatbot' || currentPath() === '/chatbot.html';
    var onAdminPage = currentPath().indexOf('/admin') === 0;
    var html = '';

    // Notification Detail Modal (Announcements & Website Recommendations)
    if (state.selectedNotif) {
      var n = state.selectedNotif;
      var ts = formatNotifTimestamp(n.createdAt);
      var audLabel = getNotifBadgeLabel(n);
      html +=
        '<div class="sk-modal-backdrop" id="sk-notif-modal-backdrop">' +
          '<div class="sk-modal-card">' +
            '<div class="sk-modal-head">' +
              '<div>' +
                '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
                  '<span class="sk-modal-tag ' + getNotifTypeClass(n) + '">' + e(getNotifCategory(n.type)) + '</span>' +
                  (audLabel ? '<span class="sk-notif-aud-pill">' + e(audLabel) + '</span>' : '') +
                '</div>' +
                '<h3 class="sk-modal-title">' + e(n.title) + '</h3>' +
                '<div class="sk-modal-time">' + icon('clock', 12) + ' ' + e(ts.dateText) + ' &bull; ' + e(ts.timeText) + '</div>' +
              '</div>' +
              '<button type="button" class="sk-notif-close-x" id="sk-notif-modal-close" aria-label="Close">' + icon('x', 14) + '</button>' +
            '</div>' +
            '<div class="sk-modal-msg">' + e(n.message) + '</div>' +
            '<div class="sk-modal-footer">' +
              '<button type="button" class="sk-login-btn" id="sk-notif-modal-ok">Close</button>' +
            '</div>' +
          '</div>' +
        '</div>';
    }

    // Floating WhatsApp Enquiry Button (hidden on Admin Console)
    if (!onAdminPage) {
      html +=
        '<a href="' + global.SKConfig.getWhatsAppEnquiryUrl() + '" target="_blank" rel="noopener noreferrer" class="sk-whatsapp-fab" aria-label="Chat with SK Classes on WhatsApp">' +
          icon('message', 16) + '<span>Enquiry</span>' +
        '</a>';
    }

    // Floating Chat Widget (available across portal except full-page /chatbot and Admin Console)
    if (!onChatbotPage && !onAdminPage) {
      if (state.chatOpen) {
        html +=
          '<div class="sk-chat-panel" id="sk-widget-panel">' +
            '<div class="sk-chat-header">' +
              '<div style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:0.88rem;color:#111827">' +
                icon('sparkles', 16) + ' <span>SK AI Tutor</span>' +
              '</div>' +
              '<div style="display:flex;align-items:center;gap:6px">' +
                '<a href="/chatbot" title="Open Full Chat" style="font-size:0.75rem;font-weight:600;color:#dc2626">Full View</a>' +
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
              '<button type="submit" class="sk-chat-send" id="sk-widget-send"' + (state.chatSending ? ' disabled' : '') + '>' + (state.chatSending ? 'Sending...' : 'Send') + '</button>' +
            '</form>' +
          '</div>';
      }
      html +=
        '<button type="button" class="sk-chat-fab" id="sk-widget-fab" aria-label="Toggle SK AI Tutor">' +
          icon('sparkles', 16) + '<span>' + (state.chatOpen ? 'Close AI' : 'SK AI Tutor') + '</span>' +
        '</button>';
    }

    box.innerHTML = html;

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

  function setWidgetBusy(busy) {
    state.chatSending = Boolean(busy);
    var wi = document.getElementById('sk-widget-input');
    var sb = document.getElementById('sk-widget-send') || document.querySelector('#sk-widget-form .sk-chat-send');
    if (wi) wi.disabled = state.chatSending;
    if (sb) {
      sb.disabled = state.chatSending;
      sb.textContent = state.chatSending ? 'Sending...' : 'Send';
    }
  }

  async function renderWidgetMessages() {
    var container = document.getElementById('sk-widget-messages');
    if (!container) return;
    var seq = ++WIDGET_RENDER_SEQ;

    var parts = [];
    for (var i = 0; i < state.chatMessages.length; i++) {
      var m = state.chatMessages[i];
      if (m.role === 'user') {
        parts.push('<div class="sk-chat-msg-user">' + e(m.content) + '</div>');
      } else if (m.isError) {
        parts.push(
          '<div class="sk-chat-msg-error">' +
            '<div>' + e(m.content) + '</div>' +
            (LAST_FAILED_WIDGET_PROMPT ? '<button type="button" class="sk-chat-retry-btn" data-sk-wretry="1">Retry</button>' : '') +
          '</div>'
        );
      } else if (m.content) {
        var rendered = await global.SKMarkdown.renderMarkdown(m.content);
        if (seq !== WIDGET_RENDER_SEQ) return;
        parts.push('<div class="sk-chat-msg-bot">' + rendered + '</div>');
      } else {
        parts.push('<div class="sk-chat-msg-bot"><div class="sk-typing-dots"><span></span><span></span><span></span></div></div>');
      }
    }
    if (seq !== WIDGET_RENDER_SEQ) return;
    container.innerHTML = parts.join('');
    container.scrollTop = container.scrollHeight;
    container.querySelectorAll('[data-sk-wretry]').forEach(function (btn) {
      btn.onclick = function () {
        if (LAST_FAILED_WIDGET_PROMPT && !state.chatSending) {
          sendWidgetMessage(LAST_FAILED_WIDGET_PROMPT);
        }
      };
    });
  }

  async function sendWidgetMessage(text) {
    var cleanText = String(text || '').trim();
    if (!cleanText || state.chatSending) return;
    if (!state.chatSessionId) state.chatSessionId = getOrCreateChatSessionId();

    LAST_FAILED_WIDGET_PROMPT = cleanText;
    var inputEl = document.getElementById('sk-widget-input');
    if (inputEl) inputEl.value = '';

    setWidgetBusy(true);
    state.chatMessages.push({ role: 'user', content: cleanText });
    state.chatMessages.push({ role: 'assistant', content: '' });
    renderWidgetMessages();

    var controller = typeof global.AbortController === 'function' ? new global.AbortController() : null;
    var timerId = controller ? global.setTimeout(function () { controller.abort(); }, 35000) : null;

    try {
      var sendJson = function (sid) {
        return global.fetch(global.SKConfig.apiUrl('/api/chatbot/message'), {
          method: 'POST',
          credentials: 'include',
          headers: global.SKApi.getAuthHeaders(),
          signal: controller ? controller.signal : undefined,
          body: JSON.stringify({
            sessionId: sid,
            message: cleanText,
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

      var fullReply = String(data.reply || data.message || '').trim();
      if (!fullReply) throw new Error('AI Tutor returned an empty response.');
      LAST_FAILED_WIDGET_PROMPT = '';
      await animateWidgetReply(fullReply);
    } catch (err) {
      var errText = err && err.name === 'AbortError'
        ? 'Request timed out waiting for AI Tutor response. Please retry.'
        : (err && err.message ? err.message : 'Unable to reach AI Tutor service.');
      state.chatMessages[state.chatMessages.length - 1] = {
        role: 'assistant',
        isError: true,
        content: errText,
      };
      renderWidgetMessages();
    } finally {
      if (timerId) global.clearTimeout(timerId);
      setWidgetBusy(false);
      var wi = document.getElementById('sk-widget-input');
      if (wi) wi.focus();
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

    global.SKAuth.subscribe(function (snap) {
      if (snap && snap.hydrated && snap.user && snap.user.hasPassword === false && !isPasswordSetupAllowedPath()) {
        global.location.replace(getForcedSetPasswordUrl());
        return;
      }
      var uKey = snap && snap.user ? String(snap.user.studentId || snap.user.id || '') : 'guest';
      if (LAST_AUTH_USER_KEY && LAST_AUTH_USER_KEY !== uKey) {
        state.chatSessionId = getOrCreateChatSessionId();
        state.chatHistoryLoadedFor = '';
        state.chatMessages = [
          {
            role: 'assistant',
            content: 'Hi! Ask me coding doubts or SK Classes course questions — powered by Groq AI.',
          },
        ];
        if (state.chatOpen) {
          loadWidgetHistory();
          renderWidgetMessages();
        }
      }
      LAST_AUTH_USER_KEY = uKey;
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
            var curUser = global.SKAuth.getState().user;
            existingDrop.outerHTML = renderNotifDropdownHtml(snap, curUser);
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

      if (ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) {
        return;
      }
      var anchor = ev.target && ev.target.closest ? ev.target.closest('a') : null;
      var snap = global.SKAuth.getState();

      if (anchor && snap && snap.user && snap.user.hasPassword === false) {
        var rawHref = anchor.getAttribute('href') || '';
        if (rawHref && rawHref.charAt(0) !== '#') {
          try {
            var parsedAnchor = new URL(rawHref, global.location.origin);
            if (parsedAnchor.origin === global.location.origin && !isPasswordSetupAllowedPath(parsedAnchor.pathname)) {
              ev.preventDefault();
              if (!isPasswordSetupAllowedPath(currentPath())) {
                global.location.replace(getForcedSetPasswordUrl());
              } else {
                global.SKToast.error('Please save a new password before continuing.');
              }
              return;
            }
          } catch (_) {}
        }
      }

      if (!isProtectedEnquiryAnchor(anchor)) return;

      if (snap && snap.user) return;

      ev.preventDefault();
      if (snap && snap.hydrated) {
        global.location.assign(getEnquiryLoginUrl());
        return;
      }

      var targetHref = anchor.getAttribute('href') || '/admission';
      var openBlank = anchor.getAttribute('target') === '_blank';
      global.SKAuth.refreshSession().then(function (liveUser) {
        if (liveUser) {
          if (openBlank) {
            global.open(targetHref, '_blank', 'noopener,noreferrer');
          } else {
            global.location.assign(targetHref);
          }
        } else {
          global.location.assign(getEnquiryLoginUrl());
        }
      });
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        var changed = false;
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
    openChatWidget: function () {
      state.chatOpen = true;
      renderOverlays();
      loadWidgetHistory();
    },
  };
})(window);
