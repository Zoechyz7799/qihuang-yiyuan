export const guidanceSources = {
  classics: 'https://zh.wikisource.org/wiki/黃帝內經/素問第三卷#靈蘭秘典論八',
  dailyRhythm: 'https://ctext.org/huangdi-neijing/shang-gu-tian-zhen-lun/ens#n82230',
  activity: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html',
  baduanjin: 'https://www.sport.gov.cn/n20001280/n20001265/n20067611/c20106840/content.html',
  bow: 'https://www.sport.gov.cn/qgzx/n5407/c805043/content.html',
};

export const trackGuidance = {
  heart: {
    name: ['心', 'Heart'],
    prompt: ['忙完一段工作或学习后，脑子还停不下来。', 'After work or study, my thoughts keep racing.'],
    title: ['给上一件事收个尾', 'Close out the last task'],
    action: ['写下一件要跟进的事，放下双肩，自然呼吸几次，再开始下一项。', 'Write down one next step, relax your shoulders, and breathe normally a few times before the next task.'],
    form: ['八段锦第一式「两手托天理三焦」', 'Baduanjin form 1 · Hands Hold Up the Heavens'],
  },
  liver: {
    name: ['肝', 'Liver'],
    prompt: ['连续看屏幕后，眼睛觉得累。', 'My eyes feel tired after a long stretch at the screen.'],
    title: ['给屏幕和肩臂都放个假', 'Give your eyes and shoulders a break'],
    action: ['交完一页文档或笔记，放下鼠标，往窗外看一会儿，再放松双臂。', 'After a page of work or notes, put down the mouse, look out the window for a moment, and let your arms relax.'],
    form: ['八段锦第二式「左右弯弓似射雕」', 'Baduanjin form 2 · Drawing the Bow'],
  },
  spleen: {
    name: ['脾胃', 'Spleen / stomach'],
    prompt: ['一忙起来，正餐就推迟或吃得很赶。', 'When I get busy, I delay meals or rush through them.'],
    title: ['把午饭写进日历', 'Put lunch on the calendar'],
    action: ['留个能坐下来吃饭的空档。饭后觉得舒服就走几步，想舒展可以留到下一次间隙。', 'Set aside time to sit down and eat. Walk a little afterward if comfortable, or save stretching for a later break.'],
    form: ['八段锦第三式「调理脾胃须单举」', 'Baduanjin form 3 · Single Palm Lift'],
  },
  lung: {
    name: ['肺', 'Lung'],
    prompt: ['开会、讲课或讨论久了，嗓子会觉得累。', 'My voice feels tired after long meetings, classes, or discussions.'],
    title: ['留几分钟给嗓子和双肩', 'Give your voice and shoulders a pause'],
    action: ['用嗓多就留几分钟安静时间，口干时喝几口水。想活动时先松肩，小幅开合手臂，自然呼吸。', 'Give your voice a few quiet minutes after talking. Sip water if dry, then try gently relaxing and opening your arms if you feel like moving.'],
    form: ['八段锦第二式「左右弯弓似射雕」', 'Baduanjin form 2 · Drawing the Bow'],
    formNote: ['传统功法解说把这一式和肺经相联系。', 'Traditional instruction links this form with the Lung meridian.'],
    formSource: guidanceSources.bow,
  },
  kidney: {
    name: ['肾', 'Kidney'],
    prompt: ['久坐之后刚站起来，腰背觉得僵紧。', 'My lower back feels stiff when I stand after sitting a long time.'],
    title: ['先换个姿势，再起身走走', 'Change position and walk a little'],
    action: ['把脚踩稳，需要时扶稳桌边，慢慢起身走几步。腰背正紧时，先做这点轻活动。', 'Plant your feet, use a stable desk for support if needed, and stand slowly for a short walk. Start with this easy change of position if your back is stiff.'],
    form: ['八段锦第六式「两手攀足固肾腰」', 'Baduanjin form 6 · Hands Reach the Feet'],
  },
};
