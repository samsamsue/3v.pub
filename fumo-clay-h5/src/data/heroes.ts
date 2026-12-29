import type { HeroState, HeroTemplate } from './types';

export const HERO_TEMPLATES: Record<string, HeroTemplate> = {
  liu: {
    id: 'liu',
    name: '柳清风',
    title: '清风剑侠',
    spriteKey: 'hero_liu',
    portrait: 'ui/portrait_liu.png',
    baseLevel: 1,
    baseStats: {
      maxHp: 135,
      maxMp: 55,
      atk: 24,
      def: 12,
      agi: 15,
      spirit: 18,
    },
    growth: {
      maxHp: 28,
      maxMp: 12,
      atk: 6,
      def: 4,
      agi: 3,
      spirit: 5,
    },
    skillIds: ['yu_jian_shu', 'yan_huo_fu', 'ben_lei_jue', 'fumo_jianzhen'],
    initialEquip: {
      weapon: 'wp_wood_sword',
      armor: 'ar_cloth_robe',
      boots: 'bt_straw_shoes',
    },
  },
  yuan: {
    id: 'yuan',
    name: '袁萍萍',
    title: '灵药仙子',
    spriteKey: 'hero_yuan',
    portrait: 'ui/portrait_yuan.png',
    baseLevel: 1,
    baseStats: {
      maxHp: 112,
      maxMp: 85,
      atk: 17,
      def: 11,
      agi: 17,
      spirit: 26,
    },
    growth: {
      maxHp: 22,
      maxMp: 18,
      atk: 4,
      def: 3,
      agi: 4,
      spirit: 7,
    },
    skillIds: ['hui_chun_shu', 'bing_xin_jue', 'jing_xin_zhou', 'qing_feng_yu', 'xuan_bing_po', 'huan_hun_zhou'],
    initialEquip: {
      weapon: 'wp_jade_flute',
      armor: 'ar_cloth_robe',
      helm: 'hm_cloth_band',
    },
  },
  xuan: {
    id: 'xuan',
    name: '玄真',
    title: '降魔道长',
    spriteKey: 'hero_xuan',
    portrait: 'ui/portrait_xuan.png',
    baseLevel: 3,
    baseStats: {
      maxHp: 185,
      maxMp: 70,
      atk: 30,
      def: 20,
      agi: 13,
      spirit: 20,
    },
    growth: {
      maxHp: 34,
      maxMp: 13,
      atk: 7,
      def: 6,
      agi: 2,
      spirit: 5,
    },
    skillIds: ['fumo_gunfa', 'jin_gang_hu', 'tian_gang_qi', 'zhen_yao_yin'],
    initialEquip: {
      weapon: 'wp_iron_staff',
      armor: 'ar_leather_mail',
      accessory: 'ac_peace_charm',
    },
  },
};

export function expRequiredForLevel(level: number): number {
  return Math.round(55 * Math.pow(level, 1.55));
}

export function createHeroState(templateId: string, levelOverride?: number): HeroState {
  const tpl = HERO_TEMPLATES[templateId];
  if (!tpl) throw new Error(`Unknown hero template: ${templateId}`);
  const lv = levelOverride ?? tpl.baseLevel;
  const delta = Math.max(0, lv - tpl.baseLevel);

  const baseMaxHp = tpl.baseStats.maxHp + tpl.growth.maxHp * delta;
  const baseMaxMp = tpl.baseStats.maxMp + tpl.growth.maxMp * delta;

  return {
    id: tpl.id,
    name: tpl.name,
    title: tpl.title,
    spriteKey: tpl.spriteKey,
    portrait: tpl.portrait,
    level: lv,
    exp: 0,
    nextLevelExp: expRequiredForLevel(lv),
    hp: baseMaxHp + 40, // will be clamped to effectiveMaxHp on load
    mp: baseMaxMp + 30,
    baseMaxHp,
    baseMaxMp,
    baseAtk: tpl.baseStats.atk + tpl.growth.atk * delta,
    baseDef: tpl.baseStats.def + tpl.growth.def * delta,
    baseAgi: tpl.baseStats.agi + tpl.growth.agi * delta,
    baseSpirit: tpl.baseStats.spirit + tpl.growth.spirit * delta,
    skills: tpl.skillIds.slice(),
    equipment: { ...tpl.initialEquip },
    statuses: [],
  };
}
