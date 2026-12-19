import { focusCreditsKey } from '../focus-timer.mjs';
import { todayInChina } from './season-calendar.mjs';
import { readVitalityProfile, vitalityProfileEvent, vitalityProfileKey } from './vitality-profile.mjs?v=checkin2';
import { readVitalityInputs, vitalityRecordPrefix } from './vitality-store.mjs?v=checkin2';
import { buildPracticeTrend } from './practice-trend-model.mjs';

const metrics = {
  vitality: {name: ['气血养成值','Vitality points'], lines: [['vitality','#38624e']]},
  seconds: {name: ['练习时长','Active time'], lines: [['seconds','#38624e']]},
  tightness: {name: ['自评紧绷度','Self-rated tension'], lines: [['before','#986345'], ['after','#38624e']]},
};

function scaleFor(metric, values) {
  if (metric === 'tightness') return [0, 2, 4, 6, 8, 10];
  const maximum = values.reduce((max, value) => Math.max(max, value), 0);
  if (metric === 'seconds') {
    const step = Math.max(15, Math.ceil(maximum / 60) * 15);
    return [0, step, step * 2, step * 3, step * 4];
  }
  const minimum = values.reduce((min, value) => Math.min(min, value), 100);
  for (const step of [2, 5, 10, 15, 20, 25]) {
    const low = Math.min(100 - step * 4, Math.floor(minimum / step) * step);
    if (maximum <= low + step * 4) return [low, low + step, low + 2 * step, low + 3 * step, low + 4 * step];
  }
  return [0, 25, 50, 75, 100];
}

