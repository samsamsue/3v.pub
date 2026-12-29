import React, { useState } from 'react';
import { Flame, Footprints, Sparkles, X } from 'lucide-react';
import type { PlayerHudSnapshot } from '../../types/game';
import { MOUNT_TIERS, QILIN_STAGES } from '../../data/worldContent';

interface PetMountModalProps {
  hud: PlayerHudSnapshot;
  onClose: () => void;
  onEvolvePet: () => string;
  onUnlockOrEquipMount: (tier: number) => string;
  onToggleMount: () => void;
}

export const PetMountModal: React.FC<PetMountModalProps> = ({
  hud,
  onClose,
  onEvolvePet,
  onUnlockOrEquipMount,
  onToggleMount,
}) => {
  const [msg, setMsg] = useState<string | null>(null);
  const currQilin = QILIN_STAGES[hud.pet.stage];
  const stages = (['infant', 'growth', 'awakened'] as const).map((s) => ({ key: s, ...QILIN_STAGES[s] }));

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
            <Flame className="w-5 h-5 text-orange-400" />
            <h2 className="text-base font-bold tracking-wider text-[#f3dfb0]">
              神兽赤炎麒麟三阶进化 · 九州战骑系统
            </h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-white/8 hover:bg-white/20 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Qilin 3-Stage Evolution */}
          <div className="rounded-xl p-4 bg-[#0e121b] border border-orange-500/30">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-bold text-orange-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" /> {hud.pet.name}（Lv.{hud.pet.level}）
                </h3>
                <p className="text-xs text-white/65 mt-0.5">{currQilin.skillDesc}</p>
              </div>
              <div className="text-right text-xs font-mono">
                <div className="text-amber-300">主角光环：暴击 +{hud.pet.auraCritBonus}% · 攻击 +{hud.pet.auraAtkBonus}%</div>
                <div className="text-white/55">神兽攻击 {hud.pet.atk} · 气血 {hud.pet.maxHp}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
              {stages.map((st) => {
                const isCurrent = st.key === hud.pet.stage;
                return (
                  <div
                    key={st.key}
                    className={`rounded-lg p-3 border ${
                      isCurrent
                        ? 'bg-orange-500/15 border-orange-400'
                        : 'bg-black/35 border-white/10 opacity-75'
                    }`}
                  >
                    <div className="text-[11px] text-orange-300 font-semibold">{st.label}</div>
                    <div className="text-sm font-bold text-white mt-0.5">{st.name}</div>
                    <div className="text-[11px] text-amber-200 mt-1.5 font-mono">
                      光环：暴击+{st.auraCritBonus}% / 攻击+{st.auraAtkBonus}%
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
              <div className="text-xs text-white/65">
                {hud.pet.stage === 'awakened'
                  ? '已觉醒为太古圣兽最终形态！'
                  : `进阶消耗：升星石 ×${currQilin.evolveStonesCost} + 银两 ${currQilin.evolveSilverCost.toLocaleString()}`}
              </div>
              <button
                onClick={() => setMsg(onEvolvePet())}
                disabled={hud.pet.stage === 'awakened'}
                className="px-4 py-2 rounded-lg bg-gradient-to-b from-[#f97316] to-[#b91c1c] text-white font-bold text-xs hover:brightness-110 disabled:opacity-40 cursor-pointer"
              >
                {hud.pet.stage === 'awakened' ? '已达觉醒巅峰' : '血脉进化 · 形态跃升'}
              </button>
            </div>
          </div>

          {/* 4 Mount Tiers */}
          <div className="rounded-xl p-4 bg-[#0e121b] border border-[#d4af37]/30">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#f3dfb0] flex items-center gap-1.5">
                <Footprints className="w-4 h-4 text-sky-400" /> 战骑坐骑（快捷上/下马：T 键）
              </h3>
              <button
                onClick={onToggleMount}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  hud.mount.mounted
                    ? 'bg-sky-500/25 border border-sky-400 text-sky-200'
                    : 'bg-white/10 text-white/75'
                }`}
              >
                {hud.mount.mounted ? `骑乘中：${hud.mount.name}` : '当前步行 · 点击上马'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {MOUNT_TIERS.map((m) => {
                const unlocked = m.tier <= hud.unlockedMountTier;
                const equipped = hud.mount.tier === m.tier;
                return (
                  <div
                    key={m.id}
                    className={`rounded-lg p-3 border flex flex-col justify-between gap-2 ${
                      equipped ? 'bg-[#d4af37]/15 border-[#d4af37]' : 'bg-black/35 border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-amber-200">{m.name}</span>
                        <span className="text-sky-300 font-mono">+{m.speedBonusPct}%</span>
                      </div>
                      <p className="text-[11px] text-white/65 mt-1">{m.desc}</p>
                    </div>
                    <button
                      onClick={() => setMsg(onUnlockOrEquipMount(m.tier))}
                      className={`w-full py-1.5 rounded text-xs font-bold cursor-pointer ${
                        equipped
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                          : unlocked
                          ? 'bg-[#d4af37]/25 hover:bg-[#d4af37]/40 text-amber-200 border border-[#d4af37]/50'
                          : 'bg-white/10 hover:bg-white/20 text-white/80'
                      }`}
                    >
                      {equipped ? '已出战坐骑' : unlocked ? '骑乘该坐骑' : `驯服 (${m.costSilver.toLocaleString()} 银)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {msg && (
            <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-400/45 text-xs text-amber-200 text-center font-semibold">
              {msg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
