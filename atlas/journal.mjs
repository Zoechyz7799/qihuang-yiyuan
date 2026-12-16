import {mountDaily} from './daily.mjs?v=practice-diary';
import {mountConstitution} from './constitution.mjs?v=wuzang-order';
import {vitalityProfileEvent,vitalityProfileKey} from './vitality-profile.mjs?v=five-state';
import {mountDiary} from '../bridge/diary-ui.mjs?v=health-journal';

const diarySection = 'practiceDiary';
const sections = ['daily','constitution',diarySection];
export function mountJournal({language,date,birth,onBirthday,onElement}) {
  const container = document.getElementById('field-journal');
  const panels = new Map(sections.map(key => [key,document.getElementById(key)]));
  const tabs = new Map(sections.map(key => [key,document.getElementById('tab-'+key)]));
  function navigate(key, {focus=false, scroll=false, record=false, entry}={}) {
    if (!panels.has(key)) return;
    for (const [name,panel] of panels) {
      const selected=name===key;
      panel.hidden=!selected;
      tabs.get(name).setAttribute('aria-selected',String(selected));
      tabs.get(name).tabIndex=selected?0:-1;
    }
    if (record && (location.hash!=='#'+key || entry)) {
      const route = new URL(location.href);
      route.hash = key;
      if (key===diarySection && entry) route.searchParams.set('entry',entry);
      else route.searchParams.delete('entry');
      if (route.href!==location.href) history.pushState(history.state,'',route);
    }
    if (key===diarySection && entry) void diary.refresh(entry);
    if (scroll) container.scrollIntoView({block:'start'});
    if (focus) tabs.get(key).focus({preventScroll:true});
  }
  function showElement(element) {
    if(location.hash!=='#map')history.pushState(null,'','#map');
    onElement(element);
  }
  const daily=mountDaily(document.getElementById('rhythm-result'),{
    language,date,birth,onBirthday,onElement:showElement
  });
  const constitution=mountConstitution(panels.get('constitution'),{
    language,onDaily:()=>navigate('daily',{record:true,focus:true,scroll:true})
  });
  const diary=mountDiary(document.getElementById('journal-diary'),{surface:'journal'});
  document.addEventListener('click',e=>{
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
    const diaryLink=e.target.closest('[data-diary-link]');
    if(diaryLink){
      e.preventDefault();
      const entry=new URL(diaryLink.href).searchParams.get('entry');
      navigate(diarySection,{record:true,focus:true,scroll:true,entry});
      return;
    }
    if(!e.target.closest('[data-constitution-link]'))return;
    e.preventDefault();
    navigate('constitution',{record:true,focus:true,scroll:true});
    constitution.begin();
  });
  function refreshProfile(){
    daily.refreshAdvice();
    constitution.syncProfile();
  }
  window.addEventListener(vitalityProfileEvent,refreshProfile);
  window.addEventListener('storage',e=>{
    if(e.key===null||e.key===vitalityProfileKey)refreshProfile();
  });
  for (const [key,tab] of tabs) {
    tab.addEventListener('click',()=>navigate(key,{record:true}));
    tab.addEventListener('keydown',e=>{
      const index=sections.indexOf(key);
      let target;
      if(e.key==='ArrowRight')target=sections[(index+1)%sections.length];
      if(e.key==='ArrowLeft')target=sections[(index+sections.length-1)%sections.length];
      if(e.key==='Home')target=sections[0];
      if(e.key==='End')target=sections.at(-1);
      if(target){e.preventDefault();navigate(target,{record:true,focus:true});}
    });
  }
  document.querySelector('.journal-shortcut').addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
    e.preventDefault();navigate('daily',{record:true,focus:true,scroll:true});
  });
  document.getElementById('birth-practice').addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
    e.preventDefault();
    navigate('daily',{record:true});
    const title=document.getElementById('day-observation-title');
    title.focus({preventScroll:true});
    title.scrollIntoView({block:'start'});
  });
  function followHash(){
    if(['#tones','#rhythm-result'].includes(location.hash)) history.replaceState(history.state,'','#daily');
    const key=location.hash.slice(1);
    const entry=key===diarySection ? new URLSearchParams(location.search).get('entry') : null;
    if(panels.has(key))navigate(key,{scroll:true,entry});
  }
  window.addEventListener('qimai-daily-return',()=>{
    if(location.hash==='#'+diarySection)return;
    if(location.hash!=='#daily')history.replaceState(history.state,'','#daily');
    navigate('daily');
  });
  window.addEventListener('hashchange',followHash);
  window.addEventListener('popstate',followHash);
  followHash();
  function render(){
    daily.render();constitution.render();
  }
  return {render};
}
