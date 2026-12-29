import React, { useState } from 'react';
import { X, CheckCircle2, Circle } from 'lucide-react';
import type { EquipSlot, HeroState, InventoryEntry } from '@/data/types';
import { ITEMS } from '@/data/items';
import { SKILLS } from '@/data/skills';
import { QUESTS } from '@/data/quests';
import { getEffectiveStats, getUnlockedSkills } from '@/core/stats';
import { assetUrl } from '@/render/spriteLoader';

interface MenuModalProps {
  initialTab: 'party' | 'magic' | 'items';
  party: HeroState[];
  inventory: InventoryEntry[];
  flags: Record<string, boolean>;
  onClose: () => void;
  onEquipItem: (heroIndex: number, itemId: string) => void;
  onUseFieldItem: (itemId: string, heroIndex: number) => void;
  onCastFieldSkill: (casterIdx: number, skillId: string, targetIdx: number) => void;
}

const SLOT_LABELS: Array<{ slot: EquipSlot; label: string }> = [
  { slot: 'weapon', label: '武器' },
  { slot: 'armor', label: '防具' },
  { slot: 'helm', label: '头冠' },
  { slot: 'boots', label: '鞋履' },
  { slot: 'accessory', label: '饰品' },
];

export const MenuModal: React.FC<MenuModalProps> = ({
  initialTab,
  party,
  inventory,
  flags,
  onClose,
  onEquipItem,
  onUseFieldItem,
  onCastFieldSkill,
}) => {
  const [tab, setTab] = useState<'party' | 'magic' | 'items' | 'quests'>(initialTab);
  const [heroIdx, setHeroIdx] = useState(0);
  const [targetHeroIdx, setTargetHeroIdx] = useState(0);

  const hero = party[heroIdx] ?? party[0];
  const eff = getEffectiveStats(hero);
  const unlockedSkills = getUnlockedSkills(hero, SKILLS);

  const equippableInBag = inventory.filter((e) => e.count > 0 && ITEMS[e.itemId]?.category === 'equipment');
  const usableInBag = inventory.filter(
    (e) => e.count > 0 && ITEMS[e.itemId] && (ITEMS[e.itemId].category === 'consumable' || ITEMS[e.itemId].category === 'talisman' || ITEMS[e.itemId].category === 'key')
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 sm:p-6 pointer-events-auto">
      <div className="clay-panel w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header tabs */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-amber-200/20">
          <div className="flex items-center gap-2">
            {(
              [
                ['party', '队伍与装备'],
                ['magic', '法术秘籍'],
                ['items', '行囊道具'],
                ['quests', '伏魔卷宗'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition ${
                  tab === k ? 'bg-amber-500 text-stone-950 shadow' : 'bg-stone-800/70 text-amber-100 hover:bg-stone-700/80'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" onClick={onClose} className="clay-btn p-1.5">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          {/* Hero selector bar */}
          {(tab === 'party' || tab === 'magic') && (
            <div className="flex flex-wrap gap-2">
              {party.map((h, i) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setHeroIdx(i)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition ${
                    i === heroIdx
                      ? 'bg-amber-500/25 border-amber-300 text-amber-100'
                      : 'bg-stone-900/50 border-amber-200/20 text-amber-100/70'
                  }`}
                >
                  <img src={assetUrl(h.portrait)} alt={h.name} className="w-7 h-7 rounded-full object-cover" />
                  <span className="text-xs font-bold">
                    {h.name} Lv.{h.level}
                  </span>
                </button>
              ))}
            </div>
          )}

          {tab === 'party' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left: Hero stats & equipped slots */}
              <div className="rounded-2xl bg-stone-900/55 border border-amber-200/20 p-3.5 space-y-3">
                <div className="flex items-center gap-3">
                  <img
                    src={assetUrl(hero.portrait)}
                    alt={hero.name}
                    className="w-16 h-16 rounded-2xl border-2 border-amber-300 object-cover"
                  />
                  <div>
                    <div className="text-base font-black text-amber-100">
                      {hero.name} <span className="text-xs font-semibold text-amber-300">· {hero.title}</span>
                    </div>
                    <div className="text-xs text-amber-200/80 font-mono">
                      Lv.{hero.level} · EXP {hero.exp}/{hero.nextLevelExp}
                    </div>
                    <div className="text-xs text-rose-300 font-mono">
                      生命 {hero.hp}/{eff.maxHp} · <span className="text-sky-300">法术 {hero.mp}/{eff.maxMp}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    ['攻击', eff.atk],
                    ['防御', eff.def],
                    ['敏捷', eff.agi],
                    ['灵力', eff.spirit],
                  ].map(([lbl, val]) => (
                    <div key={String(lbl)} className="rounded-xl bg-stone-800/70 py-1.5 border border-amber-200/15">
                      <div className="text-[10px] text-amber-200/70">{lbl}</div>
                      <div className="text-sm font-black text-amber-100">{val}</div>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-amber-300">当前穿戴</div>
                  {SLOT_LABELS.map(({ slot, label }) => {
                    const eqId = hero.equipment[slot];
                    const item = eqId ? ITEMS[eqId] : null;
                    return (
                      <div
                        key={slot}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-stone-800/60 border border-amber-200/10 text-xs"
                      >
                        <span className="text-amber-200/70 w-10">{label}</span>
                        {item ? (
                          <div className="flex items-center gap-2 flex-1">
                            <img src={assetUrl(item.icon)} alt={item.name} className="w-5 h-5 object-contain" />
                            <span className="font-bold text-amber-100">{item.name}</span>
                          </div>
                        ) : (
                          <span className="text-stone-500 flex-1">（未装备）</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Equippable inventory */}
              <div className="rounded-2xl bg-stone-900/55 border border-amber-200/20 p-3.5 space-y-2">
                <div className="text-xs font-bold text-amber-300">行囊中的神兵与护甲（点击为 {hero.name} 换装）</div>
                {equippableInBag.length === 0 ? (
                  <div className="text-xs text-amber-100/50 py-8 text-center">行囊中暂无闲置装备，可前往张铁匠铺打造或在伏魔洞寻宝。</div>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {equippableInBag.map((entry) => {
                      const it = ITEMS[entry.itemId];
                      return (
                        <button
                          key={entry.itemId}
                          type="button"
                          onClick={() => onEquipItem(heroIdx, entry.itemId)}
                          className="clay-btn w-full p-2.5 flex items-center gap-2.5 text-left"
                        >
                          <img src={assetUrl(it.icon)} alt={it.name} className="w-9 h-9 object-contain shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between text-xs font-extrabold">
                              <span>{it.name}</span>
                              <span className="text-amber-300">×{entry.count}</span>
                            </div>
                            <div className="text-[11px] text-amber-100/75 truncate">{it.description}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'magic' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-amber-200">
                <span>场外治疗目标：</span>
                {party.map((h, i) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setTargetHeroIdx(i)}
                    className={`px-2.5 py-1 rounded-lg font-bold ${
                      i === targetHeroIdx ? 'bg-emerald-600 text-white' : 'bg-stone-800 text-amber-100/75'
                    }`}
                  >
                    {h.name} ({h.hp}/{getEffectiveStats(h).maxHp})
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {hero.skills.map((sid) => {
                  const sk = SKILLS[sid];
                  const unlocked = unlockedSkills.includes(sid);
                  const canFieldCast =
                    unlocked &&
                    (sk.type === 'heal' || sk.type === 'cleanse' || sk.type === 'revive') &&
                    hero.mp >= sk.mpCost;
                  return (
                    <div
                      key={sid}
                      className={`rounded-2xl p-3 border ${
                        unlocked ? 'bg-stone-900/60 border-amber-200/25' : 'bg-stone-950/50 border-stone-700/40 opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-extrabold text-amber-100">{sk.name}</span>
                        <span className="text-xs font-mono text-sky-300">
                          {unlocked ? `${sk.mpCost} MP` : `Lv.${sk.learnLevel} 领悟`}
                        </span>
                      </div>
                      <p className="text-xs text-amber-100/75 mb-2">{sk.description}</p>
                      {canFieldCast && (
                        <button
                          type="button"
                          onClick={() => onCastFieldSkill(heroIdx, sid, targetHeroIdx)}
                          className="clay-btn clay-btn-jade px-3 py-1 text-xs font-bold"
                        >
                          施法疗伤
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'items' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-amber-200 flex-wrap">
                <span>选择使用对象：</span>
                {party.map((h, i) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setTargetHeroIdx(i)}
                    className={`px-2.5 py-1 rounded-lg font-bold ${
                      i === targetHeroIdx ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-amber-100/75'
                    }`}
                  >
                    {h.name} (HP {h.hp} / MP {h.mp})
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {usableInBag.length === 0 ? (
                  <div className="col-span-2 text-center py-8 text-xs text-amber-200/60">行囊空空如也。</div>
                ) : (
                  usableInBag.map((entry) => {
                    const it = ITEMS[entry.itemId];
                    const canFieldUse = it.category === 'consumable';
                    return (
                      <div
                        key={entry.itemId}
                        className="rounded-2xl bg-stone-900/60 border border-amber-200/20 p-3 flex items-center gap-3"
                      >
                        <img src={assetUrl(it.icon)} alt={it.name} className="w-11 h-11 object-contain shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-extrabold text-amber-100">
                              {it.name}
                              {it.category === 'key' && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-violet-700 text-[10px]">关键道具</span>
                              )}
                            </span>
                            <span className="text-xs font-mono text-amber-300">×{entry.count}</span>
                          </div>
                          <p className="text-[11px] text-amber-100/70 mb-2">{it.description}</p>
                          {canFieldUse && (
                            <button
                              type="button"
                              onClick={() => onUseFieldItem(entry.itemId, targetHeroIdx)}
                              className="clay-btn clay-btn-jade px-3 py-1 text-xs font-bold"
                            >
                              对 {party[targetHeroIdx]?.name} 使用
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {tab === 'quests' && (
            <div className="space-y-2.5">
              {QUESTS.map((q) => {
                const done = q.checkDone(flags);
                const active = q.checkActive(flags);
                return (
                  <div
                    key={q.id}
                    className={`rounded-2xl p-3.5 border flex items-start gap-3 ${
                      done
                        ? 'bg-emerald-950/35 border-emerald-500/35'
                        : active
                          ? 'bg-amber-950/40 border-amber-400/50'
                          : 'bg-stone-900/40 border-stone-700/30 opacity-50'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="text-sm font-extrabold text-amber-100">
                        {q.title}
                        <span className="ml-2 text-[11px] font-bold text-amber-300">
                          {done ? '【已完成】' : active ? '【进行中】' : '【未触发】'}
                        </span>
                      </div>
                      <p className="text-xs text-amber-100/75 mt-0.5">{q.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
