import { getSeasonReading, MIN_DATE, todayInChina } from './season-calendar.mjs';
import { readVitalityInputs } from './vitality-store.mjs?v=health-journal';
import { officePracticeSeconds } from '../office-practice.mjs?v=three-practices';
import { practicesPerFootprint, winterRoutes, winterFootprints } from './winter-routes.mjs';

const keyPrefix = 'qimai.seasonJourney.';
export const energyTarget = 12;
export const routeLength = 15;
export const releaseStops = [5, 12];
export const winterTerms = ['大雪', '冬至', '小寒', '大寒'];
export const footprintCount = winterFootprints.length;
const basePracticeEnergy = 3;
const checkpointOutfits = { 5: 'leaf', 12: 'scarf' };
const earliestTerm = getSeasonReading('1901-01-01').term;
const journeyStarts = new Map([[earliestTerm.startDate, earliestTerm.startDate]]);

const snowRoute = [
  ['山门', '今日大雪，看山从山门启程。', '首签'],
  ['石阶一 · 松径', '雪落松枝，先松开肩颈。', '坐姿松肩'],
  ['石阶二 · 溪口', '沿溪往上，认识太溪穴。', '太溪穴卡'],
  ['石阶三 · 风口', '山风渐起，在风口稳住脚步。', '站桩式'],
  ['半山亭', '在亭中歇脚。气脉蓄满后，可以开启本周全开。', '第一次全开机会'],
  ['云阶一', '云雾升起，放慢呼气。', '呼吸计时'],
  ['云阶二', '拨开云雾，舒展肩背。', '肩背舒展'],
  ['断木桥', '桥面渐窄，留意身体的平衡。', '平衡式'],
  ['望雪崖', '登崖远望，做一式开胸。', '开胸式'],
  ['雪松林', '在雪松林里缓步调息。', '调息式'],
  ['冰泉口', '冰泉清冽，在泉边收手调息。', '握固式'],
  ['雪岭关', '走过关隘，迎来下一次全开机会。', '第二次全开机会'],
  ['风口栈道', '栈道风紧，稳住身体。', '核心式'],
  ['听雪台', '站上听雪台，看雪落满山。', '收势式'],
  ['大雪顶', '登上大雪顶，看山走完了大雪的山路。', '大雪印章'],
];

const landmarks = {
  立春: '春启门', 雨水: '润物亭', 惊蛰: '春雷谷', 春分: '分春岭', 清明: '烟雨桥', 谷雨: '茶山坪',
  立夏: '初夏台', 小满: '麦青坡', 芒种: '插秧渡', 夏至: '长昼峰', 小暑: '柳荫亭', 大暑: '荷云台',
  立秋: '梧叶岭', 处暑: '凉风关', 白露: '白露台', 秋分: '金田岭', 寒露: '芦风渡', 霜降: '红叶峰',
  立冬: '冬藏谷', 小雪: '初雪岭', 冬至: '一阳关', 小寒: '饮冰渡', 大寒: '岁寒关',
};

export function routeForTerm(term) {
  if (term === '大雪') return snowRoute;
  return [
    ['山门', '看山从山脚出发。', '首签'], ['松径', '沿松径慢慢往上。'], ['溪口', '在溪边听一会儿水声。'],
    ['风口', '稳住脚步，再向前走。'], ['半山亭', '在半山亭歇脚。', '第一次全开机会'],
    ['云阶一', '薄云从石阶间掠过。'], ['云阶二', '沿石阶走出云雾。'], ['断木桥', '放慢脚步，走过窄桥。'],
    ['望山崖', '在崖边望向下一段山路。'], ['松林', '顺着松林小径往上走。'], ['山泉口', '在泉边短暂停留。'],
    ['山岭关', '翻过山关，迎来下一次全开机会。', '第二次全开机会'], ['风口栈道', '循着山脊继续向上。'],
    ['远望台', '从山腰一路走来，已经能望见终点。'],
    [landmarks[term], '抵达山顶，走完了' + term + '的山路。', term + '印章'],
  ];
}

