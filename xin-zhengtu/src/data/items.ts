import type { EquipmentItem, EquipSlot, ItemQuality, WuXingElement } from '../types/game';
import { QUALITY_META } from './skills';

const PREFIXES: Record<ItemQuality, string[]> = {
  white: ['青铜', '生铁', '粗制'],
  blue: ['精钢', '百炼', '寒铁'],
  yellow: ['玄铁', '破军', '赤霄'],
  green: ['天罡', '青龙', '流云'],
  purple: ['紫微', '太虚', '九霄'],
  legendary: ['轩辕', '太古', '灭世'],
};

const SLOT_BASE_NAMES: Record<EquipSlot, string[]> = {
  weapon: ['朴刀', '斩马刀', '龙渊刃', '圣王剑'],
  offhand: ['玄铁盾', '护心镜', '虎纹圆盾'],
  helmet: ['凤翅盔', '玄鳞兜鍪', '天罡战盔'],
  armor: ['锁子甲', '明光铠', '龙鳞圣甲'],
  bracer: ['玄钢护腕', '虎魄臂铠'],
  belt: ['狮蛮玉带', '玄龙束腰'],
  greaves: ['铁鳞护腿', '镇岳腿甲'],
  boots: ['追风战靴', '踏云履'],
  necklace: ['玄玉链', '镇魂坠'],
  ring1: ['赤血戒', '龙纹指环'],
  ring2: ['星陨戒', '太虚魔戒'],
  jade: ['轩辕残玉', '麒麟兵符'],
};

const ELEMENTS: WuXingElement[] = ['metal', 'wood', 'water', 'fire', 'earth'];
const ALL_SLOTS: EquipSlot[] = [
  'weapon',
  'offhand',
  'helmet',
  'armor',
  'bracer',
  'belt',
  'greaves',
  'boots',
  'necklace',
  'ring1',
  'ring2',
  'jade',
];

const QUALITY_MULT: Record<ItemQuality, number> = {
  white: 1.0,
  blue: 1.32,
  yellow: 1.72,
  green: 2.25,
  purple: 3.1,
  legendary: 4.35,
};

let uidCounter = 1000;

export function rollLootQuality(isBoss: boolean, isElite: boolean): ItemQuality {
  const r = Math.random() * 100;
  if (isBoss) {
    if (r < 34) return 'legendary';
    if (r < 84) return 'purple';
    return 'green';
  }
  if (isElite) {
    if (r < 12) return 'legendary';
    if (r < 42) return 'purple';
    if (r < 72) return 'green';
    return 'yellow';
  }
  // Normal monster: generous satisfying ARPG drop table for testing light pillars
  if (r < 4.5) return 'legendary';
  if (r < 16) return 'purple';
  if (r < 34) return 'green';
  if (r < 58) return 'yellow';
  if (r < 82) return 'blue';
  return 'white';
}

export function generateEquipment(level: number, forcedQuality?: ItemQuality, forcedSlot?: EquipSlot): EquipmentItem {
  const quality = forcedQuality ?? rollLootQuality(false, false);
  const slot = forcedSlot ?? ALL_SLOTS[Math.floor(Math.random() * ALL_SLOTS.length)];
  const prefixPool = PREFIXES[quality];
  const basePool = SLOT_BASE_NAMES[slot];
  const prefix = prefixPool[Math.floor(Math.random() * prefixPool.length)];
  const baseName = basePool[Math.floor(Math.random() * basePool.length)];
  const element = ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)];

  const qMult = QUALITY_MULT[quality];
  const lvlScale = 1 + level * 0.16;
  const isOffense = slot === 'weapon' || slot === 'ring1' || slot === 'ring2' || slot === 'necklace' || slot === 'jade';

  const baseAtk = Math.round((isOffense ? 24 : 7) * lvlScale * qMult * (0.92 + Math.random() * 0.18));
  const baseDef = Math.round((isOffense ? 6 : 20) * lvlScale * qMult * (0.92 + Math.random() * 0.18));
  const baseHp = Math.round((isOffense ? 45 : 140) * lvlScale * qMult * (0.92 + Math.random() * 0.18));
  const critRate = Number(((isOffense ? 1.8 : 0.6) * qMult).toFixed(1));
  const critDmg = Math.round((isOffense ? 8 : 3) * qMult);
  const stars = quality === 'legendary' ? 8 : quality === 'purple' ? 5 : 0;

  const soulAffix =
    quality === 'green' || quality === 'purple' || quality === 'legendary'
      ? {
          type: (isOffense ? 'dmg_increase' : 'phys_dmg_reduce') as 'dmg_increase' | 'phys_dmg_reduce',
          label: isOffense ? '伤害增加' : '物理减伤',
          valuePct: quality === 'legendary' ? 12 : quality === 'purple' ? 8 : 5,
          requiredElement: ELEMENTS[(ELEMENTS.indexOf(element) + 1) % ELEMENTS.length],
          linkedSlot: ALL_SLOTS[(ALL_SLOTS.indexOf(slot) + 1) % ALL_SLOTS.length],
          activated: Math.random() > 0.35,
        }
      : undefined;

  const powerScore = Math.round(baseAtk * 4.5 + baseDef * 3.1 + baseHp * 0.6 + critRate * 28 + stars * 160);

  return {
    uid: `eq_${Date.now()}_${++uidCounter}`,
    templateId: `${slot}_${quality}`,
    name: `${prefix}·${baseName}`,
    slot,
    quality,
    levelReq: Math.max(1, level - 2),
    stars,
    element,
    baseAtk,
    baseDef,
    baseHp,
    critRate,
    critDmg,
    soulAffix,
    sockets: [
      { slotIndex: 0, gemType: quality === 'legendary' ? 'attack' : null, tier: quality === 'legendary' ? 3 : 0, value: quality === 'legendary' ? 48 : 0 },
      { slotIndex: 1, gemType: null, tier: 0, value: 0 },
    ],
    powerScore,
  };
}

export function createStarterEquipment(): Partial<Record<EquipSlot, EquipmentItem>> {
  const weapon = generateEquipment(18, 'purple', 'weapon');
  weapon.name = '紫微·青龙斩马刀';
  weapon.stars = 12;
  weapon.baseAtk = 342;
  weapon.critRate = 9.5;
  weapon.powerScore = 4680;

  const armor = generateEquipment(16, 'green', 'armor');
  armor.name = '天罡·明光战铠';
  armor.stars = 8;

  const helmet = generateEquipment(15, 'yellow', 'helmet');
  helmet.name = '破军·凤翅盔';
  helmet.stars = 5;

  const jade = generateEquipment(18, 'legendary', 'jade');
  jade.name = '轩辕·半块残玉';
  jade.stars = 12;
  jade.soulAffix = {
    type: 'ignore_def',
    label: '忽视目标防御',
    valuePct: 14,
    requiredElement: 'fire',
    linkedSlot: 'weapon',
    activated: true,
  };

  return { weapon, armor, helmet, jade };
}

export function getQualityRank(q: ItemQuality): number {
  const order: ItemQuality[] = ['white', 'blue', 'yellow', 'green', 'purple', 'legendary'];
  return order.indexOf(q);
}

export function formatQualityLabel(q: ItemQuality): string {
  return QUALITY_META[q].label;
}
