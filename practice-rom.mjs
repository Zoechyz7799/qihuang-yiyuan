const SIDES = ['left', 'right'];
const SAMPLE_MS = 5000;
const VISIBILITY_MIN = .55;
const DEG = 180 / Math.PI;
const DIR_LEFT = 1;
const DIR_RIGHT = -1;

function point(landmarks, index, aspect) {
  const value = landmarks?.[index];
  if (!value || !Number.isFinite(value.x) || !Number.isFinite(value.y) ||
      value.x <= .015 || value.x >= .985 || value.y <= .015 || value.y >= .985 ||
      (Number.isFinite(value.visibility) && value.visibility < VISIBILITY_MIN) ||
      (Number.isFinite(value.presence) && value.presence < VISIBILITY_MIN)) return null;
  return { x: value.x * aspect, y: value.y, z: value.z };
}

const vector = (from, to) => ({ x: to.x - from.x, y: to.y - from.y });
const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const norm = v => Math.hypot(v.x, v.y);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const unit = v => ({ x: v.x / norm(v), y: v.y / norm(v) });

/** Single-frame, camera-plane estimates using normalized MediaPipe pose landmarks. */
export function estimateRomFrame(landmarks, aspect = 1) {
  const empty = { neck: null, left: null, right: null };
  if (!Number.isFinite(aspect) || aspect <= 0) return empty;
  const p = index => point(landmarks, index, aspect);
  const leftShoulder = p(11), rightShoulder = p(12);
  const leftHip = p(23), rightHip = p(24);
  if (!leftShoulder || !rightShoulder || !leftHip || !rightHip) return empty;

  const shoulders = vector(rightShoulder, leftShoulder);
  const torso = vector(middle(leftShoulder, rightShoulder), middle(leftHip, rightHip));
  const shoulderWidth = norm(shoulders);
  if (shoulderWidth < .10 || torso.y < .10 || Math.abs(shoulders.y) > shoulderWidth * .38 ||
      Math.abs(torso.x) > torso.y * .26 ||
      (Number.isFinite(leftShoulder.z) && Number.isFinite(rightShoulder.z) &&
       Math.abs(leftShoulder.z - rightShoulder.z) * aspect > shoulderWidth * .42)) return empty;

  const sideAxis = unit(shoulders);
  const vertical = { x: -sideAxis.y, y: sideAxis.x };
  const down = vertical.y > 0 ? vertical : { x: -vertical.x, y: -vertical.y };
  function shoulderAngle(shoulder, elbow, side) {
    if (!elbow) return null;
    const arm = vector(shoulder, elbow);
    if (norm(arm) < .085 || dot(arm, sideAxis) * side < -norm(arm) * .18) return null;
    if (Number.isFinite(elbow.z) && Number.isFinite(shoulder.z) &&
        Math.abs(elbow.z - shoulder.z) * aspect > norm(arm) * .65) return null;
    return Math.atan2(Math.abs(cross(torso, arm)), dot(torso, arm)) * DEG;
  }

  let neck = null;
  const leftEar = p(7), rightEar = p(8);
  if (leftEar && rightEar) {
    const ears = vector(rightEar, leftEar);
    const faceWidth = norm(ears);
    if (faceWidth >= shoulderWidth * .23 && dot(ears, sideAxis) > faceWidth * .48 &&
        (!Number.isFinite(leftEar.z) || !Number.isFinite(rightEar.z) ||
         Math.abs(leftEar.z - rightEar.z) * aspect <= faceWidth * .55)) {
      // The angle is positive when the anatomical left ear drops relative to the left shoulder.
      neck = Math.atan2(dot(ears, down), dot(ears, sideAxis)) * DEG;
    }
  }
  return {
    neck,
    left: shoulderAngle(leftShoulder, p(13), DIR_LEFT),
    right: shoulderAngle(rightShoulder, p(14), DIR_RIGHT),
  };
}

function robustPeak(samples) {
  if (samples.length < 5) return null;
  const values = [...samples].sort((a, b) => a - b);
  return Math.round(values[Math.floor((values.length - 1) * .85)] / 5) * 5;
}

