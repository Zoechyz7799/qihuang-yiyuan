import { almanacReading, lunarDate, observationReading } from './rhythm-reading.mjs?v=almanac-result';
import {officeCare} from './office-care.mjs?v=comic-outro';
import {campusCare} from './campus-care.mjs?v=comic-outro';
import {birthPracticeNote} from './almanac-birth-note.mjs?v=five-state';
import {dailyAdvice} from './daily-advice.mjs';
import {readVitalityProfile} from './vitality-profile.mjs?v=five-state';

// The Hong Kong Observatory marks 21 November 2026 as 己亥 (index 35, zero-based).
// https://www.hko.gov.hk/en/gts/astron2026/files/2026cal11.pdf
const STEMS = [...'甲乙丙丁戊己庚辛壬癸'];
const BRANCHES = [...'子丑寅卯辰巳午未申酉戌亥'];
const STEM_SOUND = ['Jiǎ','Yǐ','Bǐng','Dīng','Wù','Jǐ','Gēng','Xīn','Rén','Guǐ'];
const BRANCH_SOUND = ['Zǐ','Chǒu','Yín','Mǎo','Chén','Sì','Wǔ','Wèi','Shēn','Yǒu','Xū','Hài'];
const YEARBOOK_ANCHOR = Date.UTC(2026,10,21);
const DAY_MS = 86400000;
const PHASES = [
  {element:'木', organ:'肝', en:'Wood', organEn:'Liver', color:'#4b7157'},
  {element:'火', organ:'心', en:'Fire', organEn:'Heart', color:'#974b3b'},
  {element:'土', organ:'脾', en:'Earth', organEn:'Spleen', color:'#93671e'},
  {element:'金', organ:'肺', en:'Metal', organEn:'Lung', color:'#736354'},
  {element:'水', organ:'肾', en:'Water', organEn:'Kidney', color:'#44677c'}
];

const classics = {
  neijing: 'https://www.shidianguji.com/book/DZ1018/chapter/1k85j4k1r8yli',
  shanghan: 'https://www.shidianguji.com/book/NA08267/chapter/1kkrd4yg1gumy',
  jingui: 'https://www.shidianguji.com/book/HY5794/chapter/1kt6l7jd2db83'
};

const COMIC_SETTING_KEY = 'qimai.atlas.comicSetting';
const COMIC_SETTINGS = {
  office: {label:['办公室','Office'], action:['在工位试试','At your desk'], stories:officeCare},
  campus: {label:['校园自习','Campus study'], action:['课间试试','On a study break'], stories:campusCare}
};
const COMIC_SOUNDS = {
  sip:['咕嘟！','GLUG!'], echo:['叮！','PING!'], glance:['唰！','SWISH!'],
  release:['啪嗒！','PLOP!'], pause:['嘘……','SHH…'], walk:['嗒嗒！','TAP TAP!'],
  lunch:['咕噜！','GRR!'], stand:['嘿咻！','UP!'], unplug:['咔哒！','CLICK!']
};

export function getDayPillar(iso) {
  const time = Date.parse(iso+'T00:00:00Z');
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso) || !Number.isFinite(time) || new Date(time).toISOString().slice(0,10)!==iso) {
    throw new RangeError('Invalid Gregorian civil date');
  }
  const elapsed = (time-YEARBOOK_ANCHOR)/DAY_MS;
  const cycleIndex = ((35+elapsed)%60+60)%60;
  const stemIndex = cycleIndex%10;
  const stem = STEMS[stemIndex], branch = BRANCHES[cycleIndex%12];
  return {date:iso,stem,branch,pillar:stem+branch,stemIndex,cycleIndex,pinyin:STEM_SOUND[stemIndex]+' '+BRANCH_SOUND[cycleIndex%12],...PHASES[Math.floor(stemIndex/2)]};
}

