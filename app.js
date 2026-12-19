(async function () {
  'use strict';
  const $=id=>document.getElementById(id);
  if(location.protocol==='file:') return;
  const D=QimaiData,P=QimaiProgress,Store=QimaiStore,Avatar=QimaiCompanion,Sound=QimaiSound;
  const [{savePractice},{practiceCardArt},{mountWorkbuddyPet},{renderPracticeCardReward},{mountJourneyTraining},{mountWuliStage},{mountFormDraw,awardFormDraw},{mountFocusTimer,focusTimerEvent,formatFocusTime},{mountCircle,readCircleLink},panelLocale,{createPracticeFeedback},{readPracticeVitalityChange},{mountJourneyMap},{mountHealthSettings,mountVitalityPopover,prefersSeatedPractice},{mountKanshanWardrobe},{readJourneyOutfits},{officePractices,officeLesson,officePose,officePracticeSeconds},{createOfficeObserver},{drawWaist,waistGuide}]=await Promise.all([
    import('./practice-diary.mjs'),import('./wushu/workbuddy-cards.mjs?v=ink-album'),import('./workbuddy-pet.mjs?v=strict-focus'),
    import('./wushu/practice-card-reward.mjs'),import('./journey-training.mjs?v=journey-book'),import('./wuli-stage.mjs?v=home-trail'),
    import('./wushu/form-draw.mjs?v=practice-pace'),import('./focus-timer.mjs?v=strict-entry1'),import('./circle.mjs'),import('./panel-language.mjs?v=wardrobe1'),
    import('./practice-feedback.mjs?v=waist'),    import('./atlas/vitality-store.mjs?v=checkin2'),import('./atlas/journey-map.mjs?v=waist'),import('./health-settings.mjs?v=checkin2'),import('./kanshan-wardrobe.mjs?v=2'),
    import('./atlas/journey-progress.mjs?v=three-practices'),import('./office-practice.mjs?v=waist'),import('./office-camera.mjs?v=waist-calibration'),import('./waist-demo.mjs?v=natural1')
  ]);
  const {createPLI,renderTrainingChange}=await import('./plumb-line.mjs?v=waist-shoulders');
  const waistCalibration=new URLSearchParams(location.search).get('waistCalibration')==='1'
    ? (await import('./waist-calibration.mjs')).mountWaistCalibration()
    : null;
  const practiceFeedback=createPracticeFeedback($('practiceCheckIn'),$('practiceFeedback'));
  const waistCameraChoice=$('waistCameraChoice');
  const waistChoiceMs=3000;
  const waistCameraTimeoutMs=25000;
  const seatedShortDemo=$('seatedShortDemo');
  const healthSettings=mountHealthSettings($('healthSettings'));
  mountVitalityPopover($('todayVitalityPopover'));
  const wardrobeArt=mountKanshanWardrobe([...document.querySelectorAll('.kanshan-outfit')],drawPreviews);
  let panelLanguage='zh-CN';
  const panelText=(source,vars)=>panelLocale.translatePanelText(panelLanguage,source,vars);
  const poseEvaluator=QimaiCoach.createEvaluator();
  Sound.onStatus?.(message=>{$('voiceStatus').textContent=message;});
  let mode='seated',page='home',session=null,model=null,stream=null,cameraLoading=false;
  let frameId=0,lastAt=0,lastVideoTime=-1,lastModelAt=-1,lastInferenceTs=-1,feedback=null,feedbackCode='',feedbackSince=0,lastSpokenFeedback=0,cameraRequest=0,modelPromise=null;
  let inferencePending=false,lastCaptureAt=-1,lastResultAt=-1,observationEpoch=0;
  let toastTimer,cardLesson=null,trainingChange=null;
  let requestingPractice=false,pendingFocusCheckIn='';
  const stageSeconds={prepare:6,rest:4,closing:6};
  const microStepSeconds=[8,12,16,12];
  const stageLabels={prepare:'准备',rest:'休息',closing:'收势'};
  const restCue='稍作休息，准备下一式';
  const initialCue={
    seated:'坐在稳定的椅子上，双脚平放地面。准备开始。',
    standing:'请给身体留出足够的活动空间。准备开始。'
  };
  const closingCue='缓缓放下双手，回到自然呼吸';
  const neutralPose=()=>mode==='seated'?'seatRest':'ready';
  const icon=name=>'<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
  const esc=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const getState=()=>Store.get();
  const cardSets={seated:D.seated.slice(0,3),standing:D.lessons.slice(0,3)};
  const journeyTraining=mountJourneyTraining($('collection'),{
    lessonsByMode:{seated:D.seated,standing:D.lessons},cardArt:practiceCardArt,
    onPractice:lesson=>startPractice([lesson]),onDetails:lesson=>openCard(lesson.id),onMaster:openMasterCard,onOpen:drawPreviews
  });
  const formDraw=mountFormDraw({
    resultButton:$('resultDraw'),getState,transact:change,
    onWuli:()=>{
      dismiss('resultDialog');
      navigate('home',true,'#journey-week');
    },
    canVisit:()=>!session&&!$('journeyTrainingDialog').open
  });
  const trainingDialog=$('journeyTrainingDialog');
  const wuli=mountWuliStage($('wuli'),{
    inJourney:true,
    onActivityChange:active=>QimaiReminder.setBusy(active||!!session),
    onCardBook:()=>formDraw.open()
  });
  trainingDialog.addEventListener('close',()=>{
    if(!trainingDialog.open)wuli.leave();
  });
  function closeWuli(){
    wuli.leave();
    dismiss('journeyTrainingDialog');
  }
  const journeyMap=mountJourneyMap($('journeyMap'),{
    onPractice:startOfficePractice,
    onCourse:kind=>{
      if(kind==='seated')startFullCourse('seated');
      else if(kind==='standing-basic')startPractice(D.lessons.slice(0,3));
      else if(kind==='standing-full')startFullCourse('standing');
    },
    onTraining:()=>{
      if(session||requestingPractice||trainingDialog.open||focusTimer.get().phase==='break')return;
      trainingDialog.showModal();
      wuli.enter();
    },
    onOutfit:openWardrobe,
    outfitName:id=>D.shop.find(item=>item.id===id)?.name
  });
  const focusTimer=mountFocusTimer({
    onBreak:startLockedPractice,
    translate:(source,_english,vars)=>panelText(source,vars),
    getLanguage:()=>panelLanguage,
    isPracticing:()=>!getState()||!!session?.focusBreakId||!!pendingFocusCheckIn,
    onAlert:()=>{
      if(requestingPractice&&!pendingFocusCheckIn)practiceFeedback.cancel();
      dismiss('activityDialog');dismiss('settingsDialog');dismiss('wardrobeDialog');
      pet.close();
      closeWuli();
      if(session?.playing)pausePractice();
      Sound.chime();
    }
  });
  const pet=mountWorkbuddyPet({onPractice:startPracticeCheckIn,isPracticing:()=>!!session||requestingPractice,onChime:()=>Sound.chime(),focusTimer,prepareAudio:()=>Sound.ensure()});
  const circle=mountCircle({
    progress:P,getState,transact:change,notify:toast,
    defaultStatus:()=>focusTimer.get().phase==='running'?'focus':'idle',
    onPractice:()=>startPractice([D.seated[0]])
  });
  const focusModes=document.querySelectorAll('[data-timer-mode]');
  function syncFocusSettings(view){
    const strict=view.mode==='pomodoro';
    QimaiReminder.setSuspended(strict);
    $('activityTitle').textContent=panelText(strict?'番茄时钟 · 严格模式':'活动提醒');
    for(const button of focusModes)button.setAttribute('aria-pressed',String(button.dataset.timerMode===view.mode));
    $('pomodoroSettings').hidden=!strict;
    $('relaxedSettings').hidden=strict;
    $('pomodoroMinutes').value=String(view.minutes);
    $('pomodoroMinutes').disabled=view.phase!=='idle';
    $('pomodoroToggle').textContent=panelText({idle:'开始专注',running:'暂停专注',paused:'继续专注',break:'等待跟练'}[view.phase]);
    $('pomodoroToggle').disabled=view.phase==='break';
    $('pomodoroReset').disabled=view.phase==='idle'||view.phase==='break';
    $('pomodoroStatus').textContent=panelText({idle:'准备专注',running:'专注中',paused:'已暂停',break:'专注到点'}[view.phase])+' · '+formatFocusTime(view.seconds);
    $('pomodoroStorage').hidden=view.writable;
  }
  for(const button of focusModes)button.addEventListener('click',()=>focusTimer.setMode(button.dataset.timerMode));
  $('pomodoroMinutes').addEventListener('change',event=>focusTimer.setMinutes(Number(event.target.value)));
  $('pomodoroToggle').addEventListener('click',()=>{Sound.ensure();focusTimer.toggle();});
  $('pomodoroReset').addEventListener('click',focusTimer.reset);
  window.addEventListener(focusTimerEvent,event=>syncFocusSettings(event.detail));
  syncFocusSettings(focusTimer.get());
  const pageContexts={
    home:'今天，也给自己一小段时间',
    journey:'把每一份认真，留在路上',
    circle:'和熟悉的人，一起慢慢来'
  };
  function toast(text){
    $('toast').textContent=text;$('toast').hidden=false;clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>{$('toast').hidden=true;},5000);
  }
  async function change(fn) {
    try {const result=await Store.transaction(fn);render();return result;}
    catch(error){toast(error.message);throw error;}
  }
  function dismiss(id){if($(id).open) $(id).close();}
  function pageFromUrl(url){
    if(readCircleLink(url)!==null)return 'circle';
    const requested=url.searchParams.get('page');
    return Object.hasOwn(pageContexts,requested)?requested:'home';
  }
  function navigate(target,writeHistory=true,hash=''){
    if(!Object.hasOwn(pageContexts,target))return;
    if(writeHistory){
      const url=new URL(location.href);
      url.searchParams.delete('view');
      if(target==='home')url.searchParams.delete('page');
      else url.searchParams.set('page',target);
      if(target==='journey')url.searchParams.set('tab','records');
      else url.searchParams.delete('tab');
      url.hash=hash;
      if(url.href!==location.href)history.pushState(history.state,'',url);
    }
    closeWuli();
    page=target;
    document.querySelectorAll('.page').forEach(el=>{el.hidden=el.id!==target;});
    document.querySelectorAll('.nav[data-page]').forEach(el=>{
      const active=el.dataset.page===target;
      el.classList.toggle('active',active);
      if(active)el.setAttribute('aria-current','page');
      else el.removeAttribute('aria-current');
    });
    $('pageContext').textContent=pageContexts[target];
    window.scrollTo(0,0);render();
    if(target==='circle')circle.handleRoute(new URL(location.href));
    if(target==='journey'&&hash==='#movement-record')journeyTraining.open();
    const anchor=hash&&$(hash.slice(1));
    if(anchor)anchor.scrollIntoView({block:'start'});
    if(target==='home'){
      void journeyMap.refresh().then(()=>{
        if(!anchor&&hash&&page==='home'&&location.hash===hash)$(hash.slice(1))?.scrollIntoView({block:'start'});
      });
    }
  }
  function showPageFromUrl(url){
    if(url.searchParams.get('view')==='diary'||url.hash==='#practiceDiary'){
      const diary=new URL('meridians.html#practiceDiary',url);
      const entry=url.searchParams.get('entry');
      if(entry)diary.searchParams.set('entry',entry);
      location.replace(diary.href);
      return;
    }
    if(url.hash==='#inlinePracticeAlbum'){
      url.searchParams.set('page','journey');
      url.searchParams.set('tab','records');
      url.hash='movement-record';
      history.replaceState(history.state,'',url);
    }
    const requestedPage=url.searchParams.get('page');
    const requestedTab=url.searchParams.get('tab');
    const oldWuliRoute=requestedPage==='wuli'||requestedPage==='journey'&&requestedTab==='wuli';
    if(oldWuliRoute||requestedPage==='journey'&&requestedTab!=='records'&&url.hash!=='#movement-record'){
      url.searchParams.delete('page');
      url.searchParams.delete('tab');
      url.hash=oldWuliRoute?'journey-week':url.hash||'homeJourney';
      history.replaceState(history.state,'',url);
    }
    const oldPetRoute=url.searchParams.get('page')==='workbuddy'||url.searchParams.get('view')==='workbuddy'||url.hash==='#workbuddy';
    const openPet=oldPetRoute||url.searchParams.get('pet')==='1'||url.searchParams.get('desktop')==='1';
    if(openPet){
      if(url.searchParams.get('page')==='workbuddy')url.searchParams.delete('page');
      if(url.searchParams.get('view')==='workbuddy')url.searchParams.delete('view');
      for(const key of ['pet','desktop'])url.searchParams.delete(key);
      if(['#workbuddy','#kanshan'].includes(url.hash))url.hash='';
      history.replaceState(history.state,'',url);
    }
    const wardrobeRoute=url.searchParams.get('page')==='wardrobe';
    const settingsRoute=url.searchParams.get('panel')==='settings';
    if(wardrobeRoute||settingsRoute){
      if(wardrobeRoute)url.searchParams.delete('page');
      if(settingsRoute)url.searchParams.delete('panel');
      history.replaceState(history.state,'',url);
    }
    const target=pageFromUrl(url);
    navigate(target,false,url.hash);
    if(wardrobeRoute)openWardrobe();
    if(settingsRoute)openSettings();
    if(openPet&&!session){
      if(focusTimer.get().mode==='relaxed')location.replace('pet.html');
      else pet.open();
    }
  }
  function homePracticeButton(){
    return $('choosePractice');
  }
  function deckProgress(cardMode){
    const lessons=cardSets[cardMode];
    const pending=lessons.filter(lesson=>!getState().cards[lesson.id]?.count);
    return {unlocked:lessons.length-pending.length,total:lessons.length,complete:!pending.length,next:pending[0]};
  }
  function startPracticeCheckIn(){
    startPractice(null);
  }
  function startOfficePractice(practice){
    startPractice(null,false,null,false,'',false,{practice});
  }
  function startFullCourse(courseMode){
    const lessons=courseMode==='standing'?D.lessons:D.seated;
    startPractice(lessons);
  }
  function render(){
    const state=getState();if(!state) return;
    formDraw.refresh();
    const stats=P.stats(state);
    $('weekDays').textContent=stats.days;$('weekMinutes').textContent=stats.minutes;$('cardCount').textContent=Object.keys(state.cards).length;
    if(page==='journey'){
      const count=Object.keys(state.cards).length;
      $('collectionCount').textContent=count+' / '+(D.seated.length+D.lessons.length)+' 式';
      journeyTraining.render(state.cards);
    }
    if($('wardrobeDialog').open)renderWardrobe(state);
    if(page==='circle')circle.render();
    drawIdle();drawPreviews();
  }
  function renderWardrobe(state){
    $('coinBalance').textContent=state.coins;
    const activeItems=D.shop.filter(item=>state.equipped[item.slot]===item.id);
    $('currentOutfit').textContent=activeItems.map(item=>item.name).join(' · ')||'原始造型';
    const shop=$('shop');
    const focused=shop.contains(document.activeElement)?document.activeElement.dataset.buy:null;
    const journeyOutfits=readJourneyOutfits();
    shop.innerHTML=D.shop.map(item=>{
      const owned=state.owned.includes(item.id)||journeyOutfits.has(item.id), wearing=state.equipped[item.slot]===item.id;
      const action=wearing?'卸下':owned?'穿戴':item.price+' 金币兑换';
      return '<article class="wardrobe-item'+(wearing?' wearing':'')+'"><div class="outfit-swatch"><canvas width="100" height="100" data-outfit-preview="'+item.id+'" aria-hidden="true"></canvas></div>'+
        '<h3>'+esc(item.name)+'</h3><button type="button" class="button" data-buy="'+item.id+'" aria-label="'+esc(action+' '+item.name)+'">'+action+'</button></article>';
    }).join('');
    if(focused)shop.querySelector('[data-buy="'+CSS.escape(focused)+'"]')?.focus({preventScroll:true});
  }
  function openWardrobe(){
    if(!getState()||session||$('focusBreakDialog').open||$('wardrobeDialog').open)return;
    $('wardrobeStatus').textContent='';
    $('wardrobeDialog').showModal();
    render();
  }
  function drawIdle(){
    const state=getState();
    if(state)wardrobeArt.update(state.equipped);
  }
  function drawPreviews(){
    const state=getState();if(!state||session)return;
    document.querySelectorAll('[data-pose-preview]').forEach(canvas=>{
      const lesson=[...D.lessons,...D.seated].find(item=>item.id===canvas.dataset.posePreview);
      const seated=lesson.id.startsWith('seat');
      const shown=lesson.steps.find(step=>!['rest','close','prayer'].includes(step.pose))||lesson.steps.find(step=>step.pose==='prayer')||lesson.steps[1];
      Avatar.draw(canvas,Avatar.interpolate(D.poses.rest,D.poses[shown.pose],1,seated),{}, {seated,preview:true,pose:shown.pose,handPose:D.handPoses?.[shown.pose]});
    });
    if(!$('wardrobeDialog').open)return;
    $('shop').querySelectorAll('[data-outfit-preview]').forEach(canvas=>{
      const item=D.shop.find(item=>item.id===canvas.dataset.outfitPreview);
      const outfit={[item.slot]:item.id};
      if(!wardrobeArt.preview(canvas,outfit))Avatar.draw(canvas,D.poses.rest,outfit,{preview:true,outfit:true});
    });
  }
  function openCard(id){
    const lesson=[...D.lessons,...D.seated].find(item=>item.id===id);if(!lesson) return;
    cardLesson=lesson;
    $('cardTitle').textContent=lesson.name;$('cardStory').textContent=lesson.story;$('cardTip').textContent=lesson.tip;
    const card=getState().cards[id];
    $('cardRecord').textContent=card?'首次收集 '+card.firstDate+' · 跟练 '+card.count+' 次 · 动作要点观察达标 '+card.verified+' 次':'完成一段练习后，这张卡就会收进你的动作手册。';
    $('practiceCard').hidden=false;
    $('cardDialog').showModal();
  }
  function openMasterCard(cardMode){
    cardLesson=null;
    $('cardTitle').textContent=(cardMode==='seated'?'一椅松风':'易筋经基础三势')+' · 三式合集';
    $('cardStory').textContent='三张招式卡已集齐。';
    $('cardTip').textContent=cardSets[cardMode].map(lesson=>lesson.name).join('、');
    $('cardRecord').textContent='';
    $('practiceCard').hidden=true;
    $('cardDialog').showModal();
  }
  function applyPanelLanguage(language){
    panelLanguage=language;
    for(const node of document.querySelectorAll('[data-panel-text]'))node.textContent=panelText(node.dataset.panelText);
    for(const node of document.querySelectorAll('[data-panel-aria]'))node.setAttribute('aria-label',panelText(node.dataset.panelAria));
    for(const id of ['activityDialog','settingsDialog','breakDialog','focusBreakCompletion','settingsBtn'])
      $(id).lang=language;
    document.querySelector('.topbar-tools').lang=language;
    QimaiReminder.setTranslator(panelText);
    syncFocusSettings(focusTimer.get());
    focusTimer.update();
    window.QimaiHomeI18n?.refresh?.();
  }
  function setSoundSettings(){
    const settings=getState().settings;
    const language=['zh-CN','en','ja','ko'].includes(settings.voiceLanguage)?settings.voiceLanguage:'zh-CN';
    if(panelLanguage!==language)applyPanelLanguage(language);
    $('settingLanguage').value=language;
    const playing=Boolean(session?.playing&&!session.waistCameraSetup);
    Sound.settings(settings,playing,session?.waist?'waist':'default');
    for(const [id,key] of [['settingVoice','voice'],['settingBreath','breath'],['settingMusic','music'],['breathToggle','breath']]) $(id).checked=settings[key];
    $('settingVolume').value=settings.volume;
    $('soundToggle').lang=language;
    $('soundToggle').textContent=panelText(settings.voice?'语音已开启':'开启语音');
    $('musicToggle').lang=language;
    $('musicToggle').textContent=panelText(settings.music?'关闭背景音乐':'开启背景音乐');
    $('voiceStatus').textContent=panelText(language==='zh-CN'?'内置中文口令支持离线播放。':'此语言使用设备语音，需安装对应语音。');
  }
  async function updateSound(key,value){
    try{await change(state=>{state.settings[key]=value;});}catch(_){}
    setSoundSettings();
  }
  let openingDaily=false,dailyResultRoute=null,dailyArrival=null;
  function returnToRecords(route=dailyResultRoute,entry=dailyArrival?.noteId){
    if(route&&route===dailyResultRoute&&dailyArrival)route.recordArrival(dailyArrival);
    dailyResultRoute=null;
    dailyArrival=null;
    const records=new URL('meridians.html#practiceDiary',location.href);
    if(entry)records.searchParams.set('entry',entry);
    location.replace(records.href);
  }
  async function startDaily(source='home',guided=false){
    if(session||openingDaily||requestingPractice)return;
    openingDaily=true;
    try{
      const {dailySession}=await import('./daily-practice.mjs');
      const {lessons,daily}=dailySession(source,mode);
      startPractice(lessons,false,daily,guided);
    }catch(error){toast('日柱小练暂未载入，请刷新后重试。');}
    finally{openingDaily=false;}
  }
  function selectedDeskScene(){
    try{
      const scene=window.localStorage.getItem('qimai.desk.scene.v1');
      return ['neck','back','afternoon'].includes(scene)?scene:'';
    }catch{return '';}
  }
  function startLockedPractice(id){
    if(session?.saving||requestingPractice)return;
    if(session)exitPractice(null,true);
    for(const dialog of document.querySelectorAll('dialog[open]:not(#focusBreakDialog)'))dialog.close();
    startPractice([D.seated[0]],false,null,false,id,true);
  }
  function startPractice(lessons,demo=false,daily=null,guided=false,focusBreakId='',micro=false,officeEntry=null){
    if(session||!getState()||requestingPractice)return;
    if(focusTimer.get().phase==='break'&&!focusBreakId){focusTimer.update();return;}
    if(demo){beginPractice(lessons,demo,daily,guided,focusBreakId,micro);return;}
    Sound.ensure();
    requestingPractice=true;
    pendingFocusCheckIn=focusBreakId;
    QimaiReminder.setBusy(true);
    dismiss('cardDialog');dismiss('resultDialog');
    practiceFeedback.ask({
      micro,
      readiness: lessons===null ? {preferSeated:!!officeEntry||prefersSeatedPractice(),officeEntry} : null,
      onStart:(tightnessBefore, selection)=>{
        requestingPractice=false;pendingFocusCheckIn='';
        const focus=focusTimer.get();
        if((focusBreakId && (focus.phase!=='break'||focus.cycleId!==focusBreakId)) ||
          (!focusBreakId && focus.phase==='break')){
          QimaiReminder.setBusy(false);focusTimer.update();return;
        }
        if(selection){
          const course=selection.mode==='seated'?D.seated:D.lessons;
          const office=selection.officePractice;
          if(office)mode=selection.mode;
          const selected=office?[officeLesson(office,mode)]:selection.micro?course.slice(0,1):selection.basic?course.slice(0,3):course;
          beginPractice(selected,selection.demo,daily,guided,focusBreakId,selection.micro,tightnessBefore,office);
        }else beginPractice(lessons,demo,daily,guided,focusBreakId,micro,tightnessBefore);
        focusTimer.update();
      },
      onCancel:()=>{
        requestingPractice=false;pendingFocusCheckIn='';
        QimaiReminder.setBusy(false);focusTimer.update();
      }
    });
    focusTimer.update();
  }
  function showSeatedShortDemo(visible){
    seatedShortDemo.hidden=!visible;
    $('practiceAvatar').hidden=visible;
  }
  function syncSeatedShortDemo(){
    if(!session?.useSeatedShortDemo){
      if(!seatedShortDemo.hasAttribute('src'))return;
      seatedShortDemo.pause();
      seatedShortDemo.removeAttribute('src');
      seatedShortDemo.load();
      showSeatedShortDemo(false);
      return;
    }
    if(!seatedShortDemo.hasAttribute('src'))seatedShortDemo.src='assets/reference/seated-short-demo.mp4';
    if(!session.playing||document.hidden){seatedShortDemo.pause();return;}
    if(!seatedShortDemo.error)void seatedShortDemo.play().catch(()=>{});
  }
  function beginPractice(lessons,demo,daily,guided,focusBreakId,micro,tightnessBefore,officePractice=null){
    closeWuli();
    pet.close();
    dismiss('cardDialog');dismiss('resultDialog');dismiss('settingsDialog');dismiss('activityDialog');
    const first=lessons[0];
    if(!daily&&!officePractice)mode=first.id.startsWith('seat')?'seated':'standing';
    const useSeatedShortDemo=officePractice?.id==='shoulder'&&mode==='seated';
    session={id:crypto.randomUUID(),startedAt:new Date().toISOString(),date:daily?.date||P.dayKey(),
      mode,scene:officePractice?.scene||selectedDeskScene(),revision:0,lastCheckpoint:0,methods:new Set(),startedMoves:new Set(),lessons,demo,daily,officePractice,index:0,phase:0,round:0,phaseElapsed:0,lessonElapsed:0,totalElapsed:0,
      stage:officePractice||daily&&guided?'run':'prepare',stageElapsed:0,previousPose:neutralPose(),playing:true,aiOn:false,aiEligible:false,challenge:!!daily&&!guided,checkedSteps:0,completedSteps:0,hold:{elapsed:0,lastAt:null},goodMs:0,completed:[],coins:0,verifiedCount:0,
      saving:false,lessonRecordId:crypto.randomUUID(),tightnessBefore,micro,useSeatedShortDemo,rounds:micro?1:D.rounds};
    session.focusBreakId=focusBreakId;
    session.waist=officePractice?.id==='waist';
    session.pli=createPLI(session.waist?'waist':mode,QimaiTrackingConfig);
    $('pliHint').textContent=session.waist?'肩线采样：让双肩清楚入镜，开始和结束时保持相同坐姿。':
      mode==='seated'?'立线测量：请让头、双肩和髋部入镜，开始和结束时自然坐稳几秒。':'立线测量：请让头到脚踝入镜，开始和结束时自然站稳几秒。';
    $('skeleton').setAttribute('aria-label',session.waist
      ?'蓝色圆点标记肩、肘、腕及下巴和颈部的估算位置'
      :'镜像骨骼，红点标记 33 个姿态关键点中可见的位置');
    session.officeObserver=officePractice?createOfficeObserver(officePractice.id,QimaiCoach.isVisible):null;
    const s=session;
    if(s.waist)waistCalibration?.begin({
      id:s.id,
      ready:()=>session===s&&s.aiOn&&s.playing&&!s.waistCameraSetup&&!s.saving,
      movement:()=>currentStep().name,
      count:()=>s.officeObserver.repetitions
    },$('cameraPanel'));
    else waistCalibration?.leave();
    $('practice').dataset.waist=String(session.waist);
    $('demoLabel').textContent=session.waist?'腰部三式 · 动作示范':'刘看山 · 镜像示范';
    $('practiceAvatar').setAttribute('aria-label',session.waist?'坐姿易筋经腰部三式示范':'刘看山分段动作示意动画');
    $('focusBreakCompletion').hidden=true;
    session.cardCollection=!demo&&!daily&&cardSets[mode].some(card=>lessons.some(lesson=>lesson.id===card.id));
    session.newCards=[];
    $('lessonQueue').hidden=lessons.length<2;
    QimaiReminder.setBusy(demo?'demo':true);
    $('practice').dataset.daily=String(!!daily);
    $('practice').dataset.officeCamera=String(!!session.officeObserver);
    $('practice').hidden=false;$('previewBadge').hidden=!demo;
    syncSeatedShortDemo();
    $('siteNavShell').inert=true;document.querySelector('.workspace').inert=true;
    document.body.style.overflow='hidden';$('practice').scrollTop=0;$('exitPractice').focus({preventScroll:true});
    $('cameraToggle').disabled=demo;$('cameraToggle').textContent=session.officeObserver?'开启摄像头检测':'开启摄像头';
    $('cameraPanel').hidden=demo;$('freePracticeToggle').disabled=demo;
    $('pausePractice').disabled=false;$('pausePractice').textContent='暂停';feedback=null;feedbackCode='';lastVideoTime=-1;lastModelAt=-1;lastAt=performance.now();drawSkeleton(null);
    Sound.ensure();
    if(session.waist){
      $('waistCameraEnable').disabled=false;
      $('waistCameraSkip').disabled=false;
      $('waistCameraStatus').textContent='还有 3 秒，未选择将无镜头开始。';
      waistCameraChoice.showModal();
      session.waistCameraSetup={until:performance.now()+waistChoiceMs,requestedAt:null,skipped:false};
    }
    setSoundSettings();
    if(session.waist)Sound.prepareWaist();
    updatePracticeUI(!session.waist);
    if(!daily&&!officePractice)Sound.speak(initialCue[mode]);
    frameId=requestAnimationFrame(tick);
  }
  function chooseWaistCamera(){
    const setup=session?.waistCameraSetup;
    const now=performance.now();
    if(!setup||setup.skipped||setup.requestedAt!==null||now>=setup.until)return;
    setup.requestedAt=now;
    $('waistCameraEnable').disabled=true;
    $('waistCameraSkip').focus();
    $('waistCameraStatus').textContent='正在准备摄像头。请在浏览器中允许访问，或直接跟练。';
    // Request permission directly from the button gesture, before awaiting anything.
    void toggleCamera();
  }
  function skipWaistCamera(){
    const s=session;
    const setup=s?.waistCameraSetup;
    if(!setup||setup.skipped)return;
    setup.skipped=true;
    if(cameraLoading||s.aiOn)stopCamera();
    s.officeCameraError='';
    $('waistCameraEnable').disabled=true;
    $('waistCameraSkip').disabled=true;
    $('waistCameraStatus').textContent='将无镜头开始跟练。';
  }
  function tickWaistCameraSetup(s,now){
    if(document.hidden)return;
    const setup=s.waistCameraSetup;
    if(now<setup.until){
      if(setup.requestedAt===null&&!setup.skipped){
        const remaining=Math.ceil((setup.until-now)/1000);
        const message='还有 '+remaining+' 秒，未选择将无镜头开始。';
        if($('waistCameraStatus').textContent!==message)$('waistCameraStatus').textContent=message;
      }
      return;
    }
    if(cameraLoading){
      if(now-setup.requestedAt<waistCameraTimeoutMs)return;
      stopCamera();
      s.officeCameraError='摄像头准备超时，已继续无镜头跟练。可随时重新开启。';
    }
    s.waistCameraSetup=null;
    if(s.aiOn)s.cameraUsed=true;
    waistCameraChoice.close();
    Sound.start();
    updatePracticeUI(true);
  }
  function trackActiveTime(s,dt){
    if (dt<=0)return;
    s.lessonElapsed+=dt;s.totalElapsed+=dt;
    if(s.demo)return;
    s.startedMoves.add(s.index);
    s.methods.add((s.officeObserver&&s.aiOn)||(s.challenge&&s.lessons[s.index].ai)?'camera':'free');
    checkpoint(s);
  }
  const recordedSeconds=s=>s.officePractice?Math.floor(s.totalElapsed+.0001):Math.round(s.totalElapsed);
  function checkpoint(s,force=false){
    if(!s || s.demo || !(s.totalElapsed>0 || s.completed.length))return null;
    // Periodic and exit checkpoints share this attempt's UUID. Active seconds exclude
    // preparation, pauses, hidden tabs and time spent waiting to switch the camera on.
    if(!force && s.revision && s.totalElapsed-s.lastCheckpoint<5)return s.id;
    const kind=s.daily?'daily':s.lessons.length===1?'single':'course';
    const title=s.daily?s.daily.pillar+'日 · 日柱小练':kind==='single'?s.lessons[0].name:
      s.mode==='seated'?'一椅松风':s.lessons.length===3?'站姿易筋经 · 基础三势':'站姿易筋经 · 十二势';
    const moves=s.lessons.map((lesson,i)=>{
      const done=s.completed[i] || (i===s.index?s.pendingMove:null);
      const status=done?(done.verified?'verified':'followed'):
        s.startedMoves.has(i)?'partial':'unstarted';
      return {id:lesson.id,name:lesson.name,status};
    });
    const method=s.methods.size>1?'mixed':s.methods.has('camera')?'camera':'free';
    s.noteStored=savePractice({
      id:s.id,revision:++s.revision,startedAt:s.startedAt,endedAt:s.endedAt || new Date().toISOString(),date:s.date,
      kind,mode:s.mode,method,scene:s.scene,title,pillar:s.daily?.pillar||'',seconds:recordedSeconds(s),moves,
      officePractice:s.officePractice?.id,
      focusCycleId:s.focusBreakId || undefined,
      officeObservations:s.officeObserver?.repetitions,
      status:moves.every(move=>move.status==='verified'||move.status==='followed')?'complete':'partial',
      points:moves.filter(move=>move.status==='verified').length,coins:s.coins,
      tightnessBefore:s.tightnessBefore,tightnessAfter:s.tightnessAfter,
      courseKey:[kind,s.mode,method,...s.lessons.map(move=>move.id)].join('/')
    });
    s.lastCheckpoint=s.totalElapsed;
    return s.id;
  }
  function updateDailyUI(announce){
    const s=session,d=s.daily,lesson=currentLesson(),step=currentStep();
    const prepare=s.stage==='prepare';
    $('practiceKind').textContent=d.pillar+'日 · 日柱小练';
    $('practiceName').textContent=lesson.name;
    $('sessionProgress').textContent=(s.index+1)+' / '+s.lessons.length;
    $('stepLabel').textContent='第 '+(s.index+1)+' / 3 式 · '+(prepare?'先看完整示范':s.challenge?'摄像头动作检验':'自由跟练');
    $('stepCue').textContent=step.cue;
    $('lessonTip').textContent=step.tip;
    $('phaseDots').innerHTML=s.lessons.map((_,i)=>'<span class="phase-dot '+(i<=s.index?'active':'')+'"></span>').join('');
    $('lessonQueue').innerHTML=s.lessons.map((item,i)=>'<span class="queue-item '+(i===s.index?'active':i<s.index?'done':'')+'">'+(i<s.index?'✓ ':'')+esc(item.name)+'</span>').join('');
    $('breathLabel').textContent='自然呼吸';
    $('breathToggleText').textContent='自然呼吸语音提醒';
    $('breathHelp').textContent='保持舒适幅度，按自己的节奏练习。';
    $('breathOrb').classList.remove('inhale');
    $('freePracticeToggle').textContent=s.challenge?'切换自由跟练':'从第一式重新开始动作检验';
    renderObservation();
    if(announce&&prepare)Sound.speak('先看'+lesson.name+'。'+step.cue);
    if(announce&&!prepare&&!Sound.isSpeaking?.())Sound.speak(step.cue+(getState().settings.breath?' 保持自然呼吸。':''));
  }
  function currentLesson(){return session.lessons[session.index];}
  function currentStep(){return currentLesson().steps[session.phase];}
  const moveSeconds=()=>QimaiMotion.duration(currentStep(),mode==='seated')/1000+(mode==='seated'?.7:.45);
  const transitionSeconds=()=>currentStep().pose===session.previousPose&&!currentStep().via?.length?0:moveSeconds();
  const phaseSeconds=()=>session.officePractice?currentStep().seconds:session.micro?microStepSeconds[session.phase]:moveSeconds()+(mode==='seated'?3.5:4);
  const checkingPose=s=>s.challenge&&currentLesson().ai&&!s.demo;
  function drawPracticeTimer(s,label,seconds){
    const displayLabel=s.saving?'正在保存':!s.playing?(s.focusBreakId&&!$('focusBreakCompletion').hidden?'已完成':'已暂停'):label;
    const value=s.saving||seconds===null?null:String(Math.max(0,Math.ceil(seconds))).padStart(2,'0');
    const timerLabel=$('practiceTimerLabel'),timerValue=$('practiceTimerValue'),timerSeconds=$('practiceTimerSeconds');
    if(timerLabel.textContent!==displayLabel)timerLabel.textContent=displayLabel;
    timerValue.hidden=value===null;
    if(value!==null&&timerSeconds.textContent!==value)timerSeconds.textContent=value;
  }
  function updateCourseTimer(s){
    if(s.waist){
      const total='剩余 '+Math.max(0,Math.ceil(officePracticeSeconds-s.totalElapsed))+' 秒';
      if($('sessionProgress').textContent!==total)$('sessionProgress').textContent=total;
      drawPracticeTimer(s,cameraLoading?'摄像头准备中':'本式剩余',phaseSeconds()-s.phaseElapsed);
      return;
    }
    if(s.officePractice){
      drawPracticeTimer(s,cameraLoading?'摄像头准备中':'跟练剩余',officePracticeSeconds-s.totalElapsed);
      return;
    }
    if(s.stage!=='run'){
      drawPracticeTimer(s,stageLabels[s.stage],stageSeconds[s.stage]-s.stageElapsed);
      return;
    }
    const transition=transitionSeconds();
    if(s.phaseElapsed<transition){
      drawPracticeTimer(s,'跟随动作',transition-s.phaseElapsed);
    }else if(checkingPose(s)&&!s.hold.complete){
      drawPracticeTimer(s,feedback?.ready?'保持':'动作到位后计时',
        feedback?.ready?(QimaiCoach.holdMs-s.hold.elapsed)/1000:null);
    }else if(checkingPose(s)&&!s.micro){
      drawPracticeTimer(s,'动作到位',null);
    }else{
      const relaxing=['seatRest','close','rest','ready'].includes(currentStep().pose);
      drawPracticeTimer(s,relaxing?'放松':'保持',phaseSeconds()-s.phaseElapsed);
    }
  }
  function updatePracticeUI(announce=false){
    const s=session;if(!s) return;
    if(s.daily){updateDailyUI(announce);return;}
    const lesson=currentLesson(),step=currentStep(),settings=getState().settings;
    s.officeObserver?.setMotion(step.motion);
    $('practiceKind').textContent=s.officePractice?'60 秒快练 · '+(mode==='seated'?'坐姿':'站姿'):
      (s.demo?'演示 · ':mode==='seated'?'坐姿改编 · ':'站姿易筋经 · ')+(stageLabels[s.stage]||'第 '+(s.index+1)+' 段');
    $('practiceName').textContent=lesson.name;
    $('sessionProgress').textContent=(s.index+1)+' / '+s.lessons.length;
    $('lessonTip').textContent='本步要领：'+(s.officePractice?.tip||step.tip||QimaiCoach.tip(step.check));
    const stepNumber='步骤 '+(s.phase+1)+' / '+lesson.steps.length;
    $('stepLabel').textContent=s.stage==='prepare'?'预备 · 找到舒适的位置':s.stage==='rest'?'下一式 · '+lesson.name:
      s.stage==='closing'?'收势 · 放松回落':s.rounds===1?stepNumber:'第 '+(s.round+1)+' 遍 · '+stepNumber;
    let cue=s.stage==='prepare'?initialCue[mode]:s.stage==='rest'?restCue:s.stage==='closing'?closingCue:step.cue;
    if(mode==='seated') cue=cue.replace('站姿可轻提脚跟','保持坐稳');
    $('stepCue').textContent=cue;
    const breath=settings.breath&&s.stage==='run'?step.breath:'自然呼吸';
    $('breathLabel').textContent=breath;
    $('breathToggleText').textContent=mode==='standing'?'自然呼吸语音提醒':'轻柔吸气 / 呼气提示';
    $('breathHelp').textContent=mode==='standing'?'参考视频采用自然呼吸；开启后随动作口令提醒。动作以舒适为度。':'默认自然呼吸，可选提示仅作节奏参考。动作以舒适为度。';
    $('breathOrb').classList.toggle('inhale',settings.breath&&breath.includes('吸气'));
    $('phaseDots').innerHTML=lesson.steps.map((_,i)=>'<span class="phase-dot '+(i<=s.phase?'active':'')+'"></span>').join('');
    if(s.waist){
      $('stepLabel').textContent='第 '+(s.phase+1)+' 式 / 3　·　每式 20 秒';
      $('stepCue').textContent=step.name;
      $('lessonTip').textContent=step.cue+step.tip;
      $('phaseDots').innerHTML=lesson.steps.map((move,index)=>
        '<span class="waist-phase" aria-current="'+(index===s.phase?'step':'false')+'">0'+(index+1)+' '+esc(move.name)+'</span>'
      ).join('');
    }
    $('freePracticeToggle').textContent=s.challenge?'仅跟练，不判定通关':'开启逐步通关，从本式重新开始';
    renderObservation();
    $('lessonQueue').innerHTML=s.lessons.map((item,i)=>'<span class="queue-item '+(i===s.index?'active':i<s.index?'done':'')+'">'+(i<s.index?'✓ ':'')+esc(item.name)+'</span>').join('');
    updateCourseTimer(s);
    if(announce&&s.stage==='run'&&!s.waist){
      Sound.speak(cue+(settings.breath?'。'+step.breath:''));
    }
    if(announce&&(s.stage==='rest'||s.stage==='closing'))Sound.speak(cue);
  }
  function resetHold(){
    observationEpoch++;
    poseEvaluator.reset();
    if(!session)return;
    if(session.daily){
      session.daily.evaluator.reset();
      session.daily.progress=0;
    }
    session.hold={elapsed:0,lastAt:null};
    session.goodMs=0;
  }
  function renderObservation(){
    const s=session;
    if(s?.waist)waistCalibration?.refresh();
    $('skeletonStage').hidden=!s?.aiOn;
    if(!s||s.demo)return;
    $('cameraActions').hidden=!!s.officePractice||s.stage==='closing'||(!s.daily&&!s.aiOn&&!s.challenge);
    let message='开启后可查看本机识别的骨骼。';
    if(cameraLoading)message='正在准备摄像头，请稍候。';
    else if(!s.playing)message='练习已暂停。';
    else if(s.aiOn&&s.stage==='closing')message='请回到开始时的自然姿势，保持到收势结束。';
    else if(s.officeObserver){
      message=feedback?.message||s.officeCameraError||
        (s.waist&&!s.aiOn?'正在无镜头跟练，可随时开启摄像头检测。':s.officeObserver.frameHint);
      if(s.aiOn)message+=' 已识别 '+s.officeObserver.repetitions+' 次。';
    }
    else if(s.aiOn){
      const framing=s.daily?'请正对镜头，让头、双肩、手肘、双手和腰部入镜。':
        mode==='seated'?'请让头、双肩、手肘和双手入镜。':'请后退一点，让身体完整入镜。';
      if(s.daily&&s.stage==='prepare')message='先看完整示范，再开始本式。';
      else if(s.challenge&&s.hold.complete&&feedback?.ready)message='动作已到位，准备下一步。';
      else message=feedback?.message||framing;
    }else if(s.daily?.cameraError)message=s.daily.cameraError;
    else if(s.challenge)message='开启摄像头后开始动作检验。';
    const cue=$('cameraFeedback');
    if(cue.textContent!==message)cue.textContent=message;
  }
  function watchDailyFrames(s,video,request){
    if(!s.daily||!video.requestVideoFrameCallback)return;
    const d=s.daily;
    d.presentedFrames=0;d.consumedFrame=0;
    function presented(_time,metadata){
      if(session!==s||request!==cameraRequest)return;
      d.presentedFrames=metadata.presentedFrames;
      d.frameRequest=video.requestVideoFrameCallback(presented);
    }
    d.frameRequest=video.requestVideoFrameCallback(presented);
  }
  function stopCamera(){
    $('cameraPanel').querySelector('.camera-notice')?.remove();
    session?.pli.clearFrame();
    cameraRequest++;cameraLoading=false;
    if(session?.daily?.frameRequest!=null){
      $('video').cancelVideoFrameCallback?.(session.daily.frameRequest);
      session.daily.frameRequest=null;
    }
    if(stream)stream.getTracks().forEach(track=>track.stop());
    stream=null;$('video').srcObject=null;
    if(session){session.aiOn=false;session.aiEligible=false;session.officeObserver?.reset();if(!session.daily)session.challenge=false;}
    feedback=null;resetHold();drawSkeleton(null);
    $('cameraToggle').disabled=!!session?.demo;
    $('cameraToggle').textContent=session?.officeObserver?'开启摄像头检测':'开启摄像头';renderObservation();
  }
  async function toggleCamera(){
    if(!session||session.demo||cameraLoading)return;
    if(stream){stopCamera();updatePracticeUI();return;}
    const s=session,request=++cameraRequest;let acquired=null;
    const errorPrefix='AI 反馈未开启。';
    if($('toast').textContent.startsWith(errorPrefix))$('toast').hidden=true;
    if(s.daily)s.daily.cameraError='';
    if(s.officeObserver){s.officeCameraError='';s.officeObserver.reset();}
    cameraLoading=true;$('cameraToggle').disabled=true;$('cameraToggle').textContent='正在打开摄像头';renderObservation();
    const stale=()=>session!==s||request!==cameraRequest;
    QimaiCameraAccess.notice($('cameraToggle').closest('.camera-heading'));
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw Error('请在支持摄像头的浏览器中单独打开本站 HTTPS 链接。');
      acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960},height:{ideal:720},frameRate:{ideal:30,max:30}},audio:false});
      if(stale()){acquired.getTracks().forEach(track=>track.stop());return;}
      stream=acquired;
      if(!model){
        if(!modelPromise)modelPromise=QimaiTracker.create().catch(error=>{modelPromise=null;throw error;});
        model=await modelPromise;
      }
      if(stale()){acquired.getTracks().forEach(track=>track.stop());return;}
      $('video').srcObject=acquired;await $('video').play();
      if(stale()){acquired.getTracks().forEach(track=>track.stop());return;}
      watchDailyFrames(s,$('video'),request);
      if(!s.waistCameraSetup)s.cameraUsed=true;
      s.aiOn=true;s.aiEligible=s.checkedSteps===0;resetHold();lastVideoTime=-1;lastModelAt=performance.now();lastResultAt=lastModelAt;lastCaptureAt=-1;feedback=null;
      // 普通课程默认自由跟练，摄像头开启后可检验原有动作要点。
      if(!s.daily&&!s.officePractice)s.challenge=true;
      $('cameraToggle').textContent='关闭摄像头';updatePracticeUI();
    }catch(error){
      if(acquired)acquired.getTracks().forEach(track=>track.stop());
      if(!stale()){
        const message=error.name==='NotAllowedError'?'请在浏览器设置中允许摄像头后重试。':error.message;
        if(s.daily)s.daily.cameraError=message;
        if(s.officeObserver)s.officeCameraError=message;
        stopCamera();toast(errorPrefix+message);
      }
    }finally{
      if(request===cameraRequest){cameraLoading=false;$('cameraToggle').disabled=!!session?.demo;renderObservation();}
    }
  }
  const bonePaths=[
    [7,3,2,1,0,4,5,6,8],[9,10],
    [15,13,11,12,14,16],[15,17,19,15,21],[16,18,20,16,22],
    [27,25,23],[24,26,28],[27,29,31,27],[28,30,32,28]
  ];
  function drawWaistSkeleton(ctx,points,shoulders,scale){
    const [leftShoulder,rightShoulder,leftElbow,rightElbow,leftWrist,rightWrist]=points.slice(11,17);
    let chin=null,neck=null;
    if(shoulders){
      const width=Math.hypot(leftShoulder[0]-rightShoulder[0],leftShoulder[1]-rightShoulder[1]);
      const mouthLeft=points[9],mouthRight=points[10];
      if(mouthLeft&&mouthRight){
        const mouth=mouthLeft.map((value,index)=>(value+mouthRight[index])/2);
        chin=mouth.map((value,index)=>value+(shoulders[index]-value)*.22);
      }
      neck=chin?shoulders.map((value,index)=>value+(chin[index]-value)*.28):
        [shoulders[0],shoulders[1]-width*.10];
    }
    const paths=[[leftWrist,leftElbow,leftShoulder,rightShoulder,rightElbow,rightWrist],[chin,neck,shoulders]];
    ctx.lineCap='round';
    ctx.beginPath();
    for(const path of paths){
      for(let i=1;i<path.length;i++){
        if(!path[i-1]||!path[i])continue;
        ctx.moveTo(...path[i-1]);ctx.lineTo(...path[i]);
      }
    }
    ctx.strokeStyle='#fff';ctx.lineWidth=4.6*scale;ctx.stroke();
    ctx.strokeStyle='#0264cc';ctx.lineWidth=2.5*scale;ctx.stroke();
    for(const point of [chin,neck,leftShoulder,rightShoulder,leftElbow,rightElbow,leftWrist,rightWrist]){
      if(!point)continue;
      ctx.beginPath();ctx.arc(...point,6.5*scale,0,Math.PI*2);
      ctx.fillStyle='#0074e8';ctx.fill();
      ctx.strokeStyle='#fff';ctx.lineWidth=1.8*scale;ctx.stroke();
    }
  }
  function drawSkeleton(landmarks){
    const canvas=$('skeleton'),ctx=canvas.getContext('2d'),rect=canvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    const dpr=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(rect.width*dpr)||canvas.height!==Math.round(rect.height*dpr)){canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,rect.width,rect.height);
    if(!landmarks)return;
    // Match CSS object-fit:contain on the live camera feed so the stick figure lands on the body.
    const ratio=($('video').videoWidth||640)/($('video').videoHeight||480),w=Math.min(rect.width,rect.height*ratio),h=w/ratio,ox=(rect.width-w)/2,oy=(rect.height-h)/2;
    const points=landmarks.slice(0,33).map(point=>QimaiCoach.isVisible(point)?
      [ox+(1-point.x)*w,oy+point.y*h]:null);
    const center=(left,right)=>left&&right&&[(left[0]+right[0])/2,(left[1]+right[1])/2];
    const shoulders=center(points[11],points[12]);
    const scale=Math.max(.8,Math.min(1.6,h/300));
    if(session?.waist){drawWaistSkeleton(ctx,points,shoulders,scale);return;}
    const hips=center(points[23],points[24]);
    ctx.lineCap='round';
    ctx.beginPath();
    function connect(start,end){
      if(!start||!end)return;
      ctx.moveTo(...start);ctx.lineTo(...end);
    }
    for(const path of bonePaths){
      for(let index=1;index<path.length;index++)connect(points[path[index-1]],points[path[index]]);
    }
    if(shoulders&&hips){
      const waist=hips.map((coordinate,index)=>coordinate+(shoulders[index]-coordinate)*.24);
      connect(shoulders,waist);
      connect(waist,points[23]);
      connect(waist,points[24]);
    }else connect(points[23],points[24]);
    ctx.strokeStyle='#fff9';ctx.lineWidth=3.2*scale;ctx.stroke();
    ctx.strokeStyle='#cf3932';ctx.lineWidth=1.9*scale;ctx.stroke();
    const highlighted=new Set(feedback?.joints||[]);
    points.forEach((point,id)=>{
      if(!point)return;
      const small=id<11||(id>=17&&id<=22)||id>=29;
      const radius=(small?1.8:4)*scale;
      ctx.beginPath();ctx.arc(...point,radius,0,Math.PI*2);
      ctx.fillStyle='#d43128';ctx.fill();
      ctx.strokeStyle=highlighted.has(id)?'#ffbf53':'#fff9';
      ctx.lineWidth=highlighted.has(id)?2.5:(small ? .5 : 1);ctx.stroke();
    });
  }
  function detect(now){
    const s=session,video=$('video');if(!s.aiOn||!model)return;
    const liveTrack=()=>stream?.getVideoTracks().some(t=>t.readyState==='live'&&t.enabled&&!t.muted);
    if(!liveTrack()){
      if(feedback?.code!=='interrupted'){
        s.officeObserver?.reset();
        resetHold();feedback={code:'interrupted',tracking:false,message:'摄像头信号已中断，请重新开启或恢复画面。'};
        drawSkeleton(null);renderObservation();
      }
      return;
    }
    if(lastResultAt>=0&&now-lastResultAt>QimaiCoach.staleMs&&feedback?.code!=='stale'){
      s.officeObserver?.reset();
      resetHold();feedback={code:'stale',ready:false,tracking:false,checks:[],message:'画面暂时中断，请保持入镜；恢复后重新确认动作',joints:[]};
      drawSkeleton(null);renderObservation();
    }
    // 最多约 20 次/秒，只处理最新帧；推理与动画分离，低性能设备自动放慢采样。
    if(inferencePending||video.readyState<2||lastVideoTime===video.currentTime||now-lastCaptureAt<(model.intervalMs||QimaiTrackingConfig.frameIntervalMs))return;
    if(s.daily?.presentedFrames!==undefined){
      if(s.daily.presentedFrames===s.daily.consumedFrame)return;
      s.daily.consumedFrame=s.daily.presentedFrames;
    }
    lastVideoTime=video.currentTime;lastCaptureAt=now;
    const epoch=observationEpoch,target=currentStep().check,aspect=(video.videoWidth||640)/(video.videoHeight||480);
    // Camera preview stays live while paused; scoring only advances during active practice.
    const cameraLive=()=>session===s&&s.aiOn&&liveTrack()&&epoch===observationEpoch;
    const scoring=()=>cameraLive()&&s.playing&&!s.saving&&!document.hidden;
    inferencePending=true;lastInferenceTs=Math.max(now,lastInferenceTs+1);
    (async()=>{
      try{
        const result=await model.detectForVideo(video,lastInferenceTs);
        if(!cameraLive()||performance.now()-now>QimaiCoach.staleMs)return;
        const landmarks=result.landmarks?.[0];lastModelAt=now;lastResultAt=performance.now();
        if(!scoring()){
          drawSkeleton(landmarks);
          return;
        }
        s.pli.observe(landmarks,aspect,s.waist?lastResultAt:now);
        if(s.stage==='closing'||(s.officePractice&&!s.officeObserver)){
          drawSkeleton(landmarks);return;
        }
        if(s.officeObserver){
          feedback=s.officeObserver.update(landmarks,now,aspect,!!currentStep().motion);
          if(s.waist)waistCalibration?.sample(feedback,result.modelVariant,model.backend);
          drawSkeleton(landmarks);renderObservation();return;
        }
        if(s.daily){
          const evaluate=s.challenge&&s.stage==='run';
          const result=evaluate?s.daily.evaluator.update(landmarks,now,aspect):null;
          s.daily.progress=result?.progress||0;
          feedback={code:'daily',ready:!!result?.complete,tracking:result?.tracking??!!landmarks,
            message:result?.tip||'请让肩、肘、手和腰部清晰入镜。'};
          drawSkeleton(landmarks);renderObservation();
          if(result?.complete&&result.tracking){completeDailyMove(s,true);return;}
          if(result?.tip&&result.tip!==s.daily.spoken&&now-lastSpokenFeedback>6500&&!Sound.isSpeaking?.()){
            Sound.speak(result.tip);s.daily.spoken=result.tip;lastSpokenFeedback=now;
          }
          return;
        }
        feedback=currentLesson().ai?poseEvaluator.evaluate(landmarks,target,mode,aspect,{worldLandmarks:result.worldLandmarks?.[0],timestamp:now,verification:true}):{code:'guided',ready:false,tracking:!!landmarks,checks:[],joints:[],message:landmarks?'已捕捉骨骼，本段按节奏跟练，不计 AI 通关':'请进入镜头，让上半身清晰可见'};
        if(feedback.ready&&currentStep().tip)feedback.message='关键动作已识别。要领：'+currentStep().tip;
        const canHold=checkingPose(s)&&s.stage==='run'&&s.phaseElapsed>=transitionSeconds();
        s.hold=QimaiCoach.advanceHold(s.hold,canHold?feedback:{ready:false,hardFailure:true},now);s.goodMs=s.hold.elapsed;
        drawSkeleton(feedback.displayLandmarks||landmarks);
        if(feedback.code!==feedbackCode){feedbackCode=feedback.code;feedbackSince=now;}
        renderObservation();
        if(canHold&&!feedback.ready&&feedback.tracking&&!Sound.isSpeaking?.()&&now-feedbackSince>550&&now-lastSpokenFeedback>9500){Sound.speak(feedback.message);lastSpokenFeedback=now;}
      }catch(error){
        if(!cameraLive())return;
        if(s.officeObserver&&/webgl|activeTexture|getShaderInfoLog|kGpuService/i.test(String(error?.message??error))){
          model?.close?.();
          model=null;modelPromise=null;
          stopCamera();
          s.officeCameraError='当前浏览器无法启动姿态识别所需的图形支持。你可以继续跟练，或在支持 WebGL 的浏览器中重试。';
          renderObservation();return;
        }
        resetHold();feedback={code:'error',ready:false,tracking:false,checks:[],joints:[],message:'识别暂时中断，请重新入镜；恢复后重新确认动作'};drawSkeleton(null);renderObservation();
      }finally{inferencePending=false;}
    })();
  }
  function completeDailyMove(s,verified){
    const lesson=currentLesson();
    s.completed.push({id:lesson.id,name:lesson.name,verified});
    if(verified)s.verifiedCount++;
    if(s.completed.length===s.lessons.length){finishPractice();return;}
    s.index++;s.lessonElapsed=0;checkpoint(s,true);s.phaseElapsed=0;s.stageElapsed=0;s.stage=s.challenge?'prepare':'run';
    resetHold();feedback=null;s.daily.spoken='';
    s.daily.evaluator=window.QimaiDailyEvaluator.create(currentLesson().id,mode);
    if(verified)Sound.chime();
    updatePracticeUI(true);
  }
  function tickDaily(s,now,dt){
    const duration=currentLesson().duration;
    // Present every part of the sequence once; repeat at practice speed while waiting for the camera.
    const intro=Math.min(6,duration);
    if(s.playing&&!document.hidden){
      s.stageElapsed+=dt;
      if(s.stage==='prepare'&&s.stageElapsed>=intro&&s.aiOn){
        s.stage='run';s.stageElapsed=0;s.phaseElapsed=0;resetHold();feedback=null;updatePracticeUI(true);
      }else if(s.stage==='run'){
        s.phaseElapsed+=dt;
        if(!s.challenge||s.aiOn)trackActiveTime(s,dt);
        if(!s.challenge&&s.phaseElapsed>=currentLesson().duration)completeDailyMove(s,false);
      }
      if(session!==s)return;
    }
    if(s.aiOn)detect(now);
    const lesson=currentLesson(),elapsed=s.stage==='run'?s.phaseElapsed:0;
    const demoElapsed=s.stage==='run'?elapsed:s.stageElapsed<intro?s.stageElapsed*lesson.duration/intro:s.stageElapsed-intro;
    const frame=s.daily.sample(lesson.id,demoElapsed,mode);
    Avatar.draw($('practiceAvatar'),frame.points,getState().equipped,{
      seated:mode==='seated',practice:true,pose:'daily-'+lesson.id,time:now,handPose:frame.handPose
    });
    const part=s.challenge?s.daily.progress:Math.min(1,elapsed/lesson.duration);
    $('sessionBar').style.width=(s.index+part)/s.lessons.length*100+'%';
    if(s.stage==='prepare'){
      drawPracticeTimer(s,s.stageElapsed<intro?'先看示范':'等待入镜',s.stageElapsed<intro?intro-s.stageElapsed:null);
    }else drawPracticeTimer(s,s.challenge?'动作观察':'跟随动作',s.challenge?null:lesson.duration-elapsed);
    frameId=requestAnimationFrame(tick);
  }
  function tick(now){
    const s=session;if(!s)return;
    const previousTick=lastAt;
    const dt=Math.min(.2,Math.max(0,(now-lastAt)/1000));lastAt=now;
    if(s.waistCameraSetup){
      tickWaistCameraSetup(s,now);
      frameId=requestAnimationFrame(tick);
      return;
    }
    if(s.demo||!s.playing||s.saving||document.hidden||cameraLoading)s.pli.clearFrame();
    else if(!s.officePractice)s.pli.advance(Math.max(0,now-previousTick),now);
    if(s.daily){tickDaily(s,now,dt);return;}
    if(s.playing&&!s.saving&&!document.hidden&&!(s.officePractice&&cameraLoading)){
      s.stageElapsed+=dt;
      if((s.stage==='prepare'||s.stage==='rest')&&s.stageElapsed>=stageSeconds[s.stage]){
        s.stage='run';s.stageElapsed=0;s.aiEligible=s.aiOn;resetHold();feedback=null;updatePracticeUI(true);
      }else if(s.stage==='closing'&&s.stageElapsed>=stageSeconds.closing){
        if(!s.focusBreakId){finishPractice();return;}
        s.playing=false;
        Sound.stop();stopCamera();
        $('pausePractice').disabled=true;
        $('stepCue').textContent='收势完成，请确认后解锁页面';
        $('focusBreakCompletion').hidden=false;
        $('completeFocusBreak').focus({preventScroll:true});
      }
      else if(s.stage==='run'){
        const active=s.officePractice?Math.min(dt,Math.max(0,phaseSeconds()-s.phaseElapsed)):dt;
        s.phaseElapsed+=dt;
        if(s.officePractice)s.pli.advance(active*1000,now);
        if(!s.challenge||s.aiOn||!currentLesson().ai)trackActiveTime(s,active);
      }
      if(s.stage==='run'){
        const gated=checkingPose(s);
        const ready=s.aiOn&&s.hold.complete&&feedback?.ready&&now-lastResultAt<=400&&now-lastModelAt<=QimaiCoach.staleMs;
        const elapsed=s.phaseElapsed>=(gated&&!s.micro?transitionSeconds():phaseSeconds());
        const cueFinished=!Sound.isSpeaking?.()||s.phaseElapsed>=phaseSeconds();
        if(elapsed&&(!gated||ready&&cueFinished))advancePhase();
      }
    }
    if(s.aiOn)detect(now);
    if(session!==s)return;
    if(s.waist){
      const step=currentStep();
      drawWaist($('practiceAvatar'),step,s.phaseElapsed);
      const guide=waistGuide(step,s.phaseElapsed);
      if($('breathLabel').textContent!==guide.cue){
        $('breathLabel').textContent=guide.cue;
        $('breathOrb').classList.toggle('inhale',guide.cue.includes('吸气'));
      }
      if(s.stage==='run'&&s.playing&&!s.saving&&!document.hidden&&!cameraLoading&&s.waistVoiceCue!==guide.voice){
        s.waistVoiceCue=guide.voice;
        if(guide.voice&&!Sound.isSpeaking())Sound.speak(guide.voice,{waist:true});
      }
    }else if(!$('practiceAvatar').hidden){
      const seated=mode==='seated';
      const moving=s.stage==='run'&&!s.saving;
      const step=moving?currentStep():{pose:s.stage==='closing'?neutralPose():s.previousPose};
      const motionTime=moving?transitionSeconds():s.stage==='closing'?stageSeconds.closing:0;
      const amount=motionTime?Math.min(1,(moving?s.phaseElapsed:s.stageElapsed)/motionTime):1;
      const points=s.officePractice?officePose(QimaiMotion,s.previousPose,step,s.phaseElapsed,seated):
        QimaiMotion.sample(s.previousPose,step,amount,seated);
      Avatar.draw($('practiceAvatar'),points,getState().equipped,{
        seated,active:moving&&s.playing,practice:true,pose:step.pose,time:now,
        handPose:QimaiMotion.handState(s.previousPose,step,amount)
      });
    }
    const steps=currentLesson().steps.length;
    const phasesPerLesson=steps*s.rounds;
    const fraction=checkingPose(s)&&!s.micro?Math.min(1,s.goodMs/QimaiCoach.holdMs):Math.min(1,s.phaseElapsed/phaseSeconds());
    const done=s.stage==='closing'?s.lessons.length*phasesPerLesson:s.index*phasesPerLesson+s.round*steps+s.phase+fraction;
    $('sessionBar').style.width=Math.min(100,done/(s.lessons.length*phasesPerLesson)*100)+'%';
    updateCourseTimer(s);
    frameId=requestAnimationFrame(tick);
  }
  function advancePhase(){
    const s=session;
    if(s.waist)waistCalibration?.endAttempt();
    if(s.challenge&&s.aiOn&&currentLesson().ai&&s.hold.complete)s.checkedSteps++;
    s.completedSteps++;s.previousPose=currentStep().pose;s.phaseElapsed=0;resetHold();feedback=null;s.phase++;
    if(s.phase<currentLesson().steps.length){updatePracticeUI(true);return;}
    s.phase=0;s.round++;
    if(s.round<s.rounds){updatePracticeUI(true);return;}
    s.saving=true;completeLesson(s);
  }
  function toggleFreePractice(){
    const s=session;if(!s||s.demo||s.saving||s.stage==='closing')return;
    if(s.daily){
      // Changing daily modes starts all three movements again.
      checkpoint(s,true);s.id=crypto.randomUUID();s.startedAt=new Date().toISOString();s.revision=0;s.lastCheckpoint=0;
      s.startedMoves.clear();s.methods.clear();
      s.pli=createPLI(s.mode,QimaiTrackingConfig);
      s.cameraUsed=s.aiOn;
      s.challenge=!s.challenge;s.index=0;s.completed=[];s.verifiedCount=0;s.totalElapsed=0;s.lessonElapsed=0;
      s.stage=s.challenge?'prepare':'run';s.stageElapsed=0;s.phaseElapsed=0;s.daily.spoken='';
      resetHold();s.daily.evaluator=window.QimaiDailyEvaluator.create(currentLesson().id,mode);
      feedback=null;Sound.stop();if(s.playing)Sound.start();updatePracticeUI(s.playing);return;
    }
    s.challenge=!s.challenge;resetHold();s.checkedSteps=0;s.aiEligible=false;feedback=null;s.phaseElapsed=0;
    if(s.challenge){s.completedSteps=0;s.previousPose=neutralPose();s.phase=0;s.round=0;s.phaseElapsed=0;s.lessonElapsed=0;s.stage='prepare';s.stageElapsed=0;}
    updatePracticeUI(true);
  }
  async function completeLesson(s){
    const lesson=currentLesson();
    s.pendingMove ??= {
      id:lesson.id,name:lesson.name,
      verified:s.officeObserver?s.officeObserver.verified:s.challenge&&s.aiOn&&lesson.ai&&s.checkedSteps===lesson.steps.length*s.rounds
    };
    const verified=s.pendingMove.verified;
    // Movement completion is known before the independent reward transaction finishes.
    // Its later retry may update coins but must never add another attempt or point.
    checkpoint(s,true);
    try{
      const reward=await change(state=>{
        if(s.officePractice){
          if(!state.records.some(item=>item.id===s.lessonRecordId)){
            state.records.push({id:s.lessonRecordId,lessonId:lesson.id,date:s.date,seconds:recordedSeconds(s),coins:0,xp:0,verified});
          }
          return {coins:0};
        }
        const alreadyCollected=!!state.cards[lesson.id]?.count;
        const entry=P.award(state,{id:s.lessonRecordId,lessonId:lesson.id,seconds:Math.min(900,s.lessonElapsed),verified,completedSteps:s.completedSteps,demo:s.demo,micro:s.micro});
        const completedCourse=entry.reason!=='demo'&&entry.reason!=='duplicate'&&s.index===s.lessons.length-1;
        return {...entry,newCard:!alreadyCollected&&!!state.cards[lesson.id]?.count,drawEarned:completedCourse&&awardFormDraw(state)};
      });
      if(session!==s) return;
      s.coins+=reward.coins;s.completed.push(s.pendingMove);s.pendingMove=null;if(verified)s.verifiedCount++;
      s.drawEarned=reward.drawEarned;
      if(s.officePractice){finishPractice();return;}
      if(reward.newCard&&cardSets[s.mode].some(card=>card.id===lesson.id))s.newCards.push(lesson.id);
      Sound.chime();
      s.index++;
      s.stageElapsed=0;
      if(s.index>=s.lessons.length){s.index=s.lessons.length-1;s.phase=lesson.steps.length-1;s.stage='closing';}
      else{s.stage='rest';s.phase=0;s.round=0;s.lessonElapsed=0;s.lessonRecordId=crypto.randomUUID();s.aiEligible=s.aiOn;s.checkedSteps=0;s.completedSteps=0;}
      s.saving=false;checkpoint(s,true);updatePracticeUI(true);
    }catch(error){
      if(session!==s)return;
      s.playing=false;s.saving=false;s.phase=lesson.steps.length-1;s.round=s.rounds-1;
      $('pausePractice').textContent='重试保存并继续';
      s.retrySave=true;
      toast('练习已完成，但进度尚未保存。请重试。');
    }
  }
  function finishPractice(){
    const s=session;if(!s)return;
    if(s.waist)waistCalibration?.finish($('resultDialog').querySelector('.result-body'));
    cancelAnimationFrame(frameId);Sound.stop();stopCamera();session=null;$('practice').hidden=true;
    syncSeatedShortDemo();
    $('siteNavShell').inert=false;document.querySelector('.workspace').inert=false;document.body.style.overflow='';
    const finished=!s.demo&&s.completed.length===s.lessons.length;
    const verified=finished&&s.completed.every(move=>move.verified);
    const earnedStamp=Boolean(s.daily&&finished);
    if(earnedStamp)s.daily.book.earn(s.daily.date,verified);
    s.endedAt=new Date().toISOString();
    const noteId=checkpoint(s,true);
    const focusResult=finished&&s.focusBreakId?focusTimer.complete(s.focusBreakId,s.date):null;
    const report={noteId,daily:!!s.daily,date:s.date,verified,demo:s.demo,completed:s.completed,coins:s.coins,seconds:s.totalElapsed,
      mode:s.mode,newCards:s.newCards,at:new Date(),name:getState().name,tightnessBefore:s.tightnessBefore,
      officePractice:s.officePractice?.id,officeObservations:s.officeObserver?.repetitions};
    dailyArrival=s.daily&&s.noteStored&&(earnedStamp&&s.daily.book.writable||!finished&&noteId)
      ? {date:s.date,noteId,verified,source:s.daily.source,partial:!finished} : null;
    const vitality=(s.demo?Promise.resolve(null):readPracticeVitalityChange(noteId,focusResult?.credited?s.focusBreakId:'')).then(points=>{
      report.vitalityChange=points;
      return points;
    }).catch(()=>null);
    trainingChange=s.demo?null:{pli:s.pli.result(),cameraUsed:!!s.cameraUsed,before:s.tightnessBefore,
      shoulderCoverage:s.waist?s.pli.coverage():null};
    $('trainingChoices').hidden=s.demo;
    practiceFeedback.show({
      before:s.tightnessBefore,vitality,officePractice:s.officePractice,
      onScore:score=>{
        if(s.tightnessAfter===score)return;
        trainingChange.after=score;
        s.tightnessAfter=score;report.tightnessAfter=score;checkpoint(s,true);
      },
      onMeasure:estimate=>{report.rom={...report.rom,[estimate.movement]:estimate};}
    });
    $('resultEyebrow').textContent=s.demo?'动作演示结束':'今天的练习已收好';
    $('resultTitle').textContent=s.demo?'已经看过，可以亲自试一试。':'给这份认真一个拥抱。';
    $('resultDetail').textContent=s.demo?'角色已展示本次课程的动作路径。':
      finished?'完成 '+s.completed.length+' 段练习，其中 '+s.verifiedCount+' 段完成动作要点观察。':'本次提前收势，已完成 '+s.completed.length+' 段。';
    $('earnedCoins').textContent=s.coins;$('earnedCards').textContent=s.demo?'演示':s.completed.length;$('earnedTime').textContent=s.demo?'演示':(s.totalElapsed/60).toFixed(1);
    $('resultCards').innerHTML=s.completed.map(item=>'<span class="result-card">'+esc(item.name)+'</span>').join('');
    $('resultHint').textContent=s.demo?'演示用于查看路线。亲自完成练习后可以获得金币和动作卡。':'每式每日首次完成可得金币，可以用来给伙伴挑一件装扮。';
    if(focusResult?.completed){
      $('resultEyebrow').textContent='番茄短练完成';
      $('resultHint').textContent=focusResult.credited?'本轮番茄跟练已记录。下一轮专注已开始。':'下一轮专注已开始。浏览器暂未保存本轮气血积分。';
    }
    dailyResultRoute=s.daily;
    $('dailyReturn').hidden=!s.daily;
    renderPracticeCardReward($('practiceCardReward'),{
      lessons:cardSets[s.mode],art:practiceCardArt,progress:deckProgress(s.mode),freshIds:s.newCards,
      openAlbum:showJourneyCollection
    });
    $('resultDraw').hidden=!finished||!!s.daily||!!s.officePractice||$('resultDraw').disabled;
    $('resultDraw').textContent=s.drawEarned?'抽取本轮招式卡':'抽一张招式卡';
    $('earnedCoins').parentElement.hidden=!!s.daily||!!s.officePractice;
    if(s.officePractice){
      const seconds=recordedSeconds(s);
      $('resultTitle').textContent=finished?'「'+s.officePractice.name+'」完成':'「'+s.officePractice.name+'」已收好';
      const observations=s.officeObserver?.repetitions;
      $('resultDetail').textContent='本次跟练 '+seconds+' 秒。'+(s.waist
        ? (s.cameraUsed?'摄像头识别到 '+observations+' 次完整动作。':'本次为无镜头跟练。')
        : (observations?'摄像头识别到 '+observations+' 次动作。':''));
      if(s.waist){
        $('earnedCards').textContent=s.completedSteps;
        $('resultCards').innerHTML=s.lessons[0].steps.slice(0,s.completedSteps).map(step=>'<span class="result-card">'+esc(step.name)+'</span>').join('');
      }
      $('resultHint').textContent=finished?'已为这条路线记下 1 次完整练习。':'练满 60 秒即可为这条路线记下 1 次。';
    }
    if(s.daily){
      $('resultEyebrow').textContent=s.daily.date+' · '+s.daily.pillar+'日';
      $('resultTitle').textContent=earnedStamp?'今日三式完成':'本次日柱小练已结束';
      if(earnedStamp)$('resultDetail').textContent=verified?'摄像头已依次确认三个动作。':'完成三式自由跟练。';
      if(earnedStamp){
        $('resultHint').textContent=s.noteStored?'练习已记入运动记录。':'本次日记暂留在本页，离开前可以先复制文字。';
      }else $('resultHint').textContent='';
    }
    window.dispatchEvent(new CustomEvent('qimai-practice-result',{detail:{...report,noteStored:s.noteStored===true,source:s.daily?.source||'course'}}));
    $('resultDialog').showModal();
    $('resultDialog').querySelector('.result-body').scrollTop=0;
    if(s.daily?earnedStamp:(!s.demo&&s.completed.length))QimaiReminder.complete();else QimaiReminder.setBusy(false);
    render();
    focusTimer.update();
  }
  function pausePractice(){
    const s=session;if(!s||!$('focusBreakCompletion').hidden)return;
    if(s.retrySave){s.retrySave=false;s.saving=true;s.playing=true;completeLesson(s);$('pausePractice').textContent='暂停';return;}
    s.playing=!s.playing;if(!s.playing)checkpoint(s,true);resetHold();feedback=null;renderObservation();
    s.officeObserver?.reset();
    $('pausePractice').textContent=s.playing?'暂停':'继续练习';
    syncSeatedShortDemo();
    // Keep the live camera + pose overlay while paused; only scoring freezes.
    if(s.playing){Sound.start();updatePracticeUI();}else Sound.pause();
  }
  function exitPractice(_event,forFocus=false){
    if(!session)return;
    const s=session;
    if(s.waistCameraSetup)waistCameraChoice.close();
    if(s.saving){toast('正在保存这段练习，请稍候');return;}
    if(!forFocus&&!s.focusBreakId&&!s.demo&&s.totalElapsed>0){finishPractice();return;}
    const noteId=checkpoint(s,true);
    const noteHint=noteId?(s.noteStored?'本次已记入练习日记。':'本次日记暂留在本页，可从山间旅程打开并复制。'):'';
    cancelAnimationFrame(frameId);Sound.stop();stopCamera();session=null;$('practice').hidden=true;
    syncSeatedShortDemo();
    $('siteNavShell').inert=false;document.querySelector('.workspace').inert=false;document.body.style.overflow='';
    if(s.daily&&!forFocus){
      QimaiReminder.setBusy(false);
      if(s.daily.source==='atlas'&&(!noteId || (s.noteStored &&
        s.daily.recordArrival({date:s.date,source:s.daily.source,noteId,partial:true})))){
        returnToRecords(s.daily,noteId);return;
      }
      render();toast(noteHint||'本次日柱小练已结束。');($('homeDaily')||homePracticeButton()).focus({preventScroll:true});return;
    }
    if(s.completed.length&&!s.demo)QimaiReminder.complete();else QimaiReminder.setBusy(false);
    const cardHint=s.newCards.length?`已点亮 ${s.newCards.length} 张新招式卡。`:'';
    toast([cardHint,noteHint].filter(Boolean).join(' ')||'本次练习已结束，可以随时再出发。');
    render();
    (page==='journey'?$('movement-record'):homePracticeButton()).focus({preventScroll:true});
    focusTimer.update();
  }
  function showJourneyCollection(){
    dismiss('resultDialog');
    navigate('journey',true,'#movement-record');
    $('movement-record').focus({preventScroll:true});
  }
  // 所有动态内容均转义，好友口令只作为数据导入。
  document.addEventListener('click',async event=>{
    const pageLink=event.target.closest('a[data-page]');
    if(pageLink&&!event.defaultPrevented&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey&&event.button===0){
      event.preventDefault();
      navigate(pageLink.dataset.page,true,pageLink.hash);
      return;
    }
    const button=event.target.closest('button');if(!button)return;
    try{
      if(button.dataset.page)navigate(button.dataset.page);
      if(button.dataset.close)dismiss(button.dataset.close);
      if(button.dataset.buy){
        button.disabled=true;
        try{
          const id=button.dataset.buy;
          await change(state=>{
            if(readJourneyOutfits().has(id)&&!state.owned.includes(id))state.owned.push(id);
            P.purchase(state,id);
          });
          $('wardrobeStatus').textContent='装扮已更新';
        }catch(error){$('wardrobeStatus').textContent=error.message;}
        finally{button.disabled=false;}
      }
      if(button.dataset.cheer){await change(state=>{const group=P.activeGroup(state),key=P.dayKey()+':'+button.dataset.cheer;if(!group.cheers.includes(key))group.cheers.push(key);});toast('这份鼓励已记在本机，见面时也告诉 TA 吧');}
    }catch(_){}
  });
  seatedShortDemo.addEventListener('playing',()=>showSeatedShortDemo(Boolean(session?.useSeatedShortDemo)));
  seatedShortDemo.addEventListener('error',()=>showSeatedShortDemo(false));
  $('choosePractice').addEventListener('click',()=>startOfficePractice());
  function bindCourseLink(id,courseMode){
    $(id)?.addEventListener('click',event=>{
      if(event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;
      event.preventDefault();
      startFullCourse(courseMode);
    });
  }
  bindCourseLink('homeSeatedCourse','seated');
  bindCourseLink('homeStandingCourse','standing');
  $('practiceCard').addEventListener('click',()=>{if(cardLesson)startPractice([cardLesson]);});
  $('exitPractice').addEventListener('click',exitPractice);$('pausePractice').addEventListener('click',pausePractice);
  $('completeFocusBreak').addEventListener('click',()=>{
    if(session?.focusBreakId&&!$('focusBreakCompletion').hidden)finishPractice();
  });
  $('cameraToggle').addEventListener('click',toggleCamera);$('freePracticeToggle').addEventListener('click',toggleFreePractice);
  $('waistCameraEnable').addEventListener('click',chooseWaistCamera);
  $('waistCameraSkip').addEventListener('click',skipWaistCamera);
  waistCameraChoice.addEventListener('cancel',event=>{event.preventDefault();skipWaistCamera();});
  function openSettings(){
    if(!getState())return;
    setSoundSettings();
    if(!$('focusBreakDialog').open){
      $('settingsDialog').showModal();
      healthSettings.open();
    }
  }
  $('settingsBtn').addEventListener('click',openSettings);
  $('openWardrobe').addEventListener('click',openWardrobe);
  $('quickReminder').addEventListener('click',()=>{
    if(!getState())return;
    focusTimer.setMode('pomodoro');
    if(!$('focusBreakDialog').open&&!$('breakDialog').open)$('activityDialog').showModal();
  });
  $('aboutBtn').addEventListener('click',()=>$('aboutDialog').showModal());
  $('dailyReturn').addEventListener('click',()=>returnToRecords());
  $('viewTrainingChange').addEventListener('click',()=>{
    renderTrainingChange($('pliResult'),trainingChange);
    $('changeDialog').showModal();
    $('changeDialog').scrollTop=0;
  });
  $('resultDialog').addEventListener('close',()=>{
    dismiss('changeDialog');
    trainingChange=null;
    $('pliResult').replaceChildren();
  });
  $('continueShoulder').addEventListener('click',()=>startOfficePractice(officePractices.find(item=>item.id==='shoulder')));
  $('soundToggle').addEventListener('click',()=>updateSound('voice',!getState().settings.voice));
  $('musicToggle').addEventListener('click',()=>updateSound('music',!getState().settings.music));
  for(const [id,key] of [['settingVoice','voice'],['settingBreath','breath'],['settingMusic','music'],['breathToggle','breath']])$(id).addEventListener('change',event=>updateSound(key,event.target.checked));
  $('settingLanguage').addEventListener('change',event=>updateSound('voiceLanguage',event.target.value));
  $('settingVolume').addEventListener('change',event=>updateSound('volume',Number(event.target.value)));
  $('testVoice').addEventListener('click',()=>{if(!getState().settings.voice){toast(panelText('请先开启动作口令'));return;}Sound.ensure();Sound.speak('放松肩膀，保持自然呼吸。准备好，我们一起慢慢开始。');});
  window.addEventListener('qimai-start-daily',event=>startDaily(event.detail?.source==='reminder'?'reminder':'home'));
  window.addEventListener('qimai-start-practice',()=>{
    dismiss('settingsDialog');dismiss('activityDialog');dismiss('resultDialog');
    startPracticeCheckIn();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){checkpoint(session,true);session?.officeObserver?.reset();}
    if(document.hidden&&session?.playing&&!session.saving&&!session.waistCameraSetup){session.playing=false;resetHold();feedback=null;renderObservation();Sound.pause();$('pausePractice').textContent='继续练习';}
    syncSeatedShortDemo();
    if(!document.hidden)drawIdle();
  });
  window.addEventListener('pagehide',()=>{seatedShortDemo.pause();wuli.leave();checkpoint(session,true);Sound.stop();stopCamera();cancelAnimationFrame(frameId);});
  window.addEventListener('pageshow',event=>{
    if(event.persisted&&trainingDialog.open&&!session)wuli.enter();
    if(event.persisted&&(session?.daily||session?.waist)){
      if(!session.waistCameraSetup){session.playing=false;$('pausePractice').textContent='继续练习';}
      lastAt=performance.now();
      renderObservation();cancelAnimationFrame(frameId);frameId=requestAnimationFrame(tick);
    }
  });
  window.addEventListener('resize',()=>{drawIdle();drawPreviews();});
  window.addEventListener('qimai-avatar-ready',()=>{drawIdle();drawPreviews();});
  window.addEventListener('qimai-progress',()=>{
    render();
    if(getState()?.settings.voiceLanguage!==panelLanguage)setSoundSettings();
  });
  window.addEventListener('popstate',()=>showPageFromUrl(new URL(location.href)));
  window.addEventListener('hashchange',()=>{
    const url=new URL(location.href);
    if(readCircleLink(url)!==null||['#practiceDiary','#movement-record','#inlinePracticeAlbum'].includes(url.hash))showPageFromUrl(url);
  });
  $('sources').innerHTML=D.sources.map(([label,url])=>'<p><a target="_blank" rel="noopener" href="'+url+'">'+label+' · 国家体育总局</a></p>').join('');
  try{
    await Store.init();setSoundSettings();
    if(Store.isTemporary?.()){
      $('fileWarning').textContent='浏览器的课程进度存储不可用，本页可继续练习。金币和动作卡暂存在本页。';
      $('fileWarning').hidden=false;
    }
    const route=new URL(location.href);
    if(route.searchParams.get('practice')==='focus-break'){
      route.searchParams.delete('practice');
      history.replaceState(history.state,'',route);
      showPageFromUrl(route);
      focusTimer.startBreak();
    }else if(route.searchParams.get('practice')==='micro'){
      route.searchParams.delete('practice');
      history.replaceState(history.state,'',route);
      showPageFromUrl(route);
      startPracticeCheckIn();
    }else if(route.searchParams.get('practice')==='course'){
      const courseMode=route.searchParams.get('mode')==='standing'?'standing':'seated';
      route.searchParams.delete('practice');
      route.searchParams.delete('mode');
      history.replaceState(history.state,'',route);
      showPageFromUrl(route);
      startFullCourse(courseMode);
    }else if(route.searchParams.get('practice')==='daily'){
      const source=route.searchParams.get('from')==='atlas'?'atlas':'home';
      const guided=route.searchParams.get('mode')==='guided';
      // Start today's China civil date once. An active session keeps that original date at midnight.
      for(const key of ['practice','from','day','mode'])route.searchParams.delete(key);
      history.replaceState(history.state,'',route);
      render();
      await startDaily(source,guided);
    }else showPageFromUrl(route);
    focusTimer.update();
  }catch(error){
    $('fileWarning').textContent=error.message;$('fileWarning').hidden=false;
  }
})();
