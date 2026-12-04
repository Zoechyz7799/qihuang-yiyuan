import { readFormProgress } from './form-progress.mjs';

const journey = document.getElementById('journey');
const section = document.getElementById('movement-record');
const card = section.querySelector('.desk-journey-card');
const total = document.getElementById('desk-break-total');
const status = document.getElementById('desk-card-status');
const cue = document.getElementById('desk-card-cue');
const link = document.getElementById('desk-card-link');
const practice = 'wuli.html?mode=desk';

function renderProgress() {
  const { completedCount, revealed } = readFormProgress();
  total.textContent = '已完成 ' + completedCount + ' 次一分钟跟练';
  card.dataset.revealed = String(revealed);
  cue.hidden = !revealed;
  if (revealed) {
    status.textContent = '已收录';
    link.textContent = '再练这招';
    link.href = practice;
  } else if (completedCount > 0) {
    status.textContent = '已完成练习，招式卡等你翻开。';
    link.textContent = '打开待翻招式卡';
    link.href = practice + '#reward';
  } else {
    status.textContent = '完成一次一分钟跟练，就能翻开这张卡。';
    link.textContent = '去跟练';
    link.href = practice;
  }
}

function followAnchor() {
  if (journey.hidden || location.hash !== '#movement-record') return;
  section.scrollIntoView({ block: 'start' });
  section.focus({ preventScroll: true });
}

renderProgress();
window.addEventListener('pageshow', renderProgress);
window.addEventListener('storage', renderProgress);
window.addEventListener('qimai-diary-change', renderProgress);
window.addEventListener('hashchange', followAnchor);
new MutationObserver(followAnchor).observe(journey, { attributes: true, attributeFilter: ['hidden'] });
followAnchor();
