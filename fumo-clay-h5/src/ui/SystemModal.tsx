import React, { useEffect, useRef, useState } from 'react';
import { X, Save, FolderOpen, Download, Upload, Trash2, Home } from 'lucide-react';
import {
  AUTO_SAVE_SLOT,
  MANUAL_SLOTS,
  deleteSaveSlot,
  exportSaveJson,
  listAllSaves,
  parseImportedSaveJson,
} from '@/core/saveDb';
import type { SaveSlotData } from '@/data/types';

interface SystemModalProps {
  onClose: () => void;
  onSaveSlot: (slotId: number) => Promise<void>;
  onLoadSlot: (save: SaveSlotData) => void;
  onReturnTitle: () => void;
}

export const SystemModal: React.FC<SystemModalProps> = ({
  onClose,
  onSaveSlot,
  onLoadSlot,
  onReturnTitle,
}) => {
  const [saves, setSaves] = useState<SaveSlotData[]>([]);
  const [msg, setMsg] = useState<string>('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const refresh = async () => {
    const all = await listAllSaves();
    setSaves(all);
  };

  useEffect(() => {
    refresh();
  }, []);

  const findSlot = (id: number) => saves.find((s) => s.slotId === id);

  const handleSave = async (slotId: number) => {
    await onSaveSlot(slotId);
    await refresh();
    setMsg(`已保存至存档槽位 ${slotId}（IndexedDB）！`);
  };

  const handleDelete = async (slotId: number) => {
    await deleteSaveSlot(slotId);
    await refresh();
    setMsg(`已清空存档槽位 ${slotId}。`);
  };

  const handleExport = (save: SaveSlotData) => {
    const blob = new Blob([exportSaveJson(save)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fumoji-slot-${save.slotId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg(`已导出槽位 ${save.slotId} 备份文件！`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = parseImportedSaveJson(txt);
      onLoadSlot(parsed);
      onClose();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : '导入失败');
    }
  };

  const allSlotIds = [AUTO_SAVE_SLOT, ...MANUAL_SLOTS];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-3 sm:p-6 pointer-events-auto">
      <div className="clay-panel w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-amber-200/20">
          <h3 className="text-base font-black text-amber-200">系统设置与本地存档（IndexedDB）</h3>
          <button type="button" onClick={onClose} className="clay-btn p-1.5">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3">
          {msg && (
            <div className="rounded-xl bg-emerald-900/50 border border-emerald-400/50 px-3 py-2 text-xs text-emerald-200 font-bold">
              {msg}
            </div>
          )}

          {/* Save slots */}
          <div className="space-y-2">
            {allSlotIds.map((slotId) => {
              const rec = findSlot(slotId);
              const isAuto = slotId === AUTO_SAVE_SLOT;
              return (
                <div
                  key={slotId}
                  className="rounded-2xl bg-stone-900/60 border border-amber-200/20 p-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-extrabold text-amber-100">
                      {isAuto ? '自动存档（进图/战后自动更新）' : `手动存档槽位 ${slotId}`}
                    </div>
                    {rec ? (
                      <div className="text-[11px] text-amber-200/75 mt-0.5">
                        {rec.mapName} · 队伍 {rec.party.map((h) => `${h.name}Lv.${h.level}`).join(' / ')} · {rec.gold}文 ·{' '}
                        {new Date(rec.savedAt).toLocaleString()}
                      </div>
                    ) : (
                      <div className="text-[11px] text-stone-500 mt-0.5">（空槽位）</div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!isAuto && (
                      <button
                        type="button"
                        onClick={() => handleSave(slotId)}
                        className="clay-btn clay-btn-accent px-2.5 py-1 text-xs font-bold flex items-center gap-1"
                      >
                        <Save className="w-3.5 h-3.5" /> 存档
                      </button>
                    )}
                    {rec && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onLoadSlot(rec);
                            onClose();
                          }}
                          className="clay-btn clay-btn-jade px-2.5 py-1 text-xs font-bold flex items-center gap-1"
                        >
                          <FolderOpen className="w-3.5 h-3.5" /> 读档
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExport(rec)}
                          title="导出 JSON 备份"
                          className="clay-btn p-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(slotId)}
                          title="删除存档"
                          className="clay-btn p-1.5 text-rose-300"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Import + Controls + Title */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200/20">
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleImportFile}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="clay-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" /> 导入 JSON 存档备份
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="clay-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 text-rose-200"
              >
                <Home className="w-3.5 h-3.5" /> 返回标题画面
              </button>
            </div>
            <div className="text-[11px] text-amber-200/70">
              键位：WASD/方向键移动 · 点击地面寻路 · Space/Enter 交互 · 1-4/ESC 菜单
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
