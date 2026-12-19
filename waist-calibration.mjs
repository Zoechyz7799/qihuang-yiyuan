const storageKey = 'qimai.waist-calibration.v1';
const labels = { complete: '完整回正', incomplete: '未完成', blocked: '髋部遮挡' };
const columns = {
  participant: '测试编号', group: '组别', round: '练习编号', movement: '动作',
  label: '人工标签', expected: '人工应计', counted: '系统实计', outcome: '对照结果',
  samples: '推理样本', missing: '关键点不足样本', threshold: '动作阈值',
  peak: '峰值偏移', sawTurn: '曾识别到展开', model: '模型', backend: '推理线程', browser: '浏览器'
};

export function mountWaistCalibration() {
  let records = [];
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(stored)) records = stored;
  } catch {}
  let storedLocally = true;
  let context = null, attempt = null, finished = false;
  const panel = document.createElement('section');
  panel.className = 'camera-heading waist-calibration';
  panel.setAttribute('aria-label', '腰背动作校准');
  panel.innerHTML = `
    <p><strong>腰背动作校准</strong> · 每条只做一个动作</p>
    <label>测试编号 <input name="participant" value="P01" size="6" maxlength="24" autocomplete="off"></label>
    <label>组别 <select name="group"><option>调参</option><option>复测</option></select></label>
    <p data-status role="status"></p>
    <div class="button-row">
      <button class="button primary" type="button" data-start>开始记录一条</button>
      <button class="button" type="button" data-label="complete">完整回正</button>
      <button class="button" type="button" data-label="incomplete">未完成</button>
      <button class="button" type="button" data-label="blocked">髋部遮挡</button>
      <button class="button" type="button" data-cancel>作废这条</button>
      <button class="button" type="button" data-export>下载校准 CSV</button>
    </div>`;
  const input = panel.querySelector('input');
  const group = panel.querySelector('select');
  const status = panel.querySelector('[data-status]');
  const start = panel.querySelector('[data-start]');
  const cancel = panel.querySelector('[data-cancel]');
  const download = panel.querySelector('[data-export]');
  const labelButtons = [...panel.querySelectorAll('[data-label]')];
  let lastMessage = '';

  function refresh() {
    const active = !finished && context?.ready();
    start.disabled = !active || Boolean(attempt);
    input.disabled = group.disabled = Boolean(attempt);
    cancel.hidden = !attempt;
    for (const button of labelButtons) button.hidden = !attempt;
    download.disabled = records.length === 0;
    const message = attempt
      ? `${attempt.movement} · ${attempt.closed ? '采样已结束' : '记录中'}。确认实际动作后选择标签。`
      : (lastMessage || (active ? '坐稳后开始记录。完成动作后稍等一下，再标记实际结果。' : '开启摄像头并开始跟练后可以记录。'));
    const text = `${message} 共 ${records.length} 条。${storedLocally ? '' : ' 浏览器无法保存，请现在下载。'}`;
    if (status.textContent !== text) status.textContent = text;
  }

  start.addEventListener('click', () => {
    if (attempt || finished || !context?.ready()) return;
    const participant = input.value.trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,23}$/.test(participant)) {
      lastMessage = '填写测试编号，如 P01。';
      refresh();
      input.focus();
      return;
    }
    attempt = {
      participant, group: group.value, round: context.id,
      movement: context.movement(), before: context.count(), current: context.count(),
      closed: false, samples: 0, missing: 0, peak: null, threshold: null, sawTurn: false,
      models: new Set(), backends: new Set()
    };
    refresh();
  });

  function mark(kind) {
    if (!attempt) return;
    const {participant, group, round, movement, samples, missing, threshold, peak, sawTurn, models, backends} = attempt;
    const counted = attempt.current - attempt.before;
    const expected = kind === 'complete' ? 1 : 0;
    const outcome = !samples ? '无推理样本' : counted === expected ? '一致' : counted < expected ? '漏计' : '多计';
    records.push({
      participant, group, round, movement, label: labels[kind], expected, counted, outcome, samples, missing,
      threshold, peak: peak === null ? '' : peak.toFixed(4), sawTurn: sawTurn ? '是' : '否',
      model: [...models].join(' / '), backend: [...backends].join(' / '), browser: navigator.userAgent
    });
    try {
      localStorage.setItem(storageKey, JSON.stringify(records));
      storedLocally = true;
    } catch { storedLocally = false; }
    attempt = null;
    lastMessage = `已录入。人工 ${expected}，系统 ${counted}，${outcome}。`;
    refresh();
  }

  for (const button of labelButtons) button.addEventListener('click', () => mark(button.dataset.label));
  cancel.addEventListener('click', () => { attempt = null; lastMessage = '已作废该条。'; refresh(); });
  download.addEventListener('click', () => {
    const quote = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
    const lines = [Object.values(columns), ...records.map(row => Object.keys(columns).map(key => row[key]))];
    const url = URL.createObjectURL(new Blob(['\ufeff', lines.map(row => row.map(quote).join(',')).join('\r\n')], { type:'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = '腰背动作校准.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  });

  function endAttempt() {
    if (!attempt || attempt.closed) return;
    attempt.closed = true;
    refresh();
  }

  return {
    begin(hooks, host) {
      context = hooks;
      attempt = null;
      finished = false;
      lastMessage = '';
      host.append(panel);
      refresh();
    },
    sample({ code, offset, threshold }, model, backend) {
      if (!attempt || attempt.closed) return;
      attempt.current = context.count();
      attempt.samples++;
      if (code === 'outside') attempt.missing++;
      if (code === 'return') attempt.sawTurn = true;
      if (model) attempt.models.add(model);
      if (backend) attempt.backends.add(backend);
      attempt.threshold = threshold;
      if (Number.isFinite(offset)) attempt.peak = Math.max(attempt.peak ?? 0, offset);
    },
    endAttempt,
    finish(host) {
      finished = true;
      endAttempt();
      host.append(panel);
      refresh();
    },
    leave() {
      panel.remove();
      context = null;
      attempt = null;
    },
    refresh
  };
}
