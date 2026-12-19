const turnCues = [
  '换左边，轻轻转。',
  '向右，转一点就好。',
  '再向左，慢慢来。',
];
const sideCues = [
  '换左边，侧腰轻轻伸展。',
  '这次往右，轻轻伸。',
  '最后向左，伸到舒服就好。',
];
const catCues = [
  '轻轻吸气。',
  '慢慢呼气，让背拱起来。',
  '吸气，胸口轻轻打开。',
  '呼气，背再轻轻拱起。',
  '再轻轻吸气。',
];

export function waistGuide(step, elapsed) {
  const start = step.motion === 'twist' ? 3 : 1;
  const finish = step.seconds - (step.motion === 'cat' ? 3 : 1);
  const neutral = '自然坐稳 · 双脚踩实';

  if (elapsed < start) {
    const introduction = step.motion === 'twist' ? '坐稳就好，双脚踩实。'
      : step.motion === 'sideBend' ? '一手扶稳，另一手轻轻抬起。' : null;
    return {amount:0, cue:neutral, voice:introduction};
  }
  if (elapsed >= finish) {
    return {amount:0, cue:neutral, voice:step.motion === 'cat' ? '慢慢坐稳，歇一下。' : null};
  }

  const cycle = (elapsed - start) * 4 / (finish - start);
  const turn = Math.floor(cycle);
  const phase = cycle % 1;
  const side = turn % 2 === 0 ? 1 : -1;
  const amount = side * Math.sin(phase * Math.PI) ** 2;
  if (step.motion === 'cat') {
    const breath = Math.floor(cycle + .5);
    return {amount, cue:breath % 2 === 0 ? '吸气 · 抬头展胸' : '呼气 · 拱背收腹',
      voice:catCues[breath]};
  }

  const direction = side > 0 ? '向右' : '向左';
  const action = step.motion === 'twist' ? '轻转' : '侧屈';
  const outward = phase < .53;
  const cues = step.motion === 'twist' ? turnCues : sideCues;
  let voice = null;
  if (outward && turn > 0) voice = cues[turn - 1];
  if (!outward && turn === 0 && step.motion === 'twist') voice = '慢慢回正。';
  return {amount, cue:outward ? direction + action : '慢慢回正', voice};
}

