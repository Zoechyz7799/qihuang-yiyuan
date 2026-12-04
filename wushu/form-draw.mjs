const groups = [
  {
    id: 'taiji', name: '太极拳 · 开合收', label: '武力全开可跟练',
    cards: [
      ['taiji-open', '开势', 'Opening Form', 'assets/wuli/draw/taiji-open.jpg', '和看山一起开步展臂，听第一记笛声进入节奏。'],
      ['taiji-join', '合掌', 'Gather the Palms', 'assets/wuli/draw/join.jpg', '开合收的第二式。双掌收回胸前，在到位的一拍轻轻合拢。'],
      ['taiji-close', '收势', 'Closing Form', 'assets/wuli/draw/taiji-close.jpg', '开合收的最后一式。双掌缓缓落下，脚步收稳。'],
    ],
  },
  {
    id: 'animals', name: '健身气功 · 五禽戏', label: '功法赏读',
    cards: [
      ['animals-tiger', '虎举', 'Tiger Lift', 'assets/wuli/draw/animals-tiger.jpg', '五禽戏的第一式，取虎的舒展与神采。'],
      ['animals-bear', '熊运', 'Bear Circles', 'assets/wuli/draw/animals-bear.jpg', '五禽戏的第五式，取熊行的沉稳与从容。'],
      ['animals-bird', '鸟飞', 'Bird Flight', 'assets/wuli/draw/animals-bird.jpg', '五禽戏的第十式，取鸟展翼的轻盈。'],
    ],
    source: 'https://www.sport.gov.cn/n20001280/n20001265/n20067611/c20106593/content.html',
    sourceName: '国家体育总局 · 五禽戏定式',
  },
  {
    id: 'sword', name: '三十二式太极剑', label: '套路赏读',
    cards: [
      ['sword-open', '起势', 'Opening Form', 'assets/wuli/draw/sword.jpg', '剑套路的开篇，衔接预备与第一式。'],
      ['sword-dot', '并步点剑', 'First Form · Dian Jian', 'assets/wuli/draw/sword-dot.jpg', '三十二式太极剑的第一式，在起势之后出现。'],
      ['sword-close', '收势', 'Closing Form', 'assets/wuli/draw/sword-close.jpg', '一套演练的尾声，从连贯的节奏回到平静。'],
    ],
    source: 'https://tyb.shutcm.edu.cn/2019/0222/c2138a95343/page.htm',
    sourceName: '上海中医药大学 · 课程出处',
  },
];
const pool = groups.flatMap(group => group.cards.map(([id, name, english, art, detail], index) => ({
  id, name, english, art, detail, group, seal: ['壹','贰','叁'][index],
})));
const ids = new Set(pool.map(card => card.id));

function readDeck(state) {
  const saved = state?.formDraw;
  const collected = Array.isArray(saved?.collected)
    ? [...new Set(saved.collected.filter(id => ids.has(id)))] : [];
  const savedDraws = Number.isSafeInteger(saved?.draws) && saved.draws >= 0 ? saved.draws : 1;
  return { collected, draws: Math.min(savedDraws, pool.length - collected.length) };
}

export function awardFormDraw(state) {
  const deck = readDeck(state);
  if (deck.draws >= pool.length - deck.collected.length) return false;
  deck.draws += 1;
  state.formDraw = deck;
  return true;
}

function drawForm(state) {
  const deck = readDeck(state);
  if (deck.draws === 0) return null;
  const remaining = pool.filter(card => !deck.collected.includes(card.id));
  const card = remaining[Math.floor(Math.random() * remaining.length)];
  deck.collected.push(card.id);
  deck.draws -= 1;
  state.formDraw = deck;
  return card.id;
}

function cardHTML(card, owned, detail) {
  const action = !owned ? '<p>待抽取</p>' : detail
    ? '<p>' + card.detail + '</p>' + (card.group.source
      ? '<a href="' + card.group.source + '" target="_blank" rel="noopener noreferrer">' + card.group.sourceName + '</a>' : '')
    : '<button type="button" class="text-button" data-form-detail="' + card.id + '">查看卡面</button>';
  return '<article class="form-draw-card' + (owned ? '' : ' is-locked') + '" data-form-card="' + card.id + '" data-form-family="' + card.group.id + '">' +
    '<div class="form-draw-art"><img src="' + card.art + '" alt="" loading="' + (detail ? 'eager' : 'lazy') + '" decoding="async">' +
    '<span class="form-draw-seal" aria-hidden="true">' + card.seal + '</span></div>' +
    '<div class="form-draw-card-copy">' + (detail ? '<small>' + card.group.name + ' · ' + card.group.label + '</small>' : '') +
    '<h3>' + card.name + '</h3>' +
    '<p lang="en">' + card.english + '</p>' + action + '</div></article>';
}

