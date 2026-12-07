/* ==========================================================================
   千问皮肤插件 · updateClient.js
   设置中心「在线更新」的页面侧协议：
   - 页面无法读写本地文件，所以「检查更新 / 立即更新」请求写入 qianwen.com localStorage
     （qw-skin-update-request-v1），由桌面端常驻 CDP 守护经同源 desktop-pages 隐藏页读取并执行
     （GitHub 检查 → git pull / 下载 zip → 重新运行 scripts/install.mjs）；
   - 守护把每个阶段写回 qw-skin-update-status-v1，本模块监听 storage 事件 + 轮询兜底；
   - 守护无响应、网络失败、安装失败等任何异常，都会生成一段可复制给 AI Agent 的更新提示词。
   挂载契约：globalThis.__QWEN_SKIN_UPDATER__ = { getState(), subscribe(fn), check(), apply(), reloadToApply(),
             buildAgentPrompt(state), REPO_URL, AUTHOR }
   ========================================================================== */
(function () {
  'use strict';

  const root = globalThis;
  if (root.__QWEN_SKIN_UPDATER__) return;

  const REQUEST_KEY = 'qw-skin-update-request-v1';
  const STATUS_KEY = 'qw-skin-update-status-v1';
  const REPO_URL = 'https://github.com/NanmiCoder/qwen-skin-plugin';
  const AUTHOR = {
    name: '程序员阿江-Relakkes',
    github: { handle: 'NanmiCoder', url: 'https://github.com/NanmiCoder' },
    links: [
      { id: 'bilibili', name: '哔哩哔哩', url: 'https://space.bilibili.com/434377496' },
      { id: 'douyin', name: '抖音', url: 'https://www.douyin.com/user/MS4wLjABAAAATJPY7LAlaa5X-c8uNdWkvz0jUGgpw4eeXIwu_8BhvqE' },
      { id: 'xiaohongshu', name: '小红书', url: 'https://www.xiaohongshu.com/user/profile/5f58bd990000000001003753' }
    ]
  };

  const BUSY_PHASES = { waiting: 1, checking: 1, downloading: 1, installing: 1 };
  // The daemon polls the side channel every ~4 s; 25 s without any reply means it is not running (or too old)
  const ACK_TIMEOUT_MS = 25000;
  const TOTAL_TIMEOUT_MS = { check: 90 * 1000, apply: 10 * 60 * 1000 };

  const UA = typeof navigator !== 'undefined' ? String(navigator.platform || navigator.userAgent || '') : '';
  const OS = /mac|iphone|ipad/i.test(UA) ? 'mac' : /win/i.test(UA) ? 'win' : 'linux';

  const listeners = new Set();
  let pending = null; // { id, action, startedAt, acked }
  let localError = null; // synthesized error status (timeout / unsupported surface)
  let pollTimer = 0;

  function isDesktopCdp() {
    return !!root.__QWEN_SKIN_CDP_MODE__;
  }

  function isSettingsSurface() {
    return root.__QWEN_SKIN_SURFACE__ === 'settings';
  }

  function getBuildInfo() {
    const info = root.__QWEN_SKIN_BUILD_INFO__ || {};
    let version = info.version || '';
    if (!version) {
      try {
        if (typeof chrome !== 'undefined' && chrome && chrome.runtime && chrome.runtime.getManifest) {
          version = chrome.runtime.getManifest().version || '';
        }
      } catch (_) {}
    }
    return { version, commit: String(info.commit || ''), source: info.source || '' };
  }

  function readStoredStatus() {
    try {
      const raw = localStorage.getItem(STATUS_KEY);
      const st = raw ? JSON.parse(raw) : null;
      return st && typeof st === 'object' ? st : null;
    } catch (_) {
      return null;
    }
  }

  function sameCommit(a, b) {
    a = String(a || '');
    b = String(b || '');
    return !!(a && b && (a.startsWith(b) || b.startsWith(a)));
  }

  // Drop stored replies that no longer describe this page (e.g. an update that already took effect after reload)
  function normalizeStored(st, build) {
    if (!st) return null;
    const age = Date.now() - Number(st.at || 0);
    if (BUSY_PHASES[st.phase] && (!pending || pending.id !== st.id) && age > 15 * 60 * 1000) return null;
    if (st.phase === 'done' && st.installed && (sameCommit(st.installed.commit, build.commit) || (!st.installed.commit && st.installed.version === build.version))) {
      return { ...st, phase: 'uptodate', applied: true };
    }
    if (st.phase === 'available' && st.remote && sameCommit(st.remote.sha, build.commit)) {
      return { ...st, phase: 'uptodate' };
    }
    return st;
  }

  function getState() {
    const build = getBuildInfo();
    let status = normalizeStored(readStoredStatus(), build);
    if (pending && (!status || status.id !== pending.id)) {
      status = { id: pending.id, action: pending.action, phase: 'waiting', at: pending.startedAt };
    }
    if (localError && (!status || Number(localError.at) >= Number(status.at || 0))) status = localError;
    return {
      build,
      status,
      busy: !!(status && BUSY_PHASES[status.phase]),
      canAutoUpdate: isDesktopCdp() && !isSettingsSurface()
    };
  }

  function emit() {
    const state = getState();
    for (const fn of listeners) {
      try { fn(state); } catch (_) {}
    }
  }

  function finishPending() {
    pending = null;
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = 0;
    }
  }

  function failLocally(action, message) {
    localError = { id: `local-${Date.now()}`, action, phase: 'error', error: message, at: Date.now(), local: getBuildInfo() };
    finishPending();
    emit();
  }

  function tick() {
    if (!pending) return;
    const st = readStoredStatus();
    if (st && st.id === pending.id) {
      pending.acked = true;
      if (!BUSY_PHASES[st.phase]) finishPending();
    } else {
      const waited = Date.now() - pending.startedAt;
      if (!pending.acked && waited > ACK_TIMEOUT_MS) {
        failLocally(pending.action, '后台换肤守护没有响应：可能千问不是通过皮肤启动器 / 自动换肤守护打开的，或本机安装的是不支持在线更新的旧版本。');
        return;
      }
    }
    if (pending && Date.now() - pending.startedAt > TOTAL_TIMEOUT_MS[pending.action]) {
      failLocally(pending.action, pending.action === 'apply' ? '更新超时：长时间没有完成下载或安装（可能是网络访问 GitHub 过慢）。' : '检查更新超时：长时间没有拿到 GitHub 上的最新版本信息。');
      return;
    }
    emit();
  }

  function request(action) {
    if (pending) return getState();
    if (!isDesktopCdp()) {
      failLocally(action, '当前不是千问桌面端换肤模式，无法自动更新。');
      return getState();
    }
    if (isSettingsSurface()) {
      failLocally(action, '独立设置窗口无法连接后台换肤守护，请在千问主窗口按 ⌘⇧K / Ctrl+Shift+K 打开皮肤设置后再更新。');
      return getState();
    }
    localError = null;
    const id = `${action}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    try {
      localStorage.setItem(REQUEST_KEY, JSON.stringify({ id, action, at: Date.now() }));
    } catch (err) {
      failLocally(action, `无法写入更新请求（${(err && err.message) || err}）。`);
      return getState();
    }
    pending = { id, action, startedAt: Date.now(), acked: false };
    if (!pollTimer) pollTimer = setInterval(tick, 800);
    emit();
    return getState();
  }

  function onStorage(e) {
    if (!e || e.key === STATUS_KEY) tick();
    if (!pending && e && e.key === STATUS_KEY) emit();
  }

  try {
    if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
  } catch (_) {}

  function shortSha(sha) {
    return String(sha || '').slice(0, 7);
  }

  function describeVersion(v) {
    if (!v) return '未知';
    const parts = [];
    if (v.version) parts.push(`v${v.version}`);
    const sha = shortSha(v.commit || v.sha);
    if (sha) parts.push(`commit ${sha}`);
    return parts.join('，') || '未知';
  }

  function buildAgentPrompt(state) {
    const st = (state && state.status) || null;
    const build = (state && state.build) || getBuildInfo();
    const home = OS === 'win' ? '%USERPROFILE%\\.qianwen-skins' : '~/.qianwen-skins';
    const repo = OS === 'win' ? `${home}\\repo` : `${home}/repo`;
    const osName = OS === 'mac' ? 'macOS' : OS === 'win' ? 'Windows' : 'Linux';
    const launcher = OS === 'mac'
      ? 'bash ~/.qianwen-skins/launch-qianwen-skin.command'
      : OS === 'win'
        ? '"%USERPROFILE%\\.qianwen-skins\\launch-qianwen-skin.bat"'
        : 'bash ~/.qianwen-skins/launch-qianwen-skin.sh';
    const daemon = OS === 'win' ? `node "${home}\\cdp-daemon.mjs"` : `node ${home}/cdp-daemon.mjs`;
    const install = OS === 'win'
      ? `cd /d "${repo}" && node scripts\\install.mjs --json`
      : `cd ${repo} && node scripts/install.mjs --json`;
    const installAlt = OS === 'win'
      ? 'powershell -ExecutionPolicy Bypass -File scripts\\install.ps1 -Json'
      : 'python3 scripts/install.py --json';

    const lines = [
      '请帮我把「千问皮肤工坊」（开源项目 qwen-skin-plugin）更新到最新版本。',
      '',
      `- 项目仓库：${REPO_URL}`,
      `- 我的系统：${osName}`,
      `- 当前已安装：${describeVersion(build)}`
    ];
    if (st && st.remote && (st.remote.version || st.remote.sha)) {
      lines.push(`- GitHub 最新版本：${describeVersion(st.remote)}`);
    }
    if (st && st.phase === 'error' && st.error) {
      lines.push(`- 皮肤设置里自动更新失败的原因：${st.error}`);
    }
    lines.push(
      '',
      '请按顺序执行：',
      `1. 更新本地仓库 ${repo}：`,
      `   - 如果它是 git 仓库：git -C "${repo}" pull --ff-only origin main（若因本地改动失败，先 git -C "${repo}" stash 再重试）`,
      `   - 如果目录不存在或不是 git 仓库：先把旧目录改名备份，再 git clone ${REPO_URL}.git "${repo}"；没有 git 就下载 ${REPO_URL}/archive/refs/heads/main.zip，把压缩包内层 qwen-skin-plugin-main/ 目录里的内容放到 ${repo}`,
      '   - 访问 GitHub 超时或失败时，请检查网络 / 代理后重试',
      `2. 重新运行安装器：${install}（没有 Node.js 时改用 ${installAlt}），确认输出 JSON 里 "ok": true`,
      `3. 让新版本生效：完全退出千问后重新打开，或运行一键启动器 ${launcher}。如果你本身就运行在千问里，不要强行退出千问，告诉我手动重启即可`,
      `4. 核验：${daemon} --status --json，确认 "ok": true，且 pages 中有 injected: true`,
      '',
      '注意：不要修改千问 App 本体（Qianwen.app / Qianwen.exe）里的任何文件；仓库根目录的 SKILL.md 有完整的安装说明可以参考。完成后告诉我更新前后的版本号。'
    );
    return lines.join('\n');
  }

  root.__QWEN_SKIN_UPDATER__ = {
    REPO_URL,
    AUTHOR,
    getState,
    subscribe(fn) {
      if (typeof fn !== 'function') return function noop() {};
      listeners.add(fn);
      return function unsubscribe() {
        listeners.delete(fn);
      };
    },
    refresh: emit,
    check: () => request('check'),
    apply: () => request('apply'),
    // The daemon has already restarted with the new bundle; a reload lets it inject the new runtime.
    // The stored 'done' reply stays, so after the reload the panel reads「已更新到 …」instead of a blank state.
    // A plain reload keeps url + title unchanged, which the daemon (no resident session on main pages) cannot see.
    // A transient "loading" title is one of its re-probe triggers, so the reloaded page gets the new bundle.
    reloadToApply() {
      try { document.title = 'loading'; } catch (_) {}
      setTimeout(() => location.reload(), 400);
    },
    buildAgentPrompt
  };
})();
