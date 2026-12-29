import type { DialogLine } from '@/data/types';

export interface NpcInteractionOutcome {
  lines: DialogLine[];
  setFlags?: string[];
  addPartyHeroId?: string;
  giveGold?: number;
  giveItems?: Array<{ itemId: string; count: number }>;
  fullHealParty?: boolean;
  openShop?: {
    title: string;
    itemIds: string[];
    allowInnRest?: boolean;
  };
  startBossBattle?: {
    monsterId: string;
    bossNpcId: string;
  };
}

export function getIntroDialogs(): DialogLine[] {
  return [
    {
      speaker: '旁白',
      text: '传闻百年前先贤以古玉封印妖魔于「伏魔洞」中，清风村方得百年安宁。',
    },
    {
      speaker: '柳清风',
      portrait: 'ui/portrait_liu.png',
      text: '近来村外竹林暗紫魔气涌动，野狼与小鬼频频现身……长老今早急召我过去，我得赶紧往村北走一趟！',
    },
  ];
}

export function getNpcInteraction(npcId: string, flags: Record<string, boolean>, hasSealKey: boolean): NpcInteractionOutcome {
  switch (npcId) {
    case 'npc_village_elder': {
      if (flags.q_demon_lord_defeated) {
        return {
          lines: [
            {
              speaker: '清风村长老',
              portrait: 'ui/portrait_elder.png',
              text: '清风、萍萍、玄真道长，你们真乃苍生大英雄！冥煞魔君伏诛，漫天紫雾已散，清风村终于重归朗朗晴空！',
            },
            {
              speaker: '柳清风',
              portrait: 'ui/portrait_liu.png',
              text: '只要村子平安无事，一切辛苦都值得。我们还会继续守护这方水土！',
            },
          ],
          fullHealParty: true,
        };
      }
      if (!flags.q_met_elder) {
        return {
          lines: [
            {
              speaker: '清风村长老',
              portrait: 'ui/portrait_elder.png',
              text: '清风啊，你总算来了！昨夜东北方「伏魔洞」紫光冲天，百年镇魔封印恐怕已经松动。',
            },
            {
              speaker: '柳清风',
              portrait: 'ui/portrait_liu.png',
              text: '长老放心！家传御剑术我已练得纯熟，愿代清风村前往伏魔洞查探虚实、诛灭妖魔！',
            },
            {
              speaker: '清风村长老',
              portrait: 'ui/portrait_elder.png',
              text: '好志气！这几瓶金创药与一百文盘缠你先收好。袁萍萍这丫头听说你要出门，早早就在东边石拱桥旁等你了，快去与她会合吧！',
            },
          ],
          setFlags: ['q_met_elder'],
          giveGold: 100,
          giveItems: [
            { itemId: 'jin_chuang_yao', count: 3 },
            { itemId: 'hui_qi_dan', count: 2 },
          ],
        };
      }
      if (!flags.q_yuan_joined) {
        return {
          lines: [
            {
              speaker: '清风村长老',
              portrait: 'ui/portrait_elder.png',
              text: '袁萍萍精通医术与玄冰法诀，正在村东石拱桥边等你呢，务必带上她结伴同行！',
            },
          ],
        };
      }
      return {
        lines: [
          {
            speaker: '清风村长老',
            portrait: 'ui/portrait_elder.png',
            text: '若在外历练受伤，记得回悦来客栈休整，或在张铁匠处添置上好兵甲。老夫已为你二人略施安神诀，精神焕发！',
          },
        ],
        fullHealParty: true,
      };
    }

    case 'npc_yuan_bridge': {
      if (!flags.q_met_elder) {
        return {
          lines: [
            {
              speaker: '袁萍萍',
              portrait: 'ui/portrait_yuan.png',
              text: '清风哥！长老刚才神色凝重地在村北唤你呢，你快先去听听发生了什么事，我就在桥边等你！',
            },
          ],
        };
      }
      return {
        lines: [
          {
            speaker: '袁萍萍',
            portrait: 'ui/portrait_yuan.png',
            text: '清风哥，我都听说了！伏魔洞妖魔作乱，你可别想一个人偷偷去冒险。',
          },
          {
            speaker: '柳清风',
            portrait: 'ui/portrait_liu.png',
            text: '萍萍，此行凶险万分，你真的要随我同去吗？',
          },
          {
            speaker: '袁萍萍',
            portrait: 'ui/portrait_yuan.png',
            text: '哼，我的「回春术」和「玄冰针」可不是白练的！有我在，保证把你照顾得好好的。走吧，先穿过东面青石竹林古道！',
          },
          {
            speaker: '系统提示',
            text: '【袁萍萍】加入了伏魔队伍！现在可以向东离开清风村了。',
          },
        ],
        setFlags: ['q_yuan_joined'],
        addPartyHeroId: 'yuan',
      };
    }

    case 'npc_xuanzhen_road': {
      return {
        lines: [
          {
            speaker: '玄真道长',
            portrait: 'ui/portrait_xuan.png',
            text: '无量天尊！二位小友剑气清正、灵韵十足，莫非也是为北方「伏魔洞」的妖气而来？',
          },
          {
            speaker: '柳清风',
            portrait: 'ui/portrait_liu.png',
            text: '正是！在下清风村柳清风，身旁是袁萍萍姑娘。前辈可是江湖人称「降魔杖」的玄真道长？',
          },
          {
            speaker: '玄真道长',
            portrait: 'ui/portrait_xuan.png',
            text: '正是贫道。方才我探查洞口，发现一层藏有古老机关石碑，二层更有一头「镇洞石魔」把守镇魔古玉，深处则是魔头「冥煞魔君」。',
          },
          {
            speaker: '袁萍萍',
            portrait: 'ui/portrait_yuan.png',
            text: '道长若肯与我们并肩作战，这趟伏魔之行定能事半功倍！',
          },
          {
            speaker: '玄真道长',
            portrait: 'ui/portrait_xuan.png',
            text: '善哉！除魔卫道本是贫道分内之事，贫道这便与二位同行！',
          },
          {
            speaker: '系统提示',
            text: '【玄真道长】加入了伏魔队伍！获赠「九天引雷符」×1。伏魔洞入口已可进入！',
          },
        ],
        setFlags: ['q_xuan_joined'],
        addPartyHeroId: 'xuan',
        giveItems: [{ itemId: 'tian_lei_fu', count: 1 }],
      };
    }

    case 'npc_inn_apothecary': {
      return {
        lines: [
          {
            speaker: '悦来掌柜',
            text: '客官里面请！本店既备有上等金创药、回气丹与降魔灵符，也提供客房歇息，一次休整即可恢复全队满气血与满法力！',
          },
        ],
        openShop: {
          title: '悦来客栈 · 丹药符箓铺',
          itemIds: [
            'jin_chuang_yao',
            'da_huan_dan',
            'hui_qi_dan',
            'ju_ling_lu',
            'qing_xin_cao',
            'huan_hun_dan',
            'lie_huo_fu',
            'tian_lei_fu',
          ],
          allowInnRest: true,
        },
      };
    }

    case 'npc_blacksmith': {
      return {
        lines: [
          {
            speaker: '张铁匠',
            text: '叮叮当当！要去伏魔洞降妖，怎能没有一把趁手好兵刃与护心甲？随便挑随便看！',
          },
        ],
        openShop: {
          title: '张记铁匠铺 · 神兵宝甲',
          itemIds: [
            'wp_bronze_sword',
            'wp_jade_flute',
            'wp_iron_staff',
            'ar_leather_mail',
            'hm_cloth_band',
            'hm_jade_crown',
            'bt_straw_shoes',
            'bt_wind_boots',
            'ac_peace_charm',
          ],
        },
      };
    }

    case 'npc_villager_a': {
      return {
        lines: [
          {
            speaker: '村中阿牛',
            text: flags.q_demon_lord_defeated
              ? '柳少侠威武！村里大伙儿都在传颂你们伏魔洞大破魔君的传奇呢！'
              : '听说村子西南角和东北角竹林里还藏着先人留下的木宝箱，出门历练前别忘了顺路搜一搜哟！',
          },
        ],
      };
    }

    case 'npc_road_stele':
    case 'npc_sanctum_shrine': {
      return {
        lines: [
          {
            speaker: '古镇魔石碑',
            text: '石碑上篆刻的八卦金纹微微亮起，一股温润浩然的灵气涌入周身！全队气血、法力已完全恢复，异常状态尽数清除！',
          },
        ],
        fullHealParty: true,
      };
    }

    case 'npc_cave1_switch': {
      if (flags.q_cave1_switch) {
        return {
          lines: [
            {
              speaker: '一层机关石碑',
              text: '机关石碑已然亮起金光，伏魔洞东北方通往二层的石阶通道已经畅通无阻。',
            },
          ],
        };
      }
      return {
        lines: [
          {
            speaker: '柳清风',
            portrait: 'ui/portrait_liu.png',
            text: '这块石碑刻着太极八卦转盘，试着注入一丝真气推动它！',
          },
          {
            speaker: '系统提示',
            text: '轰隆隆——石碑金光大盛！东北角封锁伏魔洞二层入口的暗紫魔雾已彻底消散！',
          },
        ],
        setFlags: ['q_cave1_switch'],
      };
    }

    case 'boss_golem_npc': {
      return {
        lines: [
          {
            speaker: '镇洞石魔',
            text: '吼——！！凡人竟敢擅闯伏魔洞二层！想要夺走镇魔古玉，先吃本座一记符文裂地斧！',
          },
          {
            speaker: '玄真道长',
            portrait: 'ui/portrait_xuan.png',
            text: '小心！这石魔皮糙肉厚却畏惧雷法！清风，用「五雷正法」或「引雷符」破它防御！',
          },
        ],
        startBossBattle: {
          monsterId: 'boss_golem_king',
          bossNpcId: 'boss_golem_npc',
        },
      };
    }

    case 'npc_seal_gate': {
      if (!hasSealKey && !flags.q_golem_defeated) {
        return {
          lines: [
            {
              speaker: '暗紫符文封印石门',
              text: '沉重的石门被暗紫色符文锁链死死缠绕，门心留有一处圆形玉槽。需击败石桥东侧的「镇洞石魔」夺得「镇魔古玉」方可破封。',
            },
          ],
        };
      }
      return {
        lines: [
          {
            speaker: '柳清风',
            portrait: 'ui/portrait_liu.png',
            text: '镇魔古玉嵌入凹槽了！大家做好准备，门后就是伏魔殿与冥煞魔君的祭坛！',
          },
          {
            speaker: '系统提示',
            text: '金光闪耀，暗紫锁链寸寸崩裂！通往「伏魔殿 · 魔君祭坛」的大门已敞开！',
          },
        ],
        setFlags: ['q_gate_unsealed'],
      };
    }

    case 'boss_demon_lord_npc': {
      return {
        lines: [
          {
            speaker: '冥煞魔君',
            portrait: 'ui/portrait_boss.png',
            text: '哈哈哈！区区三个凡尘小辈，竟能一路闯过石魔防线来到本君祭坛！百年封印已破，今日便拿你们血祭魔幡！',
          },
          {
            speaker: '柳清风',
            portrait: 'ui/portrait_liu.png',
            text: '冥煞魔君，你祸乱清风村、涂炭生灵，今日我柳清风定以手中伏魔剑斩尽邪祟！',
          },
          {
            speaker: '袁萍萍',
            portrait: 'ui/portrait_yuan.png',
            text: '邪不胜正！大家齐心协力，绝不能退缩！',
          },
          {
            speaker: '玄真道长',
            portrait: 'ui/portrait_xuan.png',
            text: '浩然正气长存天地！布阵——诛魔！',
          },
        ],
        startBossBattle: {
          monsterId: 'boss_demon_lord',
          bossNpcId: 'boss_demon_lord_npc',
        },
      };
    }

    default:
      return {
        lines: [{ speaker: '旁白', text: '微风拂过，一切安宁。' }],
      };
  }
}

