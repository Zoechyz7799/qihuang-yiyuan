(function () {
  'use strict';
  // 参照《易筋经》讲解音频（实测约 2.3-2.7 音节/秒、高频极弱、五声音阶轻音乐铺底）调校：
  // - 语速放慢到 0.68 倍，贴近参考音频从容的讲解节奏（想再慢/快只改这一个值）。
  // - 保留女声音色：pitch 保持 1.0 不降调，柔和感改由 voiceBus 的低通+高频衰减实现。
  // - 播报时把背景音乐压到 MUSIC_DUCK，保证口令清晰。
  const VOICE_RATE = 0.68;
  const VOICE_PITCH = 1.0;
  const MUSIC_DUCK = .12;
  const WAIST_MUSIC_DUCK = .32;
  const WAIST_MUSIC_LEVEL = .72;
  const WAIST_MUSIC_PATH = 'assets/music/waist-soft-piano.m4a';
  let ctx,master,voiceBus,musicBus,timer,voiceEnabled=true,musicEnabled=false,volume=.18,index=0;
  let voiceNode=null,voiceGeneration=0,speaking=false;
  let musicOn=false,musicKind='default',musicGeneration=0,waistLoop=null,waistOffset=0,waistVoiceLoad=null;
  let voiceLanguage='zh-CN',systemUtterance=null;
  let status=()=>{};
  const clips=new Map();
  const deviceLocales={'zh-CN':'zh-CN',en:'en-US',ja:'ja-JP',ko:'ko-KR'};
  const notes=[220,261.63,293.66,329.63,392,440,392,329.63,293.66,261.63,220,196];
  const active=new Set();
  function ensure(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio) return false;
    if(!ctx){
      ctx=new Audio();
      master=ctx.createGain();master.gain.value=volume;master.connect(ctx.destination);
      // 背景轻音乐独立总线，播报语音时压低到 MUSIC_DUCK，保证口令清晰。
      musicBus=ctx.createGain();musicBus.gain.value=1;musicBus.connect(master);
      // 语音柔和链：2.8kHz 起温和衰减高频 + 4.5kHz 低通，
      // 复刻参考音频"高频收敛、温润不刺耳"的听感，且不改变女声音高。
      voiceBus=ctx.createBiquadFilter();
      voiceBus.type='highshelf';voiceBus.frequency.value=2800;voiceBus.gain.value=-5.5;
      const lowpass=ctx.createBiquadFilter();
      lowpass.type='lowpass';lowpass.frequency.value=4500;lowpass.Q.value=.5;
      voiceBus.connect(lowpass).connect(master);
    }
    if(ctx.state==='suspended') ctx.resume().catch(()=>{});
    return true;
  }
  function note(freq,length=3,level=.12,attack=.4){
    if(!ctx) return;
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type='sine';osc.frequency.value=freq;
    const at=ctx.currentTime;
    gain.gain.setValueAtTime(.0001,at);
    gain.gain.exponentialRampToValueAtTime(level,at+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,at+length);
    osc.connect(gain).connect(musicBus);
    osc.start();osc.stop(at+length+.05);
    active.add(osc);osc.onended=()=>{active.delete(osc);osc.disconnect();gain.disconnect();};
  }
  function startAmbientMusic(){
    note(110,9,.035,1.6);
    const play=()=>{note(notes[index++%notes.length],4.2,.1,.6);};
    play();timer=setInterval(play,3200);
  }
  function startWaistMusic(generation){
    loadClip(WAIST_MUSIC_PATH).then(buffer=>{
      if(generation!==musicGeneration)return;
      const source=ctx.createBufferSource();
      const gain=ctx.createGain();
      const at=ctx.currentTime;
      source.buffer=buffer;
      source.loop=true;
      source.loopEnd=Math.min(64,buffer.duration);
      const offset=waistOffset%source.loopEnd;
      gain.gain.setValueAtTime(0,at);
      gain.gain.linearRampToValueAtTime(WAIST_MUSIC_LEVEL,at+.55);
      source.connect(gain).connect(musicBus);
      source.onended=()=>{source.disconnect();gain.disconnect();};
      source.start(at,offset);
      waistLoop={source,gain,offset,startedAt:at};
    }).catch(()=>{
      if(generation===musicGeneration)startAmbientMusic();
    });
  }
  function stopWaistMusic(){
    if(!waistLoop)return;
    const {source,gain,offset,startedAt}=waistLoop;
    const at=ctx.currentTime;
    waistOffset=(offset+at-startedAt)%source.loopEnd;
    if(gain.gain.cancelAndHoldAtTime)gain.gain.cancelAndHoldAtTime(at);
    else gain.gain.cancelScheduledValues(at);
    gain.gain.linearRampToValueAtTime(0,at+.18);
    source.stop(at+.19);
    waistLoop=null;
  }
  function music(on){
    if(on&&musicOn)return;
    musicOn=on&&ensure();
    const generation=++musicGeneration;
    clearInterval(timer);timer=null;
    active.forEach(osc=>{try{osc.stop();}catch(_){}});
    stopWaistMusic();
    if(!musicOn)return;
    if(musicKind==='waist')startWaistMusic(generation);
    else startAmbientMusic();
  }
  function syncMusicGain(timeConstant){
    if(!musicBus)return;
    const duck=musicKind==='waist'?WAIST_MUSIC_DUCK:MUSIC_DUCK;
    musicBus.gain.setTargetAtTime(speaking?duck:1,ctx.currentTime,timeConstant);
  }
  function restore(){
    speaking=false;systemUtterance=null;
    syncMusicGain(.2);
    if(master) master.gain.setTargetAtTime(volume,ctx.currentTime,.15);
  }
  function cancelVoice(){
    voiceGeneration++;
    if(voiceNode){voiceNode.onended=null;try{voiceNode.stop();}catch(_){}voiceNode.disconnect();voiceNode=null;}
    window.speechSynthesis?.cancel();
    restore();
  }
  function systemSpeech(text,generation,rate=VOICE_RATE){
    if(generation!==voiceGeneration||!voiceEnabled)return;
    const language=voiceLanguage;
    const localized=window.QimaiVoiceLocales;
    const unavailable=()=>{
      if(generation!==voiceGeneration)return;
      restore();
      status(localized?.message('unavailable',language)||'暂时无法播放所选语音，请跟随画面提示或选择其他语言。');
    };
    const synthesis=window.speechSynthesis;
    const line=language==='zh-CN'?text:localized?.translate(text,language);
    if(!synthesis||!window.SpeechSynthesisUtterance||!line){unavailable();return;}
    try {
      const locale=deviceLocales[language];
      const primary=locale.split('-')[0];
      const voices=synthesis.getVoices();
      const matching=voices.filter(voice=>voice.lang.toLowerCase().split(/[-_]/)[0]===primary);
      const exact=matching.filter(voice=>voice.localService&&voice.lang.toLowerCase().replace('_','-')===locale.toLowerCase());
      const voice=exact.find(voice=>/enhanced|premium|natural|siri/i.test(voice.name))||exact[0]||
        matching.find(voice=>voice.localService)||matching[0];
      if(!voice&&voices.length){unavailable();return;}
      const utterance=new window.SpeechSynthesisUtterance(line);
      systemUtterance=utterance;
      utterance.lang=voice?.lang||locale;utterance.rate=rate;utterance.volume=.86;
      if('pitch' in utterance) utterance.pitch=VOICE_PITCH;
      if(voice) utterance.voice=voice;
      utterance.onstart=()=>{
        if(systemUtterance===utterance)status(localized?.message('playing',language)||'正在使用设备语音播放。');
      };
      utterance.onend=()=>{if(systemUtterance===utterance)restore();};
      utterance.onerror=unavailable;
      synthesis.speak(utterance);
    } catch (_) {
      unavailable();
    }
  }
  function loadClip(path){
    if(!clips.has(path))clips.set(path,fetch(path).then(response=>{
      if(!response.ok)throw Error('口令音频读取失败');
      return response.arrayBuffer();
    }).then(bytes=>ctx.decodeAudioData(bytes)).catch(error=>{clips.delete(path);throw error;}));
    return clips.get(path);
  }
  function packedRanges(text,ranges){
    if(!ranges)return null;
    if(Object.hasOwn(ranges,text))return [ranges[text]];
    const match=text.match(/^(.+?)[。\s](保持自然呼吸|自然呼吸|自然吸气|自然呼气)$/);
    return match&&Object.hasOwn(ranges,match[1])&&Object.hasOwn(ranges,match[2])?[ranges[match[1]],ranges[match[2]]]:null;
  }
  function playClip(buffer,generation,ranges,rate=VOICE_RATE){
    const parts=ranges||[[0,buffer.duration]];
    function playPart(index){
      if(generation!==voiceGeneration||!voiceEnabled)return;
      const [offset,duration]=parts[index];
      const source=ctx.createBufferSource();
      source.buffer=buffer;source.playbackRate.value=rate;source.connect(voiceBus);
      voiceNode=source;
      source.onended=()=>{
        source.disconnect();
        if(generation!==voiceGeneration)return;
        voiceNode=null;
        if(index+1<parts.length)playPart(index+1);
        else restore();
      };
      source.start(0,offset,duration);
    }
    playPart(0);
  }
  function loadWaistVoice(path){
    if(!waistVoiceLoad)waistVoiceLoad=loadClip(path);
    return waistVoiceLoad;
  }
  function prepareWaist(){
    if(!ensure())return;
    if(musicEnabled)void loadClip(WAIST_MUSIC_PATH).catch(()=>{});
    const bank=window.QimaiWaistVoice;
    if(voiceEnabled&&voiceLanguage==='zh-CN'&&bank)void loadWaistVoice(bank.path).catch(()=>{});
  }
  function speak(text,{waist=false}={}){
    if(!voiceEnabled)return false;
    cancelVoice();
    const generation=voiceGeneration;
    const chinese=voiceLanguage==='zh-CN';
    const bank=waist?window.QimaiWaistVoice:window.QimaiPracticeVoice;
    const legacy=!waist&&chinese&&window.QimaiVoiceClips?.[text];
    const ranges=chinese&&packedRanges(text,bank?.ranges);
    const path=ranges?bank.path:legacy;
    const deviceRate=waist ? .9 : VOICE_RATE;
    speaking=true;
    syncMusicGain(.08);
    if(path&&ensure()){
      const loading=waist?loadWaistVoice(path):loadClip(path);
      loading.then(buffer=>{
        if(generation!==voiceGeneration)return;
        playClip(buffer,generation,ranges,waist?1:VOICE_RATE);
        status('正在播放离线普通话口令。');
      }).catch(async()=>{
        if(generation!==voiceGeneration)return;
        if(ranges&&legacy){
          const backup=await loadClip(legacy).catch(()=>null);
          if(backup){playClip(backup,generation);return;}
        }
        systemSpeech(text,generation,deviceRate);
      });
    }else systemSpeech(text,generation,deviceRate);
    return true;
  }
  function settings(value,playing=false,kind='default'){
    if(kind!==musicKind){
      music(false);
      waistOffset=0;
      musicKind=kind;
    }
    const requested=typeof value.voiceLanguage==='string'?value.voiceLanguage.toLowerCase().split(/[-_]/)[0]:'';
    const language=['en','ja','ko'].includes(requested)?requested:'zh-CN';
    const languageChanged=language!==voiceLanguage;
    voiceLanguage=language;
    voiceEnabled=value.voice;musicEnabled=value.music;volume=value.volume;
    if(!voiceEnabled||languageChanged) cancelVoice();
    if(master) master.gain.setTargetAtTime(volume,ctx.currentTime,.1);
    syncMusicGain(.1);
    music(playing && musicEnabled);
  }
  function pause(){music(false);cancelVoice();}
  function stop(){pause();waistOffset=0;waistVoiceLoad=null;}
  window.QimaiSound={ensure,speak,settings,prepareWaist,pause,stop,isSpeaking:()=>speaking,onStatus:fn=>{status=fn;},start:()=>music(musicEnabled),chime:()=>{if((voiceEnabled||musicEnabled)&&ensure()){note(523.25,1);note(659.25,1.5);}}};
})();
