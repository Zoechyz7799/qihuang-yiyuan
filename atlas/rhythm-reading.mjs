// Editorial prompts match the three movements for each of the ten stems.
const practiceThemes = [
  ['向两侧慢慢舒展', 'Reach gently to each side'],
  ['松肩展臂', 'Relax the shoulders and open the arms'],
  ['转腕展掌', 'Turn the wrists and open the palms'],
  ['展臂，缓缓收势', 'Open the arms and settle slowly'],
  ['交替单举，上下舒展', 'Alternate the single-palm lift'],
  ['轻缓单举，舒展腰身', 'Lift gently, stretch and release the waist'],
  ['松肩开合', 'Release the shoulders and open the arms'],
  ['转腕松肩', 'Loosen the wrists and shoulders'],
  ['展臂暖掌', 'Open the arms and warm the palms'],
  ['侧身舒展，暖掌收势', 'Reach to each side and finish with warm palms']
];

const branchPhases = {
  子:'水', 丑:'土', 寅:'木', 卯:'木', 辰:'土', 巳:'火',
  午:'火', 未:'土', 申:'金', 酉:'金', 戌:'土', 亥:'水'
};
const phases = ['木','火','土','金','水'];
const phaseNames = ['Wood','Fire','Earth','Metal','Water'];
const observations = {
  木: {
    title: ['留意久坐后的两侧舒展', 'Notice how each side moves after sitting'],
    check: ['如果今天坐得久，起身活动前，先感受两侧伸展是否都舒服。', 'If you have been sitting for a long time, notice how comfortable it feels to reach to either side.'],
    ready: ['从小幅度开始，左右各按自己舒适的范围做。', 'Start with a small reach. Let each side move within its own comfortable range.'],
    extra: ['久坐起身时，可以留意两侧活动的舒适度。', 'After sitting, notice how comfortable it feels to move to each side.'],
    passage: ['肝主春……其日甲乙', 'The Liver corresponds to spring … and to the Jia and Yi days.']
  },
  火: {
    title: ['留意忙碌后的节奏', 'Notice your pace after a busy stretch'],
    check: ['如果刚忙完一阵，练前给自己片刻，感受双肩能不能自然放下。', 'If you have just finished a busy stretch, take a moment to notice whether your shoulders can relax.'],
    ready: ['转腕和展臂慢一点，收势时让呼吸自然。', 'Turn the wrists and open the arms slowly. Breathe naturally as you settle.'],
    extra: ['忙完一段以后，留一点时间让自己慢下来。', 'Give yourself a moment to slow down after a busy stretch.'],
    passage: ['心主夏……其日丙丁', 'The Heart corresponds to summer … and to the Bing and Ding days.']
  },
  土: {
    title: ['留意饭后的舒适度', 'Notice how you feel after a meal'],
    check: ['午饭后回到工位，如果肚子还撑，可以把跟练放到下一次工作间隙。感觉舒服时，再开始今天的单举。', 'If you still feel full when you return to your desk after lunch, save your practice for your next break. Start with the palm lifts when you feel comfortable.'],
    ready: ['一手慢慢上举，一手往下伸，再换边。手抬到肩膀觉得舒服的高度就好。', 'Slowly raise one hand and reach down with the other, then switch. Lift only as high as your shoulder feels comfortable.'],
    extra: ['饭后先留意饱胀感，感觉舒适时再跟练。', 'Notice how full you feel after eating and follow along when comfortable.'],
    passage: ['脾主长夏……其日戊己', 'The Spleen corresponds to late summer … and to the Wu and Ji days.']
  },
  金: {
    title: ['留意展臂时的呼吸', 'Notice your breath as the arms open'],
    check: ['久坐看屏幕后，试试轻轻放下双肩，感受展臂时能否保持平常的呼吸。', 'After sitting at a screen, let your shoulders drop and notice whether you can breathe normally as your arms open.'],
    ready: ['松肩和展臂都做小一点，呼吸照常就好。', 'Keep the shoulder and arm movements small, and breathe as you normally would.'],
    extra: ['看看双肩放松时，呼吸是否更容易保持自然。', 'Notice how natural your breathing feels with your shoulders relaxed.'],
    passage: ['肺主秋……其日庚辛', 'The Lung corresponds to autumn … and to the Geng and Xin days.']
  },
  水: {
    title: ['留意腰背活动的幅度', 'Notice how comfortably your back moves'],
    check: ['如果坐久了，换个姿势，先感受腰背在小幅活动时是否舒服。', 'If you have been sitting a while, change position and notice how your back feels with a small movement.'],
    ready: ['伸手时保持身体平稳。收势轻摩腰侧，用双手自然够得到的范围。', 'Stay steady as you reach. To finish, gently rub the sides of your waist where your hands naturally reach.'],
    extra: ['开完一场长会，可以先把双脚放稳，换个坐姿或慢慢起身。腰背舒适时，再做小幅舒展。', 'After a long meeting, put both feet flat and change position or stand up slowly. Try a small stretch if your lower back feels comfortable.'],
    passage: ['肾主冬……其日壬癸', 'The Kidney corresponds to winter … and to the Ren and Gui days.']
  }
};

