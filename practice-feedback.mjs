import { mountPracticeRom } from './practice-rom.mjs?v=notice';
import { officeLesson, officePose, officePractices } from './office-practice.mjs?v=waist';
import { drawWaist } from './waist-demo.mjs';

const QUESTION = '此刻肩颈有多紧绷？';
const POST_LABEL = '此刻肩颈紧绷度';
const SAFETY = '建议先休息。若选择继续，请做轻柔动作。僵硬明显、持续或伴疼痛时，可以咨询医生。';
const DEFAULT_SCALE = {low:'完全放松', high:'极度僵硬'};
const OFFICE_SCALE = {low:'没有不适', high:'非常不舒服'};
const OFFICE_REST = '如果有明显疼痛，或活动时不适加重，请先休息。';

function markup(prefix, scale = DEFAULT_SCALE) {
  return '<div class="quick-score"><div class="quick-score-read" aria-hidden="true">' +
    '<span class="quick-score-face">😐</span><output>—</output><small>/ 10</small></div>' +
    '<input id="' + prefix + '-range" type="range" min="0" max="10" step="1" value="0" ' +
    'aria-labelledby="' + prefix + '-question" aria-describedby="' + prefix + '-scale">' +
    '<div class="quick-score-labels" id="' + prefix + '-scale"><span>0 · ' + scale.low +
    '</span><span>10 · ' + scale.high + '</span></div></div>';
}

function bindScore(root, onCommit, onPreview = () => {}, scale = DEFAULT_SCALE) {
  const slider = root.querySelector('input');
  const readout = root.querySelector('output');
  const face = root.querySelector('.quick-score-face');
  let score = null;
  function preview() {
    score = slider.valueAsNumber;
    readout.value = score;
    const band = score < 3 ? 0 : score < 5 ? 1 : score < 7 ? 2 : score < 9 ? 3 : 4;
    face.textContent = ['😌','🙂','😐','😣','😖'][band];
    root.dataset.band = String(band);
    slider.setAttribute('aria-valuetext', score + ' 分' + (score === 0 ? '，' + scale.low : score === 10 ? '，' + scale.high : ''));
    onPreview(score);
    return score;
  }
  slider.setAttribute('aria-valuetext', '尚未评分');
  slider.addEventListener('input', preview);
  // Pointer users can tap or release the slider to confirm. Arrow keys allow
  // adjustment without starting a practice, and Enter confirms the choice.
  slider.addEventListener('pointerup', event => {
    if (event.isPrimary && event.button === 0) onCommit(preview());
  });
  slider.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      onCommit(preview());
    }
  });
  return { confirm: () => onCommit(score ?? preview()), focus: () => slider.focus() };
}

