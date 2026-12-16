// Home-page zh/en only (same scroll page chrome + #home static copy + winter-map labels).
// Does not change practice pages, archive pages, or circle page.
const STORAGE_KEY = 'qimai.homeLocale';
const COPY = {
  'zh-CN': {
    titleDoc: '气脉陪练 · 刘看山陪你舒展',
    brand: '气脉陪练',
    brandTag: '和刘看山，一起慢慢来',
    eventBrand: '知乎黑客松',
    eventTrack: '出海赛道',
    inkLabel: '今日练习',
    title: '和看山一起，<br>把日子练松一点。',
    cta: '60 秒快练',
    courseLead: '或直接体验完整课程：',
    courseSeated: '坐姿·一椅松风',
    courseStanding: '站姿·易筋经十二势（端侧 AI 视觉跟练）',
    mascot: '刘看山',
    mascotAria: '和刘看山一起练习，双击立即提醒',
    switchAria: '首页语言',
    wardrobe: '服装',
    wardrobeAria: '查看刘看山的服装',
    pet: '看山桌宠',
    strictMode: '严格模式',
    vitalityAria: '查看今日气血值',
    vitalityTitle: '今日气血值',
    journeyTitle: '山间旅程',
    journeyLead: '节气在走，看山也在走。你每练一次，看山就往山里走一段。',
    journeyLink: '练习足迹',
    weekDays: '本周练习日',
    weekMinutes: '本周跟练分钟',
    cardCount: '已收集动作卡',
    dailyNote: '每一次开始，都值得被记住。',
    navPractice: '今日练习',
    navFile: '练习档案',
    navFriends: '好友小圈',
    navSettings: '设置',
    openPet: '打开看山桌宠',
    about: '课程说明与资料来源',
    localNote: '进度保存在这台设备',
    mapReset: '复位',
    mapResetAria: '恢复地图全景',
    mapZoomAria: '地图缩放',
    mapZoomIn: '放大地图',
    mapZoomOut: '缩小地图',
    mapZoomRatio: '地图缩放比',
    mapCardsAria: '刘看山招式卡牌节点',
  },
  en: {
    titleDoc: 'Qimai · Stretch with Kanshan',
    brand: 'Qimai',
    brandTag: 'Take it easy with Kanshan',
    eventBrand: '知乎黑客松',
    eventTrack: 'Going Global',
    inkLabel: "Today's practice",
    title: 'Loosen up the day with Kanshan.',
    cta: '60-second break',
    courseLead: 'Or try a full course: ',
    courseSeated: 'Seated · One-Chair Soft Wind',
    courseStanding: 'Standing · Yijinjing 12 forms (on-device AI coaching)',
    mascot: 'Kanshan',
    mascotAria: 'Practice with Kanshan. Double-click for a quick reminder.',
    switchAria: 'Home language',
    wardrobe: 'Outfits',
    wardrobeAria: "View Kanshan's outfits",
    pet: 'Kanshan pet',
    strictMode: 'Strict mode',
    vitalityAria: "View today's vitality",
    vitalityTitle: "Today's vitality",
    journeyTitle: 'Mountain journey',
    journeyLead: 'As the seasons move, so does Kanshan. Each practice takes him a little farther into the hills.',
    journeyLink: 'Practice trail',
    weekDays: 'Practice days this week',
    weekMinutes: 'Practice minutes this week',
    cardCount: 'Move cards collected',
    dailyNote: 'Every start is worth remembering.',
    navPractice: "Today's practice",
    navFile: 'Practice file',
    navFriends: 'Friends',
    navSettings: 'Settings',
    openPet: 'Open Kanshan pet',
    about: 'Course notes & sources',
    localNote: 'Progress stays on this device',
    mapReset: 'Reset',
    mapResetAria: 'Reset map view',
    mapZoomAria: 'Map zoom',
    mapZoomIn: 'Zoom in',
    mapZoomOut: 'Zoom out',
    mapZoomRatio: 'Map zoom level',
    mapCardsAria: 'Kanshan course cards',
  },
};

