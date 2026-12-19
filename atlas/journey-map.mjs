import { claimJourneyRelease, footprintCount, readJourney } from './journey-progress.mjs?v=three-practices';
import { mountWinterMapZoom, practiceLabels, renderWinterMap, renderWinterRouteNav, winterFootprints } from './winter-map.mjs?v=waist';
import { courseTrail, practicesPerFootprint } from './winter-routes.mjs?v=waist';

const routeArt = new URL('./journey-ridges.webp', import.meta.url).href;
const taiChiArt = new URL('../assets/wuli/kanshan-taiji-ink.png', import.meta.url).href;

function lightMapOn() {
  return window.QimaiHomePerf?.prefersLightMap?.() === true
    || document.documentElement.dataset.mapLite === 'true';
}

function avatarStepFromProgress(unlockedFootprints) {
  const open = courseTrail.filter(stop => !stop.locked).length;
  if (!open) return 0;
  const ratio = unlockedFootprints / Math.max(1, footprintCount);
  return Math.min(open - 1, Math.max(0, Math.floor(ratio * open + (unlockedFootprints > 0 ? .01 : 0))));
}

export function mountJourneyMap(host, {onPractice, onCourse, onTraining, onOutfit, outfitName}) {
  host.innerHTML = `
    <div data-journey-content></div>
    <dialog id="journeyReleaseDialog" class="dialog journey-release-dialog" aria-labelledby="journeyReleaseTitle">
      <form method="dialog">
        <span class="journey-stamp" aria-hidden="true">全开</span>
        <h2 id="journeyReleaseTitle">本周站起来练习</h2>
        <p data-release-summary></p>
        <button class="button primary">收下本周奖励</button>
      </form>
    </dialog>
    <dialog id="taiChiDialog" class="dialog taiji-dialog" aria-labelledby="taiChiTitle">
      <form method="dialog">
        <button class="dialog-close" type="submit" aria-label="关闭太极拳介绍">×</button>
      </form>
      <header class="taiji-heading">
        <p>陈家沟</p>
        <h2 id="taiChiTitle">太极拳</h2>
      </header>
      <img class="taiji-illustration" width="1254" height="1254" alt="刘看山身穿青绿色练功衣，在水墨远山前摆出太极起势">
      <section class="taiji-benefits" aria-labelledby="taiChiBenefits">
        <h3 id="taiChiBenefits">练习优势</h3>
        <dl>
          <div><dt>动作舒缓</dt><dd>步子放慢，给身体留出感受动作衔接的时间。</dd></div>
          <div><dt>练习平衡</dt><dd>在左右移重的过程中，练习稳住身体。</dd></div>
          <div><dt>呼吸与协调</dt><dd>把呼吸、步伐和手臂动作放在同一个节奏里。</dd></div>
        </dl>
        <a class="taiji-source" href="https://www.nccih.nih.gov/health/tai-chi-what-you-need-to-know" target="_blank" rel="noopener noreferrer">太极拳动作参考</a>
      </section>
    </dialog>`;
  const content = host.querySelector('[data-journey-content]');
  const releaseDialog = host.querySelector('#journeyReleaseDialog');
  const taiChiDialog = host.querySelector('#taiChiDialog');
  const mapView = {scale: 1, x: .5, y: .5};
  let state;
  let selection;
  let readVersion = 0;
  let claiming = false;
  let unmountZoom = null;
  let refreshTimer = 0;

  function render() {
    const {footprintProgress, nextByPractice, unlockedFootprints, activeFootprint, ready, released} = state;
    const index = selection ?? activeFootprint;
    const stop = winterFootprints[index];
    const {route} = stop;
    const {practice, places} = route;
    const attempts = footprintProgress[index];
    const reached = attempts === practicesPerFootprint;
    const wardrobeReward = released && outfitName(released.outfit);
    const lite = lightMapOn();
    const focus = document.activeElement;
    const activeStop = focus?.dataset.mapStop;
    const activePlace = focus?.dataset.mapPlace;
    const activeAction = focus?.dataset.mapAction;
    const activeZoom = focus?.dataset.mapZoom;
    const activeRoute = focus?.dataset.mapRoute;
    const activeCourse = focus?.dataset.courseAction;
    const activeLite = focus?.dataset.mapLiteToggle != null;
    const restoreMapFocus = focus?.matches('.winter-map-viewport');
    const stationFocus = activeStop !== undefined &&
      (activePlace ? '.winter-map-place' : '.winter-map-pin') + '[data-map-stop="' + activeStop + '"]';
    const avatarStep = avatarStepFromProgress(unlockedFootprints);
    const course = courseTrail[avatarStep];
    const labels = practiceLabels[route.id] || {zh: practice.name, en: practice.name};
    const stopNo = stop.index + 1;
    const progressZh = `第 ${stopNo} 枚 · ${attempts} / ${practicesPerFootprint} 次`;
    const progressEn = `Stop ${stopNo} · ${attempts} / ${practicesPerFootprint}`;
    const unlockZh = reached ? '这枚脚印已点亮。' : '每次练满 60 秒，完成 3 次点亮。';
    const unlockEn = reached ? 'This footprint is lit.' : 'Practice 60 seconds each time. Light it after 3 rounds.';
    const totalZh = `全图已点亮 ${unlockedFootprints} / ${footprintCount} 枚`;
    const totalEn = `Map lit ${unlockedFootprints} / ${footprintCount}`;
    const liteZh = lite ? '轻量地图：开' : '轻量地图';
    const liteEn = lite ? 'Lite map: on' : 'Lite map';

    unmountZoom?.();
    unmountZoom = null;
    content.innerHTML = `
      <div class="journey-route">
        ${renderWinterMap(footprintProgress, nextByPractice, index, avatarStep, {lite})}
        <div class="journey-map-key" aria-label="地图图例">
          <span><i class="journey-key-line" aria-hidden="true"></i>路线</span>
          <span><i class="journey-key-pin" aria-hidden="true"></i>地理节点</span>
          <span><i class="journey-key-card" aria-hidden="true"></i>武术卡片</span>
        </div>
        <div class="winter-map-toolbar">
          ${renderWinterRouteNav(route)}
          <button class="winter-map-lite-toggle" type="button" data-map-lite-toggle
            aria-pressed="${lite}"
            data-lite-zh="${liteZh}" data-lite-en="${liteEn}"
            data-lite-aria-zh="切换轻量地图模式" data-lite-aria-en="Toggle lightweight map mode"
            aria-label="切换轻量地图模式">${liteZh}</button>
        </div>
        <div id="journey-week" class="journey-story">
          <div aria-live="polite" data-map-detail>
            <h3><span data-practice-zh="${labels.zh}" data-practice-en="${labels.en}">${labels.zh}</span><span data-course-zh="${course?.title || places[0].name}" data-course-en="${course?.titleEn || places[0].nameEn || places[0].name}">${course?.title || places[0].name}</span></h3>
            <div class="journey-move-progress">
              <progress data-progress-aria-zh="第 ${stopNo} 枚脚印进度" data-progress-aria-en="Footprint ${stopNo} progress" aria-label="第 ${stopNo} 枚脚印进度" value="${attempts}" max="${practicesPerFootprint}"></progress>
              <span data-map-progress data-progress-zh="${progressZh}" data-progress-en="${progressEn}">${progressZh}</span>
            </div>
            <p data-map-unlock data-unlock-zh="${unlockZh}" data-unlock-en="${unlockEn}">${unlockZh}</p>
            <p class="journey-story-unlock" data-total-zh="${totalZh}" data-total-en="${totalEn}">${totalZh}</p>
            <p data-map-status role="status"></p>
          </div>
          <div class="journey-story-actions">
            <button class="journey-link" type="button" data-map-action="practice"><span data-practice-cta-zh="练这式 60 秒" data-practice-cta-en="Practice 60 sec">练这式 60 秒</span><span aria-hidden="true"> →</span></button>
          </div>
          ${ready || released ? `<div class="journey-checkpoint-actions">
            ${ready ? '<button class="button primary" type="button" data-map-action="release" data-release-zh="开启本周奖励" data-release-en="Claim this week’s reward">开启本周奖励</button>' : ''}
            ${released ? `
              <button class="journey-link" type="button" data-map-action="training" data-training-zh="体验全开招式" data-training-en="Try the open forms">体验全开招式</button>
              ${wardrobeReward ? '<button class="journey-link" type="button" data-map-action="outfit" data-outfit-zh="查看新装扮" data-outfit-en="View new outfit">查看新装扮</button>' : ''}
              <button class="journey-link" type="button" data-map-action="share" data-share-zh="保存分享卡" data-share-en="Save share card">保存分享卡</button>` : ''}
          </div>` : ''}
        </div>
      </div>`;

    unmountZoom = mountWinterMapZoom(content.querySelector('.winter-map'), mapView) || null;
    const retainedFocus = activeCourse ? content.querySelector('[data-course-action="' + activeCourse + '"]') :
      stationFocus ? content.querySelector(stationFocus) :
      activeAction ? content.querySelector('[data-map-action="' + activeAction + '"]') :
      activeZoom ? content.querySelector('[data-map-zoom="' + activeZoom + '"]') :
      activeRoute ? content.querySelector('[data-map-route="' + activeRoute + '"]') :
      activeLite ? content.querySelector('[data-map-lite-toggle]') :
      restoreMapFocus ? content.querySelector('.winter-map-viewport') : null;
    retainedFocus?.focus({preventScroll: true});
    window.QimaiHomeI18n?.refresh?.();
  }

  async function refresh() {
    const version = ++readVersion;
    const next = await readJourney();
    if (version !== readVersion) return next;
    const previous = state;
    if (next.activeFootprint !== previous?.activeFootprint || next.latestPracticeNote !== previous?.latestPracticeNote) {
      selection = undefined;
    }
    if (!previous || JSON.stringify(next) !== JSON.stringify(previous)) {
      state = next;
      render();
    }
    return next;
  }

  async function saveShareCard() {
    const {released, term, practiceCount} = state;
    const canvas = document.createElement('canvas');
    canvas.width = 1000;
    canvas.height = 620;
    const pen = canvas.getContext('2d');
    if (!pen) return;
    pen.fillStyle = '#f7f5ef';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    const mountains = new Image();
    mountains.src = routeArt;
    await mountains.decode().then(() => {
      pen.globalAlpha = .55;
      pen.drawImage(mountains, 0, 355, 1000, 265);
      pen.globalAlpha = 1;
    }).catch(() => {});
    pen.strokeStyle = '#c5d1bf';
    pen.strokeRect(35.5, 35.5, 929, 549);
    pen.fillStyle = '#536357';
    pen.font = '30px sans-serif';
    pen.fillText('看山节律手记 · ' + (released.term ?? term.name), 80, 118);
    pen.fillStyle = '#29392e';
    pen.font = 'bold 72px "Kaiti SC", STKaiti, serif';
    pen.fillText('本周站起来', 75, 238);
    pen.fillStyle = '#4f6b58';
    pen.fillRect(829, 76, 86, 86);
    pen.fillStyle = '#f7f5ef';
    pen.font = 'bold 28px "Kaiti SC", STKaiti, serif';
    pen.fillText('站起', 842, 129);
    pen.fillStyle = '#423c2f';
    pen.font = '34px sans-serif';
    pen.fillText((released.place ?? '山间旅程') + ' · 本周跟练 ' + (released.practiceCount ?? practiceCount) + ' 天', 80, 322);
    canvas.toBlob(blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = '看山节律手记-本周站起.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    });
  }

  content.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button || !state || button.disabled) return;
    const {mapStop, mapAction, mapRoute, courseAction, mapLiteToggle} = button.dataset;
    if (mapLiteToggle != null) {
      const next = !(window.QimaiHomePerf?.prefersLightMap?.() ?? lightMapOn());
      window.QimaiHomePerf?.setLightMap?.(next);
      document.documentElement.dataset.mapLite = next ? 'true' : 'false';
      if (mapView.scale > 2.5) mapView.scale = 2.5;
      render();
      return;
    }
    if (courseAction) {
      if (courseAction === 'micro') onPractice();
      else onCourse?.(courseAction);
      return;
    }
    if (mapAction === 'taiji') {
      const art = taiChiDialog.querySelector('.taiji-illustration');
      if (!art.hasAttribute('src')) art.src = taiChiArt;
      taiChiDialog.showModal();
      return;
    }
    if (mapRoute) {
      selection = state.nextByPractice[mapRoute];
      render();
      return;
    }
    if (mapStop !== undefined) {
      selection = Number(mapStop);
      render();
      content.querySelector('[data-map-detail]')?.scrollIntoView({block: 'nearest'});
      return;
    }
    if (mapAction === 'practice') onPractice(winterFootprints[selection ?? state.activeFootprint].route.practice);
    if (mapAction === 'outfit') onOutfit();
    if (mapAction === 'share' && state.released) void saveShareCard();
    if (mapAction === 'training') {
      const fresh = await refresh();
      if (fresh.released) onTraining();
    }
    if (mapAction !== 'release' || claiming) return;
    claiming = true;
    button.disabled = true;
    try {
      const reward = await claimJourneyRelease();
      await refresh();
      if (reward && !host.closest('[hidden]') && !document.querySelector('dialog[open]')) {
        releaseDialog.querySelector('[data-release-summary]').textContent =
          '看山在「' + reward.place + '」记下了本周站起，解锁了旅程故事、' + outfitName(reward.outfit) + '和分享卡。';
        releaseDialog.showModal();
      }
    } catch {
      content.querySelector('[data-map-status]').textContent = '本周奖励暂时无法保存，请重试。';
    } finally {
      claiming = false;
      button.disabled = false;
    }
  });
  taiChiDialog.addEventListener('close', () => content.querySelector('[data-map-action="practice"]')?.focus({preventScroll:true}));
  releaseDialog.addEventListener('close', () => content.querySelector('[data-map-action="training"]')?.focus({preventScroll: true}));
  function updateVisible() {
    if (document.hidden || host.closest('[hidden]')) return;
    if (refreshTimer) return;
    refreshTimer = window.setTimeout(() => {
      refreshTimer = 0;
      void refresh();
    }, 120);
  }
  for (const event of ['qimai-diary-change', 'qimai-season-journey-change', 'qimai-focus-break-change', 'storage', 'pageshow']) {
    window.addEventListener(event, updateVisible);
  }
  document.addEventListener('visibilitychange', updateVisible);
  window.QimaiHomePerf?.onLightMapChange?.(() => {
    if (!host.closest('[hidden]') && state) render();
  });
  return {refresh};
}
