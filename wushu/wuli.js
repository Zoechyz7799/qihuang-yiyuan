import { renderFormCard } from './form-card.mjs';
import { readFormProgress, recordFormPractice, revealFormCard } from './form-progress.mjs';
import { focusTimerEvent } from '../focus-timer.mjs';

const $ = id => document.getElementById(id);
const zh = () => document.documentElement.lang === 'zh-CN';
const t = (cn,en) => zh() ? cn : en;
function put(id, value) {
  const element = $(id);
  if (element.textContent !== value) element.textContent = value;
}
const poses = window.QimaiData.poses;
const avatar = window.QimaiCompanion;
const palms = poses.push;
const moves = [
  {id:'salute',source:'reference.html#wei1',name:['前抬合掌','Lift and join palms'],cue:['双手慢慢抬到胸前，肩膀放松。','Float your palms together at chest height. Relax your shoulders.'],pose:poses.prayer,from:poses.rest},
  {id:'press',name:['胸前推掌','Press palms forward'],cue:['从胸前轻轻推出双掌，手肘留一点弯。','Press your palms gently forward, keeping a soft bend in your elbows.'],pose:palms,from:poses.prayer},
  {id:'settle',name:['缓缓收势','Lower and settle'],cue:['把手缓缓放回身侧，自然呼吸。','Let your hands lower slowly and breathe naturally.'],pose:poses.rest,from:palms}
];
const copy = {
  home:['气脉陪练','Qimai Peilian'],
  title:['武力全开','Kanshan Wushu'],intro:['跟看山练三式，听鼓点，慢慢起、稳稳停、轻轻收。','Follow Kanshan through three gentle movements. Rise, pause, and release to the drum.'],
  duration:['首关 · 60 秒','First round · 60 seconds'],demo:['看山示范','Kanshan’s demo'],
  start:['开始跟练','Start practice'],camera:['开启摄像头','Enable camera'],sound:['鼓点','Drum'],cards:['我的招式卡','My movement cards']
};
const stages = [['先看示范','Watch'],['起','Rise'],['停','Pause'],['收','Release']];
let elapsed = 0, last = null, active = false, paused = false, frame = 0;
let order = [0,1,2], cueKey = '', collected = new Set(), finished = [];
let audio, tracker, stream, cameraRequest = 0, lastVideo = -1, lastSample = 0, busy = false;
let cameraStatus = 'idle';
try { collected = new Set(JSON.parse(localStorage.getItem('qimai.wuli.cards.v1') || '[]')); } catch {}
const query = new URLSearchParams(location.search);
const deskMode = query.get('mode') === 'desk';
const cardEntry = !deskMode && query.get('entry') === 'card';
const deskCopy = {
  title: ['跟看山练一式', 'One Move with Kanshan'],
  intro: ['用一分钟练习易筋经的前抬合掌。先看一遍，再听鼓点跟练。', 'Take a one-minute Wushu break. Watch Kanshan, then follow the drum.'],
  duration: ['工间小练 · 60 秒', 'Desk break · 60 seconds'],
  cards: ['前抬合掌 · 招式卡', 'Lift and Join Palms · Movement card'],
};
const deskCues = [
  ['先看一遍。双手抬到胸前，再慢慢放下。','Watch once. Lift your palms to chest height, then lower them slowly.'],
  ['双手向前抬到胸前，掌心轻合。','Lift both hands to chest height and bring your palms together.'],
  ['停一下，双肩放松，自然呼吸。','Pause, let your shoulders soften, and breathe naturally.'],
  ['放下双手，回到身侧。','Let your hands lower back to your sides.'],
];
let deskAttempt = null, deskCompletedHere = false;
if (deskMode) order = [0];
let revealed = !cardEntry;
function count(event) {
  const key = 'qimai.wuli.trial.v1.'+(cardEntry?'card':'direct');
  try {
    const totals = JSON.parse(localStorage.getItem(key) || '{}');
    totals[event] = (totals[event] || 0) + 1;
    localStorage.setItem(key,JSON.stringify(totals));
  } catch {}
}
if (query.get('lang') === 'en') document.documentElement.lang = 'en';

function drum(index) {
  if (!audio || audio.state !== 'running' || $('sound').getAttribute('aria-pressed') !== 'true') return;
  const note = audio.createOscillator(), gain = audio.createGain(), time = audio.currentTime;
  note.frequency.setValueAtTime(index === 1 ? 124 : 90, time);
  note.frequency.exponentialRampToValueAtTime(48, time + .19);
  gain.gain.setValueAtTime(.22,time);
  gain.gain.exponentialRampToValueAtTime(.001,time+.25);
  note.connect(gain).connect(audio.destination);
  note.start(time);
  note.stop(time+.26);
}

