import {mountConstitution} from './constitution.mjs?v=checkin2';
import {mountPracticeTrend} from './practice-trend.mjs?v=2';
import {mountWellness} from './wellness.mjs?v=checkin2';
import {vitalityProfileEvent, vitalityProfileKey} from './vitality-profile.mjs?v=checkin2';
import {mountDiary, zhihuSearchUrl} from '../bridge/diary-ui.mjs?v=trend1';
import {listNotes} from '../practice-diary.mjs';

const links = document.querySelector('.practice-file-links');
const vitalityPanel = document.getElementById('vitalityPanel');
const zhihuRelated = document.getElementById('zhihuRelatedAnswers');
const chineseLabels = Array.from(document.querySelectorAll('main [data-en], header [data-en], .skip[data-en]'),
  node => [node, node.textContent]);
const languageButtons = [document.getElementById('lang-zh'), document.getElementById('lang-en')];
const language = () => new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'zh';
const currentEntry = () => new URLSearchParams(location.search).get('entry') || '';

const constitution = mountConstitution(document.getElementById('constitution'), {language});
const wellness = mountWellness(document.getElementById('wellness'), language);
const trend = mountPracticeTrend(document.getElementById('practiceTrend'), language);
let entry = currentEntry();
const diary = mountDiary(document.getElementById('journal-diary'), {surface:'journal', entryId:entry});
const answers = mountDiary(document.getElementById('journal-answers'), {surface:'answers', entryId:entry});
let lastRoute = '';

async function refreshZhihuSearch() {
  if (!zhihuRelated) return;
  try {
    const notes = await listNotes();
    document.getElementById('recordCount').textContent = language() === 'en'
      ? `${notes.length} sessions · Calendar` : `共 ${notes.length} 次 · 查看日历`;
    const note = notes.find(item => item.id === currentEntry()) || notes[0] || null;
    zhihuRelated.href = zhihuSearchUrl(note);
  } catch {
    zhihuRelated.href = zhihuSearchUrl(null);
  }
}
window.addEventListener('qimai-diary-change', () => { void refreshZhihuSearch(); });

function renderLanguage() {
  const english = language() === 'en';
  document.documentElement.lang = english ? 'en' : 'zh-CN';
  document.title = english ? 'Practice file · Qimai' : '练习档案 · 气脉陪练';
  links.setAttribute('aria-label', english ? 'Practice file contents' : '档案内容');
  for (const [node, zh] of chineseLabels) node.textContent = english ? node.dataset.en : zh;
  languageButtons[0].setAttribute('aria-pressed', String(!english));
  languageButtons[1].setAttribute('aria-pressed', String(english));
  constitution.render();
  wellness.render();
  trend.render();
  void refreshZhihuSearch();
}

function followRoute() {
  if (location.href === lastRoute) return;
  const url = new URL(location.href);
  let target = url.hash.slice(1);
  const showVitality = target === 'vitalityPanel' || target === 'vProjection';
  vitalityPanel.hidden = !showVitality;
  if (target && !document.getElementById(target)) {
    target = 'practiceDiary';
    url.hash = target;
    history.replaceState(history.state, '', url);
  }
  const fold = document.getElementById(target)?.closest('.file-fold');
  if (fold) fold.open = true;
  lastRoute = location.href;

  if (entry !== currentEntry()) {
    entry = currentEntry();
    void diary.refresh(entry);
    void answers.refresh(entry);
  }
  if (target) requestAnimationFrame(() => {
    if (location.hash !== '#' + target) return;
    const anchor = target === 'practiceDiary' && entry ? 'journal-diary' : target;
    document.getElementById(anchor)?.scrollIntoView({block:'start'});
  });
}

for (const button of languageButtons) button.addEventListener('click', () => {
  const url = new URL(location.href);
  if (button.id === 'lang-en') url.searchParams.set('lang', 'en');
  else url.searchParams.delete('lang');
  history.replaceState(history.state, '', url);
  renderLanguage();
});

window.addEventListener(vitalityProfileEvent, constitution.syncProfile);
window.addEventListener('storage', event => {
  if (event.key === null || event.key === vitalityProfileKey) constitution.syncProfile();
});
// Reopen a manually collapsed panel even when its hash is already active.
document.addEventListener('click', event => {
  const href = event.target.closest('a')?.hash;
  if (href && location.hash === href && document.getElementById(href.slice(1))?.closest('.file-fold')) {
    lastRoute = '';
    followRoute();
  }
});
window.addEventListener('hashchange', followRoute);
window.addEventListener('popstate', () => {
  if (document.documentElement.lang.startsWith('en') !== (language() === 'en')) renderLanguage();
  followRoute();
});
renderLanguage();
followRoute();
