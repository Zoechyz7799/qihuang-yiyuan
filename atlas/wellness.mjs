import {readVitalityProfile, vitalityProfileEvent, vitalityProfileKey} from './vitality-profile.mjs?v=checkin2';
import {guidanceSources, trackGuidance} from './vitality-guidance.mjs';
import {todayInChina} from './season-calendar.mjs';

const checksKey = 'qimai.wellness.checks.v1';
const postsKey = 'qimai.wellness.posts.v1';
const cues = {
  spleen: ['10:00', '一手上托，一手下按，缓缓收回后换边。', 'Lift one palm as the other presses down. Return slowly and switch sides.'],
  liver: ['15:30', '双肩放松，左右交替做拉弓动作，步子不用迈得太大。', 'Relax your shoulders and draw the bow on alternate sides with a comfortable stance.'],
  lung: ['16:00', '左右轻轻开弓，手臂伸到舒服的位置，保持自然呼吸。', 'Draw the bow gently on each side. Breathe normally and keep a comfortable reach.'],
  kidney: ['10:30', '腰膝不适时先休息。练习时小幅前倾，双手不必碰到脚。', 'Rest if your back or knees hurt. Bend only slightly, without trying to reach your feet.'],
  general: ['09:30', '双手慢慢上托，再从两侧放下，保持自然呼吸。', 'Raise your hands slowly and lower them to the sides, breathing naturally.'],
};

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); }
  catch { return null; }
}

