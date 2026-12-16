import { courseTrail, practicesPerFootprint, winterFootprints, winterRoutes } from './winter-routes.mjs?v=waist';

const width = 1024;
const height = 576;
const mapImage = new URL('./winter-map-art.webp?v=map-lite1', import.meta.url).href;
const mapImageLite = new URL('./winter-map-art-lite.webp?v=map-lite1', import.meta.url).href;
const maxZoom = 4;
const maxZoomLite = 2.5;
const zoomStep = 1.35;
const center = {x: .5, y: .5};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export { winterFootprints };

function lightMapPreferred() {
  return document.documentElement.dataset.mapLite === 'true'
    || window.QimaiHomePerf?.prefersLightMap?.() === true;
}

function position(x, y) {
  return '--pin-x:' + (x / width * 100).toFixed(3) + '%;--pin-y:' + (y / height * 100).toFixed(3) + '%';
}

function locationButtons(selectedPlace, lite) {
  if (lite) return '';
  let offset = 0;
  return winterRoutes.map(route => {
    const start = offset;
    offset += route.points.length;
    return route.places.map(place => {
      const action = place.action ? 'data-map-action="taiji" aria-haspopup="dialog" aria-controls="taiChiDialog"' :
        'tabindex="-1" aria-pressed="' + (place === selectedPlace) + '"';
      return `
        <button class="winter-map-place" type="button"
          data-map-stop="${start + place.at}" data-map-place="${place.name}"
          data-label-zh="${place.name}" data-label-en="${place.nameEn || place.name}"
          data-art-zh="${place.art}" data-art-en="${place.artEn || place.art}" ${action}
          style="${position(...place.label)}">
          <strong>${place.name}</strong><span>${place.art}</span>
        </button>`;
    }).join('');
  }).join('');
}

function courseCards(avatarStep, lite) {
  return courseTrail.map((stop, index) => {
    const locked = Boolean(stop.locked);
    const current = index === avatarStep && !locked;
    const done = index < avatarStep && !locked;
    return `
      <button class="winter-map-card${locked ? ' is-locked' : ''}${current ? ' is-current' : ''}${done ? ' is-done' : ''}"
        type="button"
        ${locked ? 'disabled aria-disabled="true"' : `data-course-action="${stop.action}"`}
        aria-current="${current ? 'step' : 'false'}"
        aria-label="${stop.title}${locked ? '，尚未开放' : ''}"
        data-title-zh="${stop.title}" data-title-en="${stop.titleEn || stop.title}"
        data-detail-zh="${stop.detail}" data-detail-en="${stop.detailEn || stop.detail}"
        data-locked-label-zh="${locked ? '，尚未开放' : ''}" data-locked-label-en="${locked ? ', locked' : ''}"
        style="${position(stop.x, stop.y)}">
        <img src="${stop.card}" width="96" height="144" alt="" decoding="async" loading="${lite ? 'lazy' : 'eager'}" draggable="false">
        ${lite ? '' : `<span class="winter-map-card-label">
          <strong>${stop.title}</strong>
          <small>${stop.detail}</small>
        </span>`}
      </button>`;
  }).join('');
}

function trailPaths(lite) {
  if (lite) {
    // One polyline per route endpoint pair keeps ink without dense dash paints.
    return winterRoutes.map(route => {
      const first = route.points[0];
      const last = route.points[route.points.length - 1];
      return `<polyline style="--route-ink:${route.color}" points="${first.join(',')} ${last.join(',')}"></polyline>`;
    }).join('');
  }
  return winterRoutes.map(route => `<polyline style="--route-ink:${route.color}"
    points="${route.points.map(point => point.join(',')).join(' ')}"></polyline>`).join('');
}

