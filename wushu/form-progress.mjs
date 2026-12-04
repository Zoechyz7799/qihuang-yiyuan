import { countCompletedPractices, savePractice } from '../practice-diary.mjs';

const courseKey = 'wushu-desk/wei1';
const revealKey = 'qimai.wushu.desk.wei1.revealed';
let revealedHere = false;

export function readFormProgress() {
  const completedCount = countCompletedPractices(courseKey);
  let revealed = revealedHere;
  try { revealed ||= localStorage.getItem(revealKey) === '1'; } catch {}
  return { completedCount, revealed: completedCount > 0 && revealed };
}

export function recordFormPractice({ id, startedAt, method, name }) {
  const start = new Date(startedAt);
  return savePractice({
    id,
    revision: 1,
    startedAt,
    date: [start.getFullYear(), start.getMonth()+1, start.getDate()]
      .map(part => String(part).padStart(2,'0')).join('-'),
    endedAt: new Date().toISOString(),
    seconds: 60,
    kind: 'single',
    mode: 'standing',
    method,
    scene: 'default',
    title: name,
    moves: [{ id: 'wei1', name, status: 'followed' }],
    status: 'complete',
    points: 0,
    coins: 0,
    courseKey,
  });
}

export function revealFormCard() {
  if (!readFormProgress().completedCount) return;
  revealedHere = true;
  try { localStorage.setItem(revealKey, '1'); } catch {}
}