function cards() {
  if (deskMode) {
    const progress = readFormProgress();
    $('cards').hidden = !progress.completedCount;
    $('result').textContent = deskCompletedHere && !active
      ? t('已完成一分钟跟练。','Your one-minute practice is complete.') : '';
    if ($('cards').hidden) return;
    const canvas = renderFormCard($('reward'), {
      move: moves[0], english: !zh(), revealed: progress.revealed,
      onReveal() { revealFormCard(); cards(); },
      onReplay() {
        begin([0]);
        $('start').focus({preventScroll:true});
        $('start').scrollIntoView({block:'nearest'});
      },
    });
    if (canvas) draw(canvas,0,1);
    return;
  }
  $('cards').hidden = !collected.size && !finished.length;
  $('result').textContent = finished.length ? t('本次练习完成，招式已收入卡册。','Practice complete. Your moves are in the collection.') : '';
  $('collection').replaceChildren();
  for (const [index,move] of moves.entries()) {
    if (!collected.has(move.id)) continue;
    const card = document.createElement('article');
    card.innerHTML = '<canvas aria-hidden="true"></canvas><h3>'+move.name[0]+'</h3><p lang="en">'+move.name[1]+'</p><p>'+t(...move.cue)+'</p><a href="reference.html#'+(index===1?'push':index===2?'tail':'wei1')+'">'+t('动作出处 · 易筋经改编','Source · Yijinjing adaptation')+'</a><button type="button">'+t('再练这招','Practice this move')+'</button>';
    $('collection').append(card);
    draw(card.querySelector('canvas'),index,1);
    card.querySelector('button').onclick = () => { begin([index]); $('start').scrollIntoView({block:'nearest'}); };
  }
}
function draw(canvas,index,amount) {
  const move = moves[index];
  avatar.draw(canvas,avatar.interpolate(move.from,move.pose,amount),{}, {practice:true,pose:index===0?'prayer':index===1?'push':'rest'});
}
function deskTimeline(time) {
  if (time<12) {
    const amount = time<2 ? 0 : time<6 ? (time-2)/4 : time<8 ? 1 : (12-time)/4;
    return {segment:0, phase:0, amount};
  }
  const segment = time<36 ? 1 : 2;
  const beat = time - (segment===1 ? 12 : 36);
  if (beat<8) return {segment, phase:1, amount:beat/8};
  if (beat<14) return {segment, phase:2, amount:1};
  return {segment, phase:3, amount:Math.max(0,1-(beat-14)/10)};
}
function paintDesk() {
  const {segment,phase,amount}=deskTimeline(elapsed);
  draw($('avatar'),0,amount);
  paintClock(60-elapsed);
  put('move',t(...moves[0].name));
  put('cue',!active&&deskCompletedHere?t('今天的一分钟练完了。','Your one-minute break is complete.'):t(...deskCues[phase]));
  put('step',segment===0?t('完整示范','Full demonstration'):t('跟练 '+segment+' / 2','Follow along '+segment+' / 2'));
  put('phase',!active&&deskCompletedHere?t('完成','Done'):t(...stages[phase]));
  for (const item of $('sequence').children) {
    const current=Number(item.dataset.index)===phase;
    item.classList.toggle('active',active&&current);
    if (active&&current) {if (!item.hasAttribute('aria-current')) item.setAttribute('aria-current','step');}
    else item.removeAttribute('aria-current');
  }
  announceCue(segment,phase);
  return {index:0,phase};
}
function paintClock(seconds) {
  const remaining=Math.ceil(seconds);
  put('clock', String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0'));
}
function paint() {
  if (deskMode) return paintDesk();
  const segment = Math.min(order.length-1, Math.floor(elapsed/20));
  const index = order[segment], seconds = Math.min(20,elapsed-segment*20);
  const phase = seconds<5?0:seconds<11?1:seconds<16?2:3;
  const amount = phase===0 ? Math.min(1,seconds/3) : phase===1 ? (seconds-5)/6 : phase===2 ? 1 : index===2?1:Math.max(0,1-(seconds-16)/4);
  draw($('avatar'),index,amount);
  paintClock(order.length*20-elapsed);
  $('move').textContent = t(...moves[index].name);
  $('cue').textContent = t(...moves[index].cue);
  $('step').textContent = String(segment+1)+' / '+order.length;
  $('phase').textContent = t(...stages[phase]);
  for (const item of $('sequence').children) {
    item.classList.toggle('active', Number(item.dataset.index)===index && active);
    item.classList.toggle('done', finished.includes(Number(item.dataset.index)));
  }
  announceCue(segment,phase);
  return {index,phase};
}
function announceCue(segment,phase) {
  const key = segment+':'+phase;
  if (active && cueKey!==key) {
    cueKey=key;
    drum(phase);
    const ink = document.querySelector('.ink');
    ink.classList.remove('release');
    if (phase===3) requestAnimationFrame(()=>ink.classList.add('release'));
  }
}
function tick(now) {
  if (!active || paused) return;
  const duration=deskMode?60:order.length*20;
  if (last!==null) elapsed = Math.min(duration, elapsed+(now-last)/1000);
  last=now;
  const state=paint();
  if (elapsed>=duration) {
    active=false;
    finished=[...order];
    if (deskMode) {
      deskCompletedHere=true;
      recordFormPractice({...deskAttempt,name:moves[0].name[0]});
    } else {
      if (order.length===3) count('completed');
      for (const index of order) collected.add(moves[index].id);
      try { localStorage.setItem('qimai.wuli.cards.v1',JSON.stringify([...collected])); } catch {}
    }
    disableCamera();
    renderControls();
    paint();
    cards();
    const heading=$('cardsTitle');
    if (deskMode) heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'nearest'});
    return;
  }
  sampleCamera(now,state);
  frame=requestAnimationFrame(tick);
}
function begin(indices) {
  if (deskMode) {
    deskCompletedHere=false;
    deskAttempt={id:crypto.randomUUID(), startedAt:new Date().toISOString(), method:'free'};
  }
  if (indices.length===3) {
    count(finished.length===3?'replayed':'started');
  }
  if ($('sound').getAttribute('aria-pressed')==='true') openAudio();
  cancelAnimationFrame(frame);
  order=indices; elapsed=0; last=null; active=true; paused=false; finished=[]; cueKey='';
  renderControls(); paint();
  if (deskMode) cards();
  frame=requestAnimationFrame(tick);
}
async function openAudio() {
  try { audio ||= new AudioContext(); await audio.resume(); } catch {}
}
function togglePause() {
  paused=!paused;
  last=null;
  cancelAnimationFrame(frame);
  if (!paused) frame=requestAnimationFrame(tick);
  renderControls();
}

