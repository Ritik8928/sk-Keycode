/* SK KeyCode — Modern Student Dashboard & Personal Portfolio Controller */
(function (global) {
  'use strict';

  var e = global.SKApi.escapeHtml;
  var safeHref = global.SKApi.sanitizeHref;

  var PREFS_KEY = 'sk_student_dash_prefs';

  var state = {
    targetKey: '',
    currentUser: null,
    canSelfEdit: false,
    canAdminEdit: false,
    dash: null,
    recentChallengeSubs: [],
    activeView: 'dashboard', // 'dashboard' | 'projects' | 'assignments' | 'settings' | 'contact'
    settingsTab: 'profile',  // 'profile' | 'password' | 'notifications' | 'appearance'
    settingsExpanded: false,
    mobileSidebarOpen: false,
    bellOpen: false,
    userMenuOpen: false,
    openAsgId: null,
    asgSubmitting: false,
    contactSubmitting: false,
    pwSubmitting: false,
    pwShow: { current: false, next: false, confirm: false },
    modalState: null,
    notifSnap: { notifications: [], unreadCount: 0, loading: false },
  };

  function getPrefs() {
    var defaults = { compact: false, notifAlerts: true, showXpDetails: true };
    try {
      var raw = global.localStorage.getItem(PREFS_KEY);
      if (!raw) return defaults;
      return Object.assign(defaults, JSON.parse(raw) || {});
    } catch (_) {
      return defaults;
    }
  }

  function savePrefs(patch) {
    var next = Object.assign(getPrefs(), patch || {});
    try {
      global.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch (_) {}
    applyPrefsToDom(next);
    return next;
  }

  function applyPrefsToDom(prefs) {
    var p = prefs || getPrefs();
    document.body.classList.toggle('sd-compact', Boolean(p.compact));
  }

  function svgIcon(name, size) {
    var s = size || 17;
    var map = {
      home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
      code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
      clipboard: '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
      settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
      chevronDown: '<path d="m6 9 6 6 6-6"/>',
      mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
      logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
      bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
      menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
      x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
      graduation: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
      chart: '<path d="M3 3v18h18"/><path d="M7 16v-4"/><path d="M12 16V8"/><path d="M17 16v-7"/>',
      megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
      activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
      trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
      fileText: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/>',
      award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
      check: '<polyline points="20 6 9 17 4 12"/>',
      info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
      gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
      book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
      external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
      download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
      arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
      user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
      lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
      eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
      eyeOff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/>',
      sliders: '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="1" x2="7" y1="14" y2="14"/><line x1="9" x2="15" y1="8" y2="8"/><line x1="17" x2="23" y1="16" y2="16"/>',
      plus: '<line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/>',
      youtube: '<rect x="2" y="6" width="20" height="12" rx="4"/><path d="m10 9 5 3-5 3Z" fill="currentColor" stroke="none"/>',
      send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
      github: '<path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>',
    };
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + s + '" height="' + s +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (map[name] || '') + '</svg>'
    );
  }

  function brandLogoSvg() {
    return (
      '<svg viewBox="0 0 72 52" class="sd-brand-monogram" aria-hidden="true">' +
        '<text x="7" y="42" fill="#ffffff" font-family="Plus Jakarta Sans, Inter, sans-serif" font-weight="800" font-size="44">S</text>' +
        '<path d="M35 8 L42 8 L42 22 L56 8 L65 8 L48 25 L66 44 L56 44 L42 29 L42 44 L35 44 Z" fill="#e53935"/>' +
      '</svg>'
    );
  }

  function bannerArtSvg() {
    return (
      '<svg viewBox="0 0 240 130" class="sd-banner-art" aria-hidden="true">' +
        '<defs>' +
          '<radialGradient id="sdBannerGlow" cx="65%" cy="62%" r="55%">' +
            '<stop offset="0%" stop-color="#ef4444" stop-opacity="0.45"/>' +
            '<stop offset="100%" stop-color="#230406" stop-opacity="0"/>' +
          '</radialGradient>' +
        '</defs>' +
        '<rect x="0" y="0" width="240" height="130" fill="url(#sdBannerGlow)"/>' +
        '<text x="155" y="40" fill="rgba(255,255,255,0.12)" font-family="JetBrains Mono, monospace" font-weight="800" font-size="30">&lt;/&gt;</text>' +
        '<ellipse cx="145" cy="116" rx="88" ry="12" fill="rgba(220,38,38,0.28)"/>' +
        '<g transform="translate(62,74)">' +
          '<rect x="0" y="20" width="52" height="11" rx="3" fill="#991b1b" stroke="#f87171" stroke-width="0.8"/>' +
          '<rect x="4" y="10" width="46" height="10" rx="2.5" fill="#dc2626" stroke="#fca5a5" stroke-width="0.8"/>' +
          '<rect x="8" y="2" width="40" height="8" rx="2" fill="#ef4444"/>' +
          '<line x1="12" y1="6" x2="42" y2="6" stroke="#fecaca" stroke-width="1"/>' +
        '</g>' +
        '<g transform="translate(120,24)">' +
          '<rect x="6" y="4" width="84" height="58" rx="5" fill="#27272a" stroke="#52525b" stroke-width="1.4"/>' +
          '<rect x="10" y="8" width="76" height="50" rx="3" fill="#18181b"/>' +
          '<text x="34" y="41" fill="#ffffff" font-family="Plus Jakarta Sans, sans-serif" font-weight="800" font-size="22">S</text>' +
          '<text x="48" y="41" fill="#ef4444" font-family="Plus Jakarta Sans, sans-serif" font-weight="800" font-size="22">K</text>' +
          '<path d="M-2 64 L98 64 L106 76 L-10 76 Z" fill="#3f3f46" stroke="#52525b" stroke-width="1"/>' +
        '</g>' +
      '</svg>'
    );
  }

  function graduateSilhouetteSvg() {
    return (
      '<svg viewBox="0 0 64 64" width="60" height="60" aria-hidden="true">' +
        '<path d="M32 6 8 17l24 11 24-11-24-11Z" fill="#c62828"/>' +
        '<path d="M18 23v8c0 5 6.3 9 14 9s14-4 14-9v-8l-14 6.5L18 23Z" fill="#c62828" opacity="0.9"/>' +
        '<path d="M51 20v12" stroke="#c62828" stroke-width="2.6" stroke-linecap="round"/>' +
        '<circle cx="51" cy="34" r="2.2" fill="#c62828"/>' +
        '<circle cx="32" cy="31" r="10.5" fill="#c62828"/>' +
        '<path d="M12 58c1.5-10 9.5-15 20-15s18.5 5 20 15H12Z" fill="#c62828"/>' +
      '</svg>'
    );
  }

  function trophyShieldSvg(unlocked) {
    var shieldFill = unlocked ? '#8e1111' : '#9ca3af';
    var shieldStroke = unlocked ? '#e53935' : '#cbd5e1';
    var cupColor = unlocked ? '#fbbf24' : '#e5e7eb';
    return (
      '<svg viewBox="0 0 80 86" class="sd-trophy-shield" aria-hidden="true">' +
        '<polygon points="40,4 74,22 74,64 40,82 6,64 6,22" fill="' + shieldFill + '" stroke="' + shieldStroke + '" stroke-width="3.5"/>' +
        '<polygon points="40,10 68,25 68,61 40,76 12,61 12,25" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.2"/>' +
        '<path d="M30 28h20v11a10 10 0 0 1-20 0V28Z" fill="' + cupColor + '"/>' +
        '<path d="M30 31h-5a3.5 3.5 0 0 0 0 7h5M50 31h5a3.5 3.5 0 0 1 0 7h-5" fill="none" stroke="' + cupColor + '" stroke-width="2.5" stroke-linecap="round"/>' +
        '<rect x="37" y="48" width="6" height="8" fill="' + cupColor + '"/>' +
        '<rect x="31" y="56" width="18" height="4.5" rx="1.5" fill="' + cupColor + '"/>' +
      '</svg>'
    );
  }

  function computeAvatarInitials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'SK';
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  function resolveStudentKey() {
    var params = new URLSearchParams(global.location.search);
    if (params.get('studentId')) return params.get('studentId');
    var parts = global.location.pathname.replace(/^\/+|\/+$/g, '').split('/');
    if (parts[0] === 'portfolio' && parts[1] && parts[1] !== 'view.html' && parts[1] !== 'index.html') {
      return decodeURIComponent(parts[1]);
    }
    return '';
  }

  function formatShortDate(iso) {
    if (!iso) return '-';
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatDateTimeDot(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    var dtStr = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    var tmStr = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    return dtStr + ' \u2022 ' + tmStr;
  }

  function getAnnouncementsForView() {
    var base = (state.dash && state.dash.announcements) || [];
    if (state.canSelfEdit && state.notifSnap && Array.isArray(state.notifSnap.notifications)) {
      var readMap = {};
      state.notifSnap.notifications.forEach(function (n) {
        readMap[n.id] = Boolean(n.isRead);
      });
      if (state.notifSnap.notifications.length) {
        return state.notifSnap.notifications.map(function (n) {
          return n;
        });
      }
      return base.map(function (n) {
        return Object.prototype.hasOwnProperty.call(readMap, n.id)
          ? Object.assign({}, n, { isRead: readMap[n.id] })
          : n;
      });
    }
    return base;
  }

  function renderBellDropdownHtml(notifs, unreadCount) {
    var listHtml = notifs.length
      ? notifs.slice(0, 10).map(function (n) {
          return (
            '<button type="button" class="sk-notif-item ' + (!n.isRead ? 'sk-notif-item-unread' : '') + '" data-sd-notif-id="' + e(n.id) + '">' +
              '<div class="sk-notif-item-top">' +
                '<span class="sk-notif-type ' + (n.type === 'WEBSITE_RECOMMENDATION' ? 'sk-notif-type-rec' : 'sk-notif-type-ann') + '">' +
                  e(n.type === 'WEBSITE_RECOMMENDATION' ? 'Recommendation' : (n.type === 'APPLICATION_STATUS' ? 'Admission' : 'Announcement')) +
                '</span>' +
                '<span class="sk-notif-status-pill ' + (!n.isRead ? 'unread' : 'read') + '">' + (!n.isRead ? 'Unread' : 'Read') + '</span>' +
              '</div>' +
              '<div class="sk-notif-item-title">' + e(n.title) + '</div>' +
              '<div class="sk-notif-item-msg">' + e(n.message) + '</div>' +
              '<div class="sk-notif-item-meta"><span>' + e(formatShortDate(n.createdAt)) + '</span></div>' +
            '</button>'
          );
        }).join('')
      : '<div class="sk-notif-empty">No announcements or notifications right now.</div>';

    return (
      '<div class="sk-notif-dropdown" id="sd-notif-dropdown">' +
        '<div class="sk-notif-head">' +
          '<span>Notifications (' + Number(unreadCount || 0) + ')</span>' +
          '<div class="sk-notif-head-actions">' +
            (unreadCount > 0 && state.canSelfEdit ? '<button type="button" class="sk-notif-mark-all" id="sd-mark-all-btn">Mark all read</button>' : '') +
            '<button type="button" class="sk-notif-close-x" id="sd-notif-close-x" aria-label="Close notifications">' + svgIcon('x', 13) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="sk-notif-list">' + listHtml + '</div>' +
      '</div>'
    );
  }

  function renderSidebarHtml() {
    var v = state.activeView;
    var isSettings = v === 'settings';
    return (
      '<aside class="sd-sidebar' + (state.mobileSidebarOpen ? ' open' : '') + '" id="sd-sidebar">' +
        '<a href="/" class="sd-sidebar-brand">' +
          brandLogoSvg() +
          '<div class="sd-brand-title">SK <span>KeyCode</span></div>' +
          '<div class="sd-brand-sub">SK CLASSES &bull; KEY OF SUCCESS</div>' +
        '</a>' +
        '<nav class="sd-side-nav" aria-label="Student Dashboard Navigation">' +
          '<button type="button" class="sd-nav-item ' + (v === 'dashboard' ? 'active' : '') + '" data-sd-nav="dashboard">' +
            '<span class="sd-nav-item-main">' + svgIcon('home', 18) + '<span>Dashboard</span></span>' +
          '</button>' +
          '<button type="button" class="sd-nav-item ' + (v === 'projects' ? 'active' : '') + '" data-sd-nav="projects">' +
            '<span class="sd-nav-item-main">' + svgIcon('code', 18) + '<span>Projects</span></span>' +
          '</button>' +
          '<button type="button" class="sd-nav-item ' + (v === 'assignments' ? 'active' : '') + '" data-sd-nav="assignments">' +
            '<span class="sd-nav-item-main">' + svgIcon('clipboard', 18) + '<span>Assignments</span></span>' +
          '</button>' +
          '<button type="button" class="sd-nav-item ' + (isSettings ? 'active ' : '') + (state.settingsExpanded ? 'expanded' : '') + '" id="sd-settings-toggle" aria-expanded="' + (state.settingsExpanded ? 'true' : 'false') + '">' +
            '<span class="sd-nav-item-main">' + svgIcon('settings', 18) + '<span>Settings</span></span>' +
            '<span class="sd-nav-chevron">' + svgIcon('chevronDown', 16) + '</span>' +
          '</button>' +
          (state.settingsExpanded
            ? ('<div class="sd-subnav" id="sd-settings-subnav">' +
                '<button type="button" class="sd-subnav-item ' + (isSettings && state.settingsTab === 'profile' ? 'active' : '') + '" data-sd-settings-tab="profile">' + svgIcon('user', 14) + '<span>Profile Settings</span></button>' +
                (state.canSelfEdit
                  ? '<button type="button" class="sd-subnav-item ' + (isSettings && state.settingsTab === 'password' ? 'active' : '') + '" data-sd-settings-tab="password">' + svgIcon('lock', 14) + '<span>Change Password</span></button>'
                  : '') +
                '<button type="button" class="sd-subnav-item ' + (isSettings && state.settingsTab === 'notifications' ? 'active' : '') + '" data-sd-settings-tab="notifications">' + svgIcon('bell', 14) + '<span>Notification Settings</span></button>' +
                '<button type="button" class="sd-subnav-item ' + (isSettings && state.settingsTab === 'appearance' ? 'active' : '') + '" data-sd-settings-tab="appearance">' + svgIcon('sliders', 14) + '<span>Appearance</span></button>' +
              '</div>')
            : '') +
          '<button type="button" class="sd-nav-item ' + (v === 'contact' ? 'active' : '') + '" data-sd-nav="contact">' +
            '<span class="sd-nav-item-main">' + svgIcon('mail', 18) + '<span>Contact</span></span>' +
          '</button>' +
          '<button type="button" class="sd-nav-item sd-nav-logout" id="sd-sidebar-logout">' +
            '<span class="sd-nav-item-main">' + svgIcon('logout', 18) + '<span>Logout</span></span>' +
          '</button>' +
        '</nav>' +
        '<a href="/notes" class="sd-side-promo">' +
          '<span style="color:#e53935">' + svgIcon('graduation', 24) + '</span>' +
          '<div class="sd-side-promo-text">Learn &bull; Practice &bull; Grow<br/>with SK KeyCode</div>' +
        '</a>' +
      '</aside>' +
      '<div class="sd-sidebar-backdrop' + (state.mobileSidebarOpen ? ' open' : '') + '" id="sd-sidebar-backdrop"></div>'
    );
  }

  function renderTopbarHtml() {
    var pf = state.dash.portfolio;
    var initials = computeAvatarInitials(pf.name);
    var notifs = getAnnouncementsForView();
    var unreadCount = state.canSelfEdit
      ? (state.notifSnap && typeof state.notifSnap.unreadCount === 'number' ? state.notifSnap.unreadCount : notifs.filter(function (n) { return !n.isRead; }).length)
      : notifs.filter(function (n) { return !n.isRead; }).length;

    return (
      '<header class="sd-topbar">' +
        '<div class="sd-topbar-left">' +
          '<button type="button" class="sd-mobile-burger" id="sd-mobile-burger" aria-label="Open menu">' + svgIcon('menu', 19) + '</button>' +
          (state.canAdminEdit && !state.canSelfEdit
            ? '<a href="/admin" class="sd-admin-view-pill">&larr; Admin Console</a>' +
              '<button type="button" class="sd-btn-outline" id="sd-admin-edit-btn">Admin Edit Student</button>'
            : '') +
        '</div>' +
        '<div class="sd-topbar-right">' +
          '<div class="sd-bell-wrap" id="sd-bell-wrap">' +
            '<button type="button" class="sd-bell-btn" id="sd-bell-toggle" aria-label="Notifications">' +
              svgIcon('bell', 20) +
              (unreadCount > 0 ? '<span class="sd-bell-badge">' + (unreadCount > 99 ? '99+' : unreadCount) + '</span>' : '') +
            '</button>' +
            (state.bellOpen ? renderBellDropdownHtml(notifs, unreadCount) : '') +
          '</div>' +
          '<div class="sd-user-menu-wrap" id="sd-user-menu-wrap">' +
            '<button type="button" class="sd-user-trigger" id="sd-user-trigger" aria-expanded="' + (state.userMenuOpen ? 'true' : 'false') + '">' +
              '<span class="sd-avatar-circle" id="sd-avatar-initials">' + e(initials) + '</span>' +
              '<span class="sd-user-fullname">' + e(pf.name) + '</span>' +
              svgIcon('chevronDown', 15) +
            '</button>' +
            (state.userMenuOpen
              ? ('<div class="sd-user-dropdown">' +
                  '<div class="sd-user-drop-head">' +
                    '<div style="font-size:0.84rem;font-weight:700;color:#171717">' + e(pf.name) + '</div>' +
                    '<div style="font-size:0.74rem;color:#666666">' + e(pf.email) + '</div>' +
                  '</div>' +
                  '<button type="button" class="sd-user-drop-item" data-sd-menu-view="settings:profile">' + svgIcon('user', 14) + ' Profile Settings</button>' +
                  (state.canSelfEdit ? '<button type="button" class="sd-user-drop-item" data-sd-menu-view="settings:password">' + svgIcon('lock', 14) + ' Change Password</button>' : '') +
                  '<a href="/notes" class="sd-user-drop-item">' + svgIcon('book', 14) + ' Learn Curriculum</a>' +
                  '<a href="/editor" class="sd-user-drop-item">' + svgIcon('code', 14) + ' Open CodeLab</a>' +
                  '<a href="/practice" class="sd-user-drop-item">' + svgIcon('trophy', 14) + ' Coding Challenges</a>' +
                  '<button type="button" class="sd-user-drop-item danger" id="sd-dropdown-logout">' + svgIcon('logout', 14) + ' Logout</button>' +
                '</div>')
              : '') +
          '</div>' +
        '</div>' +
      '</header>'
    );
  }

  function renderStudentDetailsCardHtml() {
    var idInfo = state.dash.identity || {};
    var rows = [
      { label: 'Registration ID', val: idInfo.registrationId || '-' },
      { label: 'Student ID', val: idInfo.studentId || '-' },
      { label: 'Course', val: idInfo.course || '-' },
    ];

    return (
      '<section class="sd-card">' +
        '<div class="sd-card-head" style="margin-bottom:10px">' +
          '<h2 class="sd-card-title-row">Your Student Details</h2>' +
        '</div>' +
        '<div class="sd-details-body">' +
          '<div class="sd-details-avatar">' + graduateSilhouetteSvg() + '</div>' +
          '<div class="sd-id-rows">' +
            rows.map(function (r) {
              return (
                '<div class="sd-id-row">' +
                  '<span class="sd-id-label">' + e(r.label) + '</span>' +
                  '<span class="sd-id-badge" title="' + e(r.val) + '">' + e(r.val) + '</span>' +
                '</div>'
              );
            }).join('') +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  function renderCourseProgressCardHtml() {
    var cp = state.dash.courseProgress || {};
    var overall = Math.max(0, Math.min(100, Number(cp.overallPercentage || 0)));
    var courses = cp.featuredCourses || [];
    var r = 58;
    var circ = 2 * Math.PI * r;
    var offset = circ * (1 - overall / 100);

    return (
      '<section class="sd-card">' +
        '<div class="sd-card-head">' +
          '<h2 class="sd-card-title-row"><span class="sd-card-icon">' + svgIcon('chart', 18) + '</span><span>Your Course Progress</span></h2>' +
          '<button type="button" class="sd-view-all" id="sd-open-all-courses">View All &rarr;</button>' +
        '</div>' +
        '<div class="sd-progress-body">' +
          '<div class="sd-ring-wrap">' +
            '<svg viewBox="0 0 144 144" width="152" height="152" aria-label="Overall Course Progress ' + overall + '%">' +
              '<circle cx="72" cy="72" r="' + r + '" fill="none" stroke="#eceef2" stroke-width="14"/>' +
              '<circle cx="72" cy="72" r="' + r + '" fill="none" stroke="#c62828" stroke-width="14" stroke-linecap="round" ' +
                'stroke-dasharray="' + circ.toFixed(2) + '" stroke-dashoffset="' + offset.toFixed(2) + '" ' +
                'transform="rotate(-90 72 72)"/>' +
            '</svg>' +
            '<div class="sd-ring-center">' +
              '<span class="sd-ring-pct">' + overall + '%</span>' +
              '<span class="sd-ring-lbl">Overall Progress</span>' +
            '</div>' +
          '</div>' +
          '<div class="sd-bars-list">' +
            (courses.length
              ? courses.slice(0, 4).map(function (c) {
                  var pct = Math.max(0, Math.min(100, Number(c.percentage || 0)));
                  return (
                    '<div>' +
                      '<div class="sd-bar-head">' +
                        '<span class="sd-bar-name">' + e(c.name) + '</span>' +
                        '<span class="sd-bar-pct">' + pct + '%</span>' +
                      '</div>' +
                      '<div class="sd-bar-track"><div class="sd-bar-fill" style="width:' + pct + '%"></div></div>' +
                    '</div>'
                  );
                }).join('')
              : '<div class="sd-empty">Start any chapter in <a href="/notes" style="color:#c62828;font-weight:700">Learn</a> to track your course progress.</div>') +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  function renderAnnouncementsCardHtml() {
    var list = getAnnouncementsForView();
    return (
      '<section class="sd-card">' +
        '<div class="sd-card-head">' +
          '<h2 class="sd-card-title-row"><span class="sd-card-icon">' + svgIcon('megaphone', 18) + '</span><span>Announcements</span></h2>' +
          '<button type="button" class="sd-view-all" id="sd-open-all-ann">View All &rarr;</button>' +
        '</div>' +
        (list.length
          ? ('<div class="sd-ann-list">' +
              list.slice(0, 3).map(function (n) {
                var isUnread = !n.isRead;
                var leftBadge = isUnread
                  ? '<span class="sd-ann-new-pill">NEW</span>'
                  : (n.type === 'WEBSITE_RECOMMENDATION'
                      ? '<span class="sd-ann-icon-circle gift">' + svgIcon('gift', 15) + '</span>'
                      : '<span class="sd-ann-icon-circle">' + svgIcon('info', 15) + '</span>');
                return (
                  '<button type="button" class="sd-ann-item ' + (isUnread ? 'unread' : '') + '" data-sd-ann-open="' + e(n.id) + '">' +
                    '<div>' + leftBadge + '</div>' +
                    '<div style="min-width:0">' +
                      '<div class="sd-ann-title">' + e(n.title) + '</div>' +
                      '<div class="sd-ann-desc">' + e(n.message) + '</div>' +
                    '</div>' +
                    '<div class="sd-ann-date">' +
                      '<span>' + e(formatShortDate(n.createdAt)) + '</span>' +
                      '<span class="sd-ann-dot ' + (isUnread ? 'unread' : '') + '"></span>' +
                    '</div>' +
                  '</button>'
                );
              }).join('') +
            '</div>')
          : '<div class="sd-empty" style="margin:auto 0">No announcements published right now.</div>') +
      '</section>'
    );
  }

  function renderRecentActivityCardHtml() {
    var list = (state.dash && state.dash.recentActivities) || [];
    return (
      '<section class="sd-card">' +
        '<div class="sd-card-head">' +
          '<h2 class="sd-card-title-row"><span class="sd-card-icon">' + svgIcon('activity', 18) + '</span><span>Recent Activity</span></h2>' +
          '<button type="button" class="sd-view-all" id="sd-open-all-activity">View All &rarr;</button>' +
        '</div>' +
        (list.length
          ? ('<div class="sd-timeline">' +
              list.slice(0, 4).map(function (act) {
                var ic = act.icon === 'trophy' ? 'trophy' : (act.icon === 'award' ? 'award' : (act.icon === 'info' ? 'info' : 'check'));
                return (
                  '<div class="sd-timeline-item">' +
                    '<div class="sd-timeline-node">' + svgIcon(ic, 13) + '</div>' +
                    '<div style="min-width:0">' +
                      '<div class="sd-timeline-title">' + e(act.title) + '</div>' +
                      '<div class="sd-timeline-time">' + e(formatDateTimeDot(act.createdAt)) + '</div>' +
                    '</div>' +
                  '</div>'
                );
              }).join('') +
            '</div>')
          : '<div class="sd-empty" style="margin:auto 0">No recent learning activity recorded yet.</div>') +
      '</section>'
    );
  }

  function renderAssignmentsCardHtml() {
    var list = (state.dash && state.dash.assignments) || [];
    return (
      '<section class="sd-card">' +
        '<div class="sd-card-head">' +
          '<h2 class="sd-card-title-row"><span class="sd-card-icon">' + svgIcon('clipboard', 18) + '</span><span>Assignments</span></h2>' +
          '<a href="/assignments" class="sd-view-all">View All &rarr;</a>' +
        '</div>' +
        (list.length
          ? ('<div class="sd-asg-list">' +
              list.slice(0, 3).map(function (a) {
                var targetUrl = '/assignments?highlight=' + encodeURIComponent(a.slug || a.id);
                var dueStr = a.dueDate ? 'Due: ' + formatDateTimeDot(a.dueDate) : 'Open Coursework Assignment';
                var pillCls = 'sd-status-' + (a.statusKey || 'pending');
                return (
                  '<a href="' + targetUrl + '" class="sd-asg-row">' +
                    '<div class="sd-asg-left">' +
                      '<span class="sd-asg-icon">' + svgIcon('fileText', 16) + '</span>' +
                      '<div style="min-width:0">' +
                        '<div class="sd-asg-title">' + e(a.title) + '</div>' +
                        '<div class="sd-asg-due">' + e(dueStr) + '</div>' +
                      '</div>' +
                    '</div>' +
                    '<span class="sd-status-pill ' + pillCls + '">' + e(a.statusLabel || 'Pending') + '</span>' +
                  '</a>'
                );
              }).join('') +
            '</div>')
          : '<div class="sd-empty" style="margin:auto 0">No assignments published right now.</div>') +
      '</section>'
    );
  }

  function renderAchievementsCardHtml() {
    var ach = (state.dash && state.dash.achievements) || {};
    var feat = ach.featuredAchievement || { title: 'Start Learning', subtitle: '0 XP Earned', caption: 'Complete notes or challenges to unlock badges.', unlocked: false };
    var cert = ach.certificate;
    var unlockInfo = ach.certificateUnlock || { eligible: false, solvedCount: 0, requiredCount: 10, remaining: 10 };
    var prefs = getPrefs();

    var certStripHtml = '';
    if (cert) {
      var courseOrTask = cert.enrolledCourse || cert.courseName || cert.title || 'Coding Program';
      certStripHtml =
        '<div class="sd-cert-box">' +
          '<div class="sd-cert-left">' +
            '<span class="sd-cert-seal">' + svgIcon('award', 18) + '</span>' +
            '<div style="min-width:0">' +
              '<div style="font-size:0.83rem;font-weight:700;color:#171717">Course Completion Certificate</div>' +
              '<div style="font-size:0.74rem;color:#666666">Completed: <span style="text-decoration:underline">' + e(courseOrTask) + '</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="sd-cert-actions">' +
            '<button type="button" class="sd-btn-outline" id="sd-open-cert-btn">Open Certificate ' + svgIcon('external', 12) + '</button>' +
            '<button type="button" class="sd-btn-red" id="sd-download-cert-btn">' + svgIcon('download', 13) + ' Download PDF</button>' +
          '</div>' +
        '</div>';
    } else if (unlockInfo.solvedCount >= unlockInfo.requiredCount && state.canSelfEdit) {
      certStripHtml =
        '<div class="sd-cert-box">' +
          '<div class="sd-cert-left">' +
            '<span class="sd-cert-seal">' + svgIcon('award', 18) + '</span>' +
            '<div>' +
              '<div style="font-size:0.83rem;font-weight:700;color:#171717">Certificate Ready to Unlock</div>' +
              '<div style="font-size:0.74rem;color:#666666">' + Number(unlockInfo.solvedCount) + ' / 10 challenges completed</div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="sd-btn-red" id="sd-claim-cert-btn">Claim Certificate</button>' +
        '</div>';
    } else {
      certStripHtml =
        '<div class="sd-cert-box">' +
          '<div class="sd-cert-left">' +
            '<span class="sd-cert-seal" style="background:#f3f4f6;border-color:#e5e7eb;color:#6b7280">' + svgIcon('lock', 16) + '</span>' +
            '<div>' +
              '<div style="font-size:0.82rem;font-weight:700;color:#171717">Certificate Locked (' + Number(unlockInfo.solvedCount || 0) + ' / 10 Challenges)</div>' +
              '<div style="font-size:0.73rem;color:#666666">Solve ' + Number(unlockInfo.remaining || 10) + ' more coding challenge(s) to unlock.</div>' +
            '</div>' +
          '</div>' +
          '<a href="/practice" class="sd-btn-outline">Challenges &rarr;</a>' +
        '</div>';
    }

    return (
      '<section class="sd-card">' +
        '<div class="sd-card-head">' +
          '<h2 class="sd-card-title-row"><span class="sd-card-icon">' + svgIcon('trophy', 18) + '</span><span>Your Achievements</span></h2>' +
          '<button type="button" class="sd-view-all" id="sd-open-all-ach">View All &rarr;</button>' +
        '</div>' +
        '<div class="sd-ach-highlight">' +
          trophyShieldSvg(Boolean(feat.unlocked)) +
          '<div style="min-width:0">' +
            '<div class="sd-ach-title">' + e(feat.title) + '</div>' +
            (prefs.showXpDetails ? '<div class="sd-ach-sub">' + e(feat.subtitle) + '</div>' : '') +
            '<div class="sd-ach-cap">' + e(feat.caption) + '</div>' +
          '</div>' +
        '</div>' +
        certStripHtml +
      '</section>'
    );
  }

  function renderDashboardHomeHtml() {
    var pf = state.dash.portfolio;
    var firstName = String(pf.firstName || (pf.name || 'Student').split(/\s+/)[0] || 'Student');
    var continueUrl = ((state.dash.courseProgress || {}).continueLearning || {}).url || '/notes';

    return (
      '<div class="sd-top-grid">' +
        '<section class="sd-welcome-banner">' +
          '<div class="sd-banner-copy">' +
            '<h1 class="sd-banner-title">Welcome back, <span class="sd-banner-name">' + e(firstName) + '!</span></h1>' +
            '<p class="sd-banner-sub">Keep learning, keep coding and achieve more with SK KeyCode! &#128640;</p>' +
            '<a href="' + e(continueUrl) + '" class="sd-continue-btn">Continue Learning ' + svgIcon('arrowRight', 16) + '</a>' +
          '</div>' +
          bannerArtSvg() +
        '</section>' +
        renderStudentDetailsCardHtml() +
      '</div>' +
      '<div class="sd-mid-grid">' +
        renderCourseProgressCardHtml() +
        renderAnnouncementsCardHtml() +
      '</div>' +
      '<div class="sd-bot-grid">' +
        renderRecentActivityCardHtml() +
        renderAssignmentsCardHtml() +
        renderAchievementsCardHtml() +
      '</div>'
    );
  }

  function renderProjectsViewHtml() {
    var pf = state.dash.portfolio;
    var canEditLists = state.canSelfEdit || state.canAdminEdit;
    var langs = (pf.programmingLanguages && pf.programmingLanguages.length) ? pf.programmingLanguages : (pf.languages || []);

    return (
      '<div class="sd-view-panel">' +
        '<div class="pf-section-head">' +
          '<div><h1 style="font-family:var(--font-jakarta);font-size:1.3rem;font-weight:800">Projects &amp; Portfolio Showcase</h1>' +
          '<p style="font-size:0.84rem;color:#666666;margin-top:2px">Manage your software engineering projects, technical skills, and challenge history.</p></div>' +
          (canEditLists ? '<button type="button" id="pf-add-proj-btn" class="sd-btn-red">' + svgIcon('plus', 14) + ' Add Project</button>' : '') +
        '</div>' +
        '<div class="pf-projects-grid" style="margin-bottom:20px">' +
          ((pf.projects || []).length
            ? pf.projects.map(function (p) {
                return (
                  '<div class="pf-project-card">' +
                    '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">' +
                      '<strong style="font-size:0.92rem">' + e(p.title) + '</strong>' +
                      (canEditLists
                        ? '<div style="display:flex;gap:4px"><button type="button" class="pf-mini-btn" data-edit-proj="' + e(p.id) + '">Edit</button><button type="button" class="pf-mini-btn danger" data-del-proj="' + e(p.id) + '">&times;</button></div>'
                        : '') +
                    '</div>' +
                    '<p style="font-size:0.81rem;color:#666666;line-height:1.45">' + e(p.description) + '</p>' +
                    '<div style="font-family:var(--font-mono);font-size:0.75rem;color:#c62828;font-weight:600">' + e(p.techStack) + '</div>' +
                    '<div style="display:flex;gap:10px;font-size:0.77rem;margin-top:4px">' +
                      (p.repoUrl ? '<a href="' + e(safeHref(p.repoUrl)) + '" target="_blank" rel="noopener noreferrer" style="color:#c62828;font-weight:600">GitHub Repo &rarr;</a>' : '') +
                      (p.liveUrl ? '<a href="' + e(safeHref(p.liveUrl)) + '" target="_blank" rel="noopener noreferrer" style="color:#15803d;font-weight:600">Live Demo &rarr;</a>' : '') +
                    '</div>' +
                  '</div>'
                );
              }).join('')
            : '<div class="sd-empty" style="grid-column:1/-1">No projects showcased yet. Click "+ Add Project" to feature your work!</div>') +
        '</div>' +

        '<div class="sd-form-grid" style="margin-bottom:20px">' +
          '<div class="pf-card">' +
            '<div style="font-weight:700;font-size:0.88rem">Technical Skills</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:6px">' +
              ((pf.skills || []).length
                ? pf.skills.map(function (s, idx) {
                    return '<span class="pf-pill">' + e(s) + (canEditLists ? ' <button type="button" data-rm-skill="' + idx + '" style="border:none;background:none;color:#c62828;cursor:pointer;font-weight:700">&times;</button>' : '') + '</span>';
                  }).join('')
                : '<span style="font-size:0.8rem;color:#666666">No skills listed yet.</span>') +
            '</div>' +
            (canEditLists ? '<form id="pf-add-skill-form" style="display:flex;gap:8px;margin-top:auto"><input id="pf-skill-inp" class="sk-input" style="padding:7px 10px;font-size:0.82rem" placeholder="Add skill (e.g. Flask, React)" /><button type="submit" class="sd-btn-red">Add</button></form>' : '') +
          '</div>' +
          '<div class="pf-card">' +
            '<div style="font-weight:700;font-size:0.88rem">Programming Languages</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:6px">' +
              (langs.length
                ? langs.map(function (l, idx) {
                    return '<span class="pf-pill">' + e(l) + (canEditLists ? ' <button type="button" data-rm-lang="' + idx + '" style="border:none;background:none;color:#c62828;cursor:pointer;font-weight:700">&times;</button>' : '') + '</span>';
                  }).join('')
                : '<span style="font-size:0.8rem;color:#666666">No programming languages listed yet.</span>') +
            '</div>' +
            (canEditLists ? '<form id="pf-add-lang-form" style="display:flex;gap:8px;margin-top:auto"><input id="pf-lang-inp" class="sk-input" style="padding:7px 10px;font-size:0.82rem" placeholder="Add language (e.g. Python, SQL)" /><button type="submit" class="sd-btn-red">Add</button></form>' : '') +
          '</div>' +
        '</div>' +

        '<div class="pf-card">' +
          '<div style="font-weight:700;font-size:0.88rem">Recent Challenge Submissions (' + state.recentChallengeSubs.length + ')</div>' +
          (state.recentChallengeSubs.length
            ? state.recentChallengeSubs.slice(0, 8).map(function (sub) {
                var ok = sub.status === 'ACCEPTED';
                return '<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid #f0f0f2;font-size:0.82rem">' +
                  '<span><strong>' + e(sub.problemTitle || sub.problemSlug || 'Challenge') + '</strong> <small style="color:#666666">(' + e(sub.language) + ')</small></span>' +
                  '<span style="font-weight:700;color:' + (ok ? '#15803d' : '#c62828') + '">' + e(sub.status) + '</span></div>';
              }).join('')
            : '<div class="sd-empty">No coding challenge submissions yet. <a href="/practice" style="color:#c62828;font-weight:700">Practice Challenges &rarr;</a></div>') +
        '</div>' +
      '</div>'
    );
  }

  function renderAssignmentsViewHtml() {
    var list = (state.dash && state.dash.assignments) || [];
    return (
      '<div class="sd-view-panel">' +
        '<div class="pf-section-head">' +
          '<div><h1 style="font-family:var(--font-jakarta);font-size:1.3rem;font-weight:800">Course Assignments</h1>' +
          '<p style="font-size:0.84rem;color:#666666;margin-top:2px">Track assignment deadlines, review submission statuses, and submit your solutions.</p></div>' +
          '<a href="/assignments" class="sd-btn-outline">Open Full Assignments Page ' + svgIcon('external', 13) + '</a>' +
        '</div>' +
        (list.length
          ? list.map(function (a) {
              var isOpen = state.openAsgId === a.id;
              var pillCls = 'sd-status-' + (a.statusKey || 'pending');
              return (
                '<article style="border:1px solid #e5e5e5;border-radius:12px;padding:16px;margin-bottom:12px;background:#ffffff">' +
                  '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px">' +
                    '<div>' +
                      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px">' +
                        '<span class="pf-pill">' + e(a.category || 'Coursework') + '</span>' +
                        '<span class="pf-pill">Max Marks: ' + Number(a.maxMarks || 100) + '</span>' +
                        '<span class="pf-pill">' + (a.dueDate ? 'Due: ' + e(formatDateTimeDot(a.dueDate)) : 'No fixed deadline') + '</span>' +
                      '</div>' +
                      '<h2 style="font-size:1.04rem;font-weight:700">' + e(a.title) + '</h2>' +
                    '</div>' +
                    '<div style="display:flex;align-items:center;gap:8px">' +
                      '<span class="sd-status-pill ' + pillCls + '">' + e(a.statusLabel || 'Pending') + '</span>' +
                      (state.canSelfEdit
                        ? '<button type="button" class="sd-btn-red" data-sd-asg-toggle="' + e(a.id) + '">' + (isOpen ? 'Close' : (a.mySubmission ? 'Resubmit' : 'Submit Solution')) + '</button>'
                        : '') +
                      '<a href="/assignments?highlight=' + encodeURIComponent(a.slug || a.id) + '" class="sd-btn-outline">Details ' + svgIcon('external', 12) + '</a>' +
                    '</div>' +
                  '</div>' +
                  '<p style="font-size:0.86rem;color:#666666;margin-top:8px;line-height:1.5">' + e(a.description) + '</p>' +
                  (a.instructions ? '<div style="margin-top:10px;padding:10px 12px;border-radius:8px;background:#fafafa;border:1px solid #e5e5e5;font-size:0.82rem"><strong>Instructions:</strong> ' + e(a.instructions) + '</div>' : '') +
                  (isOpen
                    ? ('<form data-sd-asg-form="' + e(a.id) + '" style="margin-top:12px;padding-top:12px;border-top:1px solid #f0f0f2;display:flex;flex-direction:column;gap:10px">' +
                        '<textarea rows="3" name="notes" class="sk-textarea" placeholder="Solution notes or explanation..."></textarea>' +
                        '<textarea rows="4" name="code" class="sk-textarea" style="font-family:var(--font-mono)" placeholder="Paste code solution (optional)..."></textarea>' +
                        '<input name="attachmentUrl" class="sk-input" placeholder="GitHub / Drive URL (optional)" />' +
                        '<div><button type="submit" class="sd-btn-red"' + (state.asgSubmitting ? ' disabled' : '') + '>' + (state.asgSubmitting ? 'Submitting...' : 'Submit Solution') + '</button></div>' +
                      '</form>')
                    : '') +
                '</article>'
              );
            }).join('')
          : '<div class="sd-empty">No published assignments found.</div>') +
      '</div>'
    );
  }

  function renderSettingsViewHtml() {
    var pf = state.dash.portfolio;
    var tab = state.settingsTab;
    var prefs = getPrefs();
    var tabHtml = '';

    if (tab === 'profile') {
      var canEdit = state.canSelfEdit || state.canAdminEdit;
      tabHtml =
        '<form id="sd-profile-settings-form" class="sd-form-grid">' +
          '<div><label class="auth-label">Full Name</label><input class="sk-input" disabled value="' + e(pf.name || '') + '" /></div>' +
          '<div><label class="auth-label">Email Address</label><input class="sk-input" disabled value="' + e(pf.email || '') + '" /></div>' +
          '<div><label class="auth-label">Headline</label><input name="headline" class="sk-input"' + (canEdit ? '' : ' disabled') + ' value="' + e(pf.headline || '') + '" placeholder="e.g. Full Stack Learner @ SK Classes" /></div>' +
          '<div><label class="auth-label">City</label><input name="city" class="sk-input"' + (canEdit ? '' : ' disabled') + ' value="' + e(pf.city || '') + '" placeholder="Panvel" /></div>' +
          '<div><label class="auth-label">Phone</label><input name="phone" class="sk-input"' + (canEdit ? '' : ' disabled') + ' value="' + e(pf.phone || '') + '" placeholder="10-digit mobile number" /></div>' +
          '<div><label class="auth-label">WhatsApp</label><input name="whatsapp" class="sk-input"' + (canEdit ? '' : ' disabled') + ' value="' + e(pf.whatsapp || '') + '" placeholder="WhatsApp number" /></div>' +
          '<div><label class="auth-label">GitHub URL</label><input name="githubUrl" class="sk-input"' + (canEdit ? '' : ' disabled') + ' value="' + e(pf.githubUrl || '') + '" placeholder="https://github.com/..." /></div>' +
          '<div><label class="auth-label">LinkedIn URL</label><input name="linkedinUrl" class="sk-input"' + (canEdit ? '' : ' disabled') + ' value="' + e(pf.linkedinUrl || '') + '" placeholder="https://linkedin.com/in/..." /></div>' +
          '<div style="grid-column:1/-1"><label class="auth-label">About / Bio</label><textarea name="bio" rows="3" class="sk-textarea"' + (canEdit ? '' : ' disabled') + ' placeholder="Write a short bio...">' + e(pf.bio || '') + '</textarea></div>' +
          (canEdit ? '<div style="grid-column:1/-1;display:flex;justify-content:flex-end"><button type="submit" class="sd-btn-red" style="height:38px;padding:0 18px;font-size:0.86rem">Save Profile Settings</button></div>' : '') +
        '</form>';
    } else if (tab === 'password') {
      tabHtml =
        '<div style="max-width:520px">' +
          '<h2 style="font-size:1.05rem;font-weight:700;margin-bottom:4px">Change Password</h2>' +
          '<p style="font-size:0.84rem;color:#666666;margin-bottom:16px">Update your SK KeyCode account password. Your current password is required and all other active sessions will be signed out.</p>' +
          '<div id="sd-pw-alert" class="sk-hidden" style="margin-bottom:12px;padding:10px 12px;border-radius:8px;font-size:0.84rem;font-weight:600"></div>' +
          '<form id="sd-change-pw-form" style="display:flex;flex-direction:column;gap:12px">' +
            '<div>' +
              '<label for="sd-pw-cur" class="auth-label">Current Password</label>' +
              '<div class="sd-pw-wrap">' +
                '<input id="sd-pw-cur" name="currentPassword" type="' + (state.pwShow.current ? 'text' : 'password') + '" required autocomplete="current-password" class="sk-input" placeholder="Enter your current password" />' +
                '<button type="button" class="sd-pw-eye" data-sd-pw-eye="current" aria-label="Toggle current password visibility">' + svgIcon(state.pwShow.current ? 'eyeOff' : 'eye', 16) + '</button>' +
              '</div>' +
            '</div>' +
            '<div>' +
              '<label for="sd-pw-new" class="auth-label">New Password</label>' +
              '<div class="sd-pw-wrap">' +
                '<input id="sd-pw-new" name="newPassword" type="' + (state.pwShow.next ? 'text' : 'password') + '" required autocomplete="new-password" minlength="6" class="sk-input" placeholder="Minimum 6 characters" />' +
                '<button type="button" class="sd-pw-eye" data-sd-pw-eye="next" aria-label="Toggle new password visibility">' + svgIcon(state.pwShow.next ? 'eyeOff' : 'eye', 16) + '</button>' +
              '</div>' +
            '</div>' +
            '<div>' +
              '<label for="sd-pw-confirm" class="auth-label">Confirm New Password</label>' +
              '<div class="sd-pw-wrap">' +
                '<input id="sd-pw-confirm" name="confirmPassword" type="' + (state.pwShow.confirm ? 'text' : 'password') + '" required autocomplete="new-password" minlength="6" class="sk-input" placeholder="Re-enter your new password" />' +
                '<button type="button" class="sd-pw-eye" data-sd-pw-eye="confirm" aria-label="Toggle confirm password visibility">' + svgIcon(state.pwShow.confirm ? 'eyeOff' : 'eye', 16) + '</button>' +
              '</div>' +
            '</div>' +
            '<div style="margin-top:4px"><button type="submit" class="sd-btn-red" id="sd-pw-submit-btn" style="height:38px;padding:0 20px;font-size:0.86rem"' + (state.pwSubmitting ? ' disabled' : '') + '>' + (state.pwSubmitting ? 'Updating...' : 'Update Password') + '</button></div>' +
          '</form>' +
        '</div>';
    } else if (tab === 'notifications') {
      var idInfo = state.dash.identity || {};
      var audTier = idInfo.isOfficialStudent ? 'Global Announcements + SK Classes Local Notices' : 'Global Announcements & Recommendations';
      tabHtml =
        '<div style="max-width:600px;display:flex;flex-direction:column;gap:14px">' +
          '<div class="pf-card">' +
            '<div style="font-weight:700;font-size:0.9rem">Notification Channel Eligibility</div>' +
            '<div style="font-size:0.84rem;color:#666666">Current account scope: <strong>' + e(audTier) + '</strong></div>' +
            (state.canSelfEdit ? '<div><button type="button" class="sd-btn-outline" id="sd-settings-mark-all">Mark All Notifications Read</button></div>' : '') +
          '</div>' +
          '<label class="pf-card" style="flex-direction:row;align-items:center;justify-content:space-between;cursor:pointer">' +
            '<span><strong style="display:block;font-size:0.88rem">Highlight Unread Announcements</strong><span style="font-size:0.78rem;color:#666666">Display unread badge counts and NEW tags inside Dashboard</span></span>' +
            '<input type="checkbox" id="sd-pref-notif"' + (prefs.notifAlerts ? ' checked' : '') + ' />' +
          '</label>' +
        '</div>';
    } else {
      tabHtml =
        '<div style="max-width:600px;display:flex;flex-direction:column;gap:14px">' +
          '<label class="pf-card" style="flex-direction:row;align-items:center;justify-content:space-between;cursor:pointer">' +
            '<span><strong style="display:block;font-size:0.88rem">Compact Dashboard Density</strong><span style="font-size:0.78rem;color:#666666">Tighten card spacing to view more cards simultaneously</span></span>' +
            '<input type="checkbox" id="sd-pref-compact"' + (prefs.compact ? ' checked' : '') + ' />' +
          '</label>' +
          '<label class="pf-card" style="flex-direction:row;align-items:center;justify-content:space-between;cursor:pointer">' +
            '<span><strong style="display:block;font-size:0.88rem">Show Coding XP &amp; Streak Metrics</strong><span style="font-size:0.78rem;color:#666666">Display streak &amp; XP subtitle inside Your Achievements</span></span>' +
            '<input type="checkbox" id="sd-pref-xp"' + (prefs.showXpDetails ? ' checked' : '') + ' />' +
          '</label>' +
        '</div>';
    }

    return (
      '<div class="sd-view-panel">' +
        '<div class="pf-section-head" style="margin-bottom:10px">' +
          '<div><h1 style="font-family:var(--font-jakarta);font-size:1.3rem;font-weight:800">Settings</h1>' +
          '<p style="font-size:0.84rem;color:#666666;margin-top:2px">Manage your profile details, account security, notifications, and workspace preferences.</p></div>' +
        '</div>' +
        '<div class="sd-settings-tabs">' +
          '<button type="button" class="sd-settings-tab ' + (tab === 'profile' ? 'active' : '') + '" data-sd-settab="profile">Profile Settings</button>' +
          (state.canSelfEdit ? '<button type="button" class="sd-settings-tab ' + (tab === 'password' ? 'active' : '') + '" data-sd-settab="password">Change Password</button>' : '') +
          '<button type="button" class="sd-settings-tab ' + (tab === 'notifications' ? 'active' : '') + '" data-sd-settab="notifications">Notification Settings</button>' +
          '<button type="button" class="sd-settings-tab ' + (tab === 'appearance' ? 'active' : '') + '" data-sd-settab="appearance">Appearance</button>' +
        '</div>' +
        tabHtml +
      '</div>'
    );
  }

  function renderContactViewHtml() {
    var pf = state.dash.portfolio;
    var cfg = global.SKConfig.INSTITUTE_CONFIG;
    return (
      '<div class="sd-view-panel">' +
        '<div class="pf-section-head">' +
          '<div><h1 style="font-family:var(--font-jakarta);font-size:1.3rem;font-weight:800">Contact SK Classes</h1>' +
          '<p style="font-size:0.84rem;color:#666666;margin-top:2px">Have a doubt, batch query, or support request? Send a message directly to SK Classes.</p></div>' +
          '<a href="/contact" class="sd-btn-outline">Open Full Contact Page ' + svgIcon('external', 13) + '</a>' +
        '</div>' +
        '<div class="sd-form-grid">' +
          '<form id="sd-contact-form" style="display:flex;flex-direction:column;gap:12px">' +
            '<div><label class="auth-label">Your Name</label><input name="name" required class="sk-input" value="' + e(pf.name || '') + '" /></div>' +
            '<div><label class="auth-label">Email Address</label><input name="email" type="email" required class="sk-input" value="' + e(pf.email || '') + '" /></div>' +
            '<div><label class="auth-label">Phone (Optional)</label><input name="phone" class="sk-input" value="' + e(pf.phone || '') + '" /></div>' +
            '<div><label class="auth-label">Subject</label><input name="subject" required class="sk-input" placeholder="e.g. Batch Schedule / Project Guidance" /></div>' +
            '<div><label class="auth-label">Message</label><textarea name="message" rows="4" required class="sk-textarea" placeholder="Write your message (min 10 characters)..."></textarea></div>' +
            '<div><button type="submit" class="sd-btn-red" style="height:38px;padding:0 18px;font-size:0.86rem"' + (state.contactSubmitting ? ' disabled' : '') + '>' + (state.contactSubmitting ? 'Sending...' : 'Send Message') + '</button></div>' +
          '</form>' +
          '<div class="pf-card" style="background:#fafafa">' +
            '<div style="font-weight:700;font-size:0.95rem">SK Classes &bull; Institute Support</div>' +
            '<div style="font-size:0.84rem;color:#666666;line-height:1.55">' +
              '<div><strong>Mentor:</strong> ' + e(cfg.founderName) + ' (' + e(cfg.designation) + ')</div>' +
              '<div style="margin-top:6px"><strong>Center:</strong> ' + e(cfg.address) + '</div>' +
              '<div style="margin-top:6px"><strong>Phone:</strong> ' + e(cfg.phone) + '</div>' +
              '<div style="margin-top:6px"><strong>Email:</strong> ' + e(cfg.email) + '</div>' +
            '</div>' +
            '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">' +
              '<a href="/chatbot" class="sd-btn-red">Ask SK AI Tutor</a>' +
              '<a href="' + global.SKConfig.getWhatsAppEnquiryUrl() + '" target="_blank" rel="noopener noreferrer" class="sd-btn-outline">WhatsApp Enquiry</a>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderFooterHtml() {
    var year = new Date().getFullYear();
    return (
      '<footer class="sd-footer">' +
        '<div>&copy; ' + year + ' SK Classes | Powered by <strong style="color:#c62828">SK KeyCode</strong>. All Rights Reserved.</div>' +
        '<div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap">' +
          '<nav class="sd-footer-links" aria-label="Dashboard Footer Links">' +
            '<a href="/about">About</a> <span>|</span> ' +
            '<a href="/contact">Contact</a> <span>|</span> ' +
            '<a href="/privacy">Privacy</a> <span>|</span> ' +
            '<a href="/chatbot">AI Tutor</a> <span>|</span> ' +
            '<a href="/editor">CodeLab</a>' +
          '</nav>' +
          '<div class="sd-footer-socials">' +
            '<a href="https://youtube.com" target="_blank" rel="noopener noreferrer" aria-label="YouTube" class="sd-footer-social-link">' + svgIcon('youtube', 14) + '</a>' +
            '<a href="/contact" aria-label="Contact SK Classes" class="sd-footer-social-link">' + svgIcon('send', 14) + '</a>' +
            '<a href="https://github.com" target="_blank" rel="noopener noreferrer" aria-label="GitHub" class="sd-footer-social-link">' + svgIcon('github', 14) + '</a>' +
          '</div>' +
        '</div>' +
      '</footer>'
    );
  }

  function renderPage() {
    var root = document.getElementById('pf-view-root');
    if (!root || !state.dash) return;
    var pf = state.dash.portfolio;
    var idInfo = state.dash.identity || {};
    var titleId = (idInfo.studentId && idInfo.studentId !== '-' ? idInfo.studentId : null) ||
      (idInfo.registrationId && idInfo.registrationId !== '-' ? idInfo.registrationId : null) ||
      pf.studentId || '';
    document.title = (pf.name || 'Student') + (titleId ? ' (' + titleId + ')' : '') + ' — SK KeyCode Student Dashboard';
    applyPrefsToDom();

    var bodyHtml = '';
    if (state.activeView === 'projects') bodyHtml = renderProjectsViewHtml();
    else if (state.activeView === 'assignments') bodyHtml = renderAssignmentsViewHtml();
    else if (state.activeView === 'settings') bodyHtml = renderSettingsViewHtml();
    else if (state.activeView === 'contact') bodyHtml = renderContactViewHtml();
    else bodyHtml = renderDashboardHomeHtml();

    root.innerHTML =
      '<div class="sd-shell">' +
        renderSidebarHtml() +
        '<div class="sd-main-wrap">' +
          renderTopbarHtml() +
          '<main class="sd-content">' + bodyHtml + '</main>' +
          renderFooterHtml() +
        '</div>' +
      '</div>';

    bindEvents();
  }

  async function triggerCertificatePdfDownload(btnEl) {
    var pf = state.dash.portfolio;
    var idInfo = state.dash.identity || {};
    var cert = state.dash.achievements && state.dash.achievements.certificate;
    if (!cert) return global.SKToast.error('Certificate has not been unlocked yet.');

    var origText = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = 'Generating PDF...';
    }

    var offscreenHost = null;
    try {
      var certIdDisplay = (idInfo.studentId && idInfo.studentId !== '-' ? idInfo.studentId : null) ||
        (idInfo.registrationId && idInfo.registrationId !== '-' ? idInfo.registrationId : null) ||
        pf.studentId;
      offscreenHost = document.createElement('div');
      offscreenHost.style.cssText = 'position:fixed;left:-9999px;top:0;width:1180px;pointer-events:none;';
      offscreenHost.innerHTML = global.SKPdf.renderCertificateCardHtml({
        studentName: cert.studentName || pf.name,
        studentId: certIdDisplay,
        courseTitle: cert.enrolledCourse || cert.courseName || pf.course || 'Software Engineering',
        solvedCount: cert.solvedCount || ((state.dash.achievements || {}).solvedCount || 0),
        issuedAt: cert.issueDate,
        certificateId: cert.certificateUuid,
      });
      document.body.appendChild(offscreenHost);
      await global.SKPdf.downloadCertificatePdf(offscreenHost, cert.certificateUuid);
      global.SKToast.success('Official A4 Certificate PDF downloaded!');
    } catch (err) {
      global.SKToast.error(err && err.message ? err.message : 'PDF download failed.');
    } finally {
      if (offscreenHost && offscreenHost.parentNode) {
        offscreenHost.parentNode.removeChild(offscreenHost);
      }
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.innerHTML = origText;
      }
    }
  }

  function openModal(nextModal) {
    state.modalState = nextModal;
    var root = document.getElementById('pf-modal-root');
    if (!root) return;
    if (!nextModal) {
      root.innerHTML = '';
      document.documentElement.classList.remove('sk-modal-open');
      return;
    }
    document.documentElement.classList.add('sk-modal-open');

    var pf = state.dash.portfolio;
    var idInfo = state.dash.identity || {};
    var body = '';

    if (nextModal.type === 'cert') {
      var cert = state.dash.achievements && state.dash.achievements.certificate;
      if (!cert) return openModal(null);
      var certSid = (idInfo.studentId && idInfo.studentId !== '-' ? idInfo.studentId : null) ||
        (idInfo.registrationId && idInfo.registrationId !== '-' ? idInfo.registrationId : null) ||
        pf.studentId;
      body =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px">' +
          '<h3 class="sk-modal-title">Official SK Classes Certificate</h3>' +
          '<div style="display:flex;gap:8px">' +
            '<button type="button" class="sd-btn-red" id="sd-modal-dl-cert">' + svgIcon('download', 13) + ' Download A4 PDF</button>' +
            '<button type="button" class="sk-notif-close-x" id="pf-modal-cancel" aria-label="Close">' + svgIcon('x', 14) + '</button>' +
          '</div>' +
        '</div>' +
        '<div id="sd-modal-cert-render" class="sd-cert-modal-stage">' +
          global.SKPdf.renderCertificateCardHtml({
            studentName: cert.studentName || pf.name,
            studentId: certSid,
            courseTitle: cert.enrolledCourse || cert.courseName || pf.course || 'Software Engineering',
            solvedCount: cert.solvedCount || ((state.dash.achievements || {}).solvedCount || 0),
            issuedAt: cert.issueDate,
            certificateId: cert.certificateUuid,
          }) +
        '</div>';
      root.innerHTML = '<div class="sk-modal-backdrop" id="pf-modal-bg"><div class="sk-modal-card" style="max-width:920px;width:95vw">' + body + '</div></div>';
    } else if (nextModal.type === 'ann-detail') {
      var n = nextModal.item;
      body =
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">' +
          '<div>' +
            '<span class="pf-pill" style="color:#c62828;border-color:#f5c6c6;background:#fff5f5">' +
              e(n.type === 'WEBSITE_RECOMMENDATION' ? 'Website Recommendation' : (n.type === 'APPLICATION_STATUS' ? 'Admission Update' : 'Announcement')) +
            '</span>' +
            '<h3 class="sk-modal-title" style="margin-top:8px">' + e(n.title) + '</h3>' +
            '<div style="font-size:0.78rem;color:#666666;margin-top:4px">' + e(formatDateTimeDot(n.createdAt)) + '</div>' +
          '</div>' +
          '<button type="button" class="sk-notif-close-x" id="pf-modal-cancel">' + svgIcon('x', 14) + '</button>' +
        '</div>' +
        '<div style="margin-top:14px;padding:14px;border-radius:10px;background:#fafafa;border:1px solid #e5e5e5;font-size:0.9rem;line-height:1.6;white-space:pre-wrap">' + e(n.message) + '</div>' +
        '<div style="display:flex;justify-content:flex-end;margin-top:14px"><button type="button" class="sd-btn-red" id="sd-modal-ok-close">Close</button></div>';
      root.innerHTML = '<div class="sk-modal-backdrop" id="pf-modal-bg"><div class="sk-modal-card">' + body + '</div></div>';
    } else if (nextModal.type === 'all-ann') {
      var annList = getAnnouncementsForView();
      body =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">' +
          '<h3 class="sk-modal-title">All Announcements &amp; Notices (' + annList.length + ')</h3>' +
          '<button type="button" class="sk-notif-close-x" id="pf-modal-cancel">' + svgIcon('x', 14) + '</button>' +
        '</div>' +
        '<div style="max-height:60vh;overflow-y:auto;display:flex;flex-direction:column;gap:8px">' +
          (annList.length
            ? annList.map(function (item) {
                return (
                  '<div style="padding:12px;border-radius:10px;border:1px solid ' + (!item.isRead ? '#f5c6c6' : '#e5e5e5') + ';background:' + (!item.isRead ? '#fff5f5' : '#ffffff') + '">' +
                    '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center">' +
                      '<strong style="font-size:0.9rem">' + e(item.title) + '</strong>' +
                      '<span style="font-size:0.75rem;color:#666666">' + e(formatShortDate(item.createdAt)) + '</span>' +
                    '</div>' +
                    '<p style="font-size:0.84rem;color:#4b5563;margin-top:6px;line-height:1.5">' + e(item.message) + '</p>' +
                  '</div>'
                );
              }).join('')
            : '<div class="sd-empty">No active announcements found.</div>') +
        '</div>';
      root.innerHTML = '<div class="sk-modal-backdrop" id="pf-modal-bg"><div class="sk-modal-card">' + body + '</div></div>';
    } else if (nextModal.type === 'all-courses') {
      var cp = state.dash.courseProgress || {};
      var allSubj = cp.allSubjects || [];
      body =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">' +
          '<div><h3 class="sk-modal-title">Curriculum &amp; Subject Progress</h3>' +
          '<p style="font-size:0.8rem;color:#666666">' + Number(cp.completedLessons || 0) + ' of ' + Number(cp.totalLessons || 0) + ' total chapters completed across all subjects</p></div>' +
          '<button type="button" class="sk-notif-close-x" id="pf-modal-cancel">' + svgIcon('x', 14) + '</button>' +
        '</div>' +
        '<div style="max-height:62vh;overflow-y:auto;display:flex;flex-direction:column;gap:10px">' +
          allSubj.map(function (s) {
            return (
              '<div style="padding:10px 12px;border:1px solid #e5e5e5;border-radius:10px">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px">' +
                  '<a href="/notes/' + encodeURIComponent(s.slug) + '" style="font-size:0.86rem;font-weight:700;color:#171717">' + e(s.name) + '</a>' +
                  '<span style="font-size:0.8rem;font-weight:700;color:#c62828">' + Number(s.completedCount) + '/' + Number(s.totalCount) + ' (' + Number(s.percentage) + '%)</span>' +
                '</div>' +
                '<div class="sd-bar-track"><div class="sd-bar-fill" style="width:' + Number(s.percentage) + '%"></div></div>' +
              '</div>'
            );
          }).join('') +
        '</div>';
      root.innerHTML = '<div class="sk-modal-backdrop" id="pf-modal-bg"><div class="sk-modal-card">' + body + '</div></div>';
    } else if (nextModal.type === 'all-activity') {
      var acts = (state.dash && state.dash.recentActivities) || [];
      body =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">' +
          '<h3 class="sk-modal-title">Recent Activity History (' + acts.length + ')</h3>' +
          '<button type="button" class="sk-notif-close-x" id="pf-modal-cancel">' + svgIcon('x', 14) + '</button>' +
        '</div>' +
        '<div style="max-height:62vh;overflow-y:auto" class="sd-timeline">' +
          (acts.length
            ? acts.map(function (act) {
                return (
                  '<div class="sd-timeline-item">' +
                    '<div class="sd-timeline-node">' + svgIcon(act.icon === 'info' ? 'info' : 'check', 13) + '</div>' +
                    '<div><div class="sd-timeline-title">' + e(act.title) + '</div><div class="sd-timeline-time">' + e(formatDateTimeDot(act.createdAt)) + '</div></div>' +
                  '</div>'
                );
              }).join('')
            : '<div class="sd-empty">No activity history recorded yet.</div>') +
        '</div>';
      root.innerHTML = '<div class="sk-modal-backdrop" id="pf-modal-bg"><div class="sk-modal-card">' + body + '</div></div>';
    } else if (nextModal.type === 'all-ach') {
      var achData = state.dash.achievements || {};
      var milestones = achData.milestones || [];
      body =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">' +
          '<div><h3 class="sk-modal-title">Your Achievements &amp; Milestones</h3>' +
          '<p style="font-size:0.8rem;color:#666666">' + Number(achData.xp || 0) + ' XP &bull; ' + Number(achData.streakDays || 1) + ' Day Streak &bull; ' + Number(achData.solvedCount || 0) + ' Challenges Solved</p></div>' +
          '<button type="button" class="sk-notif-close-x" id="pf-modal-cancel">' + svgIcon('x', 14) + '</button>' +
        '</div>' +
        '<div class="sd-form-grid">' +
          milestones.map(function (m) {
            return (
              '<div style="padding:12px;border-radius:10px;border:1px solid ' + (m.unlocked ? '#f5c6c6' : '#e5e5e5') + ';background:' + (m.unlocked ? '#fff5f5' : '#fafafa') + '">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
                  '<strong style="font-size:0.88rem">' + e(m.title) + '</strong>' +
                  '<span class="sd-status-pill ' + (m.unlocked ? 'sd-status-completed' : 'sd-status-pending') + '">' + (m.unlocked ? 'Unlocked' : 'Locked') + '</span>' +
                '</div>' +
                '<div style="font-size:0.8rem;font-weight:600;color:#c62828;margin-top:4px">' + e(m.subtitle) + '</div>' +
                '<div style="font-size:0.76rem;color:#666666;margin-top:4px">' + e(m.description) + '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>';
      root.innerHTML = '<div class="sk-modal-backdrop" id="pf-modal-bg"><div class="sk-modal-card">' + body + '</div></div>';
    } else if (nextModal.type === 'project') {
      var proj = nextModal.project || {};
      body =
        '<h3 class="sk-modal-title">' + (nextModal.mode === 'edit' ? 'Edit Project' : 'Add Showcase Project') + '</h3>' +
        '<form id="pf-proj-form" style="display:flex;flex-direction:column;gap:10px;margin-top:14px">' +
          '<input name="title" class="sk-input" required placeholder="Project title" value="' + e(proj.title || '') + '" />' +
          '<textarea name="description" class="sk-textarea" rows="3" required placeholder="Project description (min 8 chars)">' + e(proj.description || '') + '</textarea>' +
          '<input name="techStack" class="sk-input" required placeholder="Tech stack (e.g. Python, Flask, MySQL)" value="' + e(proj.techStack || '') + '" />' +
          '<input name="repoUrl" class="sk-input" placeholder="GitHub Repo URL (optional)" value="' + e(proj.repoUrl || '') + '" />' +
          '<input name="liveUrl" class="sk-input" placeholder="Live Demo URL (optional)" value="' + e(proj.liveUrl || '') + '" />' +
          '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px"><button type="button" class="sd-btn-outline" id="pf-modal-cancel">Cancel</button><button type="submit" class="sd-btn-red">Save Project</button></div>' +
        '</form>';
      root.innerHTML = '<div class="sk-modal-backdrop" id="pf-modal-bg"><div class="sk-modal-card">' + body + '</div></div>';
    } else if (nextModal.type === 'admin') {
      body =
        '<h3 class="sk-modal-title">Admin Edit Student Record</h3>' +
        '<form id="pf-admin-form" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px">' +
          '<input name="name" class="sk-input" required placeholder="Full Name" value="' + e(pf.name || '') + '" />' +
          '<input name="email" class="sk-input" type="email" required placeholder="Email" value="' + e(pf.email || '') + '" />' +
          '<input name="phone" class="sk-input" placeholder="Phone" value="' + e(pf.phone || '') + '" />' +
          '<input name="fatherName" class="sk-input" placeholder="Father Name" value="' + e(pf.fatherName || '') + '" />' +
          '<input name="course" class="sk-input" placeholder="Course" value="' + e(pf.course || 'Full Stack') + '" />' +
          '<select name="batchTiming" class="sk-select">' +
            ['Morning', 'Afternoon', 'Evening', 'Weekend'].map(function (b) { return '<option value="' + b + '"' + (pf.batchTiming === b ? ' selected' : '') + '>' + b + '</option>'; }).join('') +
          '</select>' +
          '<input name="city" class="sk-input" placeholder="City" value="' + e(pf.city || '') + '" />' +
          '<select name="status" class="sk-select">' +
            ['ACTIVE', 'INACTIVE', 'SUSPENDED'].map(function (st) { return '<option value="' + st + '"' + (pf.status === st ? ' selected' : '') + '>' + st + '</option>'; }).join('') +
          '</select>' +
          '<div style="grid-column:1/-1;display:flex;justify-content:flex-end;gap:8px;margin-top:6px"><button type="button" class="sd-btn-outline" id="pf-modal-cancel">Cancel</button><button type="submit" class="sd-btn-red">Save Changes</button></div>' +
        '</form>';
      root.innerHTML = '<div class="sk-modal-backdrop" id="pf-modal-bg"><div class="sk-modal-card">' + body + '</div></div>';
    }

    var bg = document.getElementById('pf-modal-bg');
    var cancelBtn = document.getElementById('pf-modal-cancel');
    var okCloseBtn = document.getElementById('sd-modal-ok-close');
    if (bg) bg.onclick = function (ev) { if (ev.target === bg) openModal(null); };
    if (cancelBtn) cancelBtn.onclick = function () { openModal(null); };
    if (okCloseBtn) okCloseBtn.onclick = function () { openModal(null); };

    var modalDl = document.getElementById('sd-modal-dl-cert');
    if (modalDl) {
      modalDl.onclick = function () { triggerCertificatePdfDownload(modalDl); };
    }

    var projForm = document.getElementById('pf-proj-form');
    if (projForm) {
      projForm.onsubmit = async function (ev) {
        ev.preventDefault();
        var fd = new FormData(projForm);
        var payload = {
          title: String(fd.get('title') || '').trim(),
          description: String(fd.get('description') || '').trim(),
          techStack: String(fd.get('techStack') || '').trim(),
          repoUrl: String(fd.get('repoUrl') || '').trim(),
          liveUrl: String(fd.get('liveUrl') || '').trim(),
          userId: pf.id,
        };
        try {
          if (nextModal.mode === 'edit') {
            await global.SKApi.apiFetch('/api/auth/projects/' + encodeURIComponent(nextModal.project.id), {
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
          await loadDashboard();
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Failed to save project.');
        }
      };
    }

    var adminForm = document.getElementById('pf-admin-form');
    if (adminForm) {
      adminForm.onsubmit = async function (ev) {
        ev.preventDefault();
        var fd = new FormData(adminForm);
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
          await global.SKApi.apiFetch('/api/auth/admin/students/' + encodeURIComponent(pf.id), {
            method: 'PATCH',
            body: JSON.stringify(patch),
          });
          openModal(null);
          global.SKToast.success('Student record updated!');
          await loadDashboard();
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Admin update failed.');
        }
      };
    }
  }

  async function saveProfileLists(patch) {
    var pf = state.dash.portfolio;
    try {
      var endpoint = state.canAdminEdit && !state.canSelfEdit
        ? '/api/auth/admin/students/' + encodeURIComponent(pf.id)
        : '/api/auth/profile';
      var method = state.canAdminEdit && !state.canSelfEdit ? 'PATCH' : 'PUT';
      await global.SKApi.apiFetch(endpoint, { method: method, body: JSON.stringify(patch) });
      global.SKToast.success('Updated!');
      await loadDashboard();
    } catch (err) {
      global.SKToast.error(err && err.message ? err.message : 'Update failed.');
    }
  }

  function bindEvents() {
    var pf = state.dash.portfolio;

    document.querySelectorAll('[data-sd-nav]').forEach(function (btn) {
      btn.onclick = function () {
        state.activeView = btn.getAttribute('data-sd-nav') || 'dashboard';
        state.mobileSidebarOpen = false;
        state.bellOpen = false;
        state.userMenuOpen = false;
        renderPage();
      };
    });

    var settingsToggle = document.getElementById('sd-settings-toggle');
    if (settingsToggle) {
      settingsToggle.onclick = function () {
        state.settingsExpanded = !state.settingsExpanded;
        if (state.settingsExpanded && state.activeView !== 'settings') {
          state.activeView = 'settings';
          state.settingsTab = state.settingsTab || 'profile';
        }
        renderPage();
      };
    }

    document.querySelectorAll('[data-sd-settings-tab]').forEach(function (btn) {
      btn.onclick = function () {
        state.activeView = 'settings';
        state.settingsExpanded = true;
        state.settingsTab = btn.getAttribute('data-sd-settings-tab') || 'profile';
        state.mobileSidebarOpen = false;
        renderPage();
      };
    });

    document.querySelectorAll('[data-sd-settab]').forEach(function (btn) {
      btn.onclick = function () {
        state.settingsTab = btn.getAttribute('data-sd-settab') || 'profile';
        state.settingsExpanded = true;
        renderPage();
      };
    });

    var burger = document.getElementById('sd-mobile-burger');
    if (burger) {
      burger.onclick = function () {
        state.mobileSidebarOpen = !state.mobileSidebarOpen;
        renderPage();
      };
    }

    var backdrop = document.getElementById('sd-sidebar-backdrop');
    if (backdrop) {
      backdrop.onclick = function () {
        state.mobileSidebarOpen = false;
        renderPage();
      };
    }

    var bellBtn = document.getElementById('sd-bell-toggle');
    if (bellBtn) {
      bellBtn.onclick = function (ev) {
        ev.stopPropagation();
        state.bellOpen = !state.bellOpen;
        state.userMenuOpen = false;
        renderPage();
      };
    }

    var bellClose = document.getElementById('sd-notif-close-x');
    if (bellClose) {
      bellClose.onclick = function () {
        state.bellOpen = false;
        renderPage();
      };
    }

    var markAllBtn = document.getElementById('sd-mark-all-btn');
    if (markAllBtn) {
      markAllBtn.onclick = function () {
        global.SKNotifications.markAllRead();
      };
    }

    document.querySelectorAll('[data-sd-notif-id], [data-sd-ann-open]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-sd-notif-id') || btn.getAttribute('data-sd-ann-open');
        var item = getAnnouncementsForView().find(function (x) { return x.id === id; });
        if (!item) return;
        if (state.canSelfEdit && !item.isRead) {
          global.SKNotifications.markRead(item.id);
        }
        state.bellOpen = false;
        renderPage();
        openModal({ type: 'ann-detail', item: item });
      };
    });

    var userTrigger = document.getElementById('sd-user-trigger');
    if (userTrigger) {
      userTrigger.onclick = function (ev) {
        ev.stopPropagation();
        state.userMenuOpen = !state.userMenuOpen;
        state.bellOpen = false;
        renderPage();
      };
    }

    document.querySelectorAll('[data-sd-menu-view]').forEach(function (btn) {
      btn.onclick = function () {
        var parts = String(btn.getAttribute('data-sd-menu-view') || '').split(':');
        state.activeView = parts[0] || 'dashboard';
        if (parts[0] === 'settings') {
          state.settingsExpanded = true;
          state.settingsTab = parts[1] || 'profile';
        }
        state.userMenuOpen = false;
        renderPage();
      };
    });

    var sideLogout = document.getElementById('sd-sidebar-logout');
    if (sideLogout) sideLogout.onclick = function () { global.SKAuth.logout(); };
    var dropLogout = document.getElementById('sd-dropdown-logout');
    if (dropLogout) dropLogout.onclick = function () { global.SKAuth.logout(); };

    var adminEditBtn = document.getElementById('sd-admin-edit-btn');
    if (adminEditBtn) adminEditBtn.onclick = function () { openModal({ type: 'admin' }); };

    var openCourses = document.getElementById('sd-open-all-courses');
    if (openCourses) openCourses.onclick = function () { openModal({ type: 'all-courses' }); };
    var openAnn = document.getElementById('sd-open-all-ann');
    if (openAnn) openAnn.onclick = function () { openModal({ type: 'all-ann' }); };
    var openAct = document.getElementById('sd-open-all-activity');
    if (openAct) openAct.onclick = function () { openModal({ type: 'all-activity' }); };
    var openAch = document.getElementById('sd-open-all-ach');
    if (openAch) openAch.onclick = function () { openModal({ type: 'all-ach' }); };

    var openCertBtn = document.getElementById('sd-open-cert-btn');
    if (openCertBtn) openCertBtn.onclick = function () { openModal({ type: 'cert' }); };

    var dlCertBtn = document.getElementById('sd-download-cert-btn');
    if (dlCertBtn) dlCertBtn.onclick = function () { triggerCertificatePdfDownload(dlCertBtn); };

    var claimCertBtn = document.getElementById('sd-claim-cert-btn');
    if (claimCertBtn) {
      claimCertBtn.onclick = async function () {
        try {
          await global.SKApi.apiFetch('/api/progress/certificate/claim', { method: 'POST' });
          global.SKToast.success('Official SK Classes Certificate unlocked!');
          global.SKPdf.launchConfetti();
          await loadDashboard();
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Unable to unlock certificate.');
        }
      };
    }

    // Projects & skills bindings
    var addProj = document.getElementById('pf-add-proj-btn');
    if (addProj) addProj.onclick = function () { openModal({ type: 'project', mode: 'add' }); };
    document.querySelectorAll('[data-edit-proj]').forEach(function (btn) {
      btn.onclick = function () {
        var pid = btn.getAttribute('data-edit-proj');
        var p = (pf.projects || []).find(function (x) { return x.id === pid; });
        if (p) openModal({ type: 'project', mode: 'edit', project: p });
      };
    });
    document.querySelectorAll('[data-del-proj]').forEach(function (btn) {
      btn.onclick = async function () {
        var pid = btn.getAttribute('data-del-proj');
        try {
          await global.SKApi.apiFetch('/api/auth/projects/' + encodeURIComponent(pid), { method: 'DELETE' });
          global.SKToast.success('Project deleted.');
          await loadDashboard();
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Delete failed.');
        }
      };
    });

    var skillForm = document.getElementById('pf-add-skill-form');
    if (skillForm) {
      skillForm.onsubmit = function (ev) {
        ev.preventDefault();
        var val = (document.getElementById('pf-skill-inp').value || '').trim();
        if (!val) return;
        var next = (pf.skills || []).slice();
        if (next.indexOf(val) === -1) next.push(val);
        saveProfileLists({ skills: next });
      };
    }
    document.querySelectorAll('[data-rm-skill]').forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute('data-rm-skill'));
        saveProfileLists({ skills: (pf.skills || []).filter(function (_, i) { return i !== idx; }) });
      };
    });

    var langForm = document.getElementById('pf-add-lang-form');
    if (langForm) {
      langForm.onsubmit = function (ev) {
        ev.preventDefault();
        var val = (document.getElementById('pf-lang-inp').value || '').trim();
        if (!val) return;
        var cur = (pf.programmingLanguages && pf.programmingLanguages.length) ? pf.programmingLanguages : (pf.languages || []);
        var next = cur.slice();
        if (next.indexOf(val) === -1) next.push(val);
        saveProfileLists({ programmingLanguages: next });
      };
    }
    document.querySelectorAll('[data-rm-lang]').forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute('data-rm-lang'));
        var cur = (pf.programmingLanguages && pf.programmingLanguages.length) ? pf.programmingLanguages : (pf.languages || []);
        saveProfileLists({ programmingLanguages: cur.filter(function (_, i) { return i !== idx; }) });
      };
    });

    // Assignments view submit
    document.querySelectorAll('[data-sd-asg-toggle]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-sd-asg-toggle');
        state.openAsgId = state.openAsgId === id ? null : id;
        renderPage();
      };
    });
    document.querySelectorAll('[data-sd-asg-form]').forEach(function (form) {
      form.onsubmit = async function (ev) {
        ev.preventDefault();
        if (state.asgSubmitting) return;
        var aid = form.getAttribute('data-sd-asg-form');
        var fd = new FormData(form);
        var notes = String(fd.get('notes') || '').trim();
        var code = String(fd.get('code') || '').trim();
        var url = String(fd.get('attachmentUrl') || '').trim();
        if (!notes && !code && !url) return global.SKToast.error('Provide solution notes, code, or an attachment link.');
        state.asgSubmitting = true;
        renderPage();
        try {
          await global.SKApi.apiFetch('/api/notes/assignments/' + encodeURIComponent(aid) + '/submit', {
            method: 'POST',
            body: JSON.stringify({ notes: notes, code: code, attachmentUrl: url }),
          });
          state.openAsgId = null;
          global.SKToast.success('Assignment solution submitted!');
          await loadDashboard();
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Submission failed.');
        } finally {
          state.asgSubmitting = false;
          renderPage();
        }
      };
    });

    // Settings: Profile
    var profForm = document.getElementById('sd-profile-settings-form');
    if (profForm) {
      profForm.onsubmit = async function (ev) {
        ev.preventDefault();
        var fd = new FormData(profForm);
        await saveProfileLists({
          headline: String(fd.get('headline') || '').trim(),
          city: String(fd.get('city') || '').trim(),
          phone: String(fd.get('phone') || '').trim(),
          whatsapp: String(fd.get('whatsapp') || '').trim(),
          githubUrl: String(fd.get('githubUrl') || '').trim(),
          linkedinUrl: String(fd.get('linkedinUrl') || '').trim(),
          bio: String(fd.get('bio') || '').trim(),
        });
      };
    }

    // Settings: Change Password
    document.querySelectorAll('[data-sd-pw-eye]').forEach(function (btn) {
      btn.onclick = function () {
        var key = btn.getAttribute('data-sd-pw-eye');
        state.pwShow[key] = !state.pwShow[key];
        var inputMap = { current: 'sd-pw-cur', next: 'sd-pw-new', confirm: 'sd-pw-confirm' };
        var inp = document.getElementById(inputMap[key]);
        if (inp) inp.type = state.pwShow[key] ? 'text' : 'password';
        btn.innerHTML = svgIcon(state.pwShow[key] ? 'eyeOff' : 'eye', 16);
      };
    });

    var pwForm = document.getElementById('sd-change-pw-form');
    if (pwForm) {
      pwForm.onsubmit = async function (ev) {
        ev.preventDefault();
        if (state.pwSubmitting) return;
        var alertBox = document.getElementById('sd-pw-alert');
        var curPw = (document.getElementById('sd-pw-cur').value || '');
        var newPw = (document.getElementById('sd-pw-new').value || '');
        var confPw = (document.getElementById('sd-pw-confirm').value || '');

        function showPwAlert(ok, msg) {
          if (!alertBox) return;
          alertBox.classList.remove('sk-hidden');
          alertBox.style.background = ok ? '#f0fdf4' : '#fef2f2';
          alertBox.style.color = ok ? '#15803d' : '#c62828';
          alertBox.style.border = ok ? '1px solid #86efac' : '1px solid #fecaca';
          alertBox.textContent = msg;
        }

        if (!curPw || !newPw || !confPw) {
          return showPwAlert(false, 'All password fields are required.');
        }
        if (newPw.length < 6) {
          return showPwAlert(false, 'New password must be at least 6 characters.');
        }
        if (newPw !== confPw) {
          return showPwAlert(false, 'New password and confirm password do not match.');
        }
        if (newPw === curPw) {
          return showPwAlert(false, 'New password must be different from your current password.');
        }

        var btn = document.getElementById('sd-pw-submit-btn');
        state.pwSubmitting = true;
        if (btn) { btn.disabled = true; btn.textContent = 'Updating...'; }
        try {
          var res = await global.SKApi.apiFetch('/api/auth/change-password', {
            method: 'POST',
            body: JSON.stringify({ currentPassword: curPw, newPassword: newPw, confirmPassword: confPw }),
          });
          pwForm.reset();
          showPwAlert(true, (res && res.message) || 'Password updated successfully!');
          global.SKToast.success('Password updated successfully!');
        } catch (err) {
          var msg = err && err.message ? err.message : 'Could not update password.';
          showPwAlert(false, msg);
          global.SKToast.error(msg);
        } finally {
          state.pwSubmitting = false;
          if (btn) { btn.disabled = false; btn.textContent = 'Update Password'; }
        }
      };
    }

    // Settings: Notifications & Appearance
    var setMarkAll = document.getElementById('sd-settings-mark-all');
    if (setMarkAll) {
      setMarkAll.onclick = function () {
        global.SKNotifications.markAllRead();
        global.SKToast.success('All notifications marked read.');
      };
    }
    var prefNotif = document.getElementById('sd-pref-notif');
    if (prefNotif) prefNotif.onchange = function () { savePrefs({ notifAlerts: prefNotif.checked }); };
    var prefCompact = document.getElementById('sd-pref-compact');
    if (prefCompact) prefCompact.onchange = function () { savePrefs({ compact: prefCompact.checked }); renderPage(); };
    var prefXp = document.getElementById('sd-pref-xp');
    if (prefXp) prefXp.onchange = function () { savePrefs({ showXpDetails: prefXp.checked }); renderPage(); };

    // Contact form
    var contactForm = document.getElementById('sd-contact-form');
    if (contactForm) {
      contactForm.onsubmit = async function (ev) {
        ev.preventDefault();
        if (state.contactSubmitting) return;
        var fd = new FormData(contactForm);
        state.contactSubmitting = true;
        renderPage();
        try {
          await global.SKApi.apiFetch('/api/contact', {
            method: 'POST',
            body: JSON.stringify({
              name: String(fd.get('name') || '').trim(),
              email: String(fd.get('email') || '').trim(),
              phone: String(fd.get('phone') || '').trim(),
              subject: String(fd.get('subject') || '').trim(),
              message: String(fd.get('message') || '').trim(),
            }),
          });
          global.SKToast.success('Message sent to SK Classes Support!');
          state.activeView = 'dashboard';
        } catch (err) {
          global.SKToast.error(err && err.message ? err.message : 'Failed to send message.');
        } finally {
          state.contactSubmitting = false;
          renderPage();
        }
      };
    }
  }

  async function loadDashboard() {
    var root = document.getElementById('pf-view-root');
    state.currentUser = await global.SKAuth.refreshSession();
    state.targetKey = resolveStudentKey();

    if (!state.currentUser) {
      root.innerHTML =
        '<div class="pf-card" style="max-width:560px;margin:64px auto;padding:28px;text-align:center">' +
          '<h1 style="font-family:var(--font-jakarta);font-size:1.35rem;font-weight:800;margin-bottom:8px">Sign In to Access Your Student Dashboard</h1>' +
          '<p style="color:#666666;font-size:0.9rem;margin-bottom:18px">Student dashboards and portfolios are private. Sign in with your SK Classes account to continue.</p>' +
          '<div style="display:flex;justify-content:center;gap:10px">' +
            '<a href="/auth/login?redirect=' + encodeURIComponent(global.location.pathname) + '" class="sd-btn-red" style="height:38px;padding:0 18px;font-size:0.86rem">Sign In</a>' +
            '<a href="/" class="sd-btn-outline" style="height:38px;padding:0 18px;font-size:0.86rem">Back Home</a>' +
          '</div>' +
        '</div>';
      return;
    }

    var lookupKey = state.targetKey || state.currentUser.studentId || state.currentUser.id;
    try {
      var dashRes = await global.SKApi.apiFetch('/api/portfolio/' + encodeURIComponent(lookupKey) + '/dashboard');
      state.dash = dashRes;
      state.canSelfEdit = Boolean(state.currentUser && dashRes.portfolio && state.currentUser.id === dashRes.portfolio.id);
      state.canAdminEdit = Boolean(state.currentUser && state.currentUser.role === 'ADMIN');

      if (dashRes.portfolio && dashRes.portfolio.id) {
        var subRes = await global.SKApi.apiFetch('/api/practice/submissions/' + encodeURIComponent(dashRes.portfolio.id)).catch(function () { return null; });
        state.recentChallengeSubs = (subRes && subRes.submissions) || [];
      }

      if (state.canSelfEdit) {
        global.SKNotifications.refresh({ force: true });
      }
      renderPage();
    } catch (err) {
      var status = err && err.status;
      root.innerHTML =
        '<div class="pf-card" style="max-width:560px;margin:64px auto;padding:28px">' +
          '<h1 style="font-size:1.3rem;font-weight:800">' + (status === 401 || status === 403 ? 'Private Student Dashboard' : 'Dashboard Not Found') + '</h1>' +
          '<p style="color:#666666;font-size:0.9rem;margin:10px 0 18px">' + e(err && err.message ? err.message : 'Unable to load dashboard data.') + '</p>' +
          '<div style="display:flex;gap:10px"><a href="/auth/login" class="sd-btn-red">Sign In</a><a href="/" class="sd-btn-outline">Home</a></div>' +
        '</div>';
    }
  }

  document.addEventListener('click', function (ev) {
    var changed = false;
    if (state.bellOpen) {
      var bw = document.getElementById('sd-bell-wrap');
      if (bw && !bw.contains(ev.target)) { state.bellOpen = false; changed = true; }
    }
    if (state.userMenuOpen) {
      var uw = document.getElementById('sd-user-menu-wrap');
      if (uw && !uw.contains(ev.target)) { state.userMenuOpen = false; changed = true; }
    }
    if (changed) renderPage();
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      if (state.modalState) {
        openModal(null);
      } else if (state.bellOpen || state.userMenuOpen || state.mobileSidebarOpen) {
        state.bellOpen = false;
        state.userMenuOpen = false;
        state.mobileSidebarOpen = false;
        renderPage();
      }
    }
  });

  document.addEventListener('DOMContentLoaded', function () {
    global.SKNotifications.subscribe(function (snap) {
      state.notifSnap = snap;
      if (state.dash && state.canSelfEdit) {
        renderPage();
      }
    });
    loadDashboard();
  });
})(window);
