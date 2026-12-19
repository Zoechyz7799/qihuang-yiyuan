import { dailyScore, earnsPracticeCredit, meterAfter } from './vitality-model.mjs?v=checkin2';

function validDay(date) {
  const time = Date.parse(date + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date;
}

function earlierDayScores({ records, sessions, focusDays, today }) {
  const dates = new Set([...Object.keys(records), ...sessions.keys(), ...focusDays.keys()]);
  const earlier = new Map();
  let offset = 0;
  let low = 0;
  let high = 100;
  for (const day of [...dates].sort()) {
    if (!validDay(day) || day > today) continue;
    // Cumulative daily scores add an offset and clamp the result. Keep that
    // equivalent transform so a retake can change the starting score of later points.
    earlier.set(day, {offset, low, high});
    const practiced = sessions.get(day)?.some(point => earnsPracticeCredit(point.note)) ?? false;
    const points = dailyScore(records[day], practiced, focusDays.get(day)).total;
    offset += points;
    low = meterAfter(low, points);
    high = meterAfter(high, points);
  }
  return earlier;
}

const tightness = value => Number.isInteger(value) && value >= 0 && value <= 10 ? value : null;

export function buildPracticeTrend({ notes, records, focusDays, focusCredits, profile, today }) {
  const assessments = (profile?.checkIns ?? []).map(checkIn => ({
    ...checkIn,
    time: checkIn.at === null ? -Infinity : Date.parse(checkIn.at),
  })).sort((a, b) => a.time - b.time);
  const first = assessments[0];
  const points = notes.map(note => {
    const end = [note.endedAt, note.startedAt].find(at => Number.isFinite(Date.parse(at))) ?? null;
    const time = Date.parse(end);
    return {
      id: note.id,
      note,
      date: note.date,
      at: end,
      time: Number.isFinite(time) ? time : Date.parse(note.date + 'T00:00:00Z'),
      seconds: Number.isFinite(note.seconds) && note.seconds >= 0 ? note.seconds : null,
      before: tightness(note.tightnessBefore),
      after: tightness(note.tightnessAfter),
      vitality: null,
    };
  }).sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));

  const sessions = new Map();
  for (const point of points) {
    if (!sessions.has(point.date)) sessions.set(point.date, []);
    sessions.get(point.date).push(point);
  }
  const earlier = earlierDayScores({records, sessions, focusDays, today});
  const doneDays = new Set();
  const focusThroughSession = new Map();
  let nextAssessment = 0;
  let assessment = null;
  for (const point of points) {
    while (nextAssessment < assessments.length && assessments[nextAssessment].time <= point.time) {
      assessment = assessments[nextAssessment++];
    }
    if (earnsPracticeCredit(point.note)) doneDays.add(point.date);
    const cycle = point.note.focusCycleId;
    if (point.note.status === 'complete' && cycle && focusCredits?.[cycle] === point.date) {
      if (!focusThroughSession.has(point.date)) focusThroughSession.set(point.date, new Set());
      focusThroughSession.get(point.date).add(cycle);
    }
    const prefix = earlier.get(point.date);
    if (!assessment || !prefix) continue;
    const beforeDate = Math.min(prefix.high, Math.max(prefix.low, assessment.value + prefix.offset));
    // Legacy Pomodoro credits have a day but no session identifier. They feed
    // the day totals and later dates without inventing a time for the credit.
    const focusCount = focusThroughSession.get(point.date)?.size ?? 0;
    const score = dailyScore(records[point.date], doneDays.has(point.date), focusCount);
    point.vitality = meterAfter(beforeDate, score.total);
    point.checkInValue = assessment.value;
    point.checkInIndex = nextAssessment - 1;
  }
  if (first) {
    const baseline = { id: 'baseline', date: first.at?.slice(0, 10), at: first.at, time: first.time,
      vitality: first.value, seconds: null, before: null, after: null };
    const next = points.findIndex(point => point.time >= baseline.time);
    points.splice(next === -1 ? points.length : next, 0, baseline);
  }
  return points;
}
