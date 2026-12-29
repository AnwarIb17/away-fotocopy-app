// Worker Away Fotocopy: melayani file statis, login, dan API penyimpanan data di D1.
// Data toko disimpan sebagai satu dokumen JSON di tabel app_state.

const STATE_ID = 'default';
const MAX_BYTES = 2 * 1024 * 1024; // batas ukuran data 2 MB

// Akun login. Password dan kunci sesi tidak disimpan di kode.
// Nilainya diambil dari variabel lingkungan Cloudflare (secret Worker):
//   ADMIN_SALT, ADMIN_HASH, SESSION_SECRET
const AUTH_USER = 'admin';
// Akun tamu untuk peninjau porto: hanya bisa melihat data, tidak bisa mengubah.
// Akun tamu memang publik, jadi sidik jarinya tetap di kode.
const GUEST_USER = 'tamu';
const GUEST_SALT = '84607711fa53fdd89c62bb1c09dc1e37';
const GUEST_HASH = '97a88d9d7bcd5b44c449ea7728fe28941cd465d3a740fd931e814f0943e2b137';
const PASS_ITER = 100000;
const SESSION_COOKIE = 'af_session';
const SESSION_MAX_AGE = 30 * 24 * 60 * 60; // 30 hari (detik)

let tableReady = false;

const enc = new TextEncoder();

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders
    }
  });
}

function bytesFromHex(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function hexFromBytes(buf) {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function b64urlFromBytes(buf) {
  let bin = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlToBytes(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifyPassword(password, saltHex, hashHex) {
  if (!saltHex || !hashHex) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: bytesFromHex(saltHex), iterations: PASS_ITER, hash: 'SHA-256' },
    key,
    256
  );
  return safeEqual(hexFromBytes(bits), hashHex);
}

async function hmac(env, payload) {
  const secret = env && env.SESSION_SECRET;
  if (!secret) return null;
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(String(secret)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  return crypto.subtle.sign('HMAC', key, enc.encode(payload));
}

async function makeSessionToken(env, user, role) {
  const payload = b64urlFromBytes(enc.encode(JSON.stringify({
    u: user,
    r: role,
    exp: Date.now() + SESSION_MAX_AGE * 1000
  })));
  const raw = await hmac(env, payload);
  if (!raw) return '';
  const sig = b64urlFromBytes(raw);
  return payload + '.' + sig;
}

function getCookie(request, name) {
  const raw = request.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) return part.slice(idx + 1).trim();
  }
  return '';
}

// Kembalikan { user, role } bila sesi sah, atau null.
async function readSession(env, request) {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  try {
    const raw = await hmac(env, parts[0]);
    if (!raw) return null;
    const expected = b64urlFromBytes(raw);
    if (!safeEqual(parts[1], expected)) return null;
    const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0])));
    if (!payload || typeof payload.exp !== 'number' || payload.exp <= Date.now()) return null;
    if (payload.u === AUTH_USER && payload.r === 'admin') return { user: AUTH_USER, role: 'admin' };
    if (payload.u === GUEST_USER && payload.r === 'guest') return { user: GUEST_USER, role: 'guest' };
    return null;
  } catch (e) {
    return null;
  }
}

function isSecureRequest(request) {
  const url = new URL(request.url);
  if (url.protocol === 'https:') return true;
  const proto = (request.headers.get('X-Forwarded-Proto') || '').split(',')[0].trim();
  return proto === 'https';
}

function sessionCookie(request, value, maxAge) {
  const parts = [
    `${SESSION_COOKIE}=${value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`
  ];
  if (isSecureRequest(request)) parts.push('Secure');
  return parts.join('; ');
}

// Tolak permintaan dari situs lain (perlindungan CSRF).
function isSameOrigin(request) {
  const origin = request.headers.get('Origin');
  if (!origin) return false;
  const fetchSite = request.headers.get('Sec-Fetch-Site');
  if (fetchSite === 'cross-site') return false;
  try {
    const originHost = new URL(origin).host;
    const hosts = [
      new URL(request.url).host,
      request.headers.get('Host'),
      (request.headers.get('X-Forwarded-Host') || '').split(',')[0].trim()
    ];
    if (hosts.some((h) => h && h === originHost)) return true;
    // Di belakang proxy pengembangan, host yang dilihat Worker bisa berbeda
    // dari host publik di browser.
    return fetchSite === 'same-origin';
  } catch (e) {
    return false;
  }
}

async function handleLogin(request, env) {
  if (!isSameOrigin(request)) return json({ error: 'Asal permintaan tidak diizinkan' }, 403);
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Isi permintaan tidak valid' }, 400);
  }
  const username = String((body && body.username) || '').trim();
  const password = String((body && body.password) || '');
  let account = null;
  if (safeEqual(username, AUTH_USER)) {
    if (await verifyPassword(password, env.ADMIN_SALT, env.ADMIN_HASH)) account = { name: AUTH_USER, role: 'admin' };
  } else if (safeEqual(username, GUEST_USER)) {
    if (await verifyPassword(password, GUEST_SALT, GUEST_HASH)) account = { name: GUEST_USER, role: 'guest' };
  }
  if (!account) {
    // Perlambat percobaan berulang agar sulit menebak password.
    await new Promise((r) => setTimeout(r, 400));
    return json({ error: 'Username atau password salah' }, 401);
  }
  const token = await makeSessionToken(env, account.name, account.role);
  if (!token) return json({ error: 'Kunci sesi belum diatur di server' }, 500);
  return json(
    { ok: true, username: account.name, role: account.role },
    200,
    { 'Set-Cookie': sessionCookie(request, token, SESSION_MAX_AGE) }
  );
}

