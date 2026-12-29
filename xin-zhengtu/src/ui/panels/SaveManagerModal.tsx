import React, { useEffect, useRef, useState } from 'react';
import { Copy, Download, HardDrive, RotateCcw, Save, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import type { PlayerHudSnapshot, SavePayloadV1, SaveSlotSummary } from '../../types/game';
import { decodeSaveFromCode, encodeSaveToCode, saveManager, type SaveSlotId } from '../../systems/SaveManager';
import { CLASS_SCHOOLS } from '../../data/classes';

interface SaveManagerModalProps {
  hud: PlayerHudSnapshot;
  buildSavePayload: () => SavePayloadV1;
  onApplySave: (payload: SavePayloadV1) => void;
  onClose: () => void;
}

const SLOT_LABELS: Record<SaveSlotId, string> = {
  auto: '专属自动存档槽（60秒静默 + 节点双备份）',
  manual_1: '手动存档槽位 #1',
  manual_2: '手动存档槽位 #2',
  manual_3: '手动存档槽位 #3',
};

export const SaveManagerModal: React.FC<SaveManagerModalProps> = ({
  hud,
  buildSavePayload,
  onApplySave,
  onClose,
}) => {
  const [slots, setSlots] = useState<SaveSlotSummary[]>([]);
  const [saveCodeInput, setSaveCodeInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const refreshSlots = async () => {
    const list = await saveManager.listSlots();
    setSlots(list);
  };

  useEffect(() => {
    void refreshSlots();
  }, []);

  const handleSaveSlot = async (slotId: SaveSlotId) => {
    try {
      const payload = buildSavePayload();
      await saveManager.saveSlot(slotId, payload, {
        powerScore: hud.powerScore,
        mapName: hud.mapName,
        starTier: hud.starTier,
      });
      await refreshSlots();
      setStatusMsg(`已安全写入【${SLOT_LABELS[slotId]}】（含校验和与 A/B 回滚备份）。`);
    } catch (err) {
      setStatusMsg(`保存失败：${(err as Error).message}`);
    }
  };

  const handleLoadSlot = async (slotId: SaveSlotId) => {
    try {
      const res = await saveManager.loadSlot(slotId);
      if (!res) {
        setStatusMsg('该槽位为空。');
        return;
      }
      onApplySave(res.payload);
      setStatusMsg(res.rolledBack ? '主档异常，已通过 A/B 备份无损回滚并载入！' : '读取存档成功！');
      onClose();
    } catch (err) {
      setStatusMsg(`读取失败：${(err as Error).message}`);
    }
  };

  const handleDeleteSlot = async (slotId: SaveSlotId) => {
    await saveManager.deleteSlot(slotId);
    await refreshSlots();
    setStatusMsg('已清空该存档槽位。');
  };

  const handleExportFile = () => {
    saveManager.downloadSaveFile(buildSavePayload());
    setStatusMsg('已导出加密压缩本地存档文件（.zt25d）。');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const payload = await saveManager.parseSaveFile(file);
      onApplySave(payload);
      await saveManager.saveSlot('auto', payload, {
        powerScore: hud.powerScore,
        mapName: hud.mapName,
        starTier: hud.starTier,
      });
      setStatusMsg(`成功导入文件 ${file.name}！`);
      onClose();
    } catch (err) {
      setStatusMsg(`文件导入失败：${(err as Error).message}`);
    }
  };

  const handleCopyCode = async () => {
    const code = encodeSaveToCode(buildSavePayload());
    try {
      await navigator.clipboard.writeText(code);
      setStatusMsg(`已复制一键跨端存档码（长度 ${code.length} 字符），可在微信/手机浏览器中秒传恢复！`);
    } catch {
      setSaveCodeInput(code);
      setStatusMsg('已生成存档码并填入下方输入框，请手动全选复制。');
    }
  };

  const handleImportCode = async () => {
    if (!saveCodeInput.trim()) return;
    try {
      const payload = decodeSaveFromCode(saveCodeInput);
      onApplySave(payload);
      await saveManager.saveSlot('auto', payload, {
        powerScore: hud.powerScore,
        mapName: hud.mapName,
        starTier: hud.starTier,
      });
      setStatusMsg('存档码校验通过并已成功恢复进度！');
      onClose();
    } catch (err) {
      setStatusMsg(`存档码导入失败：${(err as Error).message}`);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/72 backdrop-blur-xs p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl bg-[#0b0e16]/95 backdrop-blur-xl border border-[#d4af37]/45 shadow-[0_24px_70px_rgba(0,0,0,0.9)] text-slate-100 overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d4af37]/25">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-5 h-5 text-[#f3d485]" />
            <div>
              <h2 className="text-base font-bold tracking-wider text-[#f3dfb0]">
                IndexedDB 多槽位存档管理 · A/B 防损回滚 · PC/手机跨端互通
              </h2>
              <div className="text-[11px] text-emerald-300/85 flex items-center gap-1.5 mt-0.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Schema v1 版本兼容 · 切后台/打BOSS/锻造即时自动保存 · 校验和防损坏
              </div>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-white/8 hover:bg-white/20 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* 4 Save Slots (1 Auto + 3 Manual) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {slots.map((slot) => (
              <div
                key={slot.slotId}
                className={`rounded-xl p-3.5 border flex flex-col justify-between gap-3 ${
                  slot.slotId === 'auto'
                    ? 'bg-[#d4af37]/10 border-[#d4af37]/50'
                    : 'bg-[#0e121b] border-white/12'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-bold text-[#f3dfb0]">{SLOT_LABELS[slot.slotId]}</span>
                    {slot.savedAt && (
                      <span className="text-[10px] font-mono text-white/50">
                        {new Date(slot.savedAt).toLocaleString()}
                      </span>
                    )}
                  </div>
                  {slot.empty ? (
                    <div className="py-4 text-center text-xs text-white/35">空存档槽</div>
                  ) : (
                    <div className="text-xs space-y-1 text-white/80">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-amber-200">
                          {slot.characterName} · Lv.{slot.level} ({slot.school ? CLASS_SCHOOLS[slot.school].name : '武术系'})
                        </span>
                        <span className="font-mono text-amber-300">★{slot.starTier ?? 0}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-white/60">
                        <span>地图：{slot.mapName}</span>
                        <span className="font-mono">战力 {slot.powerScore?.toLocaleString()}</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex gap-1.5">
                  <button
                    onClick={() => void handleSaveSlot(slot.slotId)}
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#d4af37]/25 hover:bg-[#d4af37]/40 border border-[#d4af37]/50 text-amber-200 text-xs font-semibold cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> 覆盖保存
                  </button>
                  {!slot.empty && (
                    <>
                      <button
                        onClick={() => void handleLoadSlot(slot.slotId)}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-200 text-xs font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> 读取进度
                      </button>
                      <button
                        onClick={() => void handleDeleteSlot(slot.slotId)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/6 hover:bg-rose-500/25 text-white/65 hover:text-rose-200 cursor-pointer"
                        title="删除槽位"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Cross-Device File & Base64 Code Transfer */}
          <div className="rounded-xl p-4 bg-[#0e121b] border border-[#d4af37]/30 space-y-3">
            <h3 className="text-xs font-bold text-[#f3dfb0]">PC 与手机端跨设备无缝互通（.zt25d 文件 / 一键存档码）</h3>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleExportFile}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#d4af37] text-[#090b10] font-bold text-xs cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> 导出 .zt25d 本地文件
              </button>
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> 选择 .zt25d / .json 文件恢复
              </button>
              <button
                onClick={() => void handleCopyCode()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-500/25 hover:bg-sky-500/40 border border-sky-400/45 text-sky-200 text-xs font-semibold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> 一键复制跨端存档码
              </button>
              <input ref={fileRef} type="file" accept=".zt25d,.json,.txt" onChange={(e) => void handleImportFile(e)} className="hidden" />
            </div>

            <div className="flex gap-2">
              <input
                value={saveCodeInput}
                onChange={(e) => setSaveCodeInput(e.target.value)}
                placeholder="在此粘贴 ZT25D_V1:... 跨端存档码一键恢复进度"
                className="flex-1 px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#d4af37]"
              />
              <button
                onClick={() => void handleImportCode()}
                className="px-4 py-2 rounded-lg bg-emerald-500/80 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
              >
                导入存档码
              </button>
            </div>
          </div>

          {statusMsg && (
            <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-400/45 text-xs text-amber-200 text-center font-semibold">
              {statusMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
