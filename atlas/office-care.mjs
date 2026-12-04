// Each scene pairs a fictional office moment with an everyday action.
export const officeCare = {
  金: {
    title: ['开完三场会，嗓子想请假', 'Three meetings in, and my voice wants a day off'],
    meaning: [
      '中医说「肺主气，司呼吸」。日签借庚辛属金、金配肺的传统说法，提醒你留意工位上的空调、用嗓和呼吸。',
      'Chinese medicine associates the Lung with qi and breathing. On Geng and Xin days, that traditional Metal–Lung theme is a cue to notice air conditioning, voice use and breathing.',
    ],
    scenes: [
      {
        title: ['空调房里口干', 'A dry throat in the air conditioning'],
        image: 'afternoon',
        cue: 'sip',
        lines: [
          [['水杯', 'Water cup'], ['开了一上午会，终于想起我了？', 'A whole morning of meetings and now you remember me?']],
          [['看山', 'Kanshan'], ['是我冷落了你。喝两口，再挪一挪风向。', 'My mistake. A few sips, then I’ll redirect that vent.']],
        ],
        action: [
          '喝几口水，把杯子放在手边，口渴时再喝。空调直吹脸时，能调就把风口转开。',
          'Take a few sips, keep your cup nearby and drink when thirsty. Redirect the vent if it blows straight at your face.',
        ],
      },
      {
        title: ['会议一个接一个', 'Back-to-back meetings'],
        image: 'neck',
        cue: 'echo',
        lines: [
          [['会议软件', 'Meeting app'], ['下一场会议即将开始。', 'Your next meeting is about to start.']],
          [['看山', 'Kanshan'], ['我的嗓子申请改用文字参会。', 'My voice would like to attend this one via chat.']],
        ],
        action: [
          '会间给嗓子几分钟安静时间。能打字就用文字，必须发言时靠近麦克风，用平常的音量。',
          'Give your voice a few quiet minutes between calls. Use chat when possible. If you need to speak, move closer to the mic and use your usual volume.',
        ],
      },
      {
        title: ['肩膀快挤到耳机里', 'Shoulders up by the headphones'],
        image: 'back',
        cue: 'release',
        lines: [
          [['同事', 'Coworker'], ['耳机还好吗？你肩膀都快坐进去了。', 'Are your headphones okay? Your shoulders are nearly inside them.']],
          [['看山', 'Kanshan'], ['这封邮件一发，肩膀也下班两分钟。', 'Once this email is sent, my shoulders are taking two minutes off.']],
        ],
        action: [
          '发完邮件就起身接水或走几步。走不开时，先把两脚放稳，放下双肩，舒适的话小幅开合手臂两次，自然呼吸。',
          'After the email, get up for water or take a short walk. If you must stay seated, put your feet down, relax your shoulders and gently open and close your arms twice if comfortable. Breathe normally.',
        ],
      },
    ],
  },
  木: {
    title: ['表格还没看完，眼睛先去趟窗边', 'The spreadsheet can wait while my eyes visit the window'],
    meaning: [
      '中医用「肝开窍于目」「肝主筋」来联系眼睛和筋的活动。日签借这个主题提醒你，盯屏和维持同一姿势都可以打个间歇。',
      'Chinese medicine associates the Liver with the eyes and sinews. This theme is a reminder to take breaks from the screen and from holding one position.',
    ],
    scenes: [
      {
        title: ['核完一页报表', 'After checking a spreadsheet'],
        image: 'afternoon',
        cue: 'glance',
        lines: [
          [['表格', 'Spreadsheet'], ['恭喜，你还有七十二行。', 'Congratulations. Only seventy-two rows to go.']],
          [['看山', 'Kanshan'], ['眼睛先去窗边签个到。', 'My eyes are clocking in at the window first.']],
        ],
        action: [
          '把视线移到窗外或办公室远处，眨几下眼，再回屏幕。下一个文档开始前，起来走几步。',
          'Look across the room or out the window and blink a few times. Stand and take a few steps before opening the next file.',
        ],
      },
      {
        title: ['握鼠标太久，手臂绷着', 'Arm tense from holding the mouse'],
        image: 'neck',
        cue: 'release',
        lines: [
          [['鼠标', 'Mouse'], ['你握得这么紧，是怕我跑吗？', 'Are you holding me that tight because you think I’ll run away?']],
          [['看山', 'Kanshan'], ['忘了你叫鼠标，原地休息一下。', 'Fair point. Let’s both take a little break.']],
        ],
        action: [
          '把鼠标拉近，前臂搭在桌面或扶手上。换任务时松开鼠标，轻轻张合手掌。',
          'Bring the mouse closer and rest your forearm on the desk or armrest. Let go and gently open and close your hand when switching tasks.',
        ],
      },
    ],
  },
  火: {
    title: ['会议结束了，脑子还没退出', 'The call ended, but my brain is still in it'],
    meaning: [
      '中医说「心主神明」，用来理解精神活动和情绪。日签借这个主题，在两个忙碌任务之间留个短暂停顿。',
      'Chinese medicine associates the Heart with mental activity and emotions. Use that theme as a cue to pause between demanding tasks.',
    ],
    scenes: [
      {
        title: ['上一场会议刚结束', 'Just finished a meeting'],
        image: 'neck',
        cue: 'pause',
        lines: [
          [['会议软件', 'Meeting app'], ['你已离开会议。', 'You have left the meeting.']],
          [['看山', 'Kanshan'], ['我离开了，肩膀怎么还绷在会上？', 'I left. Why are my shoulders still on the call?']],
        ],
        action: [
          '写下一件要跟进的事，关掉会议窗口，放下双肩，自然呼吸几次，再接下一通。',
          'Write down one next step, close the meeting window, lower your shoulders and take a few normal breaths before the next call.',
        ],
      },
      {
        title: ['消息一直弹，已经坐了很久', 'Notifications keep coming'],
        image: 'back',
        cue: 'walk',
        lines: [
          [['工作群', 'Work chat'], ['叮叮叮，您有新消息。', 'Ping, ping, ping. You have new messages.']],
          [['看山', 'Kanshan'], ['腿也发了一条：想起来走走。', 'My legs sent one too. They’d like a little walk.']],
        ],
        action: [
          '在一个能停的地方收尾，起身走几步，再开始下一段工作。',
          'Finish at a natural stopping point and take a short walk before the next stretch of work.',
        ],
      },
    ],
  },
  土: {
    title: ['午饭吃完了，肚子还在开会', 'Lunch is over, but my stomach is still in a meeting'],
    meaning: [
      '中医说「脾主运化」，用来理解食物和水液的运化。日签借这个主题，让吃饭和饭后的舒展各有各的时间。',
      'Chinese medicine associates the Spleen with how food and fluids are transformed and transported. Use this theme to give lunch and your movement break their own time.',
    ],
    scenes: [
      {
        title: ['午饭吃得赶，回座还撑', 'Rushed lunch and still feeling full'],
        image: 'back',
        cue: 'walk',
        lines: [
          [['日签', 'Daily journal'], ['今天要试试单举吗？', 'Ready for the palm lift today?']],
          [['看山', 'Kanshan'], ['饭吃得太赶了，先慢慢走回座位。', 'Lunch was a sprint. I’m taking the slow route back to my desk.']],
        ],
        action: [
          '感觉舒服的话，从餐厅慢慢走回工位。还撑着就先歇一会儿，舒展留到下一次工作间隙。',
          'If comfortable, take a leisurely walk back to your desk. If you still feel full, give yourself a moment and save the stretches for your next break.',
        ],
      },
      {
        title: ['日历排满了，午饭没位置', 'The calendar has no room for lunch'],
        image: 'afternoon',
        cue: 'lunch',
        lines: [
          [['日历', 'Calendar'], ['午间空档，也能再塞一场会。', 'There’s room for one more meeting at noon.']],
          [['看山', 'Kanshan'], ['那个空档叫午饭，有主了。', 'That slot is called lunch. It’s booked.']],
        ],
        action: [
          '先在日历里留一段用餐时间。能离开工位时，就找个地方坐下来吃。',
          'Block out time to eat. If possible, leave your desk and sit somewhere you can focus on your meal.',
        ],
      },
    ],
  },
  水: {
    title: ['长会结束，腰背要换个坐法', 'That long meeting left my back ready for a change'],
    meaning: [
      '中医把腰与肾相联系。日签借这个主题，让你留意久坐后的腰背感受，在工作间隙换个姿势。',
      'Chinese medicine associates the lower back with the Kidney. Use today’s theme to notice how your back feels after sitting and change positions during a break.',
    ],
    scenes: [
      {
        title: ['长会开完，腰背发紧', 'Lower back tight after a long meeting'],
        image: 'back',
        cue: 'stand',
        lines: [
          [['同事', 'Coworker'], ['会开完了，下一题？', 'Meeting’s over. What’s next?']],
          [['看山', 'Kanshan'], ['我先和这把椅子短暂分离。', 'This chair and I are taking a short break from each other.']],
        ],
        action: [
          '双脚放稳，需要时扶住稳固的桌边，慢慢站起来。走几步，再决定要不要跟练。',
          'Plant both feet, use a stable desk for support if needed and stand up slowly. Walk a few steps before deciding whether to practice.',
        ],
      },
      {
        title: ['暂时走不开，文件又够不到', 'Stuck at the desk with files out of reach'],
        image: 'neck',
        cue: 'release',
        lines: [
          [['文件夹', 'Folder'], ['我在右边，扭一下就够得着。', 'I’m on your right. Just twist a little farther.']],
          [['看山', 'Kanshan'], ['你过来吧，我今天不练工位拧麻花。', 'You come closer. My desk isn’t a pretzel factory.']],
        ],
        action: [
          '坐回椅背，两脚有支撑，把常用资料移到手边。等下一个暂停点，再起身走一走。',
          'Sit back with both feet supported and bring your usual materials closer. Get up and walk at your next stopping point.',
        ],
      },
    ],
  },
};
