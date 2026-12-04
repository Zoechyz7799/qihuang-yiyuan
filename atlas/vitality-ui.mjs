import { dailyScore, summarize } from './vitality-model.mjs?v=practice-journal';
import { todayInChina } from './season-calendar.mjs';
import { focusCreditsKey } from '../focus-timer.mjs';
import { readVitalityInputs, readVitalityRecords, vitalityRecordPrefix } from './vitality-store.mjs?v=health-journal';
import { readVitalityProfile, saveVitalityProfile, vitalityProfileEvent, vitalityProfileKey } from './vitality-profile.mjs?v=five-state';
import { guidanceSources, trackGuidance } from './vitality-guidance.mjs';
import { readHealthImports, healthImportKey } from './health-import.mjs?v=health-journal';
import { summarizeWeek, renderWeek } from './weekly-health.mjs';

const panel = document.getElementById('vitalityPanel');
const organNames = {
  heart: ['心', 'Heart'], liver: ['肝', 'Liver'], spleen: ['脾胃', 'Spleen'],
  lung: ['肺', 'Lung'], kidney: ['肾', 'Kidney'],
};
const labels = {
  bedtime: ['入睡时间', 'Bedtime'], sleep: ['睡眠时长', 'Sleep'],
  water: ['饮水量', 'Water'], walk: ['步行', 'Walking'], exercise: ['锻炼', 'Exercise'],
};
const startingGoals = { targetBedtime: '23:00', targetSleepHours: 8, targetWaterMl: 1500 };
const planOptions = {
  micro: ['坐姿松肩 · 60 秒', 'Seated shoulder break · 60 seconds', './?practice=micro'],
  almanac: ['日柱三式', 'Three almanac movements', './?practice=daily&from=atlas&mode=guided'],
};
const planKey = 'qimai.health.weekly-plan.v1';
const isEnglish = () => document.documentElement.lang.startsWith('en');
const t = (zh, en) => isEnglish() ? en : zh;
const $ = selector => panel.querySelector(selector);
const signed = value => value > 0 ? '+' + value : String(value);
const format = value => value.toLocaleString(isEnglish() ? 'en' : 'zh-CN', {maximumFractionDigits: 2});

let records = {};
let notes = [];
let practiceDays = new Set();
let focusDays = new Map();
let state;
let refreshId = 0;
let loadedVersion;
let notice = null;
let week;
let plan = {days:3, exercise:'micro'};
try {
  const savedPlan = JSON.parse(localStorage.getItem(planKey));
  if ([2,3,4,5,6,7].includes(savedPlan?.days) && Object.hasOwn(planOptions, savedPlan.exercise)) plan = savedPlan;
} catch { /* Use a starting plan when storage is unavailable. */ }

function activitySelect(name) {
  return `<select name="${name}"><option value="">${t('未记录', 'Unrecorded')}</option><option value="yes">${t('已完成', 'Done')}</option><option value="no">${t('未完成', 'Not done')}</option></select>`;
}