export function drawWaist(canvas, step, elapsed, preview = false) {
  const {width,height} = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const density = Math.min(2,devicePixelRatio || 1);
  if (canvas.width !== Math.round(width*density)) canvas.width = Math.round(width*density);
  if (canvas.height !== Math.round(height*density)) canvas.height = Math.round(height*density);
  const pen = canvas.getContext('2d');
  pen.setTransform(density,0,0,density,0,0);
  pen.clearRect(0,0,width,height);
  const scale = Math.min(width/292,(height-(preview ? 0 : 108))/322);
  pen.translate(width/2,height/2 - 160*scale);
  pen.scale(scale,scale);
  pen.lineCap = pen.lineJoin = 'round';
  const ink = '#243e37', coat = '#548371', light = '#75a08b', skin = '#dda27a', wood = '#aa825c';
  const {amount} = waistGuide(step,elapsed);
  const profile = step.motion === 'cat';
  const turn = step.motion === 'twist' ? amount : 0;
  const lean = step.motion === 'sideBend' ? amount : 0;

  function stroke(color,weight,...points) {
    pen.beginPath();
    pen.moveTo(...points[0]);
    for (const point of points.slice(1)) pen.lineTo(...point);
    pen.lineWidth = weight;
    pen.strokeStyle = color;
    pen.stroke();
  }
  function ellipse(horizontal,vertical,radiusX,radiusY,color) {
    pen.beginPath();
    pen.ellipse(horizontal,vertical,radiusX,radiusY,0,0,2*Math.PI);
    pen.fillStyle = color;
    pen.fill();
  }
  function fill(path,color) {
    pen.fillStyle = color;
    pen.fill(new Path2D(path));
  }
  function head(horizontal,vertical,yaw,angle) {
    pen.save();
    pen.translate(horizontal,vertical);
    pen.rotate(angle);
    ellipse(0,-4,23,26,ink);
    ellipse(2*yaw,2,21,25,skin);
    ellipse(22*yaw,5,4,4,skin);
    fill('M-22 1 Q-26 -28 -4 -29 Q18 -32 23 -14 Q8 -6 -8 -15 L-15 1 Z',ink);
    for (const side of [-1,1]) {
      if (side*yaw<-.8) continue;
      const eye = 15*yaw+side*(8-Math.abs(yaw)*6);
      stroke(ink,2,[eye-2,2],[eye+1,2]);
    }
    stroke('#955540',1.6,[15*yaw-2,14],[15*yaw+3,14]);
    pen.restore();
  }

  ellipse(0,162,132,132,'#e5ebdc');
  ellipse(0,307,116,8,'#d9d8c8');
  const seat = profile ? -27 : 0;
  for (const side of [-1,1]) {
    stroke(wood,8,[seat+side*47,213],[seat+side*53,301]);
  }
  stroke(wood,14,[seat-62,211],[seat+62,211]);
  stroke(wood,8,[seat-58,209],[seat-65,105]);
  if (!profile) {
    stroke(wood,8,[58,209],[65,105]);
    stroke(wood,14,[-65,110],[65,110]);
  }
  for (const side of [-1,1]) {
    const knee = profile ? 44+side*10 : 52*side;
    const foot = knee+(profile?10:0);
    stroke(side<0?'#344e48':'#405f56',31,[seat+side*18,190],[knee,197],[foot,280]);
    stroke(ink,15,[foot,293],[foot+(profile?22:side*16),297]);
    stroke('#fffdf2',4,[foot-7,303],[foot+(profile?29:side*23),303]);
  }

  if (profile) {
    const curl = Math.max(0,-amount);
    const shoulder = -27 - amount*9;
    const level = 102 - amount*6 + curl*7;
    const crown = shoulder+9-amount*15;
    const chin = level-37+curl*12;
    stroke(skin,19,[shoulder,level],[crown,chin+12]);
    const curve = -62+amount*23;
    fill(`M-56 197 Q${curve} 113 ${shoulder-19} ${level-5}
      Q${shoulder+10} ${level-26} ${shoulder+26} ${level+4}
      Q${12+amount*19} 141 0 195 Q-19 202 -56 197Z`,coat);
    stroke('#b6cbb7',4,[-53,188],[-4,189]);
    head(crown,chin,1,-amount*.42);
    stroke(skin,13,[32,179],[52,181]);
    stroke(light,23,[shoulder,level+4],[shoulder+9,153],[30,176]);
    stroke('#c6d9bf',4,[24,164],[17,179]);
    pen.beginPath();
    pen.moveTo(-66,187);
    pen.quadraticCurveTo(curve-16,133,shoulder-25,level-10);
    pen.strokeStyle = '#b95a3c';
    pen.lineWidth = 3;
    pen.stroke();
    return;
  }

  pen.save();
  pen.translate(0,192);
  pen.rotate(lean*.26);
  pen.translate(0,-192);
  const offset = 9*turn;
  const span = 40-10*Math.abs(turn);
  stroke(skin,20,[offset,99],[offset,69]);
  fill(`M-39 199 L${offset-span} 101 Q${offset-span} 87 ${offset} 86
    Q${offset+span} 87 ${offset+span} 101 L39 199 Q0 204 -39 199Z`,coat);
  const seam = turn*26;
  stroke('#d8e3cb',3,[offset-13,88],[seam,104],[offset+13,88]);
  stroke('#c4d6c0',2,[seam,104],[seam*.6,187]);
  for (const level of [117,136,155]) {
    const center = seam*(1-(level-104)/210);
    stroke(ink,3,[center-5,level],[center+5,level]);
  }
  head(offset,56,turn*.83,0);
  for (const side of [-1,1]) {
    const shoulder = [offset+side*span,103];
    let elbow = [side*51+turn*12,149];
    let hand = [side*30+turn*24,149];
    if (step.motion === 'sideBend') {
      const raise = Math.max(0,-side*lean);
      const angle = raise*2.94;
      elbow = [shoulder[0]+side*48*Math.sin(angle),103+48*Math.cos(angle)];
      hand = [elbow[0]+side*44*Math.sin(angle*1.13),elbow[1]+44*Math.cos(angle*1.13)];
      if (side*lean>0) hand = [side*(52-20*Math.abs(lean)),193-12*Math.abs(lean)];
    }
    stroke(light,23,shoulder,elbow,hand);
    ellipse(...hand,9,10,skin);
  }
  pen.restore();
  stroke(ink,6,[-34,186],[34,186]);
  if (step.motion === 'twist') {
    const shift = turn*19;
    pen.beginPath();
    pen.ellipse(shift,146,78,23,0,.14,Math.PI-.14);
    pen.strokeStyle = '#b95a3c';
    pen.lineWidth = 3;
    pen.stroke();
    for (const side of [-1,1]) stroke('#b95a3c',3,[shift+side*66,151],[shift+side*77,149],[shift+side*75,159]);
  }
}
