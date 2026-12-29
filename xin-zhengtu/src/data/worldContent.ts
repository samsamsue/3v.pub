import type { MapId, MountState, PetStage, StoryActId } from '../types/game';

/**
 * Complete 5-Act Storyline (Lv.1~200+), 6 Playable Maps, Pet Qilin 3-Stage Evolution,
 * 4 Mount Tiers, Simulated Jianghu AI Player Roster, AI Mercenaries & Random Encounters (PRD 2 & 3.3~3.5)
 */

export interface MapDefinition {
  id: MapId;
  act: StoryActId;
  name: string;
  subtitle: string;
  levelRange: string;
  recommendedLevel: number;
  paletteTint: number;
  npcName: string;
  npcTitle: string;
  npcDialogue: string;
  bossName: string;
  bossTitle: string;
  bossLevel: number;
  bossHp: number;
  mobNamePool: string[];
  eliteNamePool: string[];
  unlockDesc: string;
}

export const WORLD_MAPS: Record<MapId, MapDefinition> = {
  qingyuan_village: {
    id: 'qingyuan_village',
    act: 1,
    name: '清源村 · 东郊烽火',
    subtitle: '第一幕 · 清源烽火',
    levelRange: 'Lv.1 - Lv.30',
    recommendedLevel: 15,
    paletteTint: 0xffffff,
    npcName: '林清霜',
    npcTitle: '侠女',
    npcDialogue: '流寇夜袭清源村，村长临终将半块「轩辕残玉」托付于你！快随我斩杀山贼头目【黑风煞】，再赴凤凰城查明身世。',
    bossName: '黑风煞',
    bossTitle: '山贼头目 · BOSS',
    bossLevel: 22,
    bossHp: 9600,
    mobNamePool: ['黑风流寇', '黑风斥候', '黑风刀客', '黑风弓匪', '异族先锋'],
    eliteNamePool: ['铁斧悍匪', '血衣恶煞'],
    unlockDesc: '新手教学 · 连招爆装与初阶升星',
  },
  phoenix_city: {
    id: 'phoenix_city',
    act: 2,
    name: '凤凰城 · 南门风云',
    subtitle: '第二幕 · 凤凰风云',
    levelRange: 'Lv.31 - Lv.70',
    recommendedLevel: 42,
    paletteTint: 0xffe4cc,
    npcName: '欧冶子后人',
    npcTitle: '锻造宗师',
    npcDialogue: '暗影阁细作潜伏凤凰城南门与白骨洞！我将为你启封「五行灵魂锁链」锻造秘法，助你收服并觉醒赤炎麒麟。',
    bossName: '暗影阁主·墨渊',
    bossTitle: '刺客首领 · BOSS',
    bossLevel: 55,
    bossHp: 24500,
    mobNamePool: ['暗影密探', '白骨哨兵', '叛军刀斧手', '齐国细作'],
    eliteNamePool: ['白骨洞督军', '暗影银面'],
    unlockDesc: '解锁五行灵魂锁链 · 赤炎麒麟进阶 · 押镖刺探',
  },
  chu_royal_city: {
    id: 'chu_royal_city',
    act: 3,
    name: '楚国王城 · 太庙演武',
    subtitle: '第三幕 · 王城逐鹿',
    levelRange: 'Lv.71 - Lv.120',
    recommendedLevel: 85,
    paletteTint: 0xf4e3c1,
    npcName: '楚王禁军统领',
    npcTitle: '护国重臣',
    npcDialogue: '齐国第一猛将「傲世狂龙」率精锐挑衅王城演武场！速登镇妖通天塔建立威望，受封护国大将军以迎国战！',
    bossName: '傲世狂龙',
    bossTitle: '齐国第一猛将 · 宿敌',
    bossLevel: 105,
    bossHp: 56000,
    mobNamePool: ['齐国铁骑', '机械傀儡', '王城刺客', '狂龙亲卫'],
    eliteNamePool: ['玄甲重骑将', '机关巨像'],
    unlockDesc: '解锁 15 星天罡法阵 · 镇妖通天塔 · 国战前置',
  },
  border_pass: {
    id: 'border_pass',
    act: 4,
    name: '铁血边关 · 龙牙关',
    subtitle: '第四幕 · 铁血边关',
    levelRange: 'Lv.121 - Lv.160',
    recommendedLevel: 135,
    paletteTint: 0xffd2b8,
    npcName: '边关镇守大将',
    npcTitle: '龙牙守将',
    npcDialogue: '齐魏联军压境龙牙关！全军听令：夺回东郊桥头、踏破王城大门、斩杀敌国大将军王，一统十国霸业！',
    bossName: '齐国大将军王',
    bossTitle: '敌国统帅 · 国战BOSS',
    bossLevel: 150,
    bossHp: 118000,
    mobNamePool: ['齐魏先锋营', '攻城重盾兵', '边关弩手', '敌国百夫长'],
    eliteNamePool: ['破城校尉', '铁血副将'],
    unlockDesc: '解锁百人同屏模拟国战 · 传说神兵锻造',
  },
  ancient_dragon_lair: {
    id: 'ancient_dragon_lair',
    act: 5,
    name: '远古龙穴 · 熔岩秘脉',
    subtitle: '核心副本 · 多房间地牢',
    levelRange: 'Lv.150 - Lv.185',
    recommendedLevel: 165,
    paletteTint: 0xffb8a0,
    npcName: '龙穴引路使',
    npcTitle: '秘境守望',
    npcDialogue: '远古龙穴分为入口、守卫祭坛、熔岩秘脉与炎龙王座四重险境，可招募 AI 佣兵团协战，通关享 SSS 翻牌大奖！',
    bossName: '远古炎龙·焚天',
    bossTitle: '终极秘境BOSS',
    bossLevel: 180,
    bossHp: 168000,
    mobNamePool: ['龙裔火焰卫', '熔岩蜥蜴人', '古龙祭司', '炎魔侍从'],
    eliteNamePool: ['守卫祭坛统领', '熔岩秘脉守护者'],
    unlockDesc: '多房间地牢 · AI 佣兵协战 · SSS 翻牌结算',
  },
  jiuyou_abyss: {
    id: 'jiuyou_abyss',
    act: 5,
    name: '九幽魔域 · 终极决战',
    subtitle: '第五幕 · 九幽魔劫',
    levelRange: 'Lv.161 - Lv.200+',
    recommendedLevel: 185,
    paletteTint: 0xd8c2ff,
    npcName: '轩辕剑灵',
    npcTitle: '上古器灵',
    npcDialogue: '十国烽火引动九幽地脉，上古魔尊蚩蛮已破封！重铸传说轩辕圣刃，率满星神兽与九州英豪终结魔劫！',
    bossName: '九幽魔尊·蚩蛮',
    bossTitle: '灭世世界BOSS',
    bossLevel: 200,
    bossHp: 280000,
    mobNamePool: ['九幽魔卒', '噬魂魔将', '深渊血卫', '魔化龙骑士'],
    eliteNamePool: ['九幽左护法', '深渊灭世魔'],
    unlockDesc: '终极世界 BOSS · 轩辕圣刃传说毕业',
  },
};

