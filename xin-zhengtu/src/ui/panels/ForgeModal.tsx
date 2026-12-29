import React, { useEffect, useState } from 'react';
import { ArrowRightLeft, Flame, Gem, RefreshCw, ShieldCheck, Sparkles, Star, X } from 'lucide-react';
import type { EquipSlot, PlayerHudSnapshot } from '../../types/game';
import { ALL_EQUIP_SLOTS, getEnhanceCost, SLOT_LINK_NEXT } from '../../systems/EquipmentSystem';
import { QUALITY_META, SLOT_LABELS, WUXING_LABELS } from '../../data/skills';
import { EquipSlotIcon } from '../WuxiaIcons';

interface ForgeModalProps {
  hud: PlayerHudSnapshot;
  onClose: () => void;
  onEnhance: (slot: EquipSlot, protect: boolean) => { ok: boolean; msg: string; newStars: number };
  onReforge: (slot: EquipSlot) => string;
  onSocketGem: (slot: EquipSlot, socketIdx: number, gemType: 'attack' | 'crit' | 'hp' | 'resist') => string;
  onInheritStars: (slot: EquipSlot, sourceUid: string) => string;
}

export const ForgeModal: React.FC<ForgeModalProps> = ({
  hud,
  onClose,
  onEnhance,
  onReforge,
  onSocketGem,
  onInheritStars,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<EquipSlot>('weapon');
  const [protectCharm, setProtectCharm] = useState(true);
  const [forging, setForging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<'star' | 'reforge' | 'gem' | 'inherit'>('star');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const item = hud.equipped[selectedSlot];
  const cost = item ? getEnhanceCost(item.stars, hud.enhancePity) : null;
  const linkedSlot = item?.soulAffix?.linkedSlot ?? SLOT_LINK_NEXT[selectedSlot];
  const linkedItem = hud.equipped[linkedSlot];
  const starDonors = hud.inventory.filter((i) => i.stars > 0);

  const handleStartEnhance = () => {
    if (!item || forging || item.stars >= 15) return;
    setForging(true);
    setFeedback(null);
    setProgress(0);

    // PRD 3.2.4: Charge bar + molten sparks + 0.5s suspense pause!
    const start = performance.now();
    const chargeMs = 520;
    const suspenseMs = 480;
    const step = (now: number) => {
      const elapsed = now - start;
      if (elapsed < chargeMs) {
        setProgress(Math.round((elapsed / chargeMs) * 100));
        requestAnimationFrame(step);
      } else if (elapsed < chargeMs + suspenseMs) {
        setProgress(100);
        requestAnimationFrame(step);
      } else {
        const res = onEnhance(selectedSlot, protectCharm);
        setFeedback(res.msg);
        setForging(false);
      }
    };
    requestAnimationFrame(step);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/72 backdrop-blur-xs p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl bg-[#0b0e16]/95 backdrop-blur-xl border border-[#d4af37]/50 shadow-[0_24px_70px_rgba(0,0,0,0.9)] text-slate-100 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d4af37]/25 bg-gradient-to-r from-[#d4af37]/12 via-transparent to-transparent">
          <div className="flex items-center gap-3">
            <Flame className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-bold tracking-wider text-[#f3dfb0]">
                天罡神兵锻造工坊 · 15 星升星 / 五行锁链 / 宝石镶嵌 / 无损继承
              </h2>
              <div className="flex items-center gap-4 text-[11px] text-white/60 mt-0.5 font-mono">
                <span className="text-amber-300">银两: {hud.silver.toLocaleString()}</span>
                <span className="text-purple-300">升星宝石: {hud.enhanceStones}</span>
                <span className="text-emerald-300">当前套装法阵: ★{hud.starTier}</span>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-white/8 hover:bg-white/20 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Left 4 cols: 12 Equipped Slots Selector */}
          <div className="md:col-span-4 grid grid-cols-2 gap-1.5 content-start">
            {ALL_EQUIP_SLOTS.map((slot) => {
              const eq = hud.equipped[slot];
              const active = slot === selectedSlot;
              const qColor = eq ? QUALITY_META[eq.quality].color : '#64748b';
              return (
                <button
                  key={slot}
                  onClick={() => {
                    setSelectedSlot(slot);
                    setFeedback(null);
                  }}
                  className={`p-2 rounded-lg text-left border transition cursor-pointer ${
                    active
                      ? 'bg-[#d4af37]/18 border-[#d4af37]'
                      : 'bg-[#0e121b] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="flex items-center gap-1.5 text-white/60">
                      <EquipSlotIcon slot={slot} quality={eq?.quality ?? 'white'} className="w-5 h-5" />
                      {SLOT_LABELS[slot]}
                    </span>
                    {eq && <span className="text-amber-300 font-mono">★{eq.stars}</span>}
                  </div>
                  <div className="text-[11px] font-semibold truncate mt-0.5" style={{ color: qColor }}>
                    {eq ? eq.name : '未装备'}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right 8 cols: Active Forge Workstation */}
          <div className="md:col-span-8 flex flex-col gap-3">
            {/* Sub-tabs */}
            <div className="flex gap-1.5">
              {[
                { id: 'star', label: '15 星砸星', icon: <Star className="w-3.5 h-3.5" /> },
                { id: 'reforge', label: '五行洗练', icon: <RefreshCw className="w-3.5 h-3.5" /> },
                { id: 'gem', label: '宝石镶嵌', icon: <Gem className="w-3.5 h-3.5" /> },
                { id: 'inherit', label: '星级继承', icon: <ArrowRightLeft className="w-3.5 h-3.5" /> },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setSubTab(t.id as typeof subTab);
                    setFeedback(null);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                    subTab === t.id
                      ? 'bg-[#d4af37] text-[#090b10]'
                      : 'bg-white/8 text-white/75 hover:bg-white/15'
                  }`}
                >
                  {t.icon} {t.label}
                </button>
              ))}
            </div>

            {!item ? (
              <div className="flex-1 rounded-xl bg-[#0e121b] border border-white/10 flex items-center justify-center text-xs text-white/45 p-8">
                该槽位暂未穿戴装备，请先在行囊中穿戴装备后再进行锻造。
              </div>
            ) : (
              <div className="rounded-xl bg-[#0e121b] border border-[#d4af37]/30 p-4 space-y-4">
                {/* Item Header & 15 Stars */}
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-white/10">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-bold" style={{ color: QUALITY_META[item.quality].color }}>
                        {item.name}
                      </span>
                      <span
                        className="text-[11px] px-2 py-0.5 rounded bg-black/50 border border-white/15 font-bold"
                        style={{ color: WUXING_LABELS[item.element].color }}
                      >
                        五行 · {WUXING_LABELS[item.element].name}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {Array.from({ length: 15 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={`w-4 h-4 ${
                            idx < item.stars
                              ? item.stars >= 15
                                ? 'text-amber-300 fill-amber-300 drop-shadow-[0_0_6px_rgba(251,191,36,0.9)]'
                                : 'text-amber-400 fill-amber-400'
                              : 'text-white/18'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="text-right text-xs font-mono space-y-0.5">
                    <div className="text-amber-300 font-bold">战力 {item.powerScore}</div>
                    <div className="text-white/65">
                      攻+{Math.round(item.baseAtk * (1 + item.stars * 0.095))} / 防+
                      {Math.round(item.baseDef * (1 + item.stars * 0.095))}
                    </div>
                  </div>
                </div>

                {/* Live WuXing Soul Chain Panel */}
                <div className="rounded-lg bg-black/35 border border-purple-400/25 p-2.5 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-purple-300 font-semibold flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> 灵魂锁链与五行相生
                    </span>
                    <span className={item.soulAffix?.activated ? 'text-emerald-400 font-bold' : 'text-white/45'}>
                      {item.soulAffix ? (item.soulAffix.activated ? '已共鸣激活' : '未激活') : '该品质无灵魂属性'}
                    </span>
                  </div>
                  {item.soulAffix ? (
                    <p className="text-[11px] text-white/75">
                      灵魂属性：<strong>{item.soulAffix.label} +{item.soulAffix.valuePct}%</strong> — 需相邻槽位【
                      {SLOT_LABELS[linkedSlot]}】为「
                      <span style={{ color: WUXING_LABELS[item.soulAffix.requiredElement].color }}>
                        {WUXING_LABELS[item.soulAffix.requiredElement].name}
                      </span>
                      」行（当前邻位：{linkedItem ? `${linkedItem.name} [${WUXING_LABELS[linkedItem.element].name}]` : '空'}）。
                    </p>
                  ) : (
                    <p className="text-[11px] text-white/50">绿色（完美）及以上品质装备随机附带强力灵魂锁链属性。</p>
                  )}
                </div>

                {/* Subtab Content */}
                {subTab === 'star' && cost && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2 text-xs bg-black/30 p-3 rounded-lg border border-white/8">
                      <div>
                        消耗材料：<span className="text-purple-300">{cost.stoneLabel} ×{cost.stones}</span>
                      </div>
                      <div>
                        锻造花费：<span className="text-amber-300 font-mono">{cost.silver + (protectCharm ? 800 : 0)} 银两</span>
                      </div>
                      <div>
                        当前成功率：<span className="text-emerald-300 font-mono font-bold">{cost.baseSuccessPct}%</span>
                      </div>
                      <div>
                        保底叠加：<span className="text-sky-300">+{hud.enhancePity * 14}%</span>
                      </div>
                    </div>

                    <label className="flex items-center justify-between p-2.5 rounded-lg bg-black/35 border border-white/10 text-xs cursor-pointer">
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-sky-400" /> 启用防爆保护符（+800 银两，失败绝不掉星）
                      </span>
                      <input
                        type="checkbox"
                        checked={protectCharm}
                        onChange={(e) => setProtectCharm(e.target.checked)}
                        className="accent-amber-400 w-4 h-4"
                      />
                    </label>

                    <div>
                      <div className="flex justify-between text-[11px] text-white/55 mb-1">
                        <span>{forging ? (progress >= 100 ? '天罡熔炉悬念共鸣中…' : '星火聚能蓄力…') : '天罡熔炉就绪'}</span>
                        <span className="font-mono">{progress}%</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-black/60 overflow-hidden border border-white/10">
                        <div
                          className="h-full bg-gradient-to-r from-[#b45309] via-[#f59e0b] to-[#fde68a] transition-all duration-75"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>

                    <button
                      onClick={handleStartEnhance}
                      disabled={forging || item.stars >= 15}
                      className="w-full py-2.5 rounded-lg bg-gradient-to-b from-[#d4af37] to-[#8a6518] text-[#090b10] font-bold text-sm hover:brightness-110 disabled:opacity-45 cursor-pointer"
                    >
                      {item.stars >= 15 ? '已达 15 星化境巅峰' : forging ? '熔炉淬炼中…' : '立即砸星升阶'}
                    </button>
                  </div>
                )}

                {subTab === 'reforge' && (
                  <div className="space-y-3 text-xs">
                    <p className="text-white/75 leading-relaxed">
                      消耗 <strong>1,500 银两</strong> 重新洗练该装备的<strong>五行归属（金/木/水/火/土）</strong>与基础攻击/防御/暴击数值，用于快速凑齐相邻槽位的五行相生灵魂锁链！
                    </p>
                    <button
                      onClick={() => setFeedback(onReforge(selectedSlot))}
                      className="w-full py-2.5 rounded-lg bg-gradient-to-b from-[#d4af37] to-[#8a6518] text-[#090b10] font-bold text-sm hover:brightness-110 cursor-pointer"
                    >
                      消耗 1,500 银两 · 五行重铸洗练
                    </button>
                  </div>
                )}

                {subTab === 'gem' && (
                  <div className="space-y-3 text-xs">
                    <p className="text-white/70">为装备孔位镶嵌三阶魂魄宝石（每次 2,000 银两）：</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {item.sockets.map((sock) => (
                        <div key={sock.slotIndex} className="p-3 rounded-lg bg-black/35 border border-white/10 space-y-2">
                          <div className="flex justify-between">
                            <span className="text-white/60">孔位 #{sock.slotIndex + 1}</span>
                            <span className="text-amber-300 font-semibold">
                              {sock.gemType ? `${sock.gemType.toUpperCase()} +${sock.value}` : '未镶嵌'}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {(
                              [
                                ['attack', '攻击宝石 +66'],
                                ['crit', '暴击宝石 +4.5%'],
                                ['hp', '生命宝石 +420'],
                                ['resist', '抗性宝石 +54'],
                              ] as const
                            ).map(([gType, label]) => (
                              <button
                                key={gType}
                                onClick={() => setFeedback(onSocketGem(selectedSlot, sock.slotIndex, gType))}
                                className="py-1 px-2 rounded bg-white/8 hover:bg-[#d4af37]/25 border border-white/10 text-[11px] cursor-pointer"
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {subTab === 'inherit' && (
                  <div className="space-y-2.5 text-xs">
                    <p className="text-white/70">
                      无损星级继承：将背包中已有星级的旧装备星级，<strong>100% 无损转移</strong>到当前穿戴的「{item.name}」上。
                    </p>
                    {starDonors.length === 0 ? (
                      <div className="p-4 text-center text-white/45 bg-black/30 rounded-lg">
                        背包中暂无带星级的可继承装备。
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {starDonors.map((d) => (
                          <div
                            key={d.uid}
                            className="flex items-center justify-between p-2 rounded-lg bg-black/35 border border-white/10"
                          >
                            <span style={{ color: QUALITY_META[d.quality].color }}>
                              ★{d.stars} {d.name}
                            </span>
                            <button
                              onClick={() => setFeedback(onInheritStars(selectedSlot, d.uid))}
                              className="px-3 py-1 rounded bg-[#d4af37]/25 hover:bg-[#d4af37]/40 border border-[#d4af37]/60 text-amber-200 cursor-pointer"
                            >
                              无损继承至本槽
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {feedback && (
                  <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-400/45 text-xs text-amber-200 font-semibold text-center">
                    {feedback}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