const MOVES = {
  lift: {
    name:['调理脾胃须单举','Single palm lift · Baduanjin'],
    cue:['一手从身前缓缓上托，另一手向下舒展，然后收回换边。肩膀放松，一侧上托一次计一次。','Float one palm up as the other reaches down. Lower your arms and switch sides. Keep your shoulders relaxed. Count each single lift once.'],
    pace:['左右交替共 3～6 次，本次跟练左右各 2 次，共 4 次。','Alternate for 3–6 lifts in total. This practice uses two lifts on each side, four in all.']
  },
  open: {
    name:['展臂松肩','Open the arms'],
    cue:['双肘轻轻弯曲，双手从胸前缓缓分开至身体两侧，再合回身前。双肩自然下垂。','Soften your elbows. Open both arms gently from in front of your chest, then bring them back together. Let your shoulders hang easily.'],
    pace:['舒适范围内做两次，自然呼吸。','Try two easy repetitions with natural breathing.']
  },
  warm: {
    name:['搓掌揉腰','Warm palms at the waist'],
    cue:['轻搓双掌，再把手放在容易碰到的腰侧，轻轻上下摩动，最后收回身前。','Gently rub your palms together, then rest them at the sides of your waist. Make small up-and-down strokes and bring your hands back in front.'],
    pace:['腰侧轻摩两个来回，按自己舒服的幅度做。','Make two small strokes up and down within a comfortable range.']
  },
  reach: {
    name:['左右舒展','Reach to each side'],
    cue:['一手轻轻向同侧伸出，手指自然张开，然后收回换边。头顶向上，身体保持平稳。','Reach one arm gently out to its side and open the fingers. Return and switch. Keep your body upright and steady.'],
    pace:['左右各做一至两次。','Try once or twice on each side.']
  },
  wrists: {
    name:['转腕松手','Loosen the wrists'],
    cue:['双肘靠近身体，放松手指，让双腕慢慢各画一个小圈，再反方向画圈。','Keep your elbows close and fingers loose. Trace a small circle with each wrist, then reverse direction.'],
    pace:['动作放小，顺逆各两圈。','Keep the motion small. Try two circles each way.']
  },
  shoulder: {
    name:['松肩回环','Roll the shoulders'],
    cue:['两臂放松垂下，肩膀缓缓向上、向后、向下画小圈。下巴保持平稳。','Rest your arms at your sides. Slowly circle your shoulders up, back and down while keeping your chin steady.'],
    pace:['慢慢做两圈，在肩膀放下时停一口气。','Make two easy circles and pause for one breath with the shoulders lowered.']
  },
  settle: {
    name:['落掌收势','Lower and settle'],
    cue:['双手从身前轻轻落下。坐着时把手放在大腿上，站着时自然垂在身侧，感受脚掌与地面的接触。','Let your hands lower slowly. If seated, rest them on your thighs. If standing, let them hang at your sides. Feel your feet meet the floor.'],
    pace:['自然呼吸两次。','Take two natural breaths.']
  }
};

const ROUTES = [
  ['reach','open','settle'], ['shoulder','reach','settle'],
  ['wrists','open','settle'], ['open','wrists','settle'],
  ['lift','open','warm'], ['lift','reach','warm'],
  ['shoulder','open','settle'], ['wrists','shoulder','open'],
  ['open','reach','warm'], ['reach','wrists','warm']
];

export function getDailyMoves(iso) {
  return ROUTES[getDayPillar(iso).stemIndex].map(id=>({id,...MOVES[id]}));
}

const DEPARTURE_KEY='qimai.daily.departure';
const ARRIVAL_KEY='qimai.daily.arrival';
function takeSessionItem(key) {
  try {
    const raw=window.sessionStorage.getItem(key);
    window.sessionStorage.removeItem(key);
    return JSON.parse(raw);
  } catch {return null;}
}
function putSessionItem(key,data) {
  try {
    const value=JSON.stringify(data);
    window.sessionStorage.setItem(key,value);
    return window.sessionStorage.getItem(key)===value;
  } catch { return false; }
}

