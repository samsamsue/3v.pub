import React, { useState } from 'react';
import { Backpack, Check, Shield, Sparkles, Star, Swords, Trash2, User, X } from 'lucide-react';
import type { ClassSchool, ItemQuality, PlayerHudSnapshot } from '../../types/game';
import { ALL_EQUIP_SLOTS } from '../../systems/EquipmentSystem';
import { QUALITY_META, SLOT_LABELS, WUXING_LABELS } from '../../data/skills';
import { CLASS_LIST, CLASS_SCHOOLS } from '../../data/classes';
import { EquipSlotIcon } from '../WuxiaIcons';

interface CharacterBagModalProps {
  hud: PlayerHudSnapshot;
  initialTab?: 'gear' | 'class';
  onClose: () => void;
  onEquip: (uid: string) => void;
  onSalvage: (uid: string) => void;
  onSalvageLow: (maxQ: ItemQuality) => void;
  onSetLootFilter: (q: ItemQuality) => void;
  onSwitchClass: (school: ClassSchool) => void;
}

export const CharacterBagModal: React.FC<CharacterBagModalProps> = ({
  hud,
  initialTab = 'gear',
  onClose,
  onEquip,
  onSalvage,
  onSalvageLow,
  onSetLootFilter,
  onSwitchClass,
}) => {
  const [tab, setTab] = useState<'gear' | 'class'>(initialTab);
  const currClass = CLASS_SCHOOLS[hud.school];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/72 backdrop-blur-xs p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-xl bg-[#0b0e16]/94 backdrop-blur-xl border border-[#d4af37]/45 shadow-[0_24px_70px_rgba(0,0,0,0.9)] text-slate-100 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d4af37]/25 bg-gradient-to-r from-[#d4af37]/10 via-transparent to-transparent">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <User className="w-5 h-5 text-[#f3d485]" />
              <h2 className="text-base font-bold tracking-wider text-[#f3dfb0]">
                {hud.name} · 【{hud.title}】 · Lv.{hud.level}
              </h2>
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={() => setTab('gear')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  tab === 'gear'
                    ? 'bg-[#d4af37] text-[#090b10]'
                    : 'bg-white/8 text-white/75 hover:bg-white/15'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Backpack className="w-3.5 h-3.5" /> 12 槽位装备与行囊
                </span>
              </button>
              <button
                onClick={() => setTab('class')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  tab === 'class'
                    ? 'bg-[#d4af37] text-[#090b10]'
                    : 'bg-white/8 text-white/75 hover:bg-white/15'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5" /> 五大职业与自由双修
                </span>
              </button>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-white/8 hover:bg-white/20 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'gear' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left 5 cols: Stats + 12-Slot Paperdoll */}
              <div className="lg:col-span-5 space-y-3">
                <div className="rounded-lg bg-[#0f131d]/90 border border-[#d4af37]/25 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-[#f3dfb0]">
                      主修：{currClass.name}（{currClass.weaponLabel}）
                    </span>
                    <span className="text-xs font-mono font-bold text-amber-300">
                      总战力 {hud.powerScore.toLocaleString()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-white/55">攻击力</span>
                      <span className="font-mono text-amber-200">{hud.atk}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/55">防御力</span>
                      <span className="font-mono text-sky-200">{hud.def}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/55">最大气血</span>
                      <span className="font-mono text-rose-300">{hud.maxHp}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/55">暴击几率</span>
                      <span className="font-mono text-emerald-300">{hud.critRate}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/55">灵魂锁链</span>
                      <span className="font-mono text-purple-300">{hud.soulChainsActive} 条已激活</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/55">星级光环</span>
                      <span className="font-mono text-amber-300">★{hud.starTier} 天罡法阵</span>
                    </div>
                  </div>
                </div>

                {/* 12-Slot Equipment Grid */}
                <div className="grid grid-cols-3 gap-2">
                  {ALL_EQUIP_SLOTS.map((slot) => {
                    const eq = hud.equipped[slot];
                    const qMeta = eq ? QUALITY_META[eq.quality] : null;
                    const el = eq ? WUXING_LABELS[eq.element] : null;
                    return (
                      <div
                        key={slot}
                        className="rounded-lg p-2 bg-[#0d111a] border transition"
                        style={{ borderColor: qMeta ? `${qMeta.color}66` : 'rgba(255,255,255,0.1)' }}
                      >
                        <div className="flex items-center justify-between text-[10px] mb-1">
                          <span className="flex items-center gap-1.5 text-white/60">
                            <EquipSlotIcon slot={slot} quality={eq?.quality ?? 'white'} className="w-6 h-6" />
                            {SLOT_LABELS[slot]}
                          </span>
                          {el && (
                            <span style={{ color: el.color }} className="font-bold">
                              {el.name}
                            </span>
                          )}
                        </div>
                        {eq ? (
                          <>
                            <div className="text-[11px] font-bold truncate" style={{ color: qMeta?.color }}>
                              {eq.name}
                            </div>
                            <div className="flex items-center justify-between text-[10px] mt-1">
                              <span className="text-amber-300 font-mono flex items-center gap-0.5">
                                <Star className="w-2.5 h-2.5 fill-amber-300" />
                                {eq.stars}
                              </span>
                              {eq.soulAffix && (
                                <span className={eq.soulAffix.activated ? 'text-emerald-400' : 'text-white/35'}>
                                  {eq.soulAffix.activated ? '锁链激活' : '锁链未活'}
                                </span>
                              )}
                            </div>
                          </>
                        ) : (
                          <div className="text-[10px] text-white/25 py-2 text-center">空槽位</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right 7 cols: Backpack & Auto-Loot Filter */}
              <div className="lg:col-span-7 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#0f131d]/90 border border-white/10 px-3 py-2 text-xs">
                  <div className="flex items-center gap-3">
                    <span className="text-amber-300 font-mono">银两: {hud.silver.toLocaleString()}</span>
                    <span className="text-purple-300 font-mono">升星石: {hud.enhanceStones}</span>
                    <span className="text-white/60">背包: {hud.inventory.length}/60</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-white/55 text-[11px]">自动拾取:</span>
                    {(['white', 'blue', 'yellow', 'green', 'purple'] as ItemQuality[]).map((q) => (
                      <button
                        key={q}
                        onClick={() => onSetLootFilter(q)}
                        className={`px-1.5 py-0.5 rounded text-[10px] border cursor-pointer ${
                          hud.autoLootFilter === q
                            ? 'bg-amber-400/25 border-amber-300 text-amber-200'
                            : 'bg-black/40 border-white/10 text-white/60'
                        }`}
                      >
                        {QUALITY_META[q].label}+
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-white/60">点击装备即可一键穿戴或分解换取升星宝石</span>
                  <button
                    onClick={() => onSalvageLow('yellow')}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-[11px] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> 一键熔炼白/蓝/黄装
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[52vh] overflow-y-auto pr-1">
                  {hud.inventory.length === 0 ? (
                    <div className="col-span-2 py-12 text-center text-xs text-white/40">
                      背包空空如也，去野外斩杀 BOSS 爆出满屏极品神装吧！
                    </div>
                  ) : (
                    hud.inventory.map((item) => {
                      const qMeta = QUALITY_META[item.quality];
                      const el = WUXING_LABELS[item.element];
                      const currentInSlot = hud.equipped[item.slot];
                      const delta = item.powerScore - (currentInSlot?.powerScore ?? 0);
                      return (
                        <div
                          key={item.uid}
                          className="rounded-lg p-2.5 bg-[#0e121b] border flex flex-col justify-between gap-2"
                          style={{ borderColor: `${qMeta.color}44` }}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="flex items-center gap-2 text-xs font-bold truncate" style={{ color: qMeta.color }}>
                                <EquipSlotIcon slot={item.slot} quality={item.quality} className="w-7 h-7" />
                                <span className="truncate">
                                  {item.stars > 0 ? `+${item.stars} ` : ''}
                                  {item.name}
                                </span>
                              </span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-black/50 text-white/70 shrink-0">
                                {SLOT_LABELS[item.slot]} · <span style={{ color: el.color }}>{el.name}</span>
                              </span>
                            </div>
                            <div className="flex items-center gap-3 text-[11px] text-white/70 mt-1 font-mono">
                              <span>攻+{item.baseAtk}</span>
                              <span>防+{item.baseDef}</span>
                              <span>血+{item.baseHp}</span>
                              <span className={delta >= 0 ? 'text-emerald-400 ml-auto' : 'text-rose-400 ml-auto'}>
                                {delta >= 0 ? `▲+${delta}` : `▼${delta}`}
                              </span>
                            </div>
                            {item.soulAffix && (
                              <div className="text-[10px] text-purple-300/90 mt-1">
                                灵魂：{item.soulAffix.label} +{item.soulAffix.valuePct}%（需邻位{WUXING_LABELS[item.soulAffix.requiredElement].name}）
                              </div>
                            )}
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => onEquip(item.uid)}
                              className="flex-1 py-1 rounded bg-[#d4af37]/20 hover:bg-[#d4af37]/35 border border-[#d4af37]/50 text-[#f3dfb0] text-[11px] font-semibold cursor-pointer"
                            >
                              穿戴
                            </button>
                            <button
                              onClick={() => onSalvage(item.uid)}
                              className="px-2.5 py-1 rounded bg-white/6 hover:bg-rose-500/25 text-white/70 hover:text-rose-200 text-[11px] cursor-pointer"
                            >
                              分解
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* 5 Classic Zhengtu Schools + Dual-Spec Switching */
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
                {CLASS_LIST.map((cls) => {
                  const active = cls.id === hud.school;
                  return (
                    <div
                      key={cls.id}
                      className={`rounded-xl p-3 border transition flex flex-col justify-between ${
                        active
                          ? 'bg-[#d4af37]/14 border-[#d4af37] shadow-[0_0_24px_rgba(212,175,55,0.22)]'
                          : 'bg-[#0e121b] border-white/12 hover:border-white/30'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-bold" style={{ color: cls.color }}>
                            {cls.name}
                          </span>
                          {active && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#d4af37] text-slate-950 font-bold flex items-center gap-0.5">
                              <Check className="w-3 h-3" /> 主修
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-white/60 mb-2">{cls.archetypeTag}</div>
                        <p className="text-[11px] text-white/75 leading-relaxed mb-3">{cls.description}</p>
                      </div>
                      <button
                        onClick={() => onSwitchClass(cls.id)}
                        disabled={active}
                        className={`w-full py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                          active
                            ? 'bg-white/10 text-white/45 cursor-default'
                            : 'bg-gradient-to-b from-[#d4af37] to-[#8a6518] text-[#090b10] hover:brightness-110'
                        }`}
                      >
                        {active ? '当前出战流派' : '免费洗点转修'}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Active School Skills & 4 Passive Arts Detail */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl p-3.5 bg-[#0e121b] border border-[#d4af37]/30">
                  <h3 className="text-xs font-bold text-[#f3dfb0] mb-2.5 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" /> {currClass.name} · 主动连携武学与无双大招
                  </h3>
                  <div className="space-y-2">
                    {currClass.hotbarSkills.map((sk) => (
                      <div key={sk.id} className="p-2 rounded-lg bg-black/35 border border-white/8">
                        <div className="flex items-center justify-between text-xs mb-0.5">
                          <span className="font-bold" style={{ color: sk.accentColor }}>
                            [{sk.keyPc}/{sk.altKeyPc}] {sk.name} {sk.isUltimate ? '★无双' : ''}
                          </span>
                          <span className="text-[10px] font-mono text-white/55">
                            CD {(sk.cooldownMs / 1000).toFixed(1)}s · 耗蓝 {sk.mpCost}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/70">{sk.description}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl p-3.5 bg-[#0e121b] border border-[#d4af37]/30">
                  <h3 className="text-xs font-bold text-[#f3dfb0] mb-2.5 flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-emerald-400" /> 四大被动心法与辅助秘技（全生效）
                  </h3>
                  <div className="space-y-2 mb-3">
                    {currClass.passives.map((p) => (
                      <div key={p.id} className="flex items-center justify-between p-2 rounded-lg bg-black/35 border border-white/8 text-xs">
                        <span className="font-semibold text-amber-200">{p.name}</span>
                        <span className="text-[11px] text-emerald-300">{p.effectText}</span>
                      </div>
                    ))}
                  </div>
                  <div className="text-[11px] text-white/55 mb-1.5">进阶辅助技能（双修共享）：</div>
                  <div className="space-y-1.5">
                    {currClass.extraActiveSkills.map((ex) => (
                      <div key={ex.id} className="text-[11px] text-white/75 bg-white/4 px-2.5 py-1.5 rounded">
                        <strong className="text-sky-300">{ex.name}</strong>：{ex.description}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
