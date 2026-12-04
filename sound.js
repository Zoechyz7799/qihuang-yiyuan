(function () {
  'use strict';
  let ctx,master,timer,voiceEnabled=true,musicEnabled=false,volume=.18,index=0;
  let voiceNode=null,voiceGeneration=0,speaking=false;
  let voiceLanguage='zh-CN',systemUtterance=null;
  let status=()=>{};
  const clips=new Map();
  const deviceLocales={'zh-CN':'zh-CN',en:'en-US',ja:'ja-JP',ko:'ko-KR'};
  const notes=[220,261.63,293.66,329.63,392,440,392,329.63,293.66,261.63,220,196];
  const active=new Set();
  function ensure(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio) return false;
    if(!ctx){ctx=new Audio();master=ctx.createGain();master.gain.value=volume;master.connect(ctx.destination);}
    if(ctx.state==='suspended') ctx.resume().catch(()=>{});
    return true;
  }
  function note(freq,length=3){
    if(!ctx) return;
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type='sine';osc.frequency.value=freq;
    const at=ctx.currentTime;
    gain.gain.setValueAtTime(.0001,at);
    gain.gain.exponentialRampToValueAtTime(.15,at+.08);
    gain.gain.exponentialRampToValueAtTime(.0001,at+length);
    osc.connect(gain).connect(master);
    osc.start();osc.stop(at+length+.05);
    active.add(osc);osc.onended=()=>{active.delete(osc);osc.disconnect();gain.disconnect();};
  }
  function music(on){
    clearInterval(timer);timer=null;
    active.forEach(osc=>{try{osc.stop();}catch(_){}});
    if(!on||!ensure()) return;
    const play=()=>{note(notes[index++%notes.length],3.5);};
    play();timer=setInterval(play,2600);
  }
  function restore(){
    speaking=false;systemUtterance=null;
    if(master) master.gain.setTargetAtTime(volume,ctx.currentTime,.15);
  }
  function cancelVoice(){
    voiceGeneration++;
    if(voiceNode){voiceNode.onended=null;try{voiceNode.stop();}catch(_){}voiceNode.disconnect();voiceNode=null;}
    window.speechSynthesis?.cancel();
    restore();
  }
  const femaleVoiceHints=/female|samantha|karen|moira|victoria|susan|zira|salli|joanna|ivy|kimberly|kendra|emma|amy|olivia|ava|allison|kathy|tessa|fiona|veena|nicky|google\s+us\s+english\s+female|microsoft\s+zira/i;
  const maleVoiceHints=/male|\bdaniel\b|\balex\b|\bdavid\b|\bfred\b|\btom\b|\bbrian\b|\bralph\b|\bbruce\b|\bmark\b|\beddy\b|\bnathan\b|\bmatthew\b|\bjustin\b|\bjoey\b|google\s+us\s+english\s+male|microsoft\s+david|microsoft\s+mark/i;
  function preferFemaleVoice(candidates){
    if(!candidates.length) return null;
    const ranked=candidates.slice().sort((a,b)=>{
      const score=voice=>{
        const name=`${voice.name||''} ${voice.voiceURI||''}`;
        let value=0;
        if(femaleVoiceHints.test(name)) value+=4;
        if(maleVoiceHints.test(name)) value-=4;
        if(voice.localService) value+=1;
        return value;
      };
      return score(b)-score(a);
    });
    const female=ranked.find(voice=>femaleVoiceHints.test(`${voice.name||''} ${voice.voiceURI||''}`));
    if(female) return female;
    const nonMale=ranked.find(voice=>!maleVoiceHints.test(`${voice.name||''} ${voice.voiceURI||''}`));
    return nonMale||ranked[0];
  }
  function pickSystemVoice(voices,locale,preferFemale){
    const primary=locale.split('-')[0].toLowerCase();
    const matching=voices.filter(voice=>voice.lang.toLowerCase().split(/[-_]/)[0]===primary);
    if(!matching.length) return null;
    if(preferFemale){
      const exactLocal=matching.filter(voice=>voice.localService&&voice.lang.toLowerCase().replace('_','-')===locale.toLowerCase());
      return preferFemaleVoice(exactLocal.length?exactLocal:matching);
    }
    const exact=matching.find(voice=>voice.localService&&voice.lang.toLowerCase().replace('_','-')===locale.toLowerCase());
    return exact||matching.find(voice=>voice.localService)||matching[0];
  }
  function systemSpeech(text,generation){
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
      const voices=synthesis.getVoices();
      const voice=pickSystemVoice(voices,locale,language!=='zh-CN');
      if(!voice&&voices.length){unavailable();return;}
      const utterance=new window.SpeechSynthesisUtterance(line);
      systemUtterance=utterance;
      utterance.lang=voice?.lang||locale;utterance.rate=.88;utterance.volume=.9;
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
  function speak(text){
    if(!voiceEnabled) return false;
    cancelVoice();
    const generation=voiceGeneration,path=voiceLanguage==='zh-CN'&&window.QimaiVoiceClips?.[text];
    speaking=true;
    if(path&&ensure()){
      if(master) master.gain.setTargetAtTime(volume*.25,ctx.currentTime,.1);
      if(!clips.has(path))clips.set(path,fetch(path).then(response=>{
        if(!response.ok)throw Error('口令音频读取失败');
        return response.arrayBuffer();
      }).then(bytes=>ctx.decodeAudioData(bytes)).catch(error=>{clips.delete(path);throw error;}));
      clips.get(path).then(buffer=>{
        if(generation!==voiceGeneration||!voiceEnabled)return;
        const source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);
        voiceNode=source;
        source.onended=()=>{source.disconnect();if(generation===voiceGeneration){voiceNode=null;restore();}};
        source.start();
        status('离线中文口令已播放，动作与呼吸提示同步显示文字。');
      }).catch(()=>systemSpeech(text,generation));
    }else{
      if(master) master.gain.setTargetAtTime(volume*.25,ctx.currentTime,.1);
      systemSpeech(text,generation);
    }
    return true;
  }
  function settings(value,playing=false){
    const requested=typeof value.voiceLanguage==='string'?value.voiceLanguage.toLowerCase().split(/[-_]/)[0]:'';
    const language=['en','ja','ko'].includes(requested)?requested:'zh-CN';
    const languageChanged=language!==voiceLanguage;
    voiceLanguage=language;
    voiceEnabled=value.voice;musicEnabled=value.music;volume=value.volume;
    if(!voiceEnabled||languageChanged) cancelVoice();
    if(master) master.gain.setTargetAtTime(volume*(speaking ? .25 : 1),ctx.currentTime,.1);
    music(playing && musicEnabled);
  }
  function stop(){music(false);cancelVoice();}
  window.QimaiSound={ensure,speak,settings,stop,isSpeaking:()=>speaking,onStatus:fn=>{status=fn;},start:()=>music(musicEnabled),chime:()=>{if((voiceEnabled||musicEnabled)&&ensure()){note(523.25,1);note(659.25,1.5);}}};
})();
