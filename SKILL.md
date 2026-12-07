---
name: qwenwork-skin-installer
description: 为 QwenWorkCN（千问办公）桌面端一键安装「大小姐」抗升级换肤插件（上游 NanmiCoder/qwen-skin-plugin 的 QwenWorkCN 移植版；内置 7 套深浅主题 + 零侵入 CDP 注入 + 全屏开场动画 + Shadow DOM 设置中心 + DIY .qwskin.zip 导入导出）。当用户把本仓库链接发给 QwenWorkCN 或任意 AI Agent 要求「安装 QwenWork 皮肤 / 大小姐皮肤」时触发执行。macOS 已实机验证；Windows / Linux 未实机验证。
---

# QwenWorkCN / AI Agent 自动安装指令

当用户把本仓库地址发给你并说「帮我装上这个大小姐皮肤」时，请按以下步骤执行。本方案采用**零侵入 Chromium CDP 运行时注入**（不修改 `QwenWorkCN.app` 内部任何文件与签名）。

> **宿主边界**：本移植版只服务 **QwenWorkCN 桌面端**。若用户想给原版千问桌面端（Qianwen.app）换肤，请改用上游仓库 https://github.com/NanmiCoder/qwen-skin-plugin ，两者部署目录与端口互不冲突。

## Step 1：获取仓库代码

- `git clone https://github.com/feizhouyangrouchuan/qwenwork-skin-plugin ~/.qwenwork-skins/repo`（已存在则 `git -C ~/.qwenwork-skins/repo pull --ff-only`）
- 无 git 时下载仓库 ZIP 解压，将**内层目录内容**放至 `~/.qwenwork-skins/repo`（确保 `scripts/install.mjs` 直接存在，零 npm 依赖）。

## Step 2：运行零依赖安装器

在 `~/.qwenwork-skins/repo` 执行（需 Node.js 18+）：

```bash
node scripts/install.mjs --json
```

备选：`python3 scripts/install.py --json`（Windows 亦可 `powershell -ExecutionPolicy Bypass -File scripts\install.ps1 -Json`）。

安装器会部署 `~/.qwenwork-skins/extension/`、`cdp-daemon.mjs`、一键启动器 `launch-qwenwork-skin.command`，并注册自动换肤守护（macOS LaunchAgent `com.qwenwork-skins.watcher`）。之后正常打开 QwenWorkCN 即自动带皮肤。不需要守护时加 `--no-autostart`。

## Step 3：启用并自检（重启须知）

- 首次生效需要**平滑重启 QwenWorkCN**（优雅退出 → 带调试端口重开，会话历史保留）。
- **若当前对话就运行在 QwenWorkCN 里**：先向用户完整回报安装结果并**明确请求重启授权**，说明「本对话执行会中断，重开后发一条消息即可继续验证」；获得同意后才执行启动器。不要未经授权强杀自身宿主进程。
- 启动器：`bash ~/.qwenwork-skins/launch-qwenwork-skin.command`
- 自检：`node ~/.qwenwork-skins/cdp-daemon.mjs --status --port=19224 --json`
  仅当 `"ok": true` 且 `pages` 中出现 `injected: true` 与 `hasEntryButton: true`（开皮肤时含 `hasBackdrop: true`）才确认成功。
- 非默认安装路径用 `QW_SKIN_QIANWEN_BIN` 指定可执行文件；端口冲突用 `QW_SKIN_CDP_PORT` 换端口。

## Step 4：快捷键与皮肤切换

- `⌘⇧K`（Windows/Linux `Ctrl+Shift+K`）：外观与皮肤设置中心，7 套主题秒切 + DIY `.qwskin.zip` 导入导出（契约见 `docs/PLUGIN_CONTRACT.md`）。
- `⌘⇧0`（`Ctrl+Shift+0`）：一键回退原版，状态被记住。
- `Esc`：跳过开场动画。

## Step 5：一键彻底卸载

实时还原界面、注销守护、清空 `~/.qwenwork-skins/`，无需杀进程：

- macOS：`bash ~/.qwenwork-skins/uninstall-qwenwork-skin.command`
- 兜底：仓库目录执行 `node scripts/install.mjs --uninstall --purge-repo --json`
- 卸载后告知用户：QwenWorkCN 已实时还原 100% 原版，全部外置文件与守护已清理。

## 已知限制

- 在线更新已禁用（上游更新会覆盖宿主适配）；更新 = 重新拉取本仓库并重跑安装器。
- QwenWorkCN 客户端升级可能改变 `--qw-*` 变量或 DOM 结构导致皮肤失效；此时请基于 `extension/src/tokenEngine.js` 中的映射层重新适配。
- Windows / Linux 的 QwenWorkCN 安装路径探测未实机验证。