const dayMs = 86400000;
const metricLimits = { sleepHours: 24, steps: Infinity, sedentaryMinutes: 1440, workoutMinutes: 1440 };
const metricKeys = Object.keys(metricLimits);
const emptyMetrics = Object.fromEntries(metricKeys.map(key => [key, null]));

function readAmount(value, limit) {
  if (typeof value === 'string' && value.trim()) value = Number(value);
  return Number.isFinite(value) && value >= 0 && value <= limit ? value : null;
}

function isoDay(stamp) {
  return new Date(stamp).toISOString().slice(0, 10);
}

export function summarizeWeek({ notes = [], records = {}, health = {}, today, focusDays = new Map() }) {
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  if (!Number.isFinite(todayMs) || isoDay(todayMs) !== today) throw new RangeError('Expected today as YYYY-MM-DD.');
  const elapsedDays = (new Date(todayMs).getUTCDay() + 6) % 7 + 1;
  const startMs = todayMs - (elapsedDays - 1) * dayMs;
  const start = isoDay(startMs);
  const practiceSeconds = new Map();
  for (const note of notes) {
    if (!note || note.date < start || note.date > today || !Number.isFinite(note.seconds) || note.seconds <= 0 ||
        !note.moves?.some(move => move?.status === 'followed' || move?.status === 'verified')) continue;
    practiceSeconds.set(note.date, (practiceSeconds.get(note.date) ?? 0) + note.seconds);
  }

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = isoDay(startMs + index * dayMs);
    if (date > today) return { date, status: 'upcoming', ...emptyMetrics };

    const manual = records[date] ?? {};
    const imported = health[date] ?? {};
    const metrics = Object.fromEntries(metricKeys.map(key => [key,
      readAmount(imported[key], metricLimits[key]) ?? readAmount(manual[key], metricLimits[key]),
    ]));
    const localMinutes = (practiceSeconds.get(date) ?? 0) / 60;
    // A watch may have recorded the in-app session too. Use the larger daily total.
    if (localMinutes > (metrics.workoutMinutes ?? 0)) metrics.workoutMinutes = Math.min(1440, localMinutes);
    const completed = metrics.workoutMinutes > 0 || manual.exercise === true || manual.walk === true ||
      (focusDays.get(date) ?? 0) > 0;
    if (completed && metrics.workoutMinutes === 0) metrics.workoutMinutes = null;
    const status = completed ? 'completed'
      : manual.exercise === false || metrics.workoutMinutes === 0 ? 'not-completed' : 'missing';
    return { date, status, ...metrics };
  });

  const metrics = Object.fromEntries(metricKeys.map(key => {
    const readings = days.map(day => day[key]).filter(value => value !== null);
    const total = readings.length ? readings.reduce((sum, value) => sum + value, 0) : null;
    return [key, { days: readings.length, total, average: readings.length ? total / readings.length : null }];
  }));

  return {
    start, end: today, weekEnd: days[6].date, today, days, metrics, elapsedDays,
    movementDays: days.filter(day => day.status === 'completed').length,
    loggedMovementDays: days.filter(day => day.status === 'completed' || day.status === 'not-completed').length,
  };
}

const activityStatus = {
  completed: ['✓', '已活动', 'Active'],
  'not-completed': ['0', '未活动', 'No activity'],
  missing: ['–', '无记录', 'Unlogged'],
  upcoming: ['·', '未到', 'Upcoming'],
};
const displayMetrics = [
  ['steps', '日均步数', 'Daily steps', '步', 'steps'],
  ['sleepHours', '平均睡眠', 'Average sleep', '小时', 'h'],
  ['sedentaryMinutes', '日均久坐', 'Daily sitting', '分钟', 'min'],
];

function shortDate(iso) {
  return Number(iso.slice(5, 7)) + '/' + Number(iso.slice(8, 10));
}

export function renderWeek(host, summary, english = false) {
  const t = (zh, en) => english ? en : zh;
  const numbers = new Intl.NumberFormat(english ? 'en' : 'zh-CN', { maximumFractionDigits: 1 });
  const counts = new Intl.NumberFormat(english ? 'en' : 'zh-CN', { maximumFractionDigits: 0 });
  const name = t('本周活动', 'This week’s activity');
  const weekdays = t(['周一', '周二', '周三', '周四', '周五', '周六', '周日'], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  const slots = summary.days.map((day, index) => {
    const [mark, zh, en] = activityStatus[day.status];
    const minutes = day.workoutMinutes > 0
      ? ' · ' + (day.workoutMinutes < 0.1 ? '<0.1' : numbers.format(day.workoutMinutes)) + t(' 分钟', ' min') : '';
    const current = day.date === summary.today ? ' aria-current="date"' : '';
    return `<li data-health-status="${day.status}"${current}>
      <span class="health-week-day">${weekdays[index]}</span>
      <span class="health-week-mark" aria-hidden="true">${mark}</span>
      <time datetime="${day.date}">${shortDate(day.date)}</time>
      <span class="health-week-sr">${t(zh, en)}${minutes.replace('<', '&lt;')}</span>
    </li>`;
  }).join('');
  const legend = Object.entries(activityStatus).map(([status, [mark, zh, en]]) =>
    `<li data-health-status="${status}"><span class="health-week-mark" aria-hidden="true">${mark}</span>${t(zh, en)}</li>`).join('');
  const stats = displayMetrics.map(([key, zh, en, unitZh, unitEn]) => {
    const { average, days } = summary.metrics[key];
    const reading = average === null ? `<span class="health-week-empty">${t('暂无记录', 'No data')}</span>`
      : `<strong>${(key === 'sleepHours' ? numbers : counts).format(average)}</strong> ${t(unitZh, unitEn)}`;
    const coverage = days === 0 ? '' : `<small>${t(`${days} 天有记录`, `${days} ${days === 1 ? 'day' : 'days'} logged`)}</small>`;
    return `<div><dt>${t(zh, en)}</dt><dd>${reading}${coverage}</dd></div>`;
  }).join('');
  host.innerHTML = `<section class="health-week" aria-label="${name}">
    <header class="health-week-header">
      <div><h4>${name}</h4>
      <p><time datetime="${summary.start}">${shortDate(summary.start)}</time>–<time datetime="${summary.weekEnd}">${shortDate(summary.weekEnd)}</time>
        <span>${t(' · 截至 ', ' · Through ')}<time datetime="${summary.end}">${shortDate(summary.end)}</time></span></p></div>
      <p class="health-week-count"><strong>${summary.movementDays}</strong> ${t('天已活动', summary.movementDays === 1 ? 'active day' : 'active days')}</p>
    </header>
    <ol class="health-week-days" role="list" aria-label="${t('每天的活动记录', 'Activity by day')}">${slots}</ol>
    <ul class="health-week-legend" role="list" aria-label="${t('图例', 'Legend')}">${legend}</ul>
    <dl class="health-week-stats">${stats}</dl>
  </section>`;
}
