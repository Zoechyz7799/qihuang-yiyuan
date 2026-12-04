export const wuliProgressKey = 'qimai.wuli.progression.v2';
export const wuliEnergyLimit = 5;
export const wuliGates = [0, 15, 35];

const styles = [
  { id: 'pine', name: '松烟行衣', color: '#6d9b86' },
  { id: 'cloud', name: '白云行衣', color: '#d7d1b8' },
  { id: 'ember', name: '丹霞行衣', color: '#cb785b' },
  { id: 'lake', name: '烟湖行衣', color: '#7199af' },
];
const forms = [
  { id: 'soft-shoulder', name: '沉肩松肘', note: '跟随关内演示观察肩膀和手肘如何放松。' },
  { id: 'soft-step', name: '松膝移重', note: '跟随关内演示观察收势时的站稳与重心转换。' },
  { id: 'gather-hands', name: '合掌归中', note: '跟随关内演示观察前臂怎样回到胸前。' },
  { id: 'awareness', name: '防身课堂 · 避险与求助', note: '看到风险时优先离开，前往有人的地方，并在安全处联系可信的人或当地紧急服务。' },
];
export const wuliBranches = [
  { id: 'taiji', name: '太极拳', note: '太极拳支线 · 柔和舒展与重心练习' },
  { id: 'jian', name: '太极剑', note: '太极剑支线 · 武术文化与礼仪卡' },
  { id: 'safety', name: '武术防身术', note: '防身支线 · 环境觉察、避险与求助' },
];

const pools = [
  { limit: .70, kind: '皮肤', cards: styles },
  { limit: .95, kind: '招式／教学', cards: forms },
  { limit: 1, kind: '武术门类', cards: wuliBranches },
];
export const wuliCards = pools.flatMap(({ kind, cards }) => cards.map(card => ({ ...card, kind })));

let fallback;

function today() {
  return new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Hong_Kong', dateStyle: 'short'}).format(new Date());
}

export function readWuliState(legacyCleared = 0) {
  let stored;
  try { stored = JSON.parse(localStorage.getItem(wuliProgressKey)) ?? fallback; }
  catch { stored = fallback; }
  const day = today();
  if (!stored) return {
    day, energy: wuliEnergyLimit, power: wuliGates[Math.min(legacyCleared, wuliGates.length - 1)],
    cleared: legacyCleared, draws: 0, cards: {}, skin: '',
  };
  return stored.day === day ? stored : { ...stored, day, energy: wuliEnergyLimit };
}

export function changeWuliState(legacyCleared, change) {
  const commit = () => {
    const progress = readWuliState(legacyCleared);
    const value = change(progress);
    fallback = progress;
    try { localStorage.setItem(wuliProgressKey, JSON.stringify(progress)); }
    catch { /* Keep progress in memory when storage is unavailable. */ }
    return { progress, value };
  };
  return navigator.locks ? navigator.locks.request(wuliProgressKey, commit) : Promise.resolve(commit());
}

export function drawWuliCard(progress, random = Math.random) {
  if (progress.draws < 1) return null;
  const randomValue = random();

  const pool = pools.find(({ limit }) => randomValue < limit);
  const newCards = pool.cards.filter(card => !progress.cards[card.id]);
  const choices = newCards.length ? newCards : pool.cards;
  const card = choices[Math.floor(random() * choices.length)];
  progress.draws -= 1;
  progress.cards[card.id] = (progress.cards[card.id] || 0) + 1;
  return { ...card, kind: pool.kind, first: progress.cards[card.id] === 1 };
}
