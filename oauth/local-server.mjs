#!/usr/bin/env node
/**
 * Local OAuth mock / integration server.
 * Reuses worker.js handlers via the Workers-compatible export.
 *
 *   node oauth/local-server.mjs
 *   # listens on http://127.0.0.1:8787
 *
 * Defaults to mock mode (no App Key). Set env vars to exercise the real flow.
 */

import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';

const env = {
  ZHIHU_OAUTH_APP_ID: process.env.ZHIHU_OAUTH_APP_ID || '',
  ZHIHU_OAUTH_APP_KEY: process.env.ZHIHU_OAUTH_APP_KEY || '',
  ZHIHU_OAUTH_REDIRECT_URI:
    process.env.ZHIHU_OAUTH_REDIRECT_URI || `http://${HOST}:${PORT}/auth/callback`,
  SITE_ORIGIN: process.env.SITE_ORIGIN || 'http://127.0.0.1:4719',
  ALLOWED_ORIGINS:
    process.env.ALLOWED_ORIGINS ||
    'http://127.0.0.1:4719,http://localhost:4719,http://127.0.0.1:8787,http://localhost:8787,https://zoechyz7799.github.io',
  ZHIHU_OAUTH_MOCK: process.env.ZHIHU_OAUTH_MOCK || (process.env.ZHIHU_OAUTH_APP_KEY ? '0' : '1'),
  SESSIONS: null,
};

const workerPath = join(__dirname, 'worker.js');
const worker = await import(pathToFileURL(workerPath).href);
const handler = worker.default.fetch;

function loadDotEnv() {
  try {
    const text = readFileSync(join(__dirname, '.dev.vars'), 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const i = trimmed.indexOf('=');
      if (i < 0) continue;
      const key = trimmed.slice(0, i).trim();
      let val = trimmed.slice(i + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env) || process.env[key] === '') {
        env[key] = val;
        process.env[key] = val;
      }
    }
  } catch {
    /* optional */
  }
}

loadDotEnv();

const server = http.createServer(async (req, res) => {
  try {
    const host = req.headers.host || `${HOST}:${PORT}`;
    const url = new URL(req.url || '/', `http://${host}`);
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (v == null) continue;
      if (Array.isArray(v)) v.forEach((item) => headers.append(k, item));
      else headers.set(k, v);
    }
    let body = null;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      body = await readBody(req);
    }
    const request = new Request(url, { method: req.method, headers, body });
    const response = await handler(request, env);
    res.statusCode = response.status;
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() === 'set-cookie') {
        const existing = res.getHeader('Set-Cookie');
        if (!existing) res.setHeader('Set-Cookie', value);
        else if (Array.isArray(existing)) res.setHeader('Set-Cookie', [...existing, value]);
        else res.setHeader('Set-Cookie', [existing, value]);
        return;
      }
      res.setHeader(key, value);
    });
    const buf = Buffer.from(await response.arrayBuffer());
    res.end(buf);
  } catch (err) {
    console.error(err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'local_server_error' }));
  }
});

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

server.listen(PORT, HOST, () => {
  const mock = env.ZHIHU_OAUTH_MOCK === '1' || !env.ZHIHU_OAUTH_APP_KEY;
  console.log(`Zhihu OAuth local server http://${HOST}:${PORT}`);
  console.log(`mode: ${mock ? 'MOCK' : 'LIVE'}`);
  console.log(`callback register: ${env.ZHIHU_OAUTH_REDIRECT_URI}`);
});
