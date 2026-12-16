const timerKey = 'qimai.focus-timer.v1';
const durations = [45, 60];
export const focusTimerEvent = 'qimai-focus-timer';
export const focusCreditsKey = 'qimai.focus-break.credits.v1';

function idle(mode = 'relaxed', minutes = 45) {
  return { mode, minutes, remainingMs: minutes * 60000, endsAt: 0, cycleId: '' };
}

function readTimer() {
  const saved = JSON.parse(localStorage.getItem(timerKey));
  if (!saved || !durations.includes(saved.minutes)) return idle();
  if (saved.mode !== 'pomodoro' || typeof saved.cycleId !== 'string' || (saved.endsAt && !saved.cycleId) ||
      !Number.isFinite(saved.endsAt) || saved.endsAt < 0 ||
      !Number.isFinite(saved.remainingMs) || saved.remainingMs <= 0 ||
      saved.remainingMs > saved.minutes * 60000) return idle('relaxed', saved.minutes);
  return saved;
}

export function formatFocusTime(seconds) {
  return [Math.floor(seconds / 60), seconds % 60].map(part => String(part).padStart(2, '0')).join(':');
}

export function mountFocusTimer({
  onBreak, isPracticing = () => false, onAlert = () => {},
  getLanguage = () => document.documentElement.lang,
  translate = (zh, en, vars) => (getLanguage().toLowerCase().startsWith('en') ? en : zh)
    .replace('{minutes}', vars?.minutes ?? ''),
}) {
  const dialog = document.createElement('dialog');
  dialog.id = 'focusBreakDialog';
  dialog.className = 'focus-break-dialog';
  dialog.setAttribute('aria-labelledby', 'focusBreakTitle');
  dialog.setAttribute('aria-describedby', 'focusBreakDescription');
  dialog.setAttribute('closedby', 'none');
  dialog.innerHTML = `
    <div class="focus-break-character"><img src="assets/workbuddy/kanshan-sway.webp" width="112" height="112" alt=""></div>
    <div class="focus-break-body">
      <p class="focus-break-label" data-focus-break-label></p>
      <h2 id="focusBreakTitle"></h2>
      <p id="focusBreakDescription"></p>
      <div class="focus-break-actions">
        <button type="button" data-focus-break-start autofocus></button>
      </div>
    </div>`;
  document.body.append(dialog);

  let state = idle();
  let lastView = '';
  let alertedCycle = '';
  let writable = true;

  function sync() {
    if (!writable) return;
    try { state = readTimer(); }
    catch { writable = false; }
  }

  function get() {
    const remaining = state.endsAt ? Math.max(0, state.endsAt - Date.now()) : state.remainingMs;
    const seconds = Math.ceil(Math.min(remaining, state.minutes * 60000) / 1000);
    const phase = state.endsAt ? seconds === 0 ? 'break' : 'running' : state.cycleId ? 'paused' : 'idle';
    return { ...state, seconds, phase, writable };
  }

  function update() {
    const view = get();
    const viewKey = [view.mode, view.minutes, view.phase, view.seconds, view.writable].join('|');
    if (viewKey !== lastView) {
      lastView = viewKey;
      window.dispatchEvent(new CustomEvent(focusTimerEvent, { detail: view }));
    }
    if (view.phase !== 'break' || isPracticing()) {
      if (dialog.open) dialog.close();
      return;
    }
    const language = getLanguage();
    if (dialog.lang !== language || !dialog.open) {
      dialog.lang = language;
      const setText = (selector, zh, en, vars) => { dialog.querySelector(selector).textContent = translate(zh, en, vars); };
      setText('[data-focus-break-label]', '严格模式 · 已专注 {minutes} 分钟', 'Strict mode · {minutes} minutes of focus', { minutes: view.minutes });
      setText('#focusBreakTitle', '专注到点，页面已锁定', 'Focus round over. Page locked.');
      setText('#focusBreakDescription', '跟着看山完成「坐姿调息」，确认完成后解锁页面。', 'Follow Kanshan through seated breathing and confirm completion to unlock the page.');
      setText('[data-focus-break-start]', '开始跟练', 'Start exercise');
    }
    if (dialog.open) return;
    if (alertedCycle !== view.cycleId) {
      alertedCycle = view.cycleId;
      onAlert();
    }
    dialog.showModal();
  }

  function save(next) {
    state = next;
    try { localStorage.setItem(timerKey, JSON.stringify(state)); writable = true; }
    catch { writable = false; }
    update();
  }

  function setMode(mode) {
    if (!['pomodoro', 'relaxed'].includes(mode)) return;
    sync();
    if (get().phase === 'break') return update();
    if (mode !== state.mode) save(idle(mode, state.minutes));
    else update();
  }

  function setMinutes(minutes) {
    sync();
    if (state.mode === 'pomodoro' && !state.cycleId && durations.includes(minutes)) {
      save(idle(state.mode, minutes));
    } else update();
  }

  function toggle() {
    sync();
    const now = Date.now();
    if (state.mode !== 'pomodoro' || (state.endsAt && state.endsAt <= now)) return update();
    if (state.endsAt) {
      save({ ...state, remainingMs: Math.min(state.remainingMs, state.endsAt - now), endsAt: 0 });
      return;
    }
    save({ ...state, cycleId: state.cycleId || crypto.randomUUID(), endsAt: now + state.remainingMs });
  }

  function reset() {
    sync();
    if (state.mode === 'pomodoro' && get().phase !== 'break') save(idle(state.mode, state.minutes));
    else update();
  }

  function complete(cycleId, date) {
    sync();
    if (!cycleId || cycleId !== state.cycleId || get().phase !== 'break') return { completed: false, credited: false };
    let credited = false;
    try {
      const saved = JSON.parse(localStorage.getItem(focusCreditsKey));
      const credits = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
      if (!Object.hasOwn(credits, cycleId)) {
        credits[cycleId] = date;
        localStorage.setItem(focusCreditsKey, JSON.stringify(credits));
        window.dispatchEvent(new Event('qimai-focus-break-change'));
      }
      credited = true;
    } catch { /* The timer can resume even when the reward cannot be saved. */ }
    const next = idle('pomodoro', state.minutes);
    save({ ...next, cycleId: crypto.randomUUID(), endsAt: Date.now() + next.remainingMs });
    return { completed: true, credited };
  }

  function startBreak() {
    sync();
    const view = get();
    if (view.phase === 'break' && !isPracticing()) onBreak(view.cycleId);
    update();
  }

  const refresh = () => { sync(); update(); };
  dialog.addEventListener('cancel', event => event.preventDefault());
  dialog.querySelector('[data-focus-break-start]').addEventListener('click', startBreak);
  window.addEventListener('storage', event => { if (event.key === timerKey || event.key === null) refresh(); });
  window.addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', refresh);
  sync();
  setInterval(update, 250);
  return { get, update, setMode, setMinutes, toggle, reset, complete, startBreak };
}