export function createPracticeFeedback(dialog, resultHost) {
  let pending, rom;
  let reportVersion = 0;
  let previewFrame = 0;
  function resolve(score, selection) {
    if (!pending) return;
    const {onStart,onCancel} = pending;
    pending = null;
    cancelAnimationFrame(previewFrame);
    dialog.close();
    if (score === null) onCancel();
    else onStart(score, selection);
  }
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    resolve(null);
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open && pending) resolve(null);
  });

  function ask({onStart, onCancel, micro = false, readiness}) {
    if (pending) return false;
    pending = {onStart,onCancel};
    dialog.dataset.assessment = readiness ? 'posture' : 'score';
    if (readiness?.officeEntry && !readiness.officeEntry.practice) return askOfficeAreas(readiness);
    if (readiness) return askReadiness(readiness, readiness.officeEntry?.practice);
    dialog.innerHTML = '<p class="quick-kicker">练前快测</p>' +
      '<h2 id="pre-question">' + QUESTION + '</h2>' +
      (micro ? '<p>选一个分数，跟看山做 60 秒舒展。</p>' : '<p>选一个分数，马上开始跟练。</p>') +
      markup('pre') +
      '<p class="quick-safety" role="status" hidden>' + SAFETY + '</p>' +
      '<div class="quick-actions"><button type="button" class="button quick-start primary">开始跟练</button>' +
      '<button type="button" class="button quick-cancel">先休息</button></div>';
    const warning = dialog.querySelector('.quick-safety');
    const start = dialog.querySelector('.quick-start');
    const cancel = dialog.querySelector('.quick-cancel');
    start.disabled = true;
    let selected;
    function showWarning(score) {
      selected = score;
      start.disabled = false;
      warning.hidden = score < 7;
      start.textContent = score >= 7 ? '轻柔开始' : '开始跟练';
      start.classList.toggle('primary', score < 7);
      cancel.classList.toggle('primary', score >= 7);
    }
    const control = bindScore(dialog.querySelector('.quick-score'), score => {
      if (score < 7) resolve(score);
      else showWarning(score);
    }, showWarning);
    start.addEventListener('click', () => {
      if (selected >= 7) resolve(selected);
      else control.confirm();
    });
    cancel.addEventListener('click', () => resolve(null));
    dialog.showModal();
    control.focus();
    return true;
  }

  function askOfficeAreas(readiness) {
    dialog.dataset.assessment = 'office-areas';
    const cards = ['eyes','legs','waist','shoulder'].map(id => officePractices.find(item => item.id === id));
    dialog.innerHTML = `
      <button type="button" class="dialog-close" aria-label="关闭快练选择">×</button>
      <p class="quick-kicker">60 秒工位快练</p>
      <h2 id="pre-question">现在，哪里最不舒服？</h2>
      <div class="office-area-options">
        ${cards.map(card => `
          <button type="button" class="office-area" data-office-area="${card.id}">
            <span class="office-area-copy"><strong>${card.label}</strong><span>${card.name}</span></span>
            <span class="office-area-art" aria-hidden="true"><canvas></canvas></span>
            <svg class="icon" aria-hidden="true"><use href="#i-arrow"/></svg>
          </button>`).join('')}
      </div>`;
    const close = dialog.querySelector('.dialog-close');
    close.addEventListener('click', () => resolve(null));
    const previews = cards.map(practice => {
      const button = dialog.querySelector('[data-office-area="' + practice.id + '"]');
      button.addEventListener('click', () => askReadiness(readiness, practice));
      return {canvas:button.querySelector('canvas'), step:officeLesson(practice, 'seated').steps[1]};
    });
    if (!dialog.open) dialog.showModal();
    close.focus({preventScroll:true});
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastDraw = 0;
    function paint(time) {
      if (!dialog.open || dialog.dataset.assessment !== 'office-areas') return;
      if (!lastDraw || time - lastDraw >= 32) {
        lastDraw = time;
        for (const [index, {canvas, step}] of previews.entries()) {
          const elapsed = reducedMotion ? 2 : (time / 1000 + index * .65) % 5.2;
          if (step.motion === 'sideBend') {
            drawWaist(canvas, step, elapsed, true);
            continue;
          }
          const points = officePose(window.QimaiMotion, 'seatRest', step, elapsed, true);
          // A larger pose in the small illustration makes the area of movement legible.
          if (step.motion === 'gaze') points[0][0] += .075;
          if (step.motion === 'heels') {
            points[26][0] += .06;
            points[28][0] += .12;
            points[28][1] -= .055;
          }
          window.QimaiCompanion.draw(canvas, points, {}, {seated:true, preview:true, sticker:true, time});
        }
      }
      if (!reducedMotion) previewFrame = requestAnimationFrame(paint);
    }
    previewFrame = requestAnimationFrame(paint);
    return true;
  }

  function askReadiness(readiness, officePractice) {
    cancelAnimationFrame(previewFrame);
    const waist = officePractice?.id === 'waist';
    const preferSeated = waist || readiness.preferSeated;
    const scale = officePractice ? OFFICE_SCALE : DEFAULT_SCALE;
    dialog.dataset.assessment = 'posture';
    dialog.innerHTML = `
      <button type="button" class="dialog-close" aria-label="关闭练前快测" data-ready-close>×</button>
      <p class="quick-kicker">${officePractice ? '1 秒快测 · ' + officePractice.label : '练前快测'}</p>
      <h2 id="pre-question">${officePractice?.question ?? QUESTION}</h2>
      <p class="posture-intro">${officePractice ? '选个分数，跟看山做 60 秒「' + officePractice.name + '」。' : '选一个分数和练习姿势，跟看山做 60 秒舒展。'}</p>
      <form class="posture-check-in">
        ${markup('pre', scale)}
        <fieldset class="posture-choice" ${waist ? 'hidden' : ''}>
          <legend>练习姿势</legend>
          <div class="posture-options">
            <label>
              <input type="radio" name="posture" value="seated" ${preferSeated ? 'checked' : ''}>
              <svg class="icon" aria-hidden="true"><use href="#i-chair"/></svg><span>坐姿练习</span>
            </label>
            <label>
              <input type="radio" name="posture" value="standing">
              <svg class="icon" aria-hidden="true"><use href="#i-stand"/></svg><span>站姿练习</span>
            </label>
          </div>
        </fieldset>
        ${waist ? '<p class="waist-plan">坐姿转腰 · 坐姿侧屈 · 坐姿猫式拱背<br>每式 20 秒，坐稳后开始。感到疼痛请停止。</p>' : ''}
        <p class="quick-safety" role="status" hidden>${officePractice ? OFFICE_REST : SAFETY}</p>
        <div class="quick-actions">
          <button type="submit" class="button quick-start primary" disabled>开始跟练</button>
          <button type="button" class="button quick-cancel">先休息</button>
        </div>
        <details class="readiness-course" hidden>
          <summary>完整课程与动作演示</summary>
          <p data-course-seated hidden>一椅松风 · 约 5–6 分钟</p>
          <label data-course-standing hidden><span>站姿易筋经</span>
            <select name="courseLength" aria-label="站姿练习范围">
              <option value="basic">基础三势</option><option value="full">完整十二势</option>
            </select>
          </label>
          <div class="quick-actions">
            <button type="button" class="button" data-course-action="start" disabled>开始课程</button>
            <button type="button" class="button" data-course-action="demo" disabled>动作演示</button>
          </div>
        </details>
        ${officePractice ? '<button class="office-area-back" type="button">‹ 换个部位</button>' : ''}
      </form>`;
    const form = dialog.querySelector('form');
    const start = form.querySelector('.quick-start');
    const warning = form.querySelector('.quick-safety');
    const courses = form.querySelector('.readiness-course');
    const seatedCourse = form.querySelector('[data-course-seated]');
    const standingCourse = form.querySelector('[data-course-standing]');
    const courseActions = courses.querySelectorAll('[data-course-action]');
    let selectedScore = null;

    function currentPosture() {
      return waist ? 'seated' : form.elements.posture.value;
    }

    function refresh() {
      const mode = currentPosture();
      const ready = Number.isInteger(selectedScore) && Boolean(mode);
      const caution = selectedScore >= 7;
      start.disabled = !ready;
      start.textContent = caution ? '轻柔开始' : officePractice ? '开始 60 秒' : '开始跟练';
      warning.hidden = !caution;
      courses.hidden = !mode;
      seatedCourse.hidden = mode !== 'seated';
      standingCourse.hidden = mode !== 'standing';
      for (const button of courseActions) button.disabled = !ready;
    }

    function startSelected(micro, demo = false) {
      if (start.disabled) return;
      const mode = currentPosture();
      resolve(selectedScore, {mode, micro, demo, officePractice:micro ? officePractice : null,
        basic: mode === 'standing' && form.elements.courseLength.value === 'basic'});
    }

    function scoreChanged(score) {
      selectedScore = score;
      refresh();
    }

    const control = bindScore(form.querySelector('.quick-score'), scoreChanged, scoreChanged, scale);
    form.querySelector('.posture-choice').addEventListener('change', refresh);
    form.addEventListener('submit', event => {
      event.preventDefault();
      startSelected(true);
    });
    for (const button of courseActions) {
      button.addEventListener('click', () => startSelected(false, button.dataset.courseAction === 'demo'));
    }
    form.querySelector('.quick-cancel').addEventListener('click', () => resolve(null));
    form.querySelector('.office-area-back')?.addEventListener('click', () => askOfficeAreas(readiness));
    dialog.querySelector('[data-ready-close]').addEventListener('click', () => resolve(null));
    refresh();
    if (!dialog.open) dialog.showModal();
    control.focus();
    return true;
  }

  function clear() {
    reportVersion++;
    rom?.destroy();
    rom = null;
    resultHost.replaceChildren();
    resultHost.hidden = true;
  }

  function show({before, vitality, onScore, onMeasure, officePractice}) {
    clear();
    if (!Number.isInteger(before)) return;
    const version = reportVersion;
    const measure = officePractice?.measure ?? POST_LABEL;
    const neckLike = !officePractice || officePractice.id === 'shoulder';
    const postQuestion = neckLike ? POST_LABEL : (officePractice?.question ?? POST_LABEL);
    const scale = officePractice ? OFFICE_SCALE : DEFAULT_SCALE;
    resultHost.innerHTML = '<div class="quick-result-head"><p class="quick-kicker">练后快测</p>' +
      '<h2 id="post-question">' + postQuestion + '</h2><p class="quick-baseline">练前 <b>' +
      before + ' 分</b> · 用同一把刻度再选一次。</p></div>' + markup('post', scale) +
      '<p class="quick-change" role="status" hidden></p><p class="quick-safety" hidden>' + (officePractice ? OFFICE_REST : SAFETY) + '</p>' +
      '<p class="quick-vitality">正在计算本次气血养成积分…</p><div class="quick-rom"></div>';
    resultHost.hidden = false;
    const change = resultHost.querySelector('.quick-change');
    const warning = resultHost.querySelector('.quick-safety');
    let lastScore;
    function compare(after) {
      if (after === lastScore) return;
      lastScore = after;
      if (neckLike) {
        change.textContent = after < before
          ? '本次紧绷度 ' + before + ' → ' + after + '（即时舒缓）'
          : '本次紧绷度 ' + before + ' → ' + after;
      } else {
        const difference = before - after;
        const summary = difference > 0 ? '本次' + measure + '下降 ' + difference + ' 分' :
          difference < 0 ? '本次' + measure + '上升 ' + -difference + ' 分' : '本次' + measure + '持平';
        change.textContent = summary + '（' + before + ' → ' + after + '）';
      }
      change.hidden = false;
      warning.hidden = after < 7;
      onScore?.(after);
    }
    const slider = resultHost.querySelector('input');
    // Update the result on keyboard adjustment as well as a pointer gesture.
    bindScore(resultHost.querySelector('.quick-score'), compare, undefined, scale);
    slider.addEventListener('change', () => compare(slider.valueAsNumber));
    if (!officePractice || officePractice.id === 'shoulder') {
      rom = mountPracticeRom(resultHost.querySelector('.quick-rom'), {onMeasure});
    }
    Promise.resolve(vitality).catch(() => null).then(changeInPoints => {
      if (version !== reportVersion) return;
      const label = resultHost.querySelector('.quick-vitality');
      if (!Number.isFinite(changeInPoints)) {
        label.textContent = '本次气血养成积分暂不可用。';
        return;
      }
      const points = changeInPoints >= 0 ? '+' + changeInPoints : String(changeInPoints);
      label.textContent = '本次气血养成积分 ' + points + (changeInPoints === 0 ? ' · 跟练积分按日累计' : '');
    });
  }

  resultHost.closest('dialog').addEventListener('close', () => clear());
  return {ask, show, cancel: () => resolve(null)};
}
