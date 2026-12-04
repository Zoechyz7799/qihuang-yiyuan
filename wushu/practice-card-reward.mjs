export function renderPracticeCardReward(host, { lessons, art, progress, freshIds, openAlbum }) {
  const newlyCollected = lessons.flatMap((lesson, index) => freshIds.includes(lesson.id) ? [{
    id: lesson.id,
    name: lesson.name,
    tip: lesson.tip,
    seal: ['壹', '贰', '叁'][index],
    image: art[index],
  }] : []);

  host.hidden = newlyCollected.length === 0;
  host.replaceChildren();
  if (host.hidden) return;

  const { unlocked, total, complete } = progress;
  const cards = [...newlyCollected];
  if (complete) cards.push({
    id: 'complete', name: '三式合集卡', seal: '合', image: art[total],
    tip: lessons.map(lesson => lesson.name).join('、'),
  });

  host.innerHTML = `
    <header class="practice-reward-heading">
      <h2></h2>
      <button type="button" class="button" data-reward-album>打开卡册</button>
    </header>
    <div class="practice-reward-progress">
      <div><span>合成进度</span><strong>已集齐 ${unlocked} / ${total}</strong></div>
      <progress aria-label="合成进度" value="${unlocked}" max="${total}"></progress>
      <div class="practice-reward-steps" aria-hidden="true"></div>
    </div>
    <div class="practice-reward-choices" role="group" aria-label="本次收下的卡片" hidden></div>
    <button class="practice-reward-card" data-reward-flip type="button" aria-pressed="false">
      <span class="practice-reward-flipper">
        <span class="practice-reward-front" aria-hidden="true">
          <img alt="" width="720" height="1080">
          <span class="practice-reward-seal"></span>
          <span class="practice-reward-name"></span>
        </span>
        <span class="practice-reward-back" aria-hidden="true">
          <strong></strong>
          <span class="practice-reward-caption"></span>
          <span id="practiceRewardDetails"></span>
        </span>
      </span>
    </button>
    <p class="practice-reward-hint">点卡面翻到背面</p>`;

  const heading = host.querySelector('h2');
  heading.textContent = complete ? '三式集齐，合成成功' : `收下招式卡 · ${unlocked} / ${total}`;
  const choices = host.querySelector('.practice-reward-choices');
  const steps = host.querySelector('.practice-reward-steps');
  for (let index = 0; index < total; index++) {
    const segment = document.createElement('span');
    segment.classList.toggle('is-lit', index < unlocked);
    steps.append(segment);
  }

  const flip = host.querySelector('[data-reward-flip]');
  const front = host.querySelector('.practice-reward-front');
  const back = host.querySelector('.practice-reward-back');
  const hint = host.querySelector('.practice-reward-hint');
  let current;

  function showSide(flipped) {
    flip.setAttribute('aria-pressed', String(flipped));
    if (flipped) flip.setAttribute('aria-describedby', 'practiceRewardDetails');
    else flip.removeAttribute('aria-describedby');
    hint.textContent = flipped ? '再点一次回到卡面' : '点卡面翻到背面';
  }

  function selectCard(card) {
    current = card;
    for (const choice of choices.children) choice.setAttribute('aria-pressed', String(choice.dataset.rewardCard === card.id));
    showSide(false);
    flip.classList.toggle('is-master', card.id === 'complete');
    flip.setAttribute('aria-label', `翻开${card.name}`);
    front.querySelector('img').src = card.image;
    front.querySelector('.practice-reward-seal').textContent = card.seal;
    front.querySelector('.practice-reward-name').textContent = card.name;
    back.querySelector('strong').textContent = card.name;
    back.querySelector('.practice-reward-caption').textContent = card.id === 'complete' ? '已收集的招式' : '动作要领';
    back.querySelector('#practiceRewardDetails').textContent = card.tip;
  }

  choices.hidden = cards.length < 2;
  if (!choices.hidden) {
    for (const card of cards) {
      const choice = document.createElement('button');
      choice.className = 'button';
      choice.type = 'button';
      choice.dataset.rewardCard = card.id;
      choice.textContent = card.name;
      choice.addEventListener('click', () => selectCard(card));
      choices.append(choice);
    }
  }

  flip.addEventListener('click', () => showSide(flip.getAttribute('aria-pressed') !== 'true'));
  host.querySelector('[data-reward-album]').addEventListener('click', () => openAlbum(current.id));
  selectCard(cards.at(-1));
}