function showCameraStatus() {
  const messages = {
    idle:['',''], loading:['正在准备摄像头…','Preparing the camera…'],
    ready:['摄像头已开，画面在本机处理。','Camera ready. Video is processed on this device.'],
    error:['摄像头未能启动，可以继续跟练。','Camera unavailable. You can still follow along.']
  };
  const label = cameraStatus==='idle'||cameraStatus==='error' ? copy.camera : ['关闭摄像头','Disable camera'];
  $('feedback').textContent=t(...messages[cameraStatus]);
  $('camera').textContent=t(...label);
}
function disableCamera() {
  document.querySelector('.camera-notice')?.remove();
  cameraRequest++;
  stream?.getTracks().forEach(track=>track.stop());
  stream=null;
  tracker?.close();
  tracker=null;
  lastVideo=-1;
  $('video').srcObject=null;
  $('preview').hidden=true;
  cameraStatus='idle';
  showCameraStatus();
}
async function toggleCamera() {
  if (cameraStatus==='ready'||cameraStatus==='loading') {disableCamera();return;}
  const request=++cameraRequest;
  cameraStatus='loading';
  QimaiCameraAccess.notice($('feedback'));
  showCameraStatus();
  try {
    const input=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480}},audio:false});
    if (request!==cameraRequest) {input.getTracks().forEach(track=>track.stop());return;}
    stream=input;
    $('video').srcObject=stream;
    $('preview').hidden=false;
    const detector=await window.QimaiTracker.create();
    if (request!==cameraRequest) {detector.close();return;}
    tracker=detector;
    cameraStatus='ready';
    showCameraStatus();
  } catch {
    if (request!==cameraRequest) return;
    disableCamera();
    cameraStatus='error';
    showCameraStatus();
  }
}
async function sampleCamera(now,{index,phase}) {
  const video=$('video');
  if (!tracker||busy||now-lastSample<160||video.readyState<2||video.currentTime===lastVideo) return;
  if (deskMode && deskAttempt) deskAttempt.method='mixed';
  const request=cameraRequest;
  const chord=cueKey;
  busy=true; lastSample=now; lastVideo=video.currentTime;
  try {
    const detection=await tracker.detectForVideo(video,now);
    if (request!==cameraRequest || chord!==cueKey || paused) return;
    const pts=detection?.landmarks?.[0];
    const keys=[11,12,15,16,23,24];
    if (!pts || !keys.every(i=>pts[i] && (pts[i].visibility??1)>.43)) {
      $('feedback').textContent=t('让肩膀、双手和上半身留在画面里。','Keep your shoulders, hands, and upper body in view.');
      return;
    }
    if (phase!==2) return;
    const [l,r,a,b,h,j]=keys.map(i=>pts[i]);
    const chest=(l.y+r.y)/2, hips=(h.y+j.y)/2;
    const width=Math.max(.05,Math.abs(l.x-r.x));
    const raised=a.y<hips&&b.y<hips&&a.y>chest-width&&b.y>chest-width;
    const forward=(a.z+b.z)/2<(l.z+r.z)/2-width*.35;
    const match=index===0 ? raised&&Math.abs(a.x-b.x)<width*.42 : index===1 ? raised&&forward : a.y>chest&&b.y>chest;
    $('feedback').textContent=match ? t('看到了，稳稳地停一下。','Seen. Hold gently for a moment.') : t('看一眼示范，按自己的幅度跟上。','Watch the demo and follow in a comfortable range.');
  } catch {
    if(request===cameraRequest && cameraStatus==='ready') $('feedback').textContent=t('暂时读不到动作，可以继续跟练。','Movement unavailable. Keep following the demo.');
  } finally {busy=false;}
}
function renderControls() {
  $('pause').hidden=!active;
  $('pause').textContent=paused?t('继续','Resume'):t('暂停','Pause');
  if (deskMode) {
    $('start').textContent=active?t('重新开始','Restart'):finished.length?t('再练这招','Practice again'):t(...copy.start);
    return;
  }
  $('start').textContent=!revealed?t('抽一张招式卡','Draw a movement card'):active?t('重开整关','Restart round'):finished.length?t('再练整关','Play again'):t(...copy.start);
}
function render() {
  document.querySelectorAll('[data-text]').forEach(el=>{
    const key=el.dataset.text;
    el.textContent=t(...(deskMode&&deskCopy[key] || copy[key]));
  });
  document.title=t(deskMode?'跟看山练一式 · 气脉陪练':'武力全开 · 看山陪练',deskMode?'One Move with Kanshan · Qimai Peilian':'Kanshan Wushu · Qimai Peilian');
  $('avatar').setAttribute('aria-label',t('刘看山镜像示范','Kanshan’s mirrored demonstration'));
  $('language').textContent=t('English','中文');
  $('sequence').innerHTML=moves.map((move,i)=>'<li data-index="'+i+'">'+t(...move.name)+'</li>').join('');
  renderControls();
  showCameraStatus();
  paint();
  cards();
}
$('start').onclick=()=>{
  if (!revealed) {
    revealed=true;
    count('revealed');
    renderControls();
    $('feedback').textContent=t('抽到「前抬合掌」。这关从它开始，接着练推掌和收势。','You drew Lift and Join Palms. Start there, then try the press and release.');
    return;
  }
  begin(deskMode?[0]:[0,1,2]);
};
$('pause').onclick=togglePause;
$('camera').onclick=toggleCamera;
$('sound').onclick=()=>{
  const on=$('sound').getAttribute('aria-pressed')!=='true';
  $('sound').setAttribute('aria-pressed',String(on));
  if(on) openAudio();
};
$('language').onclick=()=>{document.documentElement.lang=zh()?'en':'zh-CN';render();};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active&&!paused)togglePause();});
window.addEventListener(focusTimerEvent,event=>{
  if(event.detail.phase!=='break')return;
  if(active&&!paused)togglePause();
  disableCamera();
});
window.addEventListener('pagehide',disableCamera);
function redraw() {
  if (!active||paused) paint();
  if (deskMode) {
    const canvas=$('reward').querySelector('canvas');
    if (canvas) draw(canvas,0,1);
  } else cards();
}
window.addEventListener('resize',redraw);
window.addEventListener('qimai-avatar-ready',redraw);
if (deskMode) {
  $('cardsTitle').tabIndex=-1;
  window.addEventListener('qimai-diary-change',cards);
  window.addEventListener('storage',event=>{
    if (!event.key || event.key==='qimai.wushu.desk.wei1.revealed') cards();
  });
  window.addEventListener('pageshow',()=>{cards();if (location.hash==='#reward'&&!$('cards').hidden) $('cards').scrollIntoView();});
}
render();
