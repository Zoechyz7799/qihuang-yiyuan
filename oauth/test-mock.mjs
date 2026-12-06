#!/usr/bin/env node
/** Smoke-test mock OAuth + hash Bearer handoff against worker.js (no Zhihu network). */

import { pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const worker = await import(pathToFileURL(join(__dirname, 'worker.js')).href);
const fetchHandler = worker.default.fetch;

const env = {
  ZHIHU_OAUTH_APP_ID: '1035',
  ZHIHU_OAUTH_APP_KEY: '',
  ZHIHU_OAUTH_REDIRECT_URI: 'https://qihuang-yiyuan-oauth.zoechyz7799.workers.dev/auth/callback',
  SITE_ORIGIN: 'https://zoechyz7799.github.io',
  ALLOWED_ORIGINS: 'https://zoechyz7799.github.io,http://127.0.0.1:4719',
  ZHIHU_OAUTH_MOCK: '1',
};

function req(path, init = {}) {
  const headers = new Headers(init.headers || {});
  if (!headers.has('Origin')) headers.set('Origin', 'https://zoechyz7799.github.io');
  return new Request('https://qihuang-yiyuan-oauth.zoechyz7799.workers.dev' + path, { ...init, headers });
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const statusRes = await fetchHandler(req('/auth/status'), env);
const status = await statusRes.json();
assert(status.mock === true, 'expected mock status');
assert(status.handoff === 'hash_bearer', 'expected hash_bearer handoff');

const loginRes = await fetchHandler(
  req('/auth/login?return_to=' + encodeURIComponent('https://zoechyz7799.github.io/qihuang-yiyuan/')),
  env,
);
assert(loginRes.status === 302, 'login should redirect');
const loc = loginRes.headers.get('Location') || '';
assert(loc.includes('zhihu_auth=ok'), 'login redirect should mark ok');
assert(/#zhihu_token=/.test(loc), 'login redirect must include #zhihu_token= handoff: ' + loc);

const hash = loc.split('#')[1] || '';
const token = new URLSearchParams(hash).get('zhihu_token') || hash.replace(/^zhihu_token=/, '');
assert(token && token.includes('.'), 'signed token missing');

// No cookie — Incognito / Safari third-party cookie blocked path
const meBearer = await (
  await fetchHandler(
    req('/auth/me', {
      headers: {
        Origin: 'https://zoechyz7799.github.io',
        Authorization: 'Bearer ' + token,
      },
    }),
    env,
  )
).json();
assert(meBearer.authenticated === true, 'bearer /auth/me should authenticate');
assert(meBearer.via === 'bearer', 'expected via=bearer');
assert(meBearer.user && meBearer.user.name, 'expected user name');
assert(!meBearer.access_token, 'oauth token must not leak');

const meNoAuth = await (
  await fetchHandler(
    req('/auth/me', { headers: { Origin: 'https://zoechyz7799.github.io' } }),
    env,
  )
).json();
assert(meNoAuth.authenticated === false, 'without cookie/bearer should be logged out');

const opt = await fetchHandler(
  req('/auth/me', {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://zoechyz7799.github.io',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
  }),
  env,
);
assert(opt.status === 204, 'OPTIONS should be 204');
const allowHeaders = (opt.headers.get('Access-Control-Allow-Headers') || '').toLowerCase();
assert(allowHeaders.includes('authorization'), 'CORS must allow Authorization: ' + allowHeaders);

const logoutRes = await (
  await fetchHandler(
    req('/auth/logout', {
      method: 'POST',
      headers: {
        Origin: 'https://zoechyz7799.github.io',
        Authorization: 'Bearer ' + token,
      },
    }),
    env,
  )
).json();
assert(logoutRes.ok === true, 'logout ok');

const meAfter = await (
  await fetchHandler(
    req('/auth/me', {
      headers: {
        Origin: 'https://zoechyz7799.github.io',
        Authorization: 'Bearer ' + token,
      },
    }),
    env,
  )
).json();
assert(meAfter.authenticated === false, 'session cleared after bearer logout');

console.log('oauth mock + bearer handoff tests passed');
