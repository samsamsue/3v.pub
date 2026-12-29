# 沪教版（牛津上海版）一年级英语 2.5D 互动绘本 (`oxford-1a-25d`)

面向 **沪教版（牛津上海版）一年级英语（1A / 1B）** 的轻量化 2.5D 互动绘本练习网页应用，支持离线秒开与电脑 / 平板双端交互。

## 核心特性
- **4 层 2.5D 视差景深**：`Layer 1 (0.2)` 远景天空太阳飘云、`Layer 2 (0.5)` 中景山坡地标旋转风车与彩旗、`Layer 3 (1.0)` 核心词汇角色（含接触阴影与 2.8s 呼吸缩放）、`Layer 4 (1.6)` 前景 `blur(2.5px)` 虚化草丛/书桌边缘，支持鼠标与平板 `deviceorientation` 陀螺仪阻尼驱动。
- **零文字障碍 Q 弹交互**：点击任意词汇触发 `0.65s` `cubic-bezier(0.34, 1.56, 0.64, 1)` 挤压拉伸跳跃动画 + 点击坐标喷射 **18 颗**彩色星光/爱心粒子，支持一键隐藏词卡进入纯视觉/听觉沉浸模式。
- **零外部音频依赖**：基于浏览器原生 `Web Speech API` (`speechSynthesis` + `SpeechRecognition`) 与 `Web Audio API` 实时合成点击音、动物/物品拟声与胜利和弦。
- **6 大经典单元（1A + 1B 共 30 词）与 4 种玩法**：点读探索、听音找一找闯关、开口跟读打星、情景句型对话 + 贴纸收集册。
- **可选 3D 升级**：当 `public/assets/models/` 存在由 Hunyuan3D 2.0 导出的轻量化 `.glb`（≤ 3MB）并在 `manifest.json` 注册时自动挂载 Google `<model-viewer>`，否则自动降级为 `2.5D 独立图层 + 接触阴影`。

## 快速开发与构建
```bash
npm install
npm run dev       # 本地开发 http://localhost:5180
npm run build     # 打包静态产物至 ../works/oxford_english_25d/
```

## AI 资产重新生成（ComfyUI API Gateway）
支持通过 `.env` 或环境变量配置 `COMFY_API_BASE`（默认 `https://comfy.3v.pub/v1`）与可选 `COMFY_API_KEY`（绝不硬编码于前端）：
```bash
npm run assets:generate     # 调用 FLUX.1 Schnell 批量生成 2D 插画并自动 Python 去背对齐
npm run assets:matte        # 仅重新执行白底抠图与脚底对齐
npm run assets:3d           # 可选：尝试调用 Hunyuan3D 2.0 导出轻量化 .glb (<=3MB)
```
