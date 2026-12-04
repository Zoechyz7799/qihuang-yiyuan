// Import day totals on this device. The selected archive, XML, and samples are never persisted.
export const healthImportKey = 'qimai.health.import.v1';
export const healthCsvHeader = 'date,steps,sedentary_minutes,sleep_hours,workout_minutes';

const CSV_FIELDS = new Map([
  ['steps', 'steps'], ['sedentary_minutes', 'sedentaryMinutes'],
  ['sleep_hours', 'sleepHours'], ['workout_minutes', 'workoutMinutes'],
]);
const LIMITS = { steps: Number.MAX_SAFE_INTEGER, sedentaryMinutes: 1440, sleepHours: 24, workoutMinutes: 1440 };
const ORIGINS = new Set(['apple-health', 'csv']);
const MB = 1024 ** 2;
const MAX_XML = 256 * MB;
const MAX_CSV = 8 * MB;
const MAX_ZIP = 512 * MB;
const MAX_DAYS = 25000;
const MAX_SAMPLES = 1000000;
const MINUTE = 60 * 1000;
const DAY = 1440 * MINUTE;
const STEP = 'HKQuantityTypeIdentifierStepCount';
const SLEEP = 'HKCategoryTypeIdentifierSleepAnalysis';
const ASLEEP = /^(?:HKCategoryValueSleepAnalysis)?Asleep(?:Unspecified|Core|Deep|REM)?$/i;
const EMPTY = Object.freeze(Object.fromEntries(Object.keys(LIMITS).map(field => [field, null])));

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

function checkMetric(key, value) {
  return Number.isFinite(value) && value >= 0 && value <= LIMITS[key] &&
    (key !== 'steps' || Number.isSafeInteger(value));
}

function nonempty(row) {
  return Object.keys(LIMITS).some(key => row[key] !== null);
}

function parseNumber(raw) {
  return /^\d+(?:\.\d+)?$/.test(raw) ? Number(raw) : NaN;
}

function csvRows(text) {
  const rows = [];
  let row = [], field = '', quoted = false, closed = false;
  function nextField() {
    row.push(field.trim());
    field = '';
    closed = false;
  }
  function nextRow() {
    nextField();
    if (row.some(Boolean)) rows.push(row);
    row = [];
    if (rows.length > MAX_DAYS + 1) throw Error('CSV 的日汇总行数过多。');
  }
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') { field += '"'; i++; }
      else { quoted = false; closed = true; }
      continue;
    }
    if (char === ',') nextField();
    else if (char === '\r' || char === '\n') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      nextRow();
    } else if (char === '"' && !field && !closed) quoted = true;
    else if (char === '"' || (closed && !/\s/.test(char))) throw Error('CSV 引号格式有误。');
    else field += char;
  }
  if (quoted) throw Error('CSV 中有未闭合的引号。');
  nextRow();
  return rows;
}

export function parseHealthCsv(text) {
  const [header, ...rows] = csvRows(text.replace(/^\uFEFF/, ''));
  if (!header?.includes('date') || header.length < 2 || new Set(header).size !== header.length ||
      header.some(column => column !== 'date' && !CSV_FIELDS.has(column))) {
    throw Error('CSV 需要 date 和至少一项日汇总列，列名请参照模板。');
  }
  const dates = header.indexOf('date');
  const days = {};
  rows.forEach((row, index) => {
    const date = row[dates];
    const rowNumber = index + 2;
    if (row.length !== header.length || !validDate(date)) {
      throw Error(`CSV 第 ${rowNumber} 行的列数或日期有误，请用 YYYY-MM-DD。`);
    }
    const day = days[date] ?? { ...EMPTY };
    header.forEach((column, i) => {
      if (column === 'date' || row[i] === '') return;
      const field = CSV_FIELDS.get(column);
      const value = parseNumber(row[i]);
      if (!checkMetric(field, value)) throw Error(`CSV 第 ${rowNumber} 行的 ${column} 数值无效。`);
      if (day[field] !== null && day[field] !== value) throw Error(`CSV 中 ${date} 的 ${column} 有多个不同数值。`);
      day[field] = value;
    });
    if (nonempty(day)) days[date] = day;
  });
  if (!Object.keys(days).length) throw Error('CSV 没有可导入的日汇总数值。');
  return { source: 'csv', days };
}

