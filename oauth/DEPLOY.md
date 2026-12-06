# Deploy Zhihu OAuth Worker (Zoe)

**Live (deployed by Zoe):**

- Worker: `https://qihuang-yiyuan-oauth.zoechyz7799.workers.dev`
- Callback (must stay exact): `https://qihuang-yiyuan-oauth.zoechyz7799.workers.dev/auth/callback`
- Frontend `apiBase` points at the Worker origin
- After Bearer handoff changes: **re-deploy this Worker**, then merge/Pages so `zhihu-auth.js` picks up hash → localStorage

```bash
cd oauth
npx wrangler deploy
```

Use the steps below to rotate the App Key secret or first-time setup.

App ID **1035** is in `wrangler.toml` and `zhihu-auth-config.js`.  
**App Key** must only be entered via `wrangler secret put` (or gitignored `.dev.vars`). Never commit it.

Basic login does **not** need Access Secret. Skip `ZHIHU_ACCESS_SECRET` unless you later add user-list APIs.

## 1) Login to Cloudflare

Browser OAuth (interactive):

```bash
cd oauth
npx wrangler login
npx wrangler whoami
```

Or API token (CI / non-interactive):

1. Cloudflare Dashboard → **My Profile** → **API Tokens** → **Create Token**.
2. Use template **Edit Cloudflare Workers** (Account → Workers Scripts: Edit; Account Settings: Read is enough for deploy).
3. Then in the same shell:

```bash
export CLOUDFLARE_API_TOKEN='…paste token…'
# optional if you have several accounts:
# export CLOUDFLARE_ACCOUNT_ID='…account id…'
npx wrangler whoami
```

## 2) (Recommended) KV for sessions

```bash
cd oauth
npx wrangler kv namespace create SESSIONS
```

Paste the returned `id` into `wrangler.toml` under `[[kv_namespaces]]` and uncomment that block.

## 3) First deploy (discover workers.dev URL)

```bash
cd oauth
npx wrangler deploy
```

Copy the printed Worker URL, shaped like:

```text
https://qihuang-yiyuan-oauth.<YOUR_WORKERS_SUBDOMAIN>.workers.dev
```

## 4) Patch redirect URI to match that URL

Edit `oauth/wrangler.toml`:

```toml
ZHIHU_OAUTH_REDIRECT_URI = "https://qihuang-yiyuan-oauth.<YOUR_WORKERS_SUBDOMAIN>.workers.dev/auth/callback"
```

Redeploy:

```bash
npx wrangler deploy
```

## 5) Put App Key as a Worker Secret (interactive prompt — do not argv-paste into shell history if you can avoid it)

```bash
cd oauth
npx wrangler secret put ZHIHU_OAUTH_APP_KEY
```

When prompted, paste the App Key from hackathon **Edit Project**, press Enter.  
Confirm with Cloudflare dashboard → Workers → `qihuang-yiyuan-oauth` → Settings → Variables → Secrets (value stays hidden).

## 6) Register callback on Zhihu hackathon

Edit Project → **知乎登录回调地址** (exact string):

```text
https://qihuang-yiyuan-oauth.<YOUR_WORKERS_SUBDOMAIN>.workers.dev/auth/callback
```

Must match `ZHIHU_OAUTH_REDIRECT_URI` character-for-character (HTTPS, no extra slash).

## 7) Point the static site at the Worker

Edit repo root `zhihu-auth-config.js`:

```js
window.QimaiZhihuAuthConfig = {
  appId: '1035',
  apiBase: 'https://qihuang-yiyuan-oauth.<YOUR_WORKERS_SUBDOMAIN>.workers.dev',
  returnTo: '',
};
```

Commit, merge PR / push `main` so GitHub Pages picks it up.

## 8) Smoke check

```bash
curl -sS 'https://qihuang-yiyuan-oauth.<YOUR_WORKERS_SUBDOMAIN>.workers.dev/auth/status'
```

Expect `"configured": true` and `"mock": false` once the App Key secret is set.

Then open https://zoechyz7799.github.io/qihuang-yiyuan/ → hard gate → **知乎登录** → authorize → return with Zhihu display name (「山间练习者」 unchanged).