export function getGolemVictoryDialogs(): DialogLine[] {
  return [
    {
      speaker: '系统提示',
      text: '「镇洞石魔」轰然倒塌，化作漫天碎石！从其核心处掉落了闪烁金光的【镇魔古玉】！',
    },
    {
      speaker: '袁萍萍',
      portrait: 'ui/portrait_yuan.png',
      text: '太好了！快带着镇魔古玉去北面石桥尽头，解开那道暗紫符文封印石门吧！',
    },
  ];
}

export function getFinalEndingDialogs(): DialogLine[] {
  return [
    {
      speaker: '冥煞魔君',
      portrait: 'ui/portrait_boss.png',
      text: '不可能……百年魔功竟败于清风村少年之手……啊——！！',
    },
    {
      speaker: '旁白',
      text: '伴随一道贯通天地的金色剑芒，冥煞魔君化作缕缕黑烟消散在伏魔殿中。笼罩山谷的暗紫魔雾随之退尽，暖阳重新洒满清风村的竹林与石桥。',
    },
    {
      speaker: '玄真道长',
      portrait: 'ui/portrait_xuan.png',
      text: '善哉善哉！魔头伏诛，苍生无忧。二位小友经此一役，侠名必将传遍江湖！',
    },
    {
      speaker: '袁萍萍',
      portrait: 'ui/portrait_yuan.png',
      text: '清风哥，我们真的做到了！快回清风村向长老和乡亲们报喜吧！',
    },
    {
      speaker: '柳清风',
      portrait: 'ui/portrait_liu.png',
      text: '嗯！清风徐来，伏魔功成——我们回家！',
    },
  ];
}