function offsetDate(date, offset) {
  return new Date(Date.parse(date) + offset * 86400000).toISOString().slice(0, 10);
}

function journeyStart(term) {
  const pending = [];
  let cursor = term.startDate;
  while (!journeyStarts.has(cursor)) {
    pending.push(cursor);
    cursor = getSeasonReading(offsetDate(cursor, -1)).term.startDate;
  }
  let start = journeyStarts.get(cursor);
  for (const nominalDate of pending.reverse()) {
    // Short solar terms borrow the next day so each route offers 15 practice days.
    const earliest = offsetDate(start, routeLength);
    start = nominalDate < earliest ? earliest : nominalDate;
    journeyStarts.set(nominalDate, start);
  }
  return start;
}

function daysThrough(start, end) {
  const days = [];
  for (let day = start; day <= end; day = offsetDate(day, 1)) days.push(day);
  return days;
}

function winterProgress(term, start, stage, hasPractice) {
  const active = winterTerms.indexOf(term.name);
  if (active < 0) return null;
  const counts = winterTerms.map(() => 0);
  counts[active] = stage;
  let nextTerm = term;
  let nextStart = start;
  for (let index = active - 1; index >= 0; index--) {
    const previousDate = offsetDate(nextTerm.startDate, -1);
    if (previousDate < MIN_DATE) break;
    const previous = getSeasonReading(previousDate).term;
    const previousStart = journeyStart(previous);
    const completed = daysThrough(previousStart, offsetDate(nextStart, -1)).filter(hasPractice).length;
    counts[index] = Math.min(routeLength, completed);
    nextTerm = previous;
    nextStart = previousStart;
  }
  return counts;
}

function read(key) {
  try { return JSON.parse(localStorage.getItem(keyPrefix + key)); }
  catch { return null; }
}

export function readJourneyOutfits() {
  const outfits = new Set();
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(keyPrefix)) continue;
      const entry = key.slice(keyPrefix.length);
      if (!/^(week|release)\.\d{4}-\d{2}-\d{2}$/.test(entry)) continue;
      const reward = read(entry);
      if (reward?.outfit && reward.outfit === checkpointOutfits[reward.checkpoint]) outfits.add(reward.outfit);
    }
  } catch { /* Keep the regular wardrobe available when storage is blocked. */ }
  return outfits;
}

export function markJourneyPractice(date) {
  try {
    localStorage.setItem(keyPrefix + 'day.' + date, 'true');
    window.dispatchEvent(new Event('qimai-season-journey-change'));
    return true;
  } catch { return false; }
}

function releaseForWeek(monday, today) {
  return read('week.' + monday) ?? daysThrough(monday, today).map(day => read('release.' + day)).find(Boolean);
}

function trackFootprints(today, notes) {
  const byPractice = new Map(winterRoutes.map(route => [route.id, new Set()]));
  let recent = null;
  for (const note of notes) {
    const completeSessions = byPractice.get(note.officePractice);
    if (!completeSessions || note.date > today || note.demo || !Number.isFinite(note.seconds) || note.seconds <= 0) continue;
    if (note.status === 'complete' && note.seconds >= officePracticeSeconds) completeSessions.add(note.id);
    if (!recent || note.startedAt > recent.startedAt) recent = note;
  }

  const footprintProgress = [];
  const nextByPractice = {};
  let activeFootprint = 0;
  for (const route of winterRoutes) {
    const start = footprintProgress.length;
    const attempts = byPractice.get(route.id).size;
    footprintProgress.push(...route.points.map((_, index) =>
      Math.max(0, Math.min(practicesPerFootprint, attempts - index * practicesPerFootprint))));
    const next = Math.min(route.points.length - 1, Math.floor(attempts / practicesPerFootprint));
    nextByPractice[route.id] = start + next;
    if (recent?.officePractice === route.id) {
      const justCompleted = byPractice.get(route.id).has(recent.id);
      const lastCredit = Math.min(route.points.length - 1, Math.floor(Math.max(0, attempts - 1) / practicesPerFootprint));
      activeFootprint = start + (justCompleted ? lastCredit : next);
    }
  }
  const unlockedFootprints = footprintProgress.filter(count => count === practicesPerFootprint).length;
  return {footprintProgress, nextByPractice, unlockedFootprints, activeFootprint, latestPracticeNote:recent?.id};
}

