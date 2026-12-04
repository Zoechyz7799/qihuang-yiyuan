const labels = { seated: '一椅松风', standing: '易筋经 · 基础三势' };
const numerals = ['壹', '贰', '叁'];
export const practiceCardArt = ['one', 'two', 'three', 'master'].map(name => `assets/workbuddy/cards/${name}.png`);

function deckStatus(deck) {
  const total = deck.length;
  const unlocked = deck.filter(card => card.unlocked).length;
  return { unlocked, total, complete: total > 0 && unlocked === total, next: deck.find(card => !card.unlocked)?.lesson || null };
}

export function createPracticeCards({ getState, sets, onPractice }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'dialog practice-cardbook';
  dialog.setAttribute('aria-labelledby', 'practiceCardbookTitle');
  dialog.innerHTML = `
    <button class="dialog-close" type="button" aria-label="关闭招式卡册">×</button>
    <h2 id="practiceCardbookTitle" tabindex="-1">招式卡册</h2>
    <div class="practice-cardbook-modes" role="group" aria-label="卡册课程">
      <button class="button" type="button" data-card-mode="seated">一椅松风</button>
      <button class="button" type="button" data-card-mode="standing">易筋经 · 基础三势</button>
    </div>
    <p class="practice-cardbook-progress" role="status"></p>
    <div class="practice-cardbook-grid"></div>
    <section class="practice-cardbook-detail" id="practiceCardbookDetail" aria-labelledby="practiceCardbookDetailTitle" hidden>
      <div>
        <h3 id="practiceCardbookDetailTitle"></h3>
        <p></p>
        <button class="button" type="button" data-practice-card>练这一式</button>
      </div>
      <canvas width="180" height="160" aria-hidden="true" hidden></canvas>
    </section>
    <div class="practice-cardbook-actions">
      <button class="button primary" type="button" data-practice-next>练下一张卡</button>
    </div>`;
  document.body.append(dialog);

  const title = dialog.querySelector('h2');
  const progress = dialog.querySelector('.practice-cardbook-progress');
  const grid = dialog.querySelector('.practice-cardbook-grid');
  const detail = dialog.querySelector('.practice-cardbook-detail');
  const detailTitle = detail.querySelector('h3');
  const detailText = detail.querySelector('p');
  const detailPractice = detail.querySelector('[data-practice-card]');
  const detailPose = detail.querySelector('canvas');
  const nextPractice = dialog.querySelector('[data-practice-next]');
  let mode = 'seated';
  let selection = null;
  let opener = null;
  let replaying = false;
  let freshIds = new Set();
  let inline = null;

  function readDeck(cardMode = mode) {
    const records = getState()?.cards || {};
    return (sets[cardMode] || []).map(lesson => ({
      lesson,
      unlocked: Object.hasOwn(records, lesson.id) && records[lesson.id]?.count > 0,
    }));
  }

  const status = (cardMode = mode) => deckStatus(readDeck(cardMode));

  function showDetail(deck, complete) {
    const card = deck.find(entry => entry.lesson.id === selection);
    const collection = selection === 'complete' && complete;
    detail.hidden = !card && !collection;
    if (detail.hidden) return;

    detailTitle.textContent = collection ? labels[mode] + ' · 合集' : card.lesson.name;
    detailText.textContent = collection ? deck.map(entry => entry.lesson.name).join('、') : card.lesson.tip;
    detailPractice.hidden = !card;
    detailPractice.textContent = card?.unlocked ? '再练这一式' : '练这一式';
    detailPose.hidden = !card?.unlocked;
    if (detailPose.hidden) return;

    const data = window.QimaiData;
    const avatar = window.QimaiCompanion;
    const step = card.lesson.steps.find(item => !['rest', 'close', 'prayer'].includes(item.pose))
      || card.lesson.steps.find(item => item.pose === 'prayer') || card.lesson.steps[1];
    const points = data?.poses[step?.pose];
    if (!avatar || !points) {
      detailPose.hidden = true;
      return;
    }
    const seated = mode === 'seated';
    avatar.draw(detailPose, avatar.interpolate(data.poses.rest, points, 1, seated), {}, {
      seated, preview: true, instant: true, pose: step.pose, handPose: data.handPoses?.[step.pose],
    });
  }

  function tile({ id, order, name, label, unlocked, art, selected, detailId, animate }) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'practice-cardbook-tile';
    button.dataset.cardId = id;
    button.classList.toggle('is-unlocked', unlocked);
    button.classList.toggle('is-master', id === 'complete');
    button.classList.toggle('is-new', animate && freshIds.has(id) && unlocked);
    if (detailId) {
      button.setAttribute('aria-expanded', String(selected));
      button.setAttribute('aria-controls', detailId);
    } else {
      button.setAttribute('data-inline-card', '');
      if (!unlocked && id !== 'complete') button.setAttribute('aria-pressed', String(selected));
    }
    const picture = document.createElement('span');
    picture.className = 'practice-cardbook-art';
    const image = document.createElement('img');
    image.src = art;
    image.alt = '';
    image.width = 720;
    image.height = 1080;
    image.loading = 'lazy';
    image.decoding = 'async';
    const mark = document.createElement('span');
    mark.className = 'practice-cardbook-mark';
    mark.textContent = order;
    mark.setAttribute('aria-hidden', 'true');
    picture.append(image, mark);
    const heading = document.createElement('strong');
    heading.textContent = name;
    const caption = document.createElement('span');
    caption.className = 'practice-cardbook-caption';
    caption.textContent = label;
    button.append(picture, heading, caption);
    return button;
  }

  function buildTiles(deck, complete, { selected, detailId, animate = false }) {
    const cards = deck.map(({ lesson, unlocked }, index) => tile({
      id: lesson.id,
      order: numerals[index],
      name: lesson.name,
      label: unlocked ? '翻开招式卡' : detailId ? '完成此式后点亮' : '待点亮 · 选练这式',
      unlocked,
      art: practiceCardArt[index],
      selected: selected === lesson.id,
      detailId,
      animate,
    }));
    const master = tile({
      id: 'complete',
      order: '合',
      name: '合集卡',
      label: complete ? '查看合集' : `集齐 ${deck.length} 式后合成`,
      unlocked: complete,
      art: practiceCardArt[3],
      selected: selected === 'complete',
      detailId,
    });
    master.disabled = !complete;
    return [...cards, master];
  }

  function refresh(animate = false) {
    const deck = readDeck();
    const { unlocked, total, complete, next } = deckStatus(deck);
    const completedNow = deck.filter(entry => entry.unlocked && freshIds.has(entry.lesson.id));
    const activeId = dialog.contains(document.activeElement) ? document.activeElement.dataset.cardId : null;
    progress.textContent = `已点亮 ${unlocked} / ${total} 式。` + (complete
      ? '三式已合成合集卡。'
      : completedNow.length ? `刚点亮${completedNow.map(entry => entry.lesson.name).join('、')}。` : '练完对应招式即可翻卡。');
    for (const button of dialog.querySelectorAll('[data-card-mode]')) {
      button.setAttribute('aria-pressed', String(mode === button.dataset.cardMode));
    }
    grid.replaceChildren(...buildTiles(deck, complete, { selected: selection, detailId: detail.id, animate }));
    nextPractice.hidden = !next;
    showDetail(deck, complete);
    if (activeId) Array.from(grid.children).find(button => button.dataset.cardId === activeId)?.focus();
  }

  function open(cardMode, { freshIds: ids = [], selectedId = null } = {}) {
    if (Object.hasOwn(sets, cardMode)) mode = cardMode;
    selection = selectedId;
    freshIds = new Set(ids);
    refresh(true);
    if (!dialog.open) {
      opener = document.activeElement;
      dialog.showModal();
    }
    title.focus({ preventScroll: true });
  }

  function practice(lesson) {
    if (!lesson) return;
    replaying = true;
    dialog.close();
    onPractice(lesson, mode);
  }

  function refreshInline() {
    if (!inline) return;
    const cardMode = inline.getMode();
    const deck = readDeck(cardMode);
    const { unlocked, total, complete, next } = deckStatus(deck);
    const signature = [cardMode, ...deck.map(card => card.unlocked)].join('/');
    if (inline.signature === signature) return;
    inline.signature = signature;
    inline.selectedId = null;
    inline.heading.textContent = labels[cardMode] + ' · 招式卡册';
    inline.count.textContent = `已收集 ${unlocked} / ${total}`;
    inline.bar.max = total || 1;
    inline.bar.value = unlocked;
    inline.next.hidden = !next;
    inline.grid.replaceChildren(...buildTiles(deck, complete, {}));
    selectInline(null);
  }

  function selectInline(lesson) {
    inline.selectedId = lesson?.id || null;
    inline.selection.textContent = lesson ? `已选 ${lesson.name}` : '';
    inline.start.hidden = !lesson;
    inline.next.hidden = !!lesson || !status(inline.getMode()).next;
    for (const card of inline.grid.querySelectorAll('[aria-pressed]')) {
      card.setAttribute('aria-pressed', String(card.dataset.cardId === inline.selectedId));
    }
  }

  function mountInline(host, getMode) {
    if (!host) return;
    host.classList.add('practice-inline-deck');
    host.setAttribute('aria-labelledby', 'inlinePracticeAlbumTitle');
    host.innerHTML = `
      <header class="practice-inline-deck-heading">
        <div><h3 id="inlinePracticeAlbumTitle"></h3><p data-inline-count role="status"></p></div>
        <button type="button" class="button" data-inline-open>打开卡册</button>
      </header>
      <div class="practice-inline-ink"><span>墨气</span><progress aria-label="招式卡收集进度"></progress></div>
      <p class="practice-inline-rule">完成对应招式即可点亮卡片，集齐三张自动合成。</p>
      <div class="practice-inline-actions">
        <button type="button" class="button" data-inline-next>去解锁下一张</button>
        <button type="button" class="button" data-inline-start hidden>开始练这式</button>
        <span data-inline-selection role="status"></span>
      </div>
      <div class="practice-cardbook-grid" data-inline-grid></div>`;
    const get = selector => host.querySelector(selector);
    inline = {
      getMode,
      heading: get('#inlinePracticeAlbumTitle'),
      count: get('[data-inline-count]'),
      bar: get('progress'),
      next: get('[data-inline-next]'),
      start: get('[data-inline-start]'),
      selection: get('[data-inline-selection]'),
      grid: get('[data-inline-grid]'),
    };
    get('[data-inline-open]').addEventListener('click', () => open(getMode()));
    inline.next.addEventListener('click', () => {
      const next = status(getMode()).next;
      if (next) onPractice(next, getMode());
    });
    inline.start.addEventListener('click', () => {
      const lesson = sets[getMode()].find(item => item.id === inline.selectedId);
      if (lesson) onPractice(lesson, getMode());
    });
    inline.grid.addEventListener('click', event => {
      const tile = event.target.closest('[data-inline-card]');
      if (!tile) return;
      const cardMode = getMode();
      const id = tile.dataset.cardId;
      if (id === 'complete' || tile.classList.contains('is-unlocked')) {
        open(cardMode, { selectedId: id });
      } else {
        const lesson = sets[cardMode].find(item => item.id === id);
        selectInline(inline.selectedId === id ? null : lesson);
        if (inline.selectedId) inline.start.focus();
      }
    });
    refreshInline();
  }

  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (!replaying && opener instanceof HTMLElement && opener.getClientRects().length) opener.focus();
    opener = null;
    replaying = false;
  });
  dialog.querySelector('.practice-cardbook-modes').addEventListener('click', event => {
    const button = event.target.closest('[data-card-mode]');
    if (!button || button.dataset.cardMode === mode) return;
    mode = button.dataset.cardMode;
    selection = null;
    freshIds.clear();
    refresh();
  });
  grid.addEventListener('click', event => {
    const button = event.target.closest('[data-card-id]');
    if (!button) return;
    selection = selection === button.dataset.cardId ? null : button.dataset.cardId;
    refresh();
  });
  detailPractice.addEventListener('click', () => practice(sets[mode].find(lesson => lesson.id === selection)));
  nextPractice.addEventListener('click', () => practice(status().next));

  return { open, status, refresh, mountInline, refreshInline };
}
