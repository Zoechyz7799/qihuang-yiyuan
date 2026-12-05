/**
 * Frontend pointer to the OAuth Worker / local server.
 * Secrets never belong here — only the public API origin.
 *
 * After Cloudflare deploy, set apiBase to your Worker origin, e.g.
 *   'https://qihuang-yiyuan-oauth.YOUR_SUBDOMAIN.workers.dev'
 *
 * Empty apiBase → client shows the gate and offers mock/local instructions.
 */
window.QimaiZhihuAuthConfig = {
  apiBase: '',
  // Prefer same-page return so the hard gate lifts after callback.
  returnTo: '',
};