export function buildJourney(today, {notes = [], records = {}, focusDays = new Map()} = {}) {
  let {term, season} = getSeasonReading(today);
  let start = journeyStart(term);
  while (today < start) {
    ({term, season} = getSeasonReading(offsetDate(term.startDate, -1)));
    start = journeyStart(term);
  }
  const route = routeForTerm(term.name);
  const monday = offsetDate(today, -((new Date(today).getUTCDay() + 6) % 7));
  const week = daysThrough(monday, today);
  const seasonDays = daysThrough(start, today);
  const completedNotes = notes.filter(note => note.status === 'complete' && !note.demo && Number.isFinite(note.seconds) && note.seconds > 0);
  const completedCourses = new Set(completedNotes.map(note => note.date));
  const hasPractice = day => completedCourses.has(day) || Boolean(read('day.' + day)) || focusDays.has(day);
  const stage = Math.min(routeLength, seasonDays.filter(hasPractice).length);
  const practiceCount = week.filter(hasPractice).length;
  const energy = week.reduce((total, day) => {
    const record = records[day];
    const sleep = record?.targetSleepHours > 0 && record.sleepHours >= record.targetSleepHours;
    const water = record?.targetWaterMl > 0 && record.waterMl >= record.targetWaterMl;
    const focus = focusDays.get(day) ?? 0;
    const exercise = Number(hasPractice(day)) * basePracticeEnergy + focus * 2;
    return total + Math.min(5, exercise + Number(sleep) + Number(water));
  }, 0);
  const released = releaseForWeek(monday, today);
  const claimed = new Set();
  const firstMonday = offsetDate(term.startDate, -((new Date(term.startDate).getUTCDay() + 6) % 7));
  for (const day of daysThrough(firstMonday, today)) {
    const reward = read('release.' + day) ?? read('week.' + day);
    if (reward?.termStart === term.startDate) claimed.add(reward.checkpoint);
  }
  if (released?.termStart === term.startDate) claimed.add(released.checkpoint);
  const latestStop = releaseStops.findLast(stop => stage >= stop);
  const checkpoint = latestStop && !claimed.has(latestStop) ? latestStop : null;
  return {today, term, season, monday, route, stage, practiceCount, energy, released, checkpoint, claimedStops: [...claimed],
    winterStages: winterProgress(term, start, stage, hasPractice), ...trackFootprints(today, notes),
    practicedToday: hasPractice(today), ready: Boolean(checkpoint) && energy >= energyTarget && !released};
}

export async function readJourney(today = todayInChina()) {
  return buildJourney(today, await readVitalityInputs());
}

export async function claimJourneyRelease() {
  const claim = async () => {
    const state = await readJourney();
    if (!state.ready) return null;
    const reward = {term: state.term.name, termStart: state.term.startDate, checkpoint: state.checkpoint,
      place: state.route[state.checkpoint - 1][0], practiceCount: state.practiceCount, date: state.today,
      outfit: checkpointOutfits[state.checkpoint]};
    localStorage.setItem(keyPrefix + 'week.' + state.monday, JSON.stringify(reward));
    window.dispatchEvent(new Event('qimai-season-journey-change'));
    return reward;
  };
  return navigator.locks ? navigator.locks.request('qimai-season-journey-release', claim) : claim();
}
