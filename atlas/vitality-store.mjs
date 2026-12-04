import { focusCreditsKey } from '../focus-timer.mjs';
import { listNotes } from '../practice-diary.mjs';
import { todayInChina } from './season-calendar.mjs';
import { focusBreaksByDay, summarize } from './vitality-model.mjs?v=practice-journal';
import { readVitalityProfile } from './vitality-profile.mjs?v=five-state';

export const vitalityRecordPrefix = 'qimai.atlas.vitality.v1.';

export function readVitalityRecords() {
  const records = {};
  const storage = window.localStorage;
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(vitalityRecordPrefix)) continue;
    const date = key.slice(vitalityRecordPrefix.length);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    try {
      const record = JSON.parse(storage.getItem(key));
      if (record && typeof record === 'object' && !Array.isArray(record)) records[date] = record;
    } catch { /* Ignore an unreadable entry; other days remain available. */ }
  }
  return records;
}

function readFocusCredits() {
  try {
    const credits = JSON.parse(window.localStorage.getItem(focusCreditsKey));
    return credits && typeof credits === 'object' && !Array.isArray(credits) ? credits : null;
  }
  catch { return null; }
}

function practicedDays(notes, excludedNote = null) {
  return new Set(notes.filter(note => note.id !== excludedNote && note.seconds > 0 &&
    note.moves.some(move => move?.status === 'verified' || move?.status === 'followed')).map(note => note.date));
}

async function readSnapshot() {
  let records = {};
  let storageUnavailable = false;
  try { records = readVitalityRecords(); }
  catch { storageUnavailable = true; }
  const notes = await listNotes();
  return { records, notes, focusCredits: readFocusCredits(), storageUnavailable };
}

export async function readVitalityInputs() {
  const { records, notes, focusCredits, storageUnavailable } = await readSnapshot();
  return { records, notes, practiceDays: practicedDays(notes), focusDays: focusBreaksByDay(focusCredits), storageUnavailable };
}

export async function readVitalityValue() {
  const { records, practiceDays, focusDays, storageUnavailable } = await readVitalityInputs();
  return storageUnavailable ? null : summarize(records, practiceDays, todayInChina(), focusDays, readVitalityProfile()).value;
}

export async function readPracticeVitalityChange(noteId, focusCycleId) {
  const { records, notes, focusCredits, storageUnavailable } = await readSnapshot();
  if (storageUnavailable) return null;
  const today = todayInChina();
  const profile = readVitalityProfile();
  const without = { ...focusCredits };
  if (focusCycleId) delete without[focusCycleId];
  // Both totals use the same records and profile. Only this attempt's entries differ.
  const before = summarize(records, practicedDays(notes, noteId), today, focusBreaksByDay(without), profile);
  const after = summarize(records, practicedDays(notes), today, focusBreaksByDay(focusCredits), profile);
  return after.value - before.value;
}