export const MAP_LIST: MapDefinition[] = Object.values(WORLD_MAPS);

export interface StoryQuestStep {
  id: string;
  act: StoryActId;
  title: string;
  mapId: MapId;
  objectiveText: string;
  kind: 'kill_any' | 'kill_boss' | 'forge_star' | 'activity_clear';
  targetCount: number;
  rewardExp: number;
  rewardSilver: number;
  rewardStones: number;
  storyDialog: string;
}

export const FIVE_ACT_QUESTS: StoryQuestStep[] = [
  {
    id: 'act1_q1',
    act: 1,
    title: '第一幕 · 清源烽火',
    mapId: 'qingyuan_village',
    objectiveText: '击退清源村外 5 名流寇并斩杀山贼头目【黑风煞】',
    kind: 'kill_boss',
    targetCount: 1,
    rewardExp: 1800,
    rewardSilver: 5000,
    rewardStones: 12,
    storyDialog: '黑风煞伏诛！你在其怀中寻获前往凤凰城的密信，残玉隐隐发烫。',
  },
  {
    id: 'act2_q1',
    act: 2,
    title: '第二幕 · 凤凰风云',
    mapId: 'phoenix_city',
    objectiveText: '前往【凤凰城】挫败暗影阁阴谋，击杀【暗影阁主·墨渊】',
    kind: 'kill_boss',
    targetCount: 1,
    rewardExp: 4200,
    rewardSilver: 12000,
    rewardStones: 18,
    storyDialog: '城主封你为「荡寇校尉」，欧冶子后人助你解锁五行灵魂锁链，赤炎麒麟进化加速！',
  },
  {
    id: 'act3_q1',
    act: 3,
    title: '第三幕 · 王城逐鹿',
    mapId: 'chu_royal_city',
    objectiveText: '入驻【楚国王城】，在演武场击败齐国宿敌【傲世狂龙】',
    kind: 'kill_boss',
    targetCount: 1,
    rewardExp: 8800,
    rewardSilver: 26000,
    rewardStones: 28,
    storyDialog: '楚王大殿亲封你为「护国大将军」，赐调兵虎符，号令楚国大军出征边关！',
  },
  {
    id: 'act4_q1',
    act: 4,
    title: '第四幕 · 铁血边关',
    mapId: 'border_pass',
    objectiveText: '驰援【龙牙关】或在模拟国战中击破【齐国大将军王】',
    kind: 'kill_boss',
    targetCount: 1,
    rewardExp: 16500,
    rewardSilver: 52000,
    rewardStones: 45,
    storyDialog: '王城攻破，十国一统！然而战场煞气冲天，九幽地脉轰然震裂……',
  },
  {
    id: 'act5_q1',
    act: 5,
    title: '第五幕 · 九幽魔劫',
    mapId: 'jiuyou_abyss',
    objectiveText: '深入【九幽魔域】，手刃破封灭世的世界 BOSS【九幽魔尊·蚩蛮】',
    kind: 'kill_boss',
    targetCount: 1,
    rewardExp: 36000,
    rewardSilver: 120000,
    rewardStones: 80,
    storyDialog: '轩辕圣刃斩碎九幽魔核，九州重归安宁！你已成为千古无双的九州圣王！',
  },
];

