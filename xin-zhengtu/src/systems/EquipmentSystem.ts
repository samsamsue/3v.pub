import type {
  EquipSlot,
  EquipmentItem,
  ItemQuality,
  WuXingElement,
} from '../types/game';
import { WUXING_LABELS } from '../data/skills';

/**
 * Complete Equipment Crafting, 12-Slot Paperdoll, WuXing 5-Element Soul Chain,
 * 15-Star Enhancement (with Pity & Anti-Drop Charm), Gem Sockets, Reforge & Lossless Inheritance (PRD 3.2)
 */

export const ALL_EQUIP_SLOTS: EquipSlot[] = [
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

// Adjacent ring order for WuXing 5-Element Soul Chain activation!
export const SLOT_LINK_NEXT: Record<EquipSlot, EquipSlot> = {
  weapon: 'jade',
  jade: 'necklace',
  necklace: 'helmet',
  helmet: 'armor',
  armor: 'bracer',
  bracer: 'belt',
  belt: 'greaves',
  greaves: 'boots',
  boots: 'ring1',
  ring1: 'ring2',
  ring2: 'offhand',
  offhand: 'weapon',
};

export function recomputePowerScore(item: EquipmentItem): number {
  const starMult = 1 + item.stars * 0.095;
  const gemBonus = item.sockets.reduce((acc, s) => acc + (s.gemType ? s.value * 4.5 : 0), 0);
  const soulBonus = item.soulAffix?.activated ? item.soulAffix.valuePct * 42 : 0;
  return Math.round(
    (item.baseAtk * 4.6 + item.baseDef * 3.1 + item.baseHp * 0.65) * starMult +
      item.critRate * 32 +
      item.stars * 185 +
      gemBonus +
      soulBonus
  );
}

/**
 * Recalculates WuXing 5-Element Soul Chain activation across all 12 equipped slots!
 * Rule (PRD 3.2.2): An item's Soul Affix activates when its linked adjacent slot holds an item
 * whose element generates/matches `requiredElement` (金→水→木→火→土→金).
 */
export function evaluateSoulChains(
  equipped: Partial<Record<EquipSlot, EquipmentItem>>
): { updated: Partial<Record<EquipSlot, EquipmentItem>>; activeCount: number } {
  const updated: Partial<Record<EquipSlot, EquipmentItem>> = {};
  let activeCount = 0;

  for (const slot of ALL_EQUIP_SLOTS) {
    const item = equipped[slot];
    if (!item) continue;
    const clone: EquipmentItem = { ...item, sockets: item.sockets.map((s) => ({ ...s })) };
    if (clone.soulAffix) {
      const linkedSlot = clone.soulAffix.linkedSlot ?? SLOT_LINK_NEXT[slot];
      const neighbor = equipped[linkedSlot];
      const active = Boolean(
        neighbor &&
          (neighbor.element === clone.soulAffix.requiredElement ||
            WUXING_LABELS[neighbor.element].generates === clone.element)
      );
      clone.soulAffix = { ...clone.soulAffix, linkedSlot, activated: active };
      if (active) activeCount++;
    }
    clone.powerScore = recomputePowerScore(clone);
    updated[slot] = clone;
  }

  return { updated, activeCount };
}

/**
 * Computes set star aura tier (0 / 5 / 8 / 12 / 15) from equipped gear.
 */
export function computeStarTier(equipped: Partial<Record<EquipSlot, EquipmentItem>>): 0 | 5 | 8 | 12 | 15 {
  const items = Object.values(equipped).filter((x): x is EquipmentItem => Boolean(x));
  if (items.length === 0) return 0;
  const maxStars = Math.max(...items.map((i) => i.stars));
  const avgStars = items.reduce((a, b) => a + b.stars, 0) / Math.max(4, items.length);
  if (maxStars >= 15 || avgStars >= 14.5) return 15;
  if (maxStars >= 12 || avgStars >= 11) return 12;
  if (maxStars >= 8 || avgStars >= 7.5) return 8;
  if (maxStars >= 5 || avgStars >= 4.5) return 5;
  return 0;
}

export interface EnhanceCost {
  stones: number;
  silver: number;
  baseSuccessPct: number;
  stoneLabel: string;
}

export function getEnhanceCost(currentStars: number, pityCount: number): EnhanceCost {
  const tier =
    currentStars < 5
      ? { stones: 2, silver: 400, rate: 92, label: '普通升星宝石' }
      : currentStars < 8
      ? { stones: 3, silver: 900, rate: 74, label: '精致升星宝石' }
      : currentStars < 12
      ? { stones: 4, silver: 1800, rate: 54, label: '无暇升星宝石' }
      : { stones: 6, silver: 3600, rate: 34, label: '完美升星宝石' };

  return {
    stones: tier.stones,
    silver: tier.silver,
    baseSuccessPct: Math.min(100, tier.rate + pityCount * 14),
    stoneLabel: tier.label,
  };
}

export function reforgeItem(item: EquipmentItem): EquipmentItem {
  const elements: WuXingElement[] = ['metal', 'wood', 'water', 'fire', 'earth'];
  const nextEl = elements[(elements.indexOf(item.element) + 1 + Math.floor(Math.random() * 4)) % elements.length];
  const roll = 0.94 + Math.random() * 0.24; // slight upward bias so reforging feels rewarding!
  const next: EquipmentItem = {
    ...item,
    element: nextEl,
    baseAtk: Math.max(10, Math.round(item.baseAtk * roll)),
    baseDef: Math.max(6, Math.round(item.baseDef * (0.95 + Math.random() * 0.2))),
    baseHp: Math.max(30, Math.round(item.baseHp * (0.95 + Math.random() * 0.2))),
    critRate: Number(Math.min(22, Math.max(1, item.critRate * (0.92 + Math.random() * 0.22))).toFixed(1)),
  };
  next.powerScore = recomputePowerScore(next);
  return next;
}

export function socketGem(
  item: EquipmentItem,
  socketIndex: number,
  gemType: 'attack' | 'crit' | 'hp' | 'resist',
  tier = 3
): EquipmentItem {
  const valMap = {
    attack: 22 * tier,
    crit: 1.5 * tier,
    hp: 140 * tier,
    resist: 18 * tier,
  };
  const nextSockets = item.sockets.map((s, idx) =>
    idx === socketIndex ? { slotIndex: idx, gemType, tier, value: valMap[gemType] } : { ...s }
  );
  const next: EquipmentItem = { ...item, sockets: nextSockets };
  next.powerScore = recomputePowerScore(next);
  return next;
}

/**
 * Lossless Star Inheritance (PRD 3.2.3): transfers stars from source item to target item cleanly.
 */
export function inheritStars(
  source: EquipmentItem,
  target: EquipmentItem
): { nextSource: EquipmentItem; nextTarget: EquipmentItem } {
  const transferred = Math.max(source.stars, target.stars);
  const nextSource: EquipmentItem = { ...source, stars: 0 };
  const nextTarget: EquipmentItem = { ...target, stars: transferred };
  nextSource.powerScore = recomputePowerScore(nextSource);
  nextTarget.powerScore = recomputePowerScore(nextTarget);
  return { nextSource, nextTarget };
}

export function computeAggregatedGearStats(equipped: Partial<Record<EquipSlot, EquipmentItem>>): {
  atk: number;
  def: number;
  hp: number;
  critRate: number;
  dmgIncreasePct: number;
  dmgReducePct: number;
  ignoreDefPct: number;
} {
  let atk = 0;
  let def = 0;
  let hp = 0;
  let critRate = 0;
  let dmgIncreasePct = 0;
  let dmgReducePct = 0;
  let ignoreDefPct = 0;

  for (const eq of Object.values(equipped)) {
    if (!eq) continue;
    const starMult = 1 + eq.stars * 0.095;
    atk += eq.baseAtk * starMult;
    def += eq.baseDef * starMult;
    hp += eq.baseHp * starMult;
    critRate += eq.critRate;

    for (const sock of eq.sockets) {
      if (sock.gemType === 'attack') atk += sock.value;
      else if (sock.gemType === 'crit') critRate += sock.value;
      else if (sock.gemType === 'hp') hp += sock.value;
      else if (sock.gemType === 'resist') def += sock.value;
    }

    if (eq.soulAffix?.activated) {
      if (eq.soulAffix.type === 'dmg_increase') dmgIncreasePct += eq.soulAffix.valuePct;
      else if (eq.soulAffix.type === 'phys_dmg_reduce' || eq.soulAffix.type === 'magic_dmg_reduce')
        dmgReducePct += eq.soulAffix.valuePct;
      else if (eq.soulAffix.type === 'ignore_def') ignoreDefPct += eq.soulAffix.valuePct;
    }
  }

  return {
    atk: Math.round(atk),
    def: Math.round(def),
    hp: Math.round(hp),
    critRate: Number(critRate.toFixed(1)),
    dmgIncreasePct,
    dmgReducePct: Math.min(60, dmgReducePct),
    ignoreDefPct: Math.min(50, ignoreDefPct),
  };
}

export function getSalvageReward(quality: ItemQuality): { silver: number; stones: number } {
  switch (quality) {
    case 'white':
      return { silver: 120, stones: 0 };
    case 'blue':
      return { silver: 280, stones: 1 };
    case 'yellow':
      return { silver: 560, stones: 1 };
    case 'green':
      return { silver: 1100, stones: 2 };
    case 'purple':
      return { silver: 2400, stones: 4 };
    case 'legendary':
      return { silver: 5200, stones: 8 };
  }
}
