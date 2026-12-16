const size = 320;
const sheetColumns = 8;
const frameDuration = 50;
const sceneIds = ['sunset', 'moon'];

// Each frame records the head center and tilt, neck line and edges, and hem line and edges.
// These points follow the original kanshan-sway.webp motion.
const landmarks = [
  [156, 78, 0, 175, 102, 213, 232, 99, 210],
  [146, 81, -0.015, 174, 96, 208, 234, 104, 203],
  [137, 84, -0.03, 173, 81, 195, 235, 58, 191],
  [127, 87, -0.045, 173, 65, 190, 237, 59, 190],
  [117, 89, -0.06, 172, 62, 185, 239, 61, 190],
  [108, 92, -0.075, 171, 56, 176, 240, 65, 191],
  [98, 95, -0.09, 170, 55, 176, 242, 68, 189],
  [98, 94, -0.087, 171, 55, 178, 242, 78, 186],
  [99, 94, -0.083, 172, 55, 178, 241, 78, 187],
  [99, 93, -0.08, 174, 56, 179, 241, 78, 187],
  [99, 92, -0.077, 175, 55, 178, 241, 78, 188],
  [100, 92, -0.073, 176, 55, 178, 240, 77, 188],
  [100, 91, -0.07, 177, 55, 179, 240, 77, 188],
  [100, 91, -0.073, 176, 55, 179, 240, 78, 188],
  [101, 91, -0.077, 175, 55, 178, 239, 76, 189],
  [101, 91, -0.08, 174, 55, 178, 239, 76, 189],
  [101, 90, -0.083, 172, 54, 177, 239, 75, 189],
  [102, 90, -0.087, 171, 54, 176, 238, 72, 189],
  [102, 90, -0.09, 170, 55, 177, 238, 72, 190],
  [102, 89, -0.107, 169, 56, 177, 238, 73, 190],
  [102, 88, -0.123, 169, 56, 178, 238, 73, 190],
  [102, 87, -0.14, 168, 59, 181, 239, 76, 191],
  [101, 86, -0.157, 167, 61, 182, 239, 77, 192],
  [101, 85, -0.173, 167, 64, 185, 239, 78, 194],
  [101, 84, -0.19, 166, 67, 188, 239, 66, 196],
  [109, 86, -0.178, 169, 70, 191, 241, 63, 196],
  [116, 88, -0.167, 171, 77, 197, 242, 60, 201],
  [124, 90, -0.155, 174, 80, 200, 244, 61, 201],
  [132, 92, -0.143, 176, 83, 203, 245, 62, 203],
  [139, 94, -0.132, 179, 92, 213, 247, 95, 210],
  [147, 96, -0.12, 181, 95, 216, 248, 97, 211],
  [150, 95, -0.1, 181, 99, 222, 247, 100, 214],
  [152, 93, -0.08, 182, 101, 225, 246, 102, 217],
  [155, 92, -0.06, 182, 102, 226, 245, 103, 217],
  [157, 91, -0.04, 182, 113, 208, 243, 113, 218],
  [160, 89, -0.02, 183, 113, 223, 242, 119, 218],
  [162, 88, 0, 183, 112, 223, 241, 120, 217],
  [163, 89, 0.018, 183, 109, 221, 241, 114, 216],
  [164, 90, 0.037, 183, 108, 221, 241, 112, 216],
  [165, 91, 0.055, 184, 107, 221, 241, 107, 216],
  [166, 92, 0.073, 184, 113, 222, 240, 107, 217],
  [167, 93, 0.092, 184, 118, 221, 240, 109, 217],
  [168, 94, 0.11, 184, 117, 221, 240, 108, 217],
  [167, 92, 0.095, 184, 108, 221, 240, 105, 217],
  [166, 91, 0.08, 184, 106, 221, 240, 105, 217],
  [166, 89, 0.065, 184, 116, 221, 241, 108, 217],
  [165, 87, 0.05, 183, 118, 221, 241, 111, 217],
  [164, 86, 0.035, 183, 113, 222, 241, 112, 216],
  [163, 84, 0.02, 183, 107, 221, 241, 106, 216],
  [163, 85, 0.018, 183, 107, 221, 241, 109, 216],
  [163, 85, 0.017, 182, 109, 221, 241, 111, 216],
  [163, 86, 0.015, 182, 111, 221, 242, 111, 216],
  [163, 87, 0.013, 182, 112, 221, 242, 112, 216],
  [163, 87, 0.012, 181, 112, 221, 242, 113, 216],
  [163, 88, 0.01, 181, 112, 221, 242, 113, 216],
  [162, 86, 0.008, 180, 112, 221, 240, 114, 217],
  [161, 85, 0.007, 179, 113, 221, 239, 114, 217],
  [160, 83, 0.005, 178, 113, 221, 237, 114, 218],
  [158, 81, 0.003, 177, 112, 221, 235, 113, 219],
  [157, 80, 0.002, 176, 112, 220, 234, 115, 220],
];

