/**
 * Zhihu Hackathon OAuth Worker
 * - Authorization-code exchange + /user profile fetch stay on the server
 * - HttpOnly Cookie session kept for same-site / compatible browsers
 * - Also mints a signed session token in the post-login redirect hash
 *   (`#zhihu_token=…`) so github.io can send `Authorization: Bearer`
 *   when third-party cookies (workers.dev) are blocked (Safari / Incognito)
 *
 * Routes:
 *   GET  /auth/login
 *   GET  /auth/callback
 *   GET  /auth/me
 *   POST /auth/logout
 *   GET  /auth/status
 *   OPTIONS (CORS preflight)
 */

const SESSION_COOKIE = 'qh_session';
const PENDING_COOKIE = 'qh_oauth_pending';
const SESSION_TTL_SEC = 60 * 60 * 24 * 7;
const MEMORY = new Map();

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (err) {
      console.error('oauth worker error', err && err.message);
      return json({ error: 'server_error' }, 500, request, env);
    }
  },
};

async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (request.method === 'OPTIONS') {
    return cors(new Response(null, { status: 204 }), request, env);
  }

  if (path === '/auth/status' && request.method === 'GET') {
    return json(statusPayload(env, url), 200, request, env);
  }

  if (path === '/auth/login' && request.method === 'GET') {
    return startLogin(request, env, url);
  }

  if (path === '/auth/callback' && request.method === 'GET') {
    return handleCallback(request, env, url);
  }

  if (path === '/auth/me' && request.method === 'GET') {
    return getMe(request, env);
  }

  if (path === '/auth/logout' && (request.method === 'POST' || request.method === 'GET')) {
    return logout(request, env);
  }

  if (path === '/' || path === '') {
    return json({
      service: 'qihuang-yiyuan-oauth',
      routes: ['/auth/login', '/auth/callback', '/auth/me', '/auth/logout', '/auth/status'],
      handoff: 'hash_bearer',
    }, 200, request, env);
  }

  return json({ error: 'not_found' }, 404, request, env);
}

function statusPayload(env, url) {
  const mock = isMock(env) || url.searchParams.get('mock') === '1';
  const configured = Boolean(env.ZHIHU_OAUTH_APP_ID && env.ZHIHU_OAUTH_APP_KEY && env.ZHIHU_OAUTH_REDIRECT_URI);
  return {
    ok: true,
    mock,
    configured: configured && !mock,
    redirectUri: env.ZHIHU_OAUTH_REDIRECT_URI || null,
    siteOrigin: env.SITE_ORIGIN || null,
    handoff: 'hash_bearer',
  };
}

function isMock(env) {
  return env.ZHIHU_OAUTH_MOCK === '1' || env.ZHIHU_OAUTH_MOCK === 'true' || !env.ZHIHU_OAUTH_APP_KEY;
}

async function startLogin(request, env, url) {
  const returnTo = sanitizeReturnTo(url.searchParams.get('return_to'), env);
  const forceMock = url.searchParams.get('mock') === '1' || isMock(env);

  if (forceMock) {
    const sessionId = randomId();
    const user = mockUser();
    const expiresAt = Date.now() + SESSION_TTL_SEC * 1000;
    await putSession(env, sessionId, {
      accessToken: 'mock',
      expiresAt,
      user,
    });
    return redirectSession(sessionId, withAuthOk(returnTo), request, env, expiresAt);
  }

  if (!env.ZHIHU_OAUTH_APP_ID || !env.ZHIHU_OAUTH_REDIRECT_URI) {
    return json({ error: 'oauth_not_configured' }, 503, request, env);
  }

  const pending = randomId();
  await putSession(env, `pending:${pending}`, {
    returnTo,
    createdAt: Date.now(),
  }, 600);

  const authorize = new URL('https://openapi.zhihu.com/authorize');
  authorize.searchParams.set('redirect_uri', env.ZHIHU_OAUTH_REDIRECT_URI);
  authorize.searchParams.set('app_id', env.ZHIHU_OAUTH_APP_ID);
  authorize.searchParams.set('response_type', 'code');
  // Platform historically may not echo state; still bind the login start to our pending cookie.
  authorize.searchParams.set('state', pending);

  const headers = new Headers({ Location: authorize.toString() });
  appendSetCookie(headers, pendingCookie(pending, request, 600));
  return cors(new Response(null, { status: 302, headers }), request, env);
}

