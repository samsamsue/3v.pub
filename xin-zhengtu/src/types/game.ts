/**
 * 《新·征途》2.5D HTML5 单机 ARPG —— 全量核心数据结构与接口定义
 * 严格遵循 PRD 2~6 章规范，覆盖五职业、12 槽位装备、五行灵魂锁链、15 星升星、
 * 神兽三阶段、五幕剧情、拟真 AI 生态、活动/副本/模拟国战、IndexedDB A/B 存档体系。
 */

export type UIThemeId = 'obsidian_gold' | 'ink_jade' | 'classic_bronze';
export type ControlLayoutMode = 'auto' | 'pc' | 'mobile';

// 8-direction logic; 5 rendered directions (S, SE, E, NE, N) + 3 mirrored (SW, W, NW)
export type Direction8 = 'S' | 'SE' | 'E' | 'NE' | 'N' | 'NW' | 'W' | 'SW';
export type BaseDirection5 = 'S' | 'SE' | 'E' | 'NE' | 'N';

export type ActionState =
  | 'idle'
  | 'run'
  | 'combo1'
  | 'combo2'
  | 'combo3'
  | 'skill_charge'
  | 'skill_whirlwind'
  | 'skill_slam'
  | 'skill_ult'
  | 'hit'
  | 'death';

export type ClassSchool = 'wushu' | 'sheshu' | 'fashu' | 'zhaohuan' | 'xianshu';

export type EquipSlot =
  | 'weapon'
  | 'offhand'
  | 'helmet'
  | 'armor'
  | 'bracer'
  | 'belt'
  | 'greaves'
  | 'boots'
  | 'necklace'
  | 'ring1'
  | 'ring2'
  | 'jade';

export type ItemQuality = 'white' | 'blue' | 'yellow' | 'green' | 'purple' | 'legendary';

export type WuXingElement = 'metal' | 'wood' | 'water' | 'fire' | 'earth';

export type SoulChainAffixType =
  | 'phys_dmg_reduce'
  | 'magic_dmg_reduce'
  | 'dmg_increase'
  | 'reflect_dmg'
  | 'ignore_def';

export interface SoulChainAffix {
  type: SoulChainAffixType;
  label: string;
  valuePct: number;
  requiredElement: WuXingElement;
  linkedSlot: EquipSlot;
  activated: boolean;
}

export interface EquipGemSocket {
  slotIndex: number;
  gemType: 'attack' | 'crit' | 'hp' | 'resist' | null;
  tier: number;
  value: number;
}

export interface EquipmentItem {
  uid: string;
  templateId: string;
  name: string;
  slot: EquipSlot;
  quality: ItemQuality;
  levelReq: number;
  stars: number; // 0 ~ 15
  element: WuXingElement;
  baseAtk: number;
  baseDef: number;
  baseHp: number;
  critRate: number;
  critDmg: number;
  soulAffix?: SoulChainAffix;
  sockets: EquipGemSocket[];
  powerScore: number;
}

export type PetStage = 'infant' | 'growth' | 'awakened';

export interface PetState {
  id: string;
  name: string;
  stage: PetStage;
  level: number;
  exp: number;
  hp: number;
  maxHp: number;
  atk: number;
  auraCritBonus: number;
  auraAtkBonus: number;
  active: boolean;
}

export interface MountState {
  id: string;
  name: string;
  tier: number;
  speedBonusPct: number;
  mounted: boolean;
}

export interface SkillDefinition {
  id: string;
  keyPc: string;
  altKeyPc: string;
  name: string;
  school: ClassSchool;
  cooldownMs: number;
  mpCost: number;
  damageMultiplier: number;
  range: number;
  aoeRadius: number;
  description: string;
  accentColor: string;
  isUltimate?: boolean;
}

export interface SkillRuntimeState {
  id: string;
  remainingCdMs: number;
  maxCdMs: number;
  buffActive?: boolean;
  buffRemainingMs?: number;
}

export type MapId =
  | 'qingyuan_village'
  | 'phoenix_city'
  | 'chu_royal_city'
  | 'border_pass'
  | 'ancient_dragon_lair'
  | 'jiuyou_abyss';

export type StoryActId = 1 | 2 | 3 | 4 | 5;

export interface QuestProgress {
  act: StoryActId;
  questId: string;
  title: string;
  objectiveText: string;
  currentCount: number;
  targetCount: number;
  completed: boolean;
}

