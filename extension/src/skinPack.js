/* ==========================================================================
   Qwen Skin Studio · Portable Skin Pack Engine (skinPack.js)
   --------------------------------------------------------------------------
   Zero-dependency browser ZIP codec, manifest validator/normalizer,
   security scanner, and external AI authoring prompt generator for
   `.qwskin.zip` / `.json` portable skin packs.
   Exposes `globalThis.__QWEN_SKIN_PACK__`.
   ========================================================================== */
(function (root) {
  'use strict';

  const SKIN_PACK_EXTENSION = '.qwskin.zip';
  const MAX_ZIP_BYTES = 18 * 1024 * 1024; // 18 MB
  const MAX_JSON_BYTES = 1 * 1024 * 1024; // 1 MB
  const MAX_UNCOMPRESSED_BYTES = 30 * 1024 * 1024; // 30 MB
  const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB per image
  const MAX_ZIP_ENTRIES = 24;

  const IMAGE_EXT_RE = /\.(?:png|jpe?g|webp)$/i;
  const SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
  const VALID_TOKEN_KEY_RE = /^--(?:ty|qw)-[a-z0-9-]+$/i;
  const FORBIDDEN_CSS_RE = /[;{}<>\\]|\/\*|\burl\s*\(|@import\b|expression\s*\(|javascript\s*:|[\r\n]/i;
  const VALID_ASSET_SLOTS = ['wallpaper', 'introImage', 'introPortrait', 'mascotChibi', 'mascotFullbody'];
  const VALID_INTRO_STYLES = new Set([
    'porcelain',
    'porcelain-starlight',
    'milktea',
    'cloud-milktea',
    'neon',
    'neon-cyber',
    'sakura',
    'sakura-twilight',
    'ink',
    'ink-jade',
    'amber',
    'amber-atelier',
    'veil',
    'velvet-veil',
    'breeze'
  ]);
  const LIGHT_INTRO_STYLES = new Set(['milktea', 'cloud-milktea', 'ink', 'ink-jade', 'breeze']);
  const VALID_PARTICLE_TYPES = new Set(['stardust', 'pearls', 'cyber', 'sakura', 'inkgold', 'embers']);

  /* ---------------- CRC32 ---------------- */

  const CRC_TABLE = (() => {
    const tbl = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      tbl[i] = c >>> 0;
    }
    return tbl;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  /* ---------------- Image Magic Bytes Detection ---------------- */

  // Does the image carry an alpha channel at all? Mascots are masked by their alpha, so an opaque mascot renders as a
  // solid box. PNG: colour type 4/6 or a tRNS chunk; WebP: VP8X alpha flag or lossless VP8L; JPEG never has alpha.
  function hasAlphaChannel(bytes, mime) {
    try {
      if (mime === 'image/png') {
        if (bytes.length > 25 && (bytes[25] === 4 || bytes[25] === 6)) return true;
        for (let i = 8; i + 8 <= bytes.length && i < 1 << 20;) {
          const len = ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0;
          const type = String.fromCharCode(bytes[i + 4], bytes[i + 5], bytes[i + 6], bytes[i + 7]);
          if (type === 'tRNS') return true;
          if (type === 'IDAT' || type === 'IEND') return false;
          i += 12 + len;
        }
        return false;
      }
      if (mime === 'image/webp') {
        const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
        if (chunk === 'VP8L') return true;
        if (chunk === 'VP8X') return (bytes[20] & 0x10) !== 0;
        return false;
      }
    } catch (_) {}
    return false;
  }

  function detectImageMime(bytes) {
    if (!bytes || bytes.length < 12) return null;
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    ) {
      return 'image/png';
    }
    // JPEG: FF D8 FF
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return 'image/jpeg';
    }
    // WebP: RIFF....WEBP
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return 'image/webp';
    }
    return null;
  }

  function mimeToExt(mime) {
    if (mime === 'image/png') return 'png';
    if (mime === 'image/webp') return 'webp';
    return 'jpg';
  }

  /* ---------------- Path & Slug Sanitization ---------------- */

  function normalizeAssetPath(raw) {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim().replace(/\\/g, '/');
    if (!trimmed || trimmed.length > 240) return null;
    if (/[\x00-\x1f\x7f]/.test(trimmed)) return null;
    if (trimmed.startsWith('/') || SCHEME_RE.test(trimmed)) return null;
    const stripped = trimmed.replace(/^(?:\.\/)+/, '');
    if (!stripped) return null;
    const segs = stripped.split('/');
    if (segs.length > 3) return null;
    if (segs.some(s => !s || s === '.' || s === '..')) return null;
    if (segs.length > 1 && segs[0] !== 'assets') return null;
    const filename = segs[segs.length - 1];
    if (!IMAGE_EXT_RE.test(filename)) return null;
    return segs.join('/');
  }

  function slugifyId(raw, fallback = 'custom-skin') {
    const cleaned = String(raw || '')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    if (!cleaned || cleaned === 'native' || cleaned === 'native-light' || cleaned === 'replace-with-unique-skin-slug') {
      return fallback;
    }
    return cleaned;
  }

  /* ---------------- Zero-Dep Browser ZIP Reader & Writer ---------------- */

  function isZipMagic(bytes) {
    return (
      bytes &&
      bytes.length >= 4 &&
      bytes[0] === 0x50 &&
      bytes[1] === 0x4b &&
      (bytes[2] === 0x03 || bytes[2] === 0x05) &&
      (bytes[3] === 0x04 || bytes[3] === 0x06)
    );
  }

  async function inflateRawBytes(compressed, expectedSize, maxAllowedBytes) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('当前浏览器环境不支持 DecompressionStream，请升级至 Chromium 103+');
    }
    const hardLimit = Number.isFinite(maxAllowedBytes) && maxAllowedBytes > 0
      ? maxAllowedBytes
      : MAX_UNCOMPRESSED_BYTES;
    if (expectedSize >= 0 && expectedSize > hardLimit) {
      throw new Error('压缩包条目解压体积超过安全上限');
    }
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([compressed]).stream().pipeThrough(ds);
    const reader = stream.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;
        total += value.byteLength;
        if (total > hardLimit || (expectedSize >= 0 && total > expectedSize)) {
          try { await reader.cancel(); } catch (_) {}
          throw new Error('检测到异常压缩率（疑似 ZIP 炸弹），已中止解压');
        }
        chunks.push(value);
      }
    } finally {
      try { reader.releaseLock(); } catch (_) {}
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.byteLength;
    }
    if (expectedSize >= 0 && out.length !== expectedSize) {
      throw new Error('压缩包条目解压大小不匹配，文件可能已损坏');
    }
    return out;
  }

  async function deflateRawBytes(rawBytes) {
    if (typeof CompressionStream !== 'function') {
      return { data: rawBytes, method: 0 };
    }
    try {
      const cs = new CompressionStream('deflate-raw');
      const stream = new Blob([rawBytes]).stream().pipeThrough(cs);
      const ab = await new Response(stream).arrayBuffer();
      const compressed = new Uint8Array(ab);
      if (compressed.length < rawBytes.length) {
        return { data: compressed, method: 8 };
      }
    } catch (_) {
      // Fallback safely to Store mode
    }
    return { data: rawBytes, method: 0 };
  }

  async function parseZipArchive(bytes) {
    if (!bytes || bytes.length < 22) {
      throw new Error('ZIP 文件过小或格式不完整');
    }
    if (bytes.length > MAX_ZIP_BYTES) {
      throw new Error(`皮肤压缩包不能超过 ${Math.round(MAX_ZIP_BYTES / 1024 / 1024)} MB`);
    }

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    // Locate End of Central Directory (EOCD: 0x06054b50)
    const minPos = Math.max(0, bytes.length - 65557);
    let eocdOffset = -1;
    for (let pos = bytes.length - 22; pos >= minPos; pos--) {
      if (
        bytes[pos] === 0x50 &&
        bytes[pos + 1] === 0x4b &&
        bytes[pos + 2] === 0x05 &&
        bytes[pos + 3] === 0x06
      ) {
        eocdOffset = pos;
        break;
      }
    }
    if (eocdOffset < 0) {
      throw new Error('无效的 ZIP 压缩包（未找到中央目录）');
    }

    const diskNumber = view.getUint16(eocdOffset + 4, true);
    const cdStartDisk = view.getUint16(eocdOffset + 6, true);
    const totalEntries = view.getUint16(eocdOffset + 10, true);
    const cdSize = view.getUint32(eocdOffset + 12, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);

    if (diskNumber !== 0 || cdStartDisk !== 0) {
      throw new Error('不支持分卷 ZIP 压缩包');
    }
    if (totalEntries === 0xffff || cdOffset === 0xffffffff || cdSize === 0xffffffff) {
      throw new Error('不支持 ZIP64 超大压缩包');
    }
    if (totalEntries > MAX_ZIP_ENTRIES * 3) {
      throw new Error(`压缩包条目数过多（上限 ${MAX_ZIP_ENTRIES} 个有效文件）`);
    }
    if (cdOffset + cdSize > bytes.length) {
      throw new Error('ZIP 中央目录越界');
    }

    const decoder = new TextDecoder('utf-8');
    const rawEntries = [];
    let cursor = cdOffset;
    let totalUncompressed = 0;

    for (let i = 0; i < totalEntries; i++) {
      if (cursor + 46 > bytes.length) {
        throw new Error('ZIP 中央目录记录截断');
      }
      if (view.getUint32(cursor, true) !== 0x02014b50) {
        throw new Error('ZIP 中央目录签名无效');
      }

      const flags = view.getUint16(cursor + 8, true);
      const method = view.getUint16(cursor + 10, true);
      const expectedCrc = view.getUint32(cursor + 16, true);
      const compressedSize = view.getUint32(cursor + 20, true);
      const uncompressedSize = view.getUint32(cursor + 24, true);
      const nameLen = view.getUint16(cursor + 28, true);
      const extraLen = view.getUint16(cursor + 30, true);
      const commentLen = view.getUint16(cursor + 32, true);
      const localHeaderOffset = view.getUint32(cursor + 42, true);

      if ((flags & 1) !== 0) {
        throw new Error('不支持加密的 ZIP 压缩包');
      }
      const nameStart = cursor + 46;
      const nameEnd = nameStart + nameLen;
      if (nameEnd + extraLen + commentLen > bytes.length) {
        throw new Error('ZIP 文件名越界');
      }
      const rawName = decoder.decode(bytes.subarray(nameStart, nameEnd)).replace(/\\/g, '/');
      cursor = nameEnd + extraLen + commentLen;

      // Skip directories and macOS Finder metadata junk
      if (!rawName || rawName.endsWith('/')) continue;
      if (rawName.startsWith('__MACOSX/') || rawName.includes('/__MACOSX/')) continue;
      const baseName = rawName.split('/').pop() || '';
      if (baseName === '.DS_Store' || baseName.startsWith('._')) continue;

      if (rawEntries.length >= MAX_ZIP_ENTRIES) {
        throw new Error(`压缩包有效文件数量超过上限（最多 ${MAX_ZIP_ENTRIES} 个）`);
      }

      if (method !== 0 && method !== 8) {
        throw new Error(`不支持的 ZIP 压缩算法（method=${method}），请使用标准 zip 打包`);
      }

      if (method === 0 && compressedSize !== uncompressedSize) {
        throw new Error(`文件 "${rawName}" 未压缩长度字段不一致，压缩包可能已篡改`);
      }

      const remainingBudget = MAX_UNCOMPRESSED_BYTES - totalUncompressed;
      if (uncompressedSize > remainingBudget) {
        throw new Error(`解压后总体积超过 ${Math.round(MAX_UNCOMPRESSED_BYTES / 1024 / 1024)} MB 安全上限`);
      }

      // Read local file header
      if (localHeaderOffset + 30 > bytes.length) {
        throw new Error('ZIP 本地文件头越界');
      }
      if (view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
        throw new Error('ZIP 本地文件头签名无效');
      }
      const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
      const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > bytes.length) {
        throw new Error('ZIP 条目数据越界');
      }

      const slice = bytes.subarray(dataStart, dataEnd);
      const content = method === 0
        ? new Uint8Array(slice)
        : await inflateRawBytes(slice, uncompressedSize, remainingBudget);

      totalUncompressed += content.length;
      if (totalUncompressed > MAX_UNCOMPRESSED_BYTES) {
        throw new Error(`解压后总体积超过 ${Math.round(MAX_UNCOMPRESSED_BYTES / 1024 / 1024)} MB 安全上限`);
      }

      if (crc32(content) !== expectedCrc) {
        throw new Error(`文件 "${rawName}" CRC32 校验失败，压缩包可能损坏`);
      }

      rawEntries.push({ name: rawName.replace(/^\/+/, ''), bytes: content });
    }

    if (rawEntries.length === 0) {
      throw new Error('ZIP 压缩包内没有有效文件');
    }

    // Auto-strip single top-level wrapper folder (e.g. Finder Compress / GitHub ZIP)
    const firstSegs = rawEntries.map(e => (e.name.includes('/') ? e.name.split('/')[0] : ''));
    const commonRoot = firstSegs[0];
    const shouldStripRoot =
      commonRoot &&
      commonRoot !== 'assets' &&
      firstSegs.every(seg => seg === commonRoot) &&
      rawEntries.every(e => e.name.startsWith(commonRoot + '/'));

    const entries = new Map();
    for (const item of rawEntries) {
      const normalized = shouldStripRoot ? item.name.slice(commonRoot.length + 1) : item.name;
      if (!normalized || normalized.includes('..')) {
        throw new Error(`检测到不安全的压缩包路径: ${item.name}`);
      }
      entries.set(normalized, item.bytes);
    }

    return entries;
  }

  async function buildZipArchive(fileEntries) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const item of fileEntries) {
      const nameBytes = encoder.encode(item.name);
      const src = item.bytes != null ? item.bytes : item.data;
      const rawBytes = src instanceof Uint8Array ? src : new Uint8Array(src || 0);
      const checksum = crc32(rawBytes);

      let payload = rawBytes;
      let method = 0;
      if (item.compress) {
        const res = await deflateRawBytes(rawBytes);
        payload = res.data;
        method = res.method;
      }

      // Local file header (30 bytes + name)
      const lh = new Uint8Array(30 + nameBytes.length);
      const lhv = new DataView(lh.buffer);
      lhv.setUint32(0, 0x04034b50, true);
      lhv.setUint16(4, 20, true); // version needed
      lhv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lhv.setUint16(8, method, true);
      lhv.setUint16(10, 0, true);
      lhv.setUint16(12, 0, true);
      lhv.setUint32(14, checksum, true);
      lhv.setUint32(18, payload.length, true);
      lhv.setUint32(22, rawBytes.length, true);
      lhv.setUint16(26, nameBytes.length, true);
      lhv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      localParts.push(lh, payload);

      // Central directory header (46 bytes + name)
      const ch = new Uint8Array(46 + nameBytes.length);
      const chv = new DataView(ch.buffer);
      chv.setUint32(0, 0x02014b50, true);
      chv.setUint16(4, 20, true);
      chv.setUint16(6, 20, true);
      chv.setUint16(8, 0x0800, true);
      chv.setUint16(10, method, true);
      chv.setUint16(12, 0, true);
      chv.setUint16(14, 0, true);
      chv.setUint32(16, checksum, true);
      chv.setUint32(20, payload.length, true);
      chv.setUint32(24, rawBytes.length, true);
      chv.setUint16(28, nameBytes.length, true);
      chv.setUint16(30, 0, true);
      chv.setUint16(32, 0, true);
      chv.setUint16(34, 0, true);
      chv.setUint16(36, 0, true);
      chv.setUint32(38, 0, true);
      chv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);

      centralParts.push(ch);
      offset += lh.length + payload.length;
    }

    const cdStart = offset;
    let cdSize = 0;
    for (const ch of centralParts) cdSize += ch.length;

    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, fileEntries.length, true);
    ev.setUint16(10, fileEntries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, cdStart, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
  }

  /* ---------------- Smart Manifest Validator & Token Compiler ---------------- */

  function parseValidColorToHex(raw) {
    if (typeof raw !== 'string') return null;
    const s = raw.trim();
    const hexMatch = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
    if (hexMatch) {
      let h = hexMatch[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return `#${h.slice(0, 6).toLowerCase()}`;
    }
    const rgbMatch = s.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(?:0|1(?:\.0+)?|0?\.\d+))?\s*\)$/i);
    if (rgbMatch) {
      const r = Math.min(255, Math.max(0, Number(rgbMatch[1])));
      const g = Math.min(255, Math.max(0, Number(rgbMatch[2])));
      const b = Math.min(255, Math.max(0, Number(rgbMatch[3])));
      const toHex = n => n.toString(16).padStart(2, '0');
      return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    }
    return null;
  }

  function assertSafeParsedObject(node, depth = 0) {
    if (depth > 10 || node == null) return;
    if (typeof node === 'string') {
      if (/\burl\s*\(|@import\b|expression\s*\(|javascript\s*:/i.test(node)) {
        throw new Error('skin.json 解析后的字段含禁止的安全关键字（url( / @import / expression / javascript:）');
      }
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) assertSafeParsedObject(item, depth + 1);
      return;
    }
    if (typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        if (/\burl\s*\(|@import\b|expression\s*\(|javascript\s*:/i.test(k)) {
          throw new Error('skin.json 字段键名含禁止的安全关键字');
        }
        assertSafeParsedObject(v, depth + 1);
      }
    }
  }

  const CORE_COLOR_TOKENS = new Set([
    '--ty-theme-primary',
    '--ty-color-primary',
    '--ty-background-base',
    '--ty-background-pc-sidebar',
    '--ty-background-card',
    '--ty-background-input',
    '--ty-text-primary',
    '--ty-text-secondary',
    '--ty-text-caption',
    '--ty-text-on-inverse'
  ]);

  function sanitizeTokens(rawTokens, baseGround) {
    const isDark = baseGround !== 'light';
    const tokenEngine = root.__QWEN_SKIN_TOKEN_ENGINE__;
    const cu = tokenEngine && tokenEngine.colorUtils;

    if (!rawTokens || typeof rawTokens !== 'object' || Array.isArray(rawTokens)) {
      throw new Error('skin.json 缺少有效的 tokens 对象');
    }

    const clean = {};
    for (const [k, v] of Object.entries(rawTokens)) {
      if (typeof k !== 'string' || !VALID_TOKEN_KEY_RE.test(k) || k.length > 80) {
        throw new Error(`不允许的 Token 键名 "${k}"（仅允许合法的 --ty-* / --qw-* 语义变量名）`);
      }
      if (typeof v !== 'string' || !v.trim()) {
        throw new Error(`Token "${k}" 的值必须为非空字符串`);
      }
      if (FORBIDDEN_CSS_RE.test(v)) {
        throw new Error(`Token "${k}" 含禁止的安全字符或外链规则`);
      }
      const trimmed = v.trim();
      if (CORE_COLOR_TOKENS.has(k) && !parseValidColorToHex(trimmed)) {
        throw new Error(`核心颜色 Token "${k}" 格式不支持（请使用 #RRGGBB 或 rgba(r,g,b,a)）：${trimmed}`);
      }
      clean[k] = trimmed;
    }

    // Derive missing core tokens gracefully so external AIs only need ~8 core variables
    const accent = clean['--ty-theme-primary'] || clean['--ty-color-primary'] || (isDark ? '#e5b969' : '#426eff');
    const baseBg = clean['--ty-background-base'] || (isDark ? '#0e1224' : '#f7f6fc');
    const sidebarBg = clean['--ty-background-pc-sidebar'] || (isDark ? (cu ? cu.mix(baseBg, '#000000', 0.72) : '#090c1a') : (cu ? cu.mix(baseBg, '#dfe4f2', 0.65) : '#f0f1f8'));
    const cardBg = clean['--ty-background-card'] || clean['--ty-background-input'] || (isDark ? (cu ? cu.mix(baseBg, '#ffffff', 0.90) : '#161e3d') : '#ffffff');
    const userQueryBg = clean['--ty-background-user-query'] || (isDark ? (cu ? cu.mix(cardBg, accent, 0.80) : '#222d5a') : (cu ? cu.mix('#ffffff', accent, 0.86) : '#ebf3ff'));
    const textPrimary = clean['--ty-text-primary'] || (isDark ? '#f4f6ff' : '#1b1f2a');
    const textSecondary = clean['--ty-text-secondary'] || (isDark ? '#c4cee8' : '#4a5268');
    const textCaption = clean['--ty-text-caption'] || (isDark ? '#94a2c7' : '#717a94');
    const inverseInk = clean['--ty-text-on-inverse'] || (cu ? cu.pickInverseText(accent) : isDark ? '#101426' : '#ffffff');

    const derived = {
      '--ty-theme-primary': accent,
      '--ty-color-primary': accent,
      '--ty-text-theme': clean['--ty-text-theme'] || accent,
      '--ty-text-link': clean['--ty-text-link'] || (isDark ? '#7ba3ff' : accent),
      '--ty-background-base': baseBg,
      '--ty-color-bg-base': baseBg,
      '--ty-background-primary': clean['--ty-background-primary'] || cardBg,
      '--ty-background-pc-sidebar': sidebarBg,
      '--ty-background-area': clean['--ty-background-area'] || cardBg,
      '--ty-background-card': cardBg,
      '--ty-background-answer-card': clean['--ty-background-answer-card'] || cardBg,
      '--ty-background-input': clean['--ty-background-input'] || cardBg,
      '--ty-background-pop': clean['--ty-background-pop'] || cardBg,
      '--ty-background-floating': clean['--ty-background-floating'] || cardBg,
      '--ty-background-menu': clean['--ty-background-menu'] || cardBg,
      '--ty-background-capsule': clean['--ty-background-capsule'] || cardBg,
      '--ty-background-setting': clean['--ty-background-setting'] || sidebarBg,
      '--ty-background-user-query': userQueryBg,
      '--ty-background-button': accent,
      '--ty-background-button-hover': clean['--ty-background-button-hover'] || accent,
      '--ty-background-black-button': accent,
      '--ty-text-primary': textPrimary,
      '--ty-text-line-base': textPrimary,
      '--ty-color-text-line': textPrimary,
      '--ty-text-secondary': textSecondary,
      '--ty-text-caption': textCaption,
      '--ty-text-on-inverse': inverseInk
    };

    return { ...derived, ...clean };
  }

  function normalizeManifest(rawManifest, hasWallpaperAsset, introNotes = []) {
    if (!rawManifest || typeof rawManifest !== 'object' || Array.isArray(rawManifest)) {
      throw new Error('皮肤清单顶层必须是 JSON 对象');
    }
    const schemaVer = rawManifest.schemaVersion == null ? 1 : Number(rawManifest.schemaVersion);
    if (schemaVer !== 1) {
      throw new Error(`不支持的 schemaVersion: ${rawManifest.schemaVersion}（当前仅支持 1）`);
    }

    const baseGround = rawManifest.baseGround === 'light' ? 'light' : 'dark';
    const name = String(rawManifest.name || '').trim().slice(0, 40);
    if (!name) {
      throw new Error('skin.json 缺少有效的皮肤名称 "name"');
    }
    const id = slugifyId(rawManifest.id || name, 'custom-skin');
    const subtitle = String(rawManifest.subtitle || (baseGround === 'light' ? '浅色自定义主题' : '暗色自定义主题'))
      .trim()
      .slice(0, 48);
    const description = String(rawManifest.description || '外部导入的自定义千问主题皮肤。')
      .trim()
      .slice(0, 180);
    const badge = String(rawManifest.badge || '自定义').trim().slice(0, 16);

    const tokens = sanitizeTokens(rawManifest.tokens, baseGround);
    const accent = tokens['--ty-theme-primary'];

    const rawDefaults = (rawManifest.defaults && typeof rawManifest.defaults === 'object') ? rawManifest.defaults : {};
    const clampNum = (v, min, max, fb) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;
    };
    const radiusStyle = ['sharp', 'balanced', 'soft'].includes(rawDefaults.radiusStyle)
      ? rawDefaults.radiusStyle
      : 'soft';
    const mascotMode = ['none', 'chibi', 'fullbody'].includes(rawDefaults.mascotMode)
      ? rawDefaults.mascotMode
      : 'none';

    const defaults = {
      wpOpacity: clampNum(rawDefaults.wpOpacity, 0.1, 1, hasWallpaperAsset ? 0.88 : 0.85),
      wpBlur: Math.round(clampNum(rawDefaults.wpBlur, 0, 14, 0)),
      surfaceOpacity: clampNum(rawDefaults.surfaceOpacity, 0.45, 0.98, 0.82),
      scrimOpacity: clampNum(rawDefaults.scrimOpacity, 0, 1, baseGround === 'light' ? 0.52 : 0.7),
      wpPosX: Math.round(clampNum(rawDefaults.wpPosX, 35, 100, 80)),
      radiusStyle,
      mascotMode,
      mascotOpacity: clampNum(rawDefaults.mascotOpacity, 0.2, 1, 0.9),
      particles: rawDefaults.particles !== false,
      clickEffects: rawDefaults.clickEffects !== false,
      parallax: rawDefaults.parallax !== false
    };

    // Particle theme (ambientEngine requires pure #RRGGBB hex strings for Canvas addColorStop)
    const accentHex = parseValidColorToHex(accent) || (baseGround === 'light' ? '#5b5ce6' : '#e5b969');
    const linkHex = parseValidColorToHex(tokens['--ty-text-link']) || accentHex;
    const rawPt = (rawManifest.particleTheme && typeof rawManifest.particleTheme === 'object') ? rawManifest.particleTheme : {};
    const ptType = VALID_PARTICLE_TYPES.has(rawPt.type)
      ? rawPt.type
      : baseGround === 'light'
        ? 'pearls'
        : 'stardust';
    const ptColors = Array.isArray(rawPt.colors) && rawPt.colors.length
      ? rawPt.colors.map(parseValidColorToHex).filter(Boolean).slice(0, 4)
      : [accentHex, linkHex, '#ffffff'];
    const particleTheme = {
      type: ptType,
      colors: ptColors.length ? ptColors : [accentHex, '#ffffff'],
      count: Math.round(clampNum(rawPt.count, 10, 48, 28))
    };

    // Intro config (optional)
    let intro = null;
    if (rawManifest.intro && typeof rawManifest.intro === 'object') {
      const styleRaw = String(rawManifest.intro.style || '').trim();
      let style = VALID_INTRO_STYLES.has(styleRaw)
        ? styleRaw
        : baseGround === 'light'
          ? 'milktea'
          : 'porcelain';
      // Each intro style has a fixed stage: a dark-stage style (white title) on a light skin — or the reverse — leaves
      // the title unreadable, so switch to the matching group's default and tell the user
      if ((baseGround === 'light') !== LIGHT_INTRO_STYLES.has(style)) {
        const fixed = baseGround === 'light' ? 'milktea' : 'porcelain';
        introNotes.push(`开场风格「${style}」是${baseGround === 'light' ? '暗场白字' : '浅底深字'}，与${baseGround === 'light' ? '浅' : '暗'}色皮不匹配，已改为「${fixed}」`);
        style = fixed;
      }
      const normPoint = pt => {
        if (!pt || typeof pt !== 'object') return null;
        const x = Number(pt.x), y = Number(pt.y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
        return { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
      };
      intro = {
        style,
        kicker: String(rawManifest.intro.kicker || `QWEN SKIN · ${id.toUpperCase()}`).trim().slice(0, 64),
        title: String(rawManifest.intro.title || name).trim().slice(0, 40),
        line: String(rawManifest.intro.line || `「${name} 已就绪，开始今天的创作吧！」`).trim().slice(0, 100)
      };
      const focus = normPoint(rawManifest.intro.focus);
      const anchor = normPoint(rawManifest.intro.anchor);
      if (focus) intro.focus = focus;
      if (anchor) intro.anchor = anchor;
      if (typeof rawManifest.intro.subtitle === 'string' && rawManifest.intro.subtitle.trim()) {
        intro.subtitle = rawManifest.intro.subtitle.trim().slice(0, 40);
      }
      const wallpaperFocus = normPoint(rawManifest.intro.wallpaperFocus);
      if (wallpaperFocus) intro.wallpaperFocus = wallpaperFocus;
      if (rawManifest.intro.bridge === 'curtain' || rawManifest.intro.bridge === 'none') intro.bridge = rawManifest.intro.bridge;
      const curtainHex = parseValidColorToHex(rawManifest.intro.curtainColor);
      if (curtainHex) intro.curtainColor = curtainHex;
      if (rawManifest.intro.titleAlign === 'right') intro.titleAlign = 'right';
      if (Array.isArray(rawManifest.intro.crops)) {
        const crops = rawManifest.intro.crops
          .map(c => {
            const pt = normPoint(c);
            const z = Number(c && c.z);
            return pt ? { ...pt, z: Number.isFinite(z) ? Math.min(4, Math.max(1.4, z)) : 2.5 } : null;
          })
          .filter(Boolean)
          .slice(0, 4);
        if (crops.length === 4) intro.crops = crops;
      }
    }

    const accentPresets = Array.isArray(rawManifest.accentPresets) && rawManifest.accentPresets.length
      ? rawManifest.accentPresets.map(parseValidColorToHex).filter(Boolean).slice(0, 6)
      : [accentHex];
    if (!accentPresets.length) accentPresets.push(accentHex);

    const mascotLines = Array.isArray(rawManifest.mascotLines) && rawManifest.mascotLines.length
      ? rawManifest.mascotLines.filter(l => typeof l === 'string' && l.trim()).map(l => l.trim().slice(0, 80)).slice(0, 5)
      : [`「${name}」已激活，随时按 ⌘⇧K 调整外观参数 ✨`];

    return {
      schemaVersion: 1,
      id,
      order: 100,
      isCustom: true,
      name,
      subtitle,
      badge,
      baseGround,
      description,
      assets: {},
      intro,
      defaults,
      particleTheme,
      tokens,
      accentPresets,
      mascotLines
    };
  }

  /* ---------------- Two-Stage Dry-Run Inspect ---------------- */

  async function inspectSkinPack(input, filename = '') {
    let rawBytes = null;
    let isTextJson = false;

    if (typeof input === 'string') {
      isTextJson = true;
      rawBytes = new TextEncoder().encode(input);
    } else if (input instanceof Blob) {
      if (!filename && typeof input.name === 'string') filename = input.name;
      if (input.size > MAX_ZIP_BYTES) {
        throw new Error(`文件体积超过上限（最大 ${Math.round(MAX_ZIP_BYTES / 1024 / 1024)} MB）`);
      }
      rawBytes = new Uint8Array(await input.arrayBuffer());
    } else if (input instanceof ArrayBuffer) {
      rawBytes = new Uint8Array(input);
    } else if (input instanceof Uint8Array) {
      rawBytes = input;
    } else {
      throw new Error('请传入 .qwskin.zip 文件、.json 文件或皮肤 JSON 文本');
    }

    if (!rawBytes || rawBytes.length === 0) {
      throw new Error('文件为空');
    }

    const isZip = !isTextJson && isZipMagic(rawBytes);
    let rawManifestText = '';
    let zipEntries = null;

    if (isZip) {
      zipEntries = await parseZipArchive(rawBytes);
      const manifestKey = ['skin.json', 'theme.json', 'manifest.json'].find(k => zipEntries.has(k));
      if (!manifestKey) {
        throw new Error('ZIP 包中未找到 skin.json（或 theme.json / manifest.json）');
      }
      const mBytes = zipEntries.get(manifestKey);
      if (mBytes.length > MAX_JSON_BYTES) {
        throw new Error('skin.json 体积超过 1 MB 上限');
      }
      rawManifestText = new TextDecoder('utf-8').decode(mBytes);
    } else {
      if (rawBytes.length > MAX_JSON_BYTES) {
        throw new Error('JSON 文件体积超过 1 MB 上限');
      }
      rawManifestText = new TextDecoder('utf-8').decode(rawBytes).replace(/^\uFEFF/, '').trim();
      // Gracefully unwrap a Markdown ```json ... ``` block pasted straight from an AI reply — also when the reply has
      // explanations before / after it: take the first fenced block that looks like a JSON object
      const fenceMatch = rawManifestText.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
      if (fenceMatch) {
        rawManifestText = fenceMatch[1].trim();
      } else if (!/^[\[{]/.test(rawManifestText)) {
        const fences = [...rawManifestText.matchAll(/```(?:json|JSON)?[ \t]*\r?\n([\s\S]*?)\r?\n?```/g)].map(m => m[1].trim());
        const jsonBlock = fences.find(b => b.startsWith('{'));
        if (jsonBlock) rawManifestText = jsonBlock;
      }
    }

    if (/\burl\s*\(|@import\b|javascript\s*:/i.test(rawManifestText)) {
      throw new Error('skin.json 包含禁止的安全关键字（url( / @import / javascript:）');
    }

    let parsed;
    try {
      parsed = JSON.parse(rawManifestText);
    } catch (err) {
      throw new Error(`JSON 语法解析失败：${err.message}`);
    }
    // Re-scan decoded JSON tree AFTER JSON.parse() to defeat \u0075rl( / \u0040import Unicode escapes
    assertSafeParsedObject(parsed);

    // Resolve bundled assets from ZIP
    const bundledAssets = [];
    const missingAssets = [];
    const seenPathToEntry = new Map();
    const rawAssetsObj = parsed && parsed.assets && typeof parsed.assets === 'object' ? parsed.assets : {};

    if (isZip && zipEntries) {
      for (const slot of VALID_ASSET_SLOTS) {
        const rawRef = rawAssetsObj[slot];
        if (!rawRef || typeof rawRef !== 'string') continue;
        const normPath = normalizeAssetPath(rawRef);
        if (!normPath) {
          throw new Error(`assets.${slot} 路径非法（禁止外链、SVG 或越界路径）：${rawRef}`);
        }
        // Match exact path or case-insensitive fallback
        let entryKey = zipEntries.has(normPath) ? normPath : null;
        if (!entryKey) {
          const lowerTarget = normPath.toLowerCase();
          for (const k of zipEntries.keys()) {
            if (k.toLowerCase() === lowerTarget) {
              entryKey = k;
              break;
            }
          }
        }
        if (!entryKey) {
          // AI authors often plan an image that their generator then fails to produce: skip that slot (warned below)
          // instead of rejecting a pack whose palette, wallpaper and intro are otherwise fine
          missingAssets.push(`${slot} → ${normPath}`);
          continue;
        }

        const fileBytes = zipEntries.get(entryKey);
        if (fileBytes.length > MAX_IMAGE_BYTES) {
          throw new Error(`图片素材 "${entryKey}" 超过 ${Math.round(MAX_IMAGE_BYTES / 1024 / 1024)} MB 单图上限`);
        }
        const mime = detectImageMime(fileBytes);
        if (!mime) {
          throw new Error(`素材 "${entryKey}" 不是有效的 PNG / JPEG / WebP 图片（魔数校验未通过）`);
        }

        let assetItem = seenPathToEntry.get(entryKey);
        if (!assetItem) {
          assetItem = {
            opaque: !hasAlphaChannel(fileBytes, mime),
            slots: [slot],
            path: entryKey,
            storageKey: entryKey.replace(/\//g, '__'),
            filename: entryKey.split('/').pop() || entryKey,
            mime,
            size: fileBytes.length,
            blob: new Blob([fileBytes], { type: mime })
          };
          seenPathToEntry.set(entryKey, assetItem);
          bundledAssets.push(assetItem);
        } else {
          assetItem.slots.push(slot);
        }
      }

      // Convenience fallback: if skin.json didn't declare assets.wallpaper, auto-detect assets/wallpaper.* if present
      if (!bundledAssets.some(a => a.slots.includes('wallpaper'))) {
        for (const [k, fileBytes] of zipEntries.entries()) {
          if (/^(?:assets\/)?wallpaper\.(?:png|jpe?g|webp)$/i.test(k)) {
            const mime = detectImageMime(fileBytes);
            if (mime && fileBytes.length <= MAX_IMAGE_BYTES) {
              bundledAssets.push({
                slots: ['wallpaper'],
                path: k,
                storageKey: k.replace(/\//g, '__'),
                filename: k.split('/').pop() || k,
                mime,
                size: fileBytes.length,
                blob: new Blob([fileBytes], { type: mime })
              });
              break;
            }
          }
        }
      }
    } else {
      // Single JSON file cannot carry external image URLs
      for (const slot of VALID_ASSET_SLOTS) {
        const rawRef = rawAssetsObj[slot];
        if (rawRef && typeof rawRef === 'string' && SCHEME_RE.test(rawRef.trim())) {
          throw new Error(`单 JSON 导入不允许外链图片 (${slot})，请打包为 .qwskin.zip 后导入`);
        }
      }
    }

    const hasWallpaper = bundledAssets.some(a => a.slots.includes('wallpaper'));
    const introNotes = [];
    const manifest = normalizeManifest(parsed, hasWallpaper, introNotes);

    // Compute WCAG contrast audit
    const tokenEngine = root.__QWEN_SKIN_TOKEN_ENGINE__;
    const scores = tokenEngine && typeof tokenEngine.computeContrast === 'function'
      ? tokenEngine.computeContrast(manifest, manifest.defaults)
      : { primary: 10, secondary: 6, button: 6 };

    const warnings = [];
    warnings.push(...introNotes);
    if (missingAssets.length) {
      warnings.push(`已跳过包内不存在的图片：${missingAssets.join('，')}（其余内容正常导入）`);
    }
    // Mascots without transparency show up as a solid box: warn, and never switch them on by default
    const opaqueMascots = bundledAssets.filter(x => x.opaque && x.slots.some(sl => sl === 'mascotChibi' || sl === 'mascotFullbody'));
    if (opaqueMascots.length) {
      warnings.push(`挂件图没有透明通道，会显示成一整块方框，已默认关闭挂件：${opaqueMascots.map(x => x.path).join('，')}`);
    }
    // A mascot mode pointing at an image that isn't in the pack (or is opaque) would render an empty frame / a box
    const hasSlot = slot => bundledAssets.some(x => x.slots.includes(slot) && !x.opaque);
    if (manifest.defaults && ((manifest.defaults.mascotMode === 'chibi' && !hasSlot('mascotChibi')) ||
        (manifest.defaults.mascotMode === 'fullbody' && !hasSlot('mascotFullbody')))) {
      manifest.defaults.mascotMode = 'none';
    }
    if (scores.primary < 7.0) {
      warnings.push(`主文字对比度 ${scores.primary}:1（建议 ≥ 7.0:1）`);
    }
    if (scores.secondary < 4.5) {
      warnings.push(`次级文字对比度 ${scores.secondary}:1（要求 ≥ 4.5:1）`);
    }
    if (scores.button < 4.5) {
      warnings.push(`按钮前景色对比度 ${scores.button}:1（要求 ≥ 4.5:1）`);
    }

    const wpAsset = bundledAssets.find(a => a.slots.includes('wallpaper')) || null;
    const previewWallpaperUrl = wpAsset ? URL.createObjectURL(wpAsset.blob) : '';

    return {
      format: isZip ? 'zip' : 'json',
      sourceFilename: filename || (isZip ? `${manifest.id}${SKIN_PACK_EXTENSION}` : `${manifest.id}.json`),
      manifest,
      swatch: {
        sidebar: manifest.tokens['--ty-background-pc-sidebar'],
        background: manifest.tokens['--ty-background-base'],
        card: manifest.tokens['--ty-background-card'],
        accent: manifest.tokens['--ty-theme-primary'],
        textPrimary: manifest.tokens['--ty-text-primary'],
        textSecondary: manifest.tokens['--ty-text-secondary']
      },
      contrast: {
        ...scores,
        passed: scores.primary >= 4.5 && scores.secondary >= 4.5 && scores.button >= 4.5,
        warnings
      },
      bundledAssets,
      previewWallpaperUrl
    };
  }

  /* ---------------- Export Any Skin as Portable .qwskin.zip ---------------- */

  async function exportSkinToZip(skin, resolveAssetUrl, getAssetBlob) {
    if (!skin || skin.isNative || skin.id === 'native') {
      throw new Error('原版千问无需打包导出');
    }

    const manifestCopy = {
      schemaVersion: 1,
      id: skin.id,
      order: skin.order || 100,
      name: skin.name,
      subtitle: skin.subtitle || '',
      badge: skin.badge || '自定义',
      baseGround: skin.baseGround === 'light' ? 'light' : 'dark',
      description: skin.description || '',
      assets: {},
      intro: skin.intro ? { ...skin.intro } : null,
      defaults: { ...(skin.defaults || {}) },
      particleTheme: skin.particleTheme ? { ...skin.particleTheme } : null,
      tokens: { ...(skin.tokens || {}) },
      accentPresets: Array.isArray(skin.accentPresets) ? skin.accentPresets.slice() : [],
      mascotLines: Array.isArray(skin.mascotLines) ? skin.mascotLines.slice() : []
    };

    const files = [];
    const slotFileNames = {
      wallpaper: 'wallpaper',
      introImage: 'intro-image',
      introPortrait: 'intro-portrait',
      mascotChibi: 'mascot-chibi',
      mascotFullbody: 'mascot-fullbody'
    };

    const rawAssets = skin.assets || {};
    for (const slot of VALID_ASSET_SLOTS) {
      const ref = rawAssets[slot];
      if (!ref || typeof ref !== 'string') continue;

      let blob = null;
      try {
        if (typeof getAssetBlob === 'function') {
          blob = await getAssetBlob(ref);
        }
        if (!blob && typeof resolveAssetUrl === 'function') {
          const url = resolveAssetUrl(ref);
          if (url) {
            if (url.startsWith('data:')) {
              const comma = url.indexOf(',');
              if (comma > 0) {
                const meta = url.slice(5, comma);
                const payload = url.slice(comma + 1);
                const mimeMatch = meta.match(/^([^;]+)/);
                const mimeType = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
                if (/;base64/i.test(meta)) {
                  const bin = atob(payload);
                  const arr = new Uint8Array(bin.length);
                  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
                  blob = new Blob([arr], { type: mimeType });
                } else {
                  blob = new Blob([decodeURIComponent(payload)], { type: mimeType });
                }
              }
            } else {
              const resp = await fetch(url);
              if (resp.ok) blob = await resp.blob();
            }
          }
        }
      } catch (_) {
        blob = null;
      }

      if (!blob || blob.size === 0) continue;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const mime = detectImageMime(bytes);
      if (!mime) continue;
      const ext = mimeToExt(mime);
      const relPath = `assets/${slotFileNames[slot]}.${ext}`;
      manifestCopy.assets[slot] = `./${relPath}`;
      files.push({ name: relPath, bytes, compress: false });
    }

    const jsonBytes = new TextEncoder().encode(JSON.stringify(manifestCopy, null, 2) + '\n');
    files.unshift({ name: 'skin.json', bytes: jsonBytes, compress: true });

    const zipBlob = await buildZipArchive(files);
    return {
      blob: zipBlob,
      filename: `${slugifyId(skin.id, 'custom-skin')}${SKIN_PACK_EXTENSION}`
    };
  }

  /* ---------------- External AI Authoring Prompt (Inspired by CC-Haha) ---------------- */

  function buildExternalSkinAuthoringPrompt(locale = 'zh') {
    if (locale === 'en') {
      return `# Qwen Skin Studio · Custom Skin Pack Authoring Spec (.qwskin.zip · schemaVersion 1)

Please create and package a Qwen Desktop / Web skin pack that **imports as-is**, following the contract below exactly.
Skins work only through declarative \`--ty-*\` semantic color tokens + local images + intro / particle parameters: **no CSS, no JavaScript, no external image URLs, no fields that are not listed here**. The importer checks ZIP structure, image magic bytes, unsafe keywords and WCAG contrast; breaking any hard rule rejects the whole pack.

---

## 0. Deliverable (pick one)

- **A. Full skin pack (recommended, with wallpaper and intro)**: one \`<slug>.qwskin.zip\` file. Save it as a real file and tell me its full path.
- **B. Palette-only JSON (only if you cannot write files or generate images)**: output **exactly one** \`\`\`json code block with no text before or after it, and set \`assets\` to \`{}\`. Pasted JSON only applies colors, particles and copy — **never images** (image paths in JSON are ignored; external URLs are rejected).

Report as described in section 6 when done.

---

## 1. Archive layout (copy the file names exactly)

\`\`\`text
<slug>.qwskin.zip
├── skin.json              # required manifest (UTF-8, standard JSON: no comments, no trailing commas)
└── assets/
    ├── wallpaper.jpg      # required for option A: wide theme wallpaper; the intro's last frame lands on it
    ├── intro.jpg          # optional: dedicated intro picture; the intro performs on it, then a curtain sweep reveals the wallpaper
    ├── mascot-chibi.png   # optional: chibi corner mascot (must have real transparency)
    └── mascot-fullbody.png# optional: full-body corner mascot (must have real transparency)
\`\`\`

Hard rules:
- \`skin.json\` sits at the zip root (a single wrapper folder is also fine — the importer strips it).
- Images live at the root or directly in \`assets/\` (no deeper folders); extensions \`.jpg\` / \`.jpeg\` / \`.png\` / \`.webp\` only, and **the bytes must really be that format** (magic-byte check; no SVG / GIF / AVIF / HEIC).
- **\`assets\` in \`skin.json\` may only list files that are really in the zip.** If an image fails to generate, remove it from \`assets\` (the importer skips missing images with a warning, but that effect is lost).
- Each image ≤ 6 MB, zip ≤ 18 MB, ≤ 30 MB uncompressed, ≤ 24 files; no encryption, no split archives, no ZIP64.

---

## 2. Images

**General**: original characters and scenes only — no existing anime / game / film characters, brand logos, watermarks or real people; tasteful and wholesome, fully dressed, natural poses, nothing suggestive or revealing; no text in the picture.

**Hands**: hands are what image models get wrong most. Arms must connect from the shoulder to the hand, exactly two hands with five fingers each; prefer relaxed poses that hold nothing (hands tucked into sleeves, folded in front, or out of frame). Zoom in after generating and redraw anything malformed.

| File | Size / format | Composition |
|---|---|---|
| \`wallpaper.jpg\` | **16:9**, ideally 2560×1440 (at least 1920×1080), JPEG quality 85–90 (usually 0.3–1.5 MB) | Hero within **60%–85%** of the width, face and eyes in the upper half; keep the left ~45% clean, low-detail and low-contrast (dark for dark skins, light for light skins) to carry chat text. Never stretch: if your generator only outputs 3:2 / 1:1, **crop** to 16:9. |
| \`intro.jpg\` (optional — **only when I explicitly ask for a dedicated intro picture**; wallpaper only by default) | **16:9**, 1920×1080, JPEG | **The same character, outfit and hairstyle as \`wallpaper.jpg\`** in a cinematic opening shot (peeking from behind a curtain, opening a door, glancing back…). It is shown full-bleed and center-cropped, so keep the face inside the central 70%; keep the title side clean (left by default, right with \`titleAlign:"right"\`). |
| \`mascot-chibi.png\` (optional) | PNG/WebP **with a real alpha channel**, ~650×900, trimmed | Chibi full body. The UI masks with the image alpha, so **an opaque background shows as a solid box** — skip mascots if you cannot produce real transparency. |
| \`mascot-fullbody.png\` (optional) | PNG/WebP with real transparency, ~460×900, trimmed | Full-body standing art, same rules. |

> A single \`wallpaper.jpg\` is enough: the intro then performs on the wallpaper itself (line art → color reveal → eye glint), and its last frame aligns pixel-perfectly with the wallpaper as the UI fades in.

---

## 3. \`skin.json\` templates

### 3.1 Wallpaper only (most common — just change the values)

\`\`\`json
{
  "schemaVersion": 1,
  "id": "midnight-orchid",
  "name": "Midnight Orchid",
  "subtitle": "Violet & gold night · dark",
  "badge": "DIY",
  "baseGround": "dark",
  "description": "A deep-violet night courtyard lit by warm gold lamps; calm dark left side for text, the heroine on the right.",
  "assets": {
    "wallpaper": "assets/wallpaper.jpg"
  },
  "intro": {
    "style": "veil",
    "kicker": "LADY QWEN · MIDNIGHT ORCHID",
    "title": "Orchid · Curtain Up",
    "line": "\\"The lamps are lit — what shall we get done today?\\"",
    "focus": { "x": 0.72, "y": 0.3 },
    "anchor": { "x": 0.6, "y": 0.55 }
  },
  "defaults": {
    "wpOpacity": 0.9,
    "wpBlur": 0,
    "surfaceOpacity": 0.8,
    "scrimOpacity": 0.65,
    "wpPosX": 80,
    "radiusStyle": "soft",
    "mascotMode": "none",
    "mascotOpacity": 0.9,
    "particles": true,
    "clickEffects": true,
    "parallax": true
  },
  "particleTheme": {
    "type": "stardust",
    "colors": ["#efb862", "#c9b6ff", "#fff1d6"],
    "count": 26
  },
  "tokens": {
    "--ty-theme-primary": "#efb862",
    "--ty-text-link": "#bfaeff",
    "--ty-background-base": "#120d1c",
    "--ty-background-pc-sidebar": "#0d0915",
    "--ty-background-card": "#1d162d",
    "--ty-background-user-query": "#34264e",
    "--ty-text-primary": "#f7f1ff",
    "--ty-text-secondary": "#d5cae8",
    "--ty-text-caption": "#a597bd"
  },
  "accentPresets": ["#efb862", "#bfaeff", "#e88fb8", "#7fb6ff"],
  "mascotLines": [
    "Lamps on — let's get to work!",
    "Press ⌘⇧K (Windows: Ctrl+Shift+K) to fine-tune wallpaper and motion anytime ✨"
  ]
}
\`\`\`

### 3.2 With a dedicated intro picture \`intro.jpg\` (optional)

Starting from 3.1, change two parts:

\`\`\`json
"assets": {
  "wallpaper": "assets/wallpaper.jpg",
  "introImage": "assets/intro.jpg"
},
"intro": {
  "style": "veil",
  "bridge": "curtain",
  "titleAlign": "right",
  "kicker": "LADY QWEN · MIDNIGHT ORCHID",
  "title": "Orchid · Curtain Up",
  "line": "\\"The lamps are lit — what shall we get done today?\\"",
  "focus": { "x": 0.37, "y": 0.44 },
  "anchor": { "x": 0.1, "y": 0.74 },
  "wallpaperFocus": { "x": 0.72, "y": 0.3 },
  "crops": [
    { "x": 0.69, "y": 0.70, "z": 2.3 },
    { "x": 0.38, "y": 0.71, "z": 2.4 },
    { "x": 0.27, "y": 0.48, "z": 2.7 },
    { "x": 0.37, "y": 0.44, "z": 3.1 }
  ]
}
\`\`\`

Note the coordinate switch (see 4.3): **with \`introImage\`, \`focus\` / \`anchor\` / \`crops\` are coordinates on \`intro.jpg\`, and the eye position on the wallpaper goes into \`wallpaperFocus\`.**

---

## 4. Field rules (actual importer behavior)

### 4.1 Basics
| Field | Rule |
|---|---|
| \`schemaVersion\` | always \`1\` (anything else rejects the pack) |
| \`id\` | lowercase letters, digits, hyphens, ≤ 48 chars; not \`native\`; a clash with an existing skin gets a \`-2\` suffix |
| \`name\` | **required**, ≤ 40 chars (can also be renamed in the import dialog) |
| \`subtitle\` ≤ 48, \`badge\` ≤ 16, \`description\` ≤ 180 chars | longer values are truncated |
| \`baseGround\` | \`"dark"\` or \`"light"\` (anything else counts as dark) |
| \`assets\` | only \`wallpaper\` / \`introImage\` / \`mascotChibi\` / \`mascotFullbody\` (plus legacy \`introPortrait\`, not recommended); values are in-pack relative paths |

### 4.2 \`tokens\` (required object)
- Keys must be \`--ty-*\` or \`--qw-*\`; values non-empty strings without \`;\` \`{\` \`}\` \`<\` \`>\` \`\\\`, newlines, \`/*\`, \`url(\`, \`@import\`, \`expression(\`, \`javascript:\`.
- These core colors accept **only** \`#RRGGBB\` or \`rgba(r,g,b,a)\` (comma form; \`hsl()\`, color names and \`rgb(r g b / a)\` are rejected). **Prefer opaque \`#RRGGBB\`**: alpha is dropped when the engine derives surface layers.
  \`--ty-theme-primary\` (accent / primary button), \`--ty-background-base\` (canvas), \`--ty-background-pc-sidebar\` (sidebar), \`--ty-background-card\` (cards / composer), \`--ty-text-primary\`, \`--ty-text-secondary\`, \`--ty-text-caption\`, optionally \`--ty-background-input\`, \`--ty-text-on-inverse\`, \`--ty-color-primary\`.
- Also set \`--ty-text-link\` (secondary accent) and \`--ty-background-user-query\` (user bubble). The dozens of other variables (sidebar, menus, workbench, skill plaza, Markdown code blocks, settings window…) are derived automatically — don't hand-write them.
- The primary-button text color is chosen **automatically** between \`#101426\` and \`#ffffff\` from the accent; \`--ty-text-on-inverse\` is overridden, so make sure **the accent reaches ≥ 4.5:1 against one of them**.
- Lightness ladder: on dark skins \`pc-sidebar\` < \`base\` < \`card\` < \`user-query\` get progressively lighter; on light skins the reverse (or paper white) — don't let them blur together.

### 4.3 \`intro\` (optional; omitted → auto-generated, dark→porcelain, light→milktea)
| Field | Rule |
|---|---|
| \`style\` | one of these **lowercase** values, otherwise silently falls back to \`porcelain\` (dark) / \`milktea\` (light). **The intro's background, line-art and title colors are fixed per style and do NOT follow \`--ty-theme-primary\`. First pick the group by brightness, then the closest tone inside it: light skins (\`baseGround:"light"\`) may only use \`breeze\` / \`milktea\` / \`ink\` (light stage, dark title); dark skins may only use \`veil\` / \`porcelain\` / \`neon\` / \`sakura\` / \`amber\` (dark stage, white title). A wrong group makes the title unreadable, so the importer switches it to that group's default with a warning**: \`"veil"\` (lilac line art + warm gold; a light slit cuts the dark, with a blackout → four close-up flashes → white-flash build-up before the reveal; best for dark cinematic skins, used by the default skin) / \`"breeze"\` (indigo line art; watercolor blown open by wind, light skins) / \`"porcelain"\` (gold line art + blue-and-white; constellation strokes, porcelain glaze bloom) / \`"milktea"\` (taro purple; latte-art strokes, milk-tea swirl, falling pearls, light) / \`"neon"\` (cyan neon; hologram scan, slice glitch, crosshair lock) / \`"sakura"\` (rose pink; petals blown across reveal the color) / \`"ink"\` (ink black + cinnabar; dry-brush strokes, ink bloom, seal stamp, light rice paper) / \`"amber"\` (amber gold; a wick lights up, warm halo) |
| \`kicker\` | ≤ 64 chars, small monospace caps, English recommended |
| \`title\` | ≤ 40 chars; text before \` · \` is the big title (one line of huge type — **keep it short, ≤ 6 CJK characters or ~12 Latin letters**), text after \` · \` is the subtitle |
| \`subtitle\` | optional, ≤ 40 chars, replaces the part of \`title\` after \` · \` |
| \`line\` | ≤ 100 chars, one tagline |
| \`focus\` | \`{x,y}\`, 0–1, normalized to the **performing picture**: the **center of the character's pupils** (not eyebrows or forehead) on \`wallpaper.jpg\` without \`introImage\`, on \`intro.jpg\` with it. Line art starts here and the camera pulls back from here. Measure it on the image you actually generated — don't copy the example |
| \`anchor\` | \`{x,y}\`, 0–1, the reveal burst point (lamp, fan, cup, curtain gap…), same coordinate space as \`focus\` |
| \`wallpaperFocus\` | \`{x,y}\`, 0–1, **only with \`introImage\`**: the eye position on \`wallpaper.jpg\` |
| \`bridge\` | \`"curtain"\` or \`"none"\`; only with \`introImage\`, default \`"curtain"\` (a velvet curtain sweeps into the wallpaper; it is dyed in your accent color, in a lighter fabric tone on light skins; use \`"none"\` for a plain fade) |
| \`curtainColor\` | optional \`#RRGGBB\` to dye the curtain separately (defaults to \`--ty-theme-primary\`) |
| \`titleAlign\` | only \`"right"\` (title on the right, for intro pictures with the character on the left); omit for the default left side |
| \`crops\` | optional, **exactly 4** \`{x,y,z}\` (fewer drops all of them), same space as \`focus\`, \`z\` = zoom 1.4–4, ordered far to near with the eye last. Used only by \`veil\`'s four flashes; omitted → framed around the eye automatically |

### 4.4 \`defaults\` (optional, clamped to range; tune them to your wallpaper's brightness instead of copying the example)
\`wpOpacity\` 0.1–1 · \`wpBlur\` 0–14 (px) · \`surfaceOpacity\` 0.45–0.98 (frosted card opacity) · \`scrimOpacity\` 0–1 (reading scrim) · \`wpPosX\` 35–100 (wallpaper horizontal alignment %, **78–85** when the hero is on the right) · \`radiusStyle\` \`"sharp"|"balanced"|"soft"\` · \`mascotMode\` \`"none"|"chibi"|"fullbody"\` (**only chibi / fullbody when that mascot image ships, otherwise none**) · \`mascotOpacity\` 0.2–1 · \`particles\` / \`clickEffects\` / \`parallax\` booleans.

### 4.5 Other
- \`particleTheme.type\`: \`"stardust"|"pearls"|"cyber"|"sakura"|"inkgold"|"embers"\`; \`colors\` up to 4 \`#RRGGBB\`; \`count\` 10–48.
- \`accentPresets\`: up to 6 \`#RRGGBB\`, the first ideally equal to \`--ty-theme-primary\`.
- \`mascotLines\`: up to 5 lines, ≤ 80 chars each.
- **Nowhere in skin.json (descriptions and lines included) may \`url(\`, \`@import\`, \`javascript:\` or \`expression(\` appear**, or the pack is rejected.

---

## 5. Contrast targets (scored in the import preview; failures are flagged yellow — get them all right the first time)

- Primary text \`--ty-text-primary\` vs the "real card color" ≥ **7.0:1**, where real card color = \`--ty-background-card\` blended over \`--ty-background-base\` by \`surfaceOpacity\` (\`card × surfaceOpacity + base × (1 − surfaceOpacity)\`).
- Secondary text \`--ty-text-secondary\` vs \`--ty-background-base\` ≥ **4.5:1**.
- Accent \`--ty-theme-primary\` vs \`#101426\` or \`#ffffff\` (whichever is higher) ≥ **4.5:1**.
- Contrast uses the WCAG 2.x relative-luminance formula.

---

## 6. Package, self-check and report

1) Put \`skin.json\` and \`assets/\` into \`./skin-build/\`, then package (either way):

\`\`\`bash
# macOS / Linux
cd skin-build && rm -f ../<slug>.qwskin.zip && zip -r -X ../<slug>.qwskin.zip skin.json assets && cd ..
\`\`\`

\`\`\`bash
# any platform (Python 3)
python3 -c "import zipfile,os;z=zipfile.ZipFile('<slug>.qwskin.zip','w',zipfile.ZIP_DEFLATED);[z.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),'skin-build').replace(os.sep,'/')) for r,_,fs in os.walk('skin-build') for f in fs if not f.startswith('.')];z.close()"
\`\`\`

2) Run this self-check (Python 3, no dependencies). **You are done only when it prints \`ALL CHECKS PASSED\`**; otherwise fix and re-package:

\`\`\`python
import json, sys, zipfile, re
P = sys.argv[1] if len(sys.argv) > 1 else '<slug>.qwskin.zip'
z = zipfile.ZipFile(P); names = [n for n in z.namelist() if not n.endswith('/') and '__MACOSX' not in n and not n.split('/')[-1].startswith('.')]
errs = []
import os
if os.path.getsize(P) > 18 * 1024 * 1024: errs.append('zip > 18MB')
if len(names) > 24: errs.append('文件数 > 24')
roots = {n.split('/')[0] for n in names if '/' in n}
pre = (list(roots)[0] + '/') if len(roots) == 1 and 'skin.json' not in names and list(roots)[0] != 'assets' else ''
raw = z.read(pre + 'skin.json').decode('utf-8')
if re.search(r'url\\s*\\(|@import|javascript\\s*:|expression\\s*\\(', raw, re.I): errs.append('skin.json 含禁止关键字')
m = json.loads(raw)
if m.get('schemaVersion', 1) not in (1, '1'): errs.append('schemaVersion 必须为 1')
if not str(m.get('name', '')).strip(): errs.append('缺少 name')
t = m.get('tokens')
if not isinstance(t, dict): errs.append('缺少 tokens 对象'); t = {}
HEX = re.compile(r'^#([0-9a-fA-F]{6})$')
CORE = ['--ty-theme-primary','--ty-background-base','--ty-background-pc-sidebar','--ty-background-card','--ty-text-primary','--ty-text-secondary','--ty-text-caption']
for k, v in t.items():
    if not re.match(r'^--(ty|qw)-[a-z0-9-]+$', k, re.I): errs.append('非法 token 键 ' + k)
    if not isinstance(v, str) or re.search(r'[;{}<>\\\\\\r\\n]|/\\*', v): errs.append('非法 token 值 ' + k)
for k in CORE:
    if k not in t or not HEX.match(t[k]): errs.append('核心色缺失或不是 #RRGGBB: ' + k)
MAG = lambda b: b[:8] == b'\\x89PNG\\r\\n\\x1a\\n' or b[:3] == b'\\xff\\xd8\\xff' or (b[:4] == b'RIFF' and b[8:12] == b'WEBP')
for slot, path in (m.get('assets') or {}).items():
    if slot not in ('wallpaper','introImage','introPortrait','mascotChibi','mascotFullbody'): errs.append('未知 assets 槽位 ' + slot); continue
    p = path.lstrip('./') if path.startswith('./') else path
    if not re.match(r'^(assets/)?[^/]+\\.(png|jpe?g|webp)$', p, re.I): errs.append('非法路径 ' + path); continue
    if pre + p not in names: errs.append('assets 引用了不存在的文件 ' + p); continue
    b = z.read(pre + p)
    if len(b) > 6 * 1024 * 1024: errs.append(p + ' > 6MB')
    if not MAG(b): errs.append(p + ' 不是真实 PNG/JPEG/WebP')
it = m.get('intro') or {}
if it and it.get('style') not in ('veil','breeze','porcelain','milktea','neon','sakura','ink','amber'): errs.append('intro.style 非法')
if it and m.get('baseGround') == 'light' and it.get('style') not in ('breeze','milktea','ink'): errs.append('浅色皮的 intro.style 只能是 breeze / milktea / ink')
if it and m.get('baseGround', 'dark') != 'light' and it.get('style') in ('breeze','milktea','ink'): errs.append('暗色皮的 intro.style 只能是 veil / porcelain / neon / sakura / amber')
if 'crops' in it and len(it['crops']) != 4: errs.append('intro.crops 必须正好 4 个')
if 'introImage' in (m.get('assets') or {}) and 'wallpaperFocus' not in it: errs.append('有 introImage 时请填写 wallpaperFocus')
d = m.get('defaults') or {}
mm = d.get('mascotMode', 'none'); a = m.get('assets') or {}
if (mm == 'chibi' and 'mascotChibi' not in a) or (mm == 'fullbody' and 'mascotFullbody' not in a): errs.append('mascotMode 指向了不存在的挂件')
def lum(h):
    c = [int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
def cr(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True); return (la + 0.05) / (lb + 0.05)
def mix(a, b, w):
    return '#' + ''.join('%02x' % round(int(a[i:i+2], 16) * w + int(b[i:i+2], 16) * (1 - w)) for i in (1, 3, 5))
if all(k in t and HEX.match(t[k]) for k in CORE):
    so = max(0.45, min(0.98, float(d.get('surfaceOpacity', 0.82))))
    p1 = cr(t['--ty-text-primary'], mix(t['--ty-background-card'], t['--ty-background-base'], so))
    p2 = cr(t['--ty-text-secondary'], t['--ty-background-base'])
    p3 = max(cr(t['--ty-theme-primary'], '#101426'), cr(t['--ty-theme-primary'], '#ffffff'))
    print('contrast primary %.2f  secondary %.2f  button %.2f' % (p1, p2, p3))
    if p1 < 7: errs.append('主字对比度 < 7.0')
    if p2 < 4.5: errs.append('次字对比度 < 4.5')
    if p3 < 4.5: errs.append('强调色按钮对比度 < 4.5')
print('\\n'.join('ERROR: ' + e for e in errs) if errs else 'ALL CHECKS PASSED')
\`\`\`

3) Report:
- full path and size of the \`.qwskin.zip\`;
- files inside (name, pixel size, file size);
- core palette (hex of every token) and the three contrast ratios from the self-check;
- the chosen \`intro.style\` and how you measured \`focus\` and the other coordinates on the image.

How to import: in Qianwen press \`⌘⇧K\` (Windows: \`Ctrl+Shift+K\`) → "Skin schemes" → "Custom & external skin packs (DIY)", drop the \`.qwskin.zip\` in or click "Import skin pack", preview, then enable. For option B click "Paste JSON" and **paste only the \`\`\`json block**.

---
The Qianwen skin theme / character concept / local reference images I want this time:
`;
    }

    return `# 千问皮肤工坊 · 外部 AI / Agent 自定义皮肤包制作规范（.qwskin.zip · schemaVersion 1）

请严格按照下面的契约，为我创作并打包一个**可以直接导入**的千问桌面端皮肤包。
皮肤只通过「声明式 \`--ty-*\` 语义颜色变量 + 本地图片 + 开场/粒子参数」生效：**不要写任何 CSS / JS，不要用任何外链图片 URL，不要发明清单里没有的字段**。导入器会做 ZIP 结构、图片魔数、安全关键字与 WCAG 对比度检查，任何一条硬性规则不满足都会整包拒收。

---

## 0. 最终交付物（二选一）

- **A. 完整皮肤包（推荐，带壁纸和开场）**：一个 \`<slug>.qwskin.zip\` 文件。请把它保存为真实文件并告诉我完整路径。
- **B. 纯配色 JSON（只在你无法写文件或无法生图时使用）**：只输出**一个** \`\`\`json 代码块，代码块前后不要夹带任何说明文字，\`assets\` 写 \`{}\`。纯 JSON 只会生效配色、粒子与文案，**不会带任何图片**（导入器会忽略 JSON 里的图片路径，外链 URL 会直接被拒）。

做完后请按第 6 节汇报。

---

## 1. 压缩包目录结构（文件名请原样照抄）

\`\`\`text
<slug>.qwskin.zip
├── skin.json              # 必填：清单（UTF-8、标准 JSON，不能有注释和尾逗号）
└── assets/
    ├── wallpaper.jpg      # 必填（A 方案）：主题宽屏壁纸，开场最后一帧也落在这张图上
    ├── intro.jpg          # 可选：专属开场画面；有它时开场先演这张，再用「帘幕扫过」转场到壁纸
    ├── mascot-chibi.png   # 可选：右下角 Q 版挂件（必须是真透明底）
    └── mascot-fullbody.png# 可选：右下角正比立绘挂件（必须是真透明底）
\`\`\`

硬性规则：
- \`skin.json\` 必须在压缩包根目录（或者整个包只有一层外壳文件夹，导入器会自动剥掉这一层）。
- 图片只能放在根目录或 \`assets/\` 下一层，不能再建子目录；扩展名只能是 \`.jpg\` / \`.jpeg\` / \`.png\` / \`.webp\`，并且**文件内容必须真的是该格式**（按文件头魔数校验，禁止 SVG / GIF / AVIF / HEIC）。
- **\`skin.json\` 的 \`assets\` 里只能写包里真实存在的文件**。某张图生成失败就把它从 \`assets\` 里删掉（导入器会跳过不存在的图并给出警告，但对应效果就没了）。
- 单张图片 ≤ 6 MB，整个 zip ≤ 18 MB，解压后总计 ≤ 30 MB，有效文件 ≤ 24 个；不要加密、不要分卷、不要 ZIP64。

---

## 2. 图片生成要求

**通用**：原创角色与原创场景；不要使用任何现有动漫/游戏/影视角色、品牌 Logo、水印、真人肖像；画面健康得体，服装完整、姿态自然，不要任何擦边、暴露或性暗示内容；画面里不要出现文字。

**人物手部**：生图最容易出错的是手。手臂要从肩膀连贯地连到手，每只手五根手指、不多手不少手；尽量用不需要抓东西的放松姿势（例如双手收在袖中、交叠放在身前，或让手不入画），生成后请放大检查，畸形就重画。

| 文件 | 尺寸 / 格式 | 构图要求 |
|---|---|---|
| \`wallpaper.jpg\` | **16:9**，推荐 2560×1440（至少 1920×1080），JPEG 质量 85~90（通常 0.3~1.5 MB） | 主角放在画面右侧 **60%~85%** 区间，脸和眼睛在上半部；左侧约 45% 保持干净、低细节、低对比（暗色皮用深色、浅色皮用浅色），用来承托聊天文字。不要拉伸变形；生图工具只能出 3:2 / 1:1 时，请**裁切**成 16:9 再保存。 |
| \`intro.jpg\`（可选，**只有我明确要求专属开场画面时才做**，默认只做壁纸） | **16:9**，1920×1080，JPEG | 与 \`wallpaper.jpg\` 是**同一个角色、同一套服装和发型**的开场专属电影感画面（比如角色从帘幕后探身、推门、回眸），会全屏铺满并居中裁切，所以人物脸部放在画面中央 70% 安全区内；标题文字所在的那一侧（默认左侧，\`titleAlign:"right"\` 时为右侧）保持干净。 |
| \`mascot-chibi.png\`（可选） | PNG/WebP **带真实 alpha 透明通道**，约 650×900，四周裁掉空白 | Q 版全身；界面用图片 alpha 做遮罩，**底色不透明的图会显示成一整块方框**——生图工具做不出真透明就不要提供挂件。 |
| \`mascot-fullbody.png\`（可选） | PNG/WebP 真透明，约 460×900，裁边 | 正比例全身立绘，同上。 |

> 只有一张 \`wallpaper.jpg\` 就能完整生效：开场会直接在壁纸上演出「勾线 → 显影 → 点睛」，最后一帧与壁纸逐像素对齐，主界面原地浮现。

---

## 3. \`skin.json\` 模板

### 3.1 只有壁纸（最常用，直接改值即可）

\`\`\`json
{
  "schemaVersion": 1,
  "id": "midnight-orchid",
  "name": "午夜兰庭",
  "subtitle": "紫金夜色 · 暗色",
  "badge": "DIY",
  "baseGround": "dark",
  "description": "深紫夜色庭院与暖金灯火，左侧暗场承托文字，大小姐倚栏立于右侧。",
  "assets": {
    "wallpaper": "assets/wallpaper.jpg"
  },
  "intro": {
    "style": "veil",
    "kicker": "LADY QWEN · MIDNIGHT ORCHID",
    "title": "午夜兰庭 · 启幕",
    "line": "「灯已点亮，今天想一起完成什么？」",
    "focus": { "x": 0.72, "y": 0.3 },
    "anchor": { "x": 0.6, "y": 0.55 }
  },
  "defaults": {
    "wpOpacity": 0.9,
    "wpBlur": 0,
    "surfaceOpacity": 0.8,
    "scrimOpacity": 0.65,
    "wpPosX": 80,
    "radiusStyle": "soft",
    "mascotMode": "none",
    "mascotOpacity": 0.9,
    "particles": true,
    "clickEffects": true,
    "parallax": true
  },
  "particleTheme": {
    "type": "stardust",
    "colors": ["#efb862", "#c9b6ff", "#fff1d6"],
    "count": 26
  },
  "tokens": {
    "--ty-theme-primary": "#efb862",
    "--ty-text-link": "#bfaeff",
    "--ty-background-base": "#120d1c",
    "--ty-background-pc-sidebar": "#0d0915",
    "--ty-background-card": "#1d162d",
    "--ty-background-user-query": "#34264e",
    "--ty-text-primary": "#f7f1ff",
    "--ty-text-secondary": "#d5cae8",
    "--ty-text-caption": "#a597bd"
  },
  "accentPresets": ["#efb862", "#bfaeff", "#e88fb8", "#7fb6ff"],
  "mascotLines": [
    "灯亮啦，今天也请多指教～",
    "按 ⌘⇧K（Windows：Ctrl+Shift+K）可以随时微调壁纸与动效 ✨"
  ]
}
\`\`\`

### 3.2 带专属开场画面 \`intro.jpg\`（可选进阶）

在 3.1 的基础上改两处：

\`\`\`json
"assets": {
  "wallpaper": "assets/wallpaper.jpg",
  "introImage": "assets/intro.jpg"
},
"intro": {
  "style": "veil",
  "bridge": "curtain",
  "titleAlign": "right",
  "kicker": "LADY QWEN · MIDNIGHT ORCHID",
  "title": "午夜兰庭 · 启幕",
  "line": "「灯已点亮，今天想一起完成什么？」",
  "focus": { "x": 0.37, "y": 0.44 },
  "anchor": { "x": 0.1, "y": 0.74 },
  "wallpaperFocus": { "x": 0.72, "y": 0.3 },
  "crops": [
    { "x": 0.69, "y": 0.70, "z": 2.3 },
    { "x": 0.38, "y": 0.71, "z": 2.4 },
    { "x": 0.27, "y": 0.48, "z": 2.7 },
    { "x": 0.37, "y": 0.44, "z": 3.1 }
  ]
}
\`\`\`

注意坐标含义会变（见 4.3）：**有 \`introImage\` 时 \`focus\` / \`anchor\` / \`crops\` 都是 \`intro.jpg\` 上的坐标，壁纸上的眼睛位置改写在 \`wallpaperFocus\`。**

---

## 4. 字段规范（导入器实际行为）

### 4.1 基础字段
| 字段 | 规则 |
|---|---|
| \`schemaVersion\` | 固定 \`1\`（其他值整包拒收） |
| \`id\` | 小写字母、数字、连字符，≤ 48 字符；不要用 \`native\`；与已有皮肤重名时会自动加 \`-2\` 后缀 |
| \`name\` | **必填**，≤ 40 字（导入时还可以在弹窗里改名） |
| \`subtitle\` ≤ 48 字，\`badge\` ≤ 16 字，\`description\` ≤ 180 字 | 超长会被截断 |
| \`baseGround\` | \`"dark"\` 或 \`"light"\`（其他值按 dark 处理） |
| \`assets\` | 只认 \`wallpaper\` / \`introImage\` / \`mascotChibi\` / \`mascotFullbody\`（以及旧版 \`introPortrait\`，有壁纸时开场用不到，不建议提供）；值是包内相对路径字符串 |

### 4.2 \`tokens\`（必填对象）
- 键名只能是 \`--ty-*\` 或 \`--qw-*\`；值必须是非空字符串，不能含 \`;\` \`{\` \`}\` \`<\` \`>\` \`\\\`、换行、\`/*\`、\`url(\`、\`@import\`、\`expression(\`、\`javascript:\`。
- 下面这些核心色**只能**写 \`#RRGGBB\` 或 \`rgba(r,g,b,a)\`（逗号分隔；\`hsl()\`、颜色英文名、\`rgb(r g b / a)\` 新语法都会被拒）。**推荐一律用不透明的 \`#RRGGBB\`**，因为引擎派生各层表面色时会丢掉 alpha：
  \`--ty-theme-primary\`（强调色/主按钮）、\`--ty-background-base\`（画布底）、\`--ty-background-pc-sidebar\`（侧栏）、\`--ty-background-card\`（卡片/输入框）、\`--ty-text-primary\`、\`--ty-text-secondary\`、\`--ty-text-caption\`，以及可选的 \`--ty-background-input\`、\`--ty-text-on-inverse\`、\`--ty-color-primary\`。
- 另外建议填写 \`--ty-text-link\`（次强调色）与 \`--ty-background-user-query\`（用户气泡）。其余侧栏、下拉、工作台、技能广场、Markdown 代码块、独立设置窗等几十个变量都由引擎自动派生，不需要也不建议手写。
- 主按钮上的文字颜色由引擎根据强调色**自动**在 \`#101426\`（深）和 \`#ffffff\`（白）之间二选一，\`--ty-text-on-inverse\` 写了也会被覆盖，所以请直接保证**强调色与其中之一的对比度 ≥ 4.5:1**。
- 明度阶梯：暗色皮 \`pc-sidebar\` < \`base\` < \`card\` < \`user-query\` 逐级变亮；浅色皮反过来逐级变深或保持纸白，不要糊成一片。

### 4.3 \`intro\`（可选；不写时导入器会按 dark→porcelain、light→milktea 自动生成）
| 字段 | 规则 |
|---|---|
| \`style\` | 必须是下列**小写**值之一，否则静默回退成 \`porcelain\`（dark）/ \`milktea\`（light）。**开场的底色、线稿与标题颜色由 style 固定，不跟随 \`--ty-theme-primary\`。先按深浅选组，再在组内挑色调最接近的一种：浅色皮（\`baseGround:"light"\`）只能用 \`breeze\` / \`milktea\` / \`ink\`（浅底深色标题）；暗色皮只能用 \`veil\` / \`porcelain\` / \`neon\` / \`sakura\` / \`amber\`（暗场白字标题）。选错组时标题会看不清，导入器会自动改成同组默认并提示**：\`"veil"\`（淡紫线稿 + 暖金；暗场光缝劈开 + 显影前「黑场 → 四连闪特写 → 闪白」蓄力，最适合暗色电影感，默认主题帘影流光同款）/ \`"breeze"\`（靛蓝线稿；风吹水彩铺开，适合浅色水彩）/ \`"porcelain"\`（鎏金线稿 + 青花蓝；星座勾线 · 青花釉晕开）/ \`"milktea"\`（香芋紫；拉花流线 · 奶茶旋涡 · 珍珠落下，浅色）/ \`"neon"\`（青色霓虹；全息扫描 · 切片故障 · 准星锁瞳）/ \`"sakura"\`（绯粉；落樱风吹显色）/ \`"ink"\`（墨黑 + 朱砂；飞白勾线 · 墨晕 · 朱砂落印，浅色宣纸）/ \`"amber"\`（琥珀暖金；灯芯点燃 · 暖光圈） |
| \`kicker\` | ≤ 64 字符，小号等宽大写字，建议英文 |
| \`title\` | ≤ 40 字；\` · \` 前是大标题（单行巨字，**建议 ≤ 6 个汉字**，太长会超出屏幕），\` · \` 后是副标题 |
| \`subtitle\` | 可选，≤ 40 字，写了会替代 \`title\` 里 \` · \` 之后的副标题 |
| \`line\` | ≤ 100 字，一句台词 |
| \`focus\` | \`{x,y}\`，0~1，按**表演画面原图**宽高归一化：没有 \`introImage\` 时是 \`wallpaper.jpg\` 里角色**两眼瞳孔中心**（不是眉毛或额头）的位置，有 \`introImage\` 时是 \`intro.jpg\` 里眼睛的位置。勾线从这里出发、镜头从这里拉远。请根据你实际生成的图来填，不要照抄示例 |
| \`anchor\` | \`{x,y}\`，0~1，显影爆发点（灯、扇、杯、帘缝等），坐标系同 \`focus\` |
| \`wallpaperFocus\` | \`{x,y}\`，0~1，**仅在有 \`introImage\` 时使用**：\`wallpaper.jpg\` 里眼睛的位置 |
| \`bridge\` | \`"curtain"\` 或 \`"none"\`；只在有 \`introImage\` 时生效，省略时默认 \`"curtain"\`（丝绒帘幕扫过转场到壁纸；帘幕默认染成你的强调色，浅色皮会用偏浅的布料色调；不想要转场就写 \`"none"\` 直接淡入壁纸） |
| \`curtainColor\` | 可选，\`#RRGGBB\`，单独指定帘幕颜色（默认用 \`--ty-theme-primary\`） |
| \`titleAlign\` | 只能是 \`"right"\`（标题放右侧，适合人物在左的开场画面）；默认左侧就省略此字段 |
| \`crops\` | 可选，**必须正好 4 个** \`{x,y,z}\`（少于 4 个整组丢弃），坐标系同 \`focus\`，\`z\` 为放大倍数 1.4~4；顺序由远到近，最后一个就是眼睛。只有 \`veil\` 的四连闪会用到，省略则自动围绕眼睛取景 |

### 4.4 \`defaults\`（可选，超出范围会被夹紧；请按你的壁纸明暗来调，不要照抄示例）
\`wpOpacity\` 0.1~1（壁纸不透明度）· \`wpBlur\` 0~14（像素）· \`surfaceOpacity\` 0.45~0.98（毛玻璃卡片不透明度）· \`scrimOpacity\` 0~1（阅读遮罩）· \`wpPosX\` 35~100（壁纸水平对齐百分比，主角在右时用 **78~85**）· \`radiusStyle\` \`"sharp"|"balanced"|"soft"\` · \`mascotMode\` \`"none"|"chibi"|"fullbody"\`（**提供了对应挂件图才设为 chibi / fullbody，否则必须是 none**）· \`mascotOpacity\` 0.2~1 · \`particles\` / \`clickEffects\` / \`parallax\` 布尔值。

### 4.5 其他
- \`particleTheme.type\`：\`"stardust"|"pearls"|"cyber"|"sakura"|"inkgold"|"embers"\`；\`colors\` 最多 4 个 \`#RRGGBB\`；\`count\` 10~48。
- \`accentPresets\`：最多 6 个 \`#RRGGBB\`，第一个建议等于 \`--ty-theme-primary\`。
- \`mascotLines\`：最多 5 句，每句 ≤ 80 字。
- **整个 skin.json（包括 description、台词）任何位置都不能出现 \`url(\`、\`@import\`、\`javascript:\`、\`expression(\` 这几个字样**，否则整包拒收。

---

## 5. 对比度目标（导入预览会打分；不达标会标黄警告，请一次做到全部达标）

- 主字 \`--ty-text-primary\` 对「卡片实际底色」≥ **7.0:1**。卡片实际底色 = \`--ty-background-card\` 与 \`--ty-background-base\` 按 \`surfaceOpacity\` 混合（\`card × surfaceOpacity + base × (1 − surfaceOpacity)\`）。
- 次字 \`--ty-text-secondary\` 对 \`--ty-background-base\` ≥ **4.5:1**。
- 强调色 \`--ty-theme-primary\` 对 \`#101426\` 或 \`#ffffff\`（取较高者）≥ **4.5:1**。
- 对比度按 WCAG 2.x 相对亮度公式计算。

---

## 6. 打包、自检与汇报

1) 在工作目录 \`./skin-build/\` 下放好 \`skin.json\` 和 \`assets/\`，然后打包（任选其一）：

\`\`\`bash
# macOS / Linux
cd skin-build && rm -f ../<slug>.qwskin.zip && zip -r -X ../<slug>.qwskin.zip skin.json assets && cd ..
\`\`\`

\`\`\`bash
# 任意平台（Python 3）
python3 -c "import zipfile,os;z=zipfile.ZipFile('<slug>.qwskin.zip','w',zipfile.ZIP_DEFLATED);[z.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),'skin-build').replace(os.sep,'/')) for r,_,fs in os.walk('skin-build') for f in fs if not f.startswith('.')];z.close()"
\`\`\`

2) 打包后运行下面的自检脚本（Python 3，无第三方依赖），**输出 \`ALL CHECKS PASSED\` 才算完成**，否则按提示修正后重新打包：

\`\`\`python
import json, sys, zipfile, re
P = sys.argv[1] if len(sys.argv) > 1 else '<slug>.qwskin.zip'
z = zipfile.ZipFile(P); names = [n for n in z.namelist() if not n.endswith('/') and '__MACOSX' not in n and not n.split('/')[-1].startswith('.')]
errs = []
import os
if os.path.getsize(P) > 18 * 1024 * 1024: errs.append('zip > 18MB')
if len(names) > 24: errs.append('文件数 > 24')
roots = {n.split('/')[0] for n in names if '/' in n}
pre = (list(roots)[0] + '/') if len(roots) == 1 and 'skin.json' not in names and list(roots)[0] != 'assets' else ''
raw = z.read(pre + 'skin.json').decode('utf-8')
if re.search(r'url\\s*\\(|@import|javascript\\s*:|expression\\s*\\(', raw, re.I): errs.append('skin.json 含禁止关键字')
m = json.loads(raw)
if m.get('schemaVersion', 1) not in (1, '1'): errs.append('schemaVersion 必须为 1')
if not str(m.get('name', '')).strip(): errs.append('缺少 name')
t = m.get('tokens')
if not isinstance(t, dict): errs.append('缺少 tokens 对象'); t = {}
HEX = re.compile(r'^#([0-9a-fA-F]{6})$')
CORE = ['--ty-theme-primary','--ty-background-base','--ty-background-pc-sidebar','--ty-background-card','--ty-text-primary','--ty-text-secondary','--ty-text-caption']
for k, v in t.items():
    if not re.match(r'^--(ty|qw)-[a-z0-9-]+$', k, re.I): errs.append('非法 token 键 ' + k)
    if not isinstance(v, str) or re.search(r'[;{}<>\\\\\\r\\n]|/\\*', v): errs.append('非法 token 值 ' + k)
for k in CORE:
    if k not in t or not HEX.match(t[k]): errs.append('核心色缺失或不是 #RRGGBB: ' + k)
MAG = lambda b: b[:8] == b'\\x89PNG\\r\\n\\x1a\\n' or b[:3] == b'\\xff\\xd8\\xff' or (b[:4] == b'RIFF' and b[8:12] == b'WEBP')
for slot, path in (m.get('assets') or {}).items():
    if slot not in ('wallpaper','introImage','introPortrait','mascotChibi','mascotFullbody'): errs.append('未知 assets 槽位 ' + slot); continue
    p = path.lstrip('./') if path.startswith('./') else path
    if not re.match(r'^(assets/)?[^/]+\\.(png|jpe?g|webp)$', p, re.I): errs.append('非法路径 ' + path); continue
    if pre + p not in names: errs.append('assets 引用了不存在的文件 ' + p); continue
    b = z.read(pre + p)
    if len(b) > 6 * 1024 * 1024: errs.append(p + ' > 6MB')
    if not MAG(b): errs.append(p + ' 不是真实 PNG/JPEG/WebP')
it = m.get('intro') or {}
if it and it.get('style') not in ('veil','breeze','porcelain','milktea','neon','sakura','ink','amber'): errs.append('intro.style 非法')
if it and m.get('baseGround') == 'light' and it.get('style') not in ('breeze','milktea','ink'): errs.append('浅色皮的 intro.style 只能是 breeze / milktea / ink')
if it and m.get('baseGround', 'dark') != 'light' and it.get('style') in ('breeze','milktea','ink'): errs.append('暗色皮的 intro.style 只能是 veil / porcelain / neon / sakura / amber')
if 'crops' in it and len(it['crops']) != 4: errs.append('intro.crops 必须正好 4 个')
if 'introImage' in (m.get('assets') or {}) and 'wallpaperFocus' not in it: errs.append('有 introImage 时请填写 wallpaperFocus')
d = m.get('defaults') or {}
mm = d.get('mascotMode', 'none'); a = m.get('assets') or {}
if (mm == 'chibi' and 'mascotChibi' not in a) or (mm == 'fullbody' and 'mascotFullbody' not in a): errs.append('mascotMode 指向了不存在的挂件')
def lum(h):
    c = [int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
def cr(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True); return (la + 0.05) / (lb + 0.05)
def mix(a, b, w):
    return '#' + ''.join('%02x' % round(int(a[i:i+2], 16) * w + int(b[i:i+2], 16) * (1 - w)) for i in (1, 3, 5))
if all(k in t and HEX.match(t[k]) for k in CORE):
    so = max(0.45, min(0.98, float(d.get('surfaceOpacity', 0.82))))
    p1 = cr(t['--ty-text-primary'], mix(t['--ty-background-card'], t['--ty-background-base'], so))
    p2 = cr(t['--ty-text-secondary'], t['--ty-background-base'])
    p3 = max(cr(t['--ty-theme-primary'], '#101426'), cr(t['--ty-theme-primary'], '#ffffff'))
    print('contrast primary %.2f  secondary %.2f  button %.2f' % (p1, p2, p3))
    if p1 < 7: errs.append('主字对比度 < 7.0')
    if p2 < 4.5: errs.append('次字对比度 < 4.5')
    if p3 < 4.5: errs.append('强调色按钮对比度 < 4.5')
print('\\n'.join('ERROR: ' + e for e in errs) if errs else 'ALL CHECKS PASSED')
\`\`\`

3) 汇报格式：
- \`.qwskin.zip\` 的完整路径与大小；
- 包内文件清单（文件名、像素尺寸、体积）；
- 核心色板（每个 token 的 hex）与自检脚本输出的三项对比度；
- 选用的 \`intro.style\`，以及 \`focus\` 等坐标是怎么从图里量出来的。

导入方法：千问里按 \`⌘⇧K\`（Windows：\`Ctrl+Shift+K\`）→「皮肤方案」→「自定义与外部皮肤包（DIY）」，把 \`.qwskin.zip\` 拖进去或点「导入皮肤包」，预览后启用；B 方案点「粘贴 JSON」，**只粘贴 \`\`\`json 代码块本身**。

---
本次我想要的千问皮肤主题 / 角色设定 / 本地参考图：
`;
  }

  root.__QWEN_SKIN_PACK__ = {
    SKIN_PACK_EXTENSION,
    MAX_ZIP_BYTES,
    MAX_IMAGE_BYTES,
    VALID_ASSET_SLOTS,
    crc32,
    detectImageMime,
    normalizeAssetPath,
    slugifyId,
    parseZipArchive,
    buildZipArchive,
    normalizeManifest,
    inspectSkinPack,
    exportSkinToZip,
    buildExternalSkinAuthoringPrompt
  };
})(globalThis);