function mount() {
  const expanded = $('#vProjection')?.open ?? location.hash === '#vProjection';
  const questionOpen = $('#vQuestionPanel')?.open ?? false;
  const reportOpen = $('#vReportPanel')?.open ?? false;
  const shareMetrics = $('#vIncludeMetrics')?.checked ?? false;
  const draft = $('#vQuestion')?.dataset.edited
    ? {title: $('#vQuestion').value, body: $('#vQuestionBody').value} : null;
  panel.innerHTML = `
    <section class="v-card is-locked" aria-labelledby="vLockTitle">
      <div class="v-lock" id="vLocked">
        <div class="v-lock-preview" aria-hidden="true">
          <div class="v-lock-portrait"><img src="assets/mascot/kanshan-comic.png" alt="" width="123" height="180"></div>
          <div class="v-lock-score"><i></i><i></i><i></i></div>
          <div class="v-lock-tracks"><i></i><i></i><i></i><i></i><i></i></div>
        </div>
        <div class="v-lock-copy">
          <h3 id="vLockTitle">${t('看山的气血值', 'Kanshan’s vitality')}</h3>
          <p>${t('完成五项日常状态自评，解锁看山的气血、五脏养成和练习建议。', 'Complete five everyday check-in items to unlock Kanshan’s vitality, five game tracks, and a practice suggestion.')}</p>
          <a id="vStartCheckIn" class="ink-button" href="#constitution" data-constitution-link>
            <span class="v-lock-icon" aria-hidden="true"></span>${t('先进行体质自评', 'Start the constitution check-in')}
          </a>
        </div>
      </div>
      <div id="vUnlocked" hidden>
        <div class="v-overview">
          <figure class="v-portrait"><img src="assets/gif/idle.gif" alt="${t('刘看山', 'Liu Kanshan')}"></figure>
          <div class="v-status">
            <h3 id="vTitle">${t('看山的气血值', 'Kanshan’s vitality')}</h3>
            <div class="v-reading"><strong id="vValue">50</strong><span>/ 100</span></div>
            <progress id="vMeter" max="100" value="50" aria-labelledby="vTitle"></progress>
            <p id="vToday"></p>
            <p class="v-starting-point"><span id="vStartingPoint" aria-live="polite"></span>
              <button type="button" class="v-text-button v-reset-start" id="vResetStart">${t('清除自评','Clear check-in')}</button>
            </p>
          </div>
          <div class="v-organs">
            <h4>${t('五脏养成', 'Five game tracks')}</h4>
            <ul>${Object.entries(organNames).map(([key, name]) => `<li><span>${t(...name)}</span><progress max="100" value="50" aria-label="${t(...name)}"></progress><output data-organ="${key}">50</output></li>`).join('')}</ul>
          </div>
        </div>
        <section class="v-recommendation" aria-labelledby="vRecommendationTitle">
          <p class="v-recommendation-theme" id="vRecommendationTheme"></p>
          <h4 id="vRecommendationTitle"></h4>
          <p id="vRecommendationAction"></p>
          <p class="v-form-reference"><span id="vRecommendationReference"></span> <a id="vRecommendationForm" target="_blank" rel="noopener noreferrer"></a> <a id="vRecommendationSource" target="_blank" rel="noopener noreferrer" hidden>${t('肺经功法解说', 'Lung meridian explanation')}</a></p>
          <a class="ink-button" href="./?practice=daily&amp;from=atlas&amp;mode=guided">${t('跟练今日三式', 'Follow today’s three movements')}</a>
        </section>
        <div class="v-practice-credit">
          <strong>${t('你起来动一动，看山就攒下一笔', 'Your movement break earns Kanshan points')}</strong>
          <p>${t('从久坐提醒或首页开练，完成一式后自动计入当天。普通跟练当天 +1；番茄到点完成并确认，每轮 +2，当天按番茄记录计。气血值每天合计最多加减 5 分。', 'Finish a movement after a reminder or from the home page to log it here. Regular practice earns 1 point per day. When you complete and confirm a Pomodoro break, it earns 2 points per round and takes precedence that day. Total daily vitality can change by up to 5 points.')}</p>
        </div>
        <div class="v-actions">
          <div><a href="#constitution" data-constitution-link>${t('体质自评', 'Constitution check-in')}</a><button type="button" class="v-text-button" id="vRecord">${t('记一笔', 'Log a day')}</button></div>
          <small>${t('气血值和五脏栏是看山的游戏积分，仅保存在本机。', 'Vitality and the five tracks are Kanshan’s game points, saved on this device.')}</small>
        </div>
        <p id="vNotice" class="v-notice" role="status"></p>
      </div>
    </section>
    <details id="vProjection" class="v-projection">
      <summary>${t('运动周总结', 'Weekly activity summary')}</summary>
      <div class="v-projection-body">
        <div class="v-week-tools"><button type="button" class="v-text-button" data-health-import aria-haspopup="dialog">${t('导入健康数据', 'Import health data')}</button></div>
        <div id="vWeekChart"></div>
        <section class="v-week-plan" aria-labelledby="vPlanHeading">
          <h3 id="vPlanHeading">${t('下周跟练计划', 'Next week’s practice plan')}</h3>
          <div class="v-plan-fields">
            <label>${t('运动频率', 'Exercise frequency')}<select id="vPlanDays">${[2,3,4,5,6,7].map(days => `<option value="${days}">${t(`每周 ${days} 天`, `${days} days a week`)}</option>`).join('')}</select></label>
            <label>${t('跟练内容', 'Practice')}<select id="vPlanExercise">${Object.entries(planOptions).map(([key, [zh, en]]) => `<option value="${key}">${t(zh,en)}</option>`).join('')}</select></label>
            <a class="ink-button" id="vPlanStart">${t('去跟练', 'Start a practice')}</a>
          </div>
        </section>
        <details class="v-question" id="vQuestionPanel">
          <summary>${t('生成知乎提问', 'Draft a question for Zhihu')}</summary>
          <label class="v-include-metrics"><input type="checkbox" id="vIncludeMetrics">${t('添加本周健康汇总', 'Include this week’s health totals')}</label>
          <label>${t('问题标题', 'Question title')}<input id="vQuestion" maxlength="100"></label>
          <label>${t('补充说明', 'Details')}<textarea id="vQuestionBody" rows="5"></textarea></label>
          <div class="v-form-actions">
            <button type="button" class="v-text-button" id="vRegenerateQuestion" hidden>${t('按当前计划重做草稿', 'Rebuild from the current plan')}</button>
            <button type="button" class="ink-button" id="vCopyQuestion">${t('复制提问草稿', 'Copy question draft')}</button>
            <a href="https://www.zhihu.com/" target="_blank" rel="noopener noreferrer">${t('打开知乎', 'Open Zhihu')}</a>
          </div>
          <p id="vQuestionNotice" class="v-help" role="status"></p>
        </details>
        <details class="v-question" id="vReportPanel">
          <summary>${t('生成养生练习报告', 'Generate a practice report')}</summary>
          <pre id="vWeekReport"></pre>
          <button type="button" class="ink-button" id="vDownloadReport">${t('下载报告', 'Download report')}</button>
        </details>
      </div>
    </details>
    <dialog id="vDialog" aria-labelledby="vFormTitle">
      <form id="vForm"><header class="v-form-head"><h3 id="vFormTitle">${t('每日记录', 'Daily record')}</h3><button type="button" class="v-close" aria-label="${t('关闭记录', 'Close record')}">×</button></header>
        <label class="v-date">${t('记录日期', 'Record date')}<input name="date" type="date" required></label>
        <p class="v-help">${t('按起床日记下昨夜睡眠，饮水、步行和锻炼按当天填写。可以只填一项。', 'Log last night’s sleep on the day you wake up. Log water and activities for that day. Any field may be left blank.')}</p>
        <div class="v-fields">
          <label>${t('昨晚入睡时间', 'Bedtime last night')}<input name="bedtime" type="time"></label>
          <label>${t('睡眠时长（小时）', 'Sleep (hours)')}<input name="sleepHours" type="number" min="0" max="24" step="any" inputmode="decimal"></label>
          <label>${t('饮水量（毫升）', 'Water (mL)')}<input name="waterMl" type="number" min="0" step="1" inputmode="numeric"></label>
          <label>${t('步行', 'Walk')}${activitySelect('walk')}</label>
          <label>${t('锻炼', 'Exercise')}${activitySelect('exercise')}</label>
          <label>${t('活动积分记入', 'Assign activity points to')}<select name="organ">${Object.entries(organNames).map(([key, name]) => `<option value="${key}">${t(...name)}</option>`).join('')}</select></label>
        </div>
        <p id="vAuto" class="v-help" hidden></p>
        <details class="v-goals"><summary>${t('我的游戏目标与计分规则', 'My game targets and scoring')}</summary>
          <div class="v-fields"><label>${t('目标入睡时间', 'Target bedtime')}<input name="targetBedtime" type="time" required></label>
          <label>${t('目标睡眠（小时）', 'Target sleep (hours)')}<input name="targetSleepHours" type="number" min="0.01" max="24" step="any" required></label>
          <label>${t('目标饮水（毫升）', 'Target water (mL)')}<input name="targetWaterMl" type="number" min="1" step="1" required></label></div>
          <p class="v-help">${t('入睡在目标前后半小时内、睡眠或饮水达到自定目标，各 +1；填了但未达到，各 −1。步行和轻松锻炼各自完成记 +1，未完成记 −1。当天有番茄跟练时，锻炼积分按每次完成 +2 计。步行和锻炼也计入所选的五脏栏。空白记 0。气血值每天最多加减 5 分，默认从 50 起，也可通过体质自评调整看山的养成起点。数值范围是 0–100。', 'Bedtime within 30 minutes of target, and sleep or water at or above your targets, each earn +1. A logged miss scores −1. Walking and relaxed exercise each score +1 if done or −1 if marked not done. On days with Pomodoro practice, exercise earns +2 per completed break. Walking and exercise also count toward your chosen organ meter. Blanks score 0. Vitality changes by up to 5 points per day. The default start is 50 and a check-in can set a different game starting point. Meters range from 0 to 100.')}</p>
        </details>
        <p id="vPreview" class="v-preview" aria-live="polite"></p>
        <p id="vError" role="alert"></p>
        <div class="v-form-actions"><button type="submit" class="ink-button">${t('保存记录', 'Save record')}</button><button type="button" class="v-text-button v-cancel">${t('取消', 'Cancel')}</button></div>
      </form>
    </dialog>`;
  $('#vProjection').open = expanded;
  $('#vQuestionPanel').open = questionOpen;
  $('#vReportPanel').open = reportOpen;
  $('#vIncludeMetrics').checked = shareMetrics;
  $('#vPlanDays').value = plan.days;
  $('#vPlanExercise').value = plan.exercise;
  if (draft) {
    $('#vQuestion').value = draft.title;
    $('#vQuestionBody').value = draft.body;
    $('#vQuestion').dataset.edited = 'yes';
  }
  for (const field of [$('#vQuestion'), $('#vQuestionBody')]) {
    field.addEventListener('input', () => {
      $('#vQuestion').dataset.edited = 'yes';
      $('#vRegenerateQuestion').hidden = false;
    });
  }
  for (const element of [$('#vPlanDays'), $('#vPlanExercise')]) element.addEventListener('change', () => {
    plan = {days: Number($('#vPlanDays').value), exercise: $('#vPlanExercise').value};
    try { localStorage.setItem(planKey, JSON.stringify(plan)); } catch { /* Keep this week's plan in memory. */ }
    updateWeeklyText();
  });
  $('#vIncludeMetrics').addEventListener('change', updateWeeklyText);
  $('#vRegenerateQuestion').addEventListener('click', () => {
    delete $('#vQuestion').dataset.edited;
    updateWeeklyText();
    $('#vQuestion').focus();
  });
  $('#vDownloadReport').addEventListener('click', downloadWeeklyReport);
  $('#vCopyQuestion').addEventListener('click', async () => {
    const title = $('#vQuestion');
    const body = $('#vQuestionBody');
    try {
      await navigator.clipboard.writeText([title.value, body.value].filter(Boolean).join('\n\n'));
      $('#vQuestionNotice').textContent = t('已复制。你可以到知乎新建提问，粘贴并核对后发布。', 'Copied. Paste into a new question on Zhihu, review it, and publish when ready.');
    } catch {
      body.focus();
      body.select();
      $('#vQuestionNotice').textContent = t('请手动复制标题和补充说明。','Please copy the title and details manually.');
    }
  });
  $('#vResetStart').addEventListener('click', () => {
    saveVitalityProfile(null);
    $('#vStartCheckIn').focus();
  });
  $('#vRecord').addEventListener('click', () => {
    loadDate(todayInChina());
    $('#vDialog').showModal();
  });
  $('.v-close').onclick = $('.v-cancel').onclick = () => $('#vDialog').close();
  const form = $('#vForm');
  form.elements.date.addEventListener('change', () => {
    if (form.elements.date.validity.valid) loadDate(form.elements.date.value);
  });
  form.addEventListener('input', preview);
  form.addEventListener('submit', save);
  draw();
}