function measureAngles(movement, frames) {
  if (movement === 'neck') {
    const readings = frames.map(frame => frame.neck).filter(Number.isFinite);
    const left = robustPeak(readings.filter(value => value >= 5));
    const right = robustPeak(readings.filter(value => value <= -5).map(Math.abs));
    return { left, right };
  }
  return Object.fromEntries(SIDES.map(side => [
    side, robustPeak(frames.map(frame => frame[side]).filter(value => Number.isFinite(value) && value >= 10)),
  ]));
}

const SOURCE_URL = 'https://cdn-links.lww.com/permalink/prsgo/b/prsgo_8_6_2020_04_17_hendriks_gox-d-20-00155r2_sdc1.pdf';
const words = {
  open: ['测一下肩颈角度', 'Measure a neck or shoulder angle'],
  time: ['选做 · 单项 5 秒', 'Optional · 5 seconds per move'],
  choose: ['选择测量动作', 'Choose a movement'],
  neck: ['颈椎侧屈', 'Neck side bend'],
  shoulder: ['肩关节外展', 'Shoulder abduction'],
  neckGuide: ['正对镜头，保持双肩平稳。选一侧，让耳朵慢慢向同侧肩靠，停在舒适的位置。', 'Face the camera and keep both shoulders level. Slowly bring one ear toward the shoulder on that side and stop where comfortable.'],
  shoulderGuide: ['正对镜头，手臂从身侧慢慢侧举，停在舒适的位置。另一侧可再测一次。', 'Face the camera. Slowly lift one arm out to the side and stop where comfortable. Repeat the test for the other side.'],
  position: ['把头、双肩、手肘和髋部纳入画面。动作轻缓，疼痛或头晕时立刻停止。', 'Keep your head, shoulders, elbows and hips in view. Move gently and stop if you feel pain or dizziness.'],
  estimate: ['单摄像头二维估计，会受镜头角度及遮挡影响，仅供个人练习记录。参考区间用于查阅，动作以舒服为准。', 'This 2D estimate is affected by the camera angle and obstructions. It is for personal practice logging. Use the reference ranges for context and move only as far as comfortable.'],
  privacy: ['摄像头仅在测量时使用，画面在本机处理，不显示、不保存。', 'The camera is used only for the check. Video is processed on this device and isn’t displayed or saved.'],
  source: ['AAOS 参考区间 · 研究附表', 'AAOS reference ranges · study appendix'],
  start: ['开启摄像头并测 5 秒', 'Turn on camera and measure for 5 seconds'],
  again: ['再测一次', 'Measure again'],
  stop: ['停止并关闭摄像头', 'Stop and turn off camera'],
  opening: ['正在准备摄像头和动作识别…', 'Preparing the camera and pose detection…'],
  measuring: ['测量中，缓慢完成所选动作', 'Measuring. Perform the selected movement slowly.'],
  align: ['测量中，请正对镜头并让上半身完整入镜', 'Measuring. Face the camera and keep your upper body in view.'],
  done: ['测量结束，摄像头已关闭。', 'Check complete. The camera is off.'],
  empty: ['未取得稳定角度。请确认光线充足、正对镜头，并在舒适位置停留片刻后再试。', 'A stable angle wasn’t detected. Try again with good lighting, face the camera and briefly hold a comfortable position.'],
  cancelled: ['已停止测量。', 'Measurement stopped.'],
  blocked: ['未获得摄像头权限。可在浏览器设置中允许摄像头后重试。', 'Camera permission was not granted. Allow camera access in your browser settings and try again.'],
  unavailable: ['当前无法使用摄像头。请检查设备与浏览器的摄像头权限。', 'Camera unavailable. Check the device and your browser’s camera permissions.'],
  tracker: ['动作识别未能启动，请稍后再试。', 'Pose detection could not start. Try again later.'],
  left: ['左侧', 'Left'],
  right: ['右侧', 'Right'],
  noReading: ['未取得', 'No reading'],
  about: ['约', 'About '],
};

