/**
 * 3v.pub 作品集配置文件
 * ---------------------------------------------------------
 * 只需修改此文件即可快速替换个人信息、社交链接与网页作品列表。
 * 提示：
 *   - cover: 填入本地图片路径（如 "assets/my-work.png"）或在线图片 URL
 *   - livePreview: 可选，内建动态交互预览类型 ("wave" | "type")；填入 cover 时优先显示 cover 图片
 *   - span: 画廊视图下的非对称卡片尺寸 ("wide" | "tall" | "half" | "wide-alt" | "compact")
 */

window.PORTFOLIO_CONFIG = {
  site: {
    brand: "3v.pub",
    owner: "3V Studio",
    tagline: "独立网页设计 & 前端交互实验室",
    statusText: "接受新项目合作",
    email: "hello@3v.pub",
    location: "Shanghai / Remote",
    year: "2026",
    socials: [
      { label: "GitHub", url: "https://github.com", handle: "@3v-pub" },
      { label: "X / Twitter", url: "https://x.com", handle: "@3v_pub" },
      { label: "即刻", url: "https://web.okjike.com", handle: "3v.pub" },
      { label: "Dribbble", url: "https://dribbble.com", handle: "3vpub" }
    ]
  },

  categories: [
    { id: "all", label: "全部作品" },
    { id: "userscript", label: "油猴脚本" },
    { id: "lab", label: "交互实验" },
    { id: "tool", label: "效率工具" }
  ],

  projects: [
    {
      id: "harbor-diorama-3d",
      index: "01",
      title: "晴雨渔港 · 3D 微缩景观",
      subtitle: "纯单页 Three.js 实时渲染的日系动画风 3D 渔港生态箱",
      category: "lab",
      categoryLabel: "交互实验",
      year: "2026",
      role: "3D 场景构建 · 着色器与交互",
      accent: "#E95A35",
      span: "wide",
      featured: true,
      cover: "assets/work-harbor.jpg",
      liveUrl: "works/harbor_diorama_3d.html",
      repoUrl: "",
      tags: ["Three.js", "WebGL", "3D Diorama", "Single HTML"],
      summary:
        "完全由单文件 HTML + Three.js 程序化构建的精致 3D 微缩渔港。画面融合海面波纹、透明水下剖面、红白条纹灯塔、防波堤消波块、渔船码头与山坡村落，支持 360° 自由拖拽缩放、7 组预设电影镜头以及晴雨 / 黄昏 / 夜港三种氛围实时切换。",
      highlights: [
        "内置 7 组平滑运镜视角（默认等距、水波近景、灯塔防波堤、渔船码头、水下剖面、山坡村落、背面全景）",
        "支持太阳雨、丁达尔体积光、盘旋海鸥与自动旋转独立开关，并可一键切换晴雨、黄昏、夜港三套光影情绪",
        "零外部模型文件依赖，单页原生代码程序化生成全部几何体、水体透明折射与动态生态细节"
      ],
      metrics: [
        { label: "预设镜头", value: "7 组" },
        { label: "光影氛围", value: "3 种" },
        { label: "单页代码", value: "2.8K 行" }
      ]
    },
    {
      id: "wecom-forum-theme",
      index: "02",
      title: "企业微信 5.x 论坛主题",
      subtitle: "将 Linux.do、V2EX、掘金与知乎重构为企业微信 5.x 桌面端风格",
      category: "userscript",
      categoryLabel: "油猴脚本",
      year: "2026",
      role: "独立作者 · 主题样式架构",
      accent: "#3B82F6",
      span: "tall",
      featured: true,
      cover: "assets/work-wecom.jpg",
      coverPosition: "22% center",
      platforms: [
        { id: "linuxdo", label: "Linux.do" },
        { id: "v2ex", label: "V2EX" },
        { id: "juejin", label: "掘金" },
        { id: "zhihu", label: "知乎" }
      ],
      liveUrl: "https://greasyfork.org/zh-CN/scripts/595716-linux-do-v2ex-%E4%BC%81%E4%B8%9A%E5%BE%AE%E4%BF%A1%E4%B8%BB%E9%A2%98",
      liveLabel: "前往 GreasyFork 主页",
      repoUrl: "https://update.greasyfork.org/scripts/595716/Linuxdo%20%20V2EX%20%E4%BC%81%E4%B8%9A%E5%BE%AE%E4%BF%A1%E4%B8%BB%E9%A2%98.user.js",
      repoLabel: "直接安装 / 查看 .user.js",
      tags: ["Tampermonkey", "Linux.do", "V2EX", "掘金 · 知乎"],
      summary:
        "面向中文开发者社区的沉浸式油猴主题脚本。一键将 Linux.do、V2EX、掘金与知乎界面重塑为企业微信 5.x 桌面端视觉风格，完整支持浅色、深色与跟随系统三种外观模式，同时原汁原味保留各站点原有交互功能。",
      highlights: [
        "一套脚本同时适配 Linux.do、V2EX、掘金、知乎四大高频技术社区，视觉高度统一",
        "支持浅色 / 深色 / 跟随系统主题无缝切换，兼顾摸鱼伪装度与长文阅读舒适度",
        "持续高频迭代至 v0.8.117，非侵入式 DOM 适配，完整保留原站发帖、点赞与快捷键交互"
      ],
      metrics: [
        { label: "适配站点", value: "4 大社区" },
        { label: "当前版本", value: "v0.8.117" },
        { label: "累计安装", value: "227+" }
      ]
    },
    {
      id: "cyberpower-hud",
      index: "03",
      title: "CyberPower-HUD",
      subtitle: "极客科幻风 Linux 主机实时功耗与峰谷电费监测仪表盘",
      category: "tool",
      categoryLabel: "开源工具",
      year: "2026",
      role: "独立作者 · 全栈与 Canvas 仪表",
      accent: "#38E8FF",
      span: "compact",
      featured: true,
      cover: "assets/work-cyberpower.jpg",
      liveUrl: "https://github.com/samsamsue/CyberPower-HUD",
      liveLabel: "前往 GitHub 仓库",
      repoUrl: "",
      tags: ["Python Stdlib", "Intel RAPL", "Canvas 60FPS", "SSE"],
      summary:
        "零外部依赖的轻量级主机硬件功耗与电费分析系统。后端纯 Python 3 标准库直读 Linux Intel RAPL 硬件能耗寄存器并以 SSE 毫秒级推送，前端通过 60FPS Canvas 反应堆核心仪表、双通道荧光示波器与 24 小时峰谷时段星轨，直观呈现实时功耗与月末账单预测。",
      highlights: [
        "60FPS Canvas 方舟反应堆核心仪表 + 双通道实时荧光示波器，支持 24H 峰谷分时电价（TOU）星轨与月末账单预测",
        "支持 Web 端实时热调线性拟合参数、采样频率与月度预算告警，配置自动持久化至 SQLite WAL",
        "后端纯 Python 标准库零 pip 依赖、前端离线内置 ECharts，常驻内存仅约 11 MB、CPU 占用低于 0.1%"
      ],
      metrics: [
        { label: "常驻内存", value: "11 MB" },
        { label: "外部依赖", value: "0 包" },
        { label: "仪表帧率", value: "60 FPS" }
      ]
    },
    {
      id: "amayadori-mart-3d",
      index: "04",
      title: "雨宿便利店 · 3D 雨夜街角",
      subtitle: "带实时雨地镜面反射与柔光泛晕的日式 24H 便利店 3D 微缩场景",
      category: "lab",
      categoryLabel: "交互实验",
      year: "2026",
      role: "3D 场景构建 · 反射与后期光影",
      accent: "#E58336",
      span: "wide-alt",
      featured: true,
      cover: "assets/work-amayadori.jpg",
      liveUrl: "works/amayadori_mart_3d.html",
      liveLabel: "进入 3D 雨夜街角",
      repoUrl: "",
      tags: ["Three.js", "Planar Reflector", "UnrealBloom", "GLSL Ripple"],
      summary:
        "以雨夜日式街角为灵感的纯单页 Three.js 3D 微缩作品。完整搭建了「あまやどりマート」24H 便利店精装货架与关东煮柜台、隔壁「喫茶 雨音」红灯笼小巷、路口电线杆路牌与双台发光贩卖机，并结合实时平面反射（Reflector）、雨洼涟漪着色器与柔和泛光后期，呈现温润细腻的动画电影级雨夜氛围。",
      highlights: [
        "实时湿滑柏油路镜面倒影 + GLSL 动态雨滴涟漪 + 柔和 ACES 色调映射与可控泛光（Bloom）",
        "便利店内部精装全透明展示：杂志架、冷柜饮品、双排货架、热气袅袅的关东煮与呼吸感自动门",
        "内置 7 组电影感视角切换与雨夜 / 薄暮 / 深夜三种氛围，单文件零外部模型资源直出"
      ],
      metrics: [
        { label: "预设镜头", value: "7 组" },
        { label: "雨夜氛围", value: "3 种" },
        { label: "渲染管线", value: "Reflector+Bloom" }
      ]
    },
    {
      id: "adventure-island-3d",
      index: "05",
      title: "3D 冒险岛 · 暗黑微缩",
      subtitle: "致敬红白机经典《高桥名人之冒险岛》的 2.5D 圆润微缩闯关游戏",
      category: "lab",
      categoryLabel: "3D 游戏",
      year: "2026",
      role: "游戏引擎 · 3D 场景与 8-bit 合成",
      accent: "#D2FF4D",
      span: "half",
      featured: true,
      cover: "assets/work-adventure.jpg",
      liveUrl: "works/adventure_island_3d.html",
      liveLabel: "立即开始游玩",
      repoUrl: "",
      tags: ["Three.js", "WebAudio 8-bit", "Platformer", "3 Stages"],
      summary:
        "以暗黑点阵微缩手办美学重塑老式小霸王《冒险岛》。采用圆角浮空 3D 岛块、透明发光海面与暖光图腾火把构建椰林海岸、暮色断崖与熔岩遗迹三大主题关卡，原汁原味还原体力衰减、吃发光水果续命、砸斑点恐龙蛋获取抛物线石斧 / 高速滑板 / 无敌精灵等核心机制，并支持一键切换夜岛与热带白天。",
      highlights: [
        "经典 3 关闯关（1-1 椰林海岸 → 1-2 暮色断崖 → 1-3 熔岩遗迹），包含移动平台、弹簧跳板、中继红旗与终点石碑",
        "完整还原红白机灵魂手感：体力槽持续衰减、石斧抛物线打怪、滑板高速冲刺并抵挡一次撞击、绊脚石与篝火",
        "纯 WebAudio 代码实时合成 8-bit 芯片音效与热带 BGM，零外部模型与音频依赖，兼容键鼠与触控手柄"
      ],
      metrics: [
        { label: "主题关卡", value: "3 大关" },
        { label: "核心道具", value: "斧/板/盾" },
        { label: "音频方案", value: "8-bit 合成" }
      ]
    },
    {
      id: "adventure-island-25d",
      index: "06",
      title: "黏土冒险岛 2.5D · 微缩群岛",
      subtitle: "纯 2D Canvas 驱动的全套黏土手办质感多帧 PNG 横版冒险岛",
      category: "lab",
      categoryLabel: "2.5D 游戏",
      year: "2026",
      role: "2.5D 引擎 · 多帧黏土精灵与音效",
      accent: "#FF8A50",
      span: "half",
      featured: true,
      cover: "assets/work-adventure-25d.jpg",
      liveUrl: "works/adventure_island_25d.html",
      liveLabel: "立即开始游玩",
      repoUrl: "",
      tags: ["HTML5 Canvas", "Clay Sprite Sheets", "WebAudio 8-bit", "3 Stages"],
      summary:
        "零 3D 引擎依赖的纯 2D Canvas 黏土微缩横版闯关游戏。内置 24 张无缝黏土海岸/悬崖/远山环境贴图与 15 组多帧 PNG 逐帧精灵表，构建 1-1 椰林海岸、1-2 暮色断崖与 1-3 熔岩遗迹三大主题关卡；还原香蕉菠萝续体力、砸恐龙蛋拿石斧与滑板、长按高跳与 8-bit 合成 BGM，并完整兼容移动端触控手柄。",
      highlights: [
        "15 组手作黏土质感多帧 PNG 逐帧动画（待机/奔跑/跳跃/掷斧/滑板、蜗牛/螃蟹/毒蛇、摇曳椰树与火把）",
        "3 大主题视差群岛关卡（碧海远山、日落木桥、火山高台），带无缝海浪层、云海视差与进度中继旗",
        "纯前端零外部 CDN 依赖：HTML5 2D Canvas 60FPS 渲染 + WebAudio 实时 8-bit 芯片音效与触控手柄"
      ],
      metrics: [
        { label: "主题关卡", value: "3 大关" },
        { label: "精灵动画", value: "15 组" },
        { label: "渲染引擎", value: "Pure 2D" }
      ]
    },
    {
      id: "lumina-tactics",
      index: "07",
      title: "浮屿星途 · 陶偶秘境",
      subtitle: "零 Three.js 的原创无缝黏土微缩箱庭 2.5D 策略 RPG（6 岛 · 6 阶神兵 · 12 祝福构筑）",
      category: "lab",
      categoryLabel: "策略 RPG",
      year: "2026",
      role: "原创世界观 · 无缝箱庭与策略引擎",
      accent: "#5CE1E6",
      span: "wide",
      featured: true,
      cover: "assets/work-lumina-tactics.jpg",
      liveUrl: "works/lumina_tactics.html",
      liveLabel: "立即开启星海冒险",
      repoUrl: "",
      tags: ["HTML5 Canvas", "多帧黏土 PNG", "WebAudio BGM", "策略 RPG"],
      summary:
        "以微缩黏土手办箱庭美学打造的 100% 原创策略角色扮演游戏。彻底打破传统魔塔的方格棋盘感与乏味数值堆叠：采用 6 张无缝烘焙 24×24 立体生态浮岛、圆形提灯迷雾、自由 8 向/360° 摇杆跑图与多回合战斗演出，融合 6 阶神兵防具质变、12 种星辉三选一祝福、机关削弱守岛 Boss、递增强化祭坛、血契风险博弈、120 步时光怀表回溯与双难度双结局，完整支持自动存档及 JSON / 校验码跨端导入导出。",
      highlights: [
        "6 座机关迥异的无缝 24×24 黏土浮岛（潮汐退水、推石架桥、日晷转桥、冷却岩浆、滑冰棱镜、星轨跃迁），破解机关更会直接削弱守岛 Boss",
        "6 阶神兵防具质变 + 12 种星辉三选一祝福 + 递增祈愿坛与血契博弈 + 120 步时光回溯与无伤速杀，兼顾构筑爽感与硬核精算",
        "零 Three.js，纯 2D Canvas 驱动 56 组原创多帧黏土 PNG 精灵表与 8 套程序化多生态 WebAudio 循环 BGM，全端兼容 PC 与手机"
      ],
      metrics: [
        { label: "生态浮岛", value: "6 大岛" },
        { label: "神兵祝福", value: "12 装 / 12 祝" },
        { label: "多帧精灵", value: "56 组" }
      ]
    },
    {
      id: "xin-zhengtu-25d",
      index: "08",
      title: "新·征途 2.5D · 九州烽烟",
      subtitle: "PixiJS v8 打造的暗黑鎏金单机拟真 MMO 刷宝 ARPG（五职业 · 15星 · 模拟国战）",
      category: "lab",
      categoryLabel: "2.5D ARPG",
      year: "2026",
      role: "全栈游戏架构 · 2.5D 引擎与手绘管线",
      accent: "#D4AF37",
      span: "wide",
      featured: true,
      cover: "assets/work-xin-zhengtu.jpg",
      liveUrl: "works/xin_zhengtu/index.html",
      liveLabel: "立即开启九州征途",
      repoUrl: "",
      tags: ["PixiJS v8", "2.5D Isometric", "True-Alpha Sprites", "IndexedDB A/B"],
      summary:
        "致敬并全面超越经典 2.5D 端游的 HTML5 单机刷宝 ARPG。采用 PixiJS v8 WebGL 硬件加速与 React 暗黑鎏金极简叠层 UI，完整落地武术/射术/法术/召唤/仙术五大职业自由双修、12 槽位装备与五行相生灵魂锁链、15 星砸星法阵外显、赤炎麒麟三阶进化与战马骑战、五幕 Lv.1~200+ 主线剧情与 6 大无缝写实地貌，并内置拟真红名 PK AI、AI 佣兵团、单机百人同屏模拟国战、100 层镇妖通天塔、押镖刺探、远古龙穴 SSS 翻牌以及 IndexedDB A/B 防损跨端存档。",
      highlights: [
        "10 组真 Alpha 透明通道手绘多帧序列帧（主角/战马/麒麟/林清霜/精英/BOSS）+ 无缝写实青石板与秋泥地貌，搭配顿帧、震屏、刀光拖尾与冲天爆装光柱",
        "完整单机拟真 MMO 玩法闭环：模拟国战王城争夺战（含呼叫援军/集中突击指挥技）、100 层通天塔、品质刷新押镖刺探、远古龙穴四重地牢翻牌与随机江湖奇遇",
        "PC 键鼠与手机横屏动态浮动摇杆/扇形技能盘原生双端自适应，支持 60 秒静默存档、A/B 防损回滚及 .zt25d 文件 / 跨端存档码秒传互通"
      ],
      metrics: [
        { label: "核心职业", value: "5 系双修" },
        { label: "世界地貌", value: "6 大地图" },
        { label: "端到端存档", value: "A/B 防损" }
      ]
    },
    {
      id: "fumo-clay-h5",
      index: "09",
      title: "伏魔记 · 2.5D 粘土微缩复刻",
      subtitle: "致敬经典 BBK 步步高 RPG · PixiJS v8 全栈复刻 2.5D 手工软陶定格仙侠冒险",
      category: "lab",
      categoryLabel: "2.5D RPG",
      year: "2026",
      role: "经典 RPG 复刻 · ComfyUI 粘土美术管线",
      accent: "#E1653C",
      span: "wide",
      featured: true,
      cover: "assets/work-fumo-ji.jpg",
      liveUrl: "works/fumo_ji/index.html",
      liveLabel: "立即开启伏魔之旅",
      repoUrl: "",
      tags: ["PixiJS v8", "2.5D Claymation", "ComfyUI Pipeline", "IndexedDB"],
      summary:
        "完整复刻经典 BBK 步步高《伏魔记》核心剧情、地图迷宫与回合制战斗，全量采用 2.5D 手工软陶粘土微缩景观视觉语言呈现。67 项场景切片、多帧精灵图集、怪物首领、道具装备与头像均由 ComfyUI 自动化管线批量生成、去背景并严格脚底对齐，搭配实时 Y-sort 遮挡、受击闪白/震屏/顿帧粒子演出、羊皮纸迷雾小地图与 IndexedDB 多槽位跨端存档。",
      highlights: [
        "完整 5 张 2.5D 粘土微缩地图（清风村、青石竹林古道、伏魔洞一层机关迷宫、伏魔洞二层镇洞石魔与符文封印门、伏魔殿冥煞魔君终极决战）",
        "19 组多帧定格粘土精灵图集（柳清风/袁萍萍/玄真各 43 帧、7 种洞窟妖魔与 2 大 Boss、动态宝箱/暖灯/暗紫封印石门），严守左上方 45° 暖光照与统一脚底接触阴影",
        "经典回合制战斗 + 自动战斗 + 5 部位神兵装备 + 客栈药铺铁匠铺 + WebAudio 古风五声配乐 + IndexedDB 存档及 JSON 备份，PC 键鼠寻路与手机横屏虚拟摇杆双端无缝游玩"
      ],
      metrics: [
        { label: "粘土资产", value: "67 项全生成" },
        { label: "精灵图集", value: "19 组多帧" },
        { label: "关卡迷宫", value: "5 大场景" }
      ]
    },
    {
      id: "oxford-1a-25d",
      index: "10",
      title: "沪教版一年级英语 1A · 3D 阳光动画绘本",
      subtitle: "2024 新课标沪教版 1A 全 6 单元 · Wan 2.2 14B 动态绘本 · 《奶奶的魔法锅》交互剧场 · 句型积木与律动歌谣",
      category: "lab",
      categoryLabel: "互动教育",
      year: "2026",
      role: "3D 绘本架构 · FLUX & Wan 2.2 14B AI 视听管线",
      accent: "#FF7A2F",
      span: "wide",
      featured: true,
      cover: "assets/work-oxford-english.jpg",
      liveUrl: "works/oxford_english_25d/index.html",
      liveLabel: "进入 3D 阳光绘本",
      repoUrl: "",
      tags: ["FLUX.1 Schnell", "Wan 2.2 14B I2V", "多角色神经语音", "2024 沪教 1A"],
      summary:
        "打破传统学习机机械点读的 3D 阳光动画英语启蒙网页应用，100% 同步 2024 新课标沪教版一年级上册（1A）全部 6 个单元（Unit 1 What is your family like? 至 Unit 6 What colours can you see?）。采用统一皮克斯质感 3D 阳光大场景与 Wan 2.2 14B 双专家图生视频，内置《奶奶的魔法锅》5 幕交互施法剧场、119 条 5 角色真人神经语音、彩色句型魔法积木、Web Audio 律动拍手歌谣与艾宾浩斯记忆花园，纯本地零外链，PC 与手机双端秒开。",
      highlights: [
        "10 张 FLUX 统一 3D 阳光绘本实景 + Wan 2.2 14B 双专家 4:3 高清动态视频，零贴纸抠图感、PC 与手机端像素级热点对齐",
        "深度还原 Unit 1 课本《Grandma's Magic Pot》5 幕互动剧情（念咒 Cook, pot! 触发热气升腾动画、连点 3 下 Stop 止锅）+ He's/She's 专练与句型魔法积木",
        "119 条本地多角色神经语音（爷爷/奶奶/爸爸/妈妈/孩子 5 种音色）+ Web Audio 律动鼓点与艾宾浩斯薄弱词追踪，零外链离线流畅体验"
      ],
      metrics: [
        { label: "新课标 1A", value: "全 6 单元" },
        { label: "真人神经语音", value: "119 条" },
        { label: "AI 视频引擎", value: "Wan 2.2 14B" }
      ]
    }
  ]
};
