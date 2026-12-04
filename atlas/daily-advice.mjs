const themes = {
  金: {
    topic: ['呼吸', 'breathing'],
    office: {
      joke: ['我的嗓子递了转岗申请，想当文字客服。', 'My voice put in for a transfer to text support.'],
      suggestion: ['开完一场会，口干就喝几口水。能打字的事用文字，让嗓子休息几分钟。', 'After a meeting, take a few sips if your mouth feels dry. Use chat where you can and give your voice a few quiet minutes.'],
    },
    campus: {
      joke: ['讲到第十二页，我的嗓子申请切成字幕。', 'On slide twelve, my voice put in a request to switch to captions.'],
      suggestion: ['组会或答辩排练一遍后停几分钟，口干就喝几口水，再练下一遍。', 'After a rehearsal for your lab talk or defense, pause a few minutes before the next run. Take a few sips if your mouth feels dry.'],
    },
  },
  木: {
    topic: ['眼睛和筋', 'the eyes and sinews'],
    office: {
      joke: ['表格还有七十二行，眼睛已在窗边打卡。', 'Seventy-two rows to go. My eyes are already clocked in at the window.'],
      suggestion: ['核完这一页，视线挪到窗外或办公室远处。松开鼠标，轻轻张合手掌。', 'Finish the page, then look out the window or across the office. Let go of the mouse and gently open and close your hand.'],
    },
    campus: {
      joke: ['鼠标说再握这么紧，它就要争论文署名了。', 'The mouse says this grip earns it co-authorship.'],
      suggestion: ['保存这一页笔记或这张图，把前臂搭在桌面上。放下鼠标，抬眼看看远处。', 'Save the page or figure and rest your forearm on the desk. Let go of the mouse and look into the distance for a moment.'],
    },
  },
  火: {
    topic: ['精神活动和情绪', 'mental activity and emotions'],
    office: {
      joke: ['我离开了会议，肩膀好像还在线。', 'I left the meeting. My shoulders appear to still be on the call.'],
      suggestion: ['写下一个待办，关掉会议窗口，放下双肩，自然呼吸几次再开下一项。', 'Write down one next step, close the meeting window, lower your shoulders, and take a few normal breaths before the next task.'],
    },
    campus: {
      joke: ['进度条和椅子在争年度留人奖。', 'My chair and the progress bar are competing for the Keeping Me Here Award.'],
      suggestion: ['题目做完一页，或任务已经在后台稳稳地跑着，就先离开屏幕走几步。', 'After a page of exercises, or once a job is safely running in the background, step away from the screen and walk a little.'],
    },
  },
  土: {
    topic: ['食物和水液的运化', 'how food and fluids are transformed and transported'],
    office: {
      joke: ['午间空档被会议占了，饭盒已提交正式投诉。', 'A meeting stole my lunch slot. My lunch box has filed a formal complaint.'],
      suggestion: ['在日历上给午饭留一格。饭后舒服就慢慢走回工位，觉得撑就把舒展留到下次间隙。', 'Reserve a slot for lunch. Walk back at an easy pace if comfortable, or save the stretches for a later break if you still feel full.'],
    },
    campus: {
      joke: ['离下节课还有七分钟，课表偷偷办了场咀嚼计时赛。', 'Seven minutes until class. Apparently my timetable has organized a speed-chewing event.'],
      suggestion: ['挑一段够用的课间坐下来吃饭。饭后愿意活动就慢慢走回自习室。', 'Choose a long enough gap between classes to sit down and eat. If you feel like moving afterward, walk back to the study room at an easy pace.'],
    },
  },
  水: {
    topic: ['腰背的感受', 'how the lower back feels'],
    office: {
      joke: ['椅子说要给我颁久坐奖，我打算站着领奖。', 'My chair is giving me a trophy for sitting. I plan to accept it standing up.'],
      suggestion: ['长会散场后双脚踩稳，慢慢起身走几步。坐回去时，把常用文件放到手边。', 'After a long meeting, plant both feet, stand slowly, and walk a little. Bring your usual files within reach when you sit down again.'],
    },
    campus: {
      joke: ['自习椅问我要不要续租，我先去走廊看房。', 'The study chair asked if I’d renew my lease. I’m looking around the hallway first.'],
      suggestion: ['记下读到的页码，两脚踩稳，慢慢起来。去走廊走几步，再回来接着读。', 'Mark your page, plant both feet, and stand slowly. Take a short hallway walk before you come back to read.'],
    },
  },
};

const personalNotes = {
  'low-energy': [
    '你提到平时较少有余力。今天切到省电版，先坐着换个姿势，想活动再做一个小动作。',
    'Your check-in suggests you rarely have much energy to spare. Try a low-key break: change position in your seat, then make one small movement if you feel like it.',
  ],
  'low-rest': [
    '你提到平时较少睡得解乏。短歇做到舒服就好。收工时记下明天的第一步，给睡前留个空当。',
    'Your check-in suggests you rarely wake feeling rested. Keep the break comfortable. At the end of the day, leave a note for tomorrow and give yourself time to wind down.',
  ],
  gentle: [
    '今天先切到省电版。坐着换个姿势，想活动再做一个小动作。',
    'Start with an easy break. Change position in your seat, then make one small movement if you feel like it.',
  ],
  neutral: [
    '下一个任务开场前，给自己留个空当。起身走几步，或者坐着换个舒服的姿势。',
    'Leave a little time before your next task. Take a few steps or shift to a comfortable position in your chair.',
  ],
};

const steadyNotes = {
  office: ['把短歇固定在发完一封邮件后。去接个水，再回来开下一份文档。', 'Make a habit of taking a short break after sending an email. Get a glass of water before opening the next document.'],
  campus: ['把短歇固定在翻到下一章前。先去走廊走几步，再回来接着读。', 'Take a short break before starting the next chapter. Walk a little down the hall, then come back to your reading.'],
};

function personalAdvice(profile, setting) {
  if (profile?.routine === 'steady') return steadyNotes[setting];
  if (profile?.routine === 'low-energy' || profile?.routine === 'low-rest') return personalNotes[profile.routine];
  if (!Number.isInteger(profile?.value) || profile.value < 46 || profile.value > 54) return null;
  // The legacy score combines energy and rest, so it can only select a general adjustment.
  if (profile.value < 50) return personalNotes.gentle;
  if (profile.value > 50) return steadyNotes[setting];
  return personalNotes.neutral;
}

export function dailyAdvice(today, setting, profile, english = false) {
  const scene = setting === 'campus' ? 'campus' : 'office';
  const language = english ? 1 : 0;
  const theme = themes[today.element];
  const context = english
    ? `On a ${today.pinyin} day, the traditional ${today.en}–${today.organEn} pairing points to ${theme.topic[1]}. `
    : `${today.pillar}日从「${today.stem}」取${today.element}，传统配${today.organ}，借它聊聊${theme.topic[0]}。`;
  return {
    joke: context + theme[scene].joke[language],
    suggestion: theme[scene].suggestion[language],
    personal: personalAdvice(profile, scene)?.[language] ?? '',
  };
}
