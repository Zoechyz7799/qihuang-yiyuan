#!/usr/bin/env node
/** Smoke-test mock OAuth routes against worker.js (no network to Zhihu). */

import { pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const worker = await import(pathToFileURL(join(__dirname, 'worker.js')).href);
const fetchHandler = worker.default.fetch;

const env = {
  ZHIHU_OAUTH_APP_ID: '',
  ZHIHU_OAUTH_APP_KEY: '',
  ZHIHU_OAUTH_REDIRECT_URI: 'http://127.0.0.1:8787/auth/callback',
  SITE_ORIGIN: 'http://127.0.0.1:4719',
  ALLOWED_ORIGINS: 'http://127.0.0.1:4719',
  ZHIHU_OAUTH_MOCK: '1',
};

function req(path, init = {}) {
  const headers = new Headers(init.headers || {});
  if (!headers.has('Origin')) headers.set('Origin', 'http://127.0.0.1:4719');
  return new Request('http://127.0.0.1:8787' + path, { ...init, headers });
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const statusRes = await fetchHandler(req('/auth/status'), env);
const status = await statusRes.json();
assert(status.mock === true, 'expected mock status');
assert(status.ok === true, 'expected ok');

const loginRes = await fetchHandler(
  req('/auth/login?return_to=' + encodeURIComponent('http://127.0.0.1:4719/?page=home')),
  env,
);
assert(loginRes.status === 302, 'login should redirect');
const loc = loginRes.headers.get('Location') || '';
assert(loc.includes('zhihu_auth=ok') || loc.startsWith('http://127.0.0.1:4719'), 'login redirect target');
const setCookie = loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : [];
const cookieHeader = (setCookie.length ? setCookie : [loginRes.headers.get('Set-Cookie')])
  .filter(Boolean)
  .map((c) => c.split(';')[0])
  .join('; ');
assert(cookieHeader.includes('qh_session='), 'session cookie missing: ' + cookieHeader);

const meRes = await fetchHandler(
  req('/auth/me', { headers: { Cookie: cookieHeader, Origin: 'http://127.0.0.1:4719' } }),
  env,
);
const me = await meRes.json();
assert(me.authenticated === true, 'expected authenticated');
assert(me.user && me.user.name, 'expected user name');
assert(!('accessToken' in (me.user || {})), 'token must not leak to client');
assert(!me.access_token, 'token must not leak');

const logoutRes = await fetchHandler(
  req('/auth/logout', {
    method: 'POST',
    headers: { Cookie: cookieHeader, Origin: 'http://127.0.0.1:4719' },
  }),
  env,
);
const loggedOut = await logoutRes.json();
assert(loggedOut.ok === true, 'logout ok');

const me2 = await (
  await fetchHandler(
    req('/auth/me', { headers: { Cookie: cookieHeader, Origin: 'http://127.0.0.1:4719' } }),
    env,
  )
).json();
// Session deleted server-side; cookie value may still be sent but should not authenticate.
assert(me2.authenticated === false, 'session should be cleared after logout');

console.log('oauth mock tests passed');
