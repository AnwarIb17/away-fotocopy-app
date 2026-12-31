// Runtime demo Away Fotocopy untuk versi statis (GitHub Pages).
// Semua data disimpan di browser pengunjung (localStorage). Tidak ada koneksi
// ke database atau server milik pemilik.
(function () {
  'use strict';

  var STATE_KEY = 'away-demo-state-v1';
  var USERS_KEY = 'away-demo-users-v1';
  var SESSION_KEY = 'away-demo-session-v1';

  function emptyState() {
    return {
      version: 1,
      categories: [],
      products: [],
      transactions: [],
      cashflows: [],
      stockMoves: [],
      customers: [],
      debtPayments: [],
      counters: { trx: 0 }
    };
  }

  function defaultUsers() {
    return [
      { username: 'admin', password: 'demo123', role: 'admin' },
      { username: 'tamu', password: 'awaytamu', role: 'guest' }
    ];
  }

  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn('Penyimpanan browser tidak tersedia atau penuh', e);
    }
  }

  function getUsers() {
    var list = readJSON(USERS_KEY, null);
    if (!Array.isArray(list) || !list.length) {
      list = defaultUsers();
      writeJSON(USERS_KEY, list);
    }
    return list;
  }

  function saveUsers(list) {
    writeJSON(USERS_KEY, list);
  }

  function getSession() {
    var s = readJSON(SESSION_KEY, null);
    if (!s || !s.username) return null;
    var user = null;
    var users = getUsers();
    for (var i = 0; i < users.length; i++) {
      if (users[i].username === s.username) { user = users[i]; break; }
    }
    if (!user) return null;
    return { username: user.username, role: user.role === 'admin' ? 'admin' : 'guest' };
  }

  function setSession(s) {
    if (s) {
      writeJSON(SESSION_KEY, s);
    } else {
      try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* abaikan */ }
    }
  }

  function getStateRecord() {
    var rec = readJSON(STATE_KEY, null);
    if (!rec || typeof rec !== 'object' || !rec.data || !Array.isArray(rec.data.products)) {
      return { rev: 0, data: emptyState() };
    }
    return { rev: Number(rec.rev) || 0, data: rec.data };
  }

  function putState(data, baseRev) {
    var rec = getStateRecord();
    if (Number(baseRev) !== rec.rev) {
      return { conflict: true, rev: rec.rev, data: rec.data };
    }
    var next = { rev: rec.rev + 1, data: data };
    writeJSON(STATE_KEY, next);
    return { conflict: false, rev: next.rev };
  }

  function jsonResponse(body, status) {
    return new Response(JSON.stringify(body), {
      status: status || 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
    });
  }

  async function handleApi(url, init) {
    var method = ((init && init.method) || 'GET').toUpperCase();
    var path = url.pathname;
    var idx = path.indexOf('/api/');
    var api = idx >= 0 ? path.slice(idx) : path;
    var body = {};
    if (init && init.body) {
      try { body = JSON.parse(init.body); } catch (e) { body = {}; }
    }

    if (api === '/api/session') {
      var s = getSession();
      return s
        ? jsonResponse({ authenticated: true, username: s.username, role: s.role })
        : jsonResponse({ authenticated: false });
    }

    if (api === '/api/login' && method === 'POST') {
      var username = String(body.username || '').trim();
      var password = String(body.password || '');
      var users = getUsers();
      var found = null;
      for (var i = 0; i < users.length; i++) {
        if (users[i].username === username && users[i].password === password) { found = users[i]; break; }
      }
      if (!found) {
        await new Promise(function (r) { setTimeout(r, 300); });
        return jsonResponse({ error: 'Username atau password salah' }, 401);
      }
      var role = found.role === 'admin' ? 'admin' : 'guest';
      setSession({ username: found.username, role: role });
      return jsonResponse({ ok: true, username: found.username, role: role });
    }

    if (api === '/api/logout') {
      setSession(null);
      return jsonResponse({ ok: true });
    }

    if (api === '/api/state') {
      var session = getSession();
      if (!session) return jsonResponse({ error: 'Sesi berakhir' }, 401);
      if (method === 'PUT') {
        if (session.role !== 'admin') {
          return jsonResponse({ error: 'Mode tamu hanya bisa melihat data' }, 403);
        }
        var r = putState(body.data, body.baseRev);
        if (r.conflict) return jsonResponse({ conflict: true, rev: r.rev, data: r.data }, 409);
        return jsonResponse({ ok: true, rev: r.rev });
      }
      var rec = getStateRecord();
      return jsonResponse({ rev: rec.rev, data: rec.data });
    }

    return jsonResponse({ error: 'Tidak ditemukan' }, 404);
  }

  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var rawUrl = typeof input === 'string' ? input : (input && input.url) || '';
    try {
      var u = new URL(rawUrl, window.location.href);
      if (u.pathname.indexOf('/api/') !== -1) return handleApi(u, init);
    } catch (e) { /* biarkan fetch asli */ }
    return realFetch(input, init);
  };

  window.AWAY_DEMO = {
    emptyState: emptyState,
    defaultUsers: defaultUsers,
    getUsers: getUsers,
    saveUsers: saveUsers,
    getSession: getSession,
    getStateRecord: getStateRecord
  };
})();