export function mountFormDraw({ host, resultButton, getState, transact, onOpen, onClose, onWuli, canVisit }) {
  host.innerHTML = `
    <div class="form-draw-stack" aria-hidden="true"><span></span><span></span><span></span></div>
    <div class="form-draw-copy"><h2 id="practiceDrawTitle">武力全开 · 招式卡</h2><p data-form-strip-status></p></div>
    <div class="form-draw-actions">
      <button type="button" class="button" data-form-book>卡册</button>
      <button type="button" class="button primary" data-form-start>抽一张</button>
    </div>`;
  const dialog = document.createElement('dialog');
  dialog.id = 'formDrawDialog';
  dialog.className = 'dialog form-draw-dialog';
  dialog.setAttribute('aria-labelledby', 'formDrawTitle');
  dialog.innerHTML = `
    <button type="button" class="dialog-close" aria-label="关闭招式卡册" data-form-close>×</button>
    <header><h2 id="formDrawTitle" tabindex="-1">招式卡册</h2><p role="status" data-form-status></p></header>
    <div class="form-draw-reveal" data-form-reveal hidden></div>
    <div class="form-draw-album" data-form-album hidden></div>
    <div class="form-draw-deck" data-form-deck hidden>
      <span class="form-draw-stack" aria-hidden="true"><span></span><span></span><span></span></span>
      <p>从未收集的招式里随机抽取。首张可直接抽，练完一套坐姿或站姿课程可再抽一张。</p>
    </div>
    <footer class="form-draw-actions">
      <button type="button" class="button" data-form-view-album>打开卡册</button>
      <button type="button" class="button" data-form-visit hidden>去武力全开跟练</button>
      <button type="button" class="button primary" data-form-confirm>翻开一张</button>
    </footer>`;
  document.body.append(dialog);

  const find = name => dialog.querySelector('[data-form-' + name + ']');
  const stripStatus = host.querySelector('[data-form-strip-status]');
  const start = host.querySelector('[data-form-start]');
  const status = find('status');
  const title = dialog.querySelector('h2');
  const album = find('album');
  const reveal = find('reveal');
  const deckFace = find('deck');
  const confirm = find('confirm');
  const viewAlbum = find('view-album');
  const visit = find('visit');
  let pending = false;
  let mode = 'album';
  let selected = null;
  let albumSignature = null;

  function availability(deck) {
    return deck.collected.length === pool.length ? '已集齐全部招式' :
      `已收集 ${deck.collected.length} / ${pool.length} 张 · 可抽 ${deck.draws} 次`;
  }

  function refresh() {
    const deck = readDeck(getState());
    stripStatus.textContent = availability(deck);
    start.disabled = deck.draws === 0;
    resultButton.disabled = deck.draws === 0;
    if (!dialog.open) return;
    if (mode === 'album' && deck.collected.join() !== albumSignature) {
      albumSignature = deck.collected.join();
      const focused = document.activeElement?.dataset.formDetail;
      album.innerHTML = groups.map(group => '<section class="form-draw-group"><h3>' + group.name + '<small>' + group.label + '</small></h3>' +
        '<div class="form-draw-grid">' + pool.filter(card => card.group === group)
          .map(card => cardHTML(card, deck.collected.includes(card.id), false)).join('') + '</div></section>').join('');
      if (focused) album.querySelector('[data-form-detail="' + focused + '"]')?.focus({ preventScroll: true });
    }
    status.textContent = availability(deck) + (deck.draws === 0 && deck.collected.length < pool.length
      ? ' · 练完一套跟练后可再抽' : '');
    confirm.hidden = mode === 'detail';
    confirm.disabled = pending || deck.draws === 0;
    confirm.textContent = mode === 'album' ? '抽一张' : mode === 'reveal' ? '再抽一张' : '翻开一张';
    viewAlbum.hidden = mode === 'album';
    visit.hidden = !canVisit() || selected?.group.id !== 'taiji';
  }

  function show(next, card) {
    mode = next;
    selected = card;
    title.textContent = next === 'reveal' ? '抽到了「' + card.name + '」' :
      next === 'detail' ? '招式卡面' : next === 'draw' ? '抽一张招式卡' : '招式卡册';
    album.hidden = next !== 'album';
    reveal.hidden = !card;
    deckFace.hidden = next !== 'draw';
    if (card) reveal.innerHTML = cardHTML(card, true, true);
    dialog.scrollTop = 0;
    refresh();
    title.focus({ preventScroll: true });
  }

  function open(next = 'album') {
    if (dialog.open || pending || onOpen() === false) return;
    dialog.showModal();
    show(next);
  }

  async function flip() {
    pending = true;
    refresh();
    try {
      const id = await transact(drawForm);
      if (!dialog.open) return;
      if (id) show('reveal', pool.find(card => card.id === id));
      else refresh();
    } catch {
      if (dialog.open) status.textContent = '暂时无法保存，请再试一次。';
    } finally {
      pending = false;
      confirm.disabled = readDeck(getState()).draws === 0;
    }
  }

  start.addEventListener('click', () => open('draw'));
  host.querySelector('[data-form-book]').addEventListener('click', () => open());
  resultButton.addEventListener('click', () => open('draw'));
  find('close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', onClose);
  viewAlbum.addEventListener('click', () => show('album'));
  album.addEventListener('click', event => {
    const id = event.target.closest('[data-form-detail]')?.dataset.formDetail;
    if (id && readDeck(getState()).collected.includes(id)) show('detail', pool.find(card => card.id === id));
  });
  confirm.addEventListener('click', () => {
    if (mode === 'album') show('draw');
    else if (!pending) flip();
  });
  visit.addEventListener('click', () => {
    dialog.close();
    onWuli();
  });
  return { open, refresh };
}