function readLocale() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'en' || stored === 'zh-CN') return stored;
  } catch {}
  return 'zh-CN';
}

function writeLocale(locale) {
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {}
}

let applying = false;

function localeField(node, base, locale) {
  if (!node) return null;
  return node.getAttribute('data-' + base + '-' + (locale === 'en' ? 'en' : 'zh'));
}

function setText(node, value) {
  if (node && value != null && node.textContent !== value) node.textContent = value;
}

function applyMapLabels(root, locale) {
  for (const place of root.querySelectorAll('.winter-map-place')) {
    const name = localeField(place, 'label', locale);
    const art = localeField(place, 'art', locale);
    setText(place.querySelector('strong'), name);
    setText(place.querySelector('span'), art);
  }

  for (const marker of root.querySelectorAll('.winter-map-pin [data-marker-zh]')) {
    setText(marker, localeField(marker, 'marker', locale));
  }

  for (const card of root.querySelectorAll('.winter-map-card')) {
    const title = localeField(card, 'title', locale);
    const detail = localeField(card, 'detail', locale);
    const locked = localeField(card, 'locked-label', locale) || '';
    setText(card.querySelector('.winter-map-card-label strong'), title);
    setText(card.querySelector('.winter-map-card-label small'), detail);
    if (title != null) card.setAttribute('aria-label', title + locked);
  }

  for (const button of root.querySelectorAll('.winter-route-nav [data-map-route]')) {
    setText(button, localeField(button, 'label', locale));
  }

  const routeNav = root.querySelector('.winter-route-nav');
  if (routeNav) {
    const aria = localeField(routeNav, 'route-nav-aria', locale);
    if (aria != null) routeNav.setAttribute('aria-label', aria);
  }

  const viewport = root.querySelector('.winter-map-viewport');
  if (viewport) {
    const aria = localeField(viewport, 'map-region', locale);
    if (aria != null) viewport.setAttribute('aria-label', aria);
  }

  const art = root.querySelector('.winter-map-art');
  if (art) {
    const alt = localeField(art, 'alt', locale);
    if (alt != null) art.setAttribute('alt', alt);
  }

  const cards = root.querySelector('.winter-map-cards');
  if (cards) {
    const copy = COPY[locale] || COPY['zh-CN'];
    cards.setAttribute('aria-label', copy.mapCardsAria);
  }

  const story = root.querySelector('#journey-week');
  if (!story) return;

  const practiceTitle = story.querySelector('[data-practice-zh]');
  const courseTitle = story.querySelector('[data-course-zh]');
  setText(practiceTitle, localeField(practiceTitle, 'practice', locale));
  setText(courseTitle, localeField(courseTitle, 'course', locale));

  const progress = story.querySelector('[data-map-progress]');
  setText(progress, localeField(progress, 'progress', locale));
  const progressBar = story.querySelector('progress');
  const progressAria = localeField(progressBar, 'progress-aria', locale);
  if (progressBar && progressAria != null) progressBar.setAttribute('aria-label', progressAria);

  const unlock = story.querySelector('[data-map-unlock]');
  setText(unlock, localeField(unlock, 'unlock', locale));
  const total = story.querySelector('.journey-story-unlock');
  setText(total, localeField(total, 'total', locale));

  const practiceCta = story.querySelector('[data-practice-cta-zh]');
  setText(practiceCta, localeField(practiceCta, 'practice-cta', locale));

  for (const [action, base] of [['release', 'release'], ['training', 'training'], ['outfit', 'outfit'], ['share', 'share']]) {
    const button = story.querySelector(`[data-map-action="${action}"]`);
    setText(button, localeField(button, base, locale));
  }

  const liteToggle = root.querySelector('[data-map-lite-toggle]');
  if (liteToggle) {
    setText(liteToggle, localeField(liteToggle, 'lite', locale));
    const liteAria = localeField(liteToggle, 'lite-aria', locale);
    if (liteAria != null) liteToggle.setAttribute('aria-label', liteAria);
  }
}

