const median = values => {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return (sorted[middle] + sorted[sorted.length - 1 - middle]) / 2;
};
const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const floors = [.02, 1, .01, .02, 1];
const degrees = (offset, height) => Math.atan2(offset, height) * 180 / Math.PI;
const upper = [0, 7, 8, 11, 12, 23, 24];
const full = [...upper, 25, 26, 27, 28];

function measure(points, aspect, standing, config) {
  const required = standing ? full : upper;
  const joints = required.map(index => points?.[index]);
  if (!(aspect > 0) || !joints.every(point => point &&
    [point.x, point.y, point.z, point.visibility, point.presence].every(Number.isFinite) &&
    point.visibility >= config.visibility && point.presence >= config.landmarkPresence)) return null;
  const midpoint = (index, axis) => (points[index][axis] + points[index + 1][axis]) / 2;
  const width = Math.hypot(points[11].x - points[12].x, (points[11].y - points[12].y) / aspect);
  if (!width) return null;
  const head = (points[0].z + midpoint(7, 'z')) / 2;
  const components = [
    (midpoint(11, 'z') - head) / width,
    degrees(midpoint(23, 'z') - midpoint(11, 'z'), (midpoint(23, 'y') - midpoint(11, 'y')) / aspect),
    (points[11].y - points[12].y) / aspect / width,
    (midpoint(11, 'x') - midpoint(23, 'x')) / width
  ];
  if (standing) {
    const angles = [23, 24, 25, 26].map(index => {
      const top = points[index], bottom = points[index + 2];
      return degrees(Math.hypot(bottom.x - top.x, bottom.z - top.z), (bottom.y - top.y) / aspect);
    });
    components.push(mean(angles));
  }
  return { components, width, visibility: median(joints.map(point => point.visibility)) };
}

function measureShoulders(points, aspect, config) {
  const shoulders = [points?.[11], points?.[12]];
  if (!(aspect > 0) || !shoulders.every(point => point &&
    [point.x, point.y, point.z, point.visibility].every(Number.isFinite) &&
    point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1 &&
    point.visibility >= .5 &&
    (point.presence === undefined || Number.isFinite(point.presence) && point.presence >= config.landmarkPresence))) return null;

  const [left, right] = shoulders;
  const dy = (left.y - right.y) / aspect;
  const width = Math.hypot(left.x - right.x, dy);
  if (width < .12) return null;
  return { components: [dy / width, (left.z - right.z) / width] };
}

export function createPLI(mode, config) {
  const shouldersOnly = mode === 'waist';
  const minimumScales = shouldersOnly ? [.01, .02] : floors;
  const frames = [];
  let slots = 0, elapsed = 0, latest = null;
  return {
    observe(points, aspect, timestamp) {
      latest = { points, aspect, timestamp };
    },
    clearFrame() { latest = null; },
    advance(milliseconds, now) {
      elapsed += milliseconds;
      const due = Math.floor((elapsed + 1e-6) / 500);
      if (due <= slots) return;
      slots = due;
      if (latest && now - latest.timestamp < 500) {
        const frame = shouldersOnly
          ? measureShoulders(latest.points, latest.aspect, config)
          : measure(latest.points, latest.aspect, mode === 'standing', config);
        if (frame) frames.push({ ...frame, slot: slots });
      }
      latest = null;
    },
    coverage() { return { valid: frames.length, slots }; },
    result() {
      if (frames.length < 10 || frames.length / slots < .4) return null;
      if (!shouldersOnly && (median(frames.map(frame => frame.visibility)) < .5 ||
          median(frames.map(frame => frame.width)) + Number.EPSILON < .2)) return null;
      const baseline = frames.slice(0, 5);
      const scales = baseline[0].components.map((_, index) => {
        const values = baseline.map(frame => frame.components[index]);
        const center = median(values);
        const mad = median(values.map(value => Math.abs(value - center)));
        return { center, scale: Math.max(minimumScales[index], 1.4826 * mad) };
      });
      const raw = frames.map(frame => {
        const distances = frame.components.map((value, index) =>
          Math.abs(value - scales[index].center) / scales[index].scale);
        return Math.max(0, Math.min(100, 100 - 20 * mean(distances)));
      });
      const scores = raw.map((_, index) => median(raw.slice(Math.max(0, index - 4), index + 1)));
      const first = scores.slice(0, 5), start = median(first), delta = median(scores.slice(-5)) - start;
      const average = mean(first);
      const sd = Math.sqrt(mean(first.map(value => (value - average) ** 2)));
      const magnitude = Math.abs(delta);
      const grade = magnitude < 3 ? '几乎没变' : magnitude < 8 ? '一点' : '明显';
      return { slots, start, sd, delta, grade, shouldersOnly, series: frames.map((frame, index) => [frame.slot, scores[index]]) };
    }
  };
}

