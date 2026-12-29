import type { QuestEntry } from './types';

export const QUESTS: QuestEntry[] = [
  {
    id: 'q1_elder',
    title: '拜访清风村长老',
    description: '伏魔洞异动频频，前往清风村北侧长老宅前听取伏魔嘱托。',
    checkActive: () => true,
    checkDone: (f) => Boolean(f.q_met_elder),
  },
  {
    id: 'q2_yuan',
    title: '石桥畔寻袁萍萍',
    description: '前往清风村东侧石拱桥旁与青梅竹马袁萍萍会合，邀其结伴同行。',
    checkActive: (f) => Boolean(f.q_met_elder),
    checkDone: (f) => Boolean(f.q_yuan_joined),
  },
  {
    id: 'q3_xuan',
    title: '青石古道会玄真',
    description: '离开清风村进入青石竹林古道，沿山路北行寻访降魔道长玄真。',
    checkActive: (f) => Boolean(f.q_yuan_joined),
    checkDone: (f) => Boolean(f.q_xuan_joined),
  },
  {
    id: 'q4_cave1',
    title: '破除伏魔洞一层机关',
    description: '深入伏魔洞一层，寻找并启动古老的镇魔机关石碑，开启通往二层的通道。',
    checkActive: (f) => Boolean(f.q_xuan_joined),
    checkDone: (f) => Boolean(f.q_cave1_switch),
  },
  {
    id: 'q5_golem',
    title: '击败镇洞石魔夺古玉',
    description: '在伏魔洞二层击败守关妖将「镇洞石魔」，取得「镇魔古玉」开启暗紫封印石门。',
    checkActive: (f) => Boolean(f.q_cave1_switch),
    checkDone: (f) => Boolean(f.q_gate_unsealed),
  },
  {
    id: 'q6_lord',
    title: '伏魔殿决战冥煞魔君',
    description: '踏入伏魔殿祭坛，彻底击败冥煞魔君，还清风村与苍生安宁。',
    checkActive: (f) => Boolean(f.q_gate_unsealed),
    checkDone: (f) => Boolean(f.q_demon_lord_defeated),
  },
];

export function getCurrentObjective(flags: Record<string, boolean>): string {
  for (const q of QUESTS) {
    if (q.checkActive(flags) && !q.checkDone(flags)) {
      return `${q.title}：${q.description}`;
    }
  }
  return '冥煞魔君已伏诛！天下太平，你仍可自由游历清风村与伏魔洞搜寻秘宝。';
}
