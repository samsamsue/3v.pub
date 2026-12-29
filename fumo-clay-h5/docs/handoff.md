# 《伏魔记》2.5D 粘土风 HTML5 复刻版 — 交付与进度文档 (`handoff.md`)

## 1. 工程与部署概览
- **源码工程**：`fumo-clay-h5/`（TypeScript + Vite 6 + PixiJS v8 + React 18 + Tailwind CSS v4 + Dexie IndexedDB）
- **静态构建产物**：`works/fumo_ji/`（已自动打包，可直接静态部署并通过 `3v.pub` 主站作品集访问）
- **本地运行**：
  - 开发模式：`cd fumo-clay-h5 && npm run dev`（端口 `5179`）
  - 生产构建：`cd fumo-clay-h5 && npm run build`
  - 核心逻辑单测：`cd fumo-clay-h5 && npm run test:core`

## 2. 美术管线与已确认资产（100% ComfyUI 生成）
- **生图接口**：`COMFY_API_BASE=https://comfy.3v.pub/v1`（自动识别原生 ComfyUI `/prompt` + `flux1-schnell-fp8.safetensors` 与 OpenAI 兼容协议，支持 `.env` 配置，前端零硬编码密钥）
- **自动化脚本**：
  - `scripts/asset-manifest.ts`：全量 67 项 2.5D 粘土风资产提示词与参数清单
  - `scripts/generate-assets.ts`：支持 `--mode=preview`（门禁预览）、`--mode=all`（全量缓存跑批）、`--only=<id> --force`
  - `scripts/pack-sprites.ts` + `scripts/matte_and_pack.py`：自动抠图去白边/绿边、无缝地砖融合、脚底基准线对齐（`y = frameH - 8`）、多帧精灵图集 PNG + PixiJS JSON 打包、并生成 `public/preview.html`
- **已确认交付资产**：
  - 场景与战斗舞台：`village_ground` / `wild_ground` / `cave_ground` / `boss_ground` + `battle_bg_wild` / `battle_bg_cave` / `battle_bg_boss` + 11 种透明 Z-sort 建筑/竹林/石桥/洞口/符文石柱切片
  - 角色与伙伴图集（各 43 帧：`idle 6 / walk_down 8 / walk_up 8 / attack 6 / cast 6 / hit 4 / victory 4 / ko 1`）：`hero_liu`（柳清风）、`hero_yuan`（袁萍萍）、`hero_xuan`（玄真道长）
  - NPC 图集（各 6 帧）：`npc_elder`、`npc_merchant`、`npc_innkeeper`、`npc_villager`
  - 常规怪物图集（各 15 帧：`idle 6 / attack 6 / hit 3`）：`mon_imp`、`mon_wolf`、`mon_snake`、`mon_bat`、`mon_golem`、`mon_ghost`、`mon_skeleton`
  - Boss 图集（各 17 帧：`idle 6 / attack 8 / hit 3`）：`boss_golem_king`（镇洞石魔）、`boss_demon_lord`（冥煞魔君）
  - 动态场景物件：`prop_chest`（4 帧开启动画）、`prop_lantern`（4 帧暖灯呼吸）、`prop_seal_gate`（4 帧暗紫符文封印石门）
  - 道具/装备图标 11 件、粘土角色头像 5 张、UI 快捷按钮图标 4 枚、标题全景封面 `title_cover.png`

## 3. 已完整复刻的核心玩法
- **5 张完整地图与多层迷宫**：清风村 -> 青石竹林古道 -> 伏魔洞一层（机关石碑解谜）-> 伏魔洞二层（镇洞石魔中 Boss + 镇魔古玉破封暗紫石门）-> 伏魔殿祭坛（冥煞魔君终极决战与真结局）
- **独立 DOM/SVG 粘土风 HUD**：左下队伍头像/血蓝条/等级/异常角标、右下四快捷图标（战备/法术/道具/系统，支持 `1/2/3/4` 与 `ESC`）、右上羊皮纸迷雾小地图与主线提示、居中复古卷轴打字机对话框
- **回合制战斗**：敏捷出手排序、暴击、闪避、属性克制（火/冰/雷/正气/暗）、中毒/眩晕/攻防增益、自动战斗、受击闪白/震屏/顿帧/粒子特效/弹跳伤害字与升级结算
- **成长、商店与存档**：5 部位装备系统、药铺/客栈全恢复/铁匠铺买卖、IndexedDB 自动存档 + 4 手动槽位 + JSON 导入导出、PC 键鼠寻路与移动端虚拟摇杆 + 横屏引导
