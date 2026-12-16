(function () {
  'use strict';
  let ctx,master,voiceBus,timer,voiceEnabled=true,musicEnabled=false,volume=.18,index=0;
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
    if(!ctx){
      ctx=new Audio();
      master=ctx.createGain();master.gain.value=volume;master.connect(ctx.destination);
      voiceBus=ctx.createBiquadFilter();
      voiceBus.type='highshelf';voiceBus.frequency.value=3800;voiceBus.gain.value=-2.2;
      voiceBus.connect(ctx.destination);
    }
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
      const primary=locale.split('-')[0];
      const voices=synthesis.getVoices();
      const matching=voices.filter(voice=>voice.lang.toLowerCase().split(/[-_]/)[0]===primary);
      const exact=matching.filter(voice=>voice.localService&&voice.lang.toLowerCase().replace('_','-')===locale.toLowerCase());
      const voice=exact.find(voice=>/enhanced|premium|natural|siri/i.test(voice.name))||exact[0]||
        matching.find(voice=>voice.localService)||matching[0];
      if(!voice&&voices.length){unavailable();return;}
      const utterance=new window.SpeechSynthesisUtterance(line);
      systemUtterance=utterance;
      utterance.lang=voice?.lang||locale;utterance.rate=.93;utterance.volume=.86;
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
  function packedRanges(text){
    const ranges=window.QimaiPracticeVoice?.ranges;
    if(!ranges)return null;
    if(Object.hasOwn(ranges,text))return [ranges[text]];
    const match=text.match(/^(.+?)[。\s](保持自然呼吸|自然呼吸|自然吸气|自然呼气)$/);
    return match&&Object.hasOwn(ranges,match[1])&&Object.hasOwn(ranges,match[2])?[ranges[match[1]],ranges[match[2]]]:null;
  }
  function playClip(buffer,generation,ranges){
    const parts=ranges||[[0,buffer.duration]];
    function playPart(index){
      if(generation!==voiceGeneration||!voiceEnabled)return;
      const [offset,duration]=parts[index];
      const source=ctx.createBufferSource();
      source.buffer=buffer;source.connect(voiceBus);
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
  function speak(text){
    if(!voiceEnabled)return false;
    cancelVoice();
    const generation=voiceGeneration;
    const chinese=voiceLanguage==='zh-CN';
    const legacy=chinese&&window.QimaiVoiceClips?.[text];
    const ranges=chinese&&packedRanges(text);
    const path=ranges?window.QimaiPracticeVoice.path:legacy;
    speaking=true;
    if(master)master.gain.setTargetAtTime(volume*.25,ctx.currentTime,.1);
    if(path&&ensure()){
      loadClip(path).then(buffer=>{
        if(generation!==voiceGeneration)return;
        playClip(buffer,generation,ranges);
        status('正在播放离线普通话口令。');
      }).catch(async()=>{
        if(generation!==voiceGeneration)return;
        if(ranges&&legacy){
          const backup=await loadClip(legacy).catch(()=>null);
          if(backup){playClip(backup,generation);return;}
        }
        systemSpeech(text,generation);
      });
    }else systemSpeech(text,generation);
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
