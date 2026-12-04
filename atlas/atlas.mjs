import { getSeasonReading, todayInChina, MIN_DATE, MAX_DATE } from './season-calendar.mjs';
import {mountScrolls} from './term-covers.mjs';
import { points } from './meridian-data.mjs';

const byId = id => document.getElementById(id);
const put = (id, value) => { byId(id).textContent = value; };
const enCopy = {
  almanacDetails:'Solar terms and birth-year movement',
  almanacGuide:'The birth-year movement is a traditional way to classify years in Chinese medicine. Choose everyday habits that suit your routine and how you feel.',
  birthCareSource:'Source · Suwen, Great Treatise on the Origin of Heaven',

  birthPractice:'Read today’s almanac',
  browseScrolls:'Browse scrolls',scrollTitle:'The 24 solar term scrolls',scrollPrev:'Previous',scrollNext:'Next',
  dayPillarSource:'Hong Kong Observatory · November 2026 day pillars',movementSource:'General Administration of Sport of China · Baduanjin',
  toVitality:'View Kanshan’s vitality', toJournal:'Open today’s practice almanac', dailyTab:'Today’s practice almanac', constitutionTab:'Self check-in', practiceDiaryTab:'Practice diary',
  skip:'Skip to today’s practice almanac',brand:'Qimai',back:'Back to practice',edition:'Solar terms & day pillars',
  title:'Kanshan’s Rhythm Journal',intro:'Read today’s almanac with Kanshan and make room for a break, at work or on campus.',termNow:'Solar term',
  todayRead:'Seasonal phase',birthTerm:'Solar term at birth',birthMove:'Birth-year movement',
  culture:'The five phases inspire the movement themes. A day pillar cannot determine your constitution. Move within a comfortable range.',
  atlasKicker:'Meridians & points',atlasTitle:'Kanshan’s meridian map',atlasHint:'Choose a phase or tap a point on Kanshan.',
  modelLabel:'3D meridian map',rotateHint:'Drag to rotate',front:'Front',where:'On the human body',observe:'What to look for',
  modelNote:'Kanshan shows approximate relationships. Refer to the written landmarks and standard atlas for human anatomy.',
  method:'Calendar, sources & further reading',follow:'Each of the five organ traditions is represented by one meridian and one point. The figure traces selected surface segments.',
  hko:'Hong Kong Observatory · The 24 Solar Terms',bucm:'Beijing University of Chinese Medicine · Organs and seasonal cycles in the Neijing',gb:'Chinese national standard · Nomenclature and location of meridian points',who:'WHO · Standard acupuncture point locations in the Western Pacific Region',classic:'On Seasonal Diseases · The Five Movements and Six Qi',zhihu:'Read on Zhihu · Lung and Large Intestine Meridians (Chinese)',
  birthKicker:'Birth date',birthdayTitle:'What is your date of birth?',birthdayInfo:'See the solar term at your birth, your birth-year movement and everyday care ideas.',birthdayLabel:'Date of birth',privacy:'Your date is calculated in this page. It is never saved or sent.',create:'Show my readings',clear:'Clear birthday'
};
const texts = [...document.querySelectorAll('[data-t]')].map(el => [el,el.textContent]);
const englishElements = {木:'Wood',火:'Fire',土:'Earth',金:'Metal',水:'Water'};
const englishOrgans = {肝:'Liver',心:'Heart',脾:'Spleen',肺:'Lung',肾:'Kidney'};
const pointForElement = element => points.find(p => p.element === element);
const pointForId = id => points.find(p => p.id === id);
const modal = byId('birthday-modal');
const input = byId('birthday');
const birthAlmanac = byId('birth-almanac');
if (location.hash === '#birth-almanac') birthAlmanac.open = true;
let lang = new URL(location.href).searchParams.get('lang') === 'en' ? 'en' : 'zh';
let today = todayInChina(), birthday = '', reading = getSeasonReading(today);
let journal, birthOpenedFromJournal = false;
let selected = pointForElement(reading.season.element), yaw = 0, model, modelFailed = false;
const t = (zh,en) => lang === 'en' ? en : zh;
const mapButton = byId('meridian-map');
const mapContent = byId('meridian-content');
const mapPreferenceKey = 'qimai.atlas.mapOpen.v1';
let modelStarted = false;