function timestamp(value = '') {
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2}):(\d{2})(\.\d{1,3})?\s*(Z|([+-])(\d{2}):?(\d{2}))$/.exec(value);
  if (!match) return null;
  const [, date, hours, minutes, seconds, fraction, zone, sign, offsetHours, offsetMinutes] = match;
  if (!validDate(date) || Number(hours) > 23 || Number(minutes) > 59 || Number(seconds) > 59 ||
      Number(offsetHours) > 14 || Number(offsetMinutes) > 59) return null;
  const offset = zone === 'Z' ? 0 : (sign === '-' ? -1 : 1) * (Number(offsetHours) * 60 + Number(offsetMinutes)) * MINUTE;
  const time = Date.parse(date + 'T' + hours + ':' + minutes + ':' + seconds + (fraction || '') + 'Z') - offset;
  return { time, offset, date };
}

function civilDay(time, offset) {
  return new Date(time + offset).toISOString().slice(0, 10);
}

function appendByDay(groups, start, end, total) {
  const duration = end.time - start.time;
  if (duration <= 0 || duration > 2 * DAY) return;
  for (let position = start.time; position < end.time;) {
    const date = civilDay(position, start.offset);
    const nextDay = Date.parse(date) + DAY - start.offset;
    const limit = Math.min(end.time, nextDay);
    if (!groups.has(date)) groups.set(date, []);
    groups.get(date).push({ start: position, end: limit, rate: total / duration });
    position = limit;
  }
}

// The raw export gives overlapping time spans, not the Health app's source-priority totals.
// Count one rate across each overlap, retaining portions with only one source.
function durationWeightedUnion(samples) {
  if (!samples?.length) return null;
  const sorted = samples.sort((a, b) => a.start - b.start);
  const heap = [];
  let total = 0, time = sorted[0].start, index = 0;
  function push(sample) {
    let child = heap.length;
    heap.push(sample);
    while (child > 0) {
      const parent = Math.floor((child - 1) / 2);
      if (heap[parent].rate >= heap[child].rate) break;
      [heap[parent], heap[child]] = [heap[child], heap[parent]];
      child = parent;
    }
  }
  function removeTop() {
    const tail = heap.pop();
    if (!heap.length) return;
    heap[0] = tail;
    let parent = 0;
    for (let child = 1; child < heap.length; child = parent * 2 + 1) {
      if (child + 1 < heap.length && heap[child].rate < heap[child + 1].rate) child++;
      if (heap[parent].rate >= heap[child].rate) break;
      [heap[parent], heap[child]] = [heap[child], heap[parent]];
      parent = child;
    }
  }
  while (index < sorted.length || heap.length) {
    while (heap.length && heap[0].end <= time) removeTop();
    while (index < sorted.length && sorted[index].start <= time) push(sorted[index++]);
    const next = Math.min(heap[0]?.end ?? Infinity, sorted[index]?.start ?? Infinity);
    if (!Number.isFinite(next)) break;
    if (heap.length) total += (next - time) * heap[0].rate;
    time = next;
  }
  return total;
}

function sleepByDate(samples) {
  const totals = new Map();
  const sorted = samples.sort((a, b) => a.start - b.start);
  let end = -Infinity, date, duration = 0;
  for (const sample of sorted) {
    // Stage changes and brief awakenings belong to one sleep period.
    // The gaps themselves do not contribute any asleep time.
    if (sample.start > end + 60 * MINUTE) {
      if (date) totals.set(date, (totals.get(date) || 0) + duration);
      end = -Infinity;
      duration = 0;
    }
    if (sample.end > end) {
      duration += sample.end - Math.max(sample.start, end);
      end = sample.end;
      date = sample.date;
    }
  }
  if (date) totals.set(date, (totals.get(date) || 0) + duration);
  return totals;
}

