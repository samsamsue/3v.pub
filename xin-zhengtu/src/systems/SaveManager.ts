import Dexie, { type Table } from 'dexie';
import LZString from 'lz-string';
import type { SavePayloadV1, SaveSlotSummary } from '../types/game';

/**
 * IndexedDB Multi-Slot Save System with A/B Rollback Protection & Cross-Device Import/Export (PRD 3.6)
 * - 1 Auto Slot ('auto') + 3 Manual Slots ('manual_1', 'manual_2', 'manual_3')
 * - Every write keeps an A/B backup snapshot + checksum; corrupted primary auto-rolls back cleanly!
 * - Supports `.zt25d` file export/import and one-click Base64 compressed save codes.
 * - Includes `schemaVersion` migration pipeline so older saves never break.
 */

export type SaveSlotId = 'auto' | 'manual_1' | 'manual_2' | 'manual_3';

interface StoredSaveRecord {
  slotId: SaveSlotId;
  primaryCompressed: string;
  primaryChecksum: string;
  backupCompressed?: string;
  backupChecksum?: string;
  summary: SaveSlotSummary;
  updatedAt: number;
}

class XinZhengtuDB extends Dexie {
  saves!: Table<StoredSaveRecord, SaveSlotId>;

  constructor() {
    super('XinZhengtu25D_DB');
    this.version(1).stores({
      saves: 'slotId, updatedAt',
    });
  }
}

const db = new XinZhengtuDB();

export function computeChecksum(raw: string): string {
  // Fast deterministic FNV-1a 32-bit hex checksum
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function migrateSavePayload(rawObj: unknown): SavePayloadV1 {
  const data = rawObj as Partial<SavePayloadV1> & { schemaVersion?: number };
  if (!data || typeof data !== 'object' || !data.player) {
    throw new Error('存档数据结构损坏或版本不兼容');
  }
  // Future migrations go here (v1 -> v2, etc.)
  return {
    ...(data as SavePayloadV1),
    schemaVersion: 1,
    dailyCounters: data.dailyCounters ?? {
      escortUsed: 0,
      spyUsed: 0,
      dragonLairUsed: 0,
    },
    towerMaxFloor: data.towerMaxFloor ?? 1,
  };
}

export function encodeSaveToCode(payload: SavePayloadV1): string {
  const body = JSON.stringify({ ...payload, checksum: '' });
  const checksum = computeChecksum(body);
  const full: SavePayloadV1 = { ...payload, checksum };
  const compressed = LZString.compressToBase64(JSON.stringify(full));
  return `ZT25D_V1:${compressed}`;
}

export function decodeSaveFromCode(code: string): SavePayloadV1 {
  const trimmed = code.trim();
  let jsonStr: string | null = null;

  if (trimmed.startsWith('ZT25D_V1:')) {
    const b64 = trimmed.slice('ZT25D_V1:'.length);
    jsonStr = LZString.decompressFromBase64(b64);
  } else if (trimmed.startsWith('{')) {
    jsonStr = trimmed;
  } else {
    jsonStr = LZString.decompressFromBase64(trimmed);
  }

  if (!jsonStr) {
    throw new Error('无法解压存档码，请确认复制完整。');
  }
  const parsed = JSON.parse(jsonStr) as SavePayloadV1;
  if (parsed.checksum) {
    const expected = computeChecksum(JSON.stringify({ ...parsed, checksum: '' }));
    if (expected !== parsed.checksum) {
      throw new Error('存档校验和（Checksum）不匹配，数据可能已损坏。');
    }
  }
  return migrateSavePayload(parsed);
}

export class SaveManager {
  public async saveSlot(
    slotId: SaveSlotId,
    payload: SavePayloadV1,
    summaryMeta: { powerScore: number; mapName: string; starTier: number }
  ): Promise<void> {
    const now = Date.now();
    const bodyForHash = JSON.stringify({ ...payload, savedAt: now, checksum: '' });
    const checksum = computeChecksum(bodyForHash);
    const finalized: SavePayloadV1 = {
      ...payload,
      savedAt: now,
      checksum,
    };
    const compressed = LZString.compressToUTF16(JSON.stringify(finalized));

    const existing = await db.saves.get(slotId);
    const summary: SaveSlotSummary = {
      slotId,
      empty: false,
      characterName: finalized.player.name,
      school: finalized.player.school,
      level: finalized.player.level,
      powerScore: summaryMeta.powerScore,
      mapName: summaryMeta.mapName,
      starTier: summaryMeta.starTier,
      savedAt: finalized.savedAt,
    };

    // A/B Dual-Backup Rollback: keep previous primary as backup snapshot before overwriting!
    const record: StoredSaveRecord = {
      slotId,
      primaryCompressed: compressed,
      primaryChecksum: checksum,
      backupCompressed: existing?.primaryCompressed,
      backupChecksum: existing?.primaryChecksum,
      summary,
      updatedAt: finalized.savedAt,
    };

    await db.saves.put(record);
  }

  public async loadSlot(slotId: SaveSlotId): Promise<{ payload: SavePayloadV1; rolledBack: boolean } | null> {
    const rec = await db.saves.get(slotId);
    if (!rec) return null;

    // Try primary first
    try {
      const json = LZString.decompressFromUTF16(rec.primaryCompressed);
      if (!json) throw new Error('Primary decompress failed');
      const parsed = JSON.parse(json) as SavePayloadV1;
      const calc = computeChecksum(JSON.stringify({ ...parsed, checksum: '' }));
      if (calc !== rec.primaryChecksum) throw new Error('Primary checksum mismatch');
      return { payload: migrateSavePayload(parsed), rolledBack: false };
    } catch {
      // Automatic A/B rollback to previous verified backup snapshot!
      if (rec.backupCompressed && rec.backupChecksum) {
        const bJson = LZString.decompressFromUTF16(rec.backupCompressed);
        if (bJson) {
          const bParsed = JSON.parse(bJson) as SavePayloadV1;
          const bCalc = computeChecksum(JSON.stringify({ ...bParsed, checksum: '' }));
          if (bCalc === rec.backupChecksum) {
            return { payload: migrateSavePayload(bParsed), rolledBack: true };
          }
        }
      }
      throw new Error(`存档槽位 [${slotId}] 主备份与回滚快照均已损坏`);
    }
  }

  public async listSlots(): Promise<SaveSlotSummary[]> {
    const allIds: SaveSlotId[] = ['auto', 'manual_1', 'manual_2', 'manual_3'];
    const rows = await db.saves.toArray();
    const map = new Map(rows.map((r) => [r.slotId, r.summary]));
    return allIds.map(
      (id) =>
        map.get(id) ?? {
          slotId: id,
          empty: true,
        }
    );
  }

  public async deleteSlot(slotId: SaveSlotId): Promise<void> {
    await db.saves.delete(slotId);
  }

  public downloadSaveFile(payload: SavePayloadV1): void {
    const code = encodeSaveToCode(payload);
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateTag = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `xinzhengtu_${payload.player.name}_Lv${payload.player.level}_${dateTag}.zt25d`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  public async parseSaveFile(file: File): Promise<SavePayloadV1> {
    const text = await file.text();
    return decodeSaveFromCode(text);
  }
}

export const saveManager = new SaveManager();
