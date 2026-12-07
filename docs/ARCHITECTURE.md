# 千问桌面端（Qianwen.app）皮肤插件架构与抗升级方案

> 本文档基于对本机 `/Applications/Qianwen.app`（v5.3.0.311）的实测结构分析，并吸收了 `claude-code-haha` 桌面端声明式皮肤系统（`themeSkinPackSpec.ts` / `customThemeRuntime.ts` / `ThemeVisualBackdrop.tsx`）的工程实践。

---

## 1. 千问桌面端底层结构实测发现

通过检查 `/Applications/Qianwen.app` 及 `~/Library/Application Support/Qianwen/`，确认其关键架构如下：

1. **内核**：定制 Chromium 144（`Qianwen Framework.framework`，支持标准 Chromium Profile / Extension 机制）+ Quantum Node Host（`cowork-agent-host.asar` / `qwen-light-apps.asar`）。
2. **前端渲染层**：
   - 日常对话与主界面根容器为 `html.qwen-root[data-html-entry="desktop"]`，通过 `data-theme="light|dark|auto"` 切换明暗模式。
   - **核心利好**：千问官方设计系统 `@ali/qianwen-theme` 在页面内暴露了 **137 个语义化 `--ty-*` CSS Custom Properties**，例如：
     - 背景层级：`--ty-background-base`、`--ty-background-pc-sidebar`、`--ty-background-area`、`--ty-background-card`、`--ty-background-answer-card`、`--ty-background-input`、`--ty-background-floating`、`--ty-background-menu`、`--ty-background-setting`、`--ty-background-user-query`
     - 按钮与强调色：`--ty-theme-primary`、`--ty-color-primary`、`--ty-background-button`、`--ty-background-button-hover`、`--ty-background-black-button`、`--ty-background-capsule`、`--ty-background-hover`、`--ty-background-option-on`
     - 文字与边框：`--ty-text-primary`、`--ty-text-secondary`、`--ty-text-caption`、`--ty-text-theme`、`--ty-text-on-inverse`、`--ty-line-border`、`--ty-line-capsule`、`--ty-line-heavier`、`--ty-line-theme`
     - 阴影：`--ty-shadow1` / `--ty-shadow2` / `--ty-shadow3`
3. **官方内部 Demo 的典型踩坑（反面教材）**：
   - 直接铺全屏高亮插画，不做**左侧阅读区渐变遮罩（Scrim）**与**面板毛玻璃通透度控制（`surfaceOpacity`）**，导致侧栏和输入框文字直接糊在人物脸上。
   - 未覆写 `--ty-*` 语义按钮/文字/高亮变量，导致视觉割裂。

---

## 2. 借鉴自 `claude-code-haha` 的成熟换肤范式

从开源项目 `NanmiCoder/claude-code-haha` 中提炼出 5 条最值得复用到千问皮肤插件的核心设计：

1. **声明式皮肤包契约（`.qwskin.zip` / `skin.json` + `assets/`）**：皮肤作者只需提供 `skin.json`（颜色 Token、壁纸配置、立绘挂件配置、开场动画配置）与本地 WebP/PNG 图片资产，无需手写易碎的 DOM CSS/JS。
2. **受控视觉槽位（Controlled Visual Slots）**：
   - `wallpaper`：`source`、`scope`（canvas / sidebar / both）、`opacity`、`blur`、`position` + 智能阅读保护遮罩 `scrim`
   - `mascot`：透明底立绘（`hero` / `corner` / `both`）、`opacity`、`scale`
   - `chrome`：`radiusStyle`（sharp / balanced / soft）、`surfaceOpacity`（0.72–0.96）
   - `intro`：开场动画样式、开关（`enabled`）、频次（`always` / `daily` / `off`）、时长与跳过键
   - `motion`：粒子微效与按钮交互动效等级（`rich` / `subtle` / `off`，并默认尊重 `prefers-reduced-motion`）
3. **自动派生色引擎**：只需维护约 16 个核心基准色，自动派生 RGB 三元组、半透明玻璃表面、悬停高亮、柔和边界与发光阴影。
4. **WCAG AA 对比度红线守卫**：导入或实时调参时自动计算文字与背景对比度（主文字 ≥ 7:1、次文字 ≥ 4.5:1、边框 ≥ 3:1），避免出现「好看但看不清字」的废皮。
5. **高优先级作用域隔离**：注入的 `<style id="qwen-skin-runtime">` 精准绑定 `html.qwen-root[data-qw-skin="<id>"]`，一键关闭或切回原版时零残留。