export function observationReading(day, birthDay) {
  const current = observations[day.element];
  if (!birthDay) return {current};
  const difference = (phases.indexOf(birthDay.element) - phases.indexOf(day.element) + phases.length) % phases.length;
  let relation, meaning;
  if (!difference) {
    relation = ['两日同属' + day.element, 'Both stems correspond to ' + day.en];
    meaning = ['两个日干对应同一行，今天读一个主题就够了。', 'Both stems point to the same phase, so today’s note focuses on one theme.'];
  } else {
    const [first, second] = difference < 3 ? [day, birthDay] : [birthDay, day];
    const supports = difference === 1 || difference === 4;
    relation = [
      first.element + (supports ? '生' : '克') + second.element,
      first.en + (supports ? ' generates ' : ' restrains ') + second.en
    ];
    meaning = supports
      ? ['五行用「生」表达一行对另一行的助长关系。', 'In the Five Phases, “generates” describes how one phase supports another.']
      : ['五行用「克」表达一行对另一行的制约关系。', 'In the Five Phases, “restrains” describes how one phase limits another.'];
    if (first.element === '土' && second.element === '水') {
      meaning = ['「克」在这里是制约的意思，可以用「土堤约束水流」记住这组关系。', '“Restrains” describes a traditional relationship. Think of an earthen bank guiding the flow of water.'];
    }
  }
  return {current, relation, meaning, secondary:difference ? observations[birthDay.element].extra : null};
}

export function almanacReading(day, english) {
  const branchPhase = branchPhases[day.branch];
  const earthCue = day.element === '土'
    ? (english ? ' That is why today starts with the Baduanjin single-palm lift.' : ' 所以今天从八段锦的单举开始。')
    : '';
  return {
    theme:practiceThemes[day.stemIndex][english ? 1 : 0],
    stems: english
      ? `“${day.pillar}” is today’s calendar name. This practice takes its theme from the first character, ${day.stem} (${day.en}, traditionally associated with the ${day.organEn}).${earthCue} The second character, ${day.branch} (${phaseNames[phases.indexOf(branchPhase)]}), is the Earthly Branch.`
      : `「${day.pillar}」是今天的干支。日签按第一个字「${day.stem}」来选练习主题，传统上它属${day.element}、配${day.organ}。${earthCue}第二个字「${day.branch}」属${branchPhase}，是今天的地支。`
  };
}

export function lunarDate(iso, english) {
  // Keep civil-day labels stable across device time zones, including leap months.
  try {
    const format = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', {calendar:'chinese',month:'long',day:'numeric',timeZone:'Asia/Shanghai'});
    if (format.resolvedOptions().calendar !== 'chinese') return '';
    const parts = format.formatToParts(new Date(iso+'T04:00:00Z'));
    const month = parts.find(p=>p.type==='month')?.value;
    const day = Number(parts.find(p=>p.type==='day')?.value);
    if (!month || day<1 || day>30 || !Number.isInteger(day)) return '';
    const digits = '一二三四五六七八九十';
    const name = day===20 ? '二十' : day===30 ? '三十' : ['初','十','廿'][Math.floor((day-1)/10)] + digits[(day-1)%10];
    return (english ? 'Lunar · ' : '农历') + month + name;
  } catch { return ''; }
}
