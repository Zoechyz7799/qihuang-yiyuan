/**
 * Zhihu OAuth hard gate for 气脉陪练.
 * - Does NOT change 「山间练习者」 local narrative / progress name
 * - On entry: dims the page and blocks interaction until Zhihu login succeeds
 * - After auth: lifts gate; shows Zhihu display name + logout in the topbar
 * - Cross-site handoff: read `#zhihu_token=` from OAuth redirect, store in
 *   localStorage, send `Authorization: Bearer` (Safari/Incognito block workers.dev cookies)
 */
(function () {
  'use strict';

  const cfg = window.QimaiZhihuAuthConfig || {};
  const LOCAL_BRAND = '山间练习者';
  const TOKEN_KEY = 'qimai_zhihu_session';

  function apiBase() {
    const raw = (cfg.apiBase || '').trim().replace(/\/$/, '');
    if (raw) return raw;
    if (/^(localhost|127\.0\.0\.1)$/i.test(location.hostname)) {
      return 'http://127.0.0.1:8787';
    }
    return '';
  }

  function returnTo() {
    if (cfg.returnTo) return cfg.returnTo;
    return location.href.split('#')[0];
  }

  function $(id) {
    return document.getElementById(id);
  }

  function getStoredToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch {
      return '';
    }
  }

  function setStoredToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* private mode quirks */
    }
  }

  function clearStoredToken() {
    setStoredToken('');
  }

  /** Capture `#zhihu_token=…` from OAuth redirect and strip it from the URL. */
  function captureHashToken() {
    const hash = location.hash || '';
    if (!hash || hash.indexOf('zhihu_token=') < 0) return false;
    const m = /(?:^|#|&)zhihu_token=([^&]*)/.exec(hash);
    const token = m ? decodeURIComponent(m[1]) : '';
    if (!token) return false;
    setStoredToken(token);
    history.replaceState(null, '', location.pathname + location.search);
    return true;
  }

  function ensureDom() {
    if (!$('zhihuAuthGate')) {
      const gate = document.createElement('div');
      gate.id = 'zhihuAuthGate';
      gate.setAttribute('role', 'dialog');
      gate.setAttribute('aria-modal', 'true');
      gate.setAttribute('aria-labelledby', 'zhihuGateTitle');
      gate.innerHTML =
        '<div class="zhihu-gate-card">' +
        '<p class="zhihu-gate-eyebrow">知乎创客松 · 登录后继续</p>' +
        '<h2 id="zhihuGateTitle">先用知乎账号登录</h2>' +
        '<p>登录后即可使用气脉陪练。本地练习身份仍是「' + LOCAL_BRAND + '」，不会被改写。</p>' +
        '<div class="zhihu-gate-actions">' +
        '<button type="button" class="button primary" id="zhihuGateLogin">知乎登录</button>' +
        '<button type="button" class="button" id="zhihuGateMock" hidden>体验 Mock 登录</button>' +
        '</div>' +
        '<p class="zhihu-gate-note" id="zhihuGateNote" role="status"></p>' +
        '</div>';
      document.body.appendChild(gate);
    }

    const wallet = document.querySelector('.wallet');
    if (wallet && !$('zhihuAuthSlot')) {
      const slot = document.createElement('div');
      slot.id = 'zhihuAuthSlot';
      slot.className = 'zhihu-auth-slot';
      slot.hidden = true;
      slot.innerHTML =
        '<span class="zhihu-auth-name" id="zhihuAuthName"></span>' +
        '<button type="button" class="zhihu-auth-logout" id="zhihuLogoutBtn">退出知乎</button>';
      const tools = wallet.querySelector('.topbar-tools');
      if (tools) wallet.insertBefore(slot, tools);
      else wallet.appendChild(slot);
    }

    const profile = $('profileLabel');
    if (profile && !profile.dataset.localBrandLocked) {
      profile.dataset.localBrandLocked = '1';
    }
  }

  function setNote(text, tone) {
    const note = $('zhihuGateNote');
    if (!note) return;
    note.textContent = text || '';
    if (tone) note.setAttribute('data-tone', tone);
    else note.removeAttribute('data-tone');
  }

  function setShellInert(locked) {
    for (const sel of ['#siteNavShell', '.workspace', '#fileWarning']) {
      const node = document.querySelector(sel);
      if (!node) continue;
      if (locked) node.setAttribute('inert', '');
      else node.removeAttribute('inert');
    }
  }

  function lockPage() {
    document.body.classList.add('zhihu-auth-locked');
    setShellInert(true);
    const gate = $('zhihuAuthGate');
    if (gate) gate.hidden = false;
    const login = $('zhihuGateLogin');
    if (login) login.focus();
  }

  function unlockPage() {
    document.body.classList.remove('zhihu-auth-locked');
    setShellInert(false);
    const gate = $('zhihuAuthGate');
    if (gate) gate.hidden = true;
  }

  function showLoggedIn(user, mock) {
    unlockPage();
    const slot = $('zhihuAuthSlot');
    const nameEl = $('zhihuAuthName');
    if (slot) slot.hidden = false;
    if (nameEl) {
      nameEl.textContent = (user && user.name) || '知乎用户';
      nameEl.title = mock ? 'Mock 登录' : '已登录知乎';
    }
    const profile = $('profileLabel');
    if (profile && profile.textContent.trim() === '') {
      profile.textContent = LOCAL_BRAND;
    }
  }

  function showLoggedOut() {
    const slot = $('zhihuAuthSlot');
    if (slot) slot.hidden = true;
    lockPage();
  }

  async function api(path, options) {
    const base = apiBase();
    if (!base) {
      const err = new Error('api_base_missing');
      err.code = 'api_base_missing';
      throw err;
    }
    const headers = new Headers((options && options.headers) || {});
    const token = getStoredToken();
    if (token) headers.set('Authorization', 'Bearer ' + token);
    const res = await fetch(base + path, {
      credentials: 'include',
      ...options,
      headers,
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  }

  function loginUrl(mock) {
    const base = apiBase();
    const u = new URL(base + '/auth/login');
    u.searchParams.set('return_to', returnTo());
    if (mock) u.searchParams.set('mock', '1');
    return u.toString();
  }

  function startLogin(mock) {
    const base = apiBase();
    if (!base) {
      setNote('尚未配置 OAuth 服务地址。请先部署 oauth Worker，并在 zhihu-auth-config.js 填写 apiBase。本地可先运行 node oauth/local-server.mjs。', 'error');
      return;
    }
    setNote(mock ? '正在进入 Mock 登录…' : '正在跳转知乎授权…', 'ok');
    location.href = loginUrl(mock);
  }

  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      /* still lock UI */
    }
    clearStoredToken();
    showLoggedOut();
    setNote('已退出知乎登录。再次登录后可继续使用。');
  }

  function readAuthQuery() {
    const params = new URLSearchParams(location.search);
    const flag = params.get('zhihu_auth');
    if (!flag) return;
    params.delete('zhihu_auth');
    const next = location.pathname + (params.toString() ? '?' + params.toString() : '') + location.hash;
    history.replaceState(null, '', next);
    if (flag === 'ok') setNote('登录成功。', 'ok');
    else if (flag === 'denied') setNote('未完成知乎授权，请重试。', 'error');
    else if (flag === 'token_failed' || flag === 'profile_failed') {
      setNote('授权回调未能完成，请稍后重试或检查 App Key / 回调地址。', 'error');
    }
  }

  async function refresh() {
    ensureDom();
    const fromHash = captureHashToken();
    readAuthQuery();
    if (fromHash) setNote('登录成功。', 'ok');

    const base = apiBase();
    const mockBtn = $('zhihuGateMock');

    if (!base) {
      showLoggedOut();
      setNote('OAuth 后端未配置。黑客松联调前请部署 Worker 并填写 apiBase；本地开发可开 Mock 服务。', 'error');
      if (mockBtn) mockBtn.hidden = true;
      return;
    }

    try {
      const status = await api('/auth/status');
      const allowMock = !!(status.data && (status.data.mock || !status.data.configured));
      if (mockBtn) mockBtn.hidden = !allowMock;

      const me = await api('/auth/me');
      if (me.data && me.data.authenticated && me.data.user) {
        showLoggedIn(me.data.user, me.data.mock);
        return;
      }
      // Stale local token / expired session
      if (getStoredToken()) clearStoredToken();
      showLoggedOut();
      if (allowMock) {
        setNote('当前为 Mock / 未配置密钥模式：可用「体验 Mock 登录」，或配置 App ID/Key 后走真登录。');
      } else {
        setNote('登录后即可进入练习。');
      }
    } catch (err) {
      showLoggedOut();
      if (mockBtn) mockBtn.hidden = false;
      setNote('无法连接登录服务（' + (apiBase() || '未配置') + '）。请确认 Worker / 本地 oauth 服务已启动。', 'error');
    }
  }

  function bind() {
    ensureDom();
    const login = $('zhihuGateLogin');
    const mock = $('zhihuGateMock');
    const logoutBtn = $('zhihuLogoutBtn');
    if (login) login.addEventListener('click', () => startLogin(false));
    if (mock) mock.addEventListener('click', () => startLogin(true));
    if (logoutBtn) logoutBtn.addEventListener('click', () => { logout(); });

    document.addEventListener('qimai:render', () => {
      const profile = $('profileLabel');
      if (profile && !profile.textContent.trim()) profile.textContent = LOCAL_BRAND;
    });
  }

  function boot() {
    bind();
    ensureDom();
    lockPage();
    setNote('正在确认登录状态…');
    refresh();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.QimaiZhihuAuth = {
    refresh,
    logout,
    startLogin,
    apiBase,
    getStoredToken,
  };
})();
