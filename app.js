(async function () {
  'use strict';
  const $=id=>document.getElementById(id);
  if(location.protocol==='file:') { $('fileWarning').hidden=false;return; }
  const D=QimaiData,P=QimaiProgress,Store=QimaiStore,Avatar=QimaiCompanion,Sound=QimaiSound;
  const [{savePractice},{practiceCardArt},{mountWorkbuddyPet},{renderPracticeCardReward},{mountJourneyTraining},{mountWuliStage},{mountFormDraw,awardFormDraw},{mountFocusTimer,focusTimerEvent,formatFocusTime},{mountCircle,readCircleLink},panelLocale,{createPracticeFeedback},{readPracticeVitalityChange}]=await Promise.all([
    import('./practice-diary.mjs'),import('./wushu/workbuddy-cards.mjs?v=ink-album'),import('./workbuddy-pet.mjs?v=strict-focus'),
    import('./wushu/practice-card-reward.mjs'),import('./journey-training.mjs?v=journey-book'),import('./wuli-stage.mjs?v=wuli-rewards'),
    import('./wushu/form-draw.mjs?v=nine-card-art'),import('./focus-timer.mjs?v=activity-panel'),import('./circle.mjs'),import('./panel-language.mjs?v=practice-feedback'),
    import('./practice-feedback.mjs'),import('./atlas/vitality-store.mjs?v=practice-feedback')
  ]);
  const practiceFeedback=createPracticeFeedback($('practiceCheckIn'),$('practiceFeedback'));
  let panelLanguage='zh-CN';
  const panelText=(source,vars)=>panelLocale.translatePanelText(panelLanguage,source,vars);
  const poseEvaluator=QimaiCoach.createEvaluator();
  Sound.onStatus?.(message=>{$('voiceStatus').textContent=message;});
  let mode='seated',page='home',session=null,model=null,stream=null,cameraLoading=false;
  let journeyTab='wuli';
  let frameId=0,lastAt=0,lastVideoTime=-1,lastModelAt=-1,lastInferenceTs=-1,feedback=null,feedbackCode='',feedbackSince=0,lastSpokenFeedback=0,cameraRequest=0,modelPromise=null;
  let inferencePending=false,lastCaptureAt=-1,lastResultAt=-1,observationEpoch=0;
  let toastTimer,cardLesson=null,resultSummary=null;
  let requestingPractice=false,pendingFocusCheckIn='';
  const icon=name=>'<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
  const esc=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const getState=()=>Store.get();
  const cardSets={seated:D.seated.slice(0,3),standing:D.lessons.slice(0,3)};
  const journeyTraining=mountJourneyTraining($('collection'),{
    lessonsByMode:{seated:D.seated,standing:D.lessons},cardArt:practiceCardArt,
    onPractice:lesson=>startPractice([lesson]),onDetails:lesson=>openCard(lesson.id),onMaster:openMasterCard,onOpen:drawPreviews
  });
  let pausedForDraw=null;
  const formDraw=mountFormDraw({
    host:$('practiceDraw'),resultButton:$('resultDraw'),getState,transact:change,
    onOpen:()=>{
      if(session?.saving)return false;
      if(session?.playing){
        pausedForDraw=session;
        pausePractice();
      }
    },
    onClose:()=>{
      const resume=pausedForDraw&&session===pausedForDraw&&!session.playing&&!document.hidden;
      pausedForDraw=null;
      if(resume)pausePractice();
    },
    onWuli:()=>{
      dismiss('resultDialog');
      navigate('journey',true,'','wuli');
      $('wuliTitle').focus({preventScroll:true});
    },
    canVisit:()=>!session&&!isWuliView()
  });
  const wuli=mountWuliStage($('wuli'),{
    onActivityChange:active=>QimaiReminder.setBusy(active||!!session),
    onCardBook:()=>formDraw.open()
  });
  const focusTimer=mountFocusTimer({
    onBreak:startLockedPractice,
    translate:(source,_english,vars)=>panelText(source,vars),
    getLanguage:()=>panelLanguage,
    isPracticing:()=>!getState()||!!session?.focusBreakId||!!pendingFocusCheckIn,
    onAlert:()=>{
      if(requestingPractice&&!pendingFocusCheckIn)practiceFeedback.cancel();
      dismiss('activityDialog');dismiss('settingsDialog');
      pet.close();
      if(isWuliView())wuli.leave();
      if(session?.playing)pausePractice();
      Sound.chime();
    }
  });
  const pet=mountWorkbuddyPet({onPractice:startMicroPractice,isPracticing:()=>!!session||requestingPractice,onChime:()=>Sound.chime(),focusTimer,prepareAudio:()=>Sound.ensure()});
  const circle=mountCircle({
    progress:P,getState,transact:change,notify:toast,
    defaultStatus:()=>focusTimer.get().phase==='running'?'focus':'idle',
    onPractice:()=>startPractice([D.seated[0]])
  });
  const focusModes=document.querySelectorAll('[data-timer-mode]');
  function syncFocusSettings(view){
    const strict=view.mode==='pomodoro';
    QimaiReminder.setSuspended(strict);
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
    wardrobe:'你的伙伴，你来装扮',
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
  function isWuliView(){return page==='journey'&&journeyTab==='wuli';}
  function navigate(target,writeHistory=true,hash='',tab='wuli'){
    if(!Object.hasOwn(pageContexts,target))return;
    const wasWuli=isWuliView();
    const nextTab=tab==='records'?'records':'wuli';
    const showWuli=target==='journey'&&nextTab==='wuli';
    if(writeHistory){
      const url=new URL(location.href);
      url.searchParams.delete('view');
      if(target==='home')url.searchParams.delete('page');
      else url.searchParams.set('page',target);
      if(target==='journey'&&nextTab==='records')url.searchParams.set('tab','records');
      else url.searchParams.delete('tab');
      if(hash||target!==page||nextTab!==journeyTab)url.hash=hash;
      if(url.href!==location.href)history.pushState(history.state,'',url);
    }
    if(wasWuli&&!showWuli)wuli.leave();
    page=target;
    journeyTab=nextTab;
    document.querySelectorAll('.page').forEach(el=>{el.hidden=el.id!==target;});
    $('journeyRecords').hidden=showWuli;
    $('wuli').hidden=!showWuli;
    $('journeyTabs').querySelectorAll('[data-journey-tab]').forEach(link=>{
      if(link.dataset.journeyTab===journeyTab)link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
    });
    document.querySelectorAll('.nav[data-page]').forEach(el=>{
      el.classList.toggle('active',el.dataset.page===target);
      if(el.dataset.page===target)el.setAttribute('aria-current','page');
      else el.removeAttribute('aria-current');
    });
    $('pageContext').textContent=pageContexts[target];
    window.scrollTo(0,0);render();
    if(target==='circle')circle.handleRoute(new URL(location.href));
    if(showWuli&&!wasWuli&&!session)wuli.enter();
    if(target==='journey'&&!showWuli&&hash==='#movement-record')journeyTraining.open();
    if(hash)$(hash.slice(1))?.scrollIntoView({block:'start'});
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
    if(url.searchParams.get('page')==='wuli'){
      url.searchParams.set('page','journey');
      url.searchParams.set('tab','wuli');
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
    const target=pageFromUrl(url);
    const tab=url.hash==='#movement-record'?'records':url.searchParams.get('tab');
    navigate(target,false,url.hash,tab);
    if(openPet&&!session){
      if(focusTimer.get().mode==='relaxed')location.replace('pet.html');
      else pet.open();
    }
  }
  function homePracticeButton(){
    return $('modeChooser').querySelector('.mode-card[data-practice-mode="'+mode+'"]');
  }
  function deckProgress(cardMode){
    const lessons=cardSets[cardMode];
    const pending=lessons.filter(lesson=>!getState().cards[lesson.id]?.count);
    return {unlocked:lessons.length-pending.length,total:lessons.length,complete:!pending.length,next:pending[0]};
  }
  function startMicroPractice(){
    if(!getState())return;
    const next=deckProgress('seated').next||D.seated[0];
    startPractice([next],false,null,false,'',true);
  }
  function renderPracticeDeck(s){
    $('practiceDraw').hidden=s.demo||!!s.daily||!!s.focusBreakId;
    formDraw.refresh();
    $('practiceDeck').hidden=!s.cardCollection;
    if(!s.cardCollection)return;
    const cards=getState().cards;
    const active=s.stage==='closing'?null:s.lessons[s.index].id;
    const {unlocked,total,complete}=deckProgress(s.mode);
    $('practiceDeckStatus').textContent=complete?'三式集齐，完整招式卡已合成。':`已点亮 ${unlocked} / ${total} 式`;
    $('practiceDeckMoves').innerHTML=cardSets[s.mode].map(lesson=>{
      const collected=!!cards[lesson.id];
      return '<li class="'+(collected?'is-collected':'')+'"'+(lesson.id===active?' aria-current="step"':'')+'>'+esc(lesson.name)+'<small>'+(collected?'已点亮':'待完成')+'</small></li>';
    }).join('');
  }
  function render(){
    const state=getState();if(!state) return;
    formDraw.refresh();
    $('coinBalance').textContent=state.coins;$('profileLabel').textContent=state.name;
    const stats=P.stats(state);
    $('weekDays').textContent=stats.days;$('weekMinutes').textContent=stats.minutes;$('cardCount').textContent=Object.keys(state.cards).length;
    if(page==='journey'&&!isWuliView()){
      const count=Object.keys(state.cards).length;
      $('collectionCount').textContent=count+' / '+(D.seated.length+D.lessons.length)+' 式';
      journeyTraining.render(state.cards);
    }
    if(page==='wardrobe'){
      $('shop').innerHTML=D.shop.map((item,index)=>{
        const owned=state.owned.includes(item.id),equipped=state.equipped[item.slot]===item.id;
        return '<article class="shop-card"><canvas data-outfit-preview="'+item.id+'" aria-label="'+esc(item.name)+'装扮预览"></canvas><h3>'+item.name+'</h3><p>'+item.description+'</p><button class="button '+(equipped?'primary':'')+'" data-buy="'+item.id+'">'+(equipped?'已穿戴 · 点击卸下':owned?'穿戴装扮':item.price+' 金币 · 兑换')+'</button></article>';
      }).join('');
    }
    if(page==='circle')circle.render();
    drawIdle();drawPreviews();
  }
  function drawIdle(){
    if(session||!getState())return;
    if(page==='wardrobe')Avatar.draw($('wardrobeAvatar'),D.poses.rest,getState().equipped);
  }
  function drawPreviews(){
    const state=getState();if(!state||session)return;
    document.querySelectorAll('[data-pose-preview]').forEach(canvas=>{
      const lesson=[...D.lessons,...D.seated].find(item=>item.id===canvas.dataset.posePreview);
      const seated=lesson.id.startsWith('seat');
      const shown=lesson.steps.find(step=>!['rest','close','prayer'].includes(step.pose))||lesson.steps.find(step=>step.pose==='prayer')||lesson.steps[1];
      Avatar.draw(canvas,Avatar.interpolate(D.poses.rest,D.poses[shown.pose],1,seated),{}, {seated,preview:true,pose:shown.pose,handPose:D.handPoses?.[shown.pose]});
    });
    document.querySelectorAll('[data-outfit-preview]').forEach(canvas=>{
      const item=D.shop.find(item=>item.id===canvas.dataset.outfitPreview);
      Avatar.draw(canvas,D.poses.rest,{[item.slot]:item.id},{preview:true,outfit:true});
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
  }
  function setSoundSettings(){
    const settings=getState().settings;
    const language=['zh-CN','en','ja','ko'].includes(settings.voiceLanguage)?settings.voiceLanguage:'zh-CN';
    if(panelLanguage!==language)applyPanelLanguage(language);
    $('settingLanguage').value=language;
    Sound.settings(settings,!!session?.playing);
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
  function returnToAtlas(route=dailyResultRoute){
    if(route&&route===dailyResultRoute&&dailyArrival)route.recordArrival(dailyArrival);
    dailyResultRoute=null;
    dailyArrival=null;
    if(route?.atlasOrigin){history.back();return;}
    location.replace('meridians.html#daily');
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
  function startPractice(lessons,demo=false,daily=null,guided=false,focusBreakId='',micro=false){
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
      onStart:tightnessBefore=>{
        requestingPractice=false;pendingFocusCheckIn='';
        const focus=focusTimer.get();
        if((focusBreakId && (focus.phase!=='break'||focus.cycleId!==focusBreakId)) ||
          (!focusBreakId && focus.phase==='break')){
          QimaiReminder.setBusy(false);focusTimer.update();return;
        }
        beginPractice(lessons,demo,daily,guided,focusBreakId,micro,tightnessBefore);
        focusTimer.update();
      },
      onCancel:()=>{
        requestingPractice=false;pendingFocusCheckIn='';
        QimaiReminder.setBusy(false);focusTimer.update();
      }
    });
    focusTimer.update();
  }
  function beginPractice(lessons,demo,daily,guided,focusBreakId,micro,tightnessBefore){
    if(isWuliView())wuli.leave();
    pet.close();
    dismiss('cardDialog');dismiss('resultDialog');dismiss('settingsDialog');dismiss('activityDialog');
    const first=lessons[0];
    if(!daily)mode=first.id.startsWith('seat')?'seated':'standing';
    session={id:crypto.randomUUID(),startedAt:new Date().toISOString(),date:daily?.date||P.dayKey(),
      mode,scene:selectedDeskScene(),revision:0,lastCheckpoint:0,methods:new Set(),startedMoves:new Set(),lessons,demo,daily,index:0,phase:0,round:0,phaseElapsed:0,lessonElapsed:0,totalElapsed:0,
      stage:daily&&guided?'run':'prepare',stageElapsed:0,previousPose:'prayer',playing:true,aiOn:false,aiEligible:false,challenge:!!daily&&!guided,checkedSteps:0,completedSteps:0,hold:{elapsed:0,lastAt:null},goodMs:0,completed:[],coins:0,verifiedCount:0,
      saving:false,lessonRecordId:crypto.randomUUID(),speed:1,tightnessBefore,micro};
    session.focusBreakId=focusBreakId;
    $('focusBreakCompletion').hidden=true;
    session.cardCollection=!demo&&!daily&&cardSets[mode].some(card=>lessons.some(lesson=>lesson.id===card.id));
    session.newCards=[];
    renderPracticeDeck(session);
    QimaiReminder.setBusy(demo?'demo':true);
    $('skeleton').setAttribute('aria-label',daily?'摄像头实时识别的镜像骨骼':'摄像头实时识别的镜像骨骼，橙色关节表示需要调整');
    $('practice').dataset.daily=String(!!daily);
    $('practice').hidden=false;$('previewBadge').hidden=!demo;
    $('siteNavShell').inert=true;document.querySelector('.workspace').inert=true;
    document.body.style.overflow='hidden';$('practice').scrollTop=0;$('exitPractice').focus({preventScroll:true});
    $('cameraToggle').disabled=demo;$('cameraToggle').textContent='开启摄像头';$('cameraPanel').hidden=demo;$('freePracticeToggle').disabled=demo;
    $('pausePractice').disabled=false;$('pausePractice').textContent='暂停';feedback=null;feedbackCode='';lastVideoTime=-1;lastModelAt=-1;lastAt=performance.now();drawSkeleton(null);
    setSoundSettings();Sound.ensure();Sound.start();
    updatePracticeUI(true);
    if(!daily)Sound.speak(mode==='seated'?'坐在稳定的椅子上，双脚平放地面。准备开始。':'请给身体留出足够的活动空间。准备开始。');
    frameId=requestAnimationFrame(tick);
  }
  function trackActiveTime(s,dt){
    if (dt<=0)return;
    s.lessonElapsed+=dt;s.totalElapsed+=dt;
    if(s.demo)return;
    s.startedMoves.add(s.index);
    s.methods.add(s.challenge&&s.lessons[s.index].ai?'camera':'free');
    checkpoint(s);
  }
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
      id:s.id,revision:++s.revision,startedAt:s.startedAt,endedAt:new Date().toISOString(),date:s.date,
      kind,mode:s.mode,method,scene:s.scene,title,pillar:s.daily?.pillar||'',seconds:Math.round(s.totalElapsed),moves,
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
  const moveSeconds=()=>QimaiMotion.duration(currentStep(),mode==='seated')/1000;
  const phaseSeconds=()=>session.micro?50/(currentLesson().steps.length*D.rounds):
    mode==='seated'?D.phaseMs/1000:moveSeconds()+QimaiMotion.holdMs/1000;
  const speechFinished=()=>session.micro||!Sound.isSpeaking?.()||session.phaseElapsed>=phaseSeconds()+12;
  function updatePracticeUI(announce=false){
    const s=session;if(!s) return;
    if(s.daily){updateDailyUI(announce);return;}
    const lesson=currentLesson(),step=currentStep(),settings=getState().settings;
    $('practiceKind').textContent=(s.demo?'演示 · ':mode==='seated'?'坐姿改编 · ':'站姿易筋经 · ')+(s.stage==='prepare'?'预备':s.stage==='closing'?'收势':'第 '+(s.index+1)+' 段');
    $('practiceName').textContent=lesson.name;
    $('sessionProgress').textContent=(s.index+1)+' / '+s.lessons.length;
    $('lessonTip').textContent='本步要领：'+(step.tip||QimaiCoach.tip(step.check));
    $('stepLabel').textContent=s.stage==='prepare'?'预备 · 找到舒适的位置':s.stage==='closing'?'收势 · 放松回落':'第 '+(s.round+1)+' 遍 · 步骤 '+(s.phase+1)+' / 4';
    let cue=s.stage==='prepare'?('跟随示范，'+step.cue):s.stage==='closing'?'缓缓放下双手，回到自然呼吸':step.cue;
    if(mode==='seated') cue=cue.replace('站姿可轻提脚跟','保持坐稳');
    $('stepCue').textContent=cue;
    const breath=settings.breath&&s.stage==='run'?step.breath:'自然呼吸';
    $('breathLabel').textContent=breath;
    $('breathToggleText').textContent=mode==='standing'?'自然呼吸语音提醒':'轻柔吸气 / 呼气提示';
    $('breathHelp').textContent=mode==='standing'?'参考视频采用自然呼吸；开启后随动作口令提醒。动作以舒适为度。':'默认自然呼吸，可选提示仅作节奏参考。动作以舒适为度。';
    $('breathOrb').classList.toggle('inhale',settings.breath&&breath.includes('吸气'));
    $('phaseDots').innerHTML=lesson.steps.map((_,i)=>'<span class="phase-dot '+(i<=s.phase?'active':'')+'"></span>').join('');
    $('freePracticeToggle').textContent=s.challenge?'仅跟练，不判定通关':'开启逐步通关，从本式重新开始';
    renderObservation();
    $('lessonQueue').innerHTML=s.lessons.map((item,i)=>'<span class="queue-item '+(i===s.index?'active':i<s.index?'done':'')+'">'+(i<s.index?'✓ ':'')+esc(item.name)+'</span>').join('');
    if(announce&&s.stage==='run'){
      Sound.speak(cue+(settings.breath?'。'+step.breath:''));
    }
    if(announce&&s.stage==='closing')Sound.speak(cue);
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
    $('skeletonStage').hidden=!s?.aiOn;
    if(!s||s.demo)return;
    $('cameraActions').hidden=s.stage==='closing'||(!s.daily&&!s.aiOn&&!s.challenge);
    let message='开启后可查看本机识别的骨骼。';
    if(cameraLoading)message='正在准备摄像头，请稍候。';
    else if(!s.playing)message='练习已暂停。';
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
    cameraRequest++;cameraLoading=false;
    if(session?.daily?.frameRequest!=null){
      $('video').cancelVideoFrameCallback?.(session.daily.frameRequest);
      session.daily.frameRequest=null;
    }
    if(stream)stream.getTracks().forEach(track=>track.stop());
    stream=null;$('video').srcObject=null;
    if(session){session.aiOn=false;session.aiEligible=false;if(!session.daily)session.challenge=false;}
    feedback=null;resetHold();drawSkeleton(null);
    $('cameraToggle').disabled=!!session?.demo;$('cameraToggle').textContent='开启摄像头';renderObservation();
  }
  async function toggleCamera(){
    if(!session||session.demo||cameraLoading)return;
    if(stream){stopCamera();updatePracticeUI();return;}
    const s=session,request=++cameraRequest;let acquired=null;
    if(s.daily)s.daily.cameraError='';
    cameraLoading=true;$('cameraToggle').disabled=true;$('cameraToggle').textContent='正在打开摄像头';renderObservation();
    const stale=()=>session!==s||request!==cameraRequest;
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
      s.aiOn=true;s.aiEligible=s.checkedSteps===0;resetHold();lastVideoTime=-1;lastModelAt=performance.now();lastResultAt=lastModelAt;lastCaptureAt=-1;feedback=null;
      // 普通课程默认自由跟练，摄像头开启后可检验原有动作要点。
      if(!s.daily)s.challenge=true;
      $('cameraToggle').textContent='关闭摄像头';updatePracticeUI();
    }catch(error){
      if(acquired)acquired.getTracks().forEach(track=>track.stop());
      if(!stale()){
        const message=error.name==='NotAllowedError'?'请在浏览器设置中允许摄像头后重试。':error.message;
        if(s.daily)s.daily.cameraError=message;
        stopCamera();toast('AI 反馈未开启。'+message);
      }
    }finally{
      if(request===cameraRequest){cameraLoading=false;$('cameraToggle').disabled=!!session?.demo;if(!stream)$('cameraToggle').textContent='开启摄像头';renderObservation();}
    }
  }
  function drawSkeleton(landmarks){
    const canvas=$('skeleton'),ctx=canvas.getContext('2d'),rect=canvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    const dpr=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(rect.width*dpr)||canvas.height!==Math.round(rect.height*dpr)){canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,rect.width,rect.height);
    if(!landmarks)return;
    // 等比 contain，给顶部和脚下留边；不裁掉全身与侧向伸展的手。
    const ratio=($('video').videoWidth||640)/($('video').videoHeight||480),w=Math.min(rect.width-28,(rect.height-36)*ratio),h=w/ratio,ox=(rect.width-w)/2,oy=(rect.height-h)/2-7;
    const point=id=>[ox+(1-landmarks[id].x)*w,oy+landmarks[id].y*h];
    const visible=id=>QimaiCoach.isVisible(landmarks[id]);
    const joints=new Set(feedback?.joints||[]),edges=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
    ctx.lineWidth=4;ctx.lineCap='round';ctx.shadowBlur=10;
    for(const [a,b]of edges){
      if(!visible(a)||!visible(b))continue;
      ctx.strokeStyle=joints.has(a)||joints.has(b)?'#d79b58':feedback?.ready?'#6bae92':'#70a7db';ctx.shadowColor=ctx.strokeStyle;
      ctx.beginPath();ctx.moveTo(...point(a));ctx.lineTo(...point(b));ctx.stroke();
    }
    ctx.shadowBlur=0;
    for(const id of [0,11,12,13,14,15,16,23,24,25,26,27,28]){
      if(!visible(id))continue;
      ctx.fillStyle=joints.has(id)?'#d59a55':feedback?.ready?'#64a68a':'#598fc2';ctx.strokeStyle='#fff';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(...point(id),id===0?7:5,0,Math.PI*2);ctx.fill();ctx.stroke();
    }
  }
  function detect(now){
    const s=session,video=$('video');if(!s.aiOn||!model)return;
    const liveTrack=()=>!s.daily||stream?.getVideoTracks().some(t=>t.readyState==='live'&&t.enabled&&!t.muted);
    if(!liveTrack()){
      if(feedback?.code!=='interrupted'){
        resetHold();feedback={code:'interrupted',tracking:false,message:'摄像头信号已中断，请重新开启或恢复画面。'};
        drawSkeleton(null);renderObservation();
      }
      return;
    }
    if(lastResultAt>=0&&now-lastResultAt>QimaiCoach.staleMs&&feedback?.code!=='stale'){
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
    const active=()=>session===s&&s.playing&&s.aiOn&&!s.saving&&!document.hidden&&liveTrack()&&epoch===observationEpoch;
    inferencePending=true;lastInferenceTs=Math.max(now,lastInferenceTs+1);
    (async()=>{
      try{
        const result=await model.detectForVideo(video,lastInferenceTs);
        if(!active()||performance.now()-now>QimaiCoach.staleMs)return;
        const landmarks=result.landmarks?.[0];lastModelAt=now;lastResultAt=performance.now();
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
        const canHold=s.challenge&&currentLesson().ai&&s.stage==='run';
        s.hold=QimaiCoach.advanceHold(s.hold,canHold?feedback:{ready:false,hardFailure:true},now);s.goodMs=s.hold.elapsed;
        drawSkeleton(feedback.displayLandmarks||landmarks);
        if(feedback.code!==feedbackCode){feedbackCode=feedback.code;feedbackSince=now;}
        renderObservation();
        if(canHold&&!feedback.ready&&feedback.tracking&&now-feedbackSince>350&&now-lastSpokenFeedback>7000){Sound.speak(feedback.message);lastSpokenFeedback=now;}
      }catch(_){
        if(active()){resetHold();feedback={code:'error',ready:false,tracking:false,checks:[],joints:[],message:'识别暂时中断，请重新入镜；恢复后重新确认动作'};drawSkeleton(null);renderObservation();}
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
      detect(now);
    }
    const lesson=currentLesson(),elapsed=s.stage==='run'?s.phaseElapsed:0;
    const demoElapsed=s.stage==='run'?elapsed:s.stageElapsed<intro?s.stageElapsed*lesson.duration/intro:s.stageElapsed-intro;
    const frame=s.daily.sample(lesson.id,demoElapsed,mode);
    Avatar.draw($('practiceAvatar'),frame.points,getState().equipped,{
      seated:mode==='seated',practice:true,pose:'daily-'+lesson.id,time:now,handPose:frame.handPose
    });
    const part=s.challenge?s.daily.progress:Math.min(1,elapsed/lesson.duration);
    $('sessionBar').style.width=(s.index+part)/s.lessons.length*100+'%';
    frameId=requestAnimationFrame(tick);
  }
  function tick(now){
    const s=session;if(!s)return;
    const dt=Math.min(.2,Math.max(0,(now-lastAt)/1000));lastAt=now;
    if(s.daily){tickDaily(s,now,dt);return;}
    if(s.playing&&!s.saving&&!document.hidden){
      const advance=dt*s.speed;s.stageElapsed+=advance;
      if(s.stage==='prepare'&&s.stageElapsed>=5){s.stage='run';s.stageElapsed=0;s.previousPose=mode==='standing'?'ready':currentStep().pose;s.aiEligible=s.aiOn;resetHold();feedback=null;updatePracticeUI(true);}
      else if(s.stage==='closing'&&s.stageElapsed>=5){
        if(!s.focusBreakId){finishPractice();return;}
        s.playing=false;
        Sound.stop();stopCamera();
        $('pausePractice').disabled=true;
        $('stepCue').textContent='收势完成，请确认后解锁页面';
        $('focusBreakCompletion').hidden=false;
        $('completeFocusBreak').focus({preventScroll:true});
      }
      else if(s.stage==='run'){
        s.phaseElapsed+=advance;
        if(!s.challenge||s.aiOn||!currentLesson().ai)trackActiveTime(s,dt);
      }
      if(s.stage!=='closing')detect(now);
      if(s.stage==='run'){
        const gated=s.challenge&&currentLesson().ai&&!s.demo;
        const ready=gated?s.aiOn&&s.hold.complete&&feedback?.ready&&now-lastResultAt<=400&&now-lastModelAt<=QimaiCoach.staleMs:false;
        if(gated?ready&&s.phaseElapsed>=moveSeconds()&&speechFinished():s.phaseElapsed>=phaseSeconds()&&speechFinished())advancePhase();
      }
    }
    if(session!==s)return;
    let target=currentStep().pose,points;
    if(s.saving)points=QimaiMotion.interpolate(D.poses[s.previousPose],D.poses[s.previousPose],1,mode==='seated');
    else if(s.stage==='prepare')points=QimaiMotion.interpolate(D.poses[mode==='standing'?'ready':'rest'],D.poses[currentStep().pose],Math.min(1,s.stageElapsed/5),mode==='seated');
    else if(s.stage==='closing')points=QimaiMotion.interpolate(D.poses[s.previousPose],D.poses[mode==='standing'?'ready':'close'],Math.min(1,s.stageElapsed/5),mode==='seated');
    else points=QimaiMotion.sample(s.previousPose,currentStep(),Math.min(1,s.phaseElapsed/moveSeconds()),mode==='seated');
    Avatar.draw($('practiceAvatar'),points,getState().equipped,{seated:mode==='seated',active:s.stage==='run',practice:true,pose:target,time:now,handPose:s.stage==='prepare'?QimaiMotion.handState(mode==='standing'?'ready':'rest',{pose:currentStep().pose},Math.min(1,s.stageElapsed/5)):s.stage==='closing'?QimaiMotion.handState(s.previousPose,{pose:mode==='standing'?'ready':'close'},Math.min(1,s.stageElapsed/5)):QimaiMotion.handState(s.previousPose,currentStep(),Math.min(1,s.phaseElapsed/moveSeconds()))});
    const fraction=s.challenge&&currentLesson().ai?Math.min(1,s.goodMs/QimaiCoach.holdMs):Math.min(1,s.phaseElapsed/phaseSeconds());
    const done=s.stage==='closing'?s.lessons.length*8:s.index*8+s.round*4+s.phase+fraction;
    $('sessionBar').style.width=Math.min(100,done/(s.lessons.length*8)*100)+'%';
    frameId=requestAnimationFrame(tick);
  }
  function advancePhase(){
    const s=session;
    if(s.challenge&&s.aiOn&&currentLesson().ai&&s.hold.complete)s.checkedSteps++;
    s.completedSteps++;s.previousPose=currentStep().pose;s.phaseElapsed=0;resetHold();feedback=null;s.phase++;
    if(s.phase<4){updatePracticeUI(true);return;}
    s.phase=0;s.round++;
    if(s.round<D.rounds){updatePracticeUI(true);return;}
    s.saving=true;completeLesson(s);
  }
  function toggleFreePractice(){
    const s=session;if(!s||s.demo||s.saving||s.stage==='closing')return;
    if(s.daily){
      // Changing daily modes starts all three movements again.
      checkpoint(s,true);s.id=crypto.randomUUID();s.startedAt=new Date().toISOString();s.revision=0;s.lastCheckpoint=0;
      s.startedMoves.clear();s.methods.clear();
      s.challenge=!s.challenge;s.index=0;s.completed=[];s.verifiedCount=0;s.totalElapsed=0;s.lessonElapsed=0;
      s.stage=s.challenge?'prepare':'run';s.stageElapsed=0;s.phaseElapsed=0;s.daily.spoken='';
      resetHold();s.daily.evaluator=window.QimaiDailyEvaluator.create(currentLesson().id,mode);
      feedback=null;Sound.stop();if(s.playing)Sound.start();updatePracticeUI(s.playing);return;
    }
    s.challenge=!s.challenge;resetHold();s.checkedSteps=0;s.aiEligible=false;feedback=null;s.phaseElapsed=0;
    if(s.challenge){s.completedSteps=0;s.previousPose=currentStep().pose;s.phase=0;s.round=0;s.phaseElapsed=0;s.lessonElapsed=0;s.stage='prepare';s.stageElapsed=0;}
    updatePracticeUI(true);
  }
  async function completeLesson(s){
    const lesson=currentLesson();
    s.pendingMove ??= {
      id:lesson.id,name:lesson.name,
      verified:s.challenge&&s.aiOn&&lesson.ai&&s.checkedSteps===lesson.steps.length*D.rounds
    };
    const verified=s.pendingMove.verified;
    // Movement completion is known before the independent reward transaction finishes.
    // Its later retry may update coins but must never add another attempt or point.
    checkpoint(s,true);
    try{
      const reward=await change(state=>{
        const alreadyCollected=!!state.cards[lesson.id]?.count;
        const entry=P.award(state,{id:s.lessonRecordId,lessonId:lesson.id,seconds:Math.min(900,s.lessonElapsed),verified,completedSteps:s.completedSteps,demo:s.demo});
        const completedCourse=entry.reason!=='demo'&&entry.reason!=='duplicate'&&s.index===s.lessons.length-1;
        return {...entry,newCard:!alreadyCollected&&!!state.cards[lesson.id]?.count,drawEarned:completedCourse&&awardFormDraw(state)};
      });
      if(session!==s) return;
      s.coins+=reward.coins;s.completed.push(s.pendingMove);s.pendingMove=null;if(verified)s.verifiedCount++;
      s.drawEarned=reward.drawEarned;
      if(reward.newCard&&cardSets[s.mode].some(card=>card.id===lesson.id))s.newCards.push(lesson.id);
      Sound.chime();
      s.index++;
      if(s.index>=s.lessons.length){s.index=s.lessons.length-1;s.phase=3;s.stage='closing';s.stageElapsed=0;}
      else{s.phase=0;s.round=0;s.lessonElapsed=0;s.lessonRecordId=crypto.randomUUID();s.aiEligible=s.aiOn;s.checkedSteps=0;s.completedSteps=0;}
      s.saving=false;checkpoint(s,true);renderPracticeDeck(s);updatePracticeUI(true);
    }catch(error){
      if(session!==s)return;
      s.playing=false;s.saving=false;s.phase=3;s.round=D.rounds-1;
      $('pausePractice').textContent='重试保存并继续';
      s.retrySave=true;
      toast('练习已完成，但进度尚未保存。请重试。');
    }
  }
  function finishPractice(){
    const s=session;if(!s)return;
    cancelAnimationFrame(frameId);Sound.stop();stopCamera();session=null;$('practice').hidden=true;
    $('siteNavShell').inert=false;document.querySelector('.workspace').inert=false;document.body.style.overflow='';
    const finished=!s.demo&&s.completed.length===s.lessons.length;
    const verified=finished&&s.completed.every(move=>move.verified);
    const earnedStamp=Boolean(s.daily&&finished);
    if(earnedStamp)s.daily.book.earn(s.daily.date,verified);
    const noteId=checkpoint(s,true);
    const focusResult=finished&&s.focusBreakId?focusTimer.complete(s.focusBreakId,s.date):null;
    const report={noteId,daily:!!s.daily,date:s.date,verified,demo:s.demo,completed:s.completed,coins:s.coins,seconds:s.totalElapsed,
      mode:s.mode,newCards:s.newCards,at:new Date(),name:getState().name,tightnessBefore:s.tightnessBefore};
    resultSummary=report;
    dailyArrival=s.daily&&s.noteStored&&(earnedStamp&&s.daily.book.writable||!finished&&noteId)
      ? {date:s.date,noteId,verified,source:s.daily.source,partial:!finished} : null;
    const vitality=(s.demo?Promise.resolve(null):readPracticeVitalityChange(noteId,focusResult?.credited?s.focusBreakId:'')).then(points=>{
      report.vitalityChange=points;
      return points;
    }).catch(()=>null);
    practiceFeedback.show({
      before:s.tightnessBefore,vitality,
      onScore:score=>{
        if(s.tightnessAfter===score)return;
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
    $('resultVitality').hidden=s.demo;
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
    $('resultJourney').hidden=!!s.daily;
    $('resultDraw').hidden=!finished||!!s.daily||$('resultDraw').disabled;
    $('resultDraw').textContent=s.drawEarned?'抽取本轮招式卡':'抽一张招式卡';
    $('resultJourney').classList.toggle('primary',!s.cardCollection);
    $('resultHome').hidden=earnedStamp;
    $('earnedCoins').parentElement.hidden=!!s.daily;
    if(s.daily){
      $('resultEyebrow').textContent=s.daily.date+' · '+s.daily.pillar+'日';
      $('resultTitle').textContent=earnedStamp?'今日三式完成':'本次日柱小练已结束';
      if(earnedStamp)$('resultDetail').textContent=verified?'摄像头已依次确认三个动作。':'完成三式自由跟练。';
      if(earnedStamp){
        $('resultHint').textContent=s.noteStored?'练习已记入看山手记。':'本次日记暂留在本页，请先复制，再返回今日日签。';
      }else $('resultHint').textContent='';
    }
    window.dispatchEvent(new CustomEvent('qimai-practice-result',{detail:{...resultSummary,noteStored:s.noteStored===true,source:s.daily?.source||'course'}}));
    $('resultDialog').showModal();
    if(s.daily?earnedStamp:(!s.demo&&s.completed.length))QimaiReminder.complete();else QimaiReminder.setBusy(false);
    render();
    if(isWuliView())wuli.enter();
    focusTimer.update();
  }
  function pausePractice(){
    const s=session;if(!s||!$('focusBreakCompletion').hidden)return;
    if(s.retrySave){s.retrySave=false;s.saving=true;s.playing=true;completeLesson(s);$('pausePractice').textContent='暂停';return;}
    s.playing=!s.playing;if(!s.playing)checkpoint(s,true);resetHold();feedback=null;drawSkeleton(null);renderObservation();
    $('pausePractice').textContent=s.playing?'暂停':'继续练习';
    if(s.playing){Sound.start();updatePracticeUI(true);}else Sound.stop();
  }
  function exitPractice(_event,forFocus=false){
    if(!session)return;
    const s=session;
    if(s.saving){toast('正在保存这段练习，请稍候');return;}
    if(!forFocus&&!s.focusBreakId&&!s.demo&&s.totalElapsed>0){finishPractice();return;}
    const noteId=checkpoint(s,true);
    const noteHint=noteId?(s.noteStored?'本次已记入练习日记。':'本次日记暂留在本页，可从山间旅程打开并复制。'):'';
    cancelAnimationFrame(frameId);Sound.stop();stopCamera();session=null;$('practice').hidden=true;
    $('siteNavShell').inert=false;document.querySelector('.workspace').inert=false;document.body.style.overflow='';
    if(isWuliView())wuli.enter();
    if(s.daily&&!forFocus){
      QimaiReminder.setBusy(false);
      if(s.daily.source==='atlas'&&(!noteId || (s.noteStored &&
        s.daily.recordArrival({date:s.date,source:s.daily.source,noteId,partial:true})))){
        returnToAtlas(s.daily);return;
      }
      render();toast(noteHint||'本次日柱小练已结束。');($('homeDaily')||homePracticeButton()).focus({preventScroll:true});return;
    }
    if(s.completed.length&&!s.demo)QimaiReminder.complete();else QimaiReminder.setBusy(false);
    const cardHint=s.newCards.length?`已点亮 ${s.newCards.length} 张新招式卡。`:'';
    toast([cardHint,noteHint].filter(Boolean).join(' ')||'本次练习已结束，可以随时再出发。');
    render();
    (isWuliView()?$('wuliTitle'):page==='journey'?$('movement-record'):homePracticeButton()).focus({preventScroll:true});
    focusTimer.update();
  }
  function showJourneyCollection(){
    dismiss('resultDialog');
    navigate('journey',true,'#movement-record','records');
    $('movement-record').focus({preventScroll:true});
  }
  function downloadReport(){
    if(!resultSummary)return;
    const r=resultSummary,c=document.createElement('canvas');c.width=900;c.height=900;
    const x=c.getContext('2d');x.fillStyle='#f3f8ff';x.fillRect(0,0,900,900);
    x.strokeStyle='#b8d2ef';x.lineWidth=2;x.strokeRect(35,35,830,830);
    x.fillStyle='#1773ed';x.font='24px sans-serif';x.fillText('气脉陪练 4.8 · 刘看山陪你舒展',70,105);
    x.fillStyle='#294467';x.font='bold 42px sans-serif';x.fillText(r.demo?'动作演示战报':'今天，也给自己一小段时间',70,180);
    x.font='24px sans-serif';x.fillStyle='#7a93b1';x.fillText(r.name+' · '+r.at.toLocaleDateString('zh-CN'),70,235);
    x.fillStyle='#b1904f';x.font='bold 35px sans-serif';x.fillText(r.daily?(r.verified?'日柱三式 · 动作检验已通过':'日柱三式 · 自由跟练'):r.demo?'演示完成':r.completed.length+' 段练习  ·  '+(r.seconds/60).toFixed(1)+' 分钟  ·  '+r.coins+' 金币',70,320);
    x.font='23px sans-serif';x.fillStyle='#5e7da2';
    r.completed.forEach((item,i)=>x.fillText('✓ '+item.name,70+(i%2)*390,390+Math.floor(i/2)*55));
    x.font='19px sans-serif';x.fillStyle='#34493e';
    if(Number.isInteger(r.tightnessAfter))x.fillText('主观肩颈紧绷度 '+r.tightnessBefore+' → '+r.tightnessAfter+' / 10',70,727);
    if(Number.isFinite(r.vitalityChange))x.fillText('本次气血养成积分 '+(r.vitalityChange>=0?'+':'')+r.vitalityChange,480,727);
    const degrees=reading=>reading==null?'—':reading+'°';
    if(r.rom?.neck)x.fillText('颈椎侧屈 左 '+degrees(r.rom.neck.left)+' / 右 '+degrees(r.rom.neck.right)+' · AAOS 参考 0°–45°',70,757);
    if(r.rom?.shoulder)x.fillText('肩关节外展 左 '+degrees(r.rom.shoulder.left)+' / 右 '+degrees(r.rom.shoulder.right)+' · AAOS 参考 0°–180°',70,784);
    x.font='16px sans-serif';x.fillStyle='#536c61';
    x.fillText(r.demo?'演示数据，不计入练习记录。':'角度为本机二维估计。画面不上传，仅供日常健康参考，非医疗诊断。',70,824);
    c.toBlob(blob=>{
      if(!blob){toast('图片生成失败，请重试');return;}
      const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='气脉陪练4.8-练习战报.png';link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
    },'image/png');
  }
  // 所有动态内容均转义，好友口令只作为数据导入。
  document.addEventListener('click',async event=>{
    const pageLink=event.target.closest('a[data-page]');
    if(pageLink&&!event.defaultPrevented&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey&&event.button===0){
      event.preventDefault();
      navigate(pageLink.dataset.page,true,pageLink.hash,pageLink.dataset.journeyTab);
      return;
    }
    const button=event.target.closest('button');if(!button)return;
    try{
      if(button.dataset.page)navigate(button.dataset.page);
      if(button.dataset.close)dismiss(button.dataset.close);
      if(button.dataset.buy){await change(state=>P.purchase(state,button.dataset.buy));toast('伙伴的新装扮已保存');}
      if(button.dataset.cheer){await change(state=>{const group=P.activeGroup(state),key=P.dayKey()+':'+button.dataset.cheer;if(!group.cheers.includes(key))group.cheers.push(key);});toast('这份鼓励已记在本机，见面时也告诉 TA 吧');}
    }catch(_){}
  });
  $('choosePractice').addEventListener('click',startMicroPractice);
  $('modeChooser').addEventListener('click',event=>{
    const button=event.target.closest('button[data-practice-mode]');
    if(!button)return;
    const seated=button.dataset.practiceMode==='seated';
    const lessons=seated?D.seated:$('courseLength').value==='short'?D.lessons.slice(0,3):D.lessons;
    startPractice(lessons,button.hasAttribute('data-practice-demo'));
  });
  $('practiceCard').addEventListener('click',()=>{if(cardLesson)startPractice([cardLesson]);});
  $('exitPractice').addEventListener('click',exitPractice);$('pausePractice').addEventListener('click',pausePractice);
  $('completeFocusBreak').addEventListener('click',()=>{
    if(session?.focusBreakId&&!$('focusBreakCompletion').hidden)finishPractice();
  });
  $('cameraToggle').addEventListener('click',toggleCamera);$('freePracticeToggle').addEventListener('click',toggleFreePractice);
  function openSettings(){
    if(!getState())return;
    setSoundSettings();
    if(!$('focusBreakDialog').open)$('settingsDialog').showModal();
  }
  $('settingsBtn').addEventListener('click',openSettings);
  $('quickSettings').addEventListener('click',openSettings);
  $('quickReminder').addEventListener('click',()=>{
    if(!getState())return;
    syncFocusSettings(focusTimer.get());
    focusTimer.update();
    if(!$('focusBreakDialog').open&&!$('breakDialog').open)$('activityDialog').showModal();
  });
  $('aboutBtn').addEventListener('click',()=>$('aboutDialog').showModal());
  $('dailyReturn').addEventListener('click',()=>returnToAtlas());
  $('resultHome').addEventListener('click',()=>{dismiss('resultDialog');navigate('home');});
  $('resultJourney').addEventListener('click',showJourneyCollection);
  $('downloadReport').addEventListener('click',downloadReport);
  $('soundToggle').addEventListener('click',()=>updateSound('voice',!getState().settings.voice));
  $('musicToggle').addEventListener('click',()=>updateSound('music',!getState().settings.music));
  for(const [id,key] of [['settingVoice','voice'],['settingBreath','breath'],['settingMusic','music'],['breathToggle','breath']])$(id).addEventListener('change',event=>updateSound(key,event.target.checked));
  $('settingLanguage').addEventListener('change',event=>updateSound('voiceLanguage',event.target.value));
  $('settingVolume').addEventListener('change',event=>updateSound('volume',Number(event.target.value)));
  $('testVoice').addEventListener('click',()=>{if(!getState().settings.voice){toast(panelText('请先开启动作口令'));return;}Sound.ensure();Sound.speak('放松肩膀，保持自然呼吸。准备好，我们一起慢慢开始。');});
  window.addEventListener('qimai-start-daily',event=>startDaily(event.detail?.source==='reminder'?'reminder':'home'));
  window.addEventListener('qimai-start-practice',()=>{
    dismiss('settingsDialog');dismiss('activityDialog');dismiss('resultDialog');
    startMicroPractice();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)checkpoint(session,true);
    if(document.hidden&&session?.playing&&!session.saving){session.playing=false;resetHold();feedback=null;drawSkeleton(null);renderObservation();Sound.stop();$('pausePractice').textContent='继续练习';}
    if(!document.hidden)drawIdle();
  });
  window.addEventListener('pagehide',()=>{wuli.leave();checkpoint(session,true);Sound.stop();stopCamera();cancelAnimationFrame(frameId);});
  window.addEventListener('pageshow',event=>{
    if(event.persisted&&isWuliView()&&!session)wuli.enter();
    if(event.persisted&&session?.daily){
      session.playing=false;lastAt=performance.now();$('pausePractice').textContent='继续练习';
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
      startMicroPractice();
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
