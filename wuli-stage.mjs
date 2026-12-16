import {
  changeWuliState, drawWuliCard, readWuliState, wuliBranches, wuliCards,
  wuliEnergyLimit, wuliGates, wuliProgressKey,
} from './wuli-rewards.mjs';

const videoUrl = new URL('./assets/wuli/taiji-approved.mp4', import.meta.url).href;
const fallbackUrl = new URL('./assets/wuli/taiji-compatible.webm', import.meta.url).href;
const posterUrl = new URL('./assets/wuli/taiji-poster.jpg', import.meta.url).href;
const masterCardUrl = new URL('./assets/workbuddy/cards/master.png', import.meta.url).href;

const forms = [
  { name: '开势', icon: 'spread', start: 0, beat: 3.75, hint: '开步展臂，肩膀放松。' },
  { name: '合掌', icon: 'together', start: 5.32, beat: 7.10, hint: '双掌收回胸前，轻轻合拢。' },
  { name: '收势', icon: 'settle', start: 8.42, beat: 11.51, hint: '双掌缓落，收脚站稳。' },
  { name: '开势', icon: 'spread', start: 14.48, beat: 18.41, hint: '跟笛声再次展臂，肩膀放松。' },
  { name: '合掌', icon: 'together', start: 21.05, beat: 24.04, hint: '曲臂归中，柔和合掌。' },
  { name: '收势', icon: 'settle', start: 25.70, beat: 28.57, hint: '落掌收步，站稳后自然呼吸。' },
];
const bridges = [
  { name: '预备', icon: 'ready', time: .25 },
  { name: '抬臂', icon: 'rise', time: 1.77 },
  { name: '拢臂', icon: 'together', time: 5.91 },
  { name: '落掌', icon: 'lower', time: 9.39 },
  { name: '预备', icon: 'ready', time: 14.48 },
  { name: '抬臂', icon: 'rise', time: 15.94 },
  { name: '拢臂', icon: 'together', time: 22.09 },
  { name: '落掌', icon: 'lower', time: 26.29 },
];
const grades = {
  perfect: { points: 10, label: '踩准' },
  good: { points: 5, label: '跟上了' },
  miss: { points: -5, label: '漏拍' },
};
const allBeats = forms.map((_, index) => index);
const lessons = [
  {
    id: 'opening', title: '太极初试', icon: 'spread',
    description: '跟看山练两遍开势、合掌、收势。',
    intro: '跟着竹笛练两遍开合收。实框到金线时，按空格或点「打拍」。',
    beats: allBeats, hitWindow: .55, perfectWindow: .22,
  },
  {
    id: 'flow', title: '合掌定拍', icon: 'together',
    description: '跟完整套，只在合掌到位时打拍。',
    intro: '这一关只判定两次合掌。其余动作跟着看山舒展。',
    beats: [1, 4], hitWindow: .55, perfectWindow: .22,
  },
  {
    id: 'closing', title: '六拍连招', icon: 'settle',
    description: '判定更紧，挑战连续踩中六拍。',
    intro: '在更短的判定时间里，试着连续踩中六拍。',
    beats: allBeats, hitWindow: .38, perfectWindow: .16,
  },
];
const ranks = ['武林小白', '入门弟子', '太极习练者', '武林新秀'];
const progressKey = 'qimai.wuli.path.v1';
const prologueKey = 'qimai.wuli.prologue.v1';
const exerciseNote = '部分招式需要较大幅度的伸展、转身和重心转换。请先确认身体舒适、周围留有足够空间，再按自己的幅度练习。如感到疼痛、头晕或不适，请立即停下。';
const chapters = [
  { title: '混沌初开', copy: '很久很久以前，天地未分，万物沉睡在一片混沌之中。直到一缕微光亮起，清气上升，浊气下沉。', duration: 6500 },
  { title: '两仪生万象', copy: '太极生两仪，两仪生四象，四象生八卦。风过山谷，水落石间，天地万物各循其律。', duration: 7000 },
  { title: '看山问道', copy: '刘看山披上行衣，背起书囊，循着石阶来到云海之下。山巅的门缓缓亮起，门后的第一课，从一开、一合开始。', duration: 8000 },
];

function readProgress() {
  try {
    const cleared = Number(localStorage.getItem(progressKey));
    if (Number.isInteger(cleared) && cleared >= 0) return Math.min(cleared, lessons.length);
  } catch { /* Progress can still be used for the current page. */ }
  return 0;
}