function renderMapAction() {
  put('map-action', mapContent.hidden ? t('展开经络图','Show meridian map') : t('收起经络图','Hide meridian map'));
  mapButton.setAttribute('aria-expanded', String(!mapContent.hidden));
}

async function loadModel() {
  if (modelStarted) return;
  modelStarted = true;
  try {
    const {createMeridianModel} = await import('./meridian-model.mjs');
    model = createMeridianModel(byId('model'), {
      onSelect: id => selectPoint(id, false),
      onViewChange: angle => { yaw = angle; renderView(); }
    });
    model.select(selected.id);
  } catch {
    modelFailed = true;
    renderView();
    byId('model').hidden = true;
    const fallback = document.createElement('img');
    fallback.alt = '刘看山 · Kanshan';
    fallback.className = 'model-fallback';
    fallback.src = 'assets/gif/idle.gif';
    byId('model').after(fallback);
    document.querySelector('.plate-controls').hidden = true;
  }
}

function showMap(open) {
  mapContent.hidden = !open;
  renderMapAction();
  if (open) loadModel();
}

const isMapLink = () => ['#map', '#meridian-map', '#picker', '#model'].includes(location.hash);
mapButton.addEventListener('click', () => {
  const open = mapContent.hidden;
  showMap(open);
  try { localStorage.setItem(mapPreferenceKey, String(open)); } catch { /* Private browsing */ }
  if (!open && isMapLink()) history.replaceState(history.state, '', '#vitalityPanel');
});
window.addEventListener('hashchange', () => {
  if (isMapLink()) {
    showMap(true);
    mapButton.scrollIntoView({block:'start'});
  }
});

const birthCare = [
  ['木','肝','丁、壬','肝开窍于目，肝主筋。每核完一页报表，抬眼看向远处，再起来走几步。','Wood · Liver','Ding / Ren','Traditionally linked to the eyes and sinews. Look away from the screen and take a few steps after finishing a spreadsheet.'],
  ['火','心','戊、癸','心主神明。连开几场会时，给会与会之间留几分钟，记录下一步，放下双肩再接下一通。','Fire · Heart','Wu / Gui','Traditionally linked to mental activity. Between calls, write down one next step and take a moment to relax your shoulders.'],
  ['土','脾','甲、己','脾主运化。把午饭时间留在日历里。饭后还撑时，把伸展留到下一次工作间隙。','Earth · Spleen','Jia / Ji','Traditionally linked to processing food and fluids. Protect your lunch break and save stretches for later if you still feel full.'],
  ['金','肺','乙、庚','肺主气、司呼吸。空调房口干时喝几口水，说多了嗓子发累时留一段安静时间。','Metal · Lung','Yi / Geng','Traditionally linked to breathing. Sip water if your throat feels dry, and rest your voice between calls if it feels tired.'],
  ['水','肾','丙、辛','肾主藏精，腰为肾之府。长会结束后起身走几步，晚上给自己留出相对固定的上床和起床时间。','Water · Kidney','Bing / Xin','Traditionally linked to essence and the waist. Walk a little after long meetings and aim for a regular sleep and wake schedule.'],
];

function renderBirthCare(birth) {
  const card=byId('birth-care');
  const movement=birthCare.find(([phase]) => phase===birth?.movement.element);
  card.hidden=!movement;
  if (!movement) {
    card.open=false;
    return;
  }
  const [phase,organ,,care,nameEn,,careEn]=movement;
  const label=phase+'运 · '+organ;
  if (card.dataset.phase!==phase) card.open=false;
  card.dataset.phase=phase;
  put('birth-care-title',t(label+' · 日常养护',nameEn+' · Everyday care'));
  put('birth-care-feature',t(care,careEn));
}