async function ensureTable(env) {
  if (tableReady) return;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS app_state (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      rev INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    )`
  ).run();
  tableReady = true;
}

async function readState(env, full) {
  const row = await env.DB.prepare(
    'SELECT data, rev, updated_at FROM app_state WHERE id = ?'
  ).bind(STATE_ID).first();
  if (!row) return { rev: 0, updatedAt: null, data: null };
  return {
    rev: row.rev,
    updatedAt: row.updated_at,
    data: full ? JSON.parse(row.data) : undefined
  };
}

function validData(data) {
  return !!data && typeof data === 'object' && !Array.isArray(data) &&
    Array.isArray(data.categories) && Array.isArray(data.products) &&
    Array.isArray(data.transactions) && Array.isArray(data.cashflows);
}

async function handlePut(request, env) {
  if (!isSameOrigin(request)) return json({ error: 'Asal permintaan tidak diizinkan' }, 403);

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Isi permintaan tidak valid' }, 400);
  }

  const baseRev = body && Number.isInteger(body.baseRev) ? body.baseRev : -1;
  const data = body && body.data;
  if (baseRev < 0 || !validData(data)) {
    return json({ error: 'Format data tidak valid' }, 400);
  }

  const raw = JSON.stringify(data);
  if (raw.length > MAX_BYTES) return json({ error: 'Data terlalu besar' }, 413);

  await ensureTable(env);
  const now = new Date().toISOString();
  const row = await env.DB.prepare(
    'SELECT data, rev, updated_at FROM app_state WHERE id = ?'
  ).bind(STATE_ID).first();

  if (!row) {
    if (baseRev !== 0) {
      return json({ error: 'conflict', rev: 0, updatedAt: null, data: null }, 409);
    }
    const res = await env.DB.prepare(
      'INSERT OR IGNORE INTO app_state (id, data, rev, updated_at) VALUES (?, ?, 1, ?)'
    ).bind(STATE_ID, raw, now).run();
    if (!res.meta.changes) {
      const cur = await readState(env, true);
      return json({ error: 'conflict', ...cur }, 409);
    }
    return json({ rev: 1, updatedAt: now });
  }

  if (row.rev !== baseRev) {
    return json({
      error: 'conflict',
      rev: row.rev,
      updatedAt: row.updated_at,
      data: JSON.parse(row.data)
    }, 409);
  }

  const res = await env.DB.prepare(
    'UPDATE app_state SET data = ?, rev = rev + 1, updated_at = ? WHERE id = ? AND rev = ?'
  ).bind(raw, now, STATE_ID, baseRev).run();
  if (!res.meta.changes) {
    const cur = await readState(env, true);
    return json({ error: 'conflict', ...cur }, 409);
  }
  return json({ rev: baseRev + 1, updatedAt: now });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/session') {
      if (request.method !== 'GET') return json({ error: 'Metode tidak didukung' }, 405);
      const session = await readSession(env, request);
      return json(session
        ? { authenticated: true, username: session.user, role: session.role }
        : { authenticated: false });
    }

    if (url.pathname === '/api/login') {
      if (request.method !== 'POST') return json({ error: 'Metode tidak didukung' }, 405);
      try {
        return await handleLogin(request, env);
      } catch (e) {
        return json({ error: 'Kesalahan server: ' + (e && e.message ? e.message : 'tidak diketahui') }, 500);
      }
    }

    if (url.pathname === '/api/logout') {
      if (request.method !== 'POST') return json({ error: 'Metode tidak didukung' }, 405);
      if (!isSameOrigin(request)) return json({ error: 'Asal permintaan tidak diizinkan' }, 403);
      return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(request, '', 0) });
    }

    if (url.pathname === '/api/state') {
      if (!env.DB) return json({ error: 'Database belum terpasang' }, 503);
      try {
        const session = await readSession(env, request);
        if (!session) return json({ error: 'unauthorized' }, 401);
        if (request.method === 'GET') {
          await ensureTable(env);
          return json(await readState(env, url.searchParams.get('full') === '1'));
        }
        if (request.method === 'PUT') {
          // Akun tamu hanya boleh membaca data.
          if (session.role !== 'admin') return json({ error: 'Mode tamu hanya bisa melihat data' }, 403);
          return await handlePut(request, env);
        }
        return json({ error: 'Metode tidak didukung' }, 405);
      } catch (e) {
        return json({ error: 'Kesalahan server: ' + (e && e.message ? e.message : 'tidak diketahui') }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
