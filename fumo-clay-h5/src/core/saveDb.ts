import Dexie, { type Table } from 'dexie';
import type { SaveSlotData } from '@/data/types';

class FumoSaveDatabase extends Dexie {
  saves!: Table<SaveSlotData, number>;

  constructor() {
    super('fumo-clay-h5-db');
    this.version(1).stores({
      saves: 'slotId, savedAt',
    });
  }
}

const db = new FumoSaveDatabase();

export const AUTO_SAVE_SLOT = 0;
export const MANUAL_SLOTS = [1, 2, 3, 4];

export async function saveToSlot(slotId: number, data: Omit<SaveSlotData, 'slotId' | 'savedAt'>): Promise<SaveSlotData> {
  const record: SaveSlotData = {
    ...data,
    slotId,
    savedAt: Date.now(),
  };
  await db.saves.put(record);
  return record;
}

export async function loadFromSlot(slotId: number): Promise<SaveSlotData | undefined> {
  return db.saves.get(slotId);
}

export async function listAllSaves(): Promise<SaveSlotData[]> {
  return db.saves.orderBy('slotId').toArray();
}

export async function deleteSaveSlot(slotId: number): Promise<void> {
  await db.saves.delete(slotId);
}

export function exportSaveJson(save: SaveSlotData): string {
  return JSON.stringify({ version: 1, game: 'fumo-clay-h5', data: save }, null, 2);
}

export function parseImportedSaveJson(raw: string): SaveSlotData {
  const parsed = JSON.parse(raw);
  const candidate = parsed?.data ?? parsed;
  if (!candidate || typeof candidate.mapId !== 'string' || !Array.isArray(candidate.party)) {
    throw new Error('无效的《伏魔记》存档 JSON 文件');
  }
  return candidate as SaveSlotData;
}
