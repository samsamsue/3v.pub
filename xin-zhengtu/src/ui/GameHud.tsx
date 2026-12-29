import React, { useEffect, useMemo, useState } from 'react';
import {
  Backpack,
  Compass,
  Crosshair,
  Flame,
  Footprints,
  Hammer,
  HardDrive,
  Map as MapIcon,
  Monitor,
  Package,
  Play,
  Shield,
  Smartphone,
  Sparkles,
  Swords,
  User,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import type {
  ClassSchool,
  CombatLogEntry,
  ControlLayoutMode,
  DungeonSettlement,
  EquipSlot,
  ItemQuality,
  MapId,
  PlayerHudSnapshot,
  SavePayloadV1,
} from '../types/game';
import { UI_THEMES } from './themes';
import { QUALITY_META } from '../data/skills';
import { CLASS_SCHOOLS } from '../data/classes';
import type { JianghuEncounter } from '../data/worldContent';
import { FloatingJoystick } from './FloatingJoystick';
import { CharacterBagModal } from './panels/CharacterBagModal';
import { ForgeModal } from './panels/ForgeModal';
import { PetMountModal } from './panels/PetMountModal';
import { ActivityWorldModal } from './panels/ActivityWorldModal';
import { SaveManagerModal } from './panels/SaveManagerModal';
import { DungeonSettlementModal, EncounterModal, NpcStoryDialogModal } from './panels/EventOverlays';

type ActiveModal =
  | null
  | { kind: 'char'; tab: 'gear' | 'class' }
  | { kind: 'forge' }
  | { kind: 'pet' }
  | { kind: 'activity'; tab: 'world' | 'combat' | 'daily' }
  | { kind: 'save' };

interface GameHudProps {
  hud: PlayerHudSnapshot;
  logs: CombatLogEntry[];
  banner: { id: number; text: string; quality?: ItemQuality } | null;
  encounter: JianghuEncounter | null;
  settlement: DungeonSettlement | null;
  npcDialogMapId: MapId | null;
  onCloseNpcDialog: () => void;
  onBuySupply: (kind: 'hp' | 'mp' | 'stones') => string;
  layoutMode: ControlLayoutMode;
  resolvedLayout: 'pc' | 'mobile';
  onSelectLayout: (mode: ControlLayoutMode) => void;
  muted: boolean;
  onToggleMute: () => void;
  onBasicAttack: () => void;
  onCastSkill: (skillId: string) => void;
  onJoystickMove: (x: number, y: number) => void;
  onToggleAutoBattle: () => void;
  onSmartLock: () => void;
  onPickupLoot: () => void;
  onUseHpPotion: () => void;
  onUseMpPotion: () => void;
  onSpawnDemoLoot: () => void;
  onEquipItem: (uid: string) => void;
  onSalvageItem: (uid: string) => void;
  onSalvageLow: (maxQ: ItemQuality) => void;
  onSetLootFilter: (q: ItemQuality) => void;
  onSwitchClass: (school: ClassSchool) => void;
  onEnhanceSlot: (slot: EquipSlot, protect: boolean) => { ok: boolean; msg: string; newStars: number };
  onReforgeSlot: (slot: EquipSlot) => string;
  onSocketGem: (slot: EquipSlot, socketIdx: number, gemType: 'attack' | 'crit' | 'hp' | 'resist') => string;
  onInheritStars: (slot: EquipSlot, sourceUid: string) => string;
  onEvolvePet: () => string;
  onUnlockOrEquipMount: (tier: number) => string;
  onToggleMount: () => void;
  onTravelMap: (mapId: MapId) => void;
  onStartNationalWar: () => void;
  onTriggerCommanderSkill: (kind: 'reinforce' | 'assault') => void;
  onStartDemonTower: (floor?: number) => void;
  onStartDragonLair: () => void;
  onStartEscort: (q: 'white' | 'green' | 'blue' | 'purple' | 'legendary') => void;
  onStartSpy: (q: 'white' | 'green' | 'blue' | 'purple' | 'legendary') => void;
  onToggleMercenary: (id: string) => string;
  onExitActivity: () => void;
  onResolveEncounter: (chooseA: boolean) => void;
  onPickDungeonCard: (index: number) => void;
  onCloseSettlement: () => void;
  buildSavePayload: () => SavePayloadV1;
  onApplySave: (payload: SavePayloadV1) => void;
}

const SKILL_ICONS: Record<string, React.ReactNode> = {
  skill_charge: <Zap className="w-5 h-5 text-sky-300" />,
  skill_whirlwind: <Wind className="w-5 h-5 text-amber-300" />,
  skill_slam: <Flame className="w-5 h-5 text-orange-400" />,
  skill_ult: <Sparkles className="w-5 h-5 text-yellow-200" />,
};

/**
 * Finalized Scheme A: Obsidian Gold Modern Minimalist HUD (PRD 5.1 & 5.2)
 * Translucent obsidian frosted glass + hairline brushed dark-gold borders + >85% unobstructed battlefield!
 */
export const GameHud: React.FC<GameHudProps> = ({
  hud,
  logs,
  banner,
  encounter,
  settlement,
  npcDialogMapId,
  onCloseNpcDialog,
  onBuySupply,
  resolvedLayout,
  onSelectLayout,
  muted,
  onToggleMute,
  onBasicAttack,
  onCastSkill,
  onJoystickMove,
  onToggleAutoBattle,
  onSmartLock,
  onPickupLoot,
  onUseHpPotion,
  onUseMpPotion,
  onEquipItem,
  onSalvageItem,
  onSalvageLow,
  onSetLootFilter,
  onSwitchClass,
  onEnhanceSlot,
  onReforgeSlot,
  onSocketGem,
  onInheritStars,
  onEvolvePet,
  onUnlockOrEquipMount,
  onToggleMount,
  onTravelMap,
  onStartNationalWar,
  onTriggerCommanderSkill,
  onStartDemonTower,
  onStartDragonLair,
  onStartEscort,
  onStartSpy,
  onToggleMercenary,
  onExitActivity,
  onResolveEncounter,
  onPickDungeonCard,
  onCloseSettlement,
  buildSavePayload,
  onApplySave,
}) => {
  const theme = UI_THEMES.obsidian_gold;
  const [modal, setModal] = useState<ActiveModal>(null);

  // PC Hotkeys for full Phase 2 modal suite (C / B / G / P / H / M / S / Esc)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 'escape') setModal(null);
      else if (k === 'c') setModal((m) => (m?.kind === 'char' && m.tab === 'class' ? null : { kind: 'char', tab: 'class' }));
      else if (k === 'b') setModal((m) => (m?.kind === 'char' && m.tab === 'gear' ? null : { kind: 'char', tab: 'gear' }));
      else if (k === 'g') setModal((m) => (m?.kind === 'forge' ? null : { kind: 'forge' }));
      else if (k === 'p') setModal((m) => (m?.kind === 'pet' ? null : { kind: 'pet' }));
      else if (k === 'h') setModal((m) => (m?.kind === 'activity' && m.tab === 'combat' ? null : { kind: 'activity', tab: 'combat' }));
      else if (k === 'm') setModal((m) => (m?.kind === 'activity' && m.tab === 'world' ? null : { kind: 'activity', tab: 'world' }));
      else if (k === 'k') setModal((m) => (m?.kind === 'save' ? null : { kind: 'save' }));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const hpPct = (hud.hp / Math.max(1, hud.maxHp)) * 100;
  const mpPct = (hud.mp / Math.max(1, hud.maxMp)) * 100;
  const expPct = (hud.exp / Math.max(1, hud.maxExp)) * 100;
  const petHpPct = (hud.pet.hp / Math.max(1, hud.pet.maxHp)) * 100;
  const activeSkills = CLASS_SCHOOLS[hud.school].hotbarSkills;
  const schoolMeta = CLASS_SCHOOLS[hud.school];

  const skillRuntimeMap = useMemo(() => {
    const map: Record<string, (typeof hud.skills)[number]> = {};
    for (const s of hud.skills) map[s.id] = s;
    return map;
  }, [hud.skills]);

  return (
    <div className="fixed inset-0 pointer-events-none z-10 select-none overflow-hidden">
      {/* =====================================================================
          TOP-LEFT: HERO + PET 赤炎麒麟 STATUS PANEL (OBSIDIAN GOLD)
         ===================================================================== */}
      <div
        className={`fixed top-2.5 left-2.5 pointer-events-auto flex flex-col gap-1.5 ${
          resolvedLayout === 'mobile' ? 'w-44' : 'w-60 sm:w-68'
        }`}
      >
        <div className={`rounded-xl relative overflow-hidden ${resolvedLayout === 'mobile' ? 'p-1.5' : 'p-2.5'} ${theme.panelClass}`}>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setModal({ kind: 'char', tab: 'class' })}
              title="点击切换五大职业与查看属性 (C)"
              className={`relative shrink-0 rounded-lg bg-gradient-to-br from-[#1f2633] to-[#0e121a] border border-[#d4af37]/65 flex flex-col items-center justify-center font-bold text-[#f3dfb0] cursor-pointer hover:border-amber-300 transition ${
                resolvedLayout === 'mobile' ? 'w-9 h-9' : 'w-11 h-11'
              }`}
            >
              <span className="text-[8px] opacity-80 leading-none">{hud.nation}</span>
              <span className="text-xs sm:text-sm leading-tight" style={{ color: schoolMeta.color }}>
                {schoolMeta.name[0]}
              </span>
              <span className="absolute -bottom-1 -right-1 px-1 text-[9px] font-mono font-bold rounded bg-black/95 border border-[#d4af37]/70 text-amber-300">
                {hud.level}
              </span>
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1 mb-0.5">
                <span className={`truncate ${resolvedLayout === 'mobile' ? 'text-[11px]' : 'text-xs'} ${theme.titleFontClass}`}>
                  {hud.name}
                  <span className="ml-0.5 text-[9px] text-amber-300/90 font-normal">★{hud.starTier}</span>
                </span>
                {resolvedLayout === 'pc' && (
                  <span className="text-[11px] font-mono font-bold text-amber-300 shrink-0">
                    战力 {hud.powerScore.toLocaleString()}
                  </span>
                )}
              </div>

              <div className={`relative rounded-sm bg-black/70 border border-white/12 overflow-hidden mb-0.5 ${resolvedLayout === 'mobile' ? 'h-2.5' : 'h-3.5'}`}>
                <div className={`h-full transition-all duration-150 ${theme.hpBarClass}`} style={{ width: `${hpPct}%` }} />
                {resolvedLayout === 'pc' && (
                  <span className="absolute inset-0 flex items-center justify-center text-[9px] font-mono font-bold text-white drop-shadow">
                    气血 {hud.hp} / {hud.maxHp}
                  </span>
                )}
              </div>

              <div className={`relative rounded-sm bg-black/70 border border-white/12 overflow-hidden ${resolvedLayout === 'mobile' ? 'h-2' : 'h-3'}`}>
                <div className={`h-full transition-all duration-150 ${theme.mpBarClass}`} style={{ width: `${mpPct}%` }} />
                {resolvedLayout === 'pc' && (
                  <span className="absolute inset-0 flex items-center justify-center text-[9px] font-mono text-white/95 drop-shadow">
                    内力 {hud.mp} / {hud.maxMp}
                  </span>
                )}
              </div>
            </div>
          </div>

          {resolvedLayout === 'pc' && (
            <div className="mt-2 flex items-center gap-2 text-[10px] text-white/65">
              <span>经验</span>
              <div className="flex-1 h-1.5 rounded-full bg-black/60 overflow-hidden">
                <div className={`h-full ${theme.expBarClass}`} style={{ width: `${expPct}%` }} />
              </div>
              <span className="font-mono text-amber-200/90">银 {hud.silver.toLocaleString()}</span>
            </div>
          )}
        </div>

        {/* Pet 赤炎麒麟 Mini Card (Click to open Pet/Mount Modal) */}
        <button
          onClick={() => setModal({ kind: 'pet' })}
          className={`rounded-lg px-2 py-1 flex items-center gap-1.5 text-left cursor-pointer hover:border-amber-300/70 transition ${
            resolvedLayout === 'mobile' ? 'w-38' : 'w-56 px-2.5 py-1.5 gap-2'
          } ${theme.panelClass}`}
        >
          <div className="w-6 h-6 rounded-full bg-gradient-to-br from-orange-500 to-red-800 border border-amber-300/70 flex items-center justify-center text-[10px] font-bold text-amber-100 shrink-0">
            麒
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-orange-200 font-semibold truncate">{hud.pet.name}</span>
              <span className="text-[9px] text-amber-300">Lv.{hud.pet.level}</span>
            </div>
            <div className="h-1 rounded-full bg-black/60 overflow-hidden mt-0.5">
              <div className="h-full bg-gradient-to-r from-orange-600 to-amber-400" style={{ width: `${petHpPct}%` }} />
            </div>
          </div>
        </button>
      </div>

      {/* =====================================================================
          TOP-CENTER: SLEEK OBSIDIAN SYSTEM DOCK + ACTIVE MODE / TARGET BAR
         ===================================================================== */}
      <div
        className={`fixed top-2.5 left-1/2 -translate-x-1/2 z-20 pointer-events-auto flex flex-col items-center gap-1.5 ${
          resolvedLayout === 'mobile' ? 'max-w-[54vw]' : 'max-w-[92vw]'
        }`}
      >
        {/* Obsidian-Gold System Navigation Dock */}
        <div
          className={`flex items-center gap-0.5 rounded-xl whitespace-nowrap overflow-x-auto max-w-full ${
            resolvedLayout === 'mobile' ? 'px-1.5 py-0.5' : 'px-2 py-1 gap-1'
          } ${theme.panelClass}`}
        >
          {[
            { label: '职业', short: '职', key: 'C', icon: <User className="w-3.5 h-3.5 text-amber-300" />, action: () => setModal({ kind: 'char', tab: 'class' }) },
            { label: '行囊', short: '包', key: 'B', icon: <Backpack className="w-3.5 h-3.5 text-sky-300" />, action: () => setModal({ kind: 'char', tab: 'gear' }) },
            { label: '锻造', short: '锻', key: 'G', icon: <Hammer className="w-3.5 h-3.5 text-orange-300" />, action: () => setModal({ kind: 'forge' }) },
            { label: '神兽', short: '兽', key: 'P', icon: <Flame className="w-3.5 h-3.5 text-rose-300" />, action: () => setModal({ kind: 'pet' }) },
            { label: '国战/副本', short: '战', key: 'H', icon: <Compass className="w-3.5 h-3.5 text-purple-300" />, action: () => setModal({ kind: 'activity', tab: 'combat' }) },
            { label: '地图/主线', short: '图', key: 'M', icon: <MapIcon className="w-3.5 h-3.5 text-emerald-300" />, action: () => setModal({ kind: 'activity', tab: 'world' }) },
            { label: '存档', short: '存', key: 'K', icon: <HardDrive className="w-3.5 h-3.5 text-amber-200" />, action: () => setModal({ kind: 'save' }) },
          ].map((btn) => (
            <button
              key={btn.label}
              onClick={btn.action}
              className={`flex items-center gap-1 rounded-lg font-semibold text-slate-200 hover:bg-[#d4af37]/20 hover:text-amber-200 transition cursor-pointer ${
                resolvedLayout === 'mobile' ? 'px-1.5 py-1 text-[10px]' : 'px-2 py-1 text-[11px]'
              }`}
            >
              {btn.icon}
              <span>{resolvedLayout === 'mobile' ? btn.short : btn.label}</span>
              {resolvedLayout === 'pc' && <span className="hidden xl:inline text-[9px] font-mono text-white/40">{btn.key}</span>}
            </button>
          ))}

          <div className="h-4 w-px bg-white/15 mx-0.5" />

          <button
            onClick={onToggleMount}
            title="上/下坐骑 (T)"
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] cursor-pointer transition ${
              hud.mount.mounted ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40' : 'text-white/75 hover:bg-white/10'
            }`}
          >
            <Footprints className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{hud.mount.mounted ? '骑乘' : '坐骑'}</span>
          </button>

          <button
            onClick={() => onSelectLayout(resolvedLayout === 'pc' ? 'mobile' : 'pc')}
            title="切换 PC 键鼠 / 移动端横屏布局"
            className="p-1.5 rounded-lg text-sky-200 hover:bg-white/12 cursor-pointer"
          >
            {resolvedLayout === 'pc' ? <Monitor className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
          </button>

          <button onClick={onToggleMute} className="p-1.5 rounded-lg text-white/75 hover:bg-white/12 cursor-pointer" title={muted ? '开启音效' : '静音'}>
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Active Activity Mode Banner (National War / Tower / Dragon Lair / Escort / Spy) */}
        {hud.activeMode.kind !== 'world' && (
          <div className={`rounded-xl px-3.5 py-2 flex flex-wrap items-center gap-3 text-xs ${theme.panelClass}`}>
            <div>
              <div className="font-bold text-amber-300 flex items-center gap-2">
                <span>{hud.activeMode.title}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200">
                  {hud.activeMode.stageLabel}
                </span>
                {hud.activeMode.timerSec !== undefined && (
                  <span className="font-mono text-rose-300">{hud.activeMode.timerSec}s</span>
                )}
              </div>
              <div className="w-48 h-1.5 rounded-full bg-black/60 overflow-hidden mt-1">
                <div className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all" style={{ width: `${hud.activeMode.progressPct}%` }} />
              </div>
            </div>

            {hud.activeMode.canCommandReinforcements && (
              <div className="flex gap-1.5">
                <button
                  onClick={() => onTriggerCommanderSkill('reinforce')}
                  disabled={(hud.activeMode.commandCdMs ?? 0) > 0}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/50 text-emerald-200 text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                >
                  呼叫援军
                </button>
                <button
                  onClick={() => onTriggerCommanderSkill('assault')}
                  disabled={(hud.activeMode.commandCdMs ?? 0) > 0}
                  className="px-2.5 py-1 rounded-lg bg-orange-500/25 hover:bg-orange-500/40 border border-orange-400/50 text-orange-200 text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                >
                  集中突击
                </button>
              </div>
            )}

            <button
              onClick={onExitActivity}
              className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] text-white/75 cursor-pointer"
            >
              返回野外
            </button>
          </div>
        )}

        {/* Locked Target / Boss HP Bar */}
        {hud.target && (
          <div className={`rounded-xl px-3 py-1.5 w-72 sm:w-80 pointer-events-none ${theme.panelClass}`}>
            <div className="flex items-center justify-between text-xs mb-1">
              <span
                className={`font-bold ${
                  hud.target.tier === 'boss'
                    ? 'text-orange-300'
                    : hud.target.tier === 'ai_red'
                    ? 'text-red-400'
                    : 'text-rose-200'
                }`}
              >
                {hud.target.title ? `【${hud.target.title}】` : ''}
                {hud.target.name}
              </span>
              <span className="font-mono text-[11px] text-white/75">Lv.{hud.target.level}</span>
            </div>
            <div className="relative h-3 rounded bg-black/75 border border-white/12 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  hud.target.tier === 'boss'
                    ? 'bg-gradient-to-r from-red-800 via-orange-500 to-amber-400'
                    : 'bg-gradient-to-r from-rose-800 to-rose-400'
                }`}
                style={{ width: `${(hud.target.hp / Math.max(1, hud.target.maxHp)) * 100}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center text-[9px] font-mono font-bold text-white drop-shadow">
                {hud.target.hp} / {hud.target.maxHp}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Combo Counter */}
      {hud.comboCount > 1 && (
        <div className="fixed right-6 top-1/2 -translate-y-1/2 pointer-events-none text-right">
          <div className="text-4xl font-black italic tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-600 drop-shadow-[0_4px_12px_rgba(245,158,11,0.65)]">
            {hud.comboCount} <span className="text-lg not-italic">连斩</span>
          </div>
          <div className="w-28 h-1.5 ml-auto mt-1 rounded-full bg-black/60 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-orange-500 to-yellow-300" style={{ width: `${hud.comboTimerPct}%` }} />
          </div>
        </div>
      )}

      {/* Dramatic Top Announcement Banner */}
      {banner && (
        <div
          key={banner.id}
          className="fixed top-28 left-1/2 -translate-x-1/2 z-40 pointer-events-none animate-banner px-5 py-2 rounded-full bg-gradient-to-r from-transparent via-black/88 to-transparent border-y border-[#d4af37]/60"
        >
          <span
            className="text-sm sm:text-base font-bold tracking-wider"
            style={{ color: banner.quality ? QUALITY_META[banner.quality].color : '#fde68a' }}
          >
            {banner.text}
          </span>
        </div>
      )}

      {/* =====================================================================
          TOP-RIGHT: OBSIDIAN MINIMAP & 5-ACT QUEST TRACKER
         ===================================================================== */}
      <div className="fixed top-3 right-3 pointer-events-auto flex flex-col items-end gap-2">
        <div className="flex flex-col items-center">
          <button
            onClick={() => setModal({ kind: 'activity', tab: 'world' })}
            title="点击打开九州世界地图与五幕主线 (M)"
            className={`relative overflow-hidden p-1.5 cursor-pointer hover:border-amber-300/75 transition ${
              resolvedLayout === 'mobile' ? 'w-22 h-22' : 'w-26 h-26 sm:w-30 sm:h-30'
            } ${theme.minimapFrameClass}`}
          >
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle,rgba(255,255,255,0.22)_1px,transparent_1px)] bg-[length:12px_12px]" />
            <div className="absolute inset-x-0 top-1/2 h-px bg-white/10" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-white/10" />

            {hud.minimapDots.map((dot) => {
              const cls =
                dot.kind === 'player'
                  ? 'w-2.5 h-2.5 bg-amber-300 ring-2 ring-white shadow-[0_0_8px_#fde047] z-10'
                  : dot.kind === 'boss'
                  ? 'w-2.5 h-2.5 bg-orange-500 ring-1 ring-yellow-200 animate-pulse'
                  : dot.kind === 'ai_player'
                  ? 'w-2 h-2 bg-red-500 ring-1 ring-white'
                  : dot.kind === 'monster'
                  ? 'w-1.5 h-1.5 bg-rose-400'
                  : dot.kind === 'npc'
                  ? 'w-2 h-2 bg-sky-400'
                  : dot.kind === 'loot_high'
                  ? 'w-2 h-2 bg-purple-400 animate-ping'
                  : 'w-1.5 h-1.5 bg-orange-300';
              return (
                <div
                  key={dot.id}
                  className={`absolute rounded-full -translate-x-1/2 -translate-y-1/2 ${cls}`}
                  style={{ left: `${dot.x * 100}%`, top: `${dot.y * 100}%` }}
                />
              );
            })}

            <div className="absolute bottom-1 inset-x-0 text-center text-[9px] font-mono text-white/85 bg-black/60 py-0.5">
              {hud.mapName.split('·')[0]} ({hud.coords.gx},{hud.coords.gy})
            </div>
          </button>

          <div className="mt-1 flex items-center gap-1.5 text-[10px] text-white/55 font-mono bg-black/55 px-2 py-0.5 rounded-full">
            <span>FPS {hud.fps}</span>
            {hud.lastAutoSaveAt && (
              <>
                <span>·</span>
                <span className="text-emerald-300/80">已自动存档</span>
              </>
            )}
          </div>
        </div>

        {/* 5-Act Main Story Tracker (Hidden in compact Mobile Landscape so bottom-right radial skill wheel stays 100% unobstructed!) */}
        {resolvedLayout === 'pc' && (
          <button
            onClick={() => setModal({ kind: 'activity', tab: 'world' })}
            className={`hidden sm:block w-52 rounded-xl p-2.5 text-left text-xs cursor-pointer hover:border-amber-300/70 transition ${theme.panelClass}`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className={`text-xs ${theme.titleFontClass}`}>{hud.quest.title}</span>
              <span className={`text-[10px] font-bold ${hud.quest.completed ? 'text-emerald-400' : 'text-amber-300'}`}>
                {hud.quest.completed ? '已达成' : `${hud.quest.currentCount}/${hud.quest.targetCount}`}
              </span>
            </div>
            <p className="text-[11px] text-white/75 leading-snug">{hud.quest.objectiveText}</p>
          </button>
        )}
      </div>

      {/* =====================================================================
          PC MODE: BOTTOM-LEFT CHANNEL + BOTTOM-CENTER SKILL HOTBAR
         ===================================================================== */}
      {resolvedLayout === 'pc' && (
        <>
          <div className="fixed bottom-3 left-3 pointer-events-auto w-72 sm:w-80">
            <div className={`rounded-xl p-2.5 ${theme.panelClass}`}>
              <div className="flex items-center justify-between text-[10px] text-white/55 border-b border-white/10 pb-1 mb-1.5">
                <span>江湖传闻 · 战斗/PK/爆装频道</span>
                <span>行囊 {hud.inventory.length}/60</span>
              </div>
              <div className="h-24 overflow-y-auto space-y-1 pr-1 text-[11px] leading-snug">
                {logs.slice(-16).map((l) => (
                  <div key={l.id} className="text-white/85">
                    <span className="text-white/40 font-mono text-[10px] mr-1">[{l.timestamp}]</span>
                    <span
                      style={{
                        color: l.highlight
                          ? QUALITY_META[l.highlight].color
                          : l.channel === 'pk'
                          ? '#f87171'
                          : l.channel === 'story'
                          ? '#7dd3fc'
                          : l.channel === 'system'
                          ? '#fcd34d'
                          : '#e2e8f0',
                      }}
                    >
                      {l.text}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="fixed bottom-3 left-1/2 -translate-x-1/2 pointer-events-auto">
            <div className={`rounded-xl px-3 py-2 flex items-center gap-2 ${theme.panelClass}`}>
              <button
                onClick={onBasicAttack}
                className={`relative w-12 h-12 flex flex-col items-center justify-center transition cursor-pointer ${theme.skillSlotClass}`}
                title="普攻三连击 (空格 / 鼠标左键)"
              >
                <Swords className="w-5 h-5 text-amber-200" />
                <span className="text-[9px] text-white/80 mt-0.5">三连斩</span>
                <span className="absolute top-0.5 left-1 text-[8px] font-mono text-white/50">SPC</span>
              </button>

              {activeSkills.map((skill) => {
                const rt = skillRuntimeMap[skill.id];
                const cdSec = rt && rt.remainingCdMs > 0 ? (rt.remainingCdMs / 1000).toFixed(1) : null;
                const buffed = rt?.buffActive;
                return (
                  <button
                    key={skill.id}
                    onClick={() => onCastSkill(skill.id)}
                    title={`${skill.name} (${skill.keyPc}/${skill.altKeyPc})：${skill.description}`}
                    className={`relative w-13 h-13 flex flex-col items-center justify-center transition cursor-pointer overflow-hidden ${
                      theme.skillSlotClass
                    } ${buffed ? 'animate-pulse-gold ring-2 ring-orange-400' : ''} ${
                      skill.isUltimate ? 'border-amber-300/80' : ''
                    }`}
                  >
                    {SKILL_ICONS[skill.id]}
                    <span className="text-[9px] text-white/90 mt-0.5 leading-none">{skill.name.slice(0, 3)}</span>
                    <span className="absolute top-0.5 left-1 text-[8px] font-mono text-amber-200/80">
                      {skill.keyPc}/{skill.altKeyPc}
                    </span>
                    {buffed && (
                      <span className="absolute -top-0.5 right-0.5 px-1 rounded bg-orange-500 text-[8px] font-bold text-white">
                        必爆
                      </span>
                    )}
                    {cdSec && (
                      <div className="absolute inset-0 bg-black/75 flex items-center justify-center text-sm font-mono font-bold text-amber-200">
                        {cdSec}
                      </div>
                    )}
                  </button>
                );
              })}

              <div className="h-9 w-px bg-white/15 mx-0.5" />

              <button
                onClick={onUseHpPotion}
                className={`relative w-10 h-11 flex flex-col items-center justify-center cursor-pointer ${theme.skillSlotClass}`}
                title="金疮药 (F1)"
              >
                <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-b from-red-400 to-red-700 border border-white/40" />
                <span className="text-[9px] font-mono text-white/80 mt-0.5">×{hud.potionHpCount}</span>
                <span className="absolute top-0.5 left-1 text-[8px] font-mono text-white/50">F1</span>
              </button>

              <button
                onClick={onUseMpPotion}
                className={`relative w-10 h-11 flex flex-col items-center justify-center cursor-pointer ${theme.skillSlotClass}`}
                title="凝神丹 (F2)"
              >
                <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-b from-sky-400 to-blue-700 border border-white/40" />
                <span className="text-[9px] font-mono text-white/80 mt-0.5">×{hud.potionMpCount}</span>
                <span className="absolute top-0.5 left-1 text-[8px] font-mono text-white/50">F2</span>
              </button>

              <button
                onClick={onToggleAutoBattle}
                className={`px-2.5 h-11 rounded-lg text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition ${
                  hud.autoBattle ? theme.primaryBtnClass : theme.skillSlotClass
                }`}
              >
                <Play className="w-3.5 h-3.5" />
                <span>{hud.autoBattle ? '挂机中' : '挂机'}</span>
              </button>

              <button
                onClick={onPickupLoot}
                className={`px-2 h-11 rounded-lg text-[10px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${theme.skillSlotClass}`}
                title="一键拾取周围掉落 (F)"
              >
                <Package className="w-3.5 h-3.5 text-amber-300" />
                <span>拾取(F)</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* =====================================================================
          MOBILE LANDSCAPE MODE: FLOATING JOYSTICK + RADIAL SKILL WHEEL
         ===================================================================== */}
      {resolvedLayout === 'mobile' && (
        <>
          <FloatingJoystick themeId="obsidian_gold" onMove={onJoystickMove} />

          <div className="fixed bottom-4 right-4 w-56 h-52 pointer-events-auto select-none">
            <button
              onClick={onSmartLock}
              className={`absolute left-2 top-3 w-11 h-11 rounded-full flex flex-col items-center justify-center cursor-pointer ${theme.skillSlotClass}`}
            >
              <Crosshair className="w-4 h-4 text-rose-300" />
              <span className="text-[8px] text-white/85">锁敌</span>
            </button>

            <div className="absolute left-0 bottom-2 flex flex-col gap-1.5">
              <button
                onClick={onToggleAutoBattle}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                  hud.autoBattle ? theme.primaryBtnClass : theme.panelClass
                }`}
              >
                {hud.autoBattle ? '自动挂机中' : '一键挂机'}
              </button>
              <button
                onClick={onPickupLoot}
                className={`px-2.5 py-1 rounded-full text-[10px] text-amber-200 cursor-pointer ${theme.panelClass}`}
              >
                一键拾取
              </button>
            </div>

            {activeSkills.map((skill, idx) => {
              const positions = [
                { right: 112, bottom: 10 },
                { right: 102, bottom: 72 },
                { right: 56, bottom: 118 },
                { right: 4, bottom: 116 },
              ];
              const pos = positions[idx];
              const rt = skillRuntimeMap[skill.id];
              const cdSec = rt && rt.remainingCdMs > 0 ? (rt.remainingCdMs / 1000).toFixed(1) : null;
              const buffed = rt?.buffActive;

              return (
                <button
                  key={skill.id}
                  onClick={() => onCastSkill(skill.id)}
                  style={{ right: `${pos.right}px`, bottom: `${pos.bottom}px` }}
                  className={`absolute w-13 h-13 rounded-full flex flex-col items-center justify-center overflow-hidden cursor-pointer ${
                    theme.skillSlotClass
                  } ${buffed ? 'animate-pulse-gold ring-2 ring-orange-400' : ''}`}
                >
                  {SKILL_ICONS[skill.id]}
                  <span className="text-[8px] text-white/90">{skill.name.slice(0, 2)}</span>
                  {cdSec && (
                    <div className="absolute inset-0 bg-black/75 flex items-center justify-center text-xs font-mono font-bold text-amber-200">
                      {cdSec}
                    </div>
                  )}
                </button>
              );
            })}

            <button
              onClick={onBasicAttack}
              className={`absolute right-2 bottom-2 w-20 h-20 rounded-full flex flex-col items-center justify-center cursor-pointer active:scale-95 transition ${theme.primaryBtnClass}`}
            >
              <Swords className="w-7 h-7" />
              <span className="text-[11px] font-bold mt-0.5">普攻</span>
            </button>
          </div>
        </>
      )}

      {/* Subtle Bottom-Right Status Footer */}
      <div className="fixed bottom-1.5 right-3 hidden xl:flex items-center gap-1.5 text-[10px] text-white/40 pointer-events-none">
        <Shield className="w-3 h-3" />
        <span>《新·征途》2.5D 单机刷宝 ARPG · 暗黑鎏金版 · {schoolMeta.name}</span>
      </div>

      {/* =====================================================================
          FULL PHASE 2 / 3 / 4 OBSIDIAN-GOLD MODALS
         ===================================================================== */}
      {modal?.kind === 'char' && (
        <CharacterBagModal
          hud={hud}
          initialTab={modal.tab}
          onClose={() => setModal(null)}
          onEquip={onEquipItem}
          onSalvage={onSalvageItem}
          onSalvageLow={onSalvageLow}
          onSetLootFilter={onSetLootFilter}
          onSwitchClass={onSwitchClass}
        />
      )}

      {modal?.kind === 'forge' && (
        <ForgeModal
          hud={hud}
          onClose={() => setModal(null)}
          onEnhance={onEnhanceSlot}
          onReforge={onReforgeSlot}
          onSocketGem={onSocketGem}
          onInheritStars={onInheritStars}
        />
      )}

      {modal?.kind === 'pet' && (
        <PetMountModal
          hud={hud}
          onClose={() => setModal(null)}
          onEvolvePet={onEvolvePet}
          onUnlockOrEquipMount={onUnlockOrEquipMount}
          onToggleMount={onToggleMount}
        />
      )}

      {modal?.kind === 'activity' && (
        <ActivityWorldModal
          hud={hud}
          initialTab={modal.tab}
          onClose={() => setModal(null)}
          onTravelMap={onTravelMap}
          onStartNationalWar={onStartNationalWar}
          onStartDemonTower={onStartDemonTower}
          onStartDragonLair={onStartDragonLair}
          onStartEscort={onStartEscort}
          onStartSpy={onStartSpy}
          onToggleMercenary={onToggleMercenary}
        />
      )}

      {modal?.kind === 'save' && (
        <SaveManagerModal
          hud={hud}
          buildSavePayload={buildSavePayload}
          onApplySave={onApplySave}
          onClose={() => setModal(null)}
        />
      )}

      {encounter && <EncounterModal encounter={encounter} onResolve={onResolveEncounter} />}
      {npcDialogMapId && (
        <NpcStoryDialogModal
          mapId={npcDialogMapId}
          silver={hud.silver}
          onBuySupply={onBuySupply}
          onOpenWorld={() => setModal({ kind: 'activity', tab: 'world' })}
          onClose={onCloseNpcDialog}
        />
      )}
      {settlement && (
        <DungeonSettlementModal
          settlement={settlement}
          onPickCard={onPickDungeonCard}
          onClose={onCloseSettlement}
        />
      )}
    </div>
  );
};