function loadDate(date) {
  const form = $('#vForm');
  const fields = form.elements;
  const existing = records[date] || {};
  const previous = Object.keys(records).filter(key => key < date).sort().pop();
  loadedVersion = JSON.stringify(records[date] ?? null);
  fields.date.max = todayInChina();
  fields.date.value = date;
  for (const [name, initial] of Object.entries(startingGoals)) {
    fields[name].value = existing[name] ?? records[previous]?.[name] ?? initial;
  }
  for (const name of ['bedtime','sleepHours','waterMl']) fields[name].value = existing[name] ?? '';
  for (const name of ['walk','exercise']) {
    fields[name].value = existing[name] === true ? 'yes' : existing[name] === false ? 'no' : '';
  }
  fields.organ.value = Object.hasOwn(organNames, existing.organ) ? existing.organ : 'heart';
  $('.v-goals').open = false;
  $('#vError').textContent = '';
  syncPractice();
}

function syncPractice() {
  const fields = $('#vForm').elements;
  const date = fields.date.value;
  const focusBreaks = focusDays.get(date) ?? 0;
  const done = focusBreaks > 0 || practiceDays.has(date);
  const wasDisabled = fields.exercise.disabled;
  fields.exercise.disabled = done;
  if (done) fields.exercise.value = 'yes';
  if (!done && wasDisabled) {
    const saved = records[date]?.exercise;
    fields.exercise.value = saved === true ? 'yes' : saved === false ? 'no' : '';
  }
  const auto = $('#vAuto');
  auto.hidden = !done;
  auto.textContent = focusBreaks
    ? t(`当天完成 ${focusBreaks} 次番茄跟练，锻炼自动记 +${focusBreaks * 2}。`,
      `Pomodoro exercise: +${focusBreaks * 2} for ${focusBreaks} completed ${focusBreaks === 1 ? 'break' : 'breaks'}.`)
    : t('当天已完成站内跟练，锻炼自动记 +1。', 'A completed practice in the app already counts as +1 for exercise.');
  preview();
}

