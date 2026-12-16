(() => {
  'use strict';
  const atlasHost = document.getElementById('atlasSiteNav');
  const shell = atlasHost || document.getElementById('siteNavShell');
  if (!shell) return;
  shell.id = 'siteNavShell';
  if (atlasHost) {
    const destinations = [
      ['./', '今日练习', 'Practice', 'i-home'],
      ['#field-journal', '练习档案', 'Practice file', 'i-book'],
      ['./?page=circle', '好友小圈', 'Friends', 'i-friends'],
      ['./?panel=settings', '设置', 'Settings', 'i-settings']
    ];
    const links = destinations.map(([href, zh, en, icon]) =>
      '<a class="nav' + (href === '#field-journal' ? ' active' : '') + '" href="' + href + '" data-zh="' + zh + '" data-en="' + en + '"><svg class="icon" aria-hidden="true"><use href="site-nav-icons.svg#' + icon + '"/></svg><span>' + zh + '</span></a>'
    ).join('');
    shell.innerHTML = '<aside id="siteDrawer" class="sidebar"><a class="brand" href="./">气脉陪练</a><nav aria-label="主导航">' + links + '</nav></aside>';
  }

  const drawer = shell.querySelector('#siteDrawer');
  const trigger = document.createElement('button');
  trigger.id = 'navEdge';
  trigger.type = 'button';
  trigger.setAttribute('aria-controls','siteDrawer');
  trigger.innerHTML='<span class="nav-edge-icon" aria-hidden="true"></span><span class="nav-edge-label"></span>';
  const triggerLabel=trigger.querySelector('.nav-edge-label');
  shell.prepend(trigger);
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'nav-dismiss';
  close.textContent = '×';
  drawer.prepend(close);

  function homeEnglish() {
    try { return localStorage.getItem('qimai.homeLocale') === 'en'; } catch { return false; }
  }
  function labelControls() {
    const english = document.documentElement.lang.startsWith('en') || homeEnglish();
    triggerLabel.textContent=english ? 'Menu' : '导航';
    trigger.setAttribute('aria-label',english ? 'Open navigation' : '展开主导航');
    close.setAttribute('aria-label',english ? 'Close navigation' : '收起主导航');
    if (atlasHost) {
      for (const item of drawer.querySelectorAll('[data-en]')) item.querySelector('span').textContent = english ? item.dataset.en : item.dataset.zh;
    }
  }
  labelControls();
  if (atlasHost) new MutationObserver(labelControls).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  const homePage = document.getElementById('home');
  if (homePage) new MutationObserver(labelControls).observe(homePage,{attributes:true,attributeFilter:['data-home-locale']});
  const active = drawer.querySelector('.nav.active');
  active?.setAttribute('aria-current','page');
  let open = false;
  let closeTimer;
  let keyboardInside = false;
  let pinned = false;
  let mouseAtEdge = false;
  let waitForMouseExit = false;
  function setOpen(value) {
    clearTimeout(closeTimer);
    open = value && !shell.inert;
    if (!open) {
      keyboardInside = false;
      pinned = false;
    }
    shell.classList.toggle('is-open', open);
    trigger.setAttribute('aria-expanded', String(open));
    trigger.tabIndex = open ? -1 : 0;
    drawer.inert = !open;
  }
  function dismiss(restoreFocus) {
    waitForMouseExit = mouseAtEdge;
    const returnFocus=restoreFocus && drawer.contains(document.activeElement);
    setOpen(false);
    if (returnFocus) trigger.focus({preventScroll:true});
  }
  setOpen(false);
  // Keep edge hover available, while the visible tab waits for a deliberate click.
  document.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    mouseAtEdge = event.clientX <= 12 && !trigger.contains(event.target);
    if (!mouseAtEdge) {
      waitForMouseExit = false;
    } else if (!open && !waitForMouseExit && !event.buttons && !shell.inert && !document.querySelector('dialog[open]')) {
      setOpen(true);
    }
  }, {passive:true});
  shell.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse' || event.buttons) return;
    clearTimeout(closeTimer);
  });
  shell.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && open && !pinned && !keyboardInside) {
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => setOpen(false), 420);
    }
  });
  shell.addEventListener('keydown', () => {
    clearTimeout(closeTimer);
    keyboardInside = true;
  });
  shell.addEventListener('pointerdown', () => { keyboardInside = false; });
  trigger.addEventListener('click', event => {
    keyboardInside = event.detail === 0;
    pinned = true;
    setOpen(true);
    (drawer.querySelector('[aria-current="page"]') || drawer.querySelector('.nav')).focus({preventScroll:true});
  });
  close.addEventListener('click', () => dismiss(true));
  drawer.addEventListener('click', event => {
    if (event.target.closest('.nav, .brand')) {
      const wasKeyboard = event.detail === 0;
      dismiss(wasKeyboard);
    }
  });
  document.addEventListener('pointerdown', event => {
    if (open && !shell.contains(event.target)) dismiss(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && open && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      dismiss(true);
    }
  });
  shell.addEventListener('focusout', event => {
    if (event.relatedTarget && !shell.contains(event.relatedTarget)) dismiss(false);
  });
  new MutationObserver(() => { if (shell.inert) setOpen(false); }).observe(shell,{attributes:true,attributeFilter:['inert']});
  window.addEventListener('pageshow', () => { waitForMouseExit = false; setOpen(false); });
})();