export function mountPracticeTrend(host, language) {
  const t = (zh, en) => language() === 'en' ? en : zh;
  const tr = pair => t(...pair);
  const fold = host.closest('details');
  let points = [], selectedId, metric = 'vitality', chosenMetric, loading = true, failed = false, revision = 0;
  let plotStart = 0, plotEnd = 0, plotCount = 0;

  function formatDate(at, options) {
    return new Intl.DateTimeFormat(t('zh-CN','en'), {timeZone:'Asia/Shanghai', ...options}).format(new Date(at));
  }

  function duration(seconds) {
    if (seconds === null) return '—';
    if (seconds < 60) return t(`${seconds} 秒`, `${seconds} s`);
    const remainder = Math.round(seconds % 60);
    const minutes = Math.floor(seconds / 60);
    return t(`${minutes} 分${remainder ? ` ${remainder} 秒` : ''}`, `${minutes} min${remainder ? ` ${remainder} s` : ''}`);
  }

  const find = selector => host.querySelector(selector);
  const baselinePoint = () => points.find(point => !point.note);
  const displayed = () => metric === 'vitality' ? points : points.filter(point => point.note);

  function mount() {
    host.innerHTML = `
      <header class="trend-heading">
        <h2 id="trendTitle">${t('练习趋势','Activity trends')}</h2>
        <label><span class="trend-visually-hidden">${t('选择指标','Choose metric')}</span>
          <select>${Object.entries(metrics).map(([key, item]) => `<option value="${key}">${tr(item.name)}</option>`).join('')}</select>
        </label>
      </header>
      <div class="trend-baseline"><strong></strong><span></span><a href="#constitution">${t('去做体质自测','Take the check-in')}</a></div>
      <div class="trend-chart">
        <div class="trend-legend"></div>
        <canvas aria-hidden="true"></canvas>
        <label class="trend-picker">
          <span>${t('选择记录','Browse records')}</span>
          <input type="range" min="0" value="0" step="1">
          <output></output>
        </label>
      </div>
      <p class="trend-empty" role="status" hidden></p>
      <article class="trend-entry" aria-live="polite">
        <div><time></time><h3></h3><p class="trend-basis"></p></div>
        <dl></dl>
        <a>${t('查看本次记录','View this session')} <span aria-hidden="true">↗</span></a>
      </article>
      <p class="trend-note"></p>`;
    const select = find('select');
    select.addEventListener('change', () => { chosenMetric = select.value; render(); });
    find('input').addEventListener('input', event => selectPoint(Number(event.target.value)));
    find('canvas').addEventListener('click', event => {
      if (plotCount < 2) return;
      const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
      const fraction = Math.min(1, Math.max(0, (x - plotStart) / (plotEnd - plotStart)));
      selectPoint(Math.round(fraction * (plotCount - 1)));
    });
    observer.disconnect();
    observer.observe(find('canvas'));
  }

  function legend(label, color, style) {
    const key = document.createElement('span');
    const mark = document.createElement('i');
    mark.style.setProperty('--key-color', color);
    if (style) mark.className = style;
    key.append(mark, label);
    return key;
  }

  function data() {
    const visible = displayed();
    const lines = metrics[metric].lines.map(([key, color]) => ({
      key, color, values: visible.map(point => point[key]),
    }));
    const firstTime = visible.find(point => point.note && point.seconds !== null);
    const firstTension = visible.find(point => point.note && point.before !== null);
    const reference = metric === 'vitality' ? baselinePoint()?.vitality
      : metric === 'seconds' ? firstTime?.seconds : firstTension?.before;
    const recalibrated = new Set();
    let lastCheckIn = 0;
    if (metric === 'vitality') {
      visible.forEach((point, index) => {
        if (point.checkInIndex > lastCheckIn) {
          recalibrated.add(index);
          lastCheckIn = point.checkInIndex;
        }
      });
    }
    return {visible, lines, reference, recalibrated};
  }

  function render() {
    metric = chosenMetric ?? (baselinePoint() || !points.length ? 'vitality' : 'seconds');
    const {visible, lines, reference, recalibrated} = data();
    const select = find('select');
    select.value = metric;
    select.disabled = !points.length;
    const baseline = baselinePoint();
    const banner = find('.trend-baseline');
    banner.querySelector('strong').textContent = baseline
      ? (baseline.at ? t('首次测评基线', 'First check-in baseline') : t('旧版留存基线', 'Saved legacy baseline'))
      : t('待记录首次测评基线', 'First check-in pending');
    banner.querySelector('span').textContent = baseline ? [
      t(`${baseline.vitality} 分`, `${baseline.vitality} points`),
      baseline.at ? formatDate(baseline.at, {dateStyle:'medium'}) : t('日期未知', 'Date unknown'),
    ].join(' · ') : '';
    banner.querySelector('a').hidden = Boolean(baseline);

    const graph = find('.trend-chart');
    const empty = find('.trend-empty');
    const available = lines.some(line => line.values.some(Number.isFinite));
    graph.hidden = !available;
    empty.hidden = available;
    if (!available) {
      empty.textContent = failed ? t('暂时无法读取本机练习记录。', 'Activity records could not be loaded.')
        : loading ? t('正在读取运动记录…', 'Loading activity records…')
        : metric === 'tightness' ? t('练前或练后填写紧绷度，即可在这里查看。', 'Rate tension before or after a session to see it here.')
        : !visible.length ? t('跟练记录会自动加入曲线。', 'Your practice sessions will appear here.')
        : t('完成首测后，后续跟练会显示气血养成值。', 'Vitality points appear for sessions after your first check-in.');
    }

    const labels = metric === 'tightness' ? [
      legend(t('练前','Before'),lines[0].color), legend(t('练后','After'),lines[1].color),
    ] : [legend(tr(metrics[metric].name), lines[0].color)];
    if (Number.isFinite(reference)) labels.push(legend(metric === 'vitality' ? t('首测基线','First check-in')
      : metric === 'seconds' ? t('首次练习时长','First session time') : t('首次练前','First pre-session rating'),
      '#a77552','trend-dash'));
    if (recalibrated.size) labels.push(legend(t('复测后的首场练习','First session after retaking the check-in'),
      '#a77552','trend-recheck'));
    find('.trend-legend').replaceChildren(...labels);

    const picker = find('.trend-picker');
    picker.hidden = visible.length < 2 || !available;
    const range = picker.querySelector('input');
    range.max = String(Math.max(visible.length - 1, 0));
    range.disabled = picker.hidden;
    const index = visible.findIndex(point => point.id === selectedId);
    selectPoint(index >= 0 ? index : visible.length - 1);
  }

  function selectPoint(index) {
    const visible = displayed();
    const point = visible[index];
    selectedId = point?.id;
    const entry = find('.trend-entry');
    const note = point?.note;
    entry.hidden = !point;
    if (point) {
      const date = entry.querySelector('time');
      date.textContent = point.at ? formatDate(point.at, {dateStyle:'medium', timeStyle:'short'})
        : point.date || t('旧版留存 · 日期未知','Saved in an earlier version · date unknown');
      date.dateTime = point.at ?? point.date ?? '';
      entry.querySelector('h3').textContent = note?.title || (
        note ? t('练习记录','Practice session') : t('首次测评基线','First check-in baseline')
      );
      const basis = entry.querySelector('.trend-basis');
      basis.textContent = metric === 'vitality' && Number.isFinite(point.checkInValue)
        ? t(`按当时自评 ${point.checkInValue} 分计入`, `Check-in at that time: ${point.checkInValue} points`) : '';
      const link = entry.querySelector('a');
      link.hidden = !note;
      if (note) {
        const url = new URL(location.href);
        url.hash = 'practiceDiary';
        url.searchParams.set('entry', point.id);
        link.href = url.href;
      }
      const readings = [[t('气血养成','Vitality'), point.vitality === null ? '—' : `${point.vitality} / 100`]];
      if (note) readings.push(
        [t('练习时长','Active time'), duration(point.seconds)],
        [t('完成动作','Movements done'), `${note.moves.filter(move => ['followed','verified'].includes(move?.status)).length} / ${note.moves.length}`],
        [t('紧绷度（练前 → 练后）', 'Tension before → after'), point.before === null && point.after === null ? '—' : `${point.before ?? '—'} → ${point.after ?? '—'}`],
      );
      const list = entry.querySelector('dl');
      list.replaceChildren(...readings.map(([label, value]) => {
        const pair = document.createElement('div');
        const term = document.createElement('dt');
        const score = document.createElement('dd');
        term.textContent = label;
        score.textContent = value;
        pair.append(term, score);
        return pair;
      }));
      const range = find('input');
      range.value = String(index);
      range.setAttribute('aria-valuetext', date.textContent + ' · ' + entry.querySelector('h3').textContent);
      find('output').value = `${index + 1} / ${visible.length}`;
    }
    find('.trend-note').textContent = visible.length && !failed ? (metric === 'vitality' ? t(
      '按每次练习当时的自评和已留存的日常打卡回算。当天多练会逐次留档，气血积分仍按原有每日规则累积。',
      'Each point uses the check-in active at that session and the saved daily logs. Same-day sessions are shown individually. Points follow the daily scoring rules.'
    ) : t('每个点是一场练习。点击曲线或拖动滑块，可查看具体记录。', 'Each point is one session. Select a point or use the slider for details.')) : '';
    drawChart();
  }

  function drawChart() {
    const canvas = find('canvas');
    const {width, height} = canvas.getBoundingClientRect();
    if (!metric || !width || !height) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.scale(dpr, dpr);

    const {visible, lines, reference, recalibrated} = data();
    const values = lines.flatMap(line => line.values).filter(Number.isFinite);
    if (!values.length) return;
    const ticks = scaleFor(metric, values);
    const bottom = height - 27;
    const top = 14;
    const left = metric === 'seconds' ? 47 : 33;
    const right = width - 17;
    plotStart = left;
    plotEnd = right;
    plotCount = visible.length;
    const xFor = i => visible.length === 1 ? left : left + (right - left) * i / (visible.length - 1);
    const yFor = value => bottom - (bottom - top) * (value - ticks[0]) / (ticks.at(-1) - ticks[0]);
    const rule = (x1,y1,x2,y2) => { ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke(); };
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const tick of ticks) {
      const y = yFor(tick);
      ctx.fillStyle = '#515e55';
      ctx.fillText(metric === 'seconds' ? t(`${tick}秒`, `${tick}s`) : String(tick), left - 8, y);
      ctx.strokeStyle = '#dce3d9';
      rule(left,y,right,y);
    }
    if (Number.isFinite(reference)) {
      ctx.strokeStyle = '#a77552';
      ctx.setLineDash([5,4]);
      rule(left,yFor(reference),right,yFor(reference));
      ctx.setLineDash([]);
    }

    const selected = visible.findIndex(point => point.id === selectedId);
    if (selected >= 0) {
      ctx.strokeStyle = '#a7b8ad';
      rule(xFor(selected),top,xFor(selected),bottom);
    }
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.2;
    for (const line of lines) {
      const rechecks = line.key === 'vitality' ? recalibrated : new Set();
      ctx.strokeStyle = line.color;
      ctx.beginPath();
      let connected = false;
      line.values.forEach((value, i) => {
        if (!Number.isFinite(value)) {
          connected = false;
          return;
        }
        const x = xFor(i);
        const y = yFor(value);
        if (connected && !rechecks.has(i)) ctx.lineTo(x,y);
        else ctx.moveTo(x,y);
        connected = true;
      });
      ctx.stroke();
      line.values.forEach((value, i) => {
        if (!Number.isFinite(value)) return;
        if (visible.length > 38 && i !== selected && i > 0 && i < visible.length - 1
          && !rechecks.has(i) && Number.isFinite(line.values[i - 1]) && Number.isFinite(line.values[i + 1])) return;
        ctx.beginPath();
        ctx.arc(xFor(i), yFor(value), i === selected ? 5 : 3, 0, Math.PI * 2);
        ctx.fillStyle = rechecks.has(i) ? '#a77552' : line.color;
        ctx.fill();
        ctx.strokeStyle = '#fcfdf8';
        ctx.stroke();
      });
    }
    const labelCount = Math.min(visible.length, width < 430 ? 3 : 5);
    const firstSession = visible.find(point => point.note);
    const lastSession = visible.findLast(point => point.note);
    const sameDay = firstSession?.date === lastSession?.date;
    const baselineIndex = visible.findIndex(point => !point.note);
    ctx.fillStyle = '#515e55';
    for (let j = 0; j < labelCount; j++) {
      const i = labelCount === 1 ? 0 : Math.round(j * (visible.length - 1) / (labelCount - 1));
      const point = visible[i];
      const noteNumber = baselineIndex >= 0 && baselineIndex < i ? i : i + 1;
      const label = !point.note ? t('基线','Baseline') : sameDay ? t(`第 ${noteNumber} 次`, `#${noteNumber}`)
        : point.at ? formatDate(point.at, {month:'numeric',day:'numeric'}) : point.date || '—';
      ctx.textAlign = i === 0 ? 'left' : i === visible.length - 1 ? 'right' : 'center';
      ctx.fillText(label, xFor(i), height - 10);
    }
  }

  const observer = new ResizeObserver(drawChart);

  async function refresh() {
    if (!fold.open) return;
    const request = ++revision;
    try {
      const inputs = await readVitalityInputs();
      if (request !== revision) return;
      const followLatest = !selectedId || selectedId === displayed().at(-1)?.id;
      points = buildPracticeTrend({...inputs, today:todayInChina(), profile:readVitalityProfile()});
      if (followLatest) selectedId = null;
      failed = inputs.storageUnavailable && !points.length;
    } catch {
      if (request !== revision) return;
      failed = true;
    }
    loading = false;
    render();
  }

  fold.addEventListener('toggle', refresh);
  for (const event of ['pageshow', 'qimai-diary-change', 'qimai-focus-break-change', 'qimai-vitality-record', vitalityProfileEvent]) {
    window.addEventListener(event, refresh);
  }
  window.addEventListener('storage', ({key}) => {
    if (!key || [focusCreditsKey, vitalityProfileKey].includes(key) || key.startsWith(vitalityRecordPrefix)) refresh();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  mount();
  return {render() { mount(); render(); }};
}
