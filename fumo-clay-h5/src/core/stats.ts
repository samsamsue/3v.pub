import { ITEMS } from '@/data/items';
import { HERO_TEMPLATES, expRequiredForLevel } from '@/data/heroes';
import type { ElementType, HeroState } from '@/data/types';

export interface EffectiveStats {
  maxHp: number;
  maxMp: number;
  atk: number;
  def: number;
  agi: number;
  spirit: number;
}

export function getEffectiveStats(hero: HeroState): EffectiveStats {
  let maxHp = hero.baseMaxHp;
  let maxMp = hero.baseMaxMp;
  let atk = hero.baseAtk;
  let def = hero.baseDef;
  let agi = hero.baseAgi;
  let spirit = hero.baseSpirit;

  for (const itemId of Object.values(hero.equipment)) {
    if (!itemId) continue;
    const item = ITEMS[itemId];
    if (!item?.stats) continue;
    maxHp += item.stats.maxHp ?? 0;
    maxMp += item.stats.maxMp ?? 0;
    atk += item.stats.atk ?? 0;
    def += item.stats.def ?? 0;
    agi += item.stats.agi ?? 0;
    spirit += item.stats.spirit ?? 0;
  }

  // Buff modifiers
  if (hero.statuses.some((s) => s.id === 'atk_up')) {
    atk = Math.round(atk * 1.35);
  }
  if (hero.statuses.some((s) => s.id === 'def_up')) {
    def = Math.round(def * 1.4);
  }

  return { maxHp, maxMp, atk, def, agi, spirit };
}

export function clampHeroVitals(hero: HeroState): HeroState {
  const eff = getEffectiveStats(hero);
  return {
    ...hero,
    hp: Math.max(0, Math.min(eff.maxHp, Math.round(hero.hp))),
    mp: Math.max(0, Math.min(eff.maxMp, Math.round(hero.mp))),
  };
}

export function fullHealHero(hero: HeroState): HeroState {
  const eff = getEffectiveStats(hero);
  return {
    ...hero,
    hp: eff.maxHp,
    mp: eff.maxMp,
    statuses: [],
  };
}

export function getUnlockedSkills(hero: HeroState, allSkills: Record<string, { learnLevel: number }>): string[] {
  return hero.skills.filter((sid) => {
    const sk = allSkills[sid];
    return sk && hero.level >= sk.learnLevel;
  });
}

export interface LevelUpResult {
  hero: HeroState;
  levelsGained: number;
  newSkills: string[];
}

export function grantExpToHero(
  hero: HeroState,
  expGain: number,
  allSkills: Record<string, { learnLevel: number; name: string }>
): LevelUpResult {
  if (hero.hp <= 0) {
    return { hero, levelsGained: 0, newSkills: [] };
  }
  const tpl = HERO_TEMPLATES[hero.id];
  if (!tpl) return { hero, levelsGained: 0, newSkills: [] };

  let next = { ...hero, exp: hero.exp + expGain };
  let levelsGained = 0;
  const newSkills: string[] = [];

  while (next.exp >= next.nextLevelExp && next.level < 30) {
    const prevLevel = next.level;
    next.exp -= next.nextLevelExp;
    next.level += 1;
    next.nextLevelExp = expRequiredForLevel(next.level);
    next.baseMaxHp += tpl.growth.maxHp;
    next.baseMaxMp += tpl.growth.maxMp;
    next.baseAtk += tpl.growth.atk;
    next.baseDef += tpl.growth.def;
    next.baseAgi += tpl.growth.agi;
    next.baseSpirit += tpl.growth.spirit;
    const eff = getEffectiveStats(next);
    next.hp = eff.maxHp;
    next.mp = eff.maxMp;
    levelsGained++;

    for (const sid of next.skills) {
      const sk = allSkills[sid];
      if (sk && sk.learnLevel > prevLevel && sk.learnLevel <= next.level) {
        newSkills.push(sk.name);
      }
    }
  }

  return { hero: next, levelsGained, newSkills };
}

export function getElementMultiplier(
  element: ElementType,
  weakness?: ElementType,
  resist?: ElementType
): { mult: number; tag: 'weak' | 'resist' | 'normal' } {
  if (weakness && element === weakness) return { mult: 1.45, tag: 'weak' };
  if (resist && element === resist) return { mult: 0.65, tag: 'resist' };
  return { mult: 1.0, tag: 'normal' };
}