---

## 3. 抗后续版本升级的三层防线（如何尽量避免升级失效）

| 防线层级 | 常见脆弱做法（❌ 禁止） | 抗升级架构做法（✅ 采用） |
|---|---|---|
| **1. 挂载层（不碰 `.app` 内部）** | 直接魔改 `/Applications/Qianwen.app` 内的 `resources.pak` / `app.asar` / `pars_data`（每次自动更新必被覆盖，且破坏 macOS 代码签名） | **App 外部加载**：利用千问内建 Chromium 扩展能力（MV3 Extension）+ 用户目录 `~/.qianwen-skins/` 存放皮肤包与用户偏好。App 升级不会清空用户皮肤目录；桌面端由用户级自动换肤守护（LaunchAgent / HKCU Run / XDG autostart）在每次正常启动时自动重挂，用户在设置里关闭皮肤后守护保持静默。 |
| **2. 样式层（零 Hash 依赖）** | 针对 webpack CSS Module 随机类名写选择器（如 `.panel-_BNGIL`、`.shimmer-JGM7eN`，发版即失效） | **语义 Token 优先**：90% 换肤效果仅通过覆写 `@ali/qianwen-theme` 的稳定语义变量 `--ty-*` 完成；背景/立绘/开场动画采用独立的非侵入式底层/顶层 Portal 容器挂载，不侵入业务组件 DOM 树。 |
| **3. 控制层（自愈设置入口 + 安全熔断）** | 硬编码把换肤面板插进某个深层设置弹窗索引节点，设置页一改版就打不开换肤功能 | **双入口自愈机制**：① MutationObserver 按语义文本/ARIA 角色将「外观与皮肤」选项卡自然融入千问原生「设置」面板；② 同时保留轻量快捷键（`⌘⇧K`）与左下角隐蔽调色板徽标作为兜底入口；③ 内置安全模式开关（`?qw-skin=off` 或快捷键一键回退原版），确保极端改版下绝不白屏或遮挡操作。 |

---

## 4. 「千问大小姐」数字资产生图与配色方法论

为了让每一套皮肤既有极高二次元完成度，又满足桌面端长时间工作的清晰度，采用 **「角色一致性锚定 + 桌面构图留白 + 资产分层」** 三步法：

1. **角色锚定（防跑脸/防 OOC）**：以官方原画（正比立绘 + 高清半身 + 电影特写）作为双参考图输入，严格锁死核心识别锚点：薰衣草蓝紫长发 + 左侧麻花辫蝴蝶结、深靛蓝倾斜贝雷帽（含千问白蓝徽章与蓝钻流苏）、新中式蓝白金盘扣宽袖礼服，严守雅致美观、零擦边底线。
2. **桌面工作台专属构图法则**：16:9 宽幅构图中，**人物优雅置于右侧 35%–42% 视觉焦点区**并微向中心回眸；**左侧 55%–60% 刻意保留干净低噪的大气氛围留白**（星夜/云雾/暗城 bokeh/暮霞/宣纸），专供千问侧边栏与主对话输入区承载文字。
3. **透明立绘挂件层**：对 Q 版立绘与正比全身立绘进行边缘羽化抠图（RGBA 透明 PNG），用于左下角头像、右下角呼吸陪伴挂件、开场动画主角及加载态交互彩蛋。
4. **从画作反推配色 Token**：从每套壁纸的暗部/亮部/主发色/饰品高光中提取 1 个主基调 + 1–2 个锐利强调色，再经 WCAG AA 对比度校准生成完整 `--ty-*` 映射表。

---

## 5. 后续拓展多套皮肤的目录规划（GitHub 开源友好）

选定首套主打皮肤并落地插件后，仓库将采用如下结构，方便在视频中演示「把 GitHub 链接发给千问，一键装上大小姐皮肤」：

```text
qwen-skin-plugin/
├── extension/                 # Chromium MV3 换肤插件（Token 引擎 + 视觉槽位 + 开场动画 + 设置面板）
├── skins/                     # 声明式多皮肤包目录（每套一个文件夹 / .qwskin.zip）
│   ├── 01-porcelain-starlight/
│   ├── 02-cloud-milktea/
│   ├── 03-neon-cyber/
│   ├── 04-sakura-twilight/
│   └── 05-ink-jade/
├── cli/                       # 一键安装 / 升级自愈脚本 + Qwen Skill 引导指令
├── preview/                   # 本地交互式皮肤选型与调参工作室（当前阶段交付）
└── docs/
    └── ARCHITECTURE.md        # 本文档
```
