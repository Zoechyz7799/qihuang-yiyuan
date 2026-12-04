import { getSeasonReading } from './season-calendar.mjs';

const dayActions = {
  木: ['久坐后先走几步，再小幅向两侧舒展。', 'After sitting, walk a few steps, then reach gently to each side.'],
  火: ['收完手头一段，放下双肩，慢慢转腕。', 'At a stopping point, drop your shoulders and turn your wrists slowly.'],
  土: ['饭后觉得舒服时，再从小幅交替单举开始。', 'When comfortable after eating, start with small alternating palm lifts.'],
  金: ['放松双肩，再小幅开合双臂，呼吸照常。', 'Relax your shoulders and gently open and close your arms while breathing normally.'],
  水: ['先踩稳双脚、换个坐姿，再决定要不要起身。', 'Plant both feet and change your seated position before deciding whether to stand.'],
};

const seasonActions = {
  spring: ['换到温度舒适的位置，再活动肩颈。', 'Find a comfortable spot before moving your neck and shoulders.'],
  summer: ['刚赶路回来时，先坐片刻，口渴可喝几口水。', 'If you have just rushed in, pause for a moment and sip water if thirsty.'],
  autumn: ['如果刚讲完一场会或课，给嗓子留片刻安静。', 'If you have just finished a call or a class, give your voice a quiet moment.'],
  winter: ['手脚冷时，先添衣或走两步再开始。', 'If your hands or feet feel cold, add a layer or take a few steps before you begin.'],
};

const natalCues = {
  木: ['放下鼠标或笔，把视线移往远处。', 'Put down the mouse or pen and look into the distance.'],
  火: ['写下下一件待办，给自己留几次平常的呼吸。', 'Write down your next task and give yourself a few normal breaths.'],
  土: ['在日程里给正餐留个空档。', 'Make room for a meal in your schedule.'],
  金: ['讲了一阵话就歇歇嗓，能打字时用文字。', 'Rest your voice after a stretch of talking and type when you can.'],
  水: ['起身前先把座位坐稳，常用资料放到手边。', 'Sit steadily before standing, and bring your usual materials within easy reach.'],
};

export function birthPracticeNote(day, birth, english = false) {
  const season = getSeasonReading(day.date);
  const lang = english ? 1 : 0;
  const label = english ? 'Your practice note' : '定制练习提醒';
  const today = english
    ? `${day.pinyin} (${day.pillar}) · ${day.en}–${day.organEn} · ${season.term.en} (${season.season.en})`
    : `${day.pillar}日 · ${day.element}配${day.organ} · ${season.term.name}（${season.season.name}）`;
  const text = [dayActions[day.element][lang], seasonActions[season.season.id][lang]].join(english ? ' ' : '');
  if (!birth?.date) return { label, context: today, text, birthText: '' };

  const [year, month] = birth.date.split('-').map(Number);
  const birthMonth = english
    ? new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(year, month - 1, 1))
    : `${year}年${month}月`;
  const birthTopic = english ? birth.movement.en : `${birth.movement.element}运`;
  const context = english
    ? `${today} · Born ${birthMonth}, ${birth.term.en} (${birthTopic})`
    : `${today} · ${birthMonth}出生，${birth.term.name}（${birthTopic}）`;
  const sameSeason = birth.season.id === season.season.id;
  const birthText = english
    ? (sameSeason ? 'Your birth solar term falls in the same season. ' : 'Today’s solar term guides the timing. ') +
      `For an extra cue, borrow the traditional ${birthTopic} theme of your birth year. ${natalCues[birth.movement.element][lang]}`
    : (sameSeason ? '出生节气与现在同季。' : '练习节奏按眼下的时令来。') +
      `再借出生年的${birthTopic}作生活提示。${natalCues[birth.movement.element][lang]}`;
  return { label, context, text, birthText };
}