export function renderWinterMap(progress, nextByPractice, selectedStop, avatarStep = 0, options = {}) {
  const lite = options.lite ?? lightMapPreferred();
  const selectedPlace = winterFootprints[selectedStop].place;
  const artSrc = lite ? mapImageLite : mapImage;
  return `
    <figure class="winter-map" data-map-lite="${lite ? 'true' : 'false'}">
      <div class="winter-map-viewport" tabindex="0" role="region" aria-label="山河养生地图，可缩放和拖动"
        data-map-region-zh="山河养生地图，可缩放和拖动" data-map-region-en="Stretch map — pinch or drag to explore">
        <div class="winter-map-picture">
          <img class="winter-map-art" src="${artSrc}" width="${width}" height="${height}"
            alt="水墨山河养生图，刘看山招式卡牌标记课程节点"
            data-alt-zh="水墨山河养生图，刘看山招式卡牌标记课程节点"
            data-alt-en="Ink landscape map with Kanshan course cards"
            fetchpriority="${lite ? 'auto' : 'high'}" decoding="async" draggable="false">
          <svg class="winter-map-trails" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
            ${trailPaths(lite)}
          </svg>
          ${winterFootprints.map(({x,y,index,route}, stop) => {
            const count = progress[stop];
            const reached = count === practicesPerFootprint;
            const next = stop === nextByPractice[route.id] && !reached;
            const selected = stop === selectedStop;
            const title = route.practice.name + ' · 第 ' + (index + 1) + ' 枚脚印 · ' + count + ' / ' + practicesPerFootprint + ' 次';
            const markerZh = reached ? '✓' : index === 0 ? '起' : selected ? String(index + 1) : '';
            const markerEn = reached ? '✓' : index === 0 ? 'S' : selected ? String(index + 1) : '';
            const progressing = !lite && count > 0 && !reached;
            return `<button class="winter-map-pin${reached ? ' is-reached' : ''}${next ? ' is-next' : ''}${progressing ? ' is-progressing' : ''}${index === 0 ? ' is-start' : ''}"
              type="button" tabindex="${selected ? 0 : -1}" data-map-stop="${stop}" data-office-practice="${route.id}" data-map-attempts="${count}"
              style="${position(x,y)};--route-ink:${route.color};--pin-fill:${count / practicesPerFootprint * 100}%"
              aria-label="${title}" title="${title}" aria-pressed="${selected}" ${next ? 'aria-current="step"' : ''}>
              <span aria-hidden="true" data-marker-zh="${markerZh}" data-marker-en="${markerEn}">${markerZh}</span>
            </button>`;
          }).join('')}
          ${locationButtons(selectedPlace, lite)}
          <div class="winter-map-cards" aria-label="刘看山招式卡牌节点">
            ${courseCards(avatarStep, lite)}
          </div>
        </div>
      </div>
      <div class="winter-map-zoom" role="group" aria-label="地图缩放">
        <button type="button" data-map-zoom="out" aria-label="缩小地图" title="缩小地图">−</button>
        <output aria-label="地图缩放比">100%</output>
        <button type="button" data-map-zoom="in" aria-label="放大地图" title="放大地图">+</button>
        <button type="button" data-map-zoom="reset" aria-label="恢复地图全景" title="恢复地图全景">复位</button>
      </div>
    </figure>`;
}

export const practiceLabels = {
  shoulder: {zh: '松肩调息', en: 'Shoulder ease'},
  legs: {zh: '轻提脚跟', en: 'Heel lifts'},
  waist: {zh: '腰部三式', en: 'Seated back trio'},
  eyes: {zh: '眨眼远眺', en: 'Blink & gaze'},
};

export function renderWinterRouteNav(selectedRoute) {
  return `<div class="winter-route-nav" role="group" aria-label="选择招式路线" data-route-nav-aria-zh="选择招式路线" data-route-nav-aria-en="Choose a stretch route">
    ${winterRoutes.map(route => {
      const label = practiceLabels[route.id] || {zh: route.practice.name, en: route.practice.name};
      return `<button type="button" data-map-route="${route.id}" aria-pressed="${route === selectedRoute}"
      data-label-zh="${label.zh}" data-label-en="${label.en}"
      style="--route-ink:${route.color}">${label.zh}</button>`;
    }).join('')}
  </div>`;
}