const scrolls = mountScrolls();
function renderSeason() {
  const {term,season,hostQi,birth} = reading;
  scrolls.update(term,lang);
  put('term-name',term.name);
  put('term-en',term.en);
  put('today-topic',t(season.name+' · '+season.element,season.en+' · '+englishElements[season.element]));
  put('today-point',t('读'+season.organ+'经','Explore '+englishOrgans[season.organ]));
  put('china-date',t('中国历日 ','China calendar ')+today+'  ·  UTC+8');
  put('host-qi',t('主气 · '+hostQi.name,'Host qi · '+hostQi.en));
  put('birth-action',birth ? t('修改生日','Edit birthday') : t('输入生日，查看节令','See my birth readings'));
  put('birth-term',birth ? t(birth.term.name,birth.term.en) : t('待展笺','Not entered'));
  put('birth-term-note',birth ? birth.date : t('按出生当天查节气','Based on the date of birth'));
  put('birth-move',birth ? t(birth.stemBranch+' · '+birth.movement.element+'运',birth.stemBranch+' · '+birth.movement.en) : t('待展笺','Not entered'));
  byId('birth-point').hidden = !birth;
  put('birth-point',birth ? t('读'+birth.movement.organ+'经','Explore '+birth.movement.organEn) : '');
  put('birth-move-note',t('按岁运年干查，以大寒为年界','Based on the year’s stem, with Major Cold as the year boundary'));
  renderBirthCare(birth);
  byId('clear-birth').hidden = !birth;
  put('method-text',t('节气按香港天文台历表的中国历日（UTC+8）在交节当日切换。此笺取五运六气中的生年岁运与当令主气：大寒换岁，按年干配五运；大寒、春分、小满、大暑、秋分、小雪依次换主气。今属'+hostQi.name+'。按四立划分春夏秋冬；土另作脾经主题供浏览。',
    'Solar terms change on their published Chinese calendar date (UTC+8), using the Hong Kong Observatory tables. This atlas uses two parts of the traditional system. The annual movement follows the year’s Heavenly Stem, with Major Cold as the year boundary. The six host qi change at Major Cold, Spring Equinox, Grain Buds, Major Heat, Autumn Equinox and Minor Snow. The present host qi is '+hostQi.en+'. The four seasonal beginnings define spring, summer, autumn and winter. Earth is also available as the Spleen theme.'));
}
const picks = new Map();
for (const p of points) {
  const btn=document.createElement('button');
  btn.className='pick'; btn.type='button'; btn.style.setProperty('--point-color',p.color);
  const dot=document.createElement('span'); dot.className='dot';dot.setAttribute('aria-hidden','true');
  const name=document.createElement('span'); name.className='pick-name';
  const detail=document.createElement('span');detail.className='pick-detail';
  btn.append(dot,name,detail);btn.addEventListener('click',()=>selectPoint(p.id));
  picks.set(p.id,{btn,name,detail});byId('picker').append(btn);
}
function renderPoint() {
  for (const p of points) {
    const {btn,name,detail}=picks.get(p.id);
    name.textContent=t(p.element,englishElements[p.element]);
    detail.textContent=t(p.organ+'经',englishOrgans[p.organ]);
    btn.setAttribute('aria-pressed',String(p.id===selected.id));
  }
  put('entry-branch',t(selected.meridian,selected.meridianEn));
  put('point-code',selected.id);
  put('point-name',t(selected.name,selected.enName));
  put('point-roman',t(selected.pinyin,selected.pinyin+' · '+selected.name));
  put('point-location',t(selected.location,selected.locationEn));
  put('point-note',t(selected.note,selected.noteEn));
  const discussion=byId('point-discussion');
  discussion.href='https://www.zhihu.com/search?type=content&q='+encodeURIComponent(selected.name+' '+selected.meridian+' 穴名由来');
  discussion.textContent=t('去知乎了解「'+selected.name+'」的穴名由来','Explore '+selected.pinyin+' on Zhihu (Chinese)');

}
function selectPoint(id, focusModel=true) {
  const next=pointForId(id);
  if (!next) return;
  selected=next;renderPoint();if(focusModel)model?.select(id);
}
function renderView() {
  const abs=Math.abs(yaw);
  const dir=abs<5?t('正面','Front'):abs>155?t('背面','Back'):abs<65?t('斜前','Front oblique'):abs<115?t('侧面','Side'):t('斜后','Rear oblique');
  put('view-label',modelFailed?t('静态预览','Still preview') : dir+' · '+Math.round(abs)+'°');
}
function renderLanguage() {
  document.documentElement.lang=t('zh-CN','en');document.title=t('看山节律手记 · 气脉陪练','Kanshan’s Rhythm Journal · Qimai');
  texts.forEach(([el,zh]) => {el.textContent=t(zh,enCopy[el.dataset.t]);});
  byId('lang-zh').setAttribute('aria-pressed',String(lang==='zh'));byId('lang-en').setAttribute('aria-pressed',String(lang==='en'));
  for (const [id,zh,en] of [['model','可旋转的刘看山经络模型，用左右方向键旋转','Rotatable Kanshan meridian model. Use the left and right arrow keys.'],['left-view','向左转','Rotate left'],['right-view','向右转','Rotate right'],['picker','五行经络','Select a meridian by phase'],['cancel-birth','关闭','Close']]) byId(id).setAttribute('aria-label',t(zh,en));
  renderSeason();renderPoint();renderView();renderMapAction();journal?.render();
}
for (const l of ['zh','en']) byId('lang-'+l).addEventListener('click',()=>{
  lang=l;const url=new URL(location.href);
  if(l==='en')url.searchParams.set('lang','en');else url.searchParams.delete('lang');
  history.replaceState(null,'',url);renderLanguage();
});
function openPoint(element) {
  showMap(true);
  selectPoint(pointForElement(element).id);
  mapButton.scrollIntoView({block:'start'});picks.get(selected.id).btn.focus({preventScroll:true});
}
byId('today-point').addEventListener('click',()=>openPoint(reading.season.element));
byId('birth-point').addEventListener('click',()=>{if(reading.birth)openPoint(reading.birth.movement.element);});
function refreshDate() {
  const next=todayInChina();
  if(next===today)return;
  today=next;reading=getSeasonReading(today,birthday);input.max=today<MAX_DATE?today:MAX_DATE;renderSeason();journal?.render();
  window.dispatchEvent(new Event('qimai-atlas-day-change'));
}
function clearError() {put('birth-error','');input.removeAttribute('aria-invalid');}
input.min=MIN_DATE;input.max=today<MAX_DATE?today:MAX_DATE;
function openBirthday(fromJournal = false) {
  birthOpenedFromJournal=fromJournal;
  refreshDate();input.value=birthday;clearError();modal.showModal();input.focus();
}
byId('personalize').addEventListener('click',()=>openBirthday());
byId('cancel-birth').addEventListener('click',()=>modal.close());
input.addEventListener('input',clearError);
byId('birth-form').addEventListener('submit',e=>{
  e.preventDefault();refreshDate();const value=input.value;
  try {
    if(!value)throw new Error('empty');
    reading=getSeasonReading(today,value);
  } catch {
    put('birth-error',t('请输入 1901 年 1 月 1 日至今天之间的有效日期。','Enter a valid date from 1 January 1901 through today.'));
    input.setAttribute('aria-invalid','true');input.focus();return;
  }
  birthday=value;renderSeason();journal?.render();modal.close();
  if(birthOpenedFromJournal){
    byId('daily-birth-note')?.focus();
    return;
  }
  birthAlmanac.open=true;
  if(location.hash!=='#birth-almanac')history.pushState(history.state,'','#birth-almanac');
  birthAlmanac.querySelector('summary').focus({preventScroll:true});
  birthAlmanac.scrollIntoView({block:'nearest'});
});
byId('clear-birth').addEventListener('click',()=>{
  birthday='';input.value='';clearError();reading=getSeasonReading(today);renderSeason();journal?.render();modal.close();
  if(birthOpenedFromJournal)byId('daily-birth-note')?.focus();
});
byId('left-view').addEventListener('click',()=>model?.rotate(-30));
byId('right-view').addEventListener('click',()=>model?.rotate(30));
byId('reset-view').addEventListener('click',()=>model?.reset());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDate();});
window.addEventListener('pageshow',refreshDate);window.setInterval(refreshDate,60000);
renderLanguage();
let savedMapOpen = false;
try { savedMapOpen = localStorage.getItem(mapPreferenceKey) === 'true'; } catch { /* Private browsing */ }
showMap(isMapLink() || savedMapOpen);

// Load the journal independently so the original calendar and atlas stay usable.
import('./journal.mjs?v=health-journal').then(({mountJournal}) => {
  journal=mountJournal({
    language:()=>lang,date:todayInChina,birth:()=>reading.birth,
    onBirthday:()=>openBirthday(true),onElement:openPoint
  });
}).catch(() => {
  byId('daily').textContent=t('手记未能载入，请刷新后再试。','The journal did not load. Please refresh to try again.');
});
