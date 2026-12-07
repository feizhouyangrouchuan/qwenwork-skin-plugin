# AGENTS.md · AI Agent 自动安装与维护约定（QwenWorkCN 移植版）

本文件面向 **QwenWorkCN（千问办公）** 及其他编程 Agent。本仓库是 [NanmiCoder/qwen-skin-plugin](https://github.com/NanmiCoder/qwen-skin-plugin) 的 QwenWorkCN 宿主移植版。

## 如果用户发给你本仓库链接要求「安装皮肤」
直接阅读并严格遵循根目录 [SKILL.md](./SKILL.md)：
1. 将仓库拉取或解压到 `~/.qwenwork-skins/repo`。
2. 执行 `node scripts/install.mjs --json`（备选 `python3 scripts/install.py --json`）。
3. **严禁**修改 `QwenWorkCN.app` 内部打包与签名文件。
4. 使用零侵入 CDP 引擎注入，并用 `node ~/.qwenwork-skins/cdp-daemon.mjs --status --port=19224 --json` 核验真实 DOM 生效。若你就运行在 QwenWorkCN 里，重启宿主前必须先获得用户明确授权。
5. **更新**：在线更新已禁用（上游更新会覆盖宿主适配）。更新方式是拉取本仓库最新代码 → 重跑安装器 → 重启宿主 → `--status` 核验。
6. **卸载**：执行 `~/.qwenwork-skins/uninstall-qwenwork-skin.command`（或 `node scripts/install.mjs --uninstall --purge-repo --json`），实时还原界面并清理全部外置文件与守护。

## 如果你在维护宿主适配层
1. QwenWorkCN 主题体系是 `--qw-*` 语义变量 + `data-theme` 属性，与上游千问的 `--ty-*` 不同。映射层在 `extension/src/tokenEngine.js`，主窗口识别（`file://…/out/renderer/index.html`）在 `scripts/cdp-daemon.mjs`。
2. 皮肤包契约不变：遵循 `docs/PLUGIN_CONTRACT.md`，禁止 Webpack Hash 类名选择器。
3. 改动后运行 `node scripts/build-extension.mjs && node tests/verify-plugin.mjs` 确保 7/7 质检门禁通过。
4. 上游同步：`git fetch upstream` 后手动合并，注意保留宿主适配（进程探测、token 映射、命名空间、更新禁用开关 `UPDATE_DISABLED_FOR_HOST`）。