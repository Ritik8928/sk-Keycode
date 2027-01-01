/* SK KeyCode — Notifications Store (Change-Detected Polling, Zero Flicker, Role Sync) */
(function (global) {
  'use strict';

  var state = {
    notifications: [],
    unreadCount: 0,
    loading: false,
  };
  var listeners = [];
  var started = false;
  var pollTimer = null;
  var lastUserId = null;
  var lastDigest = '[]|0';
  var lastFocusFetchAt = 0;

  function computeDigest(list, unreadCount) {
    var items = (list || []).map(function (n) {
      return String(n.id || '') + ':' + (n.isRead ? '1' : '0');
    });
    return items.join(',') + '|' + String(unreadCount || 0);
  }

  function notifyIfChanged(force) {
    var nextDigest = computeDigest(state.notifications, state.unreadCount);
    if (!force && nextDigest === lastDigest) return;
    lastDigest = nextDigest;
    var snap = {
      notifications: state.notifications.slice(),
      unreadCount: state.unreadCount,
      loading: state.loading,
    };
    listeners.forEach(function (fn) {
      try {
        fn(snap);
      } catch (_) {}
    });
  }

  async function refresh(options) {
    var opts = options || {};
    var user = global.SKAuth.getState().user;
    if (!user || user.hasPassword === false || (user.role === 'ADMIN' && global.location && global.location.pathname.indexOf('/admin') === 0)) {
      lastUserId = user ? (user.id || user.userId || user.studentId || null) : null;
      if (state.notifications.length || state.unreadCount !== 0) {
        state.notifications = [];
        state.unreadCount = 0;
        notifyIfChanged(true);
      }
      return;
    }

    lastUserId = user.id || user.userId || user.studentId || null;
    state.loading = true;
    try {
      var data = await global.SKApi.apiFetch('/api/notifications');
      var list = (data && data.notifications) || [];
      state.notifications = list;
      state.unreadCount =
        typeof (data && data.unreadCount) === 'number'
          ? data.unreadCount
          : list.filter(function (n) { return !n.isRead; }).length;
      notifyIfChanged(Boolean(opts.force));
    } catch (_) {
      // Keep existing state on transient errors without flashing UI
    } finally {
      state.loading = false;
    }
  }

  async function markRead(id) {
    if (!id) return;
    var found = state.notifications.find(function (n) { return n.id === id; });
    if (found && !found.isRead) {
      state.notifications = state.notifications.map(function (n) {
        return n.id === id ? Object.assign({}, n, { isRead: true }) : n;
      });
      state.unreadCount = Math.max(0, state.unreadCount - 1);
      notifyIfChanged(true);
    }

    try {
      var res = await global.SKApi.apiFetch('/api/notifications/' + encodeURIComponent(id) + '/read', {
        method: 'PATCH',
      });
      if (res && typeof res.unreadCount === 'number' && res.unreadCount !== state.unreadCount) {
        state.unreadCount = res.unreadCount;
        notifyIfChanged(true);
      }
    } catch (_) {}
  }

  async function markAllRead() {
    if (!state.notifications.length && state.unreadCount === 0) return;
    state.notifications = state.notifications.map(function (n) {
      return Object.assign({}, n, { isRead: true });
    });
    state.unreadCount = 0;
    notifyIfChanged(true);

    try {
      await global.SKApi.apiFetch('/api/notifications/read-all', { method: 'POST' });
    } catch (_) {}
  }

  function start() {
    if (started) return;
    started = true;
    var initialUser = global.SKAuth.getState().user;
    if (initialUser) refresh();

    pollTimer = global.setInterval(function () { refresh(); }, 30000);
    global.addEventListener('focus', function () {
      var now = Date.now();
      if (now - lastFocusFetchAt >= 5000) {
        lastFocusFetchAt = now;
        refresh();
      }
    });
    global.addEventListener('sk-notifications-updated', function () { refresh(); });

    global.SKAuth.subscribe(function (authState) {
      var nextUid = authState.user ? (authState.user.id || authState.user.userId || authState.user.studentId || null) : null;
      if (!nextUid) {
        lastUserId = null;
        if (state.notifications.length || state.unreadCount !== 0) {
          state.notifications = [];
          state.unreadCount = 0;
          notifyIfChanged(true);
        }
        return;
      }
      if (nextUid !== lastUserId) {
        refresh({ force: true });
      }
    });
  }

  function subscribe(fn) {
    listeners.push(fn);
    start();
    try {
      fn({
        notifications: state.notifications.slice(),
        unreadCount: state.unreadCount,
        loading: state.loading,
      });
    } catch (_) {}
    return function () {
      listeners = listeners.filter(function (item) { return item !== fn; });
    };
  }

  global.SKNotifications = {
    refresh: refresh,
    markRead: markRead,
    markAllRead: markAllRead,
    subscribe: subscribe,
  };
})(window);
