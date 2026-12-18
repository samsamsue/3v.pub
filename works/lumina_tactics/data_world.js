/**
 * data_world.js — 《浮屿星途 · 陶偶秘境》 (Isles of Lumina: Clayborne Tactics)
 * 100% Original World, Story, Skills, Traits, Relics, Enemies, NPCs & 6 Sprawling 24x24 Multi-Zone Diorama Maps.
 */
(function (root) {
  "use strict";

  const TRAITS = {
    first_strike: { id: "first_strike", name: "先攻", color: "#ff7b54", desc: "敌方在战斗开局抢先攻击1次（微光壁垒可抵消）。" },
    double_hit:   { id: "double_hit",   name: "连击", color: "#ffa94d", desc: "敌方每次出手连续攻击2次。" },
    armored:      { id: "armored",      name: "硬壳", color: "#74c0fc", desc: "等效防御提升35%（破甲星斩可击碎）。" },
    barrier:      { id: "barrier",      name: "魔盾", color: "#b197fc", desc: "前2次受击伤害减半（破甲星斩可击碎）。" },
    thorns:       { id: "thorns",       name: "反刺", color: "#f06595", desc: "每次受击反弹敌方攻击力18%的真实伤害（棱镜震爆可剥离）。" },
    drain:        { id: "drain",        name: "汲魂", color: "#69db7c", desc: "每次攻击恢复造成伤害30%的生命值。" },
    burn:         { id: "burn",         name: "余烬", color: "#ff6b6b", desc: "每回合结束额外附加10点灼烧伤害（棱镜震爆可剥离）。" },
    chill:        { id: "chill",        name: "寒霜", color: "#66d9e8", desc: "若未装备噗噗磐石姿态，主角攻击力降低12%。" },
  };

  const SKILLS = {
    shatter: {
      id: "shatter",
      name: "破甲星斩",
      cost: 25,
      unlockCores: 0,
      color: "#5ce1e6",
      sfx: "shatter",
      short: "首击1.25× · 无视75%防并破盾",
      desc: "首击造成1.25倍重斩，全场无视敌方75%防御，并立即击碎「硬壳」与「魔盾」。",
    },
    ward: {
      id: "ward",
      name: "微光壁垒",
      cost: 20,
      unlockCores: 0,
      color: "#74c0fc",
      sfx: "ward",
      short: "免疫先攻与前3次敌方攻击",
      desc: "展开星光壁垒，完全抵消开局先攻及敌方前3次攻击伤害，专克先攻与连击怪。",
    },
    leech: {
      id: "leech",
      name: "星辉汲取",
      cost: 35,
      unlockCores: 0,
      color: "#69db7c",
      sfx: "leech",
      short: "首击1.35×破防 · 吸血28%(上限95)",
      desc: "首击造成1.35倍无视防御的星辉伤害，战后回复总伤害28%的生命（休闲上限95/经典70）。",
    },
    nova: {
      id: "nova",
      name: "棱镜震爆",
      cost: 40,
      unlockCores: 1,
      color: "#ffd43b",
      sfx: "nova",
      short: "眩晕2回合且剥离反刺/余烬",
      desc: "震晕敌方2回合（主角连攻3次后敌方才行动），并永久剥离本次战斗的反刺与余烬。",
    },
  };

  const WEAPONS = {
    w0: { id: "w0", tier: 0, name: "罗盘短刃",   atk: 0,   biome: "cove",    perk: "基础寻星佩刃", color: "#9aa9c4" },
    w1: { id: "w1", tier: 1, name: "潮汐珊瑚刃", atk: 10,  biome: "cove",    perk: "攻击+10 · 轻松劈开海湾礁甲", color: "#47D4DE" },
    w2: { id: "w2", tier: 2, name: "琥珀荆棘剑", atk: 22,  biome: "forest",  perk: "攻击+22 · 每次普攻附带 +6 穿透伤害", color: "#69DB7C", flatPierce: 6 },
    w3: { id: "w3", tier: 3, name: "日晷鎏金弯刀", atk: 38, biome: "oasis",  perk: "攻击+38 · 首击伤害提升至 1.25×", color: "#FFC048", firstHitMult: 1.25 },
    w4: { id: "w4", tier: 4, name: "炽琉璃巨剑", atk: 58,  biome: "kiln",    perk: "攻击+58 · 攻击被动无视 15% 防御", color: "#FF8C2E", defIgnore: 0.15 },
    w5: { id: "w5", tier: 5, name: "极光圣晶刃", atk: 80,  biome: "glacier", perk: "攻击+80 · 每次攻击额外吸取 12 生命", color: "#6CE0FF", hitLeech: 12 },
    w6: { id: "w6", tier: 6, name: "星历终焉之剑", atk: 110, biome: "spire", perk: "攻击+110 · 无视15%防御且首击 1.35×", color: "#D0BFFF", defIgnore: 0.15, firstHitMult: 1.35 },
  };

  const SHIELDS = {
    s0: { id: "s0", tier: 0, name: "旅人皮盾",   def: 0,  biome: "cove",    perk: "轻便的起点护具", color: "#9aa9c4" },
    s1: { id: "s1", tier: 1, name: "珍珠螺壳盾", def: 9,  biome: "cove",    perk: "防御+9 · 稳稳格挡海湾偷袭", color: "#47D4DE" },
    s2: { id: "s2", tier: 2, name: "古树苔心盾", def: 20, biome: "forest",  perk: "防御+20 · 每次战胜回复 18 生命", color: "#69DB7C", winHeal: 18 },
    s3: { id: "s3", tier: 3, name: "圣甲虫金盾", def: 34, biome: "oasis",   perk: "防御+34 · 敌方首击伤害降低 35%", color: "#FFC048", firstHitReduce: 0.35 },
    s4: { id: "s4", tier: 4, name: "黑曜熔炉大盾", def: 52, biome: "kiln",  perk: "防御+52 · 余烬与反刺伤害减半", color: "#FF8C2E", halfHazard: true },
    s5: { id: "s5", tier: 5, name: "苍穹霜晶壁盾", def: 72, biome: "glacier", perk: "防御+72 · 免疫寒霜且全战损 -10%", color: "#6CE0FF", immuneChill: true, dmgReduce: 0.10 },
    s6: { id: "s6", tier: 6, name: "星海圣环盾", def: 96, biome: "spire",   perk: "防御+96 · 每次受击反击 22 星辉真伤", color: "#D0BFFF", flatReflect: 22 },
  };

  const BLESSINGS = {
    blade_frenzy:    { id: "blade_frenzy",    name: "连斩热潮", icon: "🔥", color: "#ff7b54", desc: "每战胜1名敌人叠加1层「连斩」（最多6层，每层+3%攻击力）！" },
    vampire_fang:    { id: "vampire_fang",    name: "星露汲血", icon: "🩸", color: "#69db7c", desc: "每次战胜回复敌方最大生命 8% 的血量（最高 95 HP）！" },
    sp_surge:        { id: "sp_surge",        name: "星能涌动", icon: "⚡", color: "#5ce1e6", desc: "若当前星能低于 25 自动回满至 25，且每战额外 +10 SP！" },
    golden_greed:    { id: "golden_greed",    name: "炼金星尘", icon: "🪙", color: "#ffd43b", desc: "所有星尘掉落 +45%，且每持有 120 星尘额外 +2 攻击力（上限 +18）！" },
    first_blood:     { id: "first_blood",     name: "先发制人", icon: "⚔️", color: "#ffa94d", desc: "每场战斗开局额外免费先手斩击 1 次（直接压制脆皮与连击怪）！" },
    iron_fortress:   { id: "iron_fortress",   name: "绝对壁垒", icon: "🛡️", color: "#74c0fc", desc: "每场战斗直接减免前 35 点所受总战损（清图神器）！" },
    key_master:      { id: "key_master",      name: "万能巧匠", icon: "🗝️", color: "#fcc419", desc: "立刻获得 1铜匙+1海晶匙+1陶锤，且此后每次开门回复 80 HP！" },
    shatter_mastery: { id: "shatter_mastery", name: "碎甲大师", icon: "💥", color: "#66d9e8", desc: "所有普攻无视敌方 20% 防御，「破甲星斩」无视 90% 防御！" },
    thorns_crown:    { id: "thorns_crown",    name: "荆棘星冠", icon: "🌹", color: "#f06595", desc: "防御永久 +6，每次受击反弹自身防御 55% 的真实伤害！" },
    swift_boots:     { id: "swift_boots",     name: "风行陶靴", icon: "💨", color: "#a5f3fc", desc: "跑图速度永久提升 32%，且完美闪避敌方每第 4 次攻击！" },
    executioner:     { id: "executioner",     name: "处决星芒", icon: "✨", color: "#ffe066", desc: "战斗中敌方生命跌至 28% 以下时直接触发星光斩杀！" },
    chrono_echo:     { id: "chrono_echo",     name: "星轨回响", icon: "🌀", color: "#b197fc", desc: "每场战斗释放主动技能时，额外触发一次 1.0× 攻击力的星辉追击！" },
  };

  const STANCES = {
    vanguard: {
      id: "vanguard",
      name: "破晓之翼",
      color: "#ff9f43",
      short: "攻击+12% · 显形暗墙",
      desc: "战斗中有效攻击力提升12%（向上取整），且令噗噗发出金光标记裂纹暗墙。",
    },
    aegis: {
      id: "aegis",
      name: "磐石羽盾",
      color: "#54a0ff",
      short: "承伤-15% · 免疫寒霜",
      desc: "战斗总战损降低15%，并使噗噗张开暖羽完全免疫「寒霜」减攻效果。",
    },
    alchemist: {
      id: "alchemist",
      name: "星尘寻宝",
      color: "#feca57",
      short: "星尘+30% · 额外+8 SP",
      desc: "每次战胜额外获得30%星尘币，并额外恢复8点星能（SP）。",
    },
  };

  const RELICS = {
    tide_shell:     { id: "tide_shell",     name: "潮汐贝壳",   biome: "cove",    desc: "每次战胜恢复 22 点生命值。" },
    amber_thorn:    { id: "amber_thorn",    name: "琥珀棘刺",   biome: "cove",    desc: "每次受击以自身防御的 35% 反击敌方。" },
    craft_keyring:  { id: "craft_keyring",  name: "巧匠钥匙环", biome: "forest",  desc: "每开启 3 扇锁门，返还 1 枚铜纹匙。" },
    spore_satchel:  { id: "spore_satchel",  name: "菌帽药囊",   biome: "forest",  desc: "所有星露药瓶与泉水回复效果提升 30%。" },
    sundial_gear:   { id: "sundial_gear",   name: "日晷齿轮",   biome: "oasis",   desc: "若敌方没有「先攻」，开局自动免费先手攻击 1 次。" },
    oasis_charm:    { id: "oasis_charm",    name: "绿洲护符",   biome: "oasis",   desc: "每场战斗胜利额外回复 6 点星能（SP）。" },
    ember_bracer:   { id: "ember_bracer",   name: "熔岩护腕",   biome: "kiln",    desc: "常规攻击被动穿透敌方 18% 防御。" },
    obsidian_plate: { id: "obsidian_plate", name: "黑曜护心镜", biome: "kiln",    desc: "防御+5，且受到的「余烬」与「反刺」伤害减半。" },
    aurora_watch:   { id: "aurora_watch",   name: "极光怀表",   biome: "glacier", desc: "所有星能主动技能消耗降低 8 SP。" },
    prism_amulet:   { id: "prism_amulet",   name: "棱镜护符",   biome: "glacier", desc: "释放主动技能获胜后，战后返还 12 SP。" },
    star_compass:   { id: "star_compass",   name: "星轨罗盘",   biome: "spire",   desc: "永久共鸣：攻击+8，防御+6。" },
    chronicle_seal: { id: "chronicle_seal", name: "星历共鸣印", biome: "glacier", desc: "集齐5张星历残页由观星老龟铸成。攻击+14、防御+12，且可开启观星台真结局金桥！" },
  };

  const ENEMIES = {
    shell:     { id: "shell",     name: "螺壳寄居蟹",   sprite: "mob_shell",     hp: 90,   atk: 24,  def: 8,   dust: 14, sp: 10, traits: ["armored"],            lore: "卷起珍珠陶壳的海岸小家伙，拿到珊瑚刃后即可轻松碾碎。" },
    jelly:     { id: "jelly",     name: "灯笼水母",     sprite: "mob_jelly",     hp: 125,  atk: 32,  def: 9,   dust: 18, sp: 11, traits: ["first_strike"],       lore: "会在浅滩骤然闪光偷袭的电光水母，微光壁垒是它的天敌。" },
    coral:     { id: "coral",     name: "珊瑚石偶",     sprite: "mob_coral",     hp: 300,  atk: 46,  def: 22,  dust: 38, sp: 16, traits: ["armored", "thorns"],  lore: "守护第一枚星辉晶核的礁岩魔像。拉动岛上两座潮汐闸可冲刷掉它的盐岩护甲！" },

    spore:     { id: "spore",     name: "孢子伞灵",     sprite: "mob_spore",     hp: 240,  atk: 54,  def: 24,  dust: 24, sp: 12, traits: ["drain"],              lore: "吸食林间荧光孢子的小菌灵，拿到琥珀荆棘剑前硬拼会吃大亏。" },
    beetle:    { id: "beetle",    name: "荆棘甲虫",     sprite: "mob_beetle",    hp: 320,  atk: 64,  def: 32,  dust: 30, sp: 13, traits: ["thorns"],             lore: "背甲覆满带刺苔藓的森林甲虫，高防与棘刺让轻敌者流血不止。" },
    heartwood: { id: "heartwood", name: "树心守卫",     sprite: "mob_heartwood", hp: 620,  atk: 82,  def: 40,  dust: 58, sp: 18, traits: ["barrier", "drain"],   lore: "被凝滞封印唤醒的古树陶偶。把两块符文琥珀石推上机关可击碎它的森林魔盾！" },

    djinn:     { id: "djinn",     name: "陶罐沙灵",     sprite: "mob_djinn",     hp: 480,  atk: 88,  def: 46,  dust: 36, sp: 14, traits: ["barrier"],            lore: "从彩绘双耳陶罐里钻出的沙涡精灵，自带一层风沙结界。" },
    scarab:    { id: "scarab",    name: "鎏金圣甲虫",   sprite: "mob_scarab",    hp: 580,  atk: 98,  def: 54,  dust: 42, sp: 14, traits: ["double_hit"],         lore: "古钟表匠留下的机械甲虫，双螯连击极具威胁，急需圣甲虫金盾护身。" },
    griffin:   { id: "griffin",   name: "砂岩狮鹫偶",   sprite: "mob_griffin",   hp: 1050, atk: 122, def: 64,  dust: 78, sp: 20, traits: ["first_strike", "double_hit"], lore: "镇守日晷神龛的砂岩雕像。拨动日晷转桥会扰乱气流，破除它的先攻俯冲！" },

    newt:      { id: "newt",      name: "余烬火蜥",     sprite: "mob_newt",      hp: 780,  atk: 134, def: 72,  dust: 50, sp: 15, traits: ["burn"],               lore: "栖息在琉璃窑边缘的暖陶火蜥，周身散发灼热火星。" },
    obsidian:  { id: "obsidian",  name: "黑曜铁卫",     sprite: "mob_obsidian",  hp: 960,  atk: 148, def: 88,  dust: 60, sp: 16, traits: ["armored", "thorns"],  lore: "锻窑匠铸出的重装陶偶卫士，铁砧头盔需炽琉璃巨剑或破甲星斩克制。" },
    kiln:      { id: "kiln",      name: "熔炉巨像",     sprite: "mob_kiln",      hp: 1680, atk: 178, def: 98,  dust: 100, sp: 22, traits: ["armored", "burn"],    lore: "胸腔燃着不熄琉璃火的巨大守卫。开启全部三座冷却阀能浇熄它的炉心余烬！" },

    owl:       { id: "owl",       name: "霜羽守卫",     sprite: "mob_owl",       hp: 1280, atk: 188, def: 106, dust: 68, sp: 16, traits: ["chill", "barrier"],   lore: "围着织绒围巾的雪鸮哨兵，羽翼散发的寒气会冻结刀锋。" },
    stag:      { id: "stag",      name: "极光棱鹿",     sprite: "mob_stag",      hp: 1480, atk: 205, def: 116, dust: 78, sp: 18, traits: ["first_strike", "chill"], lore: "顶着冰晶鹿角的灵兽，总在极光折射的瞬间抢先突刺。" },
    automaton: { id: "automaton", name: "发条星偶",     sprite: "mob_automaton", hp: 2100, atk: 232, def: 138, dust: 96, sp: 20, traits: ["armored", "double_hit"], lore: "莫瑞斯最精密的瓷偶护卫。激活冰台双座极光棱镜可震裂它的发条护甲！" },
    wraith:    { id: "wraith",    name: "星蚀幽灵",     sprite: "mob_wraith",    hp: 2350, atk: 252, def: 140, dust: 110, sp: 22, traits: ["barrier", "drain"],  lore: "在星轨间游荡的寂静回响，吸收走失的星辉维生。" },

    moris: {
      id: "moris",
      name: "蚀刻钟表匠·莫瑞斯",
      sprite: "boss_moris",
      isBoss: true,
      hp: 5200,
      atk: 312,
      def: 184,
      dust: 220,
      sp: 30,
      traits: ["first_strike", "armored", "double_hit"],
      lore: "星陶群岛的守塔匠师。因害怕星历核心耗尽令家园消散，才将时间强行凝滞。",
    },
    orrery: {
      id: "orrery",
      name: "永恒星象仪·克罗诺斯",
      sprite: "boss_orrery",
      isBoss: true,
      hp: 7800,
      atk: 356,
      def: 212,
      dust: 360,
      sp: 40,
      traits: ["barrier", "thorns", "burn", "double_hit"],
      lore: "藏于观星密台的星历本源具象体——唯有集齐五张星历残页方能唤醒并平息的终极试炼。",
    },
  };

  const CHRONICLE_PAGES = [
    { id: "page_1", title: "残页 I · 初升的星火", text: "「第 1 年春：我们把第一块浮空陶土放上星海，五枚星辉晶核像心跳一样稳稳托住了海岸与森林。」" },
    { id: "page_2", title: "残页 II · 停摆的前兆", text: "「第 412 年秋：钟楼底部的星砂漏得越来越快。莫瑞斯整夜不眠，试图用黄铜齿轮锁住每一秒流逝的微风。」" },
    { id: "page_3", title: "残页 III · 凝滞的代价", text: "「第 413 年冬：他把核心拆作五份封入群岛。海浪真的停在半空，可小水母与陶偶们却在永恒的静默里发了疯。」" },
    { id: "page_4", title: "残页 IV · 留在暗室的钥匙", text: "「莫瑞斯笔记的页边写着：『若有一天，有提着暖灯的孩子能走遍五岛……请替我重启黎明，别像我一样害怕告别。』」" },
    { id: "page_5", title: "残页 V · 黎明共鸣曲", text: "「五道星轨再次对齐的瞬间，星象仪不会熄灭——它只是在等待一颗敢于继续向前的真心。」" },
  ];

  /**
   * 24x24 Tile Legend:
   *  '.' = empty sky void
   *  '~' = translucent cutaway liquid
   *  's' = shallow drainable water 1 (Map 1 valve 1 -> 'P')
   *  'S' = shallow drainable water 2 (Map 1 valve 2 -> 'P')
   *  'm' = coolable magma West (Map 4 -> 'P')
   *  'M' = coolable magma East (Map 4 -> 'P')
   *  'n' = coolable magma North (Map 4 -> 'P')
   *  'f' = frozen prism barrier West (Map 5 -> 'P')
   *  'F' = frozen prism barrier North (Map 5 -> 'P')
   *  'G' = ground A, 'g' = ground B, 'P' = recessed path, 'E' = elevated terrace
   *  '#' = solid biome boulder wall, '%' = cracked secret wall (breakable with Rune Chisel!)
   *  'B' = NS bridge, 'b' = EW bridge
   *  'R' = rotatable canal tile (Map 3)
   *  'I' = glossy ice rink (Map 5 slide tile)
   *  'Q' = pressure plate (Map 2 boulder target)
   *  'X' = extend-bridge water slot (Map 2)
   *  'V' = warm obsidian vent
   *  'Z' = golden starlight final bridge (Map 6 unlocked by chronicle_seal!)
   */
  const MAPS = [
    // =========================================================
    // MAP 1: 萤光苔湾 (24x24) — 4 distinct coastal districts + 2 tide valves
    // =========================================================
    {
      id: "cove",
      index: 1,
      name: "萤光苔湾",
      subtitle: "穿过西岸栈桥与萤光礁林，转动两座潮汐闸阀排干暗礁海水",
      biome: "cove",
      bgm: "cove",
      accent: "#47D4DE",
      start: { x: 2, y: 18 },
      //        012345678901234567890123
      grid: [
        ".......~~~~~~...........", // 00
        "......~GEEEEG~..........", // 01 North Bonsai Cliff (Core 1 at 10,1)
        ".....~GEP##PEG~.........", // 02
        ".....~GEP%PPPG~.........", // 03 Secret cracked wall at (9,3) -> Page 1
        "....~~GGP~~PPG~~........", // 04
        "...~GGPPPSSPPPGG~.......", // 05 S = tide cave 2 shallow water (8,5),(9,5)
        "...~GP#P#SS#P#PG~.......", // 06
        "..~GGPPPPSSPPPPGG~......", // 07
        "..~GP#P~~~~~~P#PG~......", // 08
        "..~GPPPBGGGGbPPPG~......", // 09 Bridge across lagoon
        ".~~GP##PG##GP##PG~~.....", // 10
        ".~GPPPPPGPPPGPPPPPG~....", // 11 Central Reef Hub
        ".~GP#P#P#P#P#P#P#PG~....", // 12
        ".~GPPPPPPBPPPPPPPPG~....", // 13
        ".~gPP#P~~s~~P#PPGG~.....", // 14 s = tide reef 1 shallow water
        "..~GP~~sssss~~PPG~......", // 15
        "..~GPPPPssPPPGPPG~......", // 16
        ".~~GPP#PG#GPPPPP~.......", // 17
        ".~GPPPPPGPPPG#PG~.......", // 18 Start (2,18)
        ".~gPP#P#PPPPP~PG~.......", // 19
        "..~GPPPP~gGP~bGG~.......", // 20 East outer islet (14..15, 20..21)
        "...~gGG~.~G~GGGG~.......", // 21
        "....~~~...~~GGGG~.......", // 22
        "............~~~~........", // 23
      ],
      entities: [
        // Landmarks (on non-blocking scenic corners)
        { type: "landmark", id: "lm_cove_1", sprite: "lm_cove", x: 9,  y: 1,  name: "海松浮标树" },
        { type: "landmark", id: "lm_cove_2", sprite: "lm_cove", x: 11, y: 11, name: "古湾观潮树" },
        { type: "landmark", id: "lm_cove_3", sprite: "lm_cove", x: 14, y: 22, name: "外礁灯标松" },
        { type: "beacon",   id: "beacon_cove", x: 4, y: 18, name: "苔湾星灯" },
        { type: "npc",      id: "npc_otter", sprite: "npc_otter", x: 6, y: 19, name: "渡船匠·阿獭" },

        // Tide Valves
        { type: "switch", id: "c1_valve1", action: "drain_cove_1", x: 7,  y: 13, name: "南礁潮汐闸", desc: "排干南侧浅滩海水，露出礁心宝藏道！" },
        { type: "switch", id: "c1_valve2", action: "drain_cove_2", x: 12, y: 9,  name: "北洞潮汐闸", desc: "排干北侧潮洞海水，贯通东翼与北崖！" },

        // Gates
        { type: "gate", id: "c1_g1", keyType: "copper", x: 5,  y: 16, name: "西栈铜纹门" },
        { type: "gate", id: "c1_g2", keyType: "copper", x: 13, y: 16, name: "东湾铜纹门" },
        { type: "gate", id: "c1_g3", keyType: "azure",  x: 7,  y: 4,  name: "海崖晶石门" },
        { type: "gate", id: "c1_g4", keyType: "azure",  x: 11, y: 3,  name: "神龛晶石门" },

        // Pickups (Tiered progression)
        { type: "item", id: "c1_pot1",  kind: "potion", val: 90,   x: 3,  y: 16, name: "星露瓶 (+90HP)" },
        { type: "item", id: "c1_k1",    kind: "key_copper", val: 1, x: 3,  y: 19, name: "铜纹匙" },
        { type: "item", id: "c1_atk1",  kind: "gem_atk", val: 3,   x: 8,  y: 19, name: "绯红攻玉 (+3ATK)" },
        { type: "item", id: "c1_def1",  kind: "gem_def", val: 3,   x: 3,  y: 14, name: "湛蓝盾玉 (+3DEF)" },
        { type: "item", id: "c1_pot2",  kind: "potion", val: 110,  x: 9,  y: 18, name: "星露瓶 (+110HP)" },
        { type: "item", id: "c1_k2",    kind: "key_copper", val: 1, x: 11, y: 19, name: "铜纹匙" },
        { type: "item", id: "c1_atk2",  kind: "weapon", weaponId: "w1", x: 15, y: 17, name: "潮汐珊瑚刃 (+10ATK)" },
        { type: "item", id: "c1_ch1",   kind: "chisel", val: 1,    x: 14, y: 20, name: "破壁陶锤" },
        { type: "item", id: "c1_k_az1", kind: "key_azure", val: 1, x: 15, y: 21, name: "海晶匙" },
        { type: "item", id: "c1_pot3",  kind: "potion", val: 140,  x: 3,  y: 11, name: "星露瓶 (+140HP)" },
        { type: "item", id: "c1_def2",  kind: "shield", shieldId: "s1", x: 16, y: 11, name: "珍珠螺壳盾 (+9DEF)" },
        { type: "item", id: "c1_shard", kind: "shard", val: 25,    x: 5,  y: 7,  name: "星能晶簇 (+25SP)" },
        { type: "item", id: "c1_k_az2", kind: "key_azure", val: 1, x: 14, y: 7,  name: "海晶匙" },
        { type: "item", id: "c1_atk3",  kind: "gem_atk", val: 3,   x: 6,  y: 2,  name: "绯红攻玉 (+3ATK)" },
        { type: "item", id: "c1_page1", kind: "scroll", pageId: "page_1", x: 11, y: 2, name: "星历残页 I" },

        { type: "relic", id: "c1_rel1", relicId: "tide_shell",  x: 9,  y: 15, name: "潮汐贝壳" },
        { type: "relic", id: "c1_rel2", relicId: "amber_thorn", x: 13, y: 5,  name: "琥珀棘刺" },
        { type: "chest", id: "c1_chest1", reward: { dust: 55, sp: 20, key_copper: 1 }, x: 8, y: 1, name: "潮汐宝箱" },
        { type: "chest", id: "c1_chest2", reward: { dust: 45, chisel: 1 }, blessing: true, x: 16, y: 13, name: "星辉祝福箱" },
        { type: "pact",  id: "c1_pact", hpCost: 110, reward: { atk: 5, key_azure: 1 }, x: 7, y: 11, name: "潮汐血契坛", desc: "献祭 110 生命，换取 +5 攻击与 1 枚海晶匙！" },
        { type: "brazier", id: "c1_braz", x: 10, y: 9, name: "海湾暖炉 (+70HP,+15SP)" },
        { type: "altar", id: "c1_shrine", tier: 1, x: 4, y: 9, name: "星辰祈愿坛（递增强化）" },
        { type: "core",  id: "core_1", coreIndex: 1, x: 10, y: 1, name: "星辉晶核 · 汐" },
        { type: "portal", id: "c1_next", targetMap: "forest", targetPos: { x: 4, y: 20 }, x: 15, y: 22, name: "前往琥珀蘑菇林", requiresCore: 1 },

        // 13 Cove Enemies
        { type: "enemy", id: "c1_e1",  enemyId: "shell", x: 3,  y: 16 },
        { type: "enemy", id: "c1_e2",  enemyId: "shell", x: 7,  y: 18 },
        { type: "enemy", id: "c1_e3",  enemyId: "shell", x: 10, y: 18 },
        { type: "enemy", id: "c1_e4",  enemyId: "shell", x: 14, y: 18 },
        { type: "enemy", id: "c1_e5",  enemyId: "jelly", x: 5,  y: 13 },
        { type: "enemy", id: "c1_e6",  enemyId: "jelly", x: 12, y: 13 },
        { type: "enemy", id: "c1_e7",  enemyId: "jelly", x: 9,  y: 11 },
        { type: "enemy", id: "c1_e8",  enemyId: "jelly", x: 14, y: 11 },
        { type: "enemy", id: "c1_e9",  enemyId: "shell", x: 6,  y: 9 },
        { type: "enemy", id: "c1_e10", enemyId: "jelly", x: 6,  y: 5 },
        { type: "enemy", id: "c1_e11", enemyId: "jelly", x: 12, y: 5 },
        { type: "enemy", id: "c1_e12", enemyId: "coral", x: 10, y: 3 },
        { type: "enemy", id: "c1_e13", enemyId: "coral", x: 12, y: 2 },
      ],
    },

    // =========================================================
    // MAP 2: 琥珀蘑菇林 (24x24) — Twin brook crossings + 2 pushable rune boulders
    // =========================================================
    {
      id: "forest",
      index: 2,
      name: "琥珀蘑菇林",
      subtitle: "把两块符文琥珀石推上苔藓机关板，架起跨越幽林溪谷的古木桥",
      biome: "forest",
      bgm: "forest",
      accent: "#69DB7C",
      start: { x: 4, y: 20 },
      //        012345678901234567890123
      grid: [
        "........~~~~~~..........", // 00
        ".......~GEEEEG~.........", // 01 Ancient Heartwood Grove (Core 2)
        "......~GEP##PEG~........", // 02
        "......~GEP%PPPG~........", // 03 Secret cracked wall at (10,3) -> Page 2
        ".....~~GGP~~~PGG~~......", // 04
        "....~GGGGP~X~PGGGG~.....", // 05 Bridge X2 at (11,5) controlled by Boulder 2!
        "....~GP#PP~~~PP#PG~.....", // 06
        "...~~GPPQPPPPPP#PG~~....", // 07 Plate Q2 at (8,7)! Boulder 2 starts at (9,7)
        "..~GGPPPP#P#PPPPPPGG~...", // 08
        "..~GP#PP~~~~~X~~~P#G~...", // 09 Bridge X1 at (13,9) controlled by Boulder 1!
        "..~GPPPP~GGPPG~~PPPG~...", // 10
        "..~GP#P~~~PPPP~~~#PG~...", // 11
        "..~GPPPPPPQPPPPP#PPG~...", // 12 Plate Q1 at (10,12)! Boulder 1 starts at (10,13)
        "..~gPP#PPPPPPPPPPPGG~...", // 13
        "...~GPPPP#PP#PPPPPG~....", // 14
        "...~GP#PPPPPPPP#PPG~....", // 15
        "...~GPPPPP#PP#PPPP~.....", // 16
        "..~~gPP#PPPPPPPPPG~.....", // 17
        "..~GPPPP#PPPP#PPPG~.....", // 18
        "..~GP#PPPPPPPP#PPG~.....", // 19
        "..~GPPPPgPPPPPPPG~......", // 20 Start (4,20)
        "...~gGGP~gGGGGGG~.......", // 21
        "....~~~...~~~~~~........", // 22
        "........................", // 23
      ],
      entities: [
        { type: "landmark", id: "lm_forest_1", sprite: "lm_forest", x: 3,  y: 13, name: "萤伞巨菌" },
        { type: "landmark", id: "lm_forest_2", sprite: "lm_forest", x: 16, y: 12, name: "琥珀苔株" },
        { type: "landmark", id: "lm_forest_3", sprite: "lm_forest", x: 9,  y: 1,  name: "古林树冠菌" },
        { type: "beacon",   id: "beacon_forest", x: 5, y: 20, name: "林语星灯" },
        { type: "npc",      id: "npc_mushroom", sprite: "npc_mushroom", x: 6, y: 20, name: "菌帽药师·茸茸" },

        // Twin Boulder Puzzles
        { type: "boulder", id: "f_boulder1", x: 10, y: 13, platePos: { x: 10, y: 12 }, bridgeTiles: [{ x: 13, y: 9 }], name: "南林琥珀石" },
        { type: "boulder", id: "f_boulder2", x: 9,  y: 7,  platePos: { x: 8,  y: 7  }, bridgeTiles: [{ x: 11, y: 5 }], name: "北溪琥珀石" },

        // Gates
        { type: "gate", id: "f_g1", keyType: "copper", x: 7,  y: 16, name: "林径铜纹门" },
        { type: "gate", id: "f_g2", keyType: "copper", x: 13, y: 15, name: "东林铜纹门" },
        { type: "gate", id: "f_g3", keyType: "azure",  x: 13, y: 7,  name: "北溪晶石门" },
        { type: "gate", id: "f_g4", keyType: "azure",  x: 9,  y: 3,  name: "古树晶石门" },

        // Pickups
        { type: "item", id: "f_pot1",  kind: "potion", val: 140, x: 3,  y: 18, name: "星露瓶 (+140HP)" },
        { type: "item", id: "f_k1",    kind: "key_copper", val: 1, x: 9,  y: 20, name: "铜纹匙" },
        { type: "item", id: "f_atk1",  kind: "gem_atk", val: 4,   x: 15, y: 20, name: "绯红攻玉 (+4ATK)" },
        { type: "item", id: "f_def1",  kind: "gem_def", val: 4,   x: 4,  y: 15, name: "湛蓝盾玉 (+4DEF)" },
        { type: "item", id: "f_k2",    kind: "key_copper", val: 1, x: 16, y: 15, name: "铜纹匙" },
        { type: "item", id: "f_pot2",  kind: "potion", val: 170, x: 16, y: 14, name: "星露瓶 (+170HP)" },
        { type: "item", id: "f_shard", kind: "shard", val: 30,   x: 10, y: 10, name: "星能晶簇 (+30SP)" },
        { type: "item", id: "f_k_az1", kind: "key_azure", val: 1, x: 12, y: 10, name: "海晶匙" },
        { type: "item", id: "f_atk2",  kind: "weapon", weaponId: "w2", x: 5,  y: 10, name: "琥珀荆棘剑 (+22ATK)" },
        { type: "item", id: "f_pot3",  kind: "potion", val: 190, x: 6,  y: 6,  name: "星露瓶 (+190HP)" },
        { type: "item", id: "f_def2",  kind: "shield", shieldId: "s2", x: 17, y: 6,  name: "古树苔心盾 (+20DEF)" },
        { type: "item", id: "f_k_az2", kind: "key_azure", val: 1, x: 15, y: 5,  name: "海晶匙" },
        { type: "item", id: "f_ch1",   kind: "chisel", val: 1,   x: 5,  y: 5,  name: "破壁陶锤" },
        { type: "item", id: "f_page2", kind: "scroll", pageId: "page_2", x: 12, y: 2, name: "星历残页 II" },

        { type: "relic", id: "f_rel1", relicId: "craft_keyring", x: 16, y: 10, name: "巧匠钥匙环" },
        { type: "relic", id: "f_rel2", relicId: "spore_satchel", x: 7,  y: 2,  name: "菌帽药囊" },
        { type: "chest", id: "f_chest1", reward: { dust: 70, key_solar: 1 }, x: 8, y: 1, name: "林心宝箱" },
        { type: "chest", id: "f_chest2", reward: { dust: 55, sp: 25, key_copper: 1 }, blessing: true, x: 15, y: 18, name: "星辉祝福箱" },
        { type: "pact",  id: "f_pact", hpCost: 160, reward: { blessing: true, sp: 30 }, x: 8, y: 15, name: "林心血契坛", desc: "献祭 160 生命，立刻换取一次「星辉三选一祝福」与 +30 SP！" },
        { type: "brazier", id: "f_braz1", x: 8, y: 13, name: "林间暖炉 (+90HP,+20SP)" },
        { type: "altar", id: "f_shrine", tier: 2, x: 11, y: 16, name: "森灵祈愿坛（递增强化）" },
        { type: "core",  id: "core_2", coreIndex: 2, x: 11, y: 1, name: "星辉晶核 · 森" },

        { type: "portal", id: "f_prev", targetMap: "cove",  targetPos: { x: 14, y: 21 }, x: 7,  y: 21, name: "返回萤光苔湾" },
        { type: "portal", id: "f_next", targetMap: "oasis", targetPos: { x: 4, y: 11 },  x: 12, y: 1,  name: "前往沉砂钟表镇", requiresCore: 2 },

        // 13 Forest Enemies
        { type: "enemy", id: "f_e1",  enemyId: "spore",     x: 5,  y: 17 },
        { type: "enemy", id: "f_e2",  enemyId: "spore",     x: 10, y: 18 },
        { type: "enemy", id: "f_e3",  enemyId: "spore",     x: 14, y: 17 },
        { type: "enemy", id: "f_e4",  enemyId: "beetle",    x: 11, y: 14 },
        { type: "enemy", id: "f_e5",  enemyId: "spore",     x: 7,  y: 13 },
        { type: "enemy", id: "f_e6",  enemyId: "beetle",    x: 13, y: 11 },
        { type: "enemy", id: "f_e7",  enemyId: "beetle",    x: 6,  y: 8  },
        { type: "enemy", id: "f_e8",  enemyId: "spore",     x: 12, y: 8  },
        { type: "enemy", id: "f_e9",  enemyId: "beetle",    x: 16, y: 7  },
        { type: "enemy", id: "f_e10", enemyId: "beetle",    x: 7,  y: 5  },
        { type: "enemy", id: "f_e11", enemyId: "beetle",    x: 14, y: 5  },
        { type: "enemy", id: "f_e12", enemyId: "heartwood", x: 11, y: 3  },
        { type: "enemy", id: "f_e13", enemyId: "heartwood", x: 9,  y: 2  },
      ],
    },

    // =========================================================
    // MAP 3: 沉砂钟表镇 (24x24) — 4 Canal Quarters + Sundial Rotating Bridge Network
    // =========================================================
    {
      id: "oasis",
      index: 3,
      name: "沉砂钟表镇",
      subtitle: "转动日晷水闸转盘，在四座被金沙运河隔开的砂镇坊市间切换通道",
      biome: "oasis",
      bgm: "oasis",
      accent: "#FFC048",
      start: { x: 4, y: 11 },
      //        012345678901234567890123
      grid: [
        ".....~~~~~~~~~~~~~......", // 00
        "....~GGGGP~~~PGGGG~.....", // 01
        "...~GP#PPP~G~PPP#PG~....", // 02 North Quarters (W & E)
        "...~GPPPPPRRRPPPPPG~....", // 03 North Canal Bridge (R tiles)
        "...~GPP#PP~G~PP#PPG~....", // 04
        "...~GPPPPP~~~PPPPPG~....", // 05
        "..~~GGP~~~GGG~~~PGG~~...", // 06
        "..~GP~~GGGPPPGGG~~PG~...", // 07
        "..~GP~GP#P~R~P#PG~PG~...", // 08
        "..~GP~GPPPRRRPPPG~PG~...", // 09 Central Sundial Plaza (R at (10,8),(11,9),(10,9),(12,9),(10,10))
        "..~GP~GP#P~R~P#PG~PG~...", // 10
        "..~GPPPPPPPPPPPPPPPG~...", // 11 Main West-to-South Causeway (Start 4,11)
        "..~GP~GPP~GGG~PP~PPG~...", // 12
        "..~GP~GP#P~~~P#P~PPG~...", // 13
        "..~~GGP~~GPPPG~~PGG~~...", // 14
        "...~GPPPP#P#P#PPPPG~....", // 15
        "...~GP%PP~PPP~PPPPG~....", // 16 Secret cracked wall at (6,16) -> Page 3!
        "...~GPPPP~GGG~PP#PG~....", // 17
        "....~GGPP~EEE~PPGG~.....", // 18 South Elevated Citadel (Core 3)
        ".....~~GP~EPE~PG~~......", // 19
        "......~GPPPPPPG~........", // 20
        ".......~gGGGGg~.........", // 21
        "........~~~~~~..........", // 22
        "........................", // 23
      ],
      entities: [
        { type: "landmark", id: "lm_oasis_1", sprite: "lm_oasis", x: 11, y: 2,  name: "北沙日晷碑" },
        { type: "landmark", id: "lm_oasis_2", sprite: "lm_oasis", x: 11, y: 17, name: "南城计时塔" },
        { type: "landmark", id: "lm_oasis_3", sprite: "lm_oasis", x: 4,  y: 9,  name: "西市砂钟柱" },
        { type: "beacon",   id: "beacon_oasis", x: 5, y: 11, name: "砂镇星灯" },
        { type: "npc",      id: "npc_fox", sprite: "npc_fox", x: 6, y: 11, name: "日晷旅商·沙沙" },

        { type: "switch", id: "o_lever", action: "rotate_oasis", x: 8, y: 11, name: "日晷转桥杆", desc: "切换运河枢纽桥向（东西通路 ↔ 南北通路）！" },

        // Gates
        { type: "gate", id: "o_g1", keyType: "copper", x: 7,  y: 5,  name: "北坊铜纹门" },
        { type: "gate", id: "o_g2", keyType: "copper", x: 15, y: 5,  name: "东坊铜纹门" },
        { type: "gate", id: "o_g3", keyType: "azure",  x: 15, y: 15, name: "南闸晶石门" },
        { type: "gate", id: "o_g4", keyType: "solar",  x: 11, y: 19, name: "狮鹫星曜门" },

        // Pickups
        { type: "item", id: "o_pot1",  kind: "potion", val: 210, x: 4,  y: 7,  name: "星露瓶 (+210HP)" },
        { type: "item", id: "o_k1",    kind: "key_copper", val: 1, x: 4,  y: 13, name: "铜纹匙" },
        { type: "item", id: "o_atk1",  kind: "gem_atk", val: 5,   x: 7,  y: 9,  name: "绯红攻玉 (+5ATK)" },
        { type: "item", id: "o_def1",  kind: "gem_def", val: 5,   x: 14, y: 9,  name: "湛蓝盾玉 (+5DEF)" },
        { type: "item", id: "o_pot2",  kind: "potion", val: 240, x: 18, y: 9,  name: "星露瓶 (+240HP)" },
        { type: "item", id: "o_k2",    kind: "key_copper", val: 1, x: 18, y: 12, name: "铜纹匙" },
        { type: "item", id: "o_k_az1", kind: "key_azure", val: 1, x: 4,  y: 3,  name: "海晶匙" },
        { type: "item", id: "o_atk2",  kind: "weapon", weaponId: "w3", x: 7,  y: 2,  name: "日晷鎏金弯刀 (+38ATK)" },
        { type: "item", id: "o_def2",  kind: "shield", shieldId: "s3", x: 15, y: 2,  name: "圣甲虫金盾 (+34DEF)" },
        { type: "item", id: "o_shard", kind: "shard", val: 35,   x: 18, y: 4,  name: "星能晶簇 (+35SP)" },
        { type: "item", id: "o_ch1",   kind: "chisel", val: 1,   x: 14, y: 4,  name: "破壁陶锤" },
        { type: "item", id: "o_k_sol", kind: "key_solar", val: 1, x: 15, y: 17, name: "星曜匙" },
        { type: "item", id: "o_pot3",  kind: "potion", val: 260, x: 7,  y: 19, name: "星露瓶 (+260HP)" },
        { type: "item", id: "o_page3", kind: "scroll", pageId: "page_3", x: 5, y: 16, name: "星历残页 III" },

        { type: "relic", id: "o_rel1", relicId: "sundial_gear", x: 5,  y: 2,  name: "日晷齿轮" },
        { type: "relic", id: "o_rel2", relicId: "oasis_charm",  x: 18, y: 15, name: "绿洲护符" },
        { type: "chest", id: "o_chest1", reward: { dust: 90, key_azure: 1 }, x: 17, y: 3, name: "砂钟宝箱" },
        { type: "chest", id: "o_chest2", reward: { dust: 75, sp: 25, chisel: 1 }, blessing: true, x: 4, y: 17, name: "星辉祝福箱" },
        { type: "pact",  id: "o_pact", hpCost: 220, reward: { atk: 9, key_solar: 1 }, x: 11, y: 11, name: "砂海血契坛", desc: "献祭 220 生命，换取 +9 攻击与 1 枚星曜匙！" },
        { type: "altar", id: "o_shrine", tier: 3, x: 11, y: 14, name: "砂海祈愿坛（递增强化）" },
        { type: "brazier", id: "o_braz1", x: 15, y: 11, name: "绿洲篝火 (+110HP,+25SP)" },
        { type: "core",  id: "core_3", coreIndex: 3, x: 11, y: 18, name: "星辉晶核 · 砂" },

        { type: "portal", id: "o_prev", targetMap: "forest", targetPos: { x: 12, y: 2 }, x: 4,  y: 12, name: "返回琥珀蘑菇林" },
        { type: "portal", id: "o_next", targetMap: "kiln",   targetPos: { x: 4, y: 19 }, x: 11, y: 20, name: "前往炽琉璃锻窑", requiresCore: 3 },

        // 13 Oasis Enemies
        { type: "enemy", id: "o_e1",  enemyId: "djinn",   x: 4,  y: 10 },
        { type: "enemy", id: "o_e2",  enemyId: "djinn",   x: 9,  y: 11 },
        { type: "enemy", id: "o_e3",  enemyId: "djinn",   x: 13, y: 11 },
        { type: "enemy", id: "o_e4",  enemyId: "scarab",  x: 17, y: 11 },
        { type: "enemy", id: "o_e5",  enemyId: "djinn",   x: 5,  y: 5  },
        { type: "enemy", id: "o_e6",  enemyId: "scarab",  x: 8,  y: 3  },
        { type: "enemy", id: "o_e7",  enemyId: "scarab",  x: 15, y: 3  },
        { type: "enemy", id: "o_e8",  enemyId: "scarab",  x: 17, y: 5  },
        { type: "enemy", id: "o_e9",  enemyId: "djinn",   x: 5,  y: 15 },
        { type: "enemy", id: "o_e10", enemyId: "scarab",  x: 14, y: 15 },
        { type: "enemy", id: "o_e11", enemyId: "scarab",  x: 17, y: 16 },
        { type: "enemy", id: "o_e12", enemyId: "griffin", x: 9,  y: 20 },
        { type: "enemy", id: "o_e13", enemyId: "griffin", x: 13, y: 20 },
      ],
    },

    // =========================================================
    // MAP 4: 炽琉璃锻窑 (24x24) — 3 Cooling Valves solidifying magma chasms!
    // =========================================================
    {
      id: "kiln",
      index: 4,
      name: "炽琉璃锻窑",
      subtitle: "开启三座冷却石阀凝结炽烈岩浆，穿行黑曜石桥与高炉长廊",
      biome: "kiln",
      bgm: "kiln",
      accent: "#FF8C2E",
      start: { x: 4, y: 19 },
      //        012345678901234567890123
      grid: [
        ".......~~~~~~...........", // 00
        "......~EEEEEE~..........", // 01 Volcano Crown (Core 4)
        ".....~EE#PP#EE~.........", // 02
        ".....~EPP%%PPE~.........", // 03 Twin cracked walls at (9,3) & (10,3)? Let's put % at (9,3) -> secret at (8,3)!
        "....~~GG~nn~GG~~........", // 04 n = North magma moat (9,4),(10,4)
        "...~GGPP~nn~PPGG~.......", // 05
        "...~GP#PPPPPP#PG~.......", // 06
        "..~GGPVPPPPPPVPG~.......", // 07 Hot obsidian vents V
        "..~GPP#P~~~~P#PG~.......", // 08
        "..~GPmmP~GG~PMMP~.......", // 09 m = West magma, M = East magma
        "..~GPmmPPPGPPMMP~.......", // 10
        "..~GPPPP#PP#PPPP~.......", // 11
        "..~gPP#PPPPPP#PG~.......", // 12
        "...~GPPPP#P#PPPG~.......", // 13
        "...~GP#PPPPPP#PG~.......", // 14
        "..~~GPPPPVVPPPPGG~~.....", // 15
        "..~GPP#PPPPPP#PPPG~.....", // 16
        "..~GPPPPPP#PPPPPPG~.....", // 17
        "..~gPP#PPPPPP#PPGG~.....", // 18
        "...~GPPPPPGPPPPPG~......", // 19 Start (4,19)
        "....~gGGG~~GGGGg~.......", // 20
        ".....~~~~..~~~~.........", // 21
        "........................", // 22
        "........................", // 23
      ],
      entities: [
        { type: "landmark", id: "lm_kiln_1", sprite: "lm_kiln", x: 3,  y: 16, name: "西崖琉璃窑" },
        { type: "landmark", id: "lm_kiln_2", sprite: "lm_kiln", x: 16, y: 16, name: "东谷熔铸塔" },
        { type: "landmark", id: "lm_kiln_3", sprite: "lm_kiln", x: 10, y: 1,  name: "火山主炉口" },
        { type: "beacon",   id: "beacon_kiln", x: 5, y: 19, name: "锻窑星灯" },
        { type: "npc",      id: "npc_badger", sprite: "npc_badger", x: 6, y: 19, name: "吹璃匠·阿獾" },

        // 3 Cooling Valves
        { type: "switch", id: "k_cool_w", action: "cool_w", x: 4,  y: 12, name: "西侧冷却阀", desc: "凝结西侧熔岩沟为黑曜琉璃路！" },
        { type: "switch", id: "k_cool_e", action: "cool_e", x: 15, y: 12, name: "东侧冷却阀", desc: "凝结东侧熔岩沟为黑曜琉璃路！" },
        { type: "switch", id: "k_cool_n", action: "cool_n", x: 10, y: 7,  name: "北台主冷阀", desc: "凝结通往熔炉巨像王座的北侧岩浆河！" },

        // Gates
        { type: "gate", id: "k_g1", keyType: "copper", x: 7,  y: 16, name: "锻坊铜纹门" },
        { type: "gate", id: "k_g2", keyType: "copper", x: 14, y: 16, name: "灰烬铜纹门" },
        { type: "gate", id: "k_g3", keyType: "azure",  x: 7,  y: 6,  name: "窑台晶石门" },
        { type: "gate", id: "k_g4", keyType: "solar",  x: 10, y: 2,  name: "熔核星曜门" },

        // Pickups
        { type: "item", id: "k_pot1",  kind: "potion", val: 280, x: 3,  y: 17, name: "星露瓶 (+280HP)" },
        { type: "item", id: "k_k1",    kind: "key_copper", val: 1, x: 8,  y: 19, name: "铜纹匙" },
        { type: "item", id: "k_atk1",  kind: "gem_atk", val: 5,   x: 14, y: 19, name: "绯红攻玉 (+5ATK)" },
        { type: "item", id: "k_def1",  kind: "gem_def", val: 5,   x: 16, y: 18, name: "湛蓝盾玉 (+5DEF)" },
        { type: "item", id: "k_k2",    kind: "key_copper", val: 1, x: 15, y: 15, name: "铜纹匙" },
        { type: "item", id: "k_pot2",  kind: "potion", val: 310, x: 15, y: 11, name: "星露瓶 (+310HP)" },
        { type: "item", id: "k_shard", kind: "shard", val: 35,   x: 10, y: 13, name: "星能晶簇 (+35SP)" },
        { type: "item", id: "k_k_az",  kind: "key_azure", val: 1, x: 3,  y: 11, name: "海晶匙" },
        { type: "item", id: "k_atk2",  kind: "weapon", weaponId: "w4", x: 4,  y: 7,  name: "炽琉璃巨剑 (+58ATK)" },
        { type: "item", id: "k_def2",  kind: "shield", shieldId: "s4", x: 15, y: 7,  name: "黑曜熔炉大盾 (+52DEF)" },
        { type: "item", id: "k_k_sol", kind: "key_solar", val: 1, x: 14, y: 5,  name: "星曜匙" },
        { type: "item", id: "k_ch1",   kind: "chisel", val: 1,   x: 5,  y: 5,  name: "破壁陶锤" },
        { type: "item", id: "k_pot3",  kind: "potion", val: 340, x: 12, y: 3,  name: "星露瓶 (+340HP)" },
        { type: "item", id: "k_page4", kind: "scroll", pageId: "page_4", x: 7, y: 3, name: "星历残页 IV" },

        { type: "relic", id: "k_rel1", relicId: "ember_bracer",   x: 10, y: 9, name: "熔岩护腕" },
        { type: "relic", id: "k_rel2", relicId: "obsidian_plate", x: 13, y: 3, name: "黑曜护心镜" },
        { type: "chest", id: "k_chest1", reward: { dust: 110, sp: 30, chisel: 1 }, x: 12, y: 1, name: "琉璃宝箱" },
        { type: "chest", id: "k_chest2", reward: { dust: 85, key_azure: 1 }, blessing: true, x: 9, y: 17, name: "星辉祝福箱" },
        { type: "pact",  id: "k_pact", hpCost: 280, reward: { blessing: true, atk: 6 }, x: 10, y: 15, name: "熔岩血契坛", desc: "献祭 280 生命，换取 +6 攻击与一次「星辉三选一祝福」！" },
        { type: "brazier", id: "k_braz1", x: 10, y: 10, name: "锻窑旺火 (+160HP,+25SP)" },
        { type: "altar", id: "k_shrine", tier: 4, x: 8, y: 14, name: "炎核祈愿坛（递增强化）" },
        { type: "core",  id: "core_4", coreIndex: 4, x: 9, y: 1, name: "星辉晶核 · 焰" },

        { type: "portal", id: "k_prev", targetMap: "oasis",   targetPos: { x: 11, y: 19 }, x: 5,  y: 20, name: "返回沉砂钟表镇" },
        { type: "portal", id: "k_next", targetMap: "glacier", targetPos: { x: 4, y: 19  }, x: 11, y: 1,  name: "前往极光冰晶台", requiresCore: 4 },

        // 13 Kiln Enemies
        { type: "enemy", id: "k_e1",  enemyId: "newt",     x: 5,  y: 17 },
        { type: "enemy", id: "k_e2",  enemyId: "newt",     x: 11, y: 18 },
        { type: "enemy", id: "k_e3",  enemyId: "newt",     x: 15, y: 17 },
        { type: "enemy", id: "k_e4",  enemyId: "obsidian", x: 7,  y: 14 },
        { type: "enemy", id: "k_e5",  enemyId: "newt",     x: 12, y: 14 },
        { type: "enemy", id: "k_e6",  enemyId: "obsidian", x: 4,  y: 10 },
        { type: "enemy", id: "k_e7",  enemyId: "obsidian", x: 15, y: 10 },
        { type: "enemy", id: "k_e8",  enemyId: "obsidian", x: 6,  y: 7  },
        { type: "enemy", id: "k_e9",  enemyId: "obsidian", x: 14, y: 7  },
        { type: "enemy", id: "k_e10", enemyId: "newt",     x: 7,  y: 5  },
        { type: "enemy", id: "k_e11", enemyId: "obsidian", x: 13, y: 5  },
        { type: "enemy", id: "k_e12", enemyId: "kiln",     x: 9,  y: 2  },
        { type: "enemy", id: "k_e13", enemyId: "kiln",     x: 10, y: 2  },
      ],
    },

    // =========================================================
    // MAP 5: 极光冰晶台 (24x24) — Multi-Lane Ice-Slide Rink + 2 Aurora Prisms
    // =========================================================
    {
      id: "glacier",
      index: 5,
      name: "极光冰晶台",
      subtitle: "沿镜面冰道滑向双座极光棱镜，融开封印千年的寒晶密库",
      biome: "glacier",
      bgm: "glacier",
      accent: "#6CE0FF",
      start: { x: 4, y: 19 },
      //        012345678901234567890123
      grid: [
        ".......~~~~~~...........", // 00
        "......~EEEEEE~..........", // 01 Frozen Vault & Core 5
        ".....~EE%PPPEE~.........", // 02 Secret cracked wall at (8,2) -> Page 5 at (7,2)!
        ".....~EPPFFPPE~.........", // 03 F = North ice barrier (9,3),(10,3)
        "....~~GGPPPPGG~~........", // 04
        "...~GGPfPPPPP#PG~.......", // 05 f = West ice barrier (7,5)
        "...~GPPPPIIIII#G~.......", // 06 Ice Rink lane 1
        "..~GG#PPPII#IIPG~.......", // 07 Stop pillar at (11,7)
        "..~GPPPPPIIIIIPG~.......", // 08 Ice Rink lane 2
        "..~GP#PPPIIIP#PG~.......", // 09
        "..~GPPPPPPPPPPPGG~......", // 10 Mid Terrace
        "..~gPP#P~~P~~P#PG~......", // 11
        "...~GPPPPPPPPPPG~.......", // 12
        "...~GP#PP#P#PPPG~.......", // 13
        "..~~GPPPPPPPPPPG~~......", // 14
        "..~GPP#PPPPPP#PPG~......", // 15
        "..~GPPPP#PP#PPPPG~......", // 16
        "..~gPP#PPPPPP#PPg~......", // 17
        "...~GPPPPPGPPPPG~.......", // 18
        "...~GPPPPPGPPPPG~.......", // 19 Start (4,19)
        "....~gGGG~~GGGg~........", // 20
        ".....~~~~..~~~~.........", // 21
        "........................", // 22
        "........................", // 23
      ],
      entities: [
        { type: "landmark", id: "lm_glacier_1", sprite: "lm_glacier", x: 3,  y: 16, name: "南岸极光簇" },
        { type: "landmark", id: "lm_glacier_2", sprite: "lm_glacier", x: 16, y: 15, name: "东崖寒晶塔" },
        { type: "landmark", id: "lm_glacier_3", sprite: "lm_glacier", x: 10, y: 1,  name: "苍穹冰晶柱" },
        { type: "beacon",   id: "beacon_glacier", x: 5, y: 19, name: "极光星灯" },
        { type: "npc",      id: "npc_tortoise", sprite: "npc_tortoise", x: 6, y: 19, name: "观星老龟·星翁" },

        // Twin Aurora Prisms
        { type: "prism", id: "g_prism_w", action: "prism_w", x: 15, y: 8, targets: [{ x: 7, y: 5 }], name: "西向极光棱镜", desc: "折射寒光融化西侧冰壁，取回暗室宝藏！" },
        { type: "prism", id: "g_prism_n", action: "prism_n", x: 5,  y: 5, targets: [{ x: 9, y: 3 }, { x: 10, y: 3 }], name: "北向主棱镜", desc: "聚焦极光融开北侧千年冰晶圣库！" },

        // Gates
        { type: "gate", id: "g_g1", keyType: "copper", x: 7,  y: 15, name: "霜岸铜纹门" },
        { type: "gate", id: "g_g2", keyType: "copper", x: 14, y: 15, name: "东坡铜纹门" },
        { type: "gate", id: "g_g3", keyType: "azure",  x: 10, y: 11, name: "冰廊晶石门" },
        { type: "gate", id: "g_g4", keyType: "solar",  x: 10, y: 2,  name: "极光星曜门" },

        // Pickups
        { type: "item", id: "g_pot1",  kind: "potion", val: 340, x: 4,  y: 17, name: "星露瓶 (+340HP)" },
        { type: "item", id: "g_k1",    kind: "key_copper", val: 1, x: 8,  y: 18, name: "铜纹匙" },
        { type: "item", id: "g_atk1",  kind: "gem_atk", val: 6,   x: 13, y: 18, name: "绯红攻玉 (+6ATK)" },
        { type: "item", id: "g_def1",  kind: "gem_def", val: 6,   x: 15, y: 17, name: "湛蓝盾玉 (+6DEF)" },
        { type: "item", id: "g_k2",    kind: "key_copper", val: 1, x: 15, y: 14, name: "铜纹匙" },
        { type: "item", id: "g_pot2",  kind: "potion", val: 380, x: 4,  y: 12, name: "星露瓶 (+380HP)" },
        { type: "item", id: "g_k_az",  kind: "key_azure", val: 1, x: 14, y: 12, name: "海晶匙" },
        { type: "item", id: "g_shard", kind: "shard", val: 45,   x: 15, y: 10, name: "星能晶簇 (+45SP)" },
        { type: "item", id: "g_atk2",  kind: "weapon", weaponId: "w5", x: 4,  y: 9,  name: "极光圣晶刃 (+80ATK)" },
        { type: "item", id: "g_def2",  kind: "shield", shieldId: "s5", x: 15, y: 7,  name: "苍穹霜晶壁盾 (+72DEF)" },
        { type: "item", id: "g_k_sol", kind: "key_solar", val: 1, x: 13, y: 4,  name: "星曜匙" },
        { type: "item", id: "g_pot3",  kind: "potion", val: 420, x: 6,  y: 4,  name: "星露瓶 (+420HP)" },
        { type: "item", id: "g_ch1",   kind: "chisel", val: 1,   x: 12, y: 4,  name: "破壁陶锤" },
        { type: "item", id: "g_page5", kind: "scroll", pageId: "page_5", x: 7, y: 2, name: "星历残页 V" },

        { type: "relic", id: "g_rel1", relicId: "aurora_watch", x: 4,  y: 5, name: "极光怀表" },
        { type: "relic", id: "g_rel2", relicId: "prism_amulet", x: 6,  y: 2, name: "棱镜护符" },
        { type: "chest", id: "g_chest1", reward: { dust: 140, sp: 35 }, x: 12, y: 2, name: "霜辉宝箱" },
        { type: "chest", id: "g_chest2", reward: { dust: 100, key_azure: 1 }, blessing: true, x: 10, y: 17, name: "星辉祝福箱" },
        { type: "pact",  id: "g_pact", hpCost: 340, reward: { atk: 12, def: 10 }, x: 10, y: 12, name: "霜辉血契坛", desc: "献祭 340 生命，换取 +12 攻击与 +10 防御！" },
        { type: "altar", id: "g_shrine", tier: 5, x: 8, y: 14, name: "极光祈愿坛（递增强化）" },
        { type: "brazier", id: "g_braz1", x: 12, y: 14, name: "霜台暖焰 (+200HP,+30SP)" },
        { type: "core",  id: "core_5", coreIndex: 5, x: 9, y: 1, name: "星辉晶核 · 霜" },

        { type: "portal", id: "g_prev", targetMap: "kiln",  targetPos: { x: 11, y: 2  }, x: 5,  y: 20, name: "返回炽琉璃锻窑" },
        { type: "portal", id: "g_next", targetMap: "spire", targetPos: { x: 10, y: 21 }, x: 11, y: 1,  name: "登临观星钟楼岛", requiresCore: 5 },

        // 13 Glacier Enemies
        { type: "enemy", id: "g_e1",  enemyId: "owl",       x: 5,  y: 16 },
        { type: "enemy", id: "g_e2",  enemyId: "owl",       x: 12, y: 16 },
        { type: "enemy", id: "g_e3",  enemyId: "stag",      x: 15, y: 16 },
        { type: "enemy", id: "g_e4",  enemyId: "owl",       x: 7,  y: 12 },
        { type: "enemy", id: "g_e5",  enemyId: "stag",      x: 12, y: 12 },
        { type: "enemy", id: "g_e6",  enemyId: "stag",      x: 6,  y: 10 },
        { type: "enemy", id: "g_e7",  enemyId: "stag",      x: 14, y: 9  },
        { type: "enemy", id: "g_e8",  enemyId: "owl",       x: 7,  y: 6  },
        { type: "enemy", id: "g_e9",  enemyId: "stag",      x: 8,  y: 4  },
        { type: "enemy", id: "g_e10", enemyId: "owl",       x: 11, y: 4  },
        { type: "enemy", id: "g_e11", enemyId: "automaton", x: 10, y: 4  },
        { type: "enemy", id: "g_e12", enemyId: "automaton", x: 9,  y: 2  },
        { type: "enemy", id: "g_e13", enemyId: "automaton", x: 11, y: 2  },
      ],
    },

    // =========================================================
    // MAP 6: 观星钟楼岛 (24x24) — 3 Paired Starlight Warps, Twin Treasury Wings, Moris & True Boss Orrery
    // =========================================================
    {
      id: "spire",
      index: 6,
      name: "观星钟楼岛",
      subtitle: "经由三重星轨跃迁阵汇集钟楼秘宝，直面莫瑞斯与永恒星象仪的试炼",
      biome: "spire",
      bgm: "spire",
      accent: "#B197FC",
      start: { x: 10, y: 21 },
      //        012345678901234567890123
      grid: [
        ".......~~~~~~~..........", // 00
        "......~EEEEEEE~.........", // 01 Chronos Orrery Observatory (10,1)
        "......~EPPPPPE~.........", // 02
        ".......~~~Z~~~..........", // 03 Golden Starlight Bridge Z at (10,3)
        ".....~~~EEEEE~~~........", // 04 Moris Clocktower Plaza (10,5)
        "....~EEEPPPPPEEE~.......", // 05
        "...~EPP~~PPP~~PPE~......", // 06
        "..~EPPP~~%P%~~PPPE~.....", // 07 Secret rooms behind (9,7) & (11,7)
        "..~EP#P~EPPPE~P#PE~.....", // 08 Satellite W (2..4, 7..10) & E (16..18, 7..10)
        "..~EPPP~EP#PE~PPPE~.....", // 09
        "..~EPPP~EPPPE~PPPE~.....", // 10
        "...~~~~~~PPP~~~~~~......", // 11
        ".....~~~EPPPE~~~........", // 12 Central Star Ring
        "....~EPPP#P#PPPE~.......", // 13
        "....~EP#PPPPP#PE~.......", // 14
        "....~EPPPPPPPPPE~.......", // 15
        ".....~~~EPPPE~~~........", // 16
        "......~~EPPPE~~.........", // 17
        "......~GPPPPPG~.........", // 18
        "......~GP#P#PG~.........", // 19
        "......~GPPPPPG~.........", // 20
        "......~GPPPPPG~.........", // 21 Start (10,21)
        ".......~~~~~~~..........", // 22
        "........................", // 23
      ],
      entities: [
        { type: "landmark", id: "lm_spire_1", sprite: "lm_spire", x: 7,  y: 1,  name: "左翼星月拱门" },
        { type: "landmark", id: "lm_spire_2", sprite: "lm_spire", x: 13, y: 1,  name: "右翼星月拱门" },
        { type: "landmark", id: "lm_spire_3", sprite: "lm_spire", x: 5,  y: 14, name: "中环观星拱门" },
        { type: "beacon",   id: "beacon_spire", x: 8, y: 21, name: "钟楼星灯" },
        { type: "brazier",  id: "s_braz1", x: 12, y: 21, name: "星台暖焰 (+260HP,+40SP)" },

        // 3 Paired Starlight Warp Arrays
        { type: "warp", id: "w_a1", pair: "w_a2", x: 8,  y: 10, name: "星轨跃迁阵 α" },
        { type: "warp", id: "w_a2", pair: "w_a1", x: 4,  y: 10, name: "星轨跃迁阵 α'" },
        { type: "warp", id: "w_b1", pair: "w_b2", x: 12, y: 10, name: "星轨跃迁阵 β" },
        { type: "warp", id: "w_b2", pair: "w_b1", x: 16, y: 10, name: "星轨跃迁阵 β'" },
        { type: "warp", id: "w_c1", pair: "w_c2", x: 3,  y: 7,  name: "秘台跃迁阵 γ" },
        { type: "warp", id: "w_c2", pair: "w_c1", x: 17, y: 7,  name: "秘台跃迁阵 γ'" },

        // Pickups & Altars
        { type: "altar", id: "s_shrine1", tier: 6, x: 7, y: 18, name: "星辰终焉祭坛（递增强化）" },
        { type: "pact",  id: "s_shrine2", hpCost: 400, reward: { blessing: true, atk: 12 }, x: 13, y: 18, name: "星穹血契坛", desc: "献祭 400 生命，换取 +12 攻击与一次「星辉三选一祝福」！" },
        { type: "item", id: "s_pot1",  kind: "potion", val: 480, x: 7,  y: 20, name: "圣星露 (+480HP)" },
        { type: "item", id: "s_pot2",  kind: "potion", val: 480, x: 13, y: 20, name: "圣星露 (+480HP)" },
        { type: "item", id: "s_atk1",  kind: "gem_atk", val: 7,  x: 6,  y: 15, name: "绯红攻玉 (+7ATK)" },
        { type: "item", id: "s_def1",  kind: "gem_def", val: 7,  x: 14, y: 15, name: "湛蓝盾玉 (+7DEF)" },
        { type: "item", id: "s_shard1",kind: "shard", val: 50,   x: 10, y: 14, name: "星能晶簇 (+50SP)" },
        { type: "item", id: "s_atk2",  kind: "weapon", weaponId: "w6", x: 3,  y: 10, name: "星历终焉之剑 (+110ATK)" },
        { type: "item", id: "s_pot3",  kind: "potion", val: 560, x: 4,  y: 7,  name: "圣星露 (+560HP)" },
        { type: "item", id: "s_def2",  kind: "shield", shieldId: "s6", x: 17, y: 10, name: "星海圣环盾 (+96DEF)" },
        { type: "item", id: "s_pot4",  kind: "potion", val: 560, x: 16, y: 7,  name: "圣星露 (+560HP)" },
        { type: "item", id: "s_shard2",kind: "shard", val: 60,   x: 10, y: 8,  name: "星能晶簇 (+60SP)" },

        { type: "relic", id: "s_rel1", relicId: "star_compass", x: 10, y: 6, name: "星轨罗盘" },
        { type: "chest", id: "s_chest1", reward: { dust: 160, sp: 40, hp: 320 }, blessing: true, x: 8,  y: 4, name: "星辉至福箱" },
        { type: "chest", id: "s_chest2", reward: { dust: 160, sp: 40, hp: 320 }, x: 12, y: 4, name: "星历右供箱" },
        { type: "chest", id: "s_chest3", reward: { dust: 200, sp: 50, hp: 400 }, x: 10, y: 2, name: "星象至宝箱" },

        { type: "portal", id: "s_prev", targetMap: "glacier", targetPos: { x: 11, y: 2 }, x: 11, y: 21, name: "返回极光冰晶台" },

        // 11 Spire Enemies + 2 Bosses
        { type: "enemy", id: "s_e1",  enemyId: "automaton", x: 10, y: 18 },
        { type: "enemy", id: "s_e2",  enemyId: "wraith",    x: 8,  y: 15 },
        { type: "enemy", id: "s_e3",  enemyId: "wraith",    x: 12, y: 15 },
        { type: "enemy", id: "s_e4",  enemyId: "automaton", x: 10, y: 12 },
        { type: "enemy", id: "s_e5",  enemyId: "wraith",    x: 9,  y: 8  },
        { type: "enemy", id: "s_e6",  enemyId: "wraith",    x: 11, y: 8  },
        { type: "enemy", id: "s_e7",  enemyId: "automaton", x: 3,  y: 9  },
        { type: "enemy", id: "s_e8",  enemyId: "wraith",    x: 17, y: 9  },
        { type: "enemy", id: "s_e9",  enemyId: "automaton", x: 7,  y: 5  },
        { type: "enemy", id: "s_e10", enemyId: "wraith",    x: 13, y: 5  },
        { type: "enemy", id: "s_e11", enemyId: "wraith",    x: 10, y: 7  },

        { type: "enemy", id: "s_moris",  enemyId: "moris",  x: 10, y: 4 },
        { type: "enemy", id: "s_orrery", enemyId: "orrery", x: 10, y: 1 },
      ],
    },
  ];

  const DIALOGUES = {
    intro: [
      { speaker: "噗噗", sprite: "pip", text: "咕噜！露米，提灯亮起来了——前方的「萤光苔湾」藏着一把失落的「潮汐珊瑚刃」和「珍珠螺壳盾」！" },
      { speaker: "露米", sprite: "lumi_idle", text: "先别急着硬拼强敌！绕道找齐神兵利器、拉动潮汐闸削弱珊瑚石偶，再开启星辉祝福三选一，一路就能势如破竹。" },
      { speaker: "噗噗", sprite: "pip", text: "还有风险回报超高的「血契秘坛」和价格递增的「星辰祈愿坛」！按【Z】随时回溯，大胆算计每一步吧！" },
    ],
    moris_core1: [
      { speaker: "蚀刻钟表匠·莫瑞斯", sprite: "boss_moris", text: "……呵，竟然真的有小孩子闯过苔湾，拿走了第一枚星辉晶核。" },
      { speaker: "露米", sprite: "lumi_idle", text: "莫瑞斯！你把时间锁死，只会让岛上的陶偶和居民全部失去生机！" },
      { speaker: "蚀刻钟表匠·莫瑞斯", sprite: "boss_moris", text: "失去生机？总比看着群岛在星能枯竭里化作尘埃好！去琥珀蘑菇林吧——看看我的古树守卫会给你上怎样一课！" },
    ],
    moris_oasis: [
      { speaker: "蚀刻钟表匠·莫瑞斯", sprite: "boss_moris", text: "连古树守卫也没能拦住你吗……你的刃上竟然沾着连斩的星火。" },
      { speaker: "噗噗", sprite: "pip", text: "别装神秘啦！你在暗墙里藏起来的日记残页，我们可是正在一页页拼凑出来呢！" },
      { speaker: "蚀刻钟表匠·莫瑞斯", sprite: "boss_moris", text: "……住口！那些残页早就该随风化掉。若你真敢来到观星钟楼，我会在时间尽头亲手停住你的提灯！" },
    ],
    moris_spire: [
      { speaker: "蚀刻钟表匠·莫瑞斯", sprite: "boss_moris", text: "五枚晶核齐鸣……你终于站上观星钟楼了，提灯的孩子。" },
      { speaker: "露米", sprite: "lumi_idle", text: "两翼卫星浮台上还有最后的「星历终焉之剑」与「星海圣环盾」。莫瑞斯，准备好迎接重新流动的黎明吧！" },
    ],
    npc_otter: {
      title: "渡船匠 · 阿獭",
      sprite: "npc_otter",
      lines: [
        "哟，小提灯师！这海湾比看着深广得多呢，南礁和北洞各有一座「潮汐闸阀」堵住了退潮路。",
        "只要点亮各座岛的星灯，我就能在「星海航图」里划船接送你往返。先收下这枚铜纹匙和星露吧！",
      ],
      service: { kind: "gift_once", id: "otter_gift", label: "收下阿獭的铜纹匙与星露 (+1铜匙, +70HP)", reward: { key_copper: 1, hp: 70 } },
    },
    npc_mushroom: {
      title: "菌帽药师 · 茸茸",
      sprite: "npc_mushroom",
      lines: [
        "嘘——北边那两道林溪水太急啦！把散落在林地里的两块「符文琥珀石」分别推上苔藓机关板，古树干就会自己架成桥！",
        "我熬了提神的菌菇汤和工匠陶锤，用星尘币就能换哦！",
      ],
      service: {
        kind: "shop",
        items: [
          { id: "m_heal", label: "微光菌菇汤 (+180 HP)", cost: 35, effect: { hp: 180 } },
          { id: "m_atk",  label: "琥珀锋锐药剂 (+4 ATK)", cost: 50, effect: { atk: 4 } },
          { id: "m_def",  label: "苔衣护甲膏 (+4 DEF)", cost: 50, effect: { def: 4 } },
          { id: "m_ch",   label: "破壁陶锤 (+1 陶锤)", cost: 40, effect: { chisel: 1 } },
        ],
      },
    },
    npc_fox: {
      title: "日晷旅商 · 沙沙",
      sprite: "npc_fox",
      lines: [
        "沙漏在响呢！四座砂镇坊市被金沙运河隔开，扳动广场的「日晷转桥杆」可以同时切换中央与北侧的运河木桥方向。",
        "那些「双连击」鎏金甲虫很凶，多用微光壁垒和破甲星斩能省下大片血量！",
      ],
      service: {
        kind: "shop",
        items: [
          { id: "f_heal", label: "绿洲甘泉 (+280 HP)", cost: 45, effect: { hp: 280 } },
          { id: "f_atk",  label: "太阳砂轮 (+6 ATK)", cost: 65, effect: { atk: 6 } },
          { id: "f_k_az", label: "海晶匙 (+1 海晶匙)", cost: 55, effect: { key_azure: 1 } },
        ],
      },
    },
    npc_badger: {
      title: "吹璃匠 · 阿獾",
      sprite: "npc_badger",
      lines: [
        "呼——！锻窑南北被三道熔岩河拦住了！东西两翼各有一座冷却阀，穿过后北台还有主冷阀，全拉开才能直冲火山冠顶！",
        "来，把星尘递给我，我替你把罗盘刃和护甲再淬炼一轮！",
      ],
      service: {
        kind: "shop",
        items: [
          { id: "b_atk",  label: "琉璃淬刃 (+9 ATK)", cost: 75, effect: { atk: 9 } },
          { id: "b_def",  label: "黑曜锻甲 (+9 DEF)", cost: 75, effect: { def: 9 } },
          { id: "b_heal", label: "窑火蜜露 (+420 HP)", cost: 55, effect: { hp: 420 } },
        ],
      },
    },
    npc_tortoise: {
      title: "观星老龟 · 星翁",
      sprite: "npc_tortoise",
      lines: [
        "慢慢来，孩子。北边的滑冰场能把你送到东西两侧的「极光棱镜」，把两束光都折出来就能融开千年冰库。",
        "老朽一直在等候五岛散落的「星历残页」。找齐全部 5 张残页后回来找我，我会铸出「星历共鸣印」揭示莫瑞斯的真心。",
      ],
      service: { kind: "decode_pages", label: "解读已收集的星历残页" },
    },
  };

  root.LUMINA_WORLD = {
    TRAITS,
    SKILLS,
    WEAPONS,
    SHIELDS,
    BLESSINGS,
    STANCES,
    RELICS,
    ENEMIES,
    CHRONICLE_PAGES,
    MAPS,
    DIALOGUES,
  };
})(typeof window !== "undefined" ? window : globalThis);