const formatScore = score => score < 0 ? '−' + Math.abs(score) : String(score);
const cueSprite = `<svg xmlns="http://www.w3.org/2000/svg" height="0" width="0" class="wuli-icons" aria-hidden="true">
  <defs>
    <g id="wuli-taiji-cue-core">
      <path fill="#f9f5e8" stroke="#314b3d" stroke-width="2.15" d="M24 17.5c0-3.1.7-6.4 2.2-9.2 2.3.9 3.9 2.4 4.6 3.7h2.4c1-1.5 2.6-2.9 4.6-3.7 1.6 2.9 2.2 6 2.2 9.2 0 5.1-3.3 7.7-8 7.7s-8-2.6-8-7.7Z"/>
      <circle cx="32" cy="17.8" r="2.1" fill="#314b3d"/>
      <circle cx="27.5" cy="16.5" r=".65" fill="#314b3d"/>
      <circle cx="36.5" cy="16.5" r=".65" fill="#314b3d"/>
      <path fill="var(--wuli-outfit, #f9f5e8)" stroke="#314b3d" stroke-width="2.15" d="M28.4 24.2c-3.6 2.7-5.1 7.2-5.1 13.6 0 4.7 3.2 7.2 8.7 7.2s8.7-2.5 8.7-7.2c0-6.4-1.5-10.9-5.1-13.6"/>
      <path fill="none" stroke="#9b4936" stroke-linecap="round" stroke-width="1.65" d="M26.9 39.6c2.6 1.3 7.6 1.3 10.2 0"/>
    </g>
    <path id="wuli-taiji-cue-floor" fill="none" stroke="#314b3d" stroke-linecap="round" stroke-opacity=".27" stroke-width="1.25" d="M12 56.6h40"/>
    <path id="wuli-taiji-cue-feet-near" fill="none" stroke="#314b3d" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.1" d="m28.2 44.3-1.2 6.1-1 4.5h-4m13.8-10.6 1.1 6.1 1 4.5h4"/>
    <path id="wuli-taiji-cue-feet-wide" fill="none" stroke="#314b3d" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.1" d="m27.7 44.1-5.7 5.4-3.1 5.4h-3.4m20.8-10.8 5.7 5.4 3.1 5.4h3.4"/>
  </defs>
  <symbol id="wuli-cue-ready" viewBox="0 0 64 64" aria-labelledby="wuli-taiji-cue-ready-title">
    <title id="wuli-taiji-cue-ready-title">预备，双臂平静垂放</title>
    <use href="#wuli-taiji-cue-floor"/>
    <use href="#wuli-taiji-cue-feet-near"/>
    <use href="#wuli-taiji-cue-core"/>
    <path fill="none" stroke="#314b3d" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.1" d="M24.8 28.8c-3 4.5-4.6 9.8-5.6 16m20-16c3 4.5 4.6 9.8 5.6 16"/>
  </symbol>
  <symbol id="wuli-cue-rise" viewBox="0 0 64 64" aria-labelledby="wuli-taiji-cue-rise-title">
    <title id="wuli-taiji-cue-rise-title">起势，双手缓缓抬起</title>
    <use href="#wuli-taiji-cue-floor"/>
    <use href="#wuli-taiji-cue-feet-near"/>
    <use href="#wuli-taiji-cue-core"/>
    <path fill="none" stroke="#314b3d" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.1" d="M24.8 28.8c-3.2 4.6-6.9 4.8-8 1.8-.9-2.5.3-5 3.4-7.2m19 5.4c3.2 4.6 6.9 4.8 8 1.8.9-2.5-.3-5-3.4-7.2"/>
    <path fill="none" stroke="#9b4936" stroke-linecap="round" stroke-width="1.55" d="m19.4 23.9 2.4-1.9m22.8 1.9-2.4-1.9"/>
  </symbol>
  <symbol id="wuli-cue-lower" viewBox="0 0 64 64" aria-labelledby="wuli-taiji-cue-lower-title">
    <title id="wuli-taiji-cue-lower-title">掌下沉，双掌徐徐下压</title>
    <use href="#wuli-taiji-cue-floor"/>
    <use href="#wuli-taiji-cue-feet-wide"/>
    <use href="#wuli-taiji-cue-core"/>
    <path fill="none" stroke="#314b3d" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.1" d="M24.8 28.8c-2.4 4.9-5.7 8.6-5.7 11.1.1 2.7 3.1 3.6 6.9 2.1m13.2-13.2c2.4 4.9 5.7 8.6 5.7 11.1-.1 2.7-3.1 3.6-6.9 2.1"/>
    <path fill="none" stroke="#9b4936" stroke-linecap="round" stroke-width="1.45" d="m18 45.1 1.5 2.2 1.7-2.2m21.6 0 1.7 2.2 1.5-2.2"/>
  </symbol>
  <symbol id="wuli-cue-settle" viewBox="0 0 64 64" aria-labelledby="wuli-taiji-cue-settle-title">
    <title id="wuli-taiji-cue-settle-title">收势，两手落回身侧，合步站稳</title>
    <use href="#wuli-taiji-cue-floor"/>
    <use href="#wuli-taiji-cue-feet-near"/>
    <use href="#wuli-taiji-cue-core"/>
    <path fill="none" stroke="#314b3d" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.1" d="M24.8 28.8C23.2 34 20.6 40 22 45.3m17.2-16.5c1.6 5.2 4.2 11.2 2.8 16.5"/>
    <path fill="none" stroke="#9b4936" stroke-linecap="round" stroke-width="1.3" d="m17.8 46.2 1.5 2.5m26.9-2.5-1.5 2.5"/>
  </symbol>

  <symbol id="wuli-cue-spread" viewBox="0 0 64 64">
    <title>开势，屈肘向两侧展臂</title>
    <use href="#wuli-taiji-cue-floor"/>
    <use href="#wuli-taiji-cue-feet-wide"/>
    <use href="#wuli-taiji-cue-core"/>
    <path fill="none" stroke="#314b3d" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"
      d="M24.8 28.8Q20 31 15 34L6 27m33.2 1.8Q44 31 49 34l9-7"/>
    <path fill="none" stroke="#9b4936" stroke-width="1.55" stroke-linecap="round" d="m5.5 24.5 2.2 1.7m50.8-1.7-2.2 1.7"/>
  </symbol>
  <symbol id="wuli-cue-together" viewBox="0 0 64 64">
    <title>合掌，在胸前轻轻贴合双掌</title>
    <use href="#wuli-taiji-cue-floor"/>
    <use href="#wuli-taiji-cue-feet-wide"/>
    <use href="#wuli-taiji-cue-core"/>
    <path fill="none" stroke="#314b3d" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"
      d="M24.8 28.8q-3 5.8.2 8.5l7-8.7m7.2.2q3 5.8-.2 8.5l-7-8.7"/>
    <path fill="none" stroke="#9b4936" stroke-width="1.65" stroke-linecap="round" d="M32 26.8v4.3"/>
  </symbol>
</svg>`;

const demoCues = {
  spread: {
    breath: '吸气 · 向两侧舒展',
    detail: '放松肩膀，肘微弯，双腕随前臂向两侧展开。开步后膝盖朝脚尖方向，站稳再抬手。',
    flow: 'M48 47 Q30 47 13 28 M52 47 Q70 47 87 28',
    icon: 'spread',
    joints: [[39, 42], [61, 42], [29, 47], [71, 47], [15, 36], [85, 36], [37, 76], [63, 76]],
  },
  together: {
    breath: '呼气 · 向胸前合拢',
    detail: '肩膀保持放松，屈肘把前臂收回，两腕在胸前相会。双膝保持微屈。',
    flow: 'M13 30 Q24 65 45 47 M87 30 Q76 65 55 47',
    icon: 'together',
    joints: [[39, 42], [61, 42], [34, 56], [66, 56], [48, 47], [52, 47], [38, 77], [62, 77]],
  },
  settle: {
    breath: '自然呼气 · 随掌下沉',
    detail: '肘和腕放松，双掌从胸前缓缓落到体侧。等重心站稳，再收回脚步。',
    flow: 'M43 43 Q27 55 28 79 M57 43 Q73 55 72 79',
    icon: 'settle',
    joints: [[39, 42], [61, 42], [32, 54], [68, 54], [29, 66], [71, 66], [43, 77], [57, 77]],
  },
};