function readForm() {
  const f = $('#vForm').elements;
  const activity = field => field.value === '' ? null : field.value === 'yes';
  const number = field => Number.isFinite(field.valueAsNumber) ? field.valueAsNumber : null;
  return {
    bedtime: f.bedtime.value || null, targetBedtime: f.targetBedtime.value,
    sleepHours: number(f.sleepHours), targetSleepHours: number(f.targetSleepHours),
    waterMl: number(f.waterMl), targetWaterMl: number(f.targetWaterMl),
    walk: activity(f.walk),
    exercise: f.exercise.disabled ? (records[f.date.value]?.exercise ?? null) : activity(f.exercise),
    organ: f.organ.value,
  };
}

function preview() {
  const date = $('#vForm').elements.date.value;
  const score = dailyScore(readForm(), practiceDays.has(date), focusDays.get(date));
  const parts = Object.entries(score.parts).filter(([, n]) => n)
    .map(([key, n]) => t(...labels[key]) + ' ' + signed(n)).join(' · ');
  $('#vPreview').textContent = t('当日合计 ', 'Day total ') + signed(score.total) + (parts ? '　' + parts : '');
}

function save(event) {
  event.preventDefault();
  const date = $('#vForm').elements.date.value;
  if (!date || date > todayInChina()) return;
  try {
    const current = readVitalityRecords();
    if (JSON.stringify(current[date] ?? null) !== loadedVersion) {
      records = current;
      loadDate(date);
      $('#vError').textContent = t('这天的记录刚有更新，已载入最新内容。请核对后再保存。', 'This day changed in another tab. Review the reloaded record before saving.');
      return;
    }
    const entry = readForm();
    window.localStorage.setItem(vitalityRecordPrefix + date, JSON.stringify(entry));
    records = {...current, [date]: entry};
  } catch {
    $('#vError').textContent = t('浏览器未能保存，请检查本地存储后重试。', 'Could not save. Check browser storage and try again.');
    return;
  }
  window.dispatchEvent(new CustomEvent('qimai-vitality-record'));
  notice = [date + ' 的记录已保存。', 'Saved the record for ' + date + '.'];
  $('#vDialog').close();
  draw();
}