export function mountWinterMapZoom(figure, view) {
  const viewport = figure.querySelector('.winter-map-viewport');
  const picture = figure.querySelector('.winter-map-picture');
  const art = figure.querySelector('.winter-map-art');
  const controls = figure.querySelector('.winter-map-zoom');
  const readout = controls.querySelector('output');
  const zoomOut = controls.querySelector('[data-map-zoom="out"]');
  const zoomIn = controls.querySelector('[data-map-zoom="in"]');
  const reset = controls.querySelector('[data-map-zoom="reset"]');
  const pointers = new Map();
  let dragStart;
  let dragging = false;
  let suppressClick = false;
  let paintFrame = 0;
  let liveScale = view.scale;
  let mapVisible = true;
  let lastPaintAt = 0;
  const frameMs = window.QimaiHomePerf?.frameMs ?? 33;

  function ceiling() {
    return lightMapPreferred() ? maxZoomLite : maxZoom;
  }

  function markArtReady() {
    art?.classList.add('is-ready');
  }
  if (art?.complete && art.naturalWidth) markArtReady();
  else art?.addEventListener('load', markArtReady, {once: true});
  art?.addEventListener('error', markArtReady, {once: true});

  const visibility = new IntersectionObserver((entries) => {
    mapVisible = entries.some(entry => entry.isIntersecting && entry.intersectionRatio > 0.02);
    if (!mapVisible) {
      viewport.classList.remove('is-dragging');
      dragging = false;
      pointers.clear();
    }
  }, {threshold: [0, 0.02, 0.1]});
  visibility.observe(viewport);

  function paintNow(force = false) {
    paintFrame = 0;
    if (!mapVisible && !force) return;
    const now = performance.now();
    if (!force && dragging && now - lastPaintAt < frameMs) {
      paintFrame = requestAnimationFrame(() => paintNow(false));
      return;
    }
    lastPaintAt = now;
    const edge = .5 / view.scale;
    view.x = clamp(view.x, edge, 1 - edge);
    view.y = clamp(view.y, edge, 1 - edge);
    picture.style.setProperty('--map-scale', view.scale);
    picture.style.setProperty('--map-x', (.5 - view.x * view.scale) * 100 + '%');
    picture.style.setProperty('--map-y', (.5 - view.y * view.scale) * 100 + '%');
    const zoomed = view.scale > 1;
    if ((liveScale > 1) !== zoomed) viewport.dataset.zoomed = String(zoomed);
    liveScale = view.scale;
    readout.value = Math.round(view.scale * 100) + '%';
    const cap = ceiling();
    if (view.scale > cap) {
      view.scale = cap;
      picture.style.setProperty('--map-scale', view.scale);
    }
    zoomOut.disabled = reset.disabled = view.scale === 1;
    zoomIn.disabled = view.scale >= cap - 0.001;
  }

  function paint(force = false) {
    if (paintFrame) return;
    paintFrame = requestAnimationFrame(() => paintNow(force));
  }

  function zoomTo(scale, anchor = center, target = anchor) {
    const next = clamp(scale, 1, ceiling());
    view.x += (anchor.x - .5) / view.scale - (target.x - .5) / next;
    view.y += (anchor.y - .5) / view.scale - (target.y - .5) / next;
    view.scale = next;
    paint(true);
  }

  function localPoint({x, y}) {
    const rect = viewport.getBoundingClientRect();
    return {x: (x - rect.left) / rect.width, y: (y - rect.top) / rect.height};
  }

  function pinch() {
    const [a, b] = pointers.values();
    return {
      distance: Math.hypot(a.x - b.x, a.y - b.y),
      point: localPoint({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2})
    };
  }

  zoomIn.addEventListener('click', () => zoomTo(view.scale * zoomStep));
  zoomOut.addEventListener('click', () => zoomTo(view.scale / zoomStep));
  reset.addEventListener('click', () => zoomTo(1));

  viewport.addEventListener('wheel', event => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
    const anchor = localPoint({x: event.clientX, y: event.clientY});
    zoomTo(view.scale * Math.exp(-event.deltaY * unit * .006), anchor);
  }, {passive: false});

  viewport.addEventListener('keydown', event => {
    const directions = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
    if (event.key === '+' || event.key === '=') zoomTo(view.scale * zoomStep);
    else if (event.key === '-') zoomTo(view.scale / zoomStep);
    else if (event.key === '0') zoomTo(1);
    else if (view.scale > 1 && Object.hasOwn(directions, event.key)) {
      const [x, y] = directions[event.key];
      view.x += x * .1 / view.scale;
      view.y += y * .1 / view.scale;
      paint(true);
    } else return;
    event.preventDefault();
  });

  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointers.size === 2) return;
    const point = {x: event.clientX, y: event.clientY};
    if (pointers.size === 0) {
      dragStart = point;
      suppressClick = false;
    } else suppressClick = true;
    pointers.set(event.pointerId, point);
    (event.target.closest('button[data-map-stop], button[data-course-action]') ?? viewport).setPointerCapture(event.pointerId);
  });

  viewport.addEventListener('pointermove', event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const before = pointers.size === 2 ? pinch() : null;
    const point = {x: event.clientX, y: event.clientY};
    pointers.set(event.pointerId, point);
    if (before) {
      const after = pinch();
      if (before.distance > 0) zoomTo(view.scale * after.distance / before.distance, before.point, after.point);
      return;
    }
    const origin = dragging ? previous : dragStart;
    if (view.scale === 1 || (!dragging && Math.hypot(point.x - origin.x, point.y - origin.y) < 5)) return;
    dragging = suppressClick = true;
    viewport.classList.add('is-dragging');
    view.x -= (point.x - origin.x) / (viewport.clientWidth * view.scale);
    view.y -= (point.y - origin.y) / (viewport.clientHeight * view.scale);
    paint(false);
  });

  function endPointer(event) {
    if (!pointers.delete(event.pointerId)) return;
    dragStart = pointers.values().next().value;
    dragging = false;
    viewport.classList.remove('is-dragging');
    paint(true);
  }

  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) viewport.addEventListener(event, endPointer);
  viewport.addEventListener('click', event => {
    if (suppressClick && event.detail) {
      event.preventDefault();
      event.stopPropagation();
    }
    suppressClick = false;
  }, true);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      dragging = false;
      viewport.classList.remove('is-dragging');
      pointers.clear();
    }
  });

  paint(true);
  return () => visibility.disconnect();
}
