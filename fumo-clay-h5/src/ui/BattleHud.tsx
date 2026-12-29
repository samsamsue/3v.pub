import React, { useState } from 'react';
import { Sparkles, Shield, Swords, Backpack, Footprints, Zap } from 'lucide-react';
import type { BattleAction, BattleState } from '@/core/battle';
import { getEffectiveStats, getUnlockedSkills } from '@/core/stats';
import { ITEMS } from '@/data/items';
import { SKILLS } from '@/data/skills';
import type { HeroState, InventoryEntry } from '@/data/types';
import { assetUrl } from '@/render/spriteLoader';

interface BattleHudProps {
  battle: BattleState;
  party: HeroState[];
  inventory: InventoryEntry[];
  activeHeroIndex: number;
  selectedEnemyIndex: number;
  autoBattle: boolean;
  isBusy: boolean;
  bannerText: string;
  onSelectEnemy: (idx: number) => void;
  onToggleAuto: () => void;
  onSubmitAction: (action: BattleAction) => void;
  onCloseVictory: () => void;
  onDefeatRespawn: () => void;
}

const ELEM_CN: Record<string, string> = {
  fire: '弱火',
  ice: '弱冰',
  thunder: '弱雷',
  holy: '弱正气',
  dark: '弱暗',
  physical: '弱物理',
};

