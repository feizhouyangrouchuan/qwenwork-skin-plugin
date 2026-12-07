#!/usr/bin/env bash
# qwen-skin-plugin · macOS / Linux 零侵入安装入口（自动定位系统 Node 或千问内置 Node）
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NODE_BIN="$(command -v node || true)"
for cand in \
  /opt/homebrew/bin/node \
  /usr/local/bin/node \
  /usr/bin/node \
  "$HOME/.volta/bin/node" \
  "$HOME/Library/Application Support/Qianwen/qwen-agent/resources/bins/node"; do
  if [[ -z "$NODE_BIN" && -x "$cand" ]]; then
    NODE_BIN="$cand"
  fi
done

if [[ -z "$NODE_BIN" && -d "$HOME/.nvm/versions/node" ]]; then
  NVM_NODE="$(ls -1d "$HOME"/.nvm/versions/node/*/bin/node 2>/dev/null | sort -V | tail -n 1 || true)"
  if [[ -n "$NVM_NODE" && -x "$NVM_NODE" ]]; then
    NODE_BIN="$NVM_NODE"
  fi
fi

if [[ -n "$NODE_BIN" ]]; then
  exec "$NODE_BIN" "$SCRIPT_DIR/install.mjs" "$@"
fi

if command -v python3 >/dev/null 2>&1; then
  exec python3 "$SCRIPT_DIR/install.py" "$@"
fi

echo "错误: 未检测到 Node.js 或 Python 3，请安装后重试。" >&2
exit 1
