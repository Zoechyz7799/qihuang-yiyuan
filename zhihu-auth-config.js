/**
 * Frontend pointer to the OAuth Worker / local server.
 * Secrets never belong here — only public App ID + Worker origin.
 *
 * On localhost, empty apiBase still falls back to http://127.0.0.1:8787 in zhihu-auth.js
 * only when apiBase is left blank; production Pages uses the Worker below.
 */
window.QimaiZhihuAuthConfig = {
  // Public hackathon App ID (safe to commit). App Key stays in Worker Secret only.
  appId: '1035',
  apiBase: 'https://qihuang-yiyuan-oauth.zoechyz7799.workers.dev',
  // Prefer same-page return so the hard gate lifts after callback.
  returnTo: '',
};