export function renderTrainingChange(container, { pli, cameraUsed, before, after, shoulderCoverage }) {
  if (pli) return renderPLI(container, pli);
  let reason = cameraUsed ? '本次有效画面不足，无法生成动作曲线。' : '本次未开启摄像头，没有动作曲线。';
  if (cameraUsed && shoulderCoverage) {
    const { valid, slots } = shoulderCoverage;
    reason = `有效肩线采样 ${valid}/${slots}。生成曲线需至少 10 个有效样本，且占比达到 40%。请让双肩持续清楚入镜。`;
  }
  if (!Number.isInteger(before) || !Number.isInteger(after)) {
    container.textContent = reason + (Number.isInteger(before) ? '返回练习结果，完成练后快测，就能对比两次自评分数。' : '');
    return;
  }
  // Only the two self-reported endpoints are known. Keep them distinct from sensor data.
  const y = score => 122 - score * 10;
  const delta = after - before;
  const change = delta === 0 ? '持平' : (delta < 0 ? '下降 ' : '上升 ') + Math.abs(delta) + ' 分';
  container.innerHTML = `<header><strong>练前与练后自评</strong><span>${change}</span></header>
    <svg viewBox="0 0 360 154" role="img" aria-label="练前自评 ${before} 分，练后自评 ${after} 分，满分 10 分">
      ${[0, 5, 10].map(score => `<path d="M32 ${y(score)}h312" stroke="currentColor" opacity=".12"/><text x="25" y="${y(score)+4}" text-anchor="end">${score}</text>`).join('')}
      <path d="M74 ${y(before)} L302 ${y(after)}" stroke="#157663" stroke-width="2.5"/>
      ${[[74, before, '练前'], [302, after, '练后']].map(([x, score, label]) =>
        `<circle cx="${x}" cy="${y(score)}" r="5" fill="#157663"/>
         <text x="${x}" y="${y(score)-10}" text-anchor="middle">${score} 分</text>
         <text x="${x}" y="146" text-anchor="middle">${label}</text>`).join('')}
    </svg>
    <small>${reason}图中两点来自你的练前、练后快测。</small>`;
}

export function renderPLI(container, result) {
  if (!result) {
    container.textContent = '这次没看清，把镜头抬高一点，再来一次';
    return;
  }
  const { slots, start, sd, delta, grade, series, shouldersOnly } = result;
  const horizontal = slot => 32 + 312 * slot / slots;
  const vertical = score => 130 - 1.16 * score;
  const top = vertical(Math.min(100, start + sd));
  const bottom = vertical(Math.max(0, start - sd));
  const path = series.map(([slot, score], index) => {
    const connected = series[index - 1]?.[0] === slot - 1;
    return `${connected ? 'L' : 'M'}${horizontal(slot).toFixed(2)} ${vertical(score).toFixed(2)}h0`;
  }).join(' ');
  const direction = delta > 0 ? '更接近' : '更偏离';
  const summary = grade === '几乎没变' ? grade : grade === '一点' ? `比开始时${direction}基线一点` : `比开始时明显${direction}基线`;
  const ticks = [0, 50, 100].map(score => `<path d="M32 ${vertical(score)}h312" stroke="currentColor" opacity=".12"/><text x="25" y="${vertical(score) + 4}" text-anchor="end">${score}</text>`).join('');
  container.innerHTML = `<header><strong>${shouldersOnly ? '肩线变化曲线 · PLI' : '立线变化曲线 · PLI'}</strong><span>首尾变化 ${delta > 0 ? '+' : ''}${delta.toFixed(1)}</span></header>
    <div>${summary}</div>
    <small>起始 ${start.toFixed(1)}　结束 ${(start + delta).toFixed(1)}</small>
    <svg viewBox="0 0 360 155" role="img" aria-label="立线随时间变化，开始 ${start.toFixed(1)}，结束 ${(start + delta).toFixed(1)}">
      ${ticks}<rect x="32" y="${top}" width="312" height="${bottom - top}" fill="#60b293" opacity=".24"/>
      <path d="M32 ${vertical(start)}h312" stroke="#598b7d" stroke-dasharray="4 4"/>
      <path d="${path}" fill="none" stroke="#157663" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"/>
      <text x="32" y="148">开始</text><text x="344" y="148" text-anchor="end">${slots / 2} 秒</text>
    </svg>
    <small>虚线为个人起始值，浅色带为起始波动（±1 SD，${sd.toFixed(1)} 分）。断线表示缺帧。</small>
    <small>${shouldersOnly ? `有效肩线采样 ${series.length}/${slots}。反映双肩相对起始姿势的变化。` : '只和本次开始时的自己比较。'}动作也会影响曲线，请在相同静态姿势下看首尾变化。</small>`;
}