function weeklyTotals() {
  const totals = [
    t(`运动 ${week.movementDays} 天（截至 ${week.end}）`, `${week.movementDays} active days through ${week.end}`),
  ];
  const entries = [
    ['steps', '日均步数', 'Daily steps', ' 步', ' steps'],
    ['sedentaryMinutes', '日均久坐', 'Daily sitting', ' 分钟', ' min'],
    ['sleepHours', '平均睡眠', 'Average sleep', ' 小时', ' h'],
  ];
  for (const [key, zh, en, unitZh, unitEn] of entries) {
    const metric = week.metrics[key];
    if (metric.average === null) continue;
    const value = key === 'sleepHours' ? metric.average : Math.round(metric.average);
    totals.push(t(zh,en) + ' ' + format(value) + t(unitZh,unitEn) +
      t(`（记录 ${metric.days} 天）`, ` (${metric.days} days logged)`));
  }
  return totals;
}

function updateWeeklyText() {
  if (!week) return;
  const [zh, en, url] = planOptions[plan.exercise];
  const exercise = t(zh,en);
  const planLine = t(`每周选 ${plan.days} 天，在工作或自习间隙各做一次「${exercise}」。`,
    `Choose ${plan.days} days a week and do “${exercise}” once during a work or study break.`);
  const totals = weeklyTotals();
  $('#vPlanStart').href = url;
  $('#vWeekReport').textContent = [
    t('看山 · 古法养生练习周报', 'Kanshan · Weekly traditional movement report'),
    week.start + ' — ' + week.end,
    '',
    t('本周记录', 'This week’s record'),
    ...totals,
    ...week.days.filter(day => day.status !== 'upcoming').map(day => {
      const status = day.status === 'completed' ? t('已活动', 'Active')
        : day.status === 'not-completed' ? t('未活动', 'No activity') : t('无记录', 'Unlogged');
      const time = day.workoutMinutes > 0 ? ' · ' + format(day.workoutMinutes) + t(' 分钟', ' min') : '';
      return day.date + '  ' + status + time;
    }),
    '',
    t('下周跟练计划', 'Next week’s practice plan'),
    planLine,
  ].join('\n');
  const edited = $('#vQuestion').dataset.edited;
  $('#vRegenerateQuestion').hidden = !edited;
  if (edited) return;
  $('#vQuestion').value = t('久坐时怎么坚持每周做几次古法短练？',
    'How can I stick to a short traditional movement break several times a week?');
  $('#vQuestionBody').value = [
    t('我平时工作或学习时坐得久，想在下周试试这个安排。', 'I spend a lot of time sitting at work or studying and want to try this next week.'),
    planLine,
    $('#vIncludeMetrics').checked ? totals.join(t('。', '. ')) + t('。', '.') : '',
    t('你会把短练放在哪个时间点？坚持一段时间后，你怎么记录自己的感受？',
      'When would you schedule the break? What would you track to see how the plan feels over time?'),
  ].filter(Boolean).join('\n\n');
}

