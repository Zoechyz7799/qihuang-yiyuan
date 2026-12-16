import {questions} from './questions.mjs';
// The first-person tips are original copy in 看山's voice.
const scenes = {
  neck: {
    label: '肩颈紧',
    tip: '我一专心，肩膀就悄悄耸起来了。陪我把手从键盘上拿开，让胳膊自然垂一会儿吧。',
  },
  back: {
    label: '腰背累',
    tip: '我总想把这一页看完再起身，可下一页还有下一页。先给书夹个签，陪我站起来走两步吧。',
  },
  afternoon: {
    label: '午后犯困',
    tip: '我刚把同一行字看了三遍。陪我放下鼠标，去窗边看看天色，再决定是动一动，还是歇一会儿。',
  },
};
const selectionKey = 'qimai.desk.scene.v1';

function savedScene() {
  try {
    const key = localStorage.getItem(selectionKey);
    return Object.hasOwn(scenes, key) ? key : 'neck';
  } catch { return 'neck'; }
}

function setTopic(link, selection) {
  const topic = questions.find(question => question.scene === selection) || questions[0];
  link.href = topic.url;
  link.textContent = topic.title;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
}

export function mountReminderStory(reminder, imagePaths) {
  reminder.classList.add('qs-bridge', 'qs-reminder');
  reminder.innerHTML = `<div class="qs-reminder-art"><img alt="" decoding="async"></div>
    <div class="qs-reminder-copy"><p class="qs-kicker"></p><p class="qs-reminder-tip"></p><div class="qs-topic"><span>知乎讨论</span><a></a></div></div>`;
  const image = reminder.querySelector('img');
  const kicker = reminder.querySelector('.qs-kicker');
  const tip = reminder.querySelector('.qs-reminder-tip');
  const topic = reminder.querySelector('a');
  function refreshReminder() {
    const selection = savedScene();
    const scene = scenes[selection];
    reminder.dataset.scene = selection;
    const src = imagePaths[selection];
    if (src && image.getAttribute('src') !== src) image.src = src;
    image.parentElement.hidden = !src;
    kicker.textContent = '看山的工位手记 · ' + scene.label;
    tip.textContent = scene.tip;
    setTopic(topic, selection);
  }
  window.addEventListener('qimai-reminder-shown', refreshReminder);
  window.addEventListener('storage', event => {
    if (event.key === selectionKey || event.key === null) refreshReminder();
  });
  refreshReminder();
}