export function takeAtlasOrigin() {
  const prior=takeSessionItem(DEPARTURE_KEY);
  if(!prior || Date.now()-prior.at>120000 || Date.now()<prior.at)return null;
  try {
    const url=new URL(prior.url),atlas=new URL('meridians.html',location.href);
    const atlasPaths=[atlas.pathname,atlas.pathname.replace(/\.html$/, '')];
    if(url.origin!==atlas.origin||!atlasPaths.includes(url.pathname))return null;
    const previous=window.navigation?.entries().find(e=>e.index===window.navigation.currentEntry?.index-1);
    if(previous?.url){
      if(previous.url!==url.href)return null;
    }else {
      if(history.length<=1 || !document.referrer)return null;
      const ref=new URL(document.referrer);
      if(ref.origin!==url.origin || ref.pathname!==url.pathname)return null;
    }
    return url.href;
  } catch {return null;}
}

export function recordDailyArrival(detail) {
  return putSessionItem(ARRIVAL_KEY,{at:Date.now(),date:detail.date,source:detail.source,
    noteId:detail.noteId,partial:detail.partial===true,verified:detail.verified===true});
}

// Separate keys prevent a simultaneous guided completion from downgrading camera proof.
const STAMP_PREFIX = 'qimai.daily.stamp.v1.';
const GUIDED_PREFIX = STAMP_PREFIX + 'guided.';
export function createStampBook(storage) {
  const days = new Set(), verifiedDays = new Set(), pending = new Map();
  let writable = Boolean(storage);
  function read() {
    if (!storage) return;
    try {
      const stored = new Set(), verified = new Set();
      function remember(key, value) {
        const guided = key.startsWith(GUIDED_PREFIX);
        if (value !== '1' && value !== 'camera-v1') return;
        const day = key.slice(guided ? GUIDED_PREFIX.length : STAMP_PREFIX.length);
        try { getDayPillar(day); } catch { return; }
        stored.add(day);
        if (!guided && value === 'camera-v1') verified.add(day);
      }
      for (let i=0; i<storage.length; i++) {
        const key = storage.key(i);
        if (key?.startsWith(STAMP_PREFIX)) remember(key, storage.getItem(key));
      }
      for (const [key, value] of pending) remember(key, value);
      days.clear(); verifiedDays.clear();
      for (const day of stored) days.add(day);
      for (const day of verified) verifiedDays.add(day);
    } catch { writable = false; }
  }
  function stems() {
    return new Set([...days].map(day => getDayPillar(day).stem));
  }
  function earn(day, verified = true) {
    const {stem} = getDayPillar(day);
    read();
    const newStem = !stems().has(stem);
    const key = (verified ? STAMP_PREFIX : GUIDED_PREFIX) + day;
    const value = verified ? 'camera-v1' : '1';
    try {
      if (!storage) throw new Error('No storage');
      storage.setItem(key, value);
      pending.delete(key);
      writable = pending.size === 0;
    } catch {
      writable = false;
      pending.set(key, value);
    }
    days.add(day);
    if (verified) verifiedDays.add(day);
    return newStem;
  }
  read();
  return {read,earn,stems,days,verifiedDays,get writable(){return writable;}};
}