export const BattleHud: React.FC<BattleHudProps> = ({
  battle,
  party,
  inventory,
  activeHeroIndex,
  selectedEnemyIndex,
  autoBattle,
  isBusy,
  bannerText,
  onSelectEnemy,
  onToggleAuto,
  onSubmitAction,
  onCloseVictory,
  onDefeatRespawn,
}) => {
  const [subMenu, setSubMenu] = useState<'root' | 'skill' | 'item' | 'ally_target'>('root');
  const [pendingSkillId, setPendingSkillId] = useState<string | null>(null);
  const [pendingItemId, setPendingItemId] = useState<string | null>(null);

  const activeHero = party[activeHeroIndex];
  const unlockedSkills = activeHero ? getUnlockedSkills(activeHero, SKILLS) : [];
  const battleItems = inventory.filter((entry) => {
    const it = ITEMS[entry.itemId];
    return entry.count > 0 && it && (it.category === 'consumable' || it.category === 'talisman');
  });

  const handlePickSkill = (skillId: string) => {
    const sk = SKILLS[skillId];
    if (!sk || !activeHero || activeHero.mp < sk.mpCost) return;
    if (sk.target === 'single_ally') {
      setPendingSkillId(skillId);
      setPendingItemId(null);
      setSubMenu('ally_target');
      return;
    }
    setSubMenu('root');
    onSubmitAction({
      actorType: 'hero',
      actorIndex: activeHeroIndex,
      kind: 'skill',
      skillId,
      targetSide: sk.target.includes('enemy') ? 'enemy' : 'hero',
      targetIndex: sk.target.includes('enemy') ? selectedEnemyIndex : activeHeroIndex,
    });
  };

  const handlePickItem = (itemId: string) => {
    const it = ITEMS[itemId];
    if (!it) return;
    if (it.category === 'talisman') {
      setSubMenu('root');
      onSubmitAction({
        actorType: 'hero',
        actorIndex: activeHeroIndex,
        kind: 'item',
        itemId,
        targetSide: 'enemy',
        targetIndex: selectedEnemyIndex,
      });
      return;
    }
    setPendingItemId(itemId);
    setPendingSkillId(null);
    setSubMenu('ally_target');
  };

  const confirmAllyTarget = (heroIdx: number) => {
    setSubMenu('root');
    if (pendingSkillId) {
      onSubmitAction({
        actorType: 'hero',
        actorIndex: activeHeroIndex,
        kind: 'skill',
        skillId: pendingSkillId,
        targetSide: 'hero',
        targetIndex: heroIdx,
      });
    } else if (pendingItemId) {
      onSubmitAction({
        actorType: 'hero',
        actorIndex: activeHeroIndex,
        kind: 'item',
        itemId: pendingItemId,
        targetSide: 'hero',
        targetIndex: heroIdx,
      });
    }
    setPendingSkillId(null);
    setPendingItemId(null);
  };

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between safe-hud">
      {/* TOP BAR: Enemy Health Cards + Turn Counter + Action Banner */}
      <div className="flex flex-col items-center gap-2">
        <div className="w-full flex flex-wrap items-start justify-between gap-2">
          <div className="clay-panel px-3.5 py-1.5 flex items-center gap-2 pointer-events-auto">
            <span className="text-xs font-extrabold text-amber-300">
              {battle.isBossBattle ? '⚔ 首领决战' : '⚔ 伏魔战斗'}
            </span>
            <span className="text-xs text-amber-100/80">第 {battle.turnNumber} 回合</span>
            <button
              type="button"
              onClick={onToggleAuto}
              className={`ml-2 px-2.5 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition ${
                autoBattle
                  ? 'bg-amber-400 text-stone-950 shadow'
                  : 'bg-stone-800/80 text-amber-200 border border-amber-300/40'
              }`}
            >
              <Zap className="w-3 h-3" />
              {autoBattle ? '自动战斗: 开' : '自动战斗: 关'}
            </button>
          </div>

          {/* Enemy strip (clickable to select target) */}
          <div className="flex flex-wrap justify-end gap-2 pointer-events-auto">
            {battle.enemies.map((e, idx) => {
              const pct = Math.max(0, Math.min(100, (e.hp / Math.max(1, e.maxHp)) * 100));
              const isSelected = idx === selectedEnemyIndex && e.hp > 0;
              return (
                <button
                  key={e.uid}
                  type="button"
                  disabled={e.hp <= 0}
                  onClick={() => onSelectEnemy(idx)}
                  className={`clay-panel px-3 py-1.5 text-left min-w-[148px] transition ${
                    isSelected ? 'ring-2 ring-rose-400 scale-[1.03]' : ''
                  } ${e.hp <= 0 ? 'opacity-40 grayscale' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-extrabold text-amber-100">{e.name}</span>
                    {e.weakness && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-700/80 text-violet-100 font-bold">
                        {ELEM_CN[e.weakness]}
                      </span>
                    )}
                  </div>
                  <div className="clay-bar-track h-2.5 w-full mb-0.5">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        background: e.isBoss
                          ? 'linear-gradient(90deg, #9333ea 0%, #e11d48 100%)'
                          : 'linear-gradient(90deg, #dc2626 0%, #f97316 100%)',
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-mono text-amber-100/80">
                    <span>{e.statuses.map((s) => (s.id === 'stun' ? '眩晕' : '中毒')).join(' ')}</span>
                    <span>
                      {e.hp}/{e.maxHp}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Action Ticker Banner */}
        {bannerText && (
          <div className="clay-parchment px-5 py-1.5 text-xs sm:text-sm font-extrabold tracking-wide shadow-xl">
            {bannerText}
          </div>
        )}
      </div>

      {/* BOTTOM COMMAND DECK (Right-aligned next to PartyHud on bottom-left) */}
      {battle.status === 'ongoing' && activeHero && !isBusy && !autoBattle && (
        <div className="flex justify-end items-end pointer-events-auto">
          <div className="clay-panel p-3 w-full max-w-md">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <img
                  src={assetUrl(activeHero.portrait)}
                  alt={activeHero.name}
                  className="w-7 h-7 rounded-full border border-amber-300 object-cover"
                />
                <span className="text-xs sm:text-sm font-extrabold text-amber-200">
                  {activeHero.name} 的行动指令
                </span>
              </div>
              {subMenu !== 'root' && (
                <button
                  type="button"
                  onClick={() => setSubMenu('root')}
                  className="text-xs text-amber-300 hover:underline font-bold"
                >
                  ← 返回
                </button>
              )}
            </div>

            {subMenu === 'root' && (
              <div className="grid grid-cols-5 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onSubmitAction({
                      actorType: 'hero',
                      actorIndex: activeHeroIndex,
                      kind: 'attack',
                      targetSide: 'enemy',
                      targetIndex: selectedEnemyIndex,
                    })
                  }
                  className="clay-btn clay-btn-accent py-2.5 flex flex-col items-center gap-1 text-xs font-bold"
                >
                  <Swords className="w-4 h-4" />
                  <span>攻击</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubMenu('skill')}
                  className="clay-btn py-2.5 flex flex-col items-center gap-1 text-xs font-bold"
                >
                  <Sparkles className="w-4 h-4 text-sky-300" />
                  <span>法术</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubMenu('item')}
                  className="clay-btn py-2.5 flex flex-col items-center gap-1 text-xs font-bold"
                >
                  <Backpack className="w-4 h-4 text-emerald-300" />
                  <span>道具</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSubmitAction({
                      actorType: 'hero',
                      actorIndex: activeHeroIndex,
                      kind: 'defend',
                    })
                  }
                  className="clay-btn py-2.5 flex flex-col items-center gap-1 text-xs font-bold"
                >
                  <Shield className="w-4 h-4 text-amber-300" />
                  <span>防御</span>
                </button>
                <button
                  type="button"
                  disabled={battle.isBossBattle}
                  onClick={() =>
                    onSubmitAction({
                      actorType: 'hero',
                      actorIndex: activeHeroIndex,
                      kind: 'escape',
                    })
                  }
                  className="clay-btn py-2.5 flex flex-col items-center gap-1 text-xs font-bold"
                >
                  <Footprints className="w-4 h-4 text-stone-300" />
                  <span>逃跑</span>
                </button>
              </div>
            )}

            {subMenu === 'skill' && (
              <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                {unlockedSkills.map((sid) => {
                  const sk = SKILLS[sid];
                  const canCast = activeHero.mp >= sk.mpCost;
                  return (
                    <button
                      key={sid}
                      type="button"
                      disabled={!canCast}
                      onClick={() => handlePickSkill(sid)}
                      className="clay-btn p-2 text-left flex flex-col gap-0.5"
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-amber-100">{sk.name}</span>
                        <span className="text-sky-300 font-mono">{sk.mpCost} MP</span>
                      </div>
                      <span className="text-[10px] text-amber-100/75 line-clamp-1">{sk.description}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {subMenu === 'item' && (
              <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                {battleItems.length === 0 ? (
                  <div className="col-span-2 text-center py-4 text-xs text-amber-200/70">暂无可用战斗道具</div>
                ) : (
                  battleItems.map((entry) => {
                    const it = ITEMS[entry.itemId];
                    return (
                      <button
                        key={entry.itemId}
                        type="button"
                        onClick={() => handlePickItem(entry.itemId)}
                        className="clay-btn p-2 text-left flex items-center gap-2"
                      >
                        <img src={assetUrl(it.icon)} alt={it.name} className="w-7 h-7 object-contain shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between text-xs font-bold">
                            <span className="truncate">{it.name}</span>
                            <span className="text-amber-300">×{entry.count}</span>
                          </div>
                          <div className="text-[10px] text-amber-100/70 truncate">{it.description}</div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {subMenu === 'ally_target' && (
              <div className="flex flex-col gap-1.5">
                <div className="text-xs text-amber-200 font-bold mb-0.5">请选择要施效的同伴：</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {party.map((h, idx) => {
                    const eff = getEffectiveStats(h);
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => confirmAllyTarget(idx)}
                        className="clay-btn clay-btn-jade p-2 text-center"
                      >
                        <div className="text-xs font-extrabold">{h.name}</div>
                        <div className="text-[10px] font-mono">
                          HP {h.hp}/{eff.maxHp}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VICTORY SETTLEMENT MODAL */}
      {battle.status === 'victory' && battle.rewards && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4 pointer-events-auto">
          <div className="clay-parchment max-w-md w-full p-6 text-center">
            <h2 className="text-2xl font-black text-[#8f2e16] mb-1">✦ 伏魔大胜 ✦</h2>
            <p className="text-xs text-[#6e492e] mb-4">妖魔溃散，正气长存！</p>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="rounded-xl bg-[#d6ba8b]/60 p-3 border border-[#9e7448]">
                <div className="text-xs text-[#6c4829]">获得经验</div>
                <div className="text-xl font-black text-[#2e6b4f]">+{battle.rewards.exp}</div>
              </div>
              <div className="rounded-xl bg-[#d6ba8b]/60 p-3 border border-[#9e7448]">
                <div className="text-xs text-[#6c4829]">缴获银两</div>
                <div className="text-xl font-black text-[#9e5415]">+{battle.rewards.gold} 文</div>
              </div>
            </div>

            {battle.rewards.drops.length > 0 && (
              <div className="mb-3 text-xs bg-[#efe1c2] rounded-xl p-2.5 border border-[#b89262]">
                <span className="font-bold text-[#6c4829]">战利品：</span>
                {battle.rewards.drops.map((id) => ITEMS[id]?.name ?? id).join('、')}
              </div>
            )}

            {battle.rewards.levelUps.length > 0 && (
              <div className="mb-4 text-xs bg-amber-200/80 rounded-xl p-3 border-2 border-amber-600 text-left space-y-1">
                <div className="font-black text-amber-900">★ 境界突破 · 等级提升！</div>
                {battle.rewards.levelUps.map((lv) => (
                  <div key={lv.heroName} className="text-[#4a2b14] font-bold">
                    {lv.heroName} 升至 Lv.{lv.newLevel}
                    {lv.newSkills.length > 0 ? `（领悟新法术：${lv.newSkills.join('、')}！）` : ''}
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onCloseVictory}
              className="clay-btn clay-btn-accent w-full py-2.5 text-sm font-extrabold"
            >
              继续伏魔之旅
            </button>
          </div>
        </div>
      )}

      {/* DEFEAT MODAL */}
      {battle.status === 'defeat' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 pointer-events-auto">
          <div className="clay-panel max-w-sm w-full p-6 text-center">
            <h2 className="text-xl font-black text-rose-400 mb-2">全队力竭昏迷……</h2>
            <p className="text-xs text-amber-100/80 mb-5 leading-relaxed">
              幸得清风村长老以千里传音符将众人救回悦来客栈休养，气血与法力已完全恢复，银两并未遗失。
            </p>
            <button
              type="button"
              onClick={onDefeatRespawn}
              className="clay-btn clay-btn-accent w-full py-2.5 text-sm font-extrabold"
            >
              返回清风村重整旗鼓
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