function drawRobe(ctx, neckY, neckLeft, neckRight, hemY, hemLeft, hemRight) {
  const center = (neckLeft + neckRight) / 2;
  const shoulder = neckY + 10;
  const cloth = ctx.createLinearGradient(hemLeft, shoulder, hemRight, hemY);
  cloth.addColorStop(0, '#427975');
  cloth.addColorStop(.42, '#7fa8a0');
  cloth.addColorStop(1, '#345c62');
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(neckLeft + 4, shoulder);
  ctx.quadraticCurveTo(center, shoulder + 20, neckRight - 4, shoulder - 1);
  ctx.quadraticCurveTo(hemRight + 4, (shoulder + hemY) / 2, hemRight - 4, hemY);
  ctx.quadraticCurveTo(center, hemY + 17, hemLeft + 4, hemY);
  ctx.quadraticCurveTo(hemLeft - 3, (shoulder + hemY) / 2, neckLeft + 4, shoulder);
  ctx.fill();

  ctx.strokeStyle = '#d5e3cd';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(neckLeft + 10, shoulder + 4);
  ctx.quadraticCurveTo(center - 8, shoulder + 19, center + 17, hemY - 5);
  ctx.moveTo(neckRight - 10, shoulder + 3);
  ctx.quadraticCurveTo(center + 12, shoulder + 21, center + 2, shoulder + 27);
  ctx.stroke();
}

function drawScarf(ctx, id, neckY, left, right, roll) {
  const width = right - left;
  const pink = id === 'ribbon';
  const fold = ctx.createLinearGradient(left, neckY, right, neckY + 18);
  fold.addColorStop(0, pink ? '#ad6d5e' : '#4a7166');
  fold.addColorStop(.46, pink ? '#e5ab93' : '#86b29a');
  fold.addColorStop(1, pink ? '#ad695a' : '#52786b');
  const knot = left + width * .69;
  const endY = neckY + Math.round(roll * 15) - 2;

  ctx.strokeStyle = fold;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(left + 6, neckY);
  ctx.bezierCurveTo(left + width * .34, neckY + 17, right - width * .21, endY + 17, right - 5, endY);
  ctx.stroke();

  ctx.fillStyle = fold;
  ctx.beginPath();
  ctx.moveTo(knot - 4, neckY + 5);
  ctx.quadraticCurveTo(knot + 2, neckY + 19, knot + 8, neckY + 34);
  ctx.lineTo(knot + 20, neckY + 28);
  ctx.quadraticCurveTo(knot + 11, neckY + 16, knot + 10, neckY + 2);
  ctx.fill();

  ctx.fillStyle = pink ? '#d49981' : '#7ea893';
  ctx.beginPath();
  ctx.ellipse(knot + 3, neckY + 7, 9, 7, -.28, 0, 2 * Math.PI);
  ctx.fill();
}