export function mountWellness(root, language) {
  const t = (zh, en) => language() === 'en' ? en : zh;
  const find = selector => root.querySelector(selector);
  const plan = find('#wellnessPlan');
  const form = find('form');
  const input = find('textarea');
  const status = find('[role=status]');
  const feed = find('#wellnessPosts');
  let day, expanded = false;

  function renderPlan() {
    day = todayInChina();
    const profile = readVitalityProfile();
    const focus = profile?.focus || profile?.tracks[0] || 'general';
    const track = trackGuidance[focus];
    const topic = track ? t(...track.name) + t(' · 自测重点', ' · Check-in focus')
      : profile ? t('日常舒展', 'Daily stretch') : t('通用示例', 'Sample plan');
    const heading = `<header class="well-head"><h2>${t('今日养生清单','Daily checklist')}</h2>
      <span>${topic}</span>${!profile ? `<a href="#constitution">${t('自测后定制','Personalize')}</a>` : ''}</header>`;
    if (focus === 'heart' || profile?.tracks.includes('heart')) {
      plan.innerHTML = heading + `<div class="well-caution"><strong>${t('先关注胸闷或心慌，暂缓练习','Pause exercise and seek advice')}</strong>
        <p>${t('请先咨询医生，确认适合运动再练。如现在有持续胸痛，或心悸伴胸痛、气短、晕厥，请立即呼叫急救。','Check with a clinician before exercise. For persistent chest pain or palpitations with chest pain, shortness of breath or fainting, call emergency services now.')}</p></div>`;
      return;
    }
    const [time, zh, en] = cues[focus];
    const lighter = ['low-rest','low-energy'].includes(profile?.routine);
    const reps = lighter ? 1 : 3;
    const paired = ['liver','spleen','lung'].includes(focus);
    const amount = paired ? t(`左右各 ${reps} 次`, `${reps} per side`) : t(`${reps*2} 次`, `${reps*2} reps`);
    const metrics = [
      [t('建议时间','Start'), time],
      [t('每次时长','Duration'), lighter ? t('约 1 分钟','~1 min') : t('约 2 分钟','~2 min')],
      [t('练习频率','Frequency'), t('每天 1 次','Once daily')],
      [t('动作次数','Reps'), amount],
    ];
    const formName = (track || trackGuidance.heart).form;
    const checkId = focus + '-' + reps;
    const title = t(...formName).replace(/^(.+?)(?=「)/, '<span>$1</span>');
    const tasks = [t(zh,en), t('收势后放松双肩，留意身体的感受。','Relax your shoulders and notice how you feel.')];
    plan.innerHTML = heading + `
      <article class="well-card">
        <div class="well-banner">
          <h3>${title}</h3>
          <a target="_blank" rel="noopener noreferrer" href="${guidanceSources.baduanjin}">${t('查看动作图解 ↗','Form guide ↗')}</a>
        </div>
        <dl>${metrics.map(([label,value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
        <div class="well-tasks">${tasks.map(task => `<label><input type="checkbox"><span>${task}</span></label>`).join('')}</div>
      </article>
      <p class="well-note">${lighter ? t('最近精力或休息不足，今天减量。','Low energy or rest — take it easy today. ') : ''}${t('自测仅供参考，不能诊断体质。时间和次数可按作息调整，如有不适请停练。','For reference only, not a diagnosis. Adjust the schedule and repetitions as needed. Stop if unwell.')}</p>`;
    const saved = read(checksKey);
    const boxes = [...plan.querySelectorAll('input')];
    boxes.forEach((box,i) => {
      box.checked = saved?.day === day && saved.id === checkId && saved.done?.[i] === true;
      box.onchange = () => {
        if (todayInChina() !== day) return renderPlan();
        try {
          localStorage.setItem(checksKey, JSON.stringify({day, id:checkId, done:boxes.map(b => b.checked)}));
        } catch {
          status.textContent = t('勾选仅在当前页有效。','Checks only last on this page.');
        }
      };
    });
  }

  function posts() {
    const records = read(postsKey);
    return Array.isArray(records) ? records.filter(item => typeof item?.text === 'string' && Number.isFinite(item.time)) : [];
  }

  function persist(items) {
    try {
      localStorage.setItem(postsKey, JSON.stringify(items));
      renderPosts();
      return true;
    } catch {
      status.textContent = t('本机存储不可用，未能保存。请先复制文字。','Storage unavailable. Copy your text before leaving.');
      return false;
    }
  }

  function renderPosts() {
    const items = posts();
    feed.replaceChildren();
    for (const item of expanded ? items : items.slice(0,1)) {
      const entry = document.createElement('article');
      const date = document.createElement('time');
      date.textContent = new Date(item.time).toLocaleString(t('zh-CN','en'), {dateStyle:'medium', timeStyle:'short'});
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.textContent = t('复制分享','Copy');
      const text = document.createElement('p');
      text.textContent = item.text;
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(item.text);
          status.textContent = t('已复制，可粘贴分享。','Copied for sharing.');
        } catch {
          getSelection()?.selectAllChildren(text);
          status.textContent = t('请手动复制选中的文字。','Copy the selected text manually.');
        }
      };
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = t('删除','Delete');
      remove.onclick = () => {
        if (confirm(t('删除这条随记？','Delete this update?')) &&
          persist(posts().filter(other => other.time !== item.time))) status.textContent = t('已删除。','Deleted.');
      };
      entry.append(date,copy,remove,text);
      feed.append(entry);
    }
    if (items.length > 1) {
      const more = document.createElement('button');
      more.type = 'button';
      more.textContent = expanded ? t('收起随记','Show less') : t(`查看全部 ${items.length} 条随记`,'View all updates');
      more.onclick = () => { expanded = !expanded; renderPosts(); };
      feed.append(more);
    }
  }

  function updateCount() {
    find('#wellnessCount').textContent = input.value.length + ' / 280';
    form.querySelector('button').disabled = !input.value.trim();
  }
  input.oninput = () => { status.textContent = ''; updateCount(); };
  form.onsubmit = event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || !persist([{text,time:Date.now()},...posts()])) return;
    input.value = '';
    updateCount();
    status.textContent = t('已发布到本机随记。','Posted in this browser.');
  };
  window.addEventListener(vitalityProfileEvent, renderPlan);
  window.addEventListener('storage', ({key}) => {
    if (!key || [checksKey,vitalityProfileKey].includes(key)) renderPlan();
    if (!key || key === postsKey) renderPosts();
  });
  window.addEventListener('qimai-atlas-day-change', renderPlan);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && day !== todayInChina()) renderPlan();
  });
  return {render() {
    input.placeholder = t('今天练了哪一式？写下练完的感受…','What did you practice? How did it feel?');
    renderPlan();
    updateCount();
    renderPosts();
  }};
}