export function mountDaily(root,{language,date,birth,onBirthday,onElement}) {
  let storage;
  try { storage=window.localStorage; } catch { /* Private mode may deny access. */ }
  const book=createStampBook(storage);
  let arrival=null,partialExit=null;
  let observationKey='',sceneIndex=0,setting='office';
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  try { if(storage?.getItem(COMIC_SETTING_KEY)==='campus')setting='campus'; } catch {}
  const t=(zh,en)=>language()==='en'?en:zh;
  const text=pair=>language()==='en'?pair[1]:pair[0];
  const button=(action,label,kind='')=>'<button type="button" class="daily-btn '+kind+'" data-daily="'+action+'">'+label+'</button>';

  function adviceCard(today) {
    const {joke,suggestion,personal}=dailyAdvice(today,setting,readVitalityProfile(),language()==='en');
    return '<aside class="day-comic-advice" aria-labelledby="day-advice-title">'+
      '<p><strong id="day-advice-title">'+t('看山说','Kanshan says')+'</strong> '+joke+'</p>'+
      '<p>'+suggestion+'</p>'+
      (personal?'<p class="day-personal-advice"><strong>'+t('按你的自评','From your check-in')+'</strong> '+personal+'</p>':
        '<p class="day-personal-advice"><a href="#constitution" data-constitution-link>'+t('做体质自评，看看这条提醒怎么调整','Take the check-in for a personal suggestion')+'</a></p>')+
      '</aside>';
  }

  function refreshAdvice() {
    const card=root.querySelector('.day-comic-advice');
    if(card)card.outerHTML=adviceCard(getDayPillar(observationKey));
  }

  function observationCard(today, almanacNotes, sourcesOpen) {
    const {current}=observationReading(today);
    const selected=COMIC_SETTINGS[setting];
    const story=selected.stories[today.element];
    const settings=Object.entries(COMIC_SETTINGS).map(([id,{label}])=>
      '<button type="button" data-daily="setting-'+id+'" aria-pressed="'+(id===setting)+'">'+text(label)+'</button>'
    ).join('');
    const scenes=story.scenes.map(scene => {
      const dialogue=scene.lines.map(([speaker,line]) =>
        '<p class="day-comic-line"><b>'+text(speaker)+'</b> '+text(line)+'</p>'
      ).join('');
      const image=setting==='campus'?scene.image:scene.image+'.webp';
      return '<li class="day-comic">'+
        '<h4>'+text(scene.title)+'</h4>'+
        '<div class="day-comic-frame"><div class="day-comic-visual">'+
        '<img src="assets/bridge/'+image+'" alt="" decoding="async">'+
        '<span class="day-comic-sound" aria-hidden="true">'+text(COMIC_SOUNDS[scene.cue])+'</span></div>'+
        '<div class="day-comic-dialogue">'+dialogue+'</div></div>'+
        '<p class="day-comic-action"><b>'+text(selected.action)+'</b> '+text(scene.action)+'</p></li>';
    }).join('');
    const source=(href,label)=>'<a href="'+href+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
    return '<section class="day-observation" data-setting="'+setting+'" aria-labelledby="day-observation-title">'+
      '<div class="day-comic-bar"><p class="day-observation-label">'+t('看山小剧场','Kanshan’s comic')+'</p>'+
      '<div class="day-comic-settings" role="group" aria-label="'+t('选择久坐场景','Choose where you spend time sitting')+'">'+settings+'</div></div>'+
      '<h3 id="day-observation-title" tabindex="-1">'+text(story.title)+'</h3>'+
      '<section class="day-office-carousel" aria-label="'+t('小剧场分集','Comic episodes')+'">'+
      '<ul class="day-office-scenes" tabindex="0" aria-label="'+t('左右滑动切换小剧场','Swipe or use arrow keys to browse episodes')+'">'+scenes+'</ul>'+
      '<div class="day-office-controls"><button type="button" data-daily="scene-prev" aria-label="'+t('上一个场景','Previous situation')+'">←</button>'+
      '<output class="day-office-position" aria-live="polite"></output>'+
      '<button type="button" data-daily="scene-next" aria-label="'+t('下一个场景','Next situation')+'">→</button></div></section>'+
      adviceCard(today)+
      '<details class="day-observation-sources"'+(sourcesOpen?' open':'')+'><summary>'+t('翻开中医线索','Read the traditional context')+'</summary>'+
      '<p>'+text(story.meaning)+'</p>'+almanacNotes+
      '<p>'+source(classics.neijing,t('《素问·藏气法时论》','Suwen · Seasonal rhythms of the organs'))+' '+
      t('本篇用天干联系五脏。','This chapter links the Heavenly Stems with the traditional organ systems.')+' 「'+text(current.passage)+'」 '+
      t('书中另强调先察脉象，再谈病势。','It also puts examination of the pulse before discussion of how an illness may progress.')+'</p>'+
      '<p>'+source(classics.shanghan,t('《伤寒论·辨太阴病脉证并治》','Shanghan Lun · The Taiyin pattern'))+' '+
      t('太阴篇以腹满、呕吐等实际表现论证候。日签只用日柱选择阅读主题，是否跟练由当下体感决定。',
        'The Taiyin chapter discusses patterns through observed signs such as abdominal fullness and vomiting. Here, the pillars guide the reading theme and your current comfort guides practice.')+'</p>'+
      '<p>'+source(classics.jingui,t('《金匮要略·脏腑经络先后病脉证》','Jingui Yaolue · Introductory chapter'))+' '+
      t('篇中谈及四肢重滞时的导引、吐纳，这启发了日签用舒缓动作回应久坐的编排。',
        'The chapter discusses guided movement and breathing for a feeling of heaviness in the limbs. This inspired our gentle movement breaks for prolonged sitting.')+'</p>'+
      '<p>'+source('https://www.cdc.gov/physical-activity-basics/guidelines/adults.html',t('CDC · 多动少坐','CDC · Move more, sit less'))+
      (today.element==='金'?' · '+source('https://www.nidcd.nih.gov/health/taking-care-your-voice',t('美国国立卫生研究院 · 嗓音保养','NIDCD · Taking care of your voice')):'')+'</p></details></section>';
  }

  function birthNote(today, en) {
    const birthday=birth?.();
    const note=birthPracticeNote(today,birthday,en);
    return '<div id="daily-birth-note" class="almanac-birth-note" tabindex="-1"><p class="almanac-note-context"><strong>'+note.label+'</strong> '+note.context+'</p>'+
      '<p>'+note.text+'</p>'+(note.birthText?'<p>'+note.birthText+'</p>':'')+
      '<button type="button" class="daily-link" data-daily="birthday" aria-haspopup="dialog">'+
      (birthday?t('修改生日','Edit birthday'):t('加入出生年月与节气','Add birth month and solar term'))+'</button></div>';
  }

  function render({focus}={}) {
    const today=getDayPillar(date());
    const en=language()==='en';
    const reading=almanacReading(today,en);
    const lunar=lunarDate(today.date,en);
    const nextKey=today.date;
    if(observationKey!==nextKey){
      observationKey=nextKey;
      sceneIndex=0;
    }
    const almanacNotes='<p class="almanac-origin">'+reading.stems+'</p>';
    const noteId=arrival?.noteId??partialExit?.noteId;
    const diaryParams=new URLSearchParams();
    if(en)diaryParams.set('lang','en');
    if(noteId)diaryParams.set('entry',noteId);
    const diaryHref='?'+diaryParams.toString().replaceAll('&','&amp;')+'#practiceDiary';
    const diaryNotice=noteId?'<p class="daily-completed" role="status">'+t('本次已记入练习日记。','Your practice was saved to your diary.')+
      ' <a href="'+diaryHref+'" data-diary-link>'+t('查看本次记录','Open this entry')+'</a></p>':
      partialExit?'<p class="daily-completed" role="status">'+t('本次日柱小练已结束。','This almanac practice has ended.')+'</p>':'';
    const previous=root.contains(document.activeElement)?document.activeElement.dataset.daily:undefined;
    root.innerHTML='<div class="daily-layout"><section class="daily-sheet">'+
      '<header class="almanac-head"><div><p class="almanac-date"><time datetime="'+today.date+'">'+today.date+'</time>'+
      (lunar?' · '+lunar:'')+'</p><h2 id="rhythm-title" tabindex="-1">'+t(today.pillar+'日',today.pinyin+' · '+today.pillar)+'</h2></div>'+
      button('meridian',t('看'+today.organ+'经','View '+today.organEn+' meridian'),'daily-link')+'</header>'+
      '<p class="almanac-theme"><b>'+t('宜','Try')+'</b><strong>'+reading.theme+'</strong></p>'+birthNote(today,en)+
      observationCard(today,almanacNotes,root.querySelector('.day-observation-sources')?.open)+
      diaryNotice+'</section></div>';
    const track=root.querySelector('.day-office-scenes');
    track.scrollLeft=sceneOffset(track,sceneIndex);
    updateSceneControls();
    track.addEventListener('scroll', () => {
      sceneIndex=[...track.children].reduce((nearest, child, index) =>
        Math.abs(sceneOffset(track,index)-track.scrollLeft)<Math.abs(sceneOffset(track,nearest)-track.scrollLeft) ? index : nearest,0);
      updateSceneControls();
    }, {passive:true});
    track.addEventListener('keydown', event => {
      if (event.key!=='ArrowLeft' && event.key!=='ArrowRight') return;
      event.preventDefault();
      scrollScene(event.key==='ArrowLeft'?-1:1);
    });
    const target = focus || previous;
    if (target) root.querySelector('[data-daily="'+target+'"]')?.focus({preventScroll:true});
  }
  function sceneOffset(track,index) {
    return track.children[index].offsetLeft-track.children[0].offsetLeft;
  }
  function updateSceneControls() {
    const track=root.querySelector('.day-office-scenes');
    [...track.children].forEach((card,index)=>card.classList.toggle('is-current',index===sceneIndex));
    const indexText=(sceneIndex+1)+' / '+track.children.length;
    const output=root.querySelector('.day-office-position');
    if(output.value!==indexText)output.value=indexText;
    root.querySelector('[data-daily="scene-prev"]').setAttribute('aria-disabled',String(sceneIndex===0));
    root.querySelector('[data-daily="scene-next"]').setAttribute('aria-disabled',String(sceneIndex===track.children.length-1));
  }
  function scrollScene(delta) {
    const track=root.querySelector('.day-office-scenes');
    const next=Math.max(0,Math.min(track.children.length-1,sceneIndex+delta));
    if(next===sceneIndex)return;
    track.scrollTo({left:sceneOffset(track,next),behavior:reducedMotion.matches?'instant':'smooth'});
  }
  function onClick(event) {
    const action=event.target.closest('button[data-daily]')?.dataset.daily;
    if (action==='scene-prev'||action==='scene-next') scrollScene(action==='scene-prev'?-1:1);
    if (action==='meridian') onElement?.(getDayPillar(date()).element);
    if (action==='birthday') onBirthday?.();
    if (action==='setting-office'||action==='setting-campus'){
      const next=action.slice('setting-'.length);
      if(next===setting)return;
      setting=next;
      sceneIndex=0;
      try { storage?.setItem(COMIC_SETTING_KEY,setting); } catch {}
      render({focus:action});
    }
  }
  root.addEventListener('click',onClick);
  function refresh() {
    book.read();
    const received=takeSessionItem(ARRIVAL_KEY);
    const fresh=received&&Number.isFinite(received.at)&&Date.now()-received.at<300000&&Date.now()>=received.at;
    if(fresh&&received.partial){
      partialExit={noteId:typeof received.noteId==='string'?received.noteId:null};arrival=null;
      render();
      window.dispatchEvent(new CustomEvent('qimai-daily-return'));
    }else if(fresh&&book.days.has(received.date)){
      const verified=received.verified!==false && book.verifiedDays.has(received.date);
      partialExit=null;
      arrival={daily:true,verified,demo:false,noteId:typeof received.noteId==='string'?received.noteId:null,date:received.date,source:received.source,
        completed:getDailyMoves(received.date).map(m=>({id:m.id,name:m.name[0],verified}))};
      render();
      window.dispatchEvent(new CustomEvent('qimai-daily-return'));
      root.querySelector('#rhythm-title').focus({preventScroll:true});
      window.dispatchEvent(new CustomEvent('qimai-daily-arrival',{detail:arrival}));
    }else if(!arrival)render();
  }
  window.addEventListener('pageshow',refresh);
  // Allow the journal to install its panel navigation before announcing the arrival.
  render();queueMicrotask(refresh);
  return {render,refreshAdvice,destroy(){
    root.removeEventListener('click',onClick);
    window.removeEventListener('pageshow',refresh);
  }};
}