export function mountWuliStage(host, { inJourney = false, onActivityChange = () => {}, onCardBook = () => {} } = {}) {
  host.classList.add('wuli-stage');
  host.setAttribute('aria-labelledby', 'wuliTitle');
  host.innerHTML = `
    ${cueSprite}
    <section class="wuli-prologue" data-wuli-prologue aria-label="武林序章" hidden>
      <div class="wuli-prologue__landscape" aria-hidden="true"></div>
      <div class="wuli-prologue__orbit" aria-hidden="true"><span class="wuli-taiji"></span></div>
      <div class="wuli-prologue__body">
        <p class="wuli-prologue__label">武林序章</p>
        <div aria-live="polite">
          <h2 data-wuli-chapter-title tabindex="-1"></h2>
          <p data-wuli-chapter-copy></p>
        </div>
        <div class="wuli-prologue__actions">
          <button type="button" data-wuli-next>继续</button>
          <button type="button" data-wuli-pause-story aria-pressed="false">暂停</button>
          <button type="button" data-wuli-skip>跳过序章</button>
        </div>
      </div>
    </section>
    <div class="wuli-roadmap" data-wuli-roadmap>
      <header class="wuli-roadmap__header">
        <h2 id="wuliTitle" class="wuli-roadmap__title" tabindex="-1">武力全开</h2>
        <div class="wuli-roadmap__actions">
          <button type="button" class="button wuli-tool" data-wuli-cardbook aria-expanded="false" aria-controls="wuliCollection">武林卡册</button>
          <button type="button" class="button wuli-tool" data-wuli-master-open hidden>查看黄金合成卡</button>
        </div>
      </header>
      <div class="wuli-resources" aria-label="习武资源">
        <span>武力值 <strong data-wuli-power></strong></span>
        <span>今日体力 <strong data-wuli-energy></strong></span>
        <span>可抽卡 <strong data-wuli-draws></strong></span>
      </div>
      <section id="wuliCollection" class="wuli-collection" data-wuli-collection hidden>
        <h3>武林卡册</h3>
        <p>皮肤 70% · 招式与教学 25% · 武术门类 5%</p>
        <div data-wuli-cards></div>
        <button type="button" class="button primary" data-wuli-map-draw>抽一张武林卡</button>
        <button type="button" class="button wuli-tool" data-wuli-other-cardbook>查看陪练招式卡</button>
        <p data-wuli-map-draw-result role="status"></p>
      </section>
      <aside class="wuli-exercise-note" aria-label="运动提示">
        <strong>运动提示</strong><p>${exerciseNote}</p>
      </aside>
      <section class="wuli-roadmap__map" aria-labelledby="wuliAscentTitle">
          <section class="wuli-ascent" aria-labelledby="wuliAscentTitle">
            <header>
              <h3 id="wuliAscentTitle">${inJourney ? '太极入门' : '登山之路'}</h3>
              <p><span data-wuli-progress-text></span> · <span data-wuli-milestone></span></p>
            </header>
            <div class="wuli-ascent__terrain">
              <svg class="wuli-ascent__trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <path class="wuli-ascent__trail-base" d="M20 85 C11 72 61 77 57 61 S20 47 34 37 S70 27 65 13"/>
                <path data-wuli-ascent-leg d="M20 85 C11 72 61 77 57 61"/>
                <path data-wuli-ascent-leg d="M57 61 C53 45 20 47 34 37"/>
                <path data-wuli-ascent-leg d="M34 37 C48 27 70 27 65 13"/>
              </svg>
              <ol class="wuli-ascent__stops">
                ${ranks.map((rank, index) => `
                  <li class="wuli-ascent__stop">
                    <span class="wuli-ascent__marker" aria-hidden="true"></span>
                    ${index === 0 ? `
                      <button type="button" class="wuli-ascent__label wuli-chapter-toggle" data-wuli-chapter-toggle aria-expanded="false" aria-controls="wuliChapterLessons">
                        <strong>太极入门</strong>
                        <small>${rank} · <span class="wuli-chapter-open">展开三招</span><span class="wuli-chapter-close">收起三招</span></small>
                      </button>` : `
                      <span class="wuli-ascent__label">
                        <strong>${rank}</strong><small>${['', '半山石阶', '云门前', '山顶武堂'][index]}</small>
                      </span>`}
                  </li>`).join('')}
              </ol>
            </div>
          </section>
          <section class="wuli-branches" data-wuli-branches aria-label="武术支线" hidden>
            <div class="wuli-branches__trunk" aria-hidden="true"></div>
            <h3>山间支路</h3>
            <ul>
              ${wuliBranches.map(branch => `
                <li data-wuli-branch="${branch.id}" hidden>
                  <details><summary>${branch.name}</summary><p>${branch.note}</p></details>
                </li>`).join('')}
            </ul>
          </section>
          <ol id="wuliChapterLessons" class="wuli-roadmap__path" data-wuli-chapter-lessons hidden>
            ${lessons.map(({ id, title, icon, description }, index) => `
              <li class="wuli-roadmap__stop">
                <button type="button" class="wuli-roadmap__node" data-wuli-lesson="${id}">
                  <span class="wuli-roadmap__medallion" aria-hidden="true">
                    <svg viewBox="0 0 64 64"><use href="#wuli-cue-${icon}"></use></svg>
                  </span>
                  <span class="wuli-roadmap__lesson-copy">
                    <span class="wuli-roadmap__meta">第 ${index + 1} 关 · 30 秒</span>
                    <strong>${title}</strong>
                    <span class="wuli-roadmap__description">${description}</span>
                  </span>
                  <span class="wuli-roadmap__status"></span>
                </button>
              </li>`).join('')}
          </ol>
      </section>
    </div>
    <div class="wuli-stage__player" data-wuli-player hidden>
    <div data-wuli-round>
    <header class="wuli-heading">
      <div><h2 tabindex="-1" data-wuli-player-title>武力全开 <small data-wuli-lesson-caption></small></h2></div>
      <div class="wuli-tools" aria-label="跟练控制">
        <button type="button" class="button wuli-tool" data-wuli-back>返回闯关路线</button>
        <button type="button" class="button wuli-tool" data-wuli-mode aria-pressed="false">只跟练</button>
        <button type="button" class="button wuli-tool" data-wuli-sound aria-pressed="false">静音</button>
        <button type="button" class="button wuli-tool" data-wuli-pause disabled>暂停</button>
      </div>
    </header>
    <div class="wuli-movie" data-wuli-stage tabindex="-1" aria-label="刘看山开合收跟练">
      <video data-wuli-video playsinline preload="none" aria-label="30 秒青绿鎏金开合收原片">
        <source src="${videoUrl}" type="video/mp4">
        <source src="${fallbackUrl}" type="video/webm">
      </video>
      <img data-wuli-cover class="wuli-cover" width="960" height="540" alt="" aria-hidden="true">
      <canvas data-wuli-frame class="wuli-frame" width="1280" height="720" aria-hidden="true" hidden></canvas>
    </div>
      <div data-wuli-overlay class="wuli-overlay wuli-entry">
        <div class="wuli-sheet">
          <h2>开合收</h2>
          <p data-wuli-intro></p>
          <p class="wuli-sheet__note">请确认身体舒适，按自己的幅度练习。</p>
          <p data-wuli-entry-energy role="status"></p>
          <div class="wuli-entry-actions">
            <button type="button" class="button" data-wuli-demo-open>观看演示</button>
            <button type="button" class="button primary" data-wuli-start>不演示，直接开始</button>
          </div>
        </div>
      </div>
    <section class="wuli-rhythm" aria-label="动作节拍">
      <div class="wuli-rhythm-header">
        <h2>动作提示</h2>
        <span class="wuli-rules" data-wuli-rules>实框到金线时打拍 · 漏拍扣 5 分</span>
      </div>
      <div class="wuli-viewport" data-wuli-viewport aria-hidden="true">
        <div class="wuli-marker"></div><div class="wuli-reel" data-wuli-reel></div>
      </div>
      <div class="wuli-coach">
        <div class="wuli-instruction">
          <strong data-wuli-move>${forms[0].name}</strong>
          <span data-wuli-hint>${forms[0].hint}</span>
        </div>
        <button type="button" class="button primary wuli-tap" data-wuli-tap aria-keyshortcuts="Space" disabled>打拍 <kbd>空格</kbd></button>
      </div>
      <div class="wuli-readout">
        <span data-wuli-phase>准备</span>
        <span data-wuli-scoreboard>打拍得分 <output data-wuli-score>0</output> · 连击 <output data-wuli-streak>0</output></span>
        <span data-wuli-feedback class="wuli-feedback" role="status" hidden></span>
      </div>
    </section>
    </div>
    <section class="wuli-demo" data-wuli-demo hidden aria-labelledby="wuliDemoTitle">
      <header class="wuli-demo__header">
        <h2 id="wuliDemoTitle" tabindex="-1">看山动作演示</h2>
        <button type="button" class="button wuli-tool" data-wuli-demo-back>返回准备</button>
      </header>
      <div class="wuli-demo__layout">
        <video data-wuli-demo-video controls playsinline preload="none" poster="${posterUrl}" aria-label="刘看山示范开势、合掌、收势"></video>
        <div class="wuli-demo__guide">
          <div class="wuli-demo__figure">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <use data-wuli-demo-pose href="#wuli-cue-spread" x="4" y="4" width="92" height="92"></use>
              <g data-wuli-demo-joints></g>
              <path data-wuli-demo-flow-base pathLength="100"/>
              <path data-wuli-demo-flow pathLength="100"/>
            </svg>
          </div>
          <div class="wuli-demo__copy" aria-live="polite">
            <h3 data-wuli-demo-move></h3>
            <strong data-wuli-demo-breath></strong>
            <p data-wuli-demo-detail></p>
          </div>
        </div>
      </div>
      <div class="wuli-demo__actions">
        <button type="button" class="button primary" data-wuli-demo-start>开始挑战</button>
      </div>
    </section>
    <section class="wuli-result" data-wuli-result aria-labelledby="wuliResultTitle" hidden>
      <h2 id="wuliResultTitle" data-wuli-result-title tabindex="-1">练习完成</h2>
      <p data-wuli-result-energy></p>
      <div data-wuli-round-report>
        <p data-wuli-summary></p>
        <p class="wuli-progression-reward" data-wuli-reward hidden></p>
        <ul class="wuli-result-list" data-wuli-result-list></ul>
      </div>
      <section class="wuli-loot" data-wuli-loot aria-label="关后抽卡">
        <button type="button" class="button primary" data-wuli-draw>抽一张武林卡</button>
        <p data-wuli-draw-result role="status"></p>
      </section>
      <div class="wuli-result-actions">
        <button type="button" class="button primary" data-wuli-result-back>返回闯关路线</button>
        <button type="button" class="button wuli-tool" data-wuli-replay>再练一遍</button>
      </div>
      <div class="wuli-settlement">
        <div class="wuli-settlement__progress">
          <div class="wuli-settlement__heading">
            <h3>黄金卡合成进度</h3>
            <span class="wuli-settlement__count" data-wuli-settlement-count></span>
          </div>
          <progress aria-label="黄金卡合成进度" data-wuli-settlement-bar max="${lessons.length}" value="0"></progress>
          <ol class="wuli-settlement__segments" aria-label="合成关卡">
            ${lessons.map(({ title }) => `<li><span>${title}</span></li>`).join('')}
          </ol>
        </div>
        <div class="wuli-master-reveal" data-wuli-master-reveal hidden>
          <p class="wuli-master-reveal__banner">三式合气 · 黄金卡已合成</p>
          <figure class="wuli-master-card">
            <img data-wuli-master-image width="720" height="1080" decoding="async" alt="刘看山双掌向前，身后有水墨群山、金色光环和两道残影">
            <span class="wuli-master-card__seal" aria-hidden="true">合</span>
            <figcaption><strong>三式合气 · 太极黄金三式</strong><span lang="en">Three Forms in One · Complete Master Card</span></figcaption>
          </figure>
        </div>
      </div>
    </section>
    </div>`;

  const pick = name => host.querySelector(`[data-wuli-${name}]`);
  const roadmap = pick('roadmap');
  const prologue = pick('prologue');
  const nextChapter = pick('next');
  const pauseStory = pick('pause-story');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let chapterIndex = 0;
  let chapterTimer;
  let storyFinished = false;
  let storyPaused = reducedMotion.matches;
  let chapterTimeLeft = chapters[0].duration;
  let chapterDeadline = 0;

  function shouldShowPrologue() {
    if (storyFinished || cleared > 0) return false;
    try { return localStorage.getItem(prologueKey) !== 'seen'; }
    catch { return true; }
  }

  function scheduleChapter() {
    if (chapterDeadline) chapterTimeLeft = Math.max(0, chapterDeadline - performance.now());
    clearTimeout(chapterTimer);
    chapterDeadline = 0;
    if (!storyPaused && !document.hidden && !prologue.hidden) {
      chapterDeadline = performance.now() + chapterTimeLeft;
      chapterTimer = setTimeout(advanceChapter, chapterTimeLeft);
    }
  }

  function showChapter() {
    const chapter = chapters[chapterIndex];
    chapterDeadline = 0;
    chapterTimeLeft = chapter.duration;
    prologue.dataset.chapter = chapterIndex;
    pick('chapter-title').textContent = chapter.title;
    pick('chapter-copy').textContent = chapter.copy;
    nextChapter.textContent = chapterIndex === chapters.length - 1 ? '进入太极入门' : '继续';
    scheduleChapter();
  }

  function finishPrologue() {
    clearTimeout(chapterTimer);
    chapterDeadline = 0;
    storyFinished = true;
    try { localStorage.setItem(prologueKey, 'seen'); }
    catch { /* Remember completion on this page. */ }
    prologue.hidden = true;
    showRoadmap();
    host.querySelector('#wuliTitle').focus({ preventScroll: true });
  }

  function advanceChapter() {
    if (prologue.hidden) return;
    if (chapterIndex === chapters.length - 1) finishPrologue();
    else {
      chapterIndex += 1;
      showChapter();
    }
  }

  function updateStoryPlayback() {
    prologue.classList.toggle('is-paused', storyPaused);
    pauseStory.textContent = storyPaused ? '播放' : '暂停';
    pauseStory.setAttribute('aria-pressed', String(storyPaused));
    scheduleChapter();
  }

  nextChapter.addEventListener('click', advanceChapter);
  pick('skip').addEventListener('click', finishPrologue);
  pauseStory.addEventListener('click', () => {
    storyPaused = !storyPaused;
    updateStoryPlayback();
  });

  const chapterToggle = pick('chapter-toggle');
  const chapterLessons = pick('chapter-lessons');

  function setChapterOpen(open) {
    chapterToggle.setAttribute('aria-expanded', String(open));
    chapterLessons.hidden = !open;
  }

  chapterToggle.addEventListener('click', () => {
    const open = chapterLessons.hidden;
    setChapterOpen(open);
    if (open) chapterLessons.scrollIntoView({ block: 'nearest' });
  });
  const ascentStops = [...roadmap.querySelectorAll('.wuli-ascent__stop')];
  const ascentLegs = [...roadmap.querySelectorAll('[data-wuli-ascent-leg]')];
  const player = pick('player');
  const round = pick('round');
  const stops = [...roadmap.querySelectorAll('.wuli-roadmap__stop')];
  const lessonButtons = stops.map(stop => stop.querySelector('button'));
  const reward = pick('reward');
  const stage = pick('stage');
  const video = pick('video');
  const cover = pick('cover');
  const frame = pick('frame');
  const painter = frame.getContext('2d', { alpha: false });
  const overlay = pick('overlay');
  const start = pick('start');
  const demo = pick('demo');
  const demoOpen = pick('demo-open');
  const demoVideo = pick('demo-video');
  const demoPose = pick('demo-pose');
  const demoJoints = pick('demo-joints');
  const demoFlow = pick('demo-flow');
  const demoFlowBase = pick('demo-flow-base');
  let demoFrame = 0;
  let demoForm;
  let demoVisible = false;
  const pauseButton = pick('pause');
  const sound = pick('sound');
  const mode = pick('mode');
  const tap = pick('tap');
  const viewport = pick('viewport');
  const reel = pick('reel');
  const phase = pick('phase');
  const score = pick('score');
  const streak = pick('streak');
  const feedback = pick('feedback');
  const result = pick('result');
  const resultTitle = pick('result-title');
  const resultList = pick('result-list');
  const replay = pick('replay');
  const masterOpen = pick('master-open');
  const masterReveal = pick('master-reveal');
  const masterImage = pick('master-image');
  const segments = [...result.querySelectorAll('.wuli-settlement__segments li')];

  const cues = [
    ...forms.map((form, index) => ({ name: form.name, icon: form.icon, time: form.beat, index })),
    ...bridges.map(cue => ({ ...cue })),
  ].sort((left, right) => left.time - right.time);
  for (const cue of cues) {
    const node = document.createElement('div');
    node.className = 'wuli-cue';
    node.innerHTML = `<svg viewBox="0 0 64 64"><use href="#wuli-cue-${cue.icon}"></use></svg><span>${cue.name}</span>`;
    cue.node = node;
    reel.append(node);
  }

  const scoredCues = cues.filter(cue => Number.isInteger(cue.index));
  const outcomes = new Map();
  let progression = readWuliState(readProgress());
  let cleared = progression.cleared;
  let paidForRound = false;
  let drawBusy = false;
  let energyRefresh;
  let lessonIndex = 0;
  let lesson = lessons[lessonIndex];
  let state = 'ready';
  let active = false;
  let busy = false;
  let followOnly = false;
  let epoch = 0;
  let animationFrame = 0;
  let lastPainted = -1;
  let currentForm = forms[0];
  let total = 0;
  let combo = 0;
  let bestCombo = 0;
  let feedbackUntil = 0;

  function canOpenLesson(index) {
    return index < cleared || (index === cleared && progression.power >= wuliGates[index]);
  }

  function renderResources() {
    pick('power').textContent = progression.power;
    pick('energy').textContent = `${progression.energy} / ${wuliEnergyLimit}`;
    pick('draws').textContent = progression.draws;
    pick('entry-energy').textContent = progression.energy > 0
      ? `每次挑战消耗 1 点体力 · 今日剩余 ${progression.energy} 点`
      : '今日体力已用完，香港时间午夜恢复。仍可观看演示。';
    pick('result-energy').textContent = progression.energy > 0 ? `今日剩余体力 ${progression.energy} 点` : '今日体力已用完，香港时间午夜恢复。';
    const noDraw = drawBusy || progression.draws < 1;
    pick('draw').disabled = pick('map-draw').disabled = noDraw;
    pick('loot').hidden = progression.draws < 1 && !pick('draw-result').textContent;
    const owned = wuliCards.filter(card => progression.cards[card.id]);
    pick('cards').innerHTML = owned.length ? owned.map(card => `
      <article class="wuli-owned-card">
        <span>${card.kind} · ${progression.cards[card.id]} 张</span><strong>${card.name}</strong>
        ${card.color ? `<button type="button" data-wuli-equip="${card.id}" aria-pressed="${progression.skin === card.id}">${progression.skin === card.id ? '已使用' : '换上行衣'}</button>` : `<small>${card.note}</small>`}
      </article>`).join('') : '<p>完成一次计分挑战后可抽卡。</p>';
    const skin = wuliCards.find(card => card.id === progression.skin);
    if (skin) {
      host.style.setProperty('--wuli-card-theme', skin.color);
      host.style.setProperty('--wuli-outfit', skin.color);
    } else {
      host.style.removeProperty('--wuli-card-theme');
      host.style.removeProperty('--wuli-outfit');
    }
    const branchItems = [...pick('branches').querySelectorAll('[data-wuli-branch]')];
    for (const item of branchItems) item.hidden = !progression.cards[item.dataset.wuliBranch];
    pick('branches').hidden = branchItems.every(item => item.hidden);
  }

  async function drawCard(output) {
    if (drawBusy) return;
    drawBusy = true;
    renderResources();
    try {
      const { progress, value } = await changeWuliState(readProgress(), drawWuliCard);
      progression = progress;
      if (value) {
        output.textContent = `抽到「${value.name}」 · ${value.kind}${value.kind === '武术门类' && value.first ? ' · 登山地图已开启新支线' : ''}`;
      }
    } finally {
      drawBusy = false;
      renderRoadmap();
    }
  }

  function renderRoadmap() {
    renderResources();
    pick('progress-text').textContent = `已通关 ${cleared} / ${lessons.length}`;
    pick('milestone').textContent = cleared < lessons.length
      ? `下一段位 · ${ranks[cleared + 1]}`
      : '太极入门全通关';
    masterOpen.hidden = cleared < lessons.length;
    ascentLegs.forEach((leg, index) => leg.toggleAttribute('hidden', index >= cleared));
    ascentStops.forEach((stop, index) => {
      stop.dataset.state = index < cleared ? 'complete' : index === cleared ? 'current' : 'locked';
      if (index === cleared) stop.setAttribute('aria-current', 'step');
      else stop.removeAttribute('aria-current');
    });
    lessonButtons.forEach((button, index) => {
      const locked = !canOpenLesson(index);
      const current = index === cleared && !locked;
      const complete = index < cleared;
      stops[index].dataset.state = locked ? 'locked' : complete ? 'complete' : 'available';
      button.disabled = locked;
      if (current) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      button.querySelector('.wuli-roadmap__status').textContent = locked ? (index > cleared ? '待解锁' : `需 ${wuliGates[index]} 武力值`) : complete ? '已通关 · 重练' : '开始挑战';
    });
  }

  function openLesson(index) {
    if (!active || roadmap.hidden) return;
    progression = readWuliState(readProgress());
    cleared = progression.cleared;
    if (!canOpenLesson(index)) return;
    lessonIndex = index;
    lesson = lessons[index];
    if (index === lessons.length - 1 && !masterImage.hasAttribute('src')) masterImage.src = masterCardUrl;
    pick('lesson-caption').textContent = `第 ${index + 1} 关 · ${lesson.title}`;
    for (const cue of cues) {
      cue.scored = lesson.beats.includes(cue.index);
      cue.width = cue.scored ? 74 : 66;
      cue.node.classList.toggle('wuli-bridge', !cue.scored);
    }
    if (!cover.hasAttribute('src')) {
      cover.src = posterUrl;
      video.poster = posterUrl;
      video.preload = 'metadata';
    }
    roadmap.hidden = true;
    player.hidden = false;
    reset();
    pick('player-title').focus({ preventScroll: true });
    host.scrollIntoView({ block: 'start' });
  }

  function showRoadmap(focusNext = false) {
    const reviewing = state === 'master';
    if (!player.hidden) {
      player.hidden = true;
      reset();
    }
    roadmap.hidden = false;
    progression = readWuliState(readProgress());
    cleared = progression.cleared;
    renderRoadmap();
    if (focusNext) {
      if (!reviewing) setChapterOpen(true);
      const target = reviewing ? masterOpen : lessonButtons.find((button, index) => index >= cleared && !button.disabled) || lessonButtons[lessonIndex];
      target.focus({ preventScroll: true });
      host.scrollIntoView({ block: 'start' });
    }
  }

  function renderSettlement(newMaster = false) {
    pick('settlement-count').textContent = `已完成 ${cleared} / ${lessons.length}`;
    pick('settlement-bar').value = cleared;
    segments.forEach((segment, index) => {
      const complete = index < cleared;
      segment.classList.toggle('is-lit', complete);
      segment.setAttribute('aria-label', `${lessons[index].title}，${complete ? '已完成' : '待完成'}`);
    });
    masterReveal.hidden = cleared !== lessons.length;
    if (!masterReveal.hidden && !masterImage.hasAttribute('src')) masterImage.src = masterCardUrl;
    masterReveal.classList.toggle('is-revealing', newMaster);
  }

  function showSettlement() {
    result.scrollIntoView({ block: 'start' });
    resultTitle.focus({ preventScroll: true });
  }

  function setBusy(value) {
    if (busy === value) return;
    busy = value;
    onActivityChange(value);
  }

  function updateControls() {
    const playing = state === 'running';
    const reviewing = state === 'master';
    const settled = state === 'finished' || reviewing;
    overlay.hidden = playing || state === 'paused' || state === 'finished';
    start.disabled = state === 'loading' || progression.energy < 1;
    pick('demo-start').disabled = progression.energy < 1;
    replay.disabled = progression.energy < 1;
    demoOpen.disabled = state === 'loading';
    pauseButton.disabled = !playing && state !== 'paused';
    pauseButton.textContent = state === 'paused' ? '继续' : '暂停';
    mode.disabled = state === 'loading' || playing || state === 'paused';
    tap.disabled = !playing || followOnly;
    round.hidden = settled || demoVisible;
    result.hidden = !settled;
    pick('round-report').hidden = reviewing;
    pick('loot').hidden = reviewing || (progression.draws < 1 && !pick('draw-result').textContent);
    replay.hidden = reviewing;
    resultTitle.textContent = reviewing ? '黄金合成卡' : '练习完成';
    pick('scoreboard').hidden = followOnly;
    pick('rules').textContent = followOnly ? '跟着画面练习' : '实框到金线时打拍 · 漏拍扣 5 分';
    phase.textContent = {
      ready: '准备', loading: '载入中', running: '竹笛跟练', paused: '已暂停', finished: '练习完成', master: '练习完成',
    }[state];
  }

  function paintFrame(force = false) {
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth ||
        (!force && video.currentTime === lastPainted)) return;
    if (painter) {
      try {
        painter.drawImage(video, 0, 0, frame.width, frame.height);
        frame.hidden = false;
      } catch {
        frame.hidden = true;
      }
    }
    cover.hidden = true;
    lastPainted = video.currentTime;
  }

  function positionCues(time) {
    if (viewport.hasAttribute('data-complete')) return;
    const width = viewport.clientWidth;
    const marker = width * .25;
    const speed = Math.max(104, width * .185);
    for (const cue of cues) {
      const distance = cue.time - time;
      const left = marker + speed * distance - cue.width / 2;
      const visible = left > -cue.width && left < width;
      cue.node.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible) continue;
      cue.node.style.transform = `translate3d(${left.toFixed(2)}px,0,0)`;
      cue.node.dataset.near = String(!followOnly && cue.scored &&
        !outcomes.has(cue.index) && Math.abs(distance) <= lesson.hitWindow);
    }
  }

  function updateCoach(time) {
    const form = forms.findLast(entry => time >= entry.start) || forms[0];
    if (form === currentForm) return;
    currentForm = form;
    pick('move').textContent = form.name;
    pick('hint').textContent = form.hint;
  }

  function settle(index, grade, time, announce = true) {
    if (outcomes.has(index)) return;
    const verdict = grades[grade];
    outcomes.set(index, verdict);
    scoredCues[index].node.dataset.outcome = grade;
    total += verdict.points;
    combo = grade === 'miss' ? 0 : combo + 1;
    bestCombo = Math.max(bestCombo, combo);
    score.textContent = formatScore(total);
    streak.textContent = String(combo);
    if (announce) {
      feedback.hidden = false;
      feedback.dataset.outcome = grade;
      feedback.textContent = `${forms[index].name} · ${verdict.label} ${verdict.points > 0 ? '+' : ''}${formatScore(verdict.points)}`;
      feedbackUntil = time + 1.25;
    }
  }

  function markMisses(time) {
    if (followOnly) return;
    for (const index of lesson.beats) {
      if (time > forms[index].beat + lesson.hitWindow) settle(index, 'miss', time);
    }
  }

  function animate() {
    if (state !== 'running') return;
    const time = video.currentTime;
    markMisses(time);
    positionCues(time);
    updateCoach(time);
    paintFrame();
    if (!feedback.hidden && time > feedbackUntil) feedback.hidden = true;
    animationFrame = requestAnimationFrame(animate);
  }

  function syncDemo() {
    const time = demoVideo.currentTime;
    const form = forms.findLast(entry => time >= entry.start) || forms[0];
    const cue = demoCues[form.icon];
    if (form !== demoForm) {
      demoForm = form;
      demoPose.setAttribute('href', `#wuli-cue-${cue.icon}`);
      demoJoints.innerHTML = cue.joints.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2"/>`).join('');
      demoFlowBase.setAttribute('d', cue.flow);
      demoFlow.setAttribute('d', cue.flow);
      pick('demo-move').textContent = form.name;
      pick('demo-breath').textContent = cue.breath;
      pick('demo-detail').textContent = cue.detail;
    }
    demoFlow.style.strokeDashoffset = reducedMotion.matches ? 0 : -(time - form.start) * 48;
  }

  function animateDemo() {
    cancelAnimationFrame(demoFrame);
    if (!demoVisible) return;
    syncDemo();
    if (!demoVideo.paused && !demoVideo.ended) demoFrame = requestAnimationFrame(animateDemo);
  }

  function closeDemo() {
    demoVisible = false;
    demo.hidden = true;
    demoVideo.pause();
    cancelAnimationFrame(demoFrame);
  }

  function openDemo() {
    if (!active || player.hidden || state !== 'ready') return;
    if (!demoVideo.querySelector('source')) {
      for (const source of video.querySelectorAll('source')) demoVideo.append(source.cloneNode());
      demoVideo.load();
    }
    demoVideo.currentTime = 0;
    demoVideo.muted = video.muted;
    demoVisible = true;
    demo.hidden = false;
    updateControls();
    animateDemo();
    demo.querySelector('h2').focus({ preventScroll: true });
    demoVideo.play().catch(() => { /* Native controls remain available. */ });
  }

  function reset() {
    closeDemo();
    ++epoch;
    cancelAnimationFrame(animationFrame);
    video.pause();
    video.currentTime = 0;
    lastPainted = -1;
    cover.hidden = false;
    frame.hidden = true;
    feedback.hidden = true;
    feedbackUntil = 0;
    outcomes.clear();
    for (const cue of scoredCues) {
      delete cue.node.dataset.outcome;
      delete cue.node.dataset.near;
    }
    total = combo = bestCombo = 0;
    score.textContent = streak.textContent = '0';
    viewport.removeAttribute('data-complete');
    viewport.scrollLeft = 0;
    resultList.replaceChildren();
    paidForRound = false;
    reward.hidden = true;
    pick('draw-result').textContent = '';
    masterReveal.classList.remove('is-revealing');
    pick('intro').textContent = lesson.intro;
    state = 'ready';
    if (!player.hidden) positionCues(0);
    updateCoach(0);
    setBusy(false);
    renderResources();
    updateControls();
  }

  function loadFailed() {
    if (!active || player.hidden || state === 'finished' || state === 'master') return;
    ++epoch;
    cancelAnimationFrame(animationFrame);
    video.pause();
    state = 'ready';
    pick('intro').textContent = '视频加载失败，请用本地预览重新打开这一页。';
    setBusy(false);
    updateControls();
  }

  async function play() {
    const request = ++epoch;
    state = 'loading';
    updateControls();
    try {
      await video.play();
    } catch {
      if (request === epoch) loadFailed();
      return;
    }
    if (!active || request !== epoch) return;
    if (!paidForRound) {
      const { progress, value } = await changeWuliState(readProgress(), next => {
        if (!active || request !== epoch || next.energy < 1) return false;
        next.energy -= 1;
        return true;
      });
      if (!active || request !== epoch) return;
      progression = progress;
      renderResources();
      if (!value) {
        reset();
        return;
      }
      paidForRound = true;
    }
    state = 'running';
    paintFrame(true);
    setBusy(true);
    updateControls();
    animate();
    (followOnly ? pauseButton : tap).focus({ preventScroll: true });
  }

  function begin() {
    if (!active || player.hidden || !['ready', 'finished'].includes(state)) return;
    progression = readWuliState(readProgress());
    renderResources();
    if (progression.energy < 1) {
      updateControls();
      return;
    }
    reset();
    play();
  }

  function pause() {
    if (state !== 'running') return;
    video.pause();
    cancelAnimationFrame(animationFrame);
    state = 'paused';
    updateControls();
  }

  function hit() {
    if (!active || state !== 'running' || video.paused || followOnly) return;
    const time = video.currentTime;
    markMisses(time);
    const index = lesson.beats.find(index => !outcomes.has(index) &&
      Math.abs(forms[index].beat - time) <= lesson.hitWindow);
    if (index === undefined) return;
    settle(index, Math.abs(time - forms[index].beat) <= lesson.perfectWindow ? 'perfect' : 'good', time);
  }

  async function finish() {
    if (state !== 'running') return;
    cancelAnimationFrame(animationFrame);
    paintFrame(true);
    feedback.hidden = true;
    if (followOnly) {
      pick('summary').textContent = '已随竹笛完成两遍开合收。';
    } else {
      for (const index of lesson.beats) settle(index, 'miss', video.currentTime, false);
      const maxScore = lesson.beats.length * grades.perfect.points;
      pick('summary').textContent = `本轮得分 ${formatScore(total)} / ${maxScore} · 最佳连击 ${bestCombo}`;
      resultList.replaceChildren(...lesson.beats.map(index => {
        const item = document.createElement('li');
        const name = document.createElement('span');
        const detail = document.createElement('b');
        const { points } = outcomes.get(index);
        name.textContent = forms[index].name;
        detail.textContent = (points > 0 ? '+' : '') + formatScore(points);
        detail.dataset.outcome = scoredCues[index].node.dataset.outcome;
        item.append(name, detail);
        return item;
      }));
    }
    for (const cue of scoredCues) delete cue.node.dataset.near;
    viewport.setAttribute('data-complete', '');
    viewport.scrollLeft = 0;
    state = 'finished';
    const request = epoch;
    const scoreEarned = followOnly ? 0 : Math.max(0, total);
    const completedLesson = lessonIndex;
    const { progress, value: promoted } = await changeWuliState(readProgress(), next => {
      if (!scoreEarned) return false;
      next.power += scoreEarned;
      next.draws += 1;
      if (completedLesson !== next.cleared) return false;
      next.cleared += 1;
      return true;
    });
    if (!active || request !== epoch) return;
    progression = progress;
    cleared = progression.cleared;
    const remaining = Math.max(0, (wuliGates[cleared] ?? 0) - progression.power);
    reward.textContent = scoreEarned
      ? `武力值 +${scoreEarned} · 获得 1 次抽卡${remaining ? ` · 距下一招还差 ${remaining} 武力值` : ''}`
      : '本轮未获得武力值或抽卡。计分挑战获得正分即可通关。';
    reward.hidden = false;
    renderRoadmap();
    renderSettlement(promoted && cleared === lessons.length);
    setBusy(false);
    updateControls();
    showSettlement();
  }

  function keyboard(event) {
    if (!active || host.hidden || state !== 'running' || followOnly || event.defaultPrevented ||
        event.code !== 'Space' || event.metaKey || event.ctrlKey || event.altKey ||
        document.querySelector('dialog[open]') ||
        (!host.contains(event.target) && event.target !== document.body) ||
        (event.target !== tap && event.target.closest?.('button,input,textarea,select,a,[contenteditable]'))) return;
    event.preventDefault();
    if (!event.repeat) hit();
  }

  start.addEventListener('click', begin);
  demoOpen.addEventListener('click', openDemo);
  pick('demo-back').addEventListener('click', () => {
    closeDemo();
    updateControls();
    demoOpen.focus({ preventScroll: true });
  });
  pick('demo-start').addEventListener('click', begin);
  for (const event of ['play', 'pause', 'seeked', 'ended']) demoVideo.addEventListener(event, animateDemo);
  demoVideo.addEventListener('timeupdate', () => {
    if (demoVisible) syncDemo();
  });
  replay.addEventListener('click', begin);
  tap.addEventListener('click', hit);
  lessonButtons.forEach((button, index) => button.addEventListener('click', () => openLesson(index)));
  pick('cardbook').addEventListener('click', () => {
    const collection = pick('collection');
    collection.hidden = !collection.hidden;
    pick('cardbook').setAttribute('aria-expanded', String(!collection.hidden));
  });
  pick('other-cardbook').addEventListener('click', onCardBook);
  pick('draw').addEventListener('click', () => drawCard(pick('draw-result')));
  pick('map-draw').addEventListener('click', () => drawCard(pick('map-draw-result')));
  pick('cards').addEventListener('click', async event => {
    const button = event.target.closest('[data-wuli-equip]');
    if (!button) return;
    const id = button.dataset.wuliEquip;
    const { progress } = await changeWuliState(readProgress(), next => {
      if (next.cards[id]) next.skin = id;
    });
    progression = progress;
    renderResources();
    pick('cards').querySelector(`[data-wuli-equip="${id}"]`)?.focus();
  });
  masterOpen.addEventListener('click', () => {
    if (!active || cleared !== lessons.length) return;
    roadmap.hidden = true;
    player.hidden = false;
    state = 'master';
    renderSettlement();
    updateControls();
    showSettlement();
  });
  pick('back').addEventListener('click', () => showRoadmap(true));
  pick('result-back').addEventListener('click', () => showRoadmap(true));
  pauseButton.addEventListener('click', () => {
    if (state === 'paused') play();
    else pause();
  });
  sound.addEventListener('click', () => {
    video.muted = !video.muted;
    sound.setAttribute('aria-pressed', String(video.muted));
    sound.textContent = video.muted ? '打开声音' : '静音';
    if (state === 'running') (followOnly ? stage : tap).focus({ preventScroll: true });
  });
  mode.addEventListener('click', () => {
    followOnly = !followOnly;
    mode.setAttribute('aria-pressed', String(followOnly));
    feedback.hidden = true;
    updateControls();
    positionCues(video.currentTime);
  });
  video.addEventListener('error', loadFailed);
  video.addEventListener('ended', finish);
  video.addEventListener('seeked', () => {
    if (state === 'running' || state === 'paused') paintFrame(true);
  });
  function refreshEnergy() {
    if (!active) return;
    const next = readWuliState(readProgress());
    if (next.day === progression.day) return;
    progression = next;
    cleared = progression.cleared;
    renderRoadmap();
    updateControls();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pause();
      if (demoVisible) demoVideo.pause();
    }
    if (!document.hidden) refreshEnergy();
    scheduleChapter();
  });
  if (typeof ResizeObserver === 'function') {
    const resize = new ResizeObserver(() => {
      if (!player.hidden) positionCues(video.currentTime);
    });
    resize.observe(viewport);
  }
  window.addEventListener('storage', event => {
    if (event.key !== progressKey && event.key !== wuliProgressKey) return;
    progression = readWuliState(readProgress());
    cleared = progression.cleared;
    renderRoadmap();
    updateControls();
  });

  return {
    enter() {
      if (active) return;
      active = true;
      energyRefresh = setInterval(refreshEnergy, 30000);
      showRoadmap(inJourney);
      if (!inJourney && shouldShowPrologue()) {
        roadmap.hidden = true;
        prologue.hidden = false;
        showChapter();
        updateStoryPlayback();
        pick('chapter-title').focus({ preventScroll: true });
      }
      document.addEventListener('keydown', keyboard);
    },
    leave() {
      if (!active) return;
      active = false;
      clearInterval(energyRefresh);
      clearTimeout(chapterTimer);
      chapterDeadline = 0;
      prologue.hidden = true;
      document.removeEventListener('keydown', keyboard);
      showRoadmap();
    },
  };
}