/** Mount an optional camera check without coupling it to exercise completion. */
export function mountPracticeRom(host, { onMeasure, language = 'zh-CN', tracker } = {}) {
  const lang = String(typeof language === 'function' ? language() : language);
  const en = lang.toLowerCase().startsWith('en');
  const t = key => words[key][en ? 1 : 0];
  const detectorProvider = tracker ?? globalThis.QimaiTracker;
  const section = document.createElement('details');
  section.className = 'practice-rom';
  section.lang = en ? 'en' : 'zh-CN';
  section.innerHTML = `
    <summary><strong>${t('open')}</strong><small>${t('time')}</small></summary>
    <div class="practice-rom-body">
      <div class="practice-rom-modes" role="group" aria-label="${t('choose')}">
        <button type="button" data-rom-mode="neck" aria-pressed="true">${t('neck')}</button>
        <button type="button" data-rom-mode="shoulder" aria-pressed="false">${t('shoulder')}</button>
      </div>
      <p data-rom-guide></p>
      <p class="practice-rom-note">${t('position')}</p>
      <p class="practice-rom-note">${t('privacy')}</p>
      <div class="practice-rom-controls">
        <button type="button" class="button primary" data-rom-start>${t('start')}</button>
        <button type="button" class="button" data-rom-stop hidden>${t('stop')}</button>
        <span data-rom-seconds aria-hidden="true" hidden></span>
      </div>
      <p class="practice-rom-status" role="status" data-rom-status hidden></p>
      <dl class="practice-rom-readings" data-rom-readings hidden></dl>
      <p class="practice-rom-note">${t('estimate')}</p>
      <div class="practice-rom-reference">
        <a href="${SOURCE_URL}" target="_blank" rel="noopener noreferrer">${t('source')}</a>
        <p>${t('neck')} 0°–45° · ${t('shoulder')} 0°–180°</p>
      </div>
    </div>`;
  host.append(section);
  const find = selector => section.querySelector(selector);
  const buttons = [...section.querySelectorAll('[data-rom-mode]')];
  const guide = find('[data-rom-guide]');
  const startButton = find('[data-rom-start]');
  const stopButton = find('[data-rom-stop]');
  const secondsNode = find('[data-rom-seconds]');
  const status = find('[data-rom-status]');
  const readings = find('[data-rom-readings]');
  const parentDialog = host.closest('dialog');
  let movement = 'neck';
  let run;
  let destroyed = false;

  function showStatus(key) {
    const message = key ? t(key) : '';
    if (status.textContent !== message) status.textContent = message;
    status.hidden = !message;
  }

  function showMovement(next) {
    movement = next;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.romMode === movement));
    guide.textContent = t(movement + 'Guide');
    startButton.textContent = t('start');
    readings.replaceChildren();
    readings.hidden = true;
    showStatus('');
  }

  function active(current) {
    return run === current && !destroyed;
  }

  function releaseDetector(current) {
    if (current.inFlight || !current.detector) return;
    const detector = current.detector;
    current.detector = null;
    detector.close?.();
  }

  function stop(current, message) {
    if (!active(current)) return;
    run = null;
    clearTimeout(current.setupTimer);
    clearTimeout(current.endTimer);
    cancelAnimationFrame(current.raf);
    current.stream?.getTracks().forEach(track => track.stop());
    current.notice?.remove();
    current.video.srcObject = null;
    current.video.remove();
    releaseDetector(current);
    startButton.hidden = false;
    startButton.textContent = t('again');
    stopButton.hidden = secondsNode.hidden = true;
    for (const button of buttons) button.disabled = false;
    showStatus(message);
  }

  function finish(current) {
    if (!active(current)) return;
    const angles = measureAngles(current.movement, current.frames);
    const hasReading = SIDES.some(side => angles[side] !== null);
    stop(current, hasReading ? 'done' : 'empty');
    if (!hasReading) return;
    readings.innerHTML = SIDES.map(side => `
      <div><dt>${t(side)}</dt><dd>${angles[side] === null ? t('noReading') : t('about') + angles[side] + '°'}</dd></div>
    `).join('');
    readings.hidden = false;
    onMeasure?.({ movement: current.movement, ...angles });
  }

  async function sample(current, now) {
    if (!active(current)) return;
    const remaining = current.endsAt - now;
    if (remaining <= 0) { finish(current); return; }
    secondsNode.textContent = String(Math.ceil(remaining / 1000)) + 's';
    const { video, detector } = current;
    if (video.readyState >= 2 && video.videoWidth && video.videoHeight &&
        video.currentTime !== current.lastFrame && now >= current.nextFrame) {
      current.lastFrame = video.currentTime;
      current.nextFrame = now + Math.max(detector.intervalMs ?? 80, 65);
      current.inFlight = true;
      try {
        const result = await detector.detectForVideo(video, now);
        if (!active(current)) return;
        const frame = estimateRomFrame(result.landmarks?.[0], video.videoWidth / video.videoHeight);
        current.frames.push(frame);
        const found = current.movement === 'neck' ? frame.neck !== null : frame.left !== null || frame.right !== null;
        showStatus(found ? 'measuring' : 'align');
      } catch {
        if (active(current)) stop(current, 'tracker');
      } finally {
        current.inFlight = false;
        if (!active(current)) releaseDetector(current);
      }
    }
    if (active(current)) current.raf = requestAnimationFrame(next => sample(current, next));
  }

  async function startMeasurement() {
    if (run || destroyed) return;
    if (!navigator.mediaDevices?.getUserMedia) { showStatus('unavailable'); return; }
    if (!detectorProvider?.create) { showStatus('tracker'); return; }

    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.className = 'practice-rom-camera';
    video.setAttribute('aria-hidden', 'true');
    section.append(video);

    const current = { movement, video, frames: [], lastFrame: -1, nextFrame: 0 };
    run = current;
    current.notice = window.QimaiCameraAccess.notice(guide);
    readings.replaceChildren();
    readings.hidden = startButton.hidden = true;
    stopButton.hidden = false;
    for (const button of buttons) button.disabled = true;
    showStatus('opening');
    stopButton.focus({ preventScroll: true });

    try {
      current.setupTimer = setTimeout(() => stop(current, 'tracker'), 30000);
      current.detector = await detectorProvider.create();
      clearTimeout(current.setupTimer);
      if (!active(current)) { releaseDetector(current); return; }
    } catch {
      stop(current, 'tracker');
      return;
    }

    try {
      const acquired = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      if (!active(current)) {
        acquired.getTracks().forEach(track => track.stop());
        return;
      }
      current.stream = acquired;
      current.setupTimer = setTimeout(() => stop(current, 'unavailable'), 8000);
      video.srcObject = acquired;
      await video.play();
      clearTimeout(current.setupTimer);
      if (!active(current)) return;
      secondsNode.hidden = false;
      secondsNode.textContent = '5s';
      showStatus('measuring');
      current.endsAt = performance.now() + SAMPLE_MS;
      current.endTimer = setTimeout(() => finish(current), SAMPLE_MS);
      current.raf = requestAnimationFrame(now => sample(current, now));
    } catch (error) {
      stop(current, ['NotAllowedError', 'PermissionDeniedError', 'SecurityError'].includes(error?.name)
        ? 'blocked' : 'unavailable');
    }
  }

  const cancel = () => { if (run) stop(run, 'cancelled'); };
  const onVisibility = () => { if (document.hidden) cancel(); };
  const onDisclosure = () => { if (!section.open) cancel(); };
  for (const button of buttons) button.addEventListener('click', () => showMovement(button.dataset.romMode));
  startButton.addEventListener('click', startMeasurement);
  stopButton.addEventListener('click', () => {
    cancel();
    startButton.focus({ preventScroll: true });
  });
  section.addEventListener('toggle', onDisclosure);
  parentDialog?.addEventListener('close', cancel);
  window.addEventListener('pagehide', cancel);
  document.addEventListener('visibilitychange', onVisibility);
  showMovement(movement);

  return {
    destroy() {
      cancel();
      destroyed = true;
      parentDialog?.removeEventListener('close', cancel);
      window.removeEventListener('pagehide', cancel);
      document.removeEventListener('visibilitychange', onVisibility);
      section.remove();
    },
  };
}
