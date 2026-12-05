/**
 * Frontend pointer to the OAuth Worker / local server.
 * Secrets never belong here — only public App ID + Worker origin.
 *
 * After Cloudflare deploy, set apiBase to your Worker origin, e.g.
 *   'https://qihuang-yiyuan-oauth.<account>.workers.dev'
 *
 * Empty apiBase → on localhost falls back to http://127.0.0.1:8787;
 * on GitHub Pages the login gate explains that the Worker is not wired yet.
 */
window.QimaiZhihuAuthConfig = {
  // Public hackathon App ID (safe to commit). App Key stays in Worker Secret only.
  appId: '1035',
  apiBase: '',
  // Prefer same-page return so the hard gate lifts after callback.
  returnTo: '',
};
