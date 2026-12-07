/* ==========================================================================
   千问皮肤插件 · settingsHook.js
   多入口自愈挂载引擎（零 Webpack Hash 类名依赖）：
     Entry 1: 全局快捷键（⌘⇧K / Ctrl+Shift+K 唤起设置；⌘⇧0 / Ctrl+Shift+0 紧急回退）
     Entry 2: 语义设置弹窗观察器（MutationObserver 节流监听，向千问设置/账号菜单幂等注入「外观与皮肤设置」）
     Entry 3: 极简原生感可拖拽悬浮入口徽章（100% Shadow DOM 隔离，受 showEntryButton 控制）
   挂载契约：globalThis.__QWEN_SKIN_SETTINGS_HOOK__ = { mount(runtime), sync(), destroy() }
   ========================================================================== */
(function () {
  'use strict';

  const ENTRY_HOST_ID = 'qw-skin-entry-host';
  const MENU_ITEM_ATTR = 'data-qw-skin-menu-item';
  const POS_STORAGE_KEY = 'qwSkinEntryBottomPx';
  // Strictly below Qianwen Radix menus (z-1050) and model dropdowns (z-1030) so the pill never covers "退出登录"
  const ENTRY_Z_INDEX = 900;
  const OBSERVER_THROTTLE_MS = 140;
  const IS_MAC = typeof navigator !== 'undefined' && /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent || '');

  // Pure semantic Chinese UI landmarks inside Qianwen account / settings popovers
  // (Strictly excludes Daily Composer overflow tool names like "录音纪要" / "语音输入法")
  const LOGOUT_LANDMARKS = new Set(['退出登录', '退出账号', '退出']);
  const SETTINGS_LANDMARKS = new Set([
    '退出登录',
    '退出账号',
    '通用设置',
    '账号设置',
    '账户设置',
    '深色模式',
    '浅色模式',
    '去设置',
    '外观设置',
    '系统设置',
    '偏好设置',
    '通用',
    '账号',
    '关于',
    '设置'
  ]);

  const HIGH_CONFIDENCE_LANDMARKS = new Set([
    '退出登录',
    '退出账号',
    '通用设置',
    '账号设置',
    '账户设置',
    '深色模式',
    '浅色模式',
    '去设置',
    '外观设置',
    '系统设置',
    '偏好设置'
  ]);

  const PALETTE_SVG =
    '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M10 3a7 7 0 0 0-7 7 6.8 6.8 0 0 0 6.8 6.8h1.1a1.7 1.7 0 0 0 1.2-2.9 1.6 1.6 0 0 1 1.15-2.7H14a3 3 0 0 0 3-3A5.2 5.2 0 0 0 10 3Z"/>' +
    '<circle cx="7" cy="9.2" r="0.9" fill="currentColor" stroke="none"/>' +
    '<circle cx="10" cy="6.8" r="0.9" fill="currentColor" stroke="none"/>' +
    '<circle cx="13" cy="8.2" r="0.9" fill="currentColor" stroke="none"/>' +
    '</svg>';

  const GRIP_SVG =
    '<svg viewBox="0 0 8 14" width="6" height="11" fill="currentColor" aria-hidden="true">' +
    '<circle cx="2" cy="3" r="1"/><circle cx="6" cy="3" r="1"/>' +
    '<circle cx="2" cy="7" r="1"/><circle cx="6" cy="7" r="1"/>' +
    '<circle cx="2" cy="11" r="1"/><circle cx="6" cy="11" r="1"/>' +
    '</svg>';

  const ENTRY_CSS = `
    :host {
      all: initial;
      position: fixed !important;
      inset: 0 !important;
      z-index: ${ENTRY_Z_INDEX} !important;
      pointer-events: none !important;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
      -webkit-font-smoothing: antialiased;
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    .qw-pill-anchor {
      --pill-bg: rgba(13, 18, 38, 0.84);
      --pill-bg-hover: rgba(18, 25, 52, 0.94);
      --pill-border: rgba(229, 185, 105, 0.34);
      --pill-border-hover: rgba(229, 185, 105, 0.64);
      --pill-hover-ring: rgba(229, 185, 105, 0.16);
      --pill-text: #f4f6ff;
      --pill-sub: #b9c5e2;
      --pill-accent: #e5b969;
      --pill-shadow: 0 8px 24px rgba(3, 6, 18, 0.42), 0 1px 0 rgba(255, 255, 255, 0.06) inset;

      position: fixed;
      left: 14px;
      bottom: 74px;
      pointer-events: auto;
      display: flex;
      align-items: center;
      transition: opacity 180ms ease;
    }

    .qw-pill-anchor.is-hidden {
      display: none !important;
      pointer-events: none !important;
    }

    .qw-pill-anchor.is-menu-obscured {
      opacity: 0 !important;
      pointer-events: none !important;
    }

    .qw-pill-anchor.is-dragging {
      user-select: none;
    }

    .qw-pill-btn {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      height: 34px;
      padding: 0 11px 0 8px;
      border-radius: 999px;
      border: 1px solid var(--pill-border);
      background: var(--pill-bg);
      color: var(--pill-text);
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 560;
      letter-spacing: 0.01em;
      cursor: pointer;
      backdrop-filter: blur(16px) saturate(140%);
      -webkit-backdrop-filter: blur(16px) saturate(140%);
      box-shadow: var(--pill-shadow);
      transition:
        background 160ms ease,
        border-color 160ms ease,
        transform 140ms cubic-bezier(0.22, 1, 0.36, 1),
        box-shadow 160ms ease;
      touch-action: none;
      user-select: none;
    }

    .qw-pill-btn:hover {
      background: var(--pill-bg-hover);
      border-color: var(--pill-border-hover);
      transform: translateY(-1px);
      box-shadow: 0 12px 28px rgba(3, 6, 18, 0.5), 0 0 0 1px var(--pill-hover-ring);
    }

    .qw-pill-btn:active {
      transform: scale(0.97);
    }

    .qw-pill-btn:focus-visible {
      outline: 2px solid var(--pill-accent);
      outline-offset: 2px;
    }

    .qw-pill-grip {
      display: inline-flex;
      align-items: center;
      color: var(--pill-sub);
      opacity: 0.42;
      cursor: ns-resize;
      transition: opacity 150ms ease;
    }

    .qw-pill-btn:hover .qw-pill-grip {
      opacity: 0.85;
    }

    .qw-pill-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--pill-accent);
      flex: 0 0 auto;
    }

    .qw-pill-label {
      white-space: nowrap;
      line-height: 1;
    }

    .qw-pill-skin {
      max-width: 0;
      opacity: 0;
      overflow: hidden;
      white-space: nowrap;
      font-size: 11.5px;
      font-weight: 500;
      color: var(--pill-sub);
      transition: max-width 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease, margin-left 200ms ease;
    }

    .qw-pill-btn:hover .qw-pill-skin,
    .qw-pill-btn:focus-visible .qw-pill-skin {
      max-width: 110px;
      opacity: 1;
      margin-left: 2px;
    }

    .qw-pill-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--pill-accent);
      box-shadow: 0 0 8px var(--pill-accent);
      flex: 0 0 auto;
    }

    .qw-pill-anchor.is-off .qw-pill-dot {
      background: #8e96a8;
      box-shadow: none;
    }

    .qw-pill-anchor.is-light {
      --pill-bg: rgba(255, 255, 255, 0.88);
      --pill-bg-hover: rgba(255, 255, 255, 0.97);
      --pill-border: rgba(31, 35, 41, 0.14);
      --pill-border-hover: rgba(66, 110, 255, 0.42);
      --pill-text: #1f2329;
      --pill-sub: #5f677a;
      --pill-shadow: 0 6px 20px rgba(15, 23, 42, 0.12), 0 1px 0 rgba(255, 255, 255, 0.9) inset;
    }

    /* Emergency / global feedback micro-toast */
    .qw-hook-toast {
      position: fixed;
      left: 50%;
      bottom: 24px;
      transform: translateX(-50%) translateY(14px);
      padding: 9px 16px;
      border-radius: 999px;
      background: rgba(12, 16, 34, 0.94);
      border: 1px solid rgba(229, 185, 105, 0.45);
      color: #f4d89b;
      font-size: 12.5px;
      font-weight: 550;
      box-shadow: 0 12px 32px rgba(2, 4, 14, 0.6);
      opacity: 0;
      pointer-events: none;
      transition: opacity 180ms ease, transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
      white-space: nowrap;
      max-width: calc(100vw - 32px);
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .qw-hook-toast.is-show {
      opacity: 1;
      transform: translateX(-50%) translateY(0);
    }
  `;

  // ================= Module State =================
  let runtime = null;
  let mounted = false;
  let unsubscribe = null;
  let observer = null;
  let scanTimer = null;
  let entryHost = null;
  let entryShadow = null;
  let pillAnchor = null;
  let pillBtn = null;
  let pillLabelEl = null;
  let pillSkinEl = null;
  let toastEl = null;
  let toastTimer = null;
  let injectedItems = new Set();

  // Drag state
  let dragging = false;
  let didDragMove = false;
  let dragStartY = 0;
  let dragStartX = 0;
  let dragStartBottom = 74;
  let currentBottomPx = 74;

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function isOwnPluginNode(node) {
    let cur = node;
    while (cur && cur.nodeType === 1) {
      if (typeof cur.id === 'string' && cur.id.startsWith('qw-skin-')) {
        return true;
      }
      if (cur.hasAttribute && cur.hasAttribute(MENU_ITEM_ATTR)) {
        return true;
      }
      cur = cur.parentElement;
    }
    return false;
  }

  function isNativeSkin(skin) {
    if (!skin) return true;
    return skin.id === 'native' || skin.id === 'native-light' || skin.isNative === true;
  }

  function loadSavedBottom() {
    try {
      const saved = localStorage.getItem(POS_STORAGE_KEY);
      if (saved != null) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed)) {
          return parsed;
        }
      }
    } catch (_) {}
    return 74;
  }

  function saveBottom(val) {
    try {
      localStorage.setItem(POS_STORAGE_KEY, String(Math.round(val)));
    } catch (_) {}
  }

  function applyPillPosition() {
    if (!pillAnchor) return;
    const maxBottom = Math.max(24, (window.innerHeight || 720) - 56);
    currentBottomPx = clamp(currentBottomPx, 16, maxBottom);
    pillAnchor.style.bottom = `${Math.round(currentBottomPx)}px`;
  }

  function showHookToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (toastEl) toastEl.classList.remove('is-show');
    }, 2800);
  }

  // ================= Entry 2: Semantic Settings Popover Observer =================
  function normalizeLabelText(el) {
    if (!el || !el.textContent) return '';
    return el.textContent.replace(/\s+/g, ' ').trim();
  }

  function isEditableOrChatContent(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.closest('textarea, input, [contenteditable="true"], [role="textbox"], [role="log"], [role="feed"]')) {
      return true;
    }
    return false;
  }

  function hasFloatingOrSemanticMenuAncestor(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.closest('[role="menu"], [role="dialog"], [role="listbox"]')) {
      return true;
    }
    let cur = el;
    let depth = 0;
    while (cur && cur !== document.body && cur !== document.documentElement && depth < 8) {
      try {
        const cs = window.getComputedStyle(cur);
        if (cs && (cs.position === 'fixed' || cs.position === 'absolute')) {
          return true;
        }
      } catch (_) {}
      cur = cur.parentElement;
      depth++;
    }
    return false;
  }

  function resolveMenuRow(leafEl, boundaryRoot) {
    let cur = leafEl;
    let depth = 0;
    while (cur && cur !== boundaryRoot && cur !== document.body && depth < 4) {
      const tag = cur.tagName;
      const role = cur.getAttribute && cur.getAttribute('role');
      if (
        tag === 'BUTTON' ||
        tag === 'A' ||
        tag === 'LI' ||
        role === 'menuitem' ||
        role === 'option' ||
        role === 'tab'
      ) {
        return cur;
      }
      // If parent has multiple sibling rows with short menu-like text, cur is the row
      const parent = cur.parentElement;
      if (parent && parent !== document.body && parent.children.length >= 2) {
        const curText = normalizeLabelText(cur);
        if (curText.length >= 2 && curText.length <= 24) {
          let shortSiblings = 0;
          for (let i = 0; i < parent.children.length; i++) {
            const sibText = normalizeLabelText(parent.children[i]);
            if (sibText.length >= 2 && sibText.length <= 28) shortSiblings++;
          }
          if (shortSiblings >= 2) return cur;
        }
      }
      cur = cur.parentElement;
      depth++;
    }
    return leafEl;
  }

  function containerAlreadyInjected(listContainer) {
    if (!listContainer) return true;
    if (listContainer.querySelector(`[${MENU_ITEM_ATTR}="1"]`)) return true;
    const semanticHost = listContainer.closest('[role="menu"], [role="dialog"], [role="listbox"]');
    if (semanticHost && semanticHost.querySelector(`[${MENU_ITEM_ATTR}="1"]`)) return true;
    const text = listContainer.textContent || '';
    if (text.indexOf('外观与皮肤设置') !== -1) return true;
    return false;
  }

  function createInjectedMenuItem(anchorRow) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute(MENU_ITEM_ATTR, '1');
    btn.setAttribute('role', 'menuitem');

    // Mirror visual rhythm from native sibling item without touching any hashed class.
    // NEVER bake computed RGB color inline — keep live CSS var so dark<->light switches stay readable!
    let fontSize = '13.5px';
    let fontFamily = 'inherit';
    let padLeft = '12px';
    let padRight = '12px';
    let borderRadius = '8px';
    let minHeight = '36px';

    try {
      const cs = window.getComputedStyle(anchorRow);
      if (cs) {
        if (cs.fontSize && cs.fontSize !== '0px') fontSize = cs.fontSize;
        if (cs.fontFamily) fontFamily = cs.fontFamily;
        if (cs.paddingLeft) padLeft = cs.paddingLeft;
        if (cs.paddingRight) padRight = cs.paddingRight;
        if (cs.borderRadius && cs.borderRadius !== '0px') borderRadius = cs.borderRadius;
        const h = parseFloat(cs.height);
        if (Number.isFinite(h) && h >= 28 && h <= 52) {
          minHeight = `${Math.round(h)}px`;
        }
      }
    } catch (_) {}

    btn.style.cssText = [
      'all: unset',
      'box-sizing: border-box',
      'display: flex',
      'align-items: center',
      'justify-content: space-between',
      'gap: 10px',
      'width: 100%',
      `min-height: ${minHeight}`,
      `padding: 7px ${padRight} 7px ${padLeft}`,
      `border-radius: ${borderRadius}`,
      `font-family: ${fontFamily}`,
      `font-size: ${fontSize}`,
      'color: var(--ty-text-primary, inherit)',
      'font-weight: 500',
      'line-height: 1.35',
      'cursor: pointer',
      'text-align: left',
      'transition: background-color 140ms ease, color 140ms ease'
    ].join(';');

    const leftWrap = document.createElement('span');
    leftWrap.style.cssText = 'display:inline-flex;align-items:center;gap:8px;min-width:0;';

    const iconWrap = document.createElement('span');
    iconWrap.style.cssText = 'display:inline-flex;align-items:center;color:var(--ty-theme-primary, #e5b969);flex:0 0 auto;';
    iconWrap.innerHTML = PALETTE_SVG;

    const labelSpan = document.createElement('span');
    labelSpan.textContent = '外观与皮肤设置';
    labelSpan.style.cssText = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

    leftWrap.appendChild(iconWrap);
    leftWrap.appendChild(labelSpan);

    const kbdHint = document.createElement('span');
    kbdHint.textContent = IS_MAC ? '⌘⇧K' : 'Ctrl+Shift+K';
    kbdHint.style.cssText =
      'font-family:"SF Mono",ui-monospace,Menlo,monospace;font-size:10.5px;color:var(--ty-text-caption, inherit);opacity:0.78;margin-left:auto;padding-left:8px;white-space:nowrap;';

    btn.appendChild(leftWrap);
    btn.appendChild(kbdHint);

    btn.addEventListener('mouseenter', () => {
      btn.style.backgroundColor = 'var(--ty-background-hover, rgba(128, 128, 128, 0.12))';
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.backgroundColor = 'transparent';
    });
    btn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      if (runtime && typeof runtime.openSettings === 'function') {
        runtime.openSettings();
      }
    });

    // If sibling is an <li>, wrap cleanly in an <li> so HTML list semantics remain spotless
    if (anchorRow.tagName === 'LI') {
      const li = document.createElement('li');
      li.setAttribute(MENU_ITEM_ATTR, '1');
      li.setAttribute('role', 'none');
      li.style.cssText = 'list-style:none;margin:0;padding:0;';
      btn.removeAttribute(MENU_ITEM_ATTR);
      li.appendChild(btn);
      return li;
    }

    return btn;
  }

  function inspectCandidateRoot(root) {
    if (!root || root.nodeType !== 1 || isOwnPluginNode(root)) return;
    // Never inject into Daily Composer's "更多" overflow feature menu
    if (
      (root.getAttribute && root.getAttribute('data-overflow-placement') === 'menu') ||
      (root.closest && root.closest('[data-overflow-placement="menu"]')) ||
      (root.querySelector && root.querySelector('[data-overflow-placement="menu"]'))
    ) {
      return;
    }

    // Scan compact text-bearing descendants for semantic landmarks
    const candidates = root.querySelectorAll('button, a, li, [role="menuitem"], [role="option"], [role="tab"], div, span');
    let matchedRow = null;
    let matchedText = '';
    let highConfidenceCount = 0;

    // Limit scan budget per root so huge trees never stall the main thread
    const maxNodes = Math.min(candidates.length, 240);
    for (let i = 0; i < maxNodes; i++) {
      const el = candidates[i];
      if (!el || isOwnPluginNode(el)) continue;
      if (el.closest && el.closest('[data-overflow-placement="menu"]')) continue;
      // Prefer leaf-ish nodes (0~2 child elements) so wrapper divs don't match concatenated text
      if (el.children.length > 2) continue;

      const text = normalizeLabelText(el);
      if (!text || text.length < 2 || text.length > 14) continue;
      if (!SETTINGS_LANDMARKS.has(text)) continue;
      if (isEditableOrChatContent(el)) continue;
      if (!hasFloatingOrSemanticMenuAncestor(el)) continue;

      if (HIGH_CONFIDENCE_LANDMARKS.has(text)) {
        highConfidenceCount++;
      }

      // Prefer Logout or explicit settings landmark as the anchor point
      if (!matchedRow || LOGOUT_LANDMARKS.has(text) || (!LOGOUT_LANDMARKS.has(matchedText) && HIGH_CONFIDENCE_LANDMARKS.has(text))) {
        matchedRow = resolveMenuRow(el, root);
        matchedText = text;
      }
    }

    if (!matchedRow || highConfidenceCount < 1) return;

    const listContainer = matchedRow.parentElement;
    if (!listContainer || listContainer === document.body || listContainer === document.documentElement) return;
    if (listContainer.closest && listContainer.closest('[data-overflow-placement="menu"]')) return;
    if (containerAlreadyInjected(listContainer)) return;

    // Verify list container geometry & vertical flow (reject huge page wrappers and horizontal flex rows)
    try {
      const rect = listContainer.getBoundingClientRect();
      if ((rect.width > 0 || rect.height > 0) && (rect.width > 480 || rect.height > 700)) {
        return;
      }
      const lcs = window.getComputedStyle(listContainer);
      if (lcs && (lcs.display === 'flex' || lcs.display === 'inline-flex') && lcs.flexDirection === 'row') {
        return;
      }
    } catch (_) {}

    const injected = createInjectedMenuItem(matchedRow);
    if (LOGOUT_LANDMARKS.has(matchedText)) {
      listContainer.insertBefore(injected, matchedRow);
    } else {
      listContainer.insertBefore(injected, matchedRow.nextSibling);
    }
    injectedItems.add(injected);
  }

  function updatePillMenuAvoidance() {
    if (!pillAnchor || typeof document === 'undefined') return;
    let obscured = false;
    try {
      const openMenus = document.querySelectorAll('[role="menu"][data-state="open"], [data-radix-menu-content][data-state="open"]');
      for (let i = 0; i < openMenus.length; i++) {
        const rect = openMenus[i].getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && rect.left < 320 && rect.bottom > (window.innerHeight || 720) - 480) {
          obscured = true;
          break;
        }
      }
    } catch (_) {}
    pillAnchor.classList.toggle('is-menu-obscured', obscured);
  }

  function scanForSettingsPopovers() {
    if (!mounted || !document.body) return;

    updatePillMenuAvoidance();

    // 1. Explicit ARIA menus / dialogs / listboxes
    const semanticContainers = document.querySelectorAll('[role="menu"], [role="dialog"], [role="listbox"]');
    for (let i = 0; i < semanticContainers.length; i++) {
      inspectCandidateRoot(semanticContainers[i]);
    }

    // 2. Direct portal children appended to document.body (floating popovers without ARIA roles)
    const bodyChildren = document.body.children;
    for (let i = 0; i < bodyChildren.length; i++) {
      const child = bodyChildren[i];
      if (!child || child.nodeType !== 1 || isOwnPluginNode(child)) continue;
      // Skip the primary app root container (#root / #app / main app shell)
      if (child.id === 'root' || child.id === 'app' || child.id === '__next') continue;
      const tag = child.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'SVG') continue;
      inspectCandidateRoot(child);
    }
  }

  function schedulePopoverScan() {
    if (!mounted || scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      scanForSettingsPopovers();
    }, OBSERVER_THROTTLE_MS);
  }

  let avoidanceRaf = 0;
  function schedulePillMenuAvoidance() {
    if (avoidanceRaf) return;
    avoidanceRaf = requestAnimationFrame(() => {
      avoidanceRaf = 0;
      updatePillMenuAvoidance();
    });
  }

  function startObserver() {
    if (observer || typeof MutationObserver !== 'function') return;
    const target = document.body || document.documentElement;
    if (!target) return;

    observer = new MutationObserver(mutations => {
      let needAvoidance = false;
      let needPopoverScan = false;
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        if (m.type === 'attributes') {
          needAvoidance = true;
          continue;
        }
        if (m.removedNodes && m.removedNodes.length) {
          needAvoidance = true;
        }
        if (!needPopoverScan && m.addedNodes && m.addedNodes.length) {
          for (let j = 0; j < m.addedNodes.length; j++) {
            const n = m.addedNodes[j];
            if (n.nodeType === 1 && !isOwnPluginNode(n)) {
              needPopoverScan = true;
              break;
            }
          }
        }
      }
      if (needAvoidance) schedulePillMenuAvoidance();
      if (needPopoverScan) schedulePopoverScan();
    });

    observer.observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] });
    schedulePopoverScan();
  }

  // ================= Entry 3: Shadow-DOM Dock Pill Fallback =================
  function ensureEntryPillMounted() {
    if (entryHost && entryHost.isConnected && entryShadow) return;

    const existing = document.getElementById(ENTRY_HOST_ID);
    if (existing) existing.remove();

    entryHost = document.createElement('div');
    entryHost.id = ENTRY_HOST_ID;
    entryShadow = entryHost.attachShadow({ mode: 'open' });

    const styleEl = document.createElement('style');
    styleEl.textContent = ENTRY_CSS;
    entryShadow.appendChild(styleEl);

    const kbdTitle = IS_MAC ? '⌘⇧K' : 'Ctrl+Shift+K';

    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="qw-pill-anchor" data-role="pill-anchor">
        <button type="button" class="qw-pill-btn" data-role="pill-btn" title="外观与皮肤设置 (${kbdTitle}) · 可上下拖拽位置" aria-label="打开外观与皮肤设置 (${kbdTitle})">
          <span class="qw-pill-grip" aria-hidden="true">${GRIP_SVG}</span>
          <span class="qw-pill-icon" aria-hidden="true">${PALETTE_SVG}</span>
          <span class="qw-pill-label" data-role="pill-label">皮肤</span>
          <span class="qw-pill-skin" data-role="pill-skin">青花星穹</span>
          <i class="qw-pill-dot" aria-hidden="true"></i>
        </button>
      </div>
      <div class="qw-hook-toast" data-role="hook-toast" role="status" aria-live="polite"></div>
    `;
    while (wrap.firstChild) {
      entryShadow.appendChild(wrap.firstChild);
    }

    (document.documentElement || document.body).appendChild(entryHost);

    pillAnchor = entryShadow.querySelector('[data-role="pill-anchor"]');
    pillBtn = entryShadow.querySelector('[data-role="pill-btn"]');
    pillLabelEl = entryShadow.querySelector('[data-role="pill-label"]');
    pillSkinEl = entryShadow.querySelector('[data-role="pill-skin"]');
    toastEl = entryShadow.querySelector('[data-role="hook-toast"]');

    currentBottomPx = loadSavedBottom();
    applyPillPosition();

    // Pointer-based vertical drag along left edge + clean click detection
    pillBtn.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      dragging = true;
      didDragMove = false;
      dragStartY = e.clientY;
      dragStartX = e.clientX;
      dragStartBottom = currentBottomPx;
      pillAnchor.classList.add('is-dragging');
      try {
        pillBtn.setPointerCapture(e.pointerId);
      } catch (_) {}
    });

    pillBtn.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dy = e.clientY - dragStartY;
      const dx = e.clientX - dragStartX;
      if (!didDragMove && Math.hypot(dx, dy) > 5) {
        didDragMove = true;
      }
      if (didDragMove) {
        currentBottomPx = dragStartBottom - dy;
        applyPillPosition();
      }
    });

    const endDrag = e => {
      if (!dragging) return;
      dragging = false;
      pillAnchor.classList.remove('is-dragging');
      try {
        if (pillBtn.hasPointerCapture && pillBtn.hasPointerCapture(e.pointerId)) {
          pillBtn.releasePointerCapture(e.pointerId);
        }
      } catch (_) {}
      if (didDragMove) {
        saveBottom(currentBottomPx);
      }
    };

    pillBtn.addEventListener('pointerup', endDrag);
    pillBtn.addEventListener('pointercancel', endDrag);

    pillBtn.addEventListener('click', e => {
      if (didDragMove) {
        didDragMove = false;
        e.preventDefault();
        return;
      }
      if (runtime && typeof runtime.openSettings === 'function') {
        runtime.openSettings();
      }
    });
  }

  function onWindowResize() {
    applyPillPosition();
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || '').trim().replace(/^#/, '');
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.slice(0, 6);
    if (!/^[0-9a-f]{6}$/i.test(full)) return '';
    const n = parseInt(full, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }

  function sync() {
    if (!runtime) return;
    ensureEntryPillMounted();

    const settings = (typeof runtime.getSettings === 'function' ? runtime.getSettings() : {}) || {};
    const catalog = (typeof runtime.getCatalog === 'function' ? runtime.getCatalog() : []) || [];
    const showEntry = settings.showEntryButton !== false;
    const enabled = settings.enabled !== false;
    const activeSkin = catalog.find(s => s && s.id === settings.activeSkinId) || catalog[0] || null;
    const nativeActive = !enabled || isNativeSkin(activeSkin);

    if (pillAnchor) {
      pillAnchor.classList.toggle('is-hidden', !showEntry);
      pillAnchor.classList.toggle('is-off', nativeActive);

      const ground = nativeActive
        ? (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light')
        : (activeSkin && (activeSkin.baseGround || activeSkin.ground)) || 'dark';
      pillAnchor.classList.toggle('is-light', ground === 'light');

      // Adapt accent color & border tint cleanly to active skin's tuning/tokens
      let accent = '#e5b969';
      if (nativeActive) {
        accent = '#426eff';
      } else if (activeSkin) {
        const tuning = typeof runtime.getEffectiveTuning === 'function' ? runtime.getEffectiveTuning(activeSkin) : null;
        accent =
          (tuning && tuning.accent) ||
          (activeSkin.tokens && activeSkin.tokens['--ty-theme-primary']) ||
          '#e5b969';
      }
      pillAnchor.style.setProperty('--pill-accent', accent);
      const borderTint = hexToRgba(accent, ground === 'light' ? 0.28 : 0.36);
      const borderHover = hexToRgba(accent, ground === 'light' ? 0.56 : 0.66);
      const hoverRing = hexToRgba(accent, ground === 'light' ? 0.14 : 0.18);
      if (borderTint) pillAnchor.style.setProperty('--pill-border', borderTint);
      if (borderHover) pillAnchor.style.setProperty('--pill-border-hover', borderHover);
      if (hoverRing) pillAnchor.style.setProperty('--pill-hover-ring', hoverRing);
    }

    if (pillLabelEl) {
      pillLabelEl.textContent = nativeActive ? '皮肤' : '皮肤';
    }
    if (pillSkinEl) {
      pillSkinEl.textContent = !enabled
        ? '已关闭'
        : activeSkin
          ? `· ${activeSkin.name || activeSkin.id}`
          : '';
    }
  }

  function mount(rt) {
    if (mounted) {
      destroy();
    }
    runtime = rt || globalThis.__QWEN_SKIN_RUNTIME__ || null;
    mounted = true;

    ensureEntryPillMounted();
    // Global keyboard shortcuts (⌘⇧K / ⌘⇧0) are handled authoritatively by content.js
    // to prevent duplicate capture-phase toggles on the same window EventTarget.
    window.addEventListener('resize', onWindowResize, { passive: true });

    if (document.body) {
      startObserver();
    } else {
      document.addEventListener('DOMContentLoaded', startObserver, { once: true });
    }

    if (runtime && typeof runtime.subscribe === 'function') {
      unsubscribe = runtime.subscribe(() => {
        sync();
      });
    }

    sync();
    return api;
  }

  function destroy() {
    mounted = false;

    window.removeEventListener('resize', onWindowResize);
    if (avoidanceRaf) {
      cancelAnimationFrame(avoidanceRaf);
      avoidanceRaf = 0;
    }
    document.removeEventListener('DOMContentLoaded', startObserver);

    if (typeof unsubscribe === 'function') {
      try {
        unsubscribe();
      } catch (_) {}
      unsubscribe = null;
    }

    if (observer) {
      try {
        observer.disconnect();
      } catch (_) {}
      observer = null;
    }

    if (scanTimer) {
      clearTimeout(scanTimer);
      scanTimer = null;
    }

    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }

    injectedItems.forEach(node => {
      try {
        if (node && node.parentNode) node.parentNode.removeChild(node);
      } catch (_) {}
    });
    injectedItems.clear();

    // Defensive cleanup for any lingering injected nodes
    try {
      const leftovers = document.querySelectorAll(`[${MENU_ITEM_ATTR}="1"]`);
      for (let i = 0; i < leftovers.length; i++) {
        leftovers[i].remove();
      }
    } catch (_) {}

    if (entryHost && entryHost.parentNode) {
      entryHost.parentNode.removeChild(entryHost);
    }
    entryHost = null;
    entryShadow = null;
    pillAnchor = null;
    pillBtn = null;
    pillLabelEl = null;
    pillSkinEl = null;
    toastEl = null;
  }

  const api = {
    mount,
    sync,
    destroy
  };

  globalThis.__QWEN_SKIN_SETTINGS_HOOK__ = api;
})();
