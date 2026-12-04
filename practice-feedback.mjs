import { mountPracticeRom } from './practice-rom.mjs';

const QUESTION = '此刻肩颈有多紧绷？';
const SAFETY = '建议先休息。若选择继续，请做轻柔动作。僵硬明显、持续或伴疼痛时，可以咨询医生。';

function markup(prefix) {
  return '<div class="quick-score"><div class="quick-score-read" aria-hidden="true">' +
    '<span class="quick-score-face">😐</span><output>—</output><small>/ 10</small></div>' +
    '<input id="' + prefix + '-range" type="range" min="0" max="10" step="1" value="0" ' +
    'aria-labelledby="' + prefix + '-question" aria-describedby="' + prefix + '-scale">' +
    '<div class="quick-score-labels" id="' + prefix + '-scale"><span>0 · 完全放松</span><span>10 · 极度僵硬</span></div></div>';
}

function bindScore(root, onCommit, onPreview = () => {}) {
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
    slider.setAttribute('aria-valuetext', score + ' 分' + (score === 0 ? '，完全放松' : score === 10 ? '，极度僵硬' : ''));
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
  function resolve(score) {
    if (!pending) return;
    const {onStart,onCancel} = pending;
    pending = null;
    dialog.close();
    if (score === null) onCancel();
    else onStart(score);
  }
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    resolve(null);
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open && pending) resolve(null);
  });

  function ask({onStart, onCancel, micro = false}) {
    if (pending) return false;
    pending = {onStart,onCancel};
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

  function clear() {
    reportVersion++;
    rom?.destroy();
    rom = null;
    resultHost.replaceChildren();
    resultHost.hidden = true;
  }

  function show({before, vitality, onScore, onMeasure}) {
    clear();
    if (!Number.isInteger(before)) return;
    const version = reportVersion;
    resultHost.innerHTML = '<div class="quick-result-head"><p class="quick-kicker">练后快测</p>' +
      '<h2 id="post-question">' + QUESTION + '</h2><p class="quick-baseline">练前 <b>' +
      before + ' 分</b> · 用同一把刻度再选一次。</p></div>' + markup('post') +
      '<p class="quick-change" role="status" hidden></p><p class="quick-safety" hidden>' + SAFETY + '</p>' +
      '<p class="quick-vitality">正在计算本次气血养成积分…</p><div class="quick-rom"></div>';
    resultHost.hidden = false;
    const change = resultHost.querySelector('.quick-change');
    const warning = resultHost.querySelector('.quick-safety');
    let lastScore;
    function compare(after) {
      if (after === lastScore) return;
      lastScore = after;
      const difference = before - after;
      const summary = difference > 0 ? '本次肩颈紧绷度下降 ' + difference + ' 分' :
        difference < 0 ? '本次肩颈紧绷度上升 ' + -difference + ' 分' : '本次肩颈紧绷度持平';
      change.textContent = summary + '（' + before + ' → ' + after + '）';
      change.hidden = false;
      warning.hidden = after < 7;
      onScore?.(after);
    }
    const slider = resultHost.querySelector('input');
    // Update the result on keyboard adjustment as well as a pointer gesture.
    bindScore(resultHost.querySelector('.quick-score'), compare);
    slider.addEventListener('change', () => compare(slider.valueAsNumber));
    rom = mountPracticeRom(resultHost.querySelector('.quick-rom'), {onMeasure});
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
