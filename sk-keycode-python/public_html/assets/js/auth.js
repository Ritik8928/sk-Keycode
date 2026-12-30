/* SK KeyCode — Client Authentication Store & Smooth Logout Choreography */
(function (global) {
  'use strict';

  var cached = global.SKApi.getCachedAuth();
  var state = {
    user: cached ? cached.user : null,
    token: (cached && cached.token) || global.SKApi.getToken() || null,
    hydrated: false,
    isLoggingOut: false,
  };

  var listeners = [];
  var sessionPromise = null;

  function notify() {
    var snapshot = getState();
    listeners.forEach(function (fn) {
      try {
        fn(snapshot);
      } catch (_) {}
    });
  }

  function getState() {
    return {
      user: state.user,
      token: state.token,
      hydrated: state.hydrated,
      isLoggingOut: state.isLoggingOut,
    };
  }

  function subscribe(fn) {
    listeners.push(fn);
    try {
      fn(getState());
    } catch (_) {}
    return function () {
      listeners = listeners.filter(function (item) {
        return item !== fn;
      });
    };
  }

  function setAuth(user, token) {
    state.user = user || null;
    state.token = token || state.token || null;
    state.hydrated = true;
    global.SKApi.setCachedAuth(state.user, state.token || '');
    notify();
  }

  function clearAuth() {
    state.user = null;
    state.token = null;
    state.hydrated = true;
    global.SKApi.clearAuthStorage();
    notify();
  }

  async function refreshSession(force) {
    if (sessionPromise && !force) return sessionPromise;

    sessionPromise = (async function () {
      try {
        var headers = global.SKApi.getAuthHeaders({}, true);
        var url = global.SKConfig.apiUrl('/api/auth/session');
        var res = await global.fetch(url, {
          credentials: 'include',
          headers: headers,
          cache: 'no-store',
        });

        if (!res.ok) {
          res = await global.fetch(global.SKConfig.apiUrl('/api/auth/me'), {
            credentials: 'include',
            headers: headers,
            cache: 'no-store',
          });
        }

        if (!res.ok) {
          clearAuth();
          return null;
        }

        var data = await res.json();
        if (data && data.authenticated === false) {
          clearAuth();
          return null;
        }
        if (data && data.user) {
          setAuth(data.user, global.SKApi.getToken() || null);
          return data.user;
        }
        clearAuth();
        return null;
      } catch (_) {
        state.hydrated = true;
        notify();
        return state.user;
      } finally {
        sessionPromise = null;
      }
    })();

    return sessionPromise;
  }

  async function logout(options) {
    var opts = options || {};
    if (state.isLoggingOut) return;
    state.isLoggingOut = true;
    notify();

    var mainEl = document.querySelector('main.skMainContent');
    if (mainEl) {
      mainEl.classList.add('skMainExiting');
    }

    var delayMs = typeof opts.delayMs === 'number' ? opts.delayMs : 320;
    try {
      await Promise.all([
        global.fetch(global.SKConfig.apiUrl('/api/auth/logout'), {
          method: 'POST',
          credentials: 'include',
          headers: global.SKApi.getAuthHeaders({}, true),
        }).catch(function () { return null; }),
        new Promise(function (resolve) { global.setTimeout(resolve, delayMs); }),
      ]);
    } finally {
      clearAuth();
      state.isLoggingOut = false;
      notify();
      var target = opts.redirectTo || '/auth/login';
      global.location.assign(target);
    }
  }

  global.SKAuth = {
    getState: getState,
    subscribe: subscribe,
    setAuth: setAuth,
    clearAuth: clearAuth,
    refreshSession: refreshSession,
    logout: logout,
  };
})(window);