function drawWeek(today) {
  week = summarizeWeek({today, notes, records, focusDays, health:readHealthImports()});
  renderWeek($('#vWeekChart'), week, isEnglish());
  updateWeeklyText();
}

function downloadWeeklyReport() {
  const url = URL.createObjectURL(new Blob([$('#vWeekReport').textContent + '\n'], {type:'text/plain;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'kanshan-week-' + week.start + '.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function drawRecommendation(profile) {
  const recommendation = trackGuidance[profile.focus ?? profile.tracks[0]];
  $('#vRecommendationTheme').textContent = recommendation
    ? t(`自评练习建议 · ${recommendation.name[0]}主题`, `Suggested break · ${recommendation.name[1]} theme`)
    : t('自评练习建议', 'Suggested break');
  $('#vRecommendationTitle').textContent = recommendation ? t(...recommendation.title) : t('坐久了就换个姿势', 'Change position after sitting');
  $('#vRecommendationAction').textContent = recommendation ? t(...recommendation.action) : t(
    '做完手头这件事，站起来走几步。想跟练时，从舒服的小幅动作开始。',
    'When you finish the task at hand, get up and walk a few steps. Start with small, comfortable movements if you want to follow along.'
  );
  const form = $('#vRecommendationForm');
  form.href = guidanceSources.baduanjin;
  form.textContent = recommendation ? t(...recommendation.form) : t('八段锦定式图', 'Baduanjin form guide');
  $('#vRecommendationReference').textContent = recommendation?.formNote ? t(...recommendation.formNote) : t('传统动作参考', 'Traditional form reference');
  const source = $('#vRecommendationSource');
  if (recommendation?.formSource) source.href = recommendation.formSource;
  else source.removeAttribute('href');
  source.hidden = !recommendation?.formSource;
}

function draw() {
  const today = todayInChina();
  const focusBreaks = focusDays.get(today) ?? 0;
  const profile = readVitalityProfile();
  const unlocked = Boolean(profile);
  $('.v-card').classList.toggle('is-locked', !unlocked);
  $('.v-card').setAttribute('aria-labelledby', unlocked ? 'vTitle' : 'vLockTitle');
  $('#vLocked').hidden = unlocked;
  $('#vUnlocked').hidden = !unlocked;
  if (!unlocked && $('#vDialog').open) $('#vDialog').close();
  state = summarize(records, practiceDays, today, focusDays, profile);
  $('#vValue').textContent = state.value;
  $('#vMeter').value = state.value;
  let todayLabel = state.today.count ? t('今日 ', 'Today ') + signed(state.today.total) : t('今日尚无记录', 'No entry today');
  if (focusBreaks) todayLabel += t(` · 番茄跟练 +${focusBreaks * 2}`, ` · Pomodoro exercise +${focusBreaks * 2}`);
  else if (practiceDays.has(today)) todayLabel += t(' · 跟练已自动记 +1', ' · Practice automatically logged +1');
  $('#vToday').textContent = todayLabel;
  if (profile) {
    const topics = profile.tracks.map(track => t(...organNames[track])).join(t('、', ', '));
    $('#vStartingPoint').textContent = t(
      `自评养成起点 ${profile.value} 分${topics ? ` · 主题起点 +4（${topics}）` : ''}`,
      `Check-in start: ${profile.value} points${topics ? ` · +4 in themed tracks (${topics})` : ''}`
    );
    drawRecommendation(profile);
  }
  for (const output of panel.querySelectorAll('[data-organ]')) {
    const n = state.organs[output.dataset.organ];
    output.value = n;
    output.previousElementSibling.value = n;
  }
  $('#vNotice').textContent = notice ? t(...notice) : '';
  drawWeek(today);
}

async function refresh() {
  const request = ++refreshId;
  const inputs = await readVitalityInputs();
  if (request !== refreshId) return;
  if (inputs.storageUnavailable) notice = ['浏览器的本地存储暂不可用。', 'Browser storage is unavailable.'];
  else records = inputs.records;
  notes = inputs.notes;
  focusDays = inputs.focusDays;
  practiceDays = inputs.practiceDays;
  draw();
  if ($('#vDialog').open) syncPractice();
}

mount();
refresh();
window.addEventListener('qimai-atlas-day-change', () => {
  $('#vForm').elements.date.max = todayInChina();
  refresh();
});
window.addEventListener('pageshow', refresh);
window.addEventListener('qimai-diary-change', refresh);
window.addEventListener(vitalityProfileEvent, draw);
window.addEventListener('qimai-focus-break-change', refresh);
window.addEventListener('qimai-health-import', () => drawWeek(todayInChina()));
window.addEventListener('hashchange', () => {
  if (location.hash === '#vProjection') $('#vProjection').open = true;
});
document.addEventListener('click', event => {
  if (event.target.closest('a[href="#vProjection"]')) $('#vProjection').open = true;
});
window.addEventListener('storage', e => {
  if (e.key === null || e.key === focusCreditsKey || e.key === vitalityProfileKey || e.key === healthImportKey || e.key.startsWith(vitalityRecordPrefix)) refresh();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
new MutationObserver(() => { if (!$('#vDialog').open) mount(); }).observe(document.documentElement, {
  attributes: true, attributeFilter: ['lang'],
});
