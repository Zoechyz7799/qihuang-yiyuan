import { todayInChina } from '../atlas/season-calendar.mjs';

const weekdays = [...'一二三四五六日'];
const dayValue = date => new Date(date + 'T00:00:00Z');
const isoDate = date => date.toISOString().slice(0, 10);
const weekday = date => (dayValue(date).getUTCDay() + 6) % 7;
const monthDay = date => Number(date.slice(5, 7)) + '月' + Number(date.slice(8, 10)) + '日';
export const chineseDate = date => date.slice(0, 4) + '年' + monthDay(date);

function addDays(date, days) {
  const value = dayValue(date);
  value.setUTCDate(value.getUTCDate() + days);
  return isoDate(value);
}

function monthLength(first) {
  const value = dayValue(first);
  value.setUTCMonth(value.getUTCMonth() + 1, 0);
  return value.getUTCDate();
}

export function diaryPeriod(anchor, mode) {
  if (mode === 'week') {
    const from = addDays(anchor, -weekday(anchor));
    const to = addDays(from, 6);
    return {
      label: chineseDate(from) + ' – ' + (from.slice(0, 4) === to.slice(0, 4) ? monthDay(to) : chineseDate(to)),
      leading: 0,
      dates: Array.from({length: 7}, (_, index) => addDays(from, index)),
    };
  }
  const first = anchor.slice(0, 7) + '-01';
  return {
    label: first.slice(0, 4) + '年' + Number(first.slice(5, 7)) + '月',
    leading: weekday(first),
    dates: Array.from({length: monthLength(first)}, (_, index) => addDays(first, index)),
  };
}

export function shiftDiaryPeriod(anchor, mode, direction) {
  if (mode === 'week') return addDays(anchor, 7 * direction);
  const value = dayValue(anchor);
  const day = value.getUTCDate();
  value.setUTCMonth(value.getUTCMonth() + direction, 1);
  const last = monthLength(isoDate(value));
  value.setUTCDate(Math.min(day, last));
  return isoDate(value);
}

export function mountDiaryCalendar(host, onDate) {
  let mode = 'week';
  let anchor = todayInChina(), cursor = anchor, selected = '';
  let recordDays = new Set();
  host.innerHTML = `
    <div class="qdc-toolbar">
      <div class="qdc-mode" role="group" aria-label="日历视图">
        <button type="button" data-period="week" aria-pressed="true">周</button>
        <button type="button" data-period="month" aria-pressed="false">月</button>
      </div>
      <div class="qdc-nav">
        <button type="button" class="qdc-prev" aria-label="上一周">‹</button>
        <button type="button" class="qdc-next" aria-label="下一周">›</button>
        <button type="button" class="qdc-today">今天</button>
      </div>
    </div>
    <p class="qdc-period" aria-live="polite"></p>
    <div class="qdc-weekdays" aria-hidden="true">${weekdays.map(day => `<span>${day}</span>`).join('')}</div>
    <div class="qdc-days" role="group" aria-label="选择日期"></div>
    <p class="qdc-legend"><span aria-hidden="true">●</span> 有记录</p>`;
  const toolbar = host.querySelector('.qdc-toolbar');
  const title = host.querySelector('.qdc-period');
  const grid = host.querySelector('.qdc-days');
  const previous = host.querySelector('.qdc-prev');
  const next = host.querySelector('.qdc-next');

  function render(moveFocus = false) {
    const today = todayInChina();
    const {label, leading, dates} = diaryPeriod(anchor, mode);
    if (!dates.includes(cursor)) cursor = dates.includes(anchor) ? anchor : dates[0];
    if (title.textContent !== label) title.textContent = label;
    const unit = mode === 'week' ? '周' : '月';
    previous.setAttribute('aria-label', '上一' + unit);
    next.setAttribute('aria-label', '下一' + unit);
    for (const button of toolbar.querySelectorAll('[data-period]')) {
      button.setAttribute('aria-pressed', String(button.dataset.period === mode));
    }
    const restoreFocus = moveFocus || grid.contains(document.activeElement);
    const cells = Array.from({length: leading}, () => document.createElement('span'));
    for (const date of dates) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'qdc-day';
      button.dataset.date = date;
      button.tabIndex = date === cursor ? 0 : -1;
      button.textContent = Number(date.slice(8, 10));
      const hasRecord = recordDays.has(date);
      button.setAttribute('aria-label', chineseDate(date) + (hasRecord ? '，有记录' : ''));
      button.setAttribute('aria-pressed', String(date === selected));
      if (date === today) button.setAttribute('aria-current', 'date');
      if (hasRecord) {
        const marker = document.createElement('span');
        marker.className = 'qdc-mark';
        marker.setAttribute('aria-hidden', 'true');
        button.append(marker);
      }
      cells.push(button);
    }
    grid.replaceChildren(...cells);
    if (restoreFocus) grid.querySelector('[tabindex="0"]')?.focus({preventScroll: true});
  }

  toolbar.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.period) mode = button.dataset.period;
    else {
      anchor = button.classList.contains('qdc-today') ? todayInChina() : shiftDiaryPeriod(anchor, mode, button === previous ? -1 : 1);
      cursor = anchor;
    }
    render();
  });
  grid.addEventListener('click', event => {
    const date = event.target.closest('[data-date]')?.dataset.date;
    if (!date) return;
    cursor = anchor = date;
    onDate(selected === date ? '' : date);
  });
  grid.addEventListener('keydown', event => {
    const date = event.target.dataset.date;
    if (!date) return;
    const offset = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -weekday(date), End: 6 - weekday(date)}[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    cursor = anchor = addDays(date, offset);
    render(true);
  });
  render();
  return {
    setSelected(date, reveal = false) {
      if (selected === date && (!reveal || anchor === date)) return;
      selected = date;
      if (date && reveal) cursor = anchor = date;
      render();
    },
    setRecordDays(days) {
      if (days.size === recordDays.size && [...days].every(date => recordDays.has(date))) return;
      recordDays = days;
      render();
    },
  };
}
