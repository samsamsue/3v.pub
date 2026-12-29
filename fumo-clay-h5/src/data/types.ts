export type ElementType = 'physical' | 'fire' | 'ice' | 'thunder' | 'holy' | 'dark';

export type StatusEffectId = 'poison' | 'stun' | 'atk_up' | 'def_up';

export interface ActiveStatus {
  id: StatusEffectId;
  turns: number;
}

export type EquipSlot = 'weapon' | 'armor' | 'helm' | 'boots' | 'accessory';

export interface StatBonus {
  maxHp?: number;
  maxMp?: number;
  atk?: number;
  def?: number;
  agi?: number;
  spirit?: number;
}

export interface ItemDef {
  id: string;
  name: string;
  category: 'consumable' | 'talisman' | 'key' | 'equipment';
  slot?: EquipSlot;
  icon: string; // relative to /assets/
  description: string;
  price: number;
  sellPrice: number;
  // Consumable / talisman effects
  healHp?: number;
  healMp?: number;
  revive?: boolean;
  cureStatus?: boolean;
  damage?: number;
  element?: ElementType;
  targetAll?: boolean;
  // Equipment stats
  stats?: StatBonus;
  usableBy?: string[]; // optional hero ids
}

export interface SkillDef {
  id: string;
  name: string;
  mpCost: number;
  type: 'attack' | 'heal' | 'revive' | 'buff' | 'cleanse';
  target: 'single_enemy' | 'all_enemies' | 'single_ally' | 'all_allies' | 'self';
  element: ElementType;
  power: number; // multiplier or base heal
  statusEffect?: { id: StatusEffectId; chance: number; turns: number };
  learnLevel: number;
  description: string;
  vfxColor: string;
}

export interface HeroTemplate {
  id: string;
  name: string;
  title: string;
  spriteKey: string;
  portrait: string;
  baseLevel: number;
  baseStats: {
    maxHp: number;
    maxMp: number;
    atk: number;
    def: number;
    agi: number;
    spirit: number;
  };
  growth: {
    maxHp: number;
    maxMp: number;
    atk: number;
    def: number;
    agi: number;
    spirit: number;
  };
  skillIds: string[];
  initialEquip: Partial<Record<EquipSlot, string>>;
}

export interface HeroState {
  id: string;
  name: string;
  title: string;
  spriteKey: string;
  portrait: string;
  level: number;
  exp: number;
  nextLevelExp: number;
  hp: number;
  mp: number;
  baseMaxHp: number;
  baseMaxMp: number;
  baseAtk: number;
  baseDef: number;
  baseAgi: number;
  baseSpirit: number;
  skills: string[];
  equipment: Partial<Record<EquipSlot, string>>;
  statuses: ActiveStatus[];
}

export interface MonsterDef {
  id: string;
  name: string;
  spriteKey: string;
  isBoss?: boolean;
  level: number;
  maxHp: number;
  maxMp: number;
  atk: number;
  def: number;
  agi: number;
  spirit: number;
  expReward: number;
  goldReward: number;
  weakness?: ElementType;
  resist?: ElementType;
  skills: Array<{
    name: string;
    power: number;
    element: ElementType;
    targetAll?: boolean;
    chance: number;
    statusEffect?: { id: StatusEffectId; chance: number; turns: number };
  }>;
  drops: Array<{ itemId: string; chance: number }>;
}

export interface DialogLine {
  speaker: string;
  portrait?: string;
  text: string;
  mood?: 'normal' | 'happy' | 'serious' | 'angry';
}

export interface MapPortal {
  id: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  targetMap: string;
  targetX: number;
  targetY: number;
  label: string;
  requireFlag?: string;
  lockedMessage?: string;
}

export interface MapChest {
  id: string;
  x: number;
  y: number;
  gold?: number;
  items?: Array<{ itemId: string; count: number }>;
}

export interface MapNpc {
  id: string;
  name: string;
  spriteKey: string;
  portrait?: string;
  x: number;
  y: number;
  role: 'story' | 'shop_item' | 'shop_equip' | 'inn' | 'villager' | 'boss' | 'shrine' | 'switch' | 'gate';
  shopItemIds?: string[];
  bossEncounterId?: string;
  hideIfFlag?: string;
  showIfFlag?: string;
  propImage?: string; // optional static prop instead of animated sprite
  animatedPropKey?: string; // e.g. 'prop_seal_gate'
}

export interface MapProp {
  image?: string;
  animatedKey?: string;
  x: number; // tile x
  y: number; // tile y
  scale?: number;
  blocks?: Array<[number, number]>; // relative blocked tile offsets
}

export interface GameMapDef {
  id: string;
  name: string;
  subtitle: string;
  theme: 'village' | 'wild' | 'cave' | 'boss';
  groundTexture: string;
  /** Optional full pre-rendered 2.5D claymation diorama map backdrop (replaces tiling bricks & code squares!) */
  fullSceneImage?: string;
  /** Real-time WebGL additive warm lantern/rune light halos (in tile coordinates) */
  lanternLights?: Array<{ x: number; y: number; radius?: number; color?: number }>;
  /** Real-time shimmering water highlights (in tile coordinates) */
  waterSparkles?: Array<{ x: number; y: number }>;
  battleBg: string;
  width: number;
  height: number;
  ambientTint: number;
  /** ASCII layout: '.' walkable, '#' blocked wall/tree/water, 'P' path, 'W' water, 'B' bridge */
  layout: string[];
  encounterRate: number; // 0 for safe maps
  encounterPools: Array<{ monsters: string[]; weight: number }>;
  portals: MapPortal[];
  chests: MapChest[];
  npcs: MapNpc[];
  props: MapProp[];
}

export interface QuestEntry {
  id: string;
  title: string;
  description: string;
  checkDone: (flags: Record<string, boolean>) => boolean;
  checkActive: (flags: Record<string, boolean>) => boolean;
}

export interface InventoryEntry {
  itemId: string;
  count: number;
}

export interface SaveSlotData {
  slotId: number;
  savedAt: number;
  mapId: string;
  mapName: string;
  playerX: number;
  playerY: number;
  playerFacing: 'down' | 'up' | 'left' | 'right';
  gold: number;
  playTimeSec: number;
  stepCount: number;
  party: HeroState[];
  inventory: InventoryEntry[];
  openedChests: string[];
  flags: Record<string, boolean>;
  exploredMaps: Record<string, string[]>; // mapId -> array of "x,y"
}
