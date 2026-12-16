const courseTitles = { seated: '一椅松风', standing: '站姿易筋经' };

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function action(text, className, click) {
  const node = element('button', className, text);
  node.type = 'button';
  node.addEventListener('click', click);
  return node;
}

function illustration(src, lesson) {
  if (src) {
    const image = new Image(720, 1080);
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    image.src = src;
    return image;
  }
  const canvas = document.createElement('canvas');
  canvas.dataset.posePreview = lesson.id;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `${lesson.name}动作示意`);
  return canvas;
}

export function mountJourneyTraining(host, { lessonsByMode, cardArt, onPractice, onDetails, onMaster, onOpen }) {
  host.classList.add('journey-training');
  let isOpen = false;
  const panel = element('div', 'journey-book-panel');
  panel.id = `${host.id || 'journey-training'}-pages`;
  const paper = element('div', 'journey-book-paper');
  const sheet = element('div', 'journey-book-sheet');
  paper.append(sheet);
  panel.append(paper);

  const toggle = action('', 'journey-book-toggle', () => setOpen(!isOpen));
  toggle.setAttribute('aria-controls', panel.id);
  const model = element('span', 'journey-book-model');
  model.setAttribute('aria-hidden', 'true');
  model.innerHTML = `
    <span class="journey-book-pages"></span>
    <span class="journey-book-cover">
      <span class="journey-book-face">
        <svg class="icon" focusable="false"><use href="#i-book"></use></svg>
      </span>
      <span class="journey-book-lining"></span>
    </span>`;
  const label = element('span', 'journey-book-label');
  const labelTitle = element('strong', '', '招式卡册');
  const labelAction = element('span', 'journey-book-action');
  label.append(labelTitle, labelAction);
  const chevron = element('span', 'journey-book-chevron');
  chevron.setAttribute('aria-hidden', 'true');
  toggle.append(model, label, chevron);
  host.replaceChildren(toggle, panel);
  setOpen(false, false);

  function setOpen(next, animate = true) {
    if (!next && panel.contains(document.activeElement)) toggle.focus({ preventScroll: true });
    isOpen = next;
    host.toggleAttribute('data-book-instant', !animate);
    host.classList.toggle('is-open', isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
    panel.inert = !isOpen;
    panel.setAttribute('aria-hidden', String(!isOpen));
    labelAction.textContent = isOpen ? '合上卡册' : '翻开卡册';
    if (isOpen && onOpen) requestAnimationFrame(() => { if (isOpen) onOpen(); });
  }

  function lessonTile({ lesson, record, index }, course) {
    const article = element('article', 'journey-training-card');
    article.dataset.journeyLesson = lesson.id;
    const cover = element('div', 'journey-training-art');
    cover.append(illustration(index < 3 ? cardArt[index] : null, lesson));

    const body = element('div', 'journey-training-caption');
    const controls = element('div', 'journey-training-actions');
    const detail = action('看要领', 'text-button', () => onDetails(lesson, course));
    detail.dataset.journeyDetail = lesson.id;
    detail.setAttribute('aria-label', `查看${lesson.name}要领`);
    const replay = action('再练这式', 'button', () => onPractice(lesson, course));
    replay.dataset.journeyReplay = lesson.id;
    replay.setAttribute('aria-label', `再练${lesson.name}`);
    controls.append(replay, detail);
    body.append(element('h4', '', lesson.name), element('p', '', `已练 ${record.count} 次`), controls);
    article.append(cover, body);
    return article;
  }

  function masterTile(course) {
    const article = element('article', 'journey-training-card journey-training-master');
    article.dataset.journeyMaster = course;
    const cover = element('div', 'journey-training-art');
    cover.append(illustration(cardArt[3]));

    const body = element('div', 'journey-training-caption');
    const controls = element('div', 'journey-training-actions');
    const detail = action('查看合集', 'button', () => onMaster(course));
    detail.setAttribute('aria-label', `查看${courseTitles[course]}三式合集卡`);
    controls.append(detail);
    body.append(element('h4', '', '三式合集卡'), element('p', '', '前三式已合成'), controls);
    article.append(cover, body);
    return article;
  }

  function render(cards = {}) {
    const content = document.createDocumentFragment();
    for (const [course, lessons] of Object.entries(lessonsByMode)) {
      const owned = lessons.flatMap((lesson, index) => {
        const record = Object.hasOwn(cards, lesson.id) ? cards[lesson.id] : null;
        return record?.count > 0 ? [{ lesson, record, index }] : [];
      });
      if (!owned.length) continue;

      const section = element('section', 'journey-training-group');
      const heading = element('h3', '', courseTitles[course]);
      heading.id = `journey-training-${course}`;
      section.setAttribute('aria-labelledby', heading.id);
      const grid = element('div', 'journey-training-grid');
      const tiles = owned.map(entry => lessonTile(entry, course));
      if (owned.filter(entry => entry.index < 3).length === 3) tiles.splice(3, 0, masterTile(course));
      grid.append(...tiles);
      section.append(heading, grid);
      content.append(section);
    }

    if (!content.childElementCount) {
      const empty = element('div', 'journey-training-empty');
      const link = element('a', 'button primary', '去今日练习');
      link.href = './#choosePractice';
      link.dataset.page = 'home';
      empty.append(element('p', '', '完成第一式后，你的招式卡会出现在这里。'), link);
      content.append(empty);
    }

    sheet.replaceChildren(content);
  }

  return {
    render,
    open: () => setOpen(true, false),
    close: () => setOpen(false, false),
  };
}