function drawHeadpiece(ctx, id, headX, headY, roll) {
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(roll);
  if (id === 'leaf') {
    ctx.translate(17, 6);
    ctx.rotate(.47);
    const leaf = ctx.createLinearGradient(-9, -27, 9, 0);
    leaf.addColorStop(0, '#a4bf83');
    leaf.addColorStop(1, '#527d61');
    ctx.fillStyle = leaf;
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.bezierCurveTo(-22, -5, -11, -20, 5, -30);
    ctx.bezierCurveTo(17, -15, 15, -2, 0, 3);
    ctx.fill();
    ctx.strokeStyle = '#d9e9b6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.quadraticCurveTo(3, -9, 5, -22);
    ctx.stroke();
    ctx.strokeStyle = '#608068';
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.quadraticCurveTo(-2, 7, -5, 11);
    ctx.stroke();
  } else {
    const gold = ctx.createLinearGradient(-25, -26, 28, 7);
    gold.addColorStop(0, '#c09950');
    gold.addColorStop(.47, '#f4d792');
    gold.addColorStop(1, '#a87635');
    ctx.fillStyle = gold;
    ctx.beginPath();
    ctx.moveTo(-24, 3);
    ctx.lineTo(-28, -18);
    ctx.lineTo(-12, -10);
    ctx.lineTo(0, -27);
    ctx.lineTo(12, -10);
    ctx.lineTo(28, -18);
    ctx.lineTo(24, 3);
    ctx.quadraticCurveTo(0, 9, -24, 3);
    ctx.fill();
    ctx.fillStyle = '#9f5a43';
    ctx.beginPath();
    ctx.ellipse(0, -6, 3.4, 4.5, 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.restore();
}

export function mountKanshanWardrobe(views, onReady) {
  const sheet = new Image();
  const buffer = document.createElement('canvas');
  buffer.width = buffer.height = size;
  const ctx = buffer.getContext('2d');
  const layers = views.map(view => ({
    view, original: view.querySelector('img'), dressed: view.querySelector('canvas'),
  }));
  let equipped = {};
  let frameRequest = 0;
  let previousFrame = -1;
  let ready = false;

  function paint(frame, costume) {
    const [headX, headY, roll, neckY, neckLeft, neckRight, hemY, hemLeft, hemRight] = landmarks[frame];
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(sheet, frame % sheetColumns * size, Math.floor(frame / sheetColumns) * size,
      size, size, 0, 0, size, size);
    ctx.lineJoin = ctx.lineCap = 'round';
    if (costume.body === 'robe') drawRobe(ctx, neckY, neckLeft, neckRight, hemY, hemLeft, hemRight);
    if (['scarf', 'ribbon'].includes(costume.neck)) drawScarf(ctx, costume.neck, neckY, neckLeft, neckRight, roll);
    if (['leaf', 'crown'].includes(costume.head)) drawHeadpiece(ctx, costume.head, headX, headY, roll);
  }

  function put(target) {
    const targetContext = target.getContext('2d');
    targetContext.clearRect(0, 0, target.width, target.height);
    targetContext.drawImage(buffer, 0, 0, target.width, target.height);
  }

  function tick(now) {
    frameRequest = 0;
    if (document.hidden || !ready || !layers.some(({dressed}) => !dressed.hidden)) return;
    const frame = Math.floor(now / frameDuration) % landmarks.length;
    if (frame !== previousFrame) {
      previousFrame = frame;
      paint(frame, equipped);
      for (const {dressed} of layers) {
        if (!dressed.hidden && dressed.getClientRects().length) put(dressed);
      }
    }
    frameRequest = requestAnimationFrame(tick);
  }

  function update(next = equipped) {
    equipped = next;
    const wearing = ready && (equipped.body || equipped.neck || equipped.head);
    const scene = sceneIds.includes(equipped.scene) ? equipped.scene : '';
    for (const {view, original, dressed} of layers) {
      view.dataset.scene = scene;
      dressed.hidden = !wearing;
      original.hidden = Boolean(wearing);
    }
    previousFrame = -1;
    if (wearing && !frameRequest && !document.hidden) frameRequest = requestAnimationFrame(tick);
  }

  function preview(target, costume) {
    if (!ready) return false;
    target.parentElement.dataset.scene = costume.scene || '';
    paint(0, costume);
    put(target);
    return true;
  }

  sheet.addEventListener('load', () => {
    ready = true;
    update();
    onReady();
  }, {once: true});
  sheet.decoding = 'async';
  sheet.src = new URL('assets/workbuddy/kanshan-wardrobe-frames.webp', import.meta.url).href;
  document.addEventListener('visibilitychange', () => update());
  return {update, preview};
}
