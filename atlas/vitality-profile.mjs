export const vitalityProfileKey = 'qimai.atlas.vitality-profile.v1';
export const vitalityProfileEvent = 'qimai-vitality-profile-change';
export const vitalityTracks = ['heart', 'liver', 'spleen', 'lung', 'kidney'];
export const observationPoints = [18, 12, 6];
export const restPoints = [-3, 0, 3];

let memoryProfile;
const routineOptions = ['low-energy', 'low-rest', 'steady'];
const frequencies = ['0', '1', '2'];
const sum = values => values.reduce((total, value) => total + value, 0);

export function startingProfile(answers) {
  if (vitalityTracks.some(track => !frequencies.includes(answers[track]))) return null;

  const observations = Object.fromEntries(vitalityTracks.map(track => [track, observationPoints[answers[track]]]));
  const energy = frequencies.includes(answers.steady) ? restPoints[answers.steady] : 0;
  const sleep = frequencies.includes(answers.rest) ? restPoints[answers.rest] : 0;
  const tracks = vitalityTracks.filter(track => answers[track] === '2');
  const value = sum(Object.values(observations)) + energy + sleep;
  const profile = { value, tracks, breakdown: { observations, energy, sleep } };
  const focus = tracks[0] ?? vitalityTracks.find(track => answers[track] === '1');
  if (focus) profile.focus = focus;
  if (answers.rest === '0') profile.routine = 'low-rest';
  else if (answers.steady === '0') profile.routine = 'low-energy';
  else if (answers.steady === '2' && answers.rest === '2') profile.routine = 'steady';
  return profile;
}

const validValue = value => Number.isInteger(value) && value >= 0 && value <= 100;
const validTime = value => typeof value === 'string' && Number.isFinite(Date.parse(value));

function readCheckIns(profile) {
  const checkIns = Array.isArray(profile.checkIns) ? profile.checkIns : [];
  const valid = checkIns.filter((item, index) => validValue(item?.value)
    && (validTime(item.at) || (index === 0 && item.at === null)));
  // Older versions persisted only the most recent score and no measurement date.
  return valid.length ? valid.map(({value, at}) => ({value, at})) : [{value: profile.value, at: null}];
}

export function readVitalityProfile() {
  let profile = memoryProfile;
  if (profile === undefined) {
    try { profile = JSON.parse(localStorage.getItem(vitalityProfileKey)); }
    catch { return null; }
  }
  if (!validValue(profile?.value) || !Array.isArray(profile.tracks)) return null;
  const result = {
    value: profile.value,
    tracks: vitalityTracks.filter(track => profile.tracks.includes(track)),
    checkIns: readCheckIns(profile),
  };
  if (vitalityTracks.includes(profile.focus)) result.focus = profile.focus;
  if (routineOptions.includes(profile.routine)) result.routine = profile.routine;
  const { observations, energy, sleep } = profile.breakdown ?? {};
  if (vitalityTracks.every(track => observationPoints.includes(observations?.[track]))
    && restPoints.includes(energy) && restPoints.includes(sleep)) {
    const total = sum(vitalityTracks.map(track => observations[track])) + energy + sleep;
    if (total === result.value) result.breakdown = {observations, energy, sleep};
  }
  return result;
}

export function saveVitalityProfile(profile) {
  const previous = readVitalityProfile();
  const next = profile ? {
    ...profile,
    checkIns: [...(previous?.checkIns ?? []), {value: profile.value, at: new Date().toISOString()}],
  } : null;
  let saved = true;
  try {
    if (next) localStorage.setItem(vitalityProfileKey, JSON.stringify(next));
    else localStorage.removeItem(vitalityProfileKey);
    memoryProfile = undefined;
  } catch {
    memoryProfile = next;
    saved = false;
  }
  window.dispatchEvent(new Event(vitalityProfileEvent));
  return saved;
}