async function handleCallback(request, env, url) {
  const returnFallback = siteHome(env);
  const code = url.searchParams.get('authorization_code') || url.searchParams.get('code');
  const cookies = parseCookies(request.headers.get('Cookie') || '');
  const pending = cookies[PENDING_COOKIE] || url.searchParams.get('state');

  if (!code) {
    return redirectWithClear(withAuthFlag(returnFallback, 'denied'), request, env);
  }

  if (isMock(env)) {
    const sessionId = randomId();
    const expiresAt = Date.now() + SESSION_TTL_SEC * 1000;
    await putSession(env, sessionId, {
      accessToken: 'mock',
      expiresAt,
      user: mockUser(),
    });
    return redirectSession(sessionId, withAuthOk(returnFallback), request, env, expiresAt);
  }

  let returnTo = returnFallback;
  if (pending) {
    const pendingData = await getSession(env, `pending:${pending}`);
    if (pendingData && pendingData.returnTo) returnTo = pendingData.returnTo;
    await deleteSession(env, `pending:${pending}`);
  }

  const token = await exchangeToken(env, code);
  if (!token || !token.access_token) {
    return redirectWithClear(withAuthFlag(returnTo, 'token_failed'), request, env);
  }

  const user = await fetchUser(token.access_token);
  if (!user || !(user.uid || user.hash_id)) {
    return redirectWithClear(withAuthFlag(returnTo, 'profile_failed'), request, env);
  }

  const sessionId = randomId();
  const expiresIn = Number(token.expires_in) || 3600;
  // Keep app session at least as long as OAuth token; floor to SESSION_TTL for UX.
  const expiresAt = Date.now() + Math.max(expiresIn, SESSION_TTL_SEC) * 1000;
  await putSession(env, sessionId, {
    accessToken: token.access_token,
    expiresAt,
    user: publicUser(user),
  }, Math.ceil((expiresAt - Date.now()) / 1000));

  return redirectSession(sessionId, withAuthOk(returnTo), request, env, expiresAt);
}

async function getMe(request, env) {
  const resolved = await resolveSession(request, env);
  if (!resolved) {
    return json({ authenticated: false, user: null, mock: isMock(env) }, 200, request, env);
  }

  const { sessionId, session, via } = resolved;
  if (session.expiresAt && Date.now() > session.expiresAt) {
    await deleteSession(env, sessionId);
    const headers = new Headers();
    if (via === 'cookie') appendSetCookie(headers, clearCookie(SESSION_COOKIE, request));
    return cors(jsonBody({ authenticated: false, user: null, reason: 'expired', mock: isMock(env) }, 200, headers), request, env);
  }

  return json({
    authenticated: true,
    user: session.user,
    mock: session.accessToken === 'mock' || isMock(env),
    via,
  }, 200, request, env);
}

async function logout(request, env) {
  const resolved = await resolveSession(request, env);
  if (resolved) await deleteSession(env, resolved.sessionId);
  const headers = new Headers();
  appendSetCookie(headers, clearCookie(SESSION_COOKIE, request));
  appendSetCookie(headers, clearCookie(PENDING_COOKIE, request));
  return cors(jsonBody({ ok: true, authenticated: false }, 200, headers), request, env);
}

async function resolveSession(request, env) {
  const bearer = bearerToken(request);
  if (bearer) {
    const claims = await verifySessionToken(env, bearer);
    if (!claims) return null;
    const session = await getSession(env, claims.sid);
    if (!session || !session.user) return null;
    return { sessionId: claims.sid, session, via: 'bearer' };
  }

  const cookies = parseCookies(request.headers.get('Cookie') || '');
  const sessionId = cookies[SESSION_COOKIE];
  if (!sessionId) return null;
  const session = await getSession(env, sessionId);
  if (!session || !session.user) return null;
  return { sessionId, session, via: 'cookie' };
}

