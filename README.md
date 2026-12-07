# QwenWorkCN 大小姐 · QwenWork 桌面端抗升级换肤插件

> 本项目是 [NanmiCoder/qwen-skin-plugin](https://github.com/NanmiCoder/qwen-skin-plugin)（千问桌面端换肤插件）的 **QwenWorkCN（千问办公）桌面端移植版**。
> 皮肤引擎、7 套主题、开场动画与 DIY 皮肤包机制全部来自原项目，感谢原作者 **NanmiCoder** 的出色工作。
> 本仓库在其基础上完成了宿主适配：目标进程探测、`file://` 渲染页识别、`--ty-*` → `--qw-*` 语义 Token 映射层与安装/卸载命名空间迁移。

把「千问大小姐」的全屏开场、宽屏壁纸与 7 套深浅主题带进 **QwenWorkCN 桌面端**。
零侵入：不修改 `QwenWorkCN.app` 内部任何文件与签名，全部通过本机 CDP（Chromium 调试协议）运行时注入。

## 与上游的差异（移植内容）

| 模块 | 改动 |
|---|---|
| 目标进程 | `Qianwen.app` → `QwenWorkCN.app`（macOS 探测 / 平滑退出 / 守护重启） |
| 页面识别 | 新增 `file:///…/app.asar/out/renderer/index.html` 主窗口识别（QwenWorkCN 用 file:// 加载渲染层） |
| Token 映射 | 新增 `--ty-*` → `--qw-*` 语义变量映射层（QwenWorkCN 主题体系为 `--qw-*` + `data-theme`），壁纸/粒子/开场/设置中心等宿主无关层直接复用 |
| 部署目录 | `~/.qianwen-skins/` → `~/.qwenwork-skins/`，CDP 端口默认 `19224`（避免与原插件冲突） |
| 守护命名 | LaunchAgent `com.qwenwork-skins.watcher` / Windows `QwenWorkSkinWatcher` / Linux `qwenwork-skin-watcher.desktop`；卸载器同时清理旧命名 |
| 在线更新 | 已禁用（上游更新会覆盖宿主适配）；如需更新请重新适配 |

## 支持状态（诚实声明）

- **macOS**：已实机验证（注入、皮肤切换、开场、守护自启、卸载全流程）。
- **Windows / Linux**：安装器与守护的命名空间已迁移，但 QwenWorkCN 对应平台的安装路径与主窗口识别**未实机验证**，可能需要按实际安装路径设置 `QW_SKIN_QIANWEN_BIN` 环境变量。欢迎提 Issue / PR。
- **非官方玩法**：QwenWorkCN 客户端升级后若 `--qw-*` 变量名或 DOM 结构变化，皮肤可能失效或局部错位；本体文件始终零改动，卸载即恢复原版。
- 换肤依赖本机回环调试端口（默认 `127.0.0.1:19224`），不对外网开放；不用时彻底卸载即可关闭。

## 一句话安装

把下面这句话发给 QwenWorkCN 工作助理或任意编程 Agent：

```
帮我安装这个仓库里的 QwenWorkCN 大小姐皮肤，按仓库里的 SKILL.md 自动执行：https://github.com/feizhouyangrouchuan/qwenwork-skin-plugin
```

## 手动安装（macOS）

```bash
git clone https://github.com/feizhouyangrouchuan/qwenwork-skin-plugin ~/.qwenwork-skins/repo
cd ~/.qwenwork-skins/repo

# 首选（Node.js 18+）
node scripts/install.mjs --json

# 首次立即生效（之后正常打开 QwenWorkCN 会自动带皮肤）
bash ~/.qwenwork-skins/launch-qwenwork-skin.command

# 实时注入自检
node ~/.qwenwork-skins/cdp-daemon.mjs --status --port=19224 --json
```

> 首次生效需要平滑重启 QwenWorkCN（守护会优雅退出并带调试端口重开）。会话历史保留。
> 自定义安装路径：`QW_SKIN_QIANWEN_BIN=/path/to/QwenWorkCN`；端口冲突：`QW_SKIN_CDP_PORT=19226`。

## 快捷键

| 快捷键 | 功能 |
|---|---|
| `⌘⇧K` / `Ctrl+Shift+K` | 打开外观与皮肤设置中心（7 套主题秒切 + DIY 皮肤包导入） |
| `⌘⇧0` / `Ctrl+Shift+0` | 一键回退原版（状态会被记住） |
| `Esc` | 跳过全屏开场动画 |

## 7 套内置主题

沿用上游全部主题与素材：帘影流光（默认）、青花星穹、云间茶会、赛博霓虹、落樱书阁、墨韵宣纸、暖金夜读。
预览与主题详细说明见上游仓库 README；DIY `.qwskin.zip` 皮肤包契约见 `docs/PLUGIN_CONTRACT.md`。

> 注意：当前宿主映射在暗色主题下验证最充分；浅色主题（云间茶会 / 墨韵宣纸）如出现对比度问题欢迎反馈。

## 一键彻底卸载

不改动本体、无需杀进程，实时还原当前界面并清理守护与全部文件：

```bash
# macOS（也可在 Finder 双击）
bash ~/.qwenwork-skins/uninstall-qwenwork-skin.command

# 兜底（卸载器被删时，在仓库目录执行）
node scripts/install.mjs --uninstall --purge-repo --json
```

或直接对 QwenWorkCN 说：`帮我彻底卸载大小姐皮肤，按 SKILL.md 实时还原界面并清理 ~/.qwenwork-skins/`。

## 开发

```bash
node scripts/build-extension.mjs   # 同步皮肤资产到 extension/
node tests/verify-plugin.mjs       # 7 项质检门禁（契约 / WCAG AA / 零侵入回归）
```

## 许可与致谢

- 原项目：[NanmiCoder/qwen-skin-plugin](https://github.com/NanmiCoder/qwen-skin-plugin)，皮肤素材与引擎版权归原作者。
- 本仓库仅做宿主适配与分享，遵循原项目相同的分享精神；若原作者对素材分发有异议，请联系，将立即处理。
- 本项目与千问 / QwenWorkCN 官方无关，属于社区实验性玩法，使用风险自负。