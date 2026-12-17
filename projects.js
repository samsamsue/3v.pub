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
    { id: "webapp", label: "Web 应用" },
    { id: "brand", label: "品牌官网" },
    { id: "tool", label: "效率工具" },
    { id: "lab", label: "交互实验" }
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
      cover: "assets/work-harbor.png",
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
      id: "forma-atelier",
      index: "02",
      title: "Forma Atelier",
      subtitle: "建筑与工业设计事务所数字展厅",
      category: "brand",
      categoryLabel: "品牌官网",
      year: "2026",
      role: "创意指导 · 交互开发",
      accent: "#FF5526",
      span: "tall",
      featured: true,
      cover: "assets/work-forma.jpg",
      liveUrl: "https://3v.pub/forma",
      repoUrl: "https://github.com",
      tags: ["Editorial Grid", "Smooth Scroll", "SVG Morph", "GSAP"],
      summary:
        "为先锋设计事务所打造的瑞士网格风格品牌官网。通过非对称画廊排版、柔和圆润的几何转场与极致克制的国际橙点缀，将建筑空间的静谧感与雕塑张力完整映射到数字屏幕之上。",
      highlights: [
        "基于黄金比例构建的响应式不对称网格，自动适配 4K 与移动端",
        "无缝页面过渡与图片惯性视差，全程保持轻盈克制的视觉节奏",
        "支持一键切换「画册阅读」与「极速索引」双浏览模式"
      ],
      metrics: [
        { label: "Lighthouse", value: "100" },
        { label: "停留时长", value: "+145%" },
        { label: "设计荣誉", value: "FWA / SOTD" }
      ]
    },
    {
      id: "node-grid",
      index: "03",
      title: "Monogrid Flow",
      subtitle: "可视化节点编排与自动化工作流画布",
      category: "tool",
      categoryLabel: "效率工具",
      year: "2025",
      role: "全栈开发 · UI 系统",
      accent: "#7CE8FF",
      span: "compact",
      featured: false,
      cover: "assets/work-grid.jpg",
      liveUrl: "https://3v.pub/monogrid",
      repoUrl: "https://github.com",
      tags: ["SVG Bezier", "CRDT Sync", "Dark UI", "Shortcuts"],
      summary:
        "面向开发者与独立创作者的轻量级节点画布。所有连线与节点卡片均采用同心圆角几何规范，提供丝滑的磁吸对齐、实时数据流脉冲可视化及命令行式的快速插槽检索。",
      highlights: [
        "无限画布缩放与智能小地图导航，支持百级节点流畅拖拽",
        "内建暗黑高对比度色彩系统，长时间专注编排不疲劳",
        "支持一键导出标准 JSON Schema 与 Webhook 实时调试面板"
      ],
      metrics: [
        { label: "活跃用户", value: "12K+" },
        { label: "节点上限", value: "1,000+" },
        { label: "快捷键数", value: "38 组" }
      ]
    },
    {
      id: "kinetic-orbit",
      index: "04",
      title: "Kinetic Ribbon",
      subtitle: "参数化胶囊丝带与动态字体实验场",
      category: "lab",
      categoryLabel: "交互实验",
      year: "2026",
      role: "创意编程 · 视觉实验",
      accent: "#D2FF4D",
      span: "wide-alt",
      featured: true,
      cover: "assets/work-kinetic.jpg",
      liveUrl: "https://3v.pub/kinetic",
      repoUrl: "https://github.com",
      tags: ["Generative Art", "Variable Font", "Math Curve", "SVG Export"],
      summary:
        "探索扁平图形与有机动势边界的在线视觉实验工具。用户可通过极简胶囊滑块实时调节曲率、密度与节奏相位，直接生成可用于海报与品牌主视觉的矢量动态丝带。",
      highlights: [
        "纯数学参数驱动的圆润跑道形（Stadium）阵列实时插值算法",
        "支持直接导出无损 SVG 矢量图与 4K 透明底 PNG",
        "结合鼠标速度场产生自然阻尼交互，每一次滑动都是独一无二的作品"
      ],
      metrics: [
        { label: "导出格式", value: "SVG / PNG" },
        { label: "算法依赖", value: "0 第三方库" },
        { label: "交互维度", value: "12 参数" }
      ]
    },
    {
      id: "tactile-rhythm",
      index: "05",
      title: "Pebble Matrix",
      subtitle: "原生实时交互矩阵 · 触觉律动微实验",
      category: "lab",
      categoryLabel: "交互实验",
      year: "2025",
      role: "独立创作 · 交互原型",
      accent: "#D2FF4D",
      span: "half",
      featured: false,
      cover: "",
      livePreview: "matrix",
      liveUrl: "https://3v.pub/pebble-matrix",
      repoUrl: "https://github.com",
      tags: ["Interactive DOM", "Spring Physics", "Micro-UI", "Pure CSS"],
      summary:
        "一组研究微交互触感与视觉反馈的在线实验室合集。不依赖重型 WebGL，仅用原生 CSS 变量与轻量级物理弹簧模型，即可实现极度温润、跟手的圆角矩阵响应效果。",
      highlights: [
        "直接在当前卡片上移动指针即可体验实时磁吸律动预览",
        "零重绘开销的 GPU 合成层动画，在移动端同样保持 120Hz 顺滑",
        "开源 16 组可直接复用的扁平圆润微交互代码片段"
      ],
      metrics: [
        { label: "刷新率", value: "120 Hz" },
        { label: "实验组件", value: "16 组" },
        { label: "开源协议", value: "MIT" }
      ]
    },
    {
      id: "mono-type-deck",
      index: "06",
      title: "Specimen 06",
      subtitle: "面向中文与等宽字体的网页排印校准工具",
      category: "tool",
      categoryLabel: "效率工具",
      year: "2025",
      role: "设计系统 · 工具开发",
      accent: "#F4F5F8",
      span: "half",
      featured: false,
      cover: "",
      livePreview: "specimen",
      liveUrl: "https://3v.pub/specimen",
      repoUrl: "https://github.com",
      tags: ["Typography", "Design Tokens", "Fluid Scale", "CSS Clamp"],
      summary:
        "专为中文混排网页设计的流体字阶与行高视觉校准器。实时对比不同字重、字距与圆角容器的视觉平衡度，一键生成生产级 CSS `clamp()` 排版变量表。",
      highlights: [
        "内置中英文混排基线对齐检测与阅读视宽参考线",
        "实时生成 CSS Custom Properties 与 Tailwind 主题配置",
        "极简无干扰暗黑界面，让注意力 100% 聚焦于字体比例本身"
      ],
      metrics: [
        { label: "预设比例", value: "8 套字阶" },
        { label: "一键导出", value: "CSS / JSON" },
        { label: "团队采用", value: "300+" }
      ]
    }
  ]
};
