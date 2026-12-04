import { focusTimerEvent, formatFocusTime } from './focus-timer.mjs';

const durations = [25 * 60, 45 * 60, 10];
const storageKey = 'qimai.workbuddy.focus-timer';

function initialTimer(duration = durations[0]) {
  return { duration, remainingMs: duration * 1000, endsAt: 0 };
}

function readTimer() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    if (saved && durations.includes(saved.duration) && Number.isFinite(saved.remainingMs) &&
        saved.remainingMs >= 0 && saved.remainingMs <= saved.duration * 1000 &&
        Number.isFinite(saved.endsAt) && saved.endsAt >= 0) return saved;
  } catch {
    // The active tab can still time a session if browser storage is unavailable.
  }
  return initialTimer();
}

function saveTimer(timer) {
  try { sessionStorage.setItem(storageKey, JSON.stringify(timer)); } catch {}
}

export function mountWorkbuddyPet({ onPractice, isPracticing = () => false, onChime = () => {}, focusTimer, prepareAudio = () => {} }) {
  const panel = document.createElement('section');
  panel.id = 'workbuddyPetPanel';
  panel.hidden = true;
  panel.setAttribute('aria-labelledby', 'workbuddyPetHeading');
  panel.innerHTML = `
    <header class="workbuddy-pet-header">
      <h2 id="workbuddyPetHeading">看山的专注计时</h2>
      <button id="workbuddyPetClose" class="workbuddy-pet-close" type="button" aria-label="收起看山桌宠">×</button>
    </header>
    <div class="workbuddy-pet-display">
      <div>
        <p id="workbuddyFocusState" role="status">准备专注</p>
        <time id="workbuddyFocusTime" datetime="PT1500S" role="timer" aria-live="off">25:00</time>
      </div>
      <button id="workbuddyPetAvatar" class="workbuddy-pet-avatar" type="button" aria-label="和看山一起练习">
        <img src="assets/workbuddy/kanshan-sway.webp" alt="" width="82" height="82">
      </button>
    </div>
    <div class="workbuddy-pet-controls" role="group" aria-label="专注时长">
      <button type="button" data-focus-seconds="1500" data-relaxed-preset aria-pressed="true">25 分钟</button>
      <button type="button" data-focus-seconds="2700" aria-pressed="false">45 分钟</button>
      <button type="button" data-focus-seconds="3600" data-strict-preset aria-pressed="false" hidden>60 分钟</button>
      <button type="button" data-focus-seconds="10" data-relaxed-preset aria-pressed="false">10 秒</button>
    </div>
    <div class="workbuddy-pet-controls">
      <button id="workbuddyFocusToggle" class="workbuddy-pet-primary" type="button">开始</button>
      <button id="workbuddyFocusReset" type="button">重置</button>
    </div>
    <div id="workbuddyPetShortcuts" class="workbuddy-pet-links">
      <button class="text-button" type="button" data-pet-action="practice">开始练习</button>
      <button class="text-button" type="button" data-pet-action="remind">立即提醒</button>
    </div>
    <div id="workbuddyPetReminder" class="workbuddy-pet-reminder" hidden>
      <p id="workbuddyPetReminderText" role="status"></p>
      <div class="workbuddy-pet-controls">
        <button class="workbuddy-pet-primary" type="button" data-pet-action="practice">现在练习</button>
        <button type="button" data-pet-action="dismiss">稍后再说</button>
      </div>
    </div>`;
  document.body.append(panel);
  const badge = document.createElement('button');
  badge.id = 'workbuddyFocusBadge';
  badge.type = 'button';
  badge.setAttribute('data-workbuddy-pet', '');
  badge.setAttribute('aria-label', '打开看山的番茄时钟');
  badge.hidden = true;
  badge.innerHTML = '<img src="assets/workbuddy/kanshan-sway.webp" alt="" width="37" height="37"><span aria-hidden="true"></span>';
  document.body.append(badge);

  const homePet = document.getElementById('homeKanshan');
  const closeButton = panel.querySelector('#workbuddyPetClose');
  const avatar = panel.querySelector('#workbuddyPetAvatar');
  const stateLabel = panel.querySelector('#workbuddyFocusState');
  const clock = panel.querySelector('#workbuddyFocusTime');
  const toggle = panel.querySelector('#workbuddyFocusToggle');
  const reset = panel.querySelector('#workbuddyFocusReset');
  const heading = panel.querySelector('#workbuddyPetHeading');
  const presets = panel.querySelectorAll('[data-focus-seconds]');
  const shortcuts = panel.querySelector('#workbuddyPetShortcuts');
  const reminder = panel.querySelector('#workbuddyPetReminder');
  const reminderText = panel.querySelector('#workbuddyPetReminderText');
  const reminderPractice = reminder.querySelector('[data-pet-action="practice"]');
  const triggerSelector = '[data-workbuddy-pet]';

  let timer = readTimer();
  let tick;
  let clickTimer;
  let previousFocus;
  let pendingReminder;

  function render() {
    const focus = focusTimer.get();
    const strict = focus.mode === 'pomodoro';
    const total = strict ? focus.seconds : Math.ceil(timer.remainingMs / 1000);
    const isFresh = timer.remainingMs === timer.duration * 1000;
    const nextTime = formatFocusTime(total);
    if (clock.textContent !== nextTime) {
      clock.textContent = nextTime;
      clock.dateTime = `PT${total}S`;
    }
    const nextState = strict ? { idle: '准备专注', running: '专注中', paused: '已暂停', break: '到点 · 跟练解锁' }[focus.phase]
      : timer.endsAt ? '专注中' : total === 0 ? '时间到' : isFresh ? '准备专注' : '已暂停';
    const nextAction = strict ? { idle: '开始', running: '暂停', paused: '继续', break: '等待跟练' }[focus.phase]
      : timer.endsAt ? '暂停' : total === 0 ? '重新开始' : isFresh ? '开始' : '继续';
    if (stateLabel.textContent !== nextState) stateLabel.textContent = nextState;
    if (toggle.textContent !== nextAction) toggle.textContent = nextAction;
    heading.textContent = strict ? '看山的番茄时钟' : '看山的专注计时';
    for (const preset of presets) {
      preset.hidden = strict ? preset.hasAttribute('data-relaxed-preset') : preset.hasAttribute('data-strict-preset');
      preset.disabled = strict && focus.phase !== 'idle';
      preset.setAttribute('aria-pressed', String(Number(preset.dataset.focusSeconds) === (strict ? focus.minutes * 60 : timer.duration)));
    }
    toggle.disabled = strict && focus.phase === 'break';
    reset.disabled = strict && (focus.phase === 'idle' || focus.phase === 'break');
    panel.querySelector('[data-pet-action="remind"]').hidden = strict;
    for (const trigger of document.querySelectorAll(triggerSelector)) {
      if (strict) {
        trigger.setAttribute('aria-controls', panel.id);
        trigger.setAttribute('aria-expanded', String(!panel.hidden));
      } else {
        trigger.removeAttribute('aria-controls');
        trigger.removeAttribute('aria-expanded');
      }
    }
    badge.hidden = !strict || focus.phase === 'idle' || !panel.hidden || isPracticing();
    badge.lastElementChild.textContent = nextTime;
  }

  function setOpen(isOpen) {
    panel.hidden = !isOpen;
    render();
  }

  function open(trigger) {
    if (trigger || panel.hidden) previousFocus = trigger || document.activeElement;
    setOpen(true);
    if (trigger) toggle.focus({ preventScroll: true });
  }

  function dismissReminder() {
    reminder.hidden = true;
    shortcuts.hidden = false;
  }

  function close({ restoreFocus = false } = {}) {
    setOpen(false);
    dismissReminder();
    if (restoreFocus && previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }

  function showReminder(message, trigger) {
    open();
    if (trigger && !panel.contains(trigger)) previousFocus = trigger;
    shortcuts.hidden = true;
    reminder.hidden = false;
    reminderText.textContent = message;
    if (trigger) reminderPractice.focus({ preventScroll: true });
    onChime();
  }

  function update() {
    clearTimeout(tick);
    if (timer.endsAt) {
      timer.remainingMs = Math.min(timer.duration * 1000, Math.max(0, timer.endsAt - Date.now()));
      if (timer.remainingMs === 0) {
        timer.endsAt = 0;
        saveTimer(timer);
        pendingReminder = '专注时间到。跟看山起来舒展一下吧。';
      }
    }
    if (pendingReminder && focusTimer.get().mode === 'relaxed' && !isPracticing() && !document.querySelector('dialog[open]')) {
      showReminder(pendingReminder);
      pendingReminder = null;
    }
    render();
    if (timer.endsAt || pendingReminder) tick = setTimeout(update, 250);
  }

  function setTimer(next) {
    timer = next;
    saveTimer(timer);
    update();
  }

  function startPractice() {
    close();
    if (!isPracticing()) onPractice();
  }

  function remind(trigger) {
    if (focusTimer.get().mode === 'pomodoro') return open(trigger);
    const message = '休息一下吧，和看山练一小段。';
    if (isPracticing() || document.querySelector('dialog[open]')) {
      pendingReminder = message;
      update();
    } else {
      showReminder(message, trigger);
    }
  }

  function bindPet(pet) {
    if (!pet) return;
    pet.title = '点击开始练习，双击立即提醒';
    pet.addEventListener('click', event => {
      if (event.detail === 0 || event.pointerType === 'touch' || !matchMedia('(hover: hover)').matches) {
        startPractice();
        return;
      }
      clearTimeout(clickTimer);
      if (event.detail === 1) clickTimer = setTimeout(startPractice, 430);
    });
    pet.addEventListener('dblclick', () => {
      clearTimeout(clickTimer);
      remind(pet);
    });
  }

  bindPet(homePet);
  bindPet(avatar);
  setOpen(false);

  document.addEventListener('click', event => {
    const trigger = event.target.closest(triggerSelector);
    if (trigger && focusTimer.get().mode === 'pomodoro' && !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      open(trigger);
    }
  });

  closeButton.addEventListener('click', () => close({ restoreFocus: true }));
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      close({ restoreFocus: true });
    }
  });
  for (const preset of presets) preset.addEventListener('click', () => {
    const duration = Number(preset.dataset.focusSeconds);
    if (focusTimer.get().mode === 'pomodoro') return focusTimer.setMinutes(duration / 60);
    if (duration === timer.duration) return;
    pendingReminder = null;
    dismissReminder();
    setTimer(initialTimer(duration));
  });
  toggle.addEventListener('click', () => {
    if (focusTimer.get().mode === 'pomodoro') {
      prepareAudio();
      focusTimer.toggle();
      return;
    }
    update();
    if (timer.endsAt) {
      setTimer({ ...timer, endsAt: 0 });
      return;
    }
    pendingReminder = null;
    dismissReminder();
    const initial = timer.remainingMs > 0 ? timer : initialTimer(timer.duration);
    setTimer({ ...initial, endsAt: Date.now() + initial.remainingMs });
  });
  reset.addEventListener('click', () => {
    if (focusTimer.get().mode === 'pomodoro') return focusTimer.reset();
    pendingReminder = null;
    dismissReminder();
    setTimer(initialTimer(timer.duration));
  });
  panel.addEventListener('click', event => {
    const action = event.target.closest('[data-pet-action]')?.dataset.petAction;
    if (action === 'practice') startPractice();
    if (action === 'remind') remind(event.target);
    if (action === 'dismiss') {
      dismissReminder();
      toggle.focus({ preventScroll: true });
    }
  });
  document.addEventListener('visibilitychange', update);
  window.addEventListener('pageshow', update);
  window.addEventListener(focusTimerEvent, event => {
    if (event.detail.mode === 'pomodoro') dismissReminder();
    render();
  });
  update();

  return { open, close, remind };
}
