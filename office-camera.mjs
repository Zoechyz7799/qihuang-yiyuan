const mid = (a, b) => ({x:(a.x + b.x) / 2, y:(a.y + b.y) / 2});
const distance = (a, b, aspect) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);

const instructions = {
  shoulder:{
    frame:'请正对镜头，让双肩和双肘完整入镜。',
    rest:'双臂自然垂下，停一小会儿。',
    move:'轻轻向两侧展开双臂。',
    return:'已看到展臂，缓缓放下双臂。',
    success:'识别到一次展臂与放下。',
    threshold:.18,
    joints:[11,12,13,14]
  },
  legs:{
    frame:'请把镜头稍微侧一点，让双膝、脚跟和前脚掌入镜。',
    rest:'双脚平放，停一小会儿。',
    move:'前脚掌贴地，小幅提起脚跟。',
    return:'已看到提踵，缓缓放下脚跟。',
    success:'识别到一次提踵与落下。',
    threshold:.055,
    joints:[25,26,27,28,29,30,31,32]
  },
  twist:{
    frame:'正对镜头，让双肩和髋部入镜。',
    rest:'骨盆朝前，双肩放松，坐稳片刻。',
    move:'骨盆保持稳定，腰背轻轻向一侧转。',
    return:'已看到转动，缓缓回正。',
    success:'识别到一次转腰与回正。',
    threshold:.16, joints:[11,12,23,24]
  },
  sideBend:{
    frame:'让双肩和髋部完整入镜。',
    rest:'坐稳片刻，两侧坐骨贴住椅面。',
    move:'一手扶椅，另一手上伸，轻轻侧屈。',
    return:'已看到侧屈，慢慢回到中间。',
    success:'识别到一次侧屈与回正。',
    threshold:.08, joints:[11,12,23,24]
  },
  cat:{
    frame:'正对镜头，让头、双肩和髋部入镜。',
    rest:'双手扶大腿，先自然坐稳。',
    move:'吸气抬头展胸，呼气拱背收腹。',
    return:'已看到俯仰，缓缓舒展。',
    success:'识别到一次俯仰与回正。',
    threshold:.11, joints:[0,11,12,23,24]
  }
};

function shoulderFrame(p, visible) {
  if (![11,12,13,14].every(visible)) return null;
  const width = p[12].x - p[11].x;
  if (Math.abs(width) < .08) return null;
  return {values:[Math.min((p[11].x - p[13].x) / width, (p[14].x - p[12].x) / width)]};
}

function legFrame(p, visible, aspect) {
  if (![25,26,27,28,29,30,31,32].every(visible)) return null;
  const scale = (distance(p[25], p[27], aspect) + distance(p[26], p[28], aspect)) / 2;
  if (scale < .07) return null;
  return {values:[(p[31].y - p[29].y) / scale, (p[32].y - p[30].y) / scale],
    anchors:[p[31],p[32]], scale};
}

function waistFrame(points,visible,aspect,type) {
  if (!instructions[type].joints.every(visible)) return null;
  const shoulders = mid(points[11],points[12]);
  const hips = mid(points[23],points[24]);
  const height = hips.y - shoulders.y;
  if (height < .1) return null;
  if (type === 'sideBend') {
    return {values:[Math.atan2((shoulders.x - hips.x) * aspect,height)]};
  }
  if (type === 'cat') return {values:[(shoulders.y - points[0].y) / height]};
  if (![11,12,23,24].every(index=>Number.isFinite(points[index].z))) return null;
  const rotation = index => Math.atan2(points[index].z - points[index+1].z,
    Math.abs(points[index].x - points[index+1].x));
  return {values:[rotation(11) - rotation(23)]};
}

const readFrame = {
  shoulder:shoulderFrame,
  legs:legFrame,
  waist:waistFrame
};

export function createOfficeObserver(practice, isVisible) {
  if (!Object.hasOwn(readFrame,practice)) return null;
  let type = practice === 'waist' ? 'twist' : practice;
  let guide = instructions[type];
  const observed = new Set();
  let baseline, neutral, dwell, moved, lastValid, repetitions = 0, lastRecognition = -Infinity;

  function reset() {
    baseline = undefined;
    neutral = undefined;
    moved = false;
    dwell = undefined;
    lastValid = undefined;
    lastRecognition = -Infinity;
  }

  function feedback(code, message, tracking = true, offset = null) {
    const result = {code, message, tracking, ready:code === 'return' || code === 'recognized', joints:tracking ? [] : guide.joints};
    if (practice === 'waist') {
      result.offset = offset;
      result.threshold = guide.threshold;
    }
    return result;
  }

  function setMotion(motion) {
    if (practice !== 'waist' || type === motion) return;
    type = motion;
    guide = instructions[type];
    reset();
  }

  function update(landmarks, now, aspect = 1, moving = false) {
    const visible = index => isVisible(landmarks?.[index]);
    const frame = landmarks && readFrame[practice](landmarks, visible, aspect, type);
    if (!frame) {
      moved = false;
      dwell = undefined;
      neutral = undefined;
      if (lastValid !== undefined && now - lastValid > 650) reset();
      return feedback('outside', guide.frame, false);
    }
    lastValid = now;
    if (!baseline) {
      if (!neutral || frame.values.some((value, index) => Math.abs(value - neutral.values[index]) > guide.threshold * .45)) {
        neutral = {...frame, since:now};
      }
      if (now - neutral.since < 430) return feedback('neutral', guide.rest);
      baseline = frame;
    }
    if (!moving) {
      moved = false;
      dwell = undefined;
      return feedback('ready', '动作已入镜，跟随看山的节奏。');
    }
    if (frame.anchors?.some((point, index) => distance(point, baseline.anchors[index], aspect) > baseline.scale * .15)) {
      moved = false;
      dwell = undefined;
      return feedback('feet', '让前脚掌留在原处，按舒服的幅度练习。');
    }
    const offsets = frame.values.map((value, index) => value - baseline.values[index]);
    const amount = practice === 'waist' ? Math.abs(offsets[0]) : Math.min(...offsets);
    const reached = moved ? amount < guide.threshold * .48 : amount >= guide.threshold;
    if (reached) {
      dwell ??= now;
      if (now - dwell >= 135) {
        moved = !moved;
        dwell = undefined;
        if (!moved) {
          repetitions++;
          observed.add(type);
          lastRecognition = now;
        }
      }
    } else {
      dwell = undefined;
    }
    if (moved) return feedback('return', guide.return, true, amount);
    if (now - lastRecognition < 1100) return feedback('recognized', guide.success, true, amount);
    return feedback('move', guide.move, true, amount);
  }

  return {
    reset, setMotion, update,
    get frameHint() { return guide.frame; },
    get repetitions() { return repetitions; },
    get verified() { return observed.size === (practice === 'waist' ? 3 : 1); }
  };
}
