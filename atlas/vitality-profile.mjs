export const vitalityProfileKey = 'qimai.atlas.vitality-profile.v1';
export const vitalityProfileEvent = 'qimai-vitality-profile-change';
export const vitalityTracks = ['heart', 'liver', 'spleen', 'lung', 'kidney'];

let memoryProfile;
const routineOptions = ['low-energy', 'low-rest', 'steady'];
const frequencies = ['0', '1', '2'];
const average = values => values.reduce((sum, value) => sum + Number(value), 0) / values.length;

export function startingProfile(answers) {
  const observations = vitalityTracks.map(track => answers[track]);
  if (observations.some(value => !frequencies.includes(value))) return null;
  const ratings = [answers.steady, answers.rest].filter(value => frequencies.includes(value));
  const tracks = vitalityTracks.filter(track => answers[track] === '2');
  const offset = Math.round(4 * (ratings.length ? average(ratings) - 1 : 1 - average(observations)));
  const profile = { value: 50 + offset, tracks };
  const focus = tracks[0] ?? vitalityTracks.find(track => answers[track] === '1');
  if (focus) profile.focus = focus;
  if (answers.rest === '0') profile.routine = 'low-rest';
  else if (answers.steady === '0') profile.routine = 'low-energy';
  else if (answers.steady === '2' && answers.rest === '2') profile.routine = 'steady';
  return profile;
}

export function readVitalityProfile() {
  let profile = memoryProfile;
  if (profile === undefined) {
    try { profile = JSON.parse(localStorage.getItem(vitalityProfileKey)); }
    catch { return null; }
  }
  if (!Number.isInteger(profile?.value) || profile.value < 46 || profile.value > 54 || !Array.isArray(profile.tracks)) return null;
  const result = { value: profile.value, tracks: vitalityTracks.filter(track => profile.tracks.includes(track)) };
  if (vitalityTracks.includes(profile.focus)) result.focus = profile.focus;
  if (routineOptions.includes(profile.routine)) result.routine = profile.routine;
  return result;
}

export function saveVitalityProfile(profile) {
  let saved = true;
  try {
    if (profile) localStorage.setItem(vitalityProfileKey, JSON.stringify(profile));
    else localStorage.removeItem(vitalityProfileKey);
    memoryProfile = undefined;
  } catch {
    memoryProfile = profile;
    saved = false;
  }
  window.dispatchEvent(new Event(vitalityProfileEvent));
  return saved;
}
