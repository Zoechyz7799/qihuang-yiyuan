import { getSeasonReading, todayInChina } from './season-calendar.mjs';
import { savePractice } from '../practice-diary.mjs';

const moves = {
  水: ['坐姿松肩', '坐稳，双脚着地。轻轻抬肩，再慢慢放下，按自己的节奏重复。'],
  木: ['坐姿侧伸', '坐稳，一手扶椅，另一手轻抬向侧上方延伸，再换边。'],
  火: ['坐姿开胸', '双肘弯曲，轻轻向两侧打开，再回到身前。'],
  土: ['腹式呼吸', '坐稳，双手轻放腹部，观察自然呼吸时腹部的起伏。'],
  金: ['展肩舒背', '坐稳，轻轻向后展肩，再放松。'],
};

function openPractice() {
  const day = todayInChina();
  const {term, season} = getSeasonReading(day);
  const element = ['小暑', '大暑'].includes(term.name) ? '土' : season.element;
  const [name, instructions] = moves[element];
  const id = crypto.randomUUID();
  const startedAt = new Date().toISOString();
  let revision = 0;
  const dialog = document.getElementById('seasonPracticeDialog');
  const finish = document.getElementById('seasonPracticeFinish');
  const countdown = document.getElementById('seasonPracticeTimer');
  const output = countdown.querySelector('output');
  const status = document.getElementById('seasonPracticeStatus');
  const log = document.getElementById('seasonPracticeLog');
  const back = document.getElementById('seasonPracticeReturn');
  document.getElementById('seasonPracticeTerm').textContent = term.name + ' · 60 秒跟练';
  document.getElementById('seasonPracticeTitle').textContent = name;
  document.getElementById('seasonPracticeInstructions').textContent = instructions + ' 动作保持在舒适范围内。';

  function say(message) {
    status.textContent = message;
    status.hidden = false;
  }

  finish.addEventListener('click', () => {
    if (finish.disabled) return;
    finish.disabled = true;
    if (todayInChina() !== day) {
      say('日期已更新，请返回山间旅程，开始今天的跟练。');
      back.hidden = false;
      return;
    }
    const saved = savePractice({
      id, revision: ++revision, startedAt, endedAt: new Date().toISOString(), date: day,
      kind: 'single', mode: 'seated', method: 'free', title: name, seconds: 60,
      moves: [{id: 'season-' + element, name, status: 'followed'}],
      status: 'complete', points: 0, coins: 0, courseKey: 'single/seated/free/season-' + element,
    });
    if (!saved) {
      say('浏览器无法保存，请检查本地存储后重试。');
      finish.disabled = false;
      return;
    }
    say('练习已记入累计时长。每满 60 分钟，解锁下一枚脚印。');
    countdown.hidden = true;
    finish.hidden = true;
    log.hidden = false;
    back.hidden = false;
    document.getElementById('seasonPracticeClose').textContent = '关闭';
    back.focus();
  });
  log.addEventListener('click', () => {
    dialog.close();
    document.getElementById('vRecord')?.click();
  });
  dialog.showModal();

  const start = performance.now();
  const timer = setInterval(() => {
    const remaining = Math.max(0, 60 - Math.floor((performance.now() - start) / 1000));
    output.value = remaining;
    if (!remaining) {
      clearInterval(timer);
      finish.disabled = todayInChina() !== day;
      if (finish.disabled) {
        say('日期已更新，请返回山间旅程，开始今天的跟练。');
        back.hidden = false;
      }
    }
  }, 200);
  dialog.addEventListener('close', () => clearInterval(timer), {once: true});
}

const launch = new URL(location.href);
if (launch.searchParams.get('practice') === 'season') {
  launch.searchParams.delete('practice');
  if (launch.hash === '#seasonJourney') launch.hash = '';
  history.replaceState(history.state, '', launch);
  openPractice();
}
