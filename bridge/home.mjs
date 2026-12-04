import {mountBridge} from './bridge.mjs';
import {mountDiary} from './diary-ui.mjs';
import {getDailyMoves, getDayPillar} from '../atlas/daily.mjs';
import {todayInChina} from '../atlas/season-calendar.mjs';

const byId = id => document.getElementById(id);
const home = byId('zhihuHome');
function dailyTitle() {
  const date = todayInChina();
  return {date, pillar:getDayPillar(date).pillar + '日', moves:getDailyMoves(date).map(move=>move.name[0])};
}
const bridge = mountBridge({
  home, reminder:byId('zhihuReminder'),
  startDaily:()=>window.dispatchEvent(new CustomEvent('qimai-start-daily',{detail:{source:'home'}})),
  imagePaths:{neck:'assets/bridge/neck.webp',back:'assets/bridge/back.webp',afternoon:'assets/bridge/afternoon.webp'},
  getDailyTitle:dailyTitle
});
const hot = document.createElement('a');
hot.className = 'daily-zhihu-hot';
hot.href = 'https://www.zhihu.com/hot';
hot.textContent = '浏览知乎热榜';
hot.target = '_blank';
hot.rel = 'noopener noreferrer';
home.querySelector('.qs-topic').append(hot);

const openDiary = document.createElement('a');
openDiary.href = 'meridians.html#practiceDiary';
openDiary.className = 'diary-shortcut';
openDiary.textContent = '翻开练习日记';
home.querySelector('.qs-practice-row').append(openDiary);

window.addEventListener('qimai-reminder-shown',bridge.refreshReminder);
let resultDiary;
window.addEventListener('qimai-practice-result',event=>{
  const {noteId, noteStored} = event.detail;
  const result = byId('zhihuResult');
  resultDiary?.destroy();
  resultDiary = undefined;
  result.replaceChildren();
  result.hidden = !noteId;
  if (!noteId) return;
  if (noteStored) {
    const url = new URL('meridians.html#practiceDiary', location.href);
    url.searchParams.set('entry', noteId);
    const link = document.createElement('a');
    link.href = url.href;
    link.className = 'text-button';
    link.textContent = '在看山手记查看本次练习';
    result.append(link);
  } else {
    resultDiary = mountDiary(result, {surface:'result', entryId:noteId});
  }
});
document.addEventListener('visibilitychange',()=>{if (!document.hidden) bridge.refreshDaily();});
const kind = byId('practiceKind');
new MutationObserver(()=>{
  if (byId('practice').dataset.daily === 'true') byId('dailyInk').textContent = kind.textContent[0] || '';
}).observe(kind,{childList:true});