function applyHomeLocale(locale) {
  if (applying) return;
  const copy = COPY[locale] || COPY['zh-CN'];
  const root = document.getElementById('home');
  if (!root) return;

  applying = true;
  try {
  document.title = copy.titleDoc;

  for (const node of document.querySelectorAll('[data-home-i18n]')) {
    const key = node.getAttribute('data-home-i18n');
    const value = copy[key];
    if (value == null) continue;
    if (node.hasAttribute('data-home-i18n-html')) node.innerHTML = value;
    else node.textContent = value;
  }

  for (const node of document.querySelectorAll('[data-home-i18n-aria]')) {
    const key = node.getAttribute('data-home-i18n-aria');
    const value = copy[key];
    if (value != null) node.setAttribute('aria-label', value);
  }

  for (const node of document.querySelectorAll('[data-home-i18n-title]')) {
    const key = node.getAttribute('data-home-i18n-title');
    const value = copy[key];
    if (value != null) node.setAttribute('title', value);
  }

  const reset = root.querySelector('[data-map-zoom="reset"]');
  if (reset) {
    if (reset.textContent !== copy.mapReset) reset.textContent = copy.mapReset;
    if (reset.getAttribute('aria-label') !== copy.mapResetAria) {
      reset.setAttribute('aria-label', copy.mapResetAria);
      reset.setAttribute('title', copy.mapResetAria);
    }
  }
  const zoomGroup = root.querySelector('.winter-map-zoom');
  if (zoomGroup && zoomGroup.getAttribute('aria-label') !== copy.mapZoomAria) {
    zoomGroup.setAttribute('aria-label', copy.mapZoomAria);
  }
  const zoomIn = root.querySelector('[data-map-zoom="in"]');
  if (zoomIn) {
    zoomIn.setAttribute('aria-label', copy.mapZoomIn);
    zoomIn.setAttribute('title', copy.mapZoomIn);
  }
  const zoomOut = root.querySelector('[data-map-zoom="out"]');
  if (zoomOut) {
    zoomOut.setAttribute('aria-label', copy.mapZoomOut);
    zoomOut.setAttribute('title', copy.mapZoomOut);
  }
  const zoomRatio = zoomGroup?.querySelector('output');
  if (zoomRatio) zoomRatio.setAttribute('aria-label', copy.mapZoomRatio);

  applyMapLabels(root, locale);

  const switcher = document.getElementById('homeLangSwitch');
  if (switcher) {
    switcher.setAttribute('aria-label', copy.switchAria);
    for (const button of switcher.querySelectorAll('[data-home-lang]')) {
      const active = button.getAttribute('data-home-lang') === locale;
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
      button.classList.toggle('is-active', active);
    }
  }

  root.dataset.homeLocale = locale;

  // Keep the edge drawer label in sync even if its observer missed the dataset write.
  const navEdge = document.querySelector('#navEdge .nav-edge-label');
  if (navEdge) navEdge.textContent = locale === 'en' ? 'Menu' : '导航';
  const navTrigger = document.getElementById('navEdge');
  if (navTrigger) {
    navTrigger.setAttribute('aria-label', locale === 'en' ? 'Open navigation' : '展开主导航');
  }
  } finally {
    applying = false;
  }
}

function mountHomeI18n() {
  const apply = () => applyHomeLocale(readLocale());
  apply();

  const switcher = document.getElementById('homeLangSwitch');
  switcher?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-home-lang]');
    if (!button || !switcher.contains(button)) return;
    const next = button.getAttribute('data-home-lang');
    if (next !== 'en' && next !== 'zh-CN') return;
    writeLocale(next);
    applyHomeLocale(next);
  });

  // Map chrome is rebuilt via innerHTML; avoid subtree observers (zoom paint mutates datasets).
  const mapHost = document.getElementById('journeyMap');
  if (mapHost) {
    let scheduled = false;
    new MutationObserver(() => {
      if (applying || scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        apply();
      });
    }).observe(mapHost, {childList: true});
  }

  window.QimaiHomeI18n = {refresh: apply, readLocale};
}

mountHomeI18n();