// Pet Qilin 3-Stage Evolution Specs (PRD 3.3)
export const QILIN_STAGES: Record<
  PetStage,
  {
    name: string;
    label: string;
    scale: number;
    auraCritBonus: number;
    auraAtkBonus: number;
    evolveStonesCost: number;
    evolveSilverCost: number;
    skillDesc: string;
  }
> = {
  infant: {
    name: '赤炎麒麟·幼体',
    label: '一阶 · 幼体形态',
    scale: 0.9,
    auraCritBonus: 6,
    auraAtkBonus: 8,
    evolveStonesCost: 15,
    evolveSilverCost: 8000,
    skillDesc: '烈焰吐息：喷吐灼热火球破防 +25%，地面残留火焰足迹。',
  },
  growth: {
    name: '炽焰麒麟·成长',
    label: '二阶 · 成长形态',
    scale: 1.15,
    auraCritBonus: 12,
    auraAtkBonus: 18,
    evolveStonesCost: 35,
    evolveSilverCost: 24000,
    skillDesc: '赤炎焚野：范围烈焰震击并为主角分担 15% 伤害，光环大幅强化。',
  },
  awakened: {
    name: '太古圣兽·赤炎麒麟',
    label: '三阶 · 觉醒圣兽',
    scale: 1.4,
    auraCritBonus: 20,
    auraAtkBonus: 32,
    evolveStonesCost: 0,
    evolveSilverCost: 0,
    skillDesc: '麒麟真火领域：高频范围天火破甲，提供 +20% 暴击与 +32% 攻击圣兽光环！',
  },
};

// Mount Tiers (PRD 3.3)
export const MOUNT_TIERS: Array<MountState & { costSilver: number; desc: string }> = [
  { id: 'mount_1', name: '枣红战马', tier: 1, speedBonusPct: 18, mounted: false, costSilver: 0, desc: '边关制式战马，移速 +18%。' },
  { id: 'mount_2', name: '赤兔追风马', tier: 2, speedBonusPct: 32, mounted: false, costSilver: 12000, desc: '日行千里赤兔神驹，移速 +32% 并支持骑战冲锋。' },
  { id: 'mount_3', name: '绝影天马', tier: 3, speedBonusPct: 48, mounted: false, costSilver: 36000, desc: '踏云逐电的皇室绝影神驹，移速 +48%，免疫减速。' },
  { id: 'mount_4', name: '幽冥魔虎', tier: 4, speedBonusPct: 65, mounted: false, costSilver: 88000, desc: '九幽神兽坐骑，移速 +65%，周身缠绕幽冥雷炎！' },
];

