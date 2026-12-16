import {mountReminderStory} from './bridge.mjs?v=reminder-story';
import {mountDiary} from './diary-ui.mjs?v=practice-tools';
import {mountZhihuAfterPractice} from './zhihu-bridge.mjs?v=zhihu-profile-1';

mountZhihuAfterPractice();
const byId = id => document.getElementById(id);
mountReminderStory(byId('zhihuReminder'), {
  neck: 'assets/bridge/neck.webp',
  back: 'assets/bridge/back.webp',
  afternoon: 'assets/bridge/afternoon.webp'
});
let resultDiary;
window.addEventListener('qimai-practice-result',event=>{
  const {noteId, noteStored, daily} = event.detail;
  const result = byId('zhihuResult');
  resultDiary?.destroy();
  resultDiary = undefined;
  result.replaceChildren();
  result.hidden = !noteId || (daily && noteStored);
  if (result.hidden) return;
  if (noteStored) {
    const url = new URL('meridians.html#practiceDiary', location.href);
    url.searchParams.set('entry', noteId);
    const link = document.createElement('a');
    link.href = url.href;
    link.className = 'text-button';
    link.textContent = '查看本次运动记录';
    result.append(link);
  } else {
    resultDiary = mountDiary(result, {surface:'result', entryId:noteId});
  }
});
const kind = byId('practiceKind');
new MutationObserver(()=>{
  if (byId('practice').dataset.daily === 'true') byId('dailyInk').textContent = kind.textContent[0] || '';
}).observe(kind,{childList:true});