export interface CombatLogEntry {
  id: string;
  timestamp: string;
  channel: 'system' | 'combat' | 'loot' | 'pk' | 'story';
  text: string;
  highlight?: ItemQuality;
}

export interface TargetHudInfo {
  id: string;
  name: string;
  title?: string;
  level: number;
  hp: number;
  maxHp: number;
  tier: 'normal' | 'elite' | 'boss' | 'ai_red' | 'ai_rival';
  statusEffects: Array<'burn' | 'freeze' | 'shock' | 'armor_break'>;
}

export interface MinimapEntityDot {
  id: string;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  kind: 'player' | 'pet' | 'monster' | 'boss' | 'npc' | 'ai_player' | 'loot_high';
}

export type ActiveModeKind =
  | 'world'
  | 'national_war'
  | 'demon_tower'
  | 'dragon_lair'
  | 'escort'
  | 'spy';

export interface ActiveModeBannerState {
  kind: ActiveModeKind;
  title: string;
  subtitle: string;
  progressPct: number;
  timerSec?: number;
  stageLabel: string;
  qualityTier?: 'white' | 'green' | 'blue' | 'purple' | 'legendary';
  canCommandReinforcements?: boolean;
  commandCdMs?: number;
}

export interface DungeonRewardCard {
  index: number;
  flipped: boolean;
  label: string;
  quality: ItemQuality;
  item?: EquipmentItem;
  stones?: number;
  silver?: number;
}

export interface DungeonSettlement {
  dungeonName: string;
  rating: 'SSS' | 'SS' | 'S' | 'A';
  elapsedSec: number;
  deaths: number;
  cards: DungeonRewardCard[];
  picksRemaining: number;
}

export interface PlayerHudSnapshot {
  name: string;
  title: string;
  nation: string;
  school: ClassSchool;
  secondarySchool: ClassSchool | null;
  level: number;
  exp: number;
  maxExp: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  def: number;
  critRate: number;
  soulChainsActive: number;
  powerScore: number;
  starTier: 0 | 5 | 8 | 12 | 15;
  silver: number;
  enhanceStones: number;
  enhancePity: number;
  comboCount: number;
  comboTimerPct: number;
  enhancedSlamReady: boolean;
  enhancedSlamRemainingMs: number;
  autoBattle: boolean;
  autoLootFilter: ItemQuality;
  mapId: MapId;
  mapName: string;
  coords: { gx: number; gy: number };
  fps: number;
  activeEntities: number;
  skills: SkillRuntimeState[];
  target: TargetHudInfo | null;
  pet: PetState;
  mount: MountState;
  unlockedMountTier: number;
  quest: QuestProgress;
  storyActIndex: number;
  towerMaxFloor: number;
  towerCurrentFloor: number;
  dailyCounters: {
    escortUsed: number;
    spyUsed: number;
    dragonLairUsed: number;
  };
  hiredMercenaries: string[];
  activeMode: ActiveModeBannerState;
  minimapDots: MinimapEntityDot[];
  equipped: Partial<Record<EquipSlot, EquipmentItem>>;
  inventory: EquipmentItem[];
  potionHpCount: number;
  potionMpCount: number;
  potionHpCdMs: number;
  potionMpCdMs: number;
  lastAutoSaveAt: number | null;
}

// IndexedDB A/B Rollback Save Schema (PRD 3.6)
export interface SaveSlotSummary {
  slotId: 'auto' | 'manual_1' | 'manual_2' | 'manual_3';
  empty: boolean;
  characterName?: string;
  school?: ClassSchool;
  level?: number;
  powerScore?: number;
  mapName?: string;
  starTier?: number;
  savedAt?: number;
}

export interface SavePayloadV1 {
  schemaVersion: 1;
  savedAt: number;
  checksum: string;
  player: {
    name: string;
    school: ClassSchool;
    level: number;
    exp: number;
    hp: number;
    mp: number;
    silver: number;
    enhanceStones: number;
    mapId: MapId;
    gx: number;
    gy: number;
  };
  equipped: Partial<Record<EquipSlot, EquipmentItem>>;
  inventory: EquipmentItem[];
  pet: PetState;
  mount: MountState;
  quest: QuestProgress;
  towerMaxFloor: number;
  dailyCounters: {
    escortUsed: number;
    spyUsed: number;
    dragonLairUsed: number;
  };
  settings: {
    uiTheme: UIThemeId;
    layoutMode: ControlLayoutMode;
    muted: boolean;
    autoLootFilter: ItemQuality;
  };
}
