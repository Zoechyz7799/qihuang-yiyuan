import { todayInChina } from './atlas/season-calendar.mjs';
import { summarize } from './atlas/vitality-model.mjs?v=practice-journal';
import { readVitalityProfile, vitalityProfileEvent } from './atlas/vitality-profile.mjs?v=five-state';
import { readVitalityInputs, readVitalityValue } from './atlas/vitality-store.mjs?v=health-journal';

const preferenceKey = 'qimai.health-preferences.v1';
const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
const modes = [['seated', '坐姿练习'], ['standing', '站姿练习']];

export function prefersSeatedPractice() {
  try { return localStorage.getItem(preferenceKey) === 'seated'; }
  catch { return false; }
}

function weekDates(today) {
  const date = new Date(today + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return weekdays.map((weekday, index) => {
    if (index) date.setUTCDate(date.getUTCDate() + 1);
    return { weekday, key: date.toISOString().slice(0, 10),
      label: (date.getUTCMonth() + 1) + '/' + date.getUTCDate() };
  });
}

export function mountHealthSettings(host) {
  const form = host.querySelector('form');
  const preference = form.elements.preferSeated;
  const status = form.querySelector('[role=status]');
  const dialog = host.closest('dialog');
  const value = host.querySelector('#healthVitalityValue');
  const meter = host.querySelector('#healthVitalityMeter');
  const range = host.querySelector('#healthWeekRange');
  const table = host.querySelector('#healthWeekTable');
  const empty = host.querySelector('#healthWeekEmpty');
  let revision = 0;

  form.addEventListener('submit', event => {
    event.preventDefault();
    try {
      if (preference.checked) localStorage.setItem(preferenceKey, 'seated');
      else localStorage.removeItem(preferenceKey);
      status.textContent = '已保存在本机。';
    } catch {
      status.textContent = '浏览器无法保存设置，请稍后重试。';
    }
  });
  preference.addEventListener('change', () => { status.textContent = ''; });

  async function refresh() {
    if (!dialog.open || !host.open) return;
    const request = ++revision;
    const today = todayInChina();
    try {
      const {records, notes, practiceDays, focusDays, storageUnavailable} = await readVitalityInputs();
      if (request !== revision || !dialog.open || !host.open) return;
      const score = storageUnavailable ? null : summarize(records, practiceDays, today, focusDays, readVitalityProfile()).value;
      meter.hidden = score === null;
      meter.value = score ?? 0;
      value.value = score === null ? '暂不可用' : score + ' / 100';

      const dates = weekDates(today);
      const attended = new Set(notes.filter(note => note.seconds > 0 &&
        note.moves.some(move => move?.status === 'followed' || move?.status === 'verified'))
        .map(note => note.date + ':' + note.mode));
      range.textContent = dates[0].label + '–' + dates.at(-1).label;
      table.innerHTML = '<thead><tr><th scope="col">日期</th>' + dates.map(({weekday,label,key}) =>
        '<th scope="col"' + (key === today ? ' class="health-today" aria-current="date"' : '') +
        '>周' + weekday + '<small>' + label + '</small></th>').join('') + '</tr></thead><tbody>' +
        modes.map(([mode, label]) => '<tr><th scope="row">' + label + '</th>' + dates.map(({key}) =>
          attended.has(key + ':' + mode)
            ? '<td aria-label="已完成"><span class="health-dot" aria-hidden="true"></span></td>'
            : '<td aria-label="无记录"><span aria-hidden="true">—</span></td>').join('') + '</tr>').join('') + '</tbody>';
      empty.hidden = dates.some(({key}) => modes.some(([mode]) => attended.has(key + ':' + mode)));
      empty.textContent = '本周还没有跟练记录。';
    } catch {
      if (request !== revision) return;
      meter.hidden = true;
      value.value = '暂不可用';
      table.replaceChildren();
      empty.hidden = false;
      empty.textContent = '暂时无法读取练习记录。';
    }
  }

  function open() {
    preference.checked = prefersSeatedPractice();
    status.textContent = '';
    void refresh();
  }

  host.addEventListener('toggle', refresh);
  for (const event of ['qimai-diary-change', 'qimai-focus-break-change', 'qimai-vitality-record', 'storage']) {
    window.addEventListener(event, refresh);
  }
  return {open};
}

export function mountVitalityPopover(popover) {
  const scoreOutput = popover.querySelector('#todayVitalityScore');
  const meter = popover.querySelector('.today-vitality-meter');
  const stamps = meter.querySelectorAll('[data-threshold]');
  const status = popover.querySelector('#todayVitalityStatus');
  let revision = 0;

  async function refresh() {
    if (!popover.matches(':popover-open')) return;
    const request = ++revision;
    const score = await readVitalityValue().catch(() => null);
    if (request !== revision || !popover.matches(':popover-open')) return;

    const available = Number.isFinite(score);
    scoreOutput.value = available ? score + ' / 100' : '—';
    meter.hidden = !available;
    status.hidden = available;
    if (!available) {
      status.textContent = '暂时无法读取今日气血值。';
      return;
    }

    meter.setAttribute('aria-valuenow', String(score));
    meter.style.setProperty('--vitality-fill', score + '%');
    for (const stamp of stamps) stamp.classList.toggle('reached', score >= Number(stamp.dataset.threshold));
  }

  popover.addEventListener('toggle', refresh);
  for (const event of ['qimai-diary-change', 'qimai-vitality-record', 'qimai-focus-break-change', vitalityProfileEvent, 'storage']) {
    window.addEventListener(event, refresh);
  }
}