function bearerToken(request) {
  const header = request.headers.get('Authorization') || '';
  const m = /^Bearer\s+(\S+)/i.exec(header);
  return m ? m[1] : null;
}

function signingSecret(env) {
  return env.SESSION_SIGNING_SECRET || env.ZHIHU_OAUTH_APP_KEY || 'qihuang-local-mock-signing-key';
}

async function mintSessionToken(env, sessionId, expiresAt) {
  const payload = b64urlJson({ sid: sessionId, exp: expiresAt });
  const sig = await hmacSign(env, payload);
  return payload + '.' + sig;
}

async function verifySessionToken(env, token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = await hmacSign(env, payload);
  if (!timingSafeEqual(sig, expected)) return null;
  let data;
  try {
    data = JSON.parse(b64urlDecode(payload));
  } catch {
    return null;
  }
  if (!data || !data.sid || !data.exp) return null;
  if (Date.now() > Number(data.exp)) return null;
  return { sid: String(data.sid), exp: Number(data.exp) };
}

async function hmacSign(env, payload) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(signingSecret(env)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return b64urlBytes(new Uint8Array(mac));
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

function b64urlJson(obj) {
  return b64urlBytes(new TextEncoder().encode(JSON.stringify(obj)));
}

function b64urlBytes(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function b64urlDecode(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function exchangeToken(env, code) {
  const body = new URLSearchParams();
  body.set('app_id', env.ZHIHU_OAUTH_APP_ID);
  body.set('app_key', env.ZHIHU_OAUTH_APP_KEY);
  body.set('grant_type', 'authorization_code');
  body.set('redirect_uri', env.ZHIHU_OAUTH_REDIRECT_URI);
  body.set('code', code);

  const res = await fetch('https://openapi.zhihu.com/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const text = await res.text();
  const data = parseZhihuJson(text);
  if (!data || !data.access_token) return null;
  return data;
}

async function fetchUser(accessToken) {
  const res = await fetch('https://openapi.zhihu.com/user', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const text = await res.text();
  const data = parseZhihuJson(text);
  if (!data) return null;
  if (data.uid != null || data.hash_id || data.name) return data;
  if (data.code && data.code !== 20000 && data.code !== 0) return null;
  return null;
}

function publicUser(user) {
  return {
    uid: user.uid != null ? String(user.uid) : null,
    hash_id: user.hash_id || null,
    name: user.name || '知乎用户',
    headline: user.headline || '',
    avatar_path: user.avatar_path || '',
  };
}

function mockUser() {
  return {
    uid: 'mock-uid',
    hash_id: 'mock-hash',
    name: '知乎体验用户',
    headline: 'Mock OAuth（未配置 App Key）',
    avatar_path: '',
  };
}

function parseZhihuJson(text) {
  if (!text) return null;
  try {
    const patched = String(text).replace(/"uid"\s*:\s*(-?\d+)/g, '"uid":"$1"');
    return JSON.parse(patched);
  } catch {
    return null;
  }
}

async function redirectSession(sessionId, location, request, env, expiresAt) {
  const dest = new URL(location);
  const exp = expiresAt || Date.now() + SESSION_TTL_SEC * 1000;
  const handoff = await mintSessionToken(env, sessionId, exp);
  dest.hash = 'zhihu_token=' + handoff;
  const headers = new Headers({ Location: dest.toString() });
  appendSetCookie(headers, sessionCookie(sessionId, request, SESSION_TTL_SEC));
  appendSetCookie(headers, clearCookie(PENDING_COOKIE, request));
  return cors(new Response(null, { status: 302, headers }), request, env);
}

function redirectWithClear(location, request, env) {
  const headers = new Headers({ Location: location });
  appendSetCookie(headers, clearCookie(PENDING_COOKIE, request));
  return cors(new Response(null, { status: 302, headers }), request, env);
}

function withAuthOk(url) {
  return withAuthFlag(url, 'ok');
}

function withAuthFlag(url, flag) {
  const dest = new URL(url);
  dest.searchParams.set('zhihu_auth', flag);
  return dest.toString();
}

function sanitizeReturnTo(value, env) {
  const fallback = siteHome(env);
  if (!value) return fallback;
  try {
    const u = new URL(value);
    const allowed = allowedOrigins(env);
    if (!allowed.includes(u.origin)) return fallback;
    u.searchParams.delete('zhihu_auth');
    u.hash = '';
    return u.toString();
  } catch {
    return fallback;
  }
}

function siteHome(env) {
  const origin = (env.SITE_ORIGIN || 'https://zoechyz7799.github.io').replace(/\/$/, '');
  if (origin.includes('github.io')) {
    return origin + '/qihuang-yiyuan/';
  }
  return origin + '/';
}

function allowedOrigins(env) {
  const raw = env.ALLOWED_ORIGINS || '';
  const list = raw.split(',').map((s) => s.trim()).filter(Boolean);
  if (!list.length) {
    return [
      'https://zoechyz7799.github.io',
      'http://127.0.0.1:4719',
      'http://localhost:4719',
      'http://127.0.0.1:8787',
      'http://localhost:8787',
    ];
  }
  return list;
}

function corsOrigin(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return null;
  return allowedOrigins(env).includes(origin) ? origin : null;
}

function cors(response, request, env) {
  const origin = corsOrigin(request, env);
  if (origin) {
    response.headers.set('Access-Control-Allow-Origin', origin);
    response.headers.set('Access-Control-Allow-Credentials', 'true');
    response.headers.set('Vary', 'Origin');
  }
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  response.headers.set('Access-Control-Max-Age', '86400');
  return response;
}

function json(data, status, request, env) {
  return cors(jsonBody(data, status), request, env);
}

function jsonBody(data, status = 200, headers = new Headers()) {
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(data), { status, headers });
}

function sessionCookie(id, request, maxAge) {
  return cookiePair(SESSION_COOKIE, id, request, maxAge);
}

function pendingCookie(id, request, maxAge) {
  return cookiePair(PENDING_COOKIE, id, request, maxAge);
}

function clearCookie(name, request) {
  return cookiePair(name, '', request, 0);
}

function cookiePair(name, value, request, maxAge) {
  const secure = isHttps(request);
  const parts = [
    `${name}=${value}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.max(0, maxAge | 0)}`,
    'SameSite=None',
  ];
  if (secure) parts.push('Secure');
  else {
    parts[parts.indexOf('SameSite=None')] = 'SameSite=Lax';
  }
  return parts.join('; ');
}

function appendSetCookie(headers, value) {
  headers.append('Set-Cookie', value);
}

function isHttps(request) {
  const url = new URL(request.url);
  if (url.protocol === 'https:') return true;
  const proto = request.headers.get('X-Forwarded-Proto');
  return proto === 'https';
}

function parseCookies(header) {
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function putSession(env, id, data, ttlSec = SESSION_TTL_SEC) {
  const payload = JSON.stringify(data);
  if (env.SESSIONS) {
    await env.SESSIONS.put(id, payload, { expirationTtl: Math.max(60, ttlSec | 0) });
    return;
  }
  MEMORY.set(id, { payload, expiresAt: Date.now() + ttlSec * 1000 });
}

async function getSession(env, id) {
  if (env.SESSIONS) {
    const raw = await env.SESSIONS.get(id);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  }
  const row = MEMORY.get(id);
  if (!row) return null;
  if (row.expiresAt && Date.now() > row.expiresAt) {
    MEMORY.delete(id);
    return null;
  }
  try { return JSON.parse(row.payload); } catch { return null; }
}

async function deleteSession(env, id) {
  if (env.SESSIONS) {
    await env.SESSIONS.delete(id);
    return;
  }
  MEMORY.delete(id);
}
