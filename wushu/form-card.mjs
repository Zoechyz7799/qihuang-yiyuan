function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// Rebuilding an already-open card, for example on a language change, keeps it open
// without replaying the reveal animation or stealing focus.
export function renderFormCard(root, {move, english, revealed, onReveal, onReplay}) {
  const t = (zh, en) => english ? en : zh;
  const oldCover = root.querySelector('.form-card-cover');
  const restoreFocus = oldCover?.contains(document.activeElement);
  root.classList.add('form-card-slot');

  if (!revealed) {
    const cover = element('button', 'form-card-cover');
    cover.type = 'button';
    cover.append(
      element('span', 'form-card-seal', '合'),
      element('span', 'form-card-cover-label', move.name[english ? 1 : 0] + t(' · 已完成', ' · Complete')),
      element('strong', 'form-card-cover-action', t('翻开招式卡', 'Reveal movement card'))
    );
    cover.firstElementChild.lang = 'zh-CN';
    cover.firstElementChild.setAttribute('aria-hidden', 'true');
    cover.addEventListener('click', onReveal);
    root.replaceChildren(cover);
    return null;
  }

  const card = element('article', oldCover ? 'form-card form-card-opening' : 'form-card');
  const art = element('div', 'form-card-art');
  const canvas = element('canvas', 'form-card-portrait');
  canvas.setAttribute('aria-hidden', 'true');
  art.append(canvas);
  const body = element('div', 'form-card-body');
  const title = element('h3', 'form-card-title', move.name[english ? 1 : 0]);
  title.tabIndex = -1;
  const secondName = element('p', 'form-card-name', move.name[english ? 0 : 1]);
  secondName.lang = t('en', 'zh-CN');
  const source = element('a', 'form-card-source', t('动作出处 · 易筋经', 'Source · Yijinjing'));
  source.href = move.source;
  const actions = element('div', 'form-card-actions');
  const replay = element('button', 'form-card-replay', t('再练这招', 'Practice this move again'));
  replay.type = 'button';
  replay.addEventListener('click', onReplay);
  const journey = element('a', 'form-card-journey', t('去我的旅程', 'View my journey'));
  journey.href = './?page=journey#movement-record';
  actions.append(replay, journey);
  body.append(title, secondName, element('p', 'form-card-cue', move.cue[english ? 1 : 0]), source, actions);
  card.append(art, body);
  root.replaceChildren(card);
  if (restoreFocus) title.focus({preventScroll: true});
  return canvas;
}
