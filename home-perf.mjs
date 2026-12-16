// Safe home-page motion + map paint budget.
// Does not touch MediaPipe, practice canvas, or pose workers.
const MOTION = 'assets/workbuddy/kanshan-sway.webp';
const STILL = 'assets/workbuddy/kanshan-sway-still.webp';
const SELECTOR = 'img[src*="kanshan-sway"], img[data-motion-src*="kanshan-sway"]';
const LIGHT_MAP_KEY = 'qimai.lightMap';
const FRAME_MS = 33; // ~30fps ceiling for map paint / motion upgrades

function prefersStill() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden;
}

function readLightMap() {
  try {
    const stored = localStorage.getItem(LIGHT_MAP_KEY);
    if (stored === '1' || stored === 'true') return true;
    if (stored === '0' || stored === 'false') return false;
  } catch {}
  // Auto-lite on coarse pointers / small screens / reduced-motion / Save-Data.
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    if (navigator.connection?.saveData) return true;
    if (window.matchMedia('(max-width: 720px), (pointer: coarse)').matches) return true;
  } catch {}
  return false;
}

function writeLightMap(enabled) {
  try {
    localStorage.setItem(LIGHT_MAP_KEY, enabled ? '1' : '0');
  } catch {}
}

function motionTarget(img) {
  return img.dataset.motionSrc || MOTION;
}

function setSource(img, animated) {
  const motion = motionTarget(img);
  const next = animated && !prefersStill() ? motion : STILL;
  if (!img.dataset.motionSrc) img.dataset.motionSrc = motion;
  if (img.getAttribute('src') === next) return;
  img.src = next;
}

function mountHomePerf() {
  const watched = new Set();
  const lightListeners = new Set();
  let lightMap = readLightMap();
  let lastMotionUpgrade = 0;

  function syncRoot() {
    document.documentElement.dataset.mapLite = lightMap ? 'true' : 'false';
  }

  function setLightMap(enabled) {
    const next = Boolean(enabled);
    if (next === lightMap) return lightMap;
    lightMap = next;
    writeLightMap(next);
    syncRoot();
    for (const listener of lightListeners) {
      try { listener(lightMap); } catch {}
    }
    return lightMap;
  }

  function onLightMapChange(listener) {
    lightListeners.add(listener);
    return () => lightListeners.delete(listener);
  }

  /** Shared ~30fps gate for home paint paths (map zoom/drag). */
  function allowFrame(now = performance.now()) {
    if (now - lastMotionUpgrade < FRAME_MS) return false;
    lastMotionUpgrade = now;
    return true;
  }

  function sync(img) {
    if (!img.isConnected) {
      watched.delete(img);
      return;
    }
    const visible = img.dataset.motionVisible === '1';
    const forceStill = img.hasAttribute('data-motion-still');
    setSource(img, visible && !forceStill);
  }

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const img = entry.target;
      img.dataset.motionVisible = entry.isIntersecting && entry.intersectionRatio > 0.08 ? '1' : '0';
      if (img.dataset.motionVisible === '1' && !allowFrame()) {
        requestAnimationFrame(() => sync(img));
        continue;
      }
      sync(img);
    }
  }, {root: null, threshold: [0, 0.08, 0.2]});

  function watch(img) {
    if (watched.has(img) || !img?.isConnected) return;
    if (!img.matches?.(SELECTOR)) return;
    watched.add(img);
    if (img.closest('.wardrobe-trigger, .topbar, .workbuddy-pet-badge, .focus-break-character')) {
      img.setAttribute('data-motion-still', '');
    }
    // Start still; only upgrade after intersection confirms visibility.
    if (!img.hasAttribute('data-motion-still')) {
      const motion = motionTarget(img);
      img.dataset.motionSrc = motion;
      if (!img.getAttribute('src')?.includes('kanshan-sway-still')) img.src = STILL;
    }
    observer.observe(img);
    sync(img);
  }

  function scan(root = document) {
    for (const img of root.querySelectorAll?.(SELECTOR) || []) watch(img);
    if (root.matches?.(SELECTOR)) watch(root);
  }

  syncRoot();
  scan();

  // Prefer targeted hosts over document.body subtree watches.
  const hosts = [
    document.getElementById('home'),
    document.getElementById('journeyMap'),
    document.getElementById('wardrobeDialog'),
    document.getElementById('activityDialog'),
  ].filter(Boolean);
  const mutator = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === 1) scan(node);
      }
    }
  });
  for (const host of hosts) {
    mutator.observe(host, {childList: true, subtree: true});
  }
  // Catch late-mounted pet badge / focus UI without scanning whole body attributes.
  mutator.observe(document.body, {childList: true, subtree: false});

  document.addEventListener('visibilitychange', () => {
    for (const img of watched) sync(img);
  });
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => {
    for (const img of watched) sync(img);
    try {
      if (localStorage.getItem(LIGHT_MAP_KEY) == null) setLightMap(readLightMap());
    } catch {}
  });

  window.QimaiHomePerf = {
    prefersLightMap: () => lightMap,
    setLightMap,
    onLightMapChange,
    allowFrame,
    frameMs: FRAME_MS,
    refreshMotion: () => { for (const img of watched) sync(img); },
  };
}

mountHomePerf();