function attrs(value) {
  const result = Object.create(null);
  const attribute = /\s+([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gy;
  let match;
  while ((match = attribute.exec(value))) {
    result[match[1]] = match[2] ?? match[3];
  }
  return result;
}

function closingBracket(text, start, doctype) {
  let quote = '', brackets = 0;
  for (let i = start; i < text.length; i++) {
    const char = text[i];
    if (quote) {
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") quote = char;
    else if (doctype && char === '[') brackets++;
    else if (doctype && char === ']') brackets--;
    else if (char === '>' && !brackets) return i;
  }
  return -1;
}

async function appleTags(stream, handle, expectedLength) {
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const reader = stream.getReader();
  const stack = [];
  let pending = '', bytes = 0, sawHealthData = false, didEnd = false;

  function processBuffer() {
    let cursor = 0;
    while (cursor < pending.length) {
      const start = pending.indexOf('<', cursor);
      if (start < 0) {
        if (!stack.length && pending.slice(cursor).trim()) throw Error('无法识别 Apple 健康 XML。');
        cursor = pending.length;
        break;
      }
      if (!stack.length && pending.slice(cursor, start).trim()) throw Error('无法识别 Apple 健康 XML。');
      const comment = pending.startsWith('<!--', start);
      const instruction = pending.startsWith('<?', start);
      const cdata = pending.startsWith('<![CDATA[', start);
      const doctype = pending.startsWith('<!DOCTYPE', start);
      const terminator = comment ? '-->' : instruction ? '?>' : cdata ? ']]>' : null;
      const end = terminator
        ? pending.indexOf(terminator, start + (comment ? 4 : instruction ? 2 : 9))
        : closingBracket(pending, start + 1, doctype);
      if (end < 0) { cursor = start; break; }
      cursor = end + (terminator?.length || 1);
      if (terminator || doctype) continue;
      const token = pending.slice(start + 1, end);
      const match = /^(\/?)([A-Za-z_][\w:.-]*)([\s\S]*)$/.exec(token);
      if (!match) throw Error('Apple 健康 XML 格式有误。');
      const [, close, tag, rest] = match;
      if (close) {
        if (stack.pop() !== tag) throw Error('Apple 健康 XML 标签不完整。');
      } else {
        if (!stack.length) {
          if (sawHealthData || tag !== 'HealthData') throw Error('请选择 Apple 健康导出的 export.xml。');
          sawHealthData = true;
        }
        if (stack.length === 1 && (tag === 'Record' || tag === 'Workout')) {
          if (tag === 'Workout' || rest.includes(STEP) || rest.includes(SLEEP)) handle(tag, attrs(rest));
        }
        if (!rest.endsWith('/')) stack.push(tag);
        if (stack.length > 64) throw Error('Apple 健康 XML 结构异常。');
      }
    }
    pending = pending.slice(cursor);
    if (pending.length > 512 * 1024) throw Error('Apple 健康 XML 的单条记录过长。');
  }

  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_XML || (expectedLength !== undefined && bytes > expectedLength)) throw Error('Apple 健康 XML 文件过大或压缩档长度有误。');
      pending += decoder.decode(value, { stream: true });
      processBuffer();
    }
    pending += decoder.decode();
    processBuffer();
    if (!sawHealthData || stack.length || pending.trim() || (expectedLength !== undefined && bytes !== expectedLength)) {
      throw Error('Apple 健康 XML 文件不完整。');
    }
    didEnd = true;
  } finally {
    if (!didEnd) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function parseAppleHealthXml(blobOrStream, expectedLength) {
  const stream = typeof blobOrStream.stream === 'function' ? blobOrStream.stream() : blobOrStream;
  const steps = new Map(), stepInstants = new Map(), workouts = new Map(), sleep = [];
  let supportedSamples = 0;
  await appleTags(stream, (tag, record) => {
    const isSteps = tag === 'Record' && record.type === STEP && record.unit === 'count';
    const isSleep = tag === 'Record' && record.type === SLEEP && ASLEEP.test(record.value ?? '');
    if (tag !== 'Workout' && !isSteps && !isSleep) return;

    const start = timestamp(record.startDate), end = timestamp(record.endDate);
    if (!start || !end || end.time < start.time) return;
    if (++supportedSamples > MAX_SAMPLES) throw Error('导出包含过多健康样本。请尝试导入按日汇总的 CSV。');
    const span = end.time - start.time;
    if (tag === 'Workout') {
      if (span <= 0 || span > 2 * DAY) return;
      const unit = new Map([['s', 1 / 60], ['min', 1], ['hr', 60]]).get(record.durationUnit);
      const duration = parseNumber(record.duration ?? '');
      appendByDay(workouts, start, end, unit && Number.isFinite(duration) ? Math.min(duration * unit, span / MINUTE) : span / MINUTE);
    } else if (isSleep) {
      if (span > 0 && span <= DAY) sleep.push({ start: start.time, end: end.time, date: end.date });
    } else {
      const count = parseNumber(record.value ?? '');
      if (!checkMetric('steps', count)) return;
      if (span === 0) {
        if (!stepInstants.has(start.date)) stepInstants.set(start.date, new Map());
        const points = stepInstants.get(start.date);
        points.set(start.time, Math.max(points.get(start.time) ?? 0, count));
      } else appendByDay(steps, start, end, count);
    }
  }, expectedLength);

  const sleepTotals = sleepByDate(sleep);
  const days = {};
  for (const date of new Set([...steps.keys(), ...stepInstants.keys(), ...sleepTotals.keys(), ...workouts.keys()])) {
    const intervals = durationWeightedUnion(steps.get(date));
    const instant = stepInstants.get(date);
    let stepCount = intervals === null && !instant ? null : Math.round(intervals ?? 0);
    // Exact-time samples have no interval for matching. Keep the larger daily subtotal.
    if (instant) stepCount = Math.max(stepCount, [...instant.values()].reduce((total, value) => total + value, 0));
    const workoutMinutes = durationWeightedUnion(workouts.get(date));
    const sleepTime = sleepTotals.get(date);
    days[date] = {
      steps: checkMetric('steps', stepCount) ? stepCount : null,
      sedentaryMinutes: null,
      sleepHours: sleepTime === undefined ? null : Math.min(24, Math.round(sleepTime / (60 * MINUTE) * 100) / 100),
      workoutMinutes: workoutMinutes === null ? null : Math.min(1440, Math.round(workoutMinutes * 10) / 10),
    };
  }
  if (!Object.keys(days).length || !Object.values(days).some(nonempty)) {
    throw Error('没有可识别的步数、睡眠或训练样本。久坐时间请使用日汇总 CSV。');
  }
  return { source: 'apple-health', days };
}

async function appleZip(file) {
  if (file.size > MAX_ZIP || file.size < 22) throw Error('Apple 健康压缩包过大或不完整。');
  const tailStart = Math.max(0, file.size - 65557);
  const tail = new DataView(await file.slice(tailStart).arrayBuffer());
  let end = tail.byteLength - 22;
  for (; end >= 0; end--) {
    if (tail.getUint32(end, true) === 0x06054b50 && end + 22 + tail.getUint16(end + 20, true) === tail.byteLength) break;
  }
  if (end < 0 || tail.getUint16(end + 4, true) || tail.getUint16(end + 6, true)) {
    throw Error('压缩包不完整。请尝试解压后导入 export.xml。');
  }
  const count = tail.getUint16(end + 10, true);
  const directorySize = tail.getUint32(end + 12, true);
  const directoryStart = tail.getUint32(end + 16, true);
  if (!count || count === 0xffff || directorySize > 16 * MB || directoryStart + directorySize > tailStart + end) {
    throw Error('压缩包目录过大或格式不支持。请尝试解压后导入 export.xml。');
  }
  const directory = new DataView(await file.slice(directoryStart, directoryStart + directorySize).arrayBuffer());
  const decoder = new TextDecoder();
  let entry;
  for (let index = 0, pos = 0; index < count; index++) {
    if (pos + 46 > directorySize || directory.getUint32(pos, true) !== 0x02014b50) throw Error('压缩包目录不完整。');
    const nameLength = directory.getUint16(pos + 28, true);
    const next = pos + 46 + nameLength + directory.getUint16(pos + 30, true) + directory.getUint16(pos + 32, true);
    if (next > directorySize) throw Error('压缩包目录不完整。');
    const name = decoder.decode(new Uint8Array(directory.buffer, pos + 46, nameLength)).split('/');
    if (name.at(-1) === 'export.xml' && !name.includes('__MACOSX')) {
      if (entry) throw Error('压缩包内有多个 export.xml，请选取具体文件。');
      entry = {
        flags: directory.getUint16(pos + 8, true),
        method: directory.getUint16(pos + 10, true),
        compressed: directory.getUint32(pos + 20, true),
        size: directory.getUint32(pos + 24, true),
        offset: directory.getUint32(pos + 42, true),
      };
    }
    pos = next;
  }
  if (!entry) throw Error('压缩包里未找到 Apple 健康的 export.xml。');
  if (entry.flags & 1 || ![0, 8].includes(entry.method) || entry.size > MAX_XML || entry.offset + 30 > directoryStart) {
    throw Error('export.xml 过大，或压缩方式不支持。请尝试导入 XML 或日汇总 CSV。');
  }
  const header = new DataView(await file.slice(entry.offset, entry.offset + 30).arrayBuffer());
  if (header.getUint32(0, true) !== 0x04034b50 || header.getUint16(8, true) !== entry.method) throw Error('压缩包文件头有误。');
  const start = entry.offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
  if (start + entry.compressed > directoryStart) throw Error('压缩包数据不完整。');
  let xml = file.slice(start, start + entry.compressed).stream();
  if (entry.method === 8) {
    try {
      xml = xml.pipeThrough(new DecompressionStream('deflate-raw'));
    } catch {
      throw Error('当前浏览器无法解开这类压缩包。请解压后导入 export.xml。');
    }
  }
  return parseAppleHealthXml(xml, entry.size);
}

export async function parseHealthFile(file) {
  if (!file?.size) throw Error('请选择一个非空健康数据文件。');
  const extension = file.name?.toLowerCase().split('.').pop();
  if (extension === 'zip') return appleZip(file);
  if (extension === 'xml') {
    if (file.size > MAX_XML) throw Error('XML 文件过大，请尝试导入按日汇总的 CSV。');
    return parseAppleHealthXml(file, file.size);
  }
  if (extension === 'csv') {
    if (file.size > MAX_CSV) throw Error('CSV 文件过大。');
    return parseHealthCsv(await file.text());
  }
  throw Error('请选择 ZIP、XML 或 CSV 文件。');
}

function localStore() {
  try { return globalThis.localStorage; }
  catch { return null; }
}

export function readHealthImports(storage = localStore()) {
  try {
    const stored = JSON.parse(storage?.getItem(healthImportKey) ?? 'null');
    const days = {};
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return days;
    for (const [date, input] of Object.entries(stored)) {
      if (!validDate(date) || !input || typeof input !== 'object') continue;
      const row = { ...EMPTY, sources: {} };
      for (const key of Object.keys(LIMITS)) {
        if (!checkMetric(key, input[key])) continue;
        row[key] = input[key];
        if (ORIGINS.has(input.sources?.[key])) row.sources[key] = input.sources[key];
      }
      if (nonempty(row)) days[date] = row;
    }
    return days;
  } catch {
    return {};
  }
}

export function saveHealthImport(parsed, storage = localStore()) {
  if (!ORIGINS.has(parsed?.source) || !parsed.days || typeof parsed.days !== 'object' || Array.isArray(parsed.days)) {
    throw Error('这份导入没有可保存的健康数据。');
  }
  const days = readHealthImports(storage);
  let changed = 0;
  for (const [date, input] of Object.entries(parsed.days)) {
    if (!validDate(date) || !input || typeof input !== 'object') continue;
    const value = days[date] ?? { ...EMPTY, sources: {} };
    for (const key of Object.keys(LIMITS)) {
      if (!checkMetric(key, input[key])) continue;
      value[key] = input[key];
      value.sources[key] = parsed.source;
      changed++;
    }
    if (nonempty(value)) days[date] = value;
  }
  if (!changed) throw Error('这份导入没有可保存的健康数据。');
  try {
    if (!storage) throw Error();
    storage.setItem(healthImportKey, JSON.stringify(days));
  } catch {
    throw Error('浏览器暂时无法保存健康数据，请检查本机存储空间。');
  }
  return days;
}
