/**
 * 艾宾浩斯间隔重复记忆引擎与学情追踪（纯本地 localStorage）
 */
export type MasteryLevel = 0 | 1 | 2 | 3;

export interface MemoryRecord {
  id: string;
  unitId: string;
  label: string;
  zh: string;
  level: MasteryLevel;
  mistakes: number;
  nextReviewAt: number;
}

export interface MasteryStore {
  currentUnitId: string;
  totalStars: number;
  heSheMistakes: number;
  completedScenes: string[];
  builtPuzzles: string[];
  chantsDone: string[];
  records: Record<string, MemoryRecord>;
}

const KEY = 'oxford_1a_3d_cinema_v4';

export function loadStore(): MasteryStore {
  const def: MasteryStore = {
    currentUnitId: 'u1',
    totalStars: 0,
    heSheMistakes: 0,
    completedScenes: [],
    builtPuzzles: [],
    chantsDone: [],
    records: {},
  };
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...def, ...JSON.parse(raw) } : def;
  } catch {
    return def;
  }
}

export function saveStore(s: MasteryStore): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}

export function recordResult(
  store: MasteryStore,
  unitId: string,
  id: string,
  label: string,
  zh: string,
  correct: boolean,
  isHeShe = false
): void {
  const k = `${unitId}:${id}`;
  const prev = store.records[k] || { id, unitId, label, zh, level: 0 as MasteryLevel, mistakes: 0, nextReviewAt: 0 };
  if (correct) {
    prev.level = Math.min(3, prev.level + 1) as MasteryLevel;
    prev.nextReviewAt = Date.now() + prev.level * 12 * 3600_000;
    store.totalStars += 1;
  } else {
    prev.mistakes += 1;
    prev.level = Math.max(0, prev.level - 1) as MasteryLevel;
    prev.nextReviewAt = Date.now();
    if (isHeShe) store.heSheMistakes += 1;
  }
  store.records[k] = prev;
  saveStore(store);
}

export function getWeakItems(store: MasteryStore): MemoryRecord[] {
  return Object.values(store.records)
    .filter((r) => r.mistakes > 0 || r.level < 2)
    .sort((a, b) => b.mistakes * 20 + (3 - b.level) * 10 - (a.mistakes * 20 + (3 - a.level) * 10))
    .slice(0, 6);
}