// Simulated MMO Jianghu AI Player Names (PRD 3.4)
export const SIMULATED_AI_NAMES = [
  '傲世狂龙',
  '一刀999',
  '江南烟雨',
  '纵横天下',
  '楚汉战神',
  '紫禁之巅',
  '踏雪无痕',
  '狂刀绝恋',
  '醉卧沙场',
  '血战八方',
  '风华绝代',
  '独孤求败',
  '烈焰战魂',
  '沧海一笑',
  '霸王别姬',
  '夜雨听风',
  '无双战圣',
  '齐国大元帅',
  '天策上将',
  '九霄龙吟',
];

export interface MercenaryConfig {
  id: string;
  name: string;
  role: 'tank' | 'dps' | 'healer';
  roleLabel: string;
  schoolLabel: string;
  hireCostSilver: number;
  desc: string;
}

export const AI_MERCENARIES: MercenaryConfig[] = [
  {
    id: 'merc_tank',
    name: '铁壁·张狂',
    role: 'tank',
    roleLabel: '守护抗伤',
    schoolLabel: '武术守护',
    hireCostSilver: 3000,
    desc: '冲锋嘲讽 BOSS，为全队提供 15% 减伤光环。',
  },
  {
    id: 'merc_dps',
    name: '穿云·沈璃',
    role: 'dps',
    roleLabel: '远程爆发',
    schoolLabel: '射术神弓',
    hireCostSilver: 3500,
    desc: '高频暴击连珠箭远程集火精英与首领。',
  },
  {
    id: 'merc_heal',
    name: '妙手·清微',
    role: 'healer',
    roleLabel: '仙术奶妈',
    schoolLabel: '太清仙术',
    hireCostSilver: 4000,
    desc: '持续为主角回复气血并施加破防毒咒。',
  },
];

export interface JianghuEncounter {
  id: string;
  title: string;
  desc: string;
  optionA: { label: string; rewardText: string; costSilver: number; rewardStones: number; rewardEquipQuality?: 'purple' | 'legendary' };
  optionB: { label: string; rewardText: string };
}

export const JIANGHU_ENCOUNTERS: JianghuEncounter[] = [
  {
    id: 'enc_merchant',
    title: '奇遇 · 神秘云游商人',
    desc: '一位身披星纹斗篷的云游商人拦住去路：「少侠气宇不凡，我这批完美升星宝石只需 3,000 银两便倾囊相授！」',
    optionA: { label: '豪掷 3,000 银两买下', rewardText: '获得 完美升星宝石 × 12！', costSilver: 3000, rewardStones: 12 },
    optionB: { label: '抱拳谢绝，继续赶路', rewardText: '商人赠送 2 颗升星石结个善缘。' },
  },
  {
    id: 'enc_treasure',
    title: '奇遇 · 轩辕藏宝图残页',
    desc: '你在草丛中踢开一块焦黑石碑，下方竟藏着一座前朝武将埋藏的暗金秘匣！',
    optionA: {
      label: '破除封印开启秘匣',
      rewardText: '直接爆出【传说】极品神装 1 件 + 升星宝石 × 6！',
      costSilver: 0,
      rewardStones: 6,
      rewardEquipQuality: 'legendary',
    },
    optionB: { label: '稳妥搜刮外围银两', rewardText: '获得 4,500 银两。' },
  },
  {
    id: 'enc_caravan',
    title: '奇遇 · 解救遇袭商队',
    desc: '楚国商队正被红名劫匪围攻，商队掌柜高呼求援：「大侠若肯相助，愿献上压箱底的紫微宝甲！」',
    optionA: {
      label: '拔刀相助驱散劫匪',
      rewardText: '获得【史诗】装备 1 件 + 升星宝石 × 8 + 称号威望！',
      costSilver: 0,
      rewardStones: 8,
      rewardEquipQuality: 'purple',
    },
    optionB: { label: '护送其安全撤离', rewardText: '获得 3,500 银两与药水补给。' },
  },
];
