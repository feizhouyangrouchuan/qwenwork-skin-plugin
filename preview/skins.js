/* ==========================================================================
   千问大小姐 · skins.js — 皮肤目录 + 语义 Token 引擎 + 交互编排
   依赖：introEngine.js（window.IntroEngine）、ambientEngine.js（window.AmbientEngine）
   ========================================================================== */
(function () {
  'use strict';

  const A = '../assets/themes/';
  const CHAR_FULL = A + 'mascot-fullbody.png';
  const CHAR_CHIBI = A + 'mascot-chibi.png';

  const SKINS = [
    {
      id: 'porcelain-starlight', code: '01', name: '青花星穹', subtitle: '蓝金国风 · 暗色旗舰', badge: '本命推荐', ground: 'dark',
      wallpaper: A + 'theme-01-porcelain-starlight.jpg',
      description: '最贴近官方 MV 人设的星夜殿堂。青花星轨阵纹展开，鎏金笔触勾勒，星云漩涡聚像，金色扇光绽放。',
      intro: { style: 'porcelain', character: CHAR_FULL, kicker: 'Lady Qwen · Porcelain Starlight', title: '青花星穹', line: '「千问大小姐已就位，今天想一起完成什么大作呢？」' },
      ambient: { type: 'stardust', colors: ['#f0c97f', '#9fbfff', '#ffffff'] },
      lines: ['星穹已点亮，需要大小姐帮你写代码吗？', '千问帮我，事半功倍～', '移动鼠标试试，星尘会躲开你哦 ✨'],
      defaults: { wpOpacity: .92, wpBlur: 0, surfaceOpacity: .7, scrimOpacity: .72, wpPosX: 22, radiusStyle: 'soft', mascotMode: 'none', mascotOpacity: .95 },
      tokens: {
        '--ty-background-base': '#0e1224', '--ty-background-pc-sidebar': '#0a0e1e', '--ty-background-area': '#141a34',
        '--ty-background-card': '#141b38', '--ty-background-input': '#121935', '--ty-background-setting': '#11162c',
        '--ty-background-user-query': '#24305e', '--ty-theme-primary': '#e5b969', '--ty-theme-secondary': '#7ba3ff',
        '--ty-text-primary': '#f4f6ff', '--ty-text-secondary': '#c4cee8', '--ty-text-caption': '#8f9dc4',
        '--ty-line-border': 'rgba(229,185,105,0.22)', '--ty-line-capsule': 'rgba(196,206,232,0.12)', '--ty-line-heavier': 'rgba(229,185,105,0.42)',
        '--ty-background-hover': 'rgba(123,163,255,0.10)', '--ty-background-capsule': 'rgba(255,255,255,0.06)', '--ty-background-tag': 'rgba(229,185,105,0.16)',
        '--qw-btn-gradient': 'linear-gradient(135deg,#f6d690 0%,#d9a24a 100%)', '--qw-btn-glow': '0 6px 22px rgba(229,185,105,0.42)'
      },
      accents: ['#e5b969', '#7ba3ff', '#9c8cff', '#5cd6d0', '#f4a27e']
    },
    {
      id: 'cloud-milktea', code: '02', name: '云间茶会', subtitle: '浅色瓷白 · 奶茶热梗', badge: '日间护眼', ground: 'light',
      wallpaper: A + 'theme-02-cloud-milktea.jpg',
      description: '「请全国人民喝奶茶」热梗主题。淡紫水墨柔光漫开，珍珠与花瓣螺旋聚出 Q 版大小姐，柔和波纹弹跳入场。',
      intro: { style: 'milktea', character: CHAR_CHIBI, kicker: 'Lady Qwen · Cloud Milk-tea Salon', title: '云间茶会', line: '今天也请喝一杯灵感奶茶吧 🧋' },
      ambient: { type: 'pearls', colors: ['#b3a6ff', '#ffc9a6', '#ddd3ff'] },
      lines: ['叮咚！请你喝一杯冰镇青花珍珠奶茶 🧋', '浅色主文字对比度 13:1，办公一整天也不累眼', '点「原版」再切回来，看看瞬间变身！'],
      defaults: { wpOpacity: .94, wpBlur: 0, surfaceOpacity: .66, scrimOpacity: .62, wpPosX: 22, radiusStyle: 'soft', mascotMode: 'none', mascotOpacity: .95 },
      tokens: {
        '--ty-background-base': '#f7f6fc', '--ty-background-pc-sidebar': '#f3f1fb', '--ty-background-area': '#ffffff',
        '--ty-background-card': '#ffffff', '--ty-background-input': '#ffffff', '--ty-background-setting': '#faf9fe',
        '--ty-background-user-query': '#e9e6ff', '--ty-theme-primary': '#5b5ce6', '--ty-theme-secondary': '#d0895a',
        '--ty-text-primary': '#1d1f40', '--ty-text-secondary': '#474d78', '--ty-text-caption': '#6c7299',
        '--ty-line-border': 'rgba(91,92,230,0.16)', '--ty-line-capsule': 'rgba(91,92,230,0.10)', '--ty-line-heavier': 'rgba(91,92,230,0.32)',
        '--ty-background-hover': 'rgba(91,92,230,0.07)', '--ty-background-capsule': 'rgba(91,92,230,0.06)', '--ty-background-tag': 'rgba(91,92,230,0.10)',
        '--qw-btn-gradient': 'linear-gradient(135deg,#7a7cf6 0%,#5153dd 100%)', '--qw-btn-glow': '0 6px 18px rgba(91,92,230,0.32)'
      },
      accents: ['#5b5ce6', '#8a63e8', '#d0895a', '#3588c9', '#d65d8a']
    },
    {
      id: 'neon-cyber', code: '03', name: '赛博霓虹', subtitle: '全息国风 · 机能极客', badge: '炫酷吸睛', ground: 'dark',
      wallpaper: A + 'theme-03-neon-cyber.jpg',
      description: '矩阵光雨中，青紫激光逐行扫描描边，RGB 色差故障重构粒子，全息光刃斜切入场。',
      intro: { style: 'neon', character: CHAR_FULL, kicker: 'QWEN.OS // Neural Link v5.3', title: '赛博霓虹', line: '> 全息折扇矩阵校准完毕，欢迎回到未来工作台_' },
      ambient: { type: 'cyber', colors: ['#2ef2e2', '#b366ff', '#6cb4ff'] },
      lines: ['SYSTEM READY // 霓虹神经链路零延迟 ⚡', '聚焦输入框时 HUD 边角会亮起来', '鼠标划过会留下全息光轨哦'],
      defaults: { wpOpacity: .9, wpBlur: 0, surfaceOpacity: .64, scrimOpacity: .74, wpPosX: 22, radiusStyle: 'sharp', mascotMode: 'none', mascotOpacity: .9 },
      tokens: {
        '--ty-background-base': '#080a14', '--ty-background-pc-sidebar': '#090c1a', '--ty-background-area': '#10152b',
        '--ty-background-card': '#0f1530', '--ty-background-input': '#0d132a', '--ty-background-setting': '#0d1226',
        '--ty-background-user-query': '#17234a', '--ty-theme-primary': '#2ef2e2', '--ty-theme-secondary': '#b366ff',
        '--ty-text-primary': '#eef7ff', '--ty-text-secondary': '#b5cae0', '--ty-text-caption': '#7f98b8',
        '--ty-line-border': 'rgba(46,242,226,0.22)', '--ty-line-capsule': 'rgba(179,102,255,0.20)', '--ty-line-heavier': 'rgba(46,242,226,0.48)',
        '--ty-background-hover': 'rgba(46,242,226,0.09)', '--ty-background-capsule': 'rgba(46,242,226,0.06)', '--ty-background-tag': 'rgba(179,102,255,0.20)',
        '--qw-btn-gradient': 'linear-gradient(135deg,#2ef2e2 0%,#68c6ff 55%,#b366ff 100%)', '--qw-btn-glow': '0 0 0 1px rgba(46,242,226,.5), 0 6px 24px rgba(46,242,226,0.42)'
      },
      accents: ['#2ef2e2', '#b366ff', '#4ea8ff', '#ff5ea8', '#6bff95']
    },
    {
      id: 'sakura-twilight', code: '04', name: '落樱书阁', subtitle: '暮霞绯粉 · 电影唯美', badge: '浪漫氛围', ground: 'dark',
      wallpaper: A + 'theme-04-sakura-twilight.jpg',
      description: '斜照夕阳逆光，漫天发光樱瓣随风场汇聚拼出大小姐剪影与发丝，绯霞光晕柔焦绽放。',
      intro: { style: 'sakura', character: CHAR_FULL, kicker: 'Lady Qwen · Sakura Twilight', title: '落樱书阁', line: '暮色温柔，花瓣落肩——今晚也要一起闪闪发光。' },
      ambient: { type: 'sakura', colors: ['#ffa8c0', '#ffc9d8', '#f2a6c4'] },
      lines: ['绯粉落霞配丁香蓝发，二次元配色天花板 🌸', '点击发送，会有一阵花瓣风哦'],
      defaults: { wpOpacity: .92, wpBlur: 0, surfaceOpacity: .68, scrimOpacity: .7, wpPosX: 22, radiusStyle: 'soft', mascotMode: 'none', mascotOpacity: .9 },
      tokens: {
        '--ty-background-base': '#1a1222', '--ty-background-pc-sidebar': '#150e1d', '--ty-background-area': '#23172e',
        '--ty-background-card': '#241830', '--ty-background-input': '#22162d', '--ty-background-setting': '#1d1327',
        '--ty-background-user-query': '#3a2349', '--ty-theme-primary': '#f58fab', '--ty-theme-secondary': '#b9b4ff',
        '--ty-text-primary': '#fbf0f4', '--ty-text-secondary': '#dcc6d4', '--ty-text-caption': '#ab92a6',
        '--ty-line-border': 'rgba(245,143,171,0.22)', '--ty-line-capsule': 'rgba(185,180,255,0.15)', '--ty-line-heavier': 'rgba(245,143,171,0.45)',
        '--ty-background-hover': 'rgba(245,143,171,0.10)', '--ty-background-capsule': 'rgba(255,255,255,0.06)', '--ty-background-tag': 'rgba(185,180,255,0.18)',
        '--qw-btn-gradient': 'linear-gradient(135deg,#ff9bb6 0%,#c68ef7 100%)', '--qw-btn-glow': '0 6px 22px rgba(245,143,171,0.42)'
      },
      accents: ['#f58fab', '#b9b4ff', '#f3a678', '#e574c4', '#79c2ff']
    },
    {
      id: 'ink-jade', code: '05', name: '墨韵宣纸', subtitle: '浅色水墨 · 极简办公', badge: '高留白极简', ground: 'light',
      wallpaper: A + 'theme-05-ink-jade.jpg',
      description: '宣纸上一滴青墨晕开，毛笔干湿笔触绘出淡雅轮廓，朱砂「千问」落印，画卷向两侧舒展。',
      intro: { style: 'ink', character: CHAR_FULL, kicker: 'Lady Qwen · Ink & Jade', title: '墨韵宣纸', line: '青墨微染，素卷舒展，敬请落笔。' },
      ambient: { type: 'inkgold', colors: ['#c9a66b', '#d8b97a', '#b08a4a'] },
      lines: ['极简留白 + 14:1 徽墨对比度，重度办公最爱 🪭', '开场会落下一枚朱砂「千问」印哦'],
      defaults: { wpOpacity: .96, wpBlur: 0, surfaceOpacity: .72, scrimOpacity: .42, wpPosX: 22, radiusStyle: 'balanced', mascotMode: 'none', mascotOpacity: .88 },
      tokens: {
        '--ty-background-base': '#f5f4ef', '--ty-background-pc-sidebar': '#f1efe7', '--ty-background-area': '#fcfbf8',
        '--ty-background-card': '#fdfcf8', '--ty-background-input': '#fdfcf8', '--ty-background-setting': '#f7f6f1',
        '--ty-background-user-query': '#e7ecf5', '--ty-theme-primary': '#2e478c', '--ty-theme-secondary': '#c23b26',
        '--ty-text-primary': '#1b1f2a', '--ty-text-secondary': '#4a5268', '--ty-text-caption': '#6f778d',
        '--ty-line-border': 'rgba(46,71,140,0.15)', '--ty-line-capsule': 'rgba(46,71,140,0.10)', '--ty-line-heavier': 'rgba(46,71,140,0.32)',
        '--ty-background-hover': 'rgba(46,71,140,0.06)', '--ty-background-capsule': 'rgba(46,71,140,0.05)', '--ty-background-tag': 'rgba(194,59,38,0.10)',
        '--qw-btn-gradient': 'linear-gradient(135deg,#3a57a6 0%,#243973 100%)', '--qw-btn-glow': '0 5px 16px rgba(46,71,140,0.28)'
      },
      accents: ['#2e478c', '#c23b26', '#2f6f68', '#6b5096', '#9a7138']
    },
    {
      id: 'amber-atelier', code: '06', name: '暖金夜读', subtitle: '星辰书房 · 暖暗书桌', badge: '深夜沉浸', ground: 'dark',
      wallpaper: A + 'theme-06-amber-atelier.jpg',
      description: '深夜琥珀萤火光尘聚拢，暖金轮廓光缓缓点亮大小姐，胶片暗角如光圈般褪去进入工作台。',
      intro: { style: 'amber', character: CHAR_FULL, kicker: 'Lady Qwen · Amber Atelier', title: '暖金夜读', line: '深夜书房的灯已为你点亮，继续未完的灵感吧。' },
      ambient: { type: 'embers', colors: ['#ffb85c', '#ffd88f', '#ff9f43'] },
      lines: ['酒红暖金的书房质感，越夜越沉浸 🕯', '台灯会轻轻闪烁，像真的一样～'],
      defaults: { wpOpacity: .92, wpBlur: 0, surfaceOpacity: .7, scrimOpacity: .74, wpPosX: 22, radiusStyle: 'soft', mascotMode: 'none', mascotOpacity: .9 },
      tokens: {
        '--ty-background-base': '#191217', '--ty-background-pc-sidebar': '#140d11', '--ty-background-area': '#231920',
        '--ty-background-card': '#241a21', '--ty-background-input': '#22181f', '--ty-background-setting': '#1b1318',
        '--ty-background-user-query': '#36262f', '--ty-theme-primary': '#ebae54', '--ty-theme-secondary': '#8e9fef',
        '--ty-text-primary': '#f8efe6', '--ty-text-secondary': '#d6c4b8', '--ty-text-caption': '#a69386',
        '--ty-line-border': 'rgba(235,174,84,0.22)', '--ty-line-capsule': 'rgba(248,239,230,0.11)', '--ty-line-heavier': 'rgba(235,174,84,0.44)',
        '--ty-background-hover': 'rgba(235,174,84,0.09)', '--ty-background-capsule': 'rgba(255,255,255,0.06)', '--ty-background-tag': 'rgba(142,159,239,0.18)',
        '--qw-btn-gradient': 'linear-gradient(135deg,#f6c676 0%,#d48d38 100%)', '--qw-btn-glow': '0 6px 22px rgba(235,174,84,0.42)'
      },
      accents: ['#ebae54', '#8e9fef', '#df7d6a', '#68c9a8', '#d48cff']
    },
    {
      id: 'native-light', code: '原版', name: '原版千问', subtitle: '1:1 真实默认界面', badge: 'Before', ground: 'light',
      wallpaper: '', description: '1:1 还原千问 Mac 桌面端默认浅色界面，一键对比换肤前后。',
      intro: null, ambient: null, lines: ['切回任意大小姐皮肤就能召唤壁纸与动效哦～'],
      defaults: { wpOpacity: 0, wpBlur: 0, surfaceOpacity: 1, scrimOpacity: 0, wpPosX: 22, radiusStyle: 'soft', mascotMode: 'none', mascotOpacity: .95 },
      tokens: {
        '--ty-background-base': '#ffffff', '--ty-background-pc-sidebar': '#f5f6f8', '--ty-background-area': '#ffffff',
        '--ty-background-card': '#ffffff', '--ty-background-input': '#ffffff', '--ty-background-setting': '#ffffff',
        '--ty-background-user-query': '#f0f4ff', '--ty-theme-primary': '#426eff', '--ty-theme-secondary': '#426eff',
        '--ty-text-primary': '#1f2329', '--ty-text-secondary': '#555b66', '--ty-text-caption': '#8e95a3',
        '--ty-line-border': '#e6e8ee', '--ty-line-capsule': '#eceef3', '--ty-line-heavier': '#d3d7e4',
        '--ty-background-hover': 'rgba(0,0,0,0.04)', '--ty-background-capsule': 'rgba(0,0,0,0.045)', '--ty-background-tag': '#edf0ff',
        '--qw-btn-gradient': '#141518', '--qw-btn-glow': 'none'
      },
      accents: ['#426eff']
    }
  ];

  const RADIUS = { sharp: ['10px', '6px'], balanced: ['16px', '9px'], soft: ['22px', '10px'] };

  /* ---------------- colour math ---------------- */
  const hexRgb = hex => { let h = hex.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgbHex = ([r, g, b]) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const rgba = (hex, a) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${(+a).toFixed(3)})`; };
  const mix = (a, b, t) => { const A1 = hexRgb(a), B1 = hexRgb(b); return rgbHex(A1.map((v, i) => v * t + B1[i] * (1 - t))); };
  const lum = hex => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; const [r, g, b] = hexRgb(hex); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const inverseText = acc => contrast(acc, '#0e111d') >= contrast(acc, '#ffffff') ? '#0e111d' : '#ffffff';

  /* ---------------- state ---------------- */
  const QS = new URLSearchParams(location.search);
  const DEBUG = { freeze: QS.has('freeze') ? Number(QS.get('freeze')) : null, skin: QS.get('skin') };
  const PREF_KEY = 'lady-qwen-preview-prefs';
  const saved = (() => { try { return JSON.parse(localStorage.getItem(PREF_KEY)) || {}; } catch (_) { return {}; } })();
  if (DEBUG.skin && SKINS.some(s => s.id === DEBUG.skin)) saved.skinId = DEBUG.skin;
  const state = {
    skinId: SKINS.some(s => s.id === saved.skinId) ? saved.skinId : 'porcelain-starlight',
    mode: 'daily', view: 'hero',
    prefs: { intro: saved.intro !== false, introOnSwitch: saved.introOnSwitch !== false, particles: saved.particles !== false, parallax: saved.parallax !== false },
    overrides: {}, drawer: false, gallery: false, settings: false, sidebarCollapsed: false
  };
  const savePrefs = () => { try { localStorage.setItem(PREF_KEY, JSON.stringify({ ...state.prefs, skinId: state.skinId })); } catch (_) {} };
  const $ = id => document.getElementById(id);
  const win = $('qwenWindow');
  const skin = () => SKINS.find(s => s.id === state.skinId) || SKINS[0];
  const tuning = s => ({ ...s.defaults, accent: s.tokens['--ty-theme-primary'], ...(state.overrides[s.id] || {}) });

  /* ---------------- apply skin ---------------- */
  function applySkin(s, opts = {}) {
    const t = tuning(s);
    const native = !s.wallpaper;
    win.dataset.skin = s.id;
    win.dataset.ground = s.ground;
    Object.entries(s.tokens).forEach(([k, v]) => win.style.setProperty(k, v));

    const acc = t.accent;
    const inv = inverseText(acc);
    win.style.setProperty('--ty-theme-primary', acc);
    win.style.setProperty('--ty-color-primary', acc);
    win.style.setProperty('--ty-text-theme', s.ground === 'dark' ? mix(acc, '#ffffff', 0.86) : acc);
    win.style.setProperty('--ty-text-on-inverse', inv);
    win.style.setProperty('--ty-background-option-on', native ? 'rgba(0,0,0,0.05)' : rgba(acc, s.ground === 'dark' ? 0.15 : 0.10));
    if (acc.toLowerCase() !== s.tokens['--ty-theme-primary'].toLowerCase()) {
      win.style.setProperty('--qw-btn-gradient', `linear-gradient(135deg, ${mix(acc, '#ffffff', 0.82)} 0%, ${mix(acc, '#000000', 0.82)} 100%)`);
      win.style.setProperty('--qw-btn-glow', `0 6px 22px ${rgba(acc, 0.4)}`);
    }

    const op = t.surfaceOpacity;
    const T = s.tokens;
    win.style.setProperty('--qw-sidebar-rgba', native ? 'transparent' : rgba(T['--ty-background-pc-sidebar'], Math.min(0.94, op * 0.92)));
    win.style.setProperty('--qw-card-rgba', native ? T['--ty-background-card'] : rgba(T['--ty-background-card'], op));
    win.style.setProperty('--qw-input-rgba', native ? T['--ty-background-input'] : rgba(T['--ty-background-input'], Math.min(0.97, op + 0.06)));
    win.style.setProperty('--qw-user-msg-rgba', native ? T['--ty-background-user-query'] : rgba(T['--ty-background-user-query'], Math.min(0.96, op + 0.08)));
    win.style.setProperty('--qw-modal-bg', native ? '#ffffff' : rgba(T['--ty-background-setting'], 0.9));
    win.style.setProperty('--qw-surface-blur', native ? '0px' : '22px');
    win.style.setProperty('--qw-focus-ring', native ? '0 0 0 2px rgba(66,110,255,.18), 0 10px 30px -12px rgba(0,0,0,.12)' : `0 0 0 1px ${rgba(acc, 0.35)}, 0 18px 50px -18px ${rgba(acc, 0.45)}`);

    const base = T['--ty-background-base'];
    const scrim = s.ground === 'dark'
      ? `radial-gradient(44% 48% at 58% 50%, ${rgba(base, 0.7)} 0%, ${rgba(base, 0.32)} 58%, transparent 100%), linear-gradient(92deg, ${rgba(base, 0.62)} 0%, ${rgba(base, 0.3)} 40%, ${rgba(base, 0.04)} 72%, transparent 100%)`
      : `radial-gradient(44% 48% at 58% 50%, ${rgba(base, 0.72)} 0%, ${rgba(base, 0.3)} 58%, transparent 100%), linear-gradient(92deg, ${rgba(base, 0.62)} 0%, ${rgba(base, 0.3)} 40%, ${rgba(base, 0.04)} 72%, transparent 100%)`;
    win.style.setProperty('--qw-scrim-gradient', scrim);
    win.style.setProperty('--qw-wp-opacity', t.wpOpacity);
    win.style.setProperty('--qw-wp-blur', t.wpBlur + 'px');
    win.style.setProperty('--qw-wp-pos-x', t.wpPosX + '%');
    win.style.setProperty('--qw-scrim-opacity', t.scrimOpacity);
    const rad = RADIUS[t.radiusStyle] || RADIUS.soft;
    win.style.setProperty('--qw-radius-card', rad[0]);
    win.style.setProperty('--qw-radius-control', rad[1]);

    // wallpaper (cross-fade)
    const wp = $('qwWallpaper');
    if (s.wallpaper && !wp.src.endsWith(s.wallpaper.replace('../', ''))) {
      wp.classList.add('is-swapping');
      const img = new Image();
      img.onload = () => { wp.src = s.wallpaper; requestAnimationFrame(() => wp.classList.remove('is-swapping')); };
      img.src = s.wallpaper;
    }
    // optional true 2.5D layered plates (bg plate + transparent figure)
    const fig = $('qwFigure');
    if (s.layers && s.layers.fg) {
      fig.classList.remove('hidden');
      $('qwFigureImg').src = s.layers.fg;
      if (s.layers.bg) wp.src = s.layers.bg;
    } else fig.classList.add('hidden');

    // stage bleed
    $('stageBleed').style.setProperty('--bleed-img', s.wallpaper ? `url("${s.wallpaper}")` : 'none');
    $('stageBleed').style.opacity = s.wallpaper ? '' : '0.05';

    // mascot pendant
    const m = $('qwMascot');
    if (t.mascotMode === 'none') m.classList.add('hidden');
    else {
      const src = t.mascotMode === 'fullbody' ? CHAR_FULL : CHAR_CHIBI;
      $('qwMascotImg').src = src;
      m.style.setProperty('--mask', `url("${src}")`);
      win.style.setProperty('--qw-mascot-width', t.mascotMode === 'fullbody' ? '112px' : '132px');
      win.style.setProperty('--qw-mascot-opacity', t.mascotOpacity);
      m.classList.remove('hidden');
    }

    // ambient engine
    window.AmbientEngine && AmbientEngine.configure(s.ambient ? { ...s.ambient, ground: s.ground } : null);
    win.classList.toggle('no-parallax', !state.prefs.parallax);

    renderRail(); renderSettingsSkins(); renderCaption(); updateContrast(s, t);
    $('drawerSkinName').textContent = s.name;
    if (opts.intro) playIntro(s);
  }

  /* ---------------- intro director ---------------- */
  let introBusy = false;
  function playIntro(s = skin(), { quiet } = {}) {
    const root = win.querySelector('.intro-root');
    if (!s.intro || !window.IntroEngine) {
      root.classList.remove('is-on', 'is-booting');
      if (!quiet) toast('原版千问没有主题开场，请先选择任意一套大小姐皮肤');
      return;
    }
    closeSettings();
    const wr = win.getBoundingClientRect();
    const target = (state.view === 'hero' ? $('qwComposer') : $('qwChat')).getBoundingClientRect();
    const focus = { x: target.left - wr.left + target.width / 2, y: target.top - wr.top + target.height / 2 };
    introBusy = true;
    AmbientEngine.pause(true);
    win.classList.add('intro-running');
    win.classList.remove('intro-exiting');
    IntroEngine.play(win, s.intro, {
      focus,
      freezeAt: DEBUG.freeze,
      onExit() { win.classList.add('intro-exiting'); },
      onDone() {
        win.classList.remove('intro-running', 'intro-exiting');
        introBusy = false;
        AmbientEngine.pause(false);
        const r = $('qwComposer').getBoundingClientRect();
        if (state.view === 'hero') AmbientEngine.burst(r.left + r.width / 2, r.top + r.height / 2, { power: 1.8, radius: 150 });
      }
    });
  }

  /* ---------------- mode / view ---------------- */
  function setMode(mode, evt) {
    state.mode = mode;
    const daily = mode === 'daily';
    win.dataset.mode = mode;
    document.querySelectorAll('.qw-seg-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
    $('navDaily').classList.toggle('hidden', !daily);
    $('navWork').classList.toggle('hidden', daily);
    $('toolsDaily').classList.toggle('hidden', !daily);
    $('toolsWork').classList.toggle('hidden', daily);
    $('qwPromo').classList.toggle('hidden', !daily);
    $('qwWorkRow').classList.toggle('hidden', daily);
    $('qwModelLabel').textContent = daily ? 'Qwen-快速' : 'Qwen4-Max';
    $('qwGreetText').textContent = daily ? '你好，我是千问' : '千问，你的工作助理';
    $('qwInput').placeholder = daily ? '向千问提问' : '@调用连接/技能，添加文件';
    $('qwFootText').textContent = daily ? '试试千问语音输入法' : '从一个好用的工作台开始';
    switchView('hero');
    if (evt) burstAt(evt.currentTarget, 1.1);
  }

  function switchView(view, convo, navId) {
    state.view = view;
    $('qwHero').classList.toggle('hidden', view !== 'hero');
    $('qwChat').classList.toggle('hidden', view !== 'chat');
    $('qwFoot').classList.toggle('hidden', view !== 'hero');
    if (view === 'hero') { const h = $('qwHero'); h.style.animation = 'none'; void h.offsetWidth; h.style.animation = ''; }
    const nav = state.mode === 'daily' ? $('navDaily') : $('navWork');
    const active = navId || (view === 'hero' ? 'new' : null);
    nav.querySelectorAll('.qw-nav-item[data-nav]').forEach(b => b.classList.toggle('active', b.dataset.nav === active));
    if (view === 'chat' && convo) renderConversation(CONVOS[convo] || CONVOS['skin-dev']);
  }

  /* ---------------- chat demo ---------------- */
  const CONVOS = {
    'skin-dev': {
      user: '帮我看看怎么给千问 Mac 桌面端做一套升级也不容易失效的「千问大小姐」皮肤？',
      tool: '已分析 @ali/qianwen-theme · 137 个语义 CSS 变量',
      intro: '好主意！我检查了本地千问桌面端架构，推荐 **三层抗升级换肤方案**：只覆写语义 Token，视觉层独立挂载，设置入口自愈。',
      lang: 'json · skin.json（声明式皮肤契约）',
      code: '{\n  "schemaVersion": 1,\n  "id": "lady-qwen-porcelain-starlight",\n  "tokens": {\n    "--ty-background-base": "#0E1224",\n    "--ty-theme-primary": "#E5B969"\n  },\n  "intro": { "enabled": true, "style": "porcelain" }\n}',
      outro: '通过外挂扩展覆写 --ty-* 变量（零随机类名依赖），千问升级后自动保活，并可在「设置 → 外观与皮肤」里随时切换。'
    },
    milktea: {
      user: '用「千问大小姐请全国人民喝奶茶」的梗，写一段 15 秒的 B 站换肤视频开场口播！',
      tool: '已调用创作技能 · B站二次元口播脚本',
      intro: '安排！这段开场把 **请喝奶茶** 热梗和皮肤开场动画无缝接起来：',
      lang: 'markdown · 15s 黄金开场',
      code: '[00:00] 点开千问 → 青花星穹开场：鎏金描线 + 星云聚像\n「请全国人民喝完奶茶，千问大小姐居然住进我电脑了？！」\n\n[00:05] 六套皮肤混剪：星穹 / 奶茶 / 赛博 / 落樱 / 水墨 / 夜读\n「把 GitHub 链接发给千问，一键换同款！」',
      outro: '切到「02 云间茶会」再点顶部「开场」，看看珍珠螺旋聚像的出片节奏～'
    }
  };
  let typingTimer = 0;
  function highlight(code, lang) {
    const esc = escapeHtml(code);
    if (!/json/.test(lang)) return esc.replace(/^(\[.*?\])/gm, '<span class="k">$1</span>').replace(/(「.*?」)/g, '<span class="s">$1</span>');
    return esc.replace(/(&quot;[^&]*?&quot;)(\s*:)/g, '<span class="k">$1</span>$2').replace(/:\s*(&quot;[^&]*?&quot;)/g, ': <span class="s">$1</span>');
  }
  function renderConversation(d) {
    clearInterval(typingTimer);
    const col = $('qwChatCol');
    col.innerHTML = `
      <div class="qw-msg-user">${escapeHtml(d.user)}</div>
      <div class="qw-msg-ai">
        <img class="qw-ai-avatar" src="${CHAR_CHIBI}" alt="千问大小姐" />
        <div class="qw-ai-card">
          <div class="qw-tool-pill"><svg width="12" height="12"><use href="#i-spark"/></svg>${escapeHtml(d.tool)}</div>
          <p class="qw-typing" id="qwTypeTarget"></p>
          <div class="qw-reveal" style="opacity:0;transform:translateY(8px);transition:opacity .5s,transform .6s var(--ease-out)">
            <div class="qw-code"><div class="qw-code-head"><span>${escapeHtml(d.lang)}</span><button type="button" data-copy>复制</button></div><pre><code>${highlight(d.code, d.lang)}</code></pre></div>
            <p>${escapeHtml(d.outro)}</p>
            <div class="qw-ai-actions">
              <button type="button" data-act="like">👍 有帮助</button>
              <button type="button" data-act="intro">▶ 再看一次开场</button>
              <button type="button" data-act="settings">外观设置</button>
            </div>
          </div>
        </div>
      </div>`;
    const target = $('qwTypeTarget');
    const html = escapeHtml(d.intro).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    const plain = d.intro.replace(/\*\*/g, '');
    let i = 0;
    const reveal = () => { target.classList.remove('qw-typing'); target.innerHTML = html; const r = col.querySelector('.qw-reveal'); r.style.opacity = 1; r.style.transform = 'none'; };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) reveal();
    else typingTimer = setInterval(() => {
      i += 2; target.textContent = plain.slice(0, i);
      if (i >= plain.length) { clearInterval(typingTimer); reveal(); }
    }, 18);
    col.querySelector('[data-copy]').addEventListener('click', () => { navigator.clipboard && navigator.clipboard.writeText(d.code).catch(() => {}); toast('已复制到剪贴板'); });
    col.querySelector('[data-act="like"]').addEventListener('click', e => { burstAt(e.currentTarget, 1); toast('大小姐收到你的点赞啦 ✨'); });
    col.querySelector('[data-act="intro"]').addEventListener('click', () => playIntro());
    col.querySelector('[data-act="settings"]').addEventListener('click', () => openSettings());
    $('qwChatScroll').scrollTop = 0;
  }
  function send(text, evt) {
    const clean = (text || '').trim();
    const s = skin(), t = tuning(s);
    if (evt) burstAt(evt.currentTarget || evt.target, 1.5);
    switchView('chat');
    renderConversation({
      user: clean || '展示一下当前这套皮肤的对话效果！',
      tool: `千问大小姐 · ${s.name} 实时演示`,
      intro: `收到！这是 **${s.name} · ${s.subtitle}** 在真实对话列里的阅读清晰度与玻璃通透感。`,
      lang: `skin-config · ${s.id}`,
      code: `wallpaper.opacity  ${Math.round(t.wpOpacity * 100)}%     wallpaper.posX  ${t.wpPosX}%\nglass.opacity      ${Math.round(t.surfaceOpacity * 100)}%     scrim           ${Math.round(t.scrimOpacity * 100)}%\naccent             ${t.accent}   intro           ${state.prefs.intro ? 'on' : 'off'}`,
      outro: '打开顶部「调参」可以边看这段对话边拖滑块，满意后导出 skin.json 即可装进正式插件。'
    });
  }

  /* ---------------- renderers ---------------- */
  function renderRail() {
    const rail = $('skinRail');
    rail.innerHTML = SKINS.map((s, i) => `${s.id === 'native-light' ? '<span class="rail-divider"></span>' : ''}
      <button type="button" class="rail-item ${s.id === state.skinId ? 'active' : ''} ${s.wallpaper ? '' : 'is-native'}" data-skin="${s.id}"
        style="--acc:${s.tokens['--ty-theme-primary']};${s.wallpaper ? `--thumb:url('${s.wallpaper}')` : ''}" title="${s.name} · ${s.subtitle}${i < 6 ? ` (${i + 1})` : ' (0)'}">
        <span class="rail-thumb"></span><span class="rail-code">${s.wallpaper ? s.code : '00'}</span><span class="rail-name">${s.name}</span>
      </button>`).join('');
  }
  function renderCaption() {
    const s = skin();
    $('stageCaption').innerHTML = `<b>${s.code}</b><i></i><span>${s.name} · ${s.subtitle}</span><i></i><span>QIANWEN MAC 5.3 · ${state.mode === 'daily' ? '日常' : '工作'} · 1:1</span>`;
  }
  function renderSettingsSkins() {
    $('settingsSkinGrid').innerHTML = SKINS.map(s => `
      <button type="button" class="qw-skin-card ${s.id === state.skinId ? 'selected' : ''}" data-pick="${s.id}">
        <div class="qw-skin-thumb" style="${s.wallpaper ? `--thumb:url('${s.wallpaper}')` : 'background:linear-gradient(135deg,#fff,#e8ebf2)'}"></div>
        <div class="qw-skin-meta"><strong>${s.name}</strong><span>${s.ground === 'dark' ? '暗色' : '浅色'}</span></div>
      </button>`).join('');
  }
  function renderGallery() {
    $('galleryGrid').innerHTML = SKINS.filter(s => s.wallpaper).map((s, i) => `
      <article class="g-card ${s.id === state.skinId ? 'is-current' : ''}" style="--i:${i};--acc:${s.tokens['--ty-theme-primary']};--side:${rgba(s.tokens['--ty-background-pc-sidebar'], .62)};--card:${rgba(s.tokens['--ty-background-input'], .7)};--txt:${s.tokens['--ty-text-primary']}">
        <div class="g-thumb"><img src="${s.wallpaper}" alt="${s.name}" loading="lazy" /><div class="g-ui"><i></i></div><div class="g-shine"></div>
          <div class="g-tags"><span>${s.code}</span><span>${s.ground === 'dark' ? 'DARK' : 'LIGHT'}</span><span>${s.badge}</span></div></div>
        <div class="g-body">
          <h3><span>${s.name} <small>${s.subtitle}</small></span><span class="g-swatches">${['--ty-background-pc-sidebar', '--ty-background-base', '--ty-theme-primary', '--ty-theme-secondary'].map(k => `<i style="background:${s.tokens[k]}"></i>`).join('')}</span></h3>
          <p>${s.description}</p>
          <div class="g-actions"><button type="button" class="sbtn primary" data-apply="${s.id}">应用并体验</button><button type="button" class="sbtn" data-intro="${s.id}"><svg width="11" height="11"><use href="#i-play"/></svg><span>开场</span></button></div>
        </div>
      </article>`).join('');
  }
  function updateContrast(s, t) {
    const T = s.tokens, native = !s.wallpaper;
    const card = native ? T['--ty-background-card'] : mix(T['--ty-background-card'], T['--ty-background-base'], t.surfaceOpacity);
    const rows = [
      ['主文字 / 输入框', contrast(T['--ty-text-primary'], card), 7],
      ['次文字 / 背景', contrast(T['--ty-text-secondary'], T['--ty-background-base']), 4.5],
      ['说明文字 / 背景', contrast(T['--ty-text-caption'], T['--ty-background-base']), 4.5],
      ['按钮文字 / 强调色', contrast(inverseText(t.accent), t.accent), 4.5]
    ];
    $('contrastBox').innerHTML = rows.map(([l, v, min]) => `<div class="d-crow"><span>${l}</span><span class="d-badge ${v >= min ? 'pass' : 'warn'}">${v.toFixed(1)}:1 ${v >= min ? (v >= 7 ? 'AAA' : 'AA') : '偏低'}</span></div>`).join('');
  }

  /* ---------------- drawer controls ---------------- */
  const RANGES = [
    ['rWpOpacity', 'vWpOpacity', 'wpOpacity', 100, v => v + '%'],
    ['rWpBlur', 'vWpBlur', 'wpBlur', 1, v => v + 'px'],
    ['rWpPosX', 'vWpPosX', 'wpPosX', 1, v => v + '%'],
    ['rSurface', 'vSurface', 'surfaceOpacity', 100, v => v + '%'],
    ['rScrim', 'vScrim', 'scrimOpacity', 100, v => v + '%'],
    ['rMascot', 'vMascot', 'mascotOpacity', 100, v => v + '%']
  ];
  function syncControls() {
    const s = skin(), t = tuning(s);
    RANGES.forEach(([rid, vid, key, k, fmt]) => {
      const el = $(rid), v = Math.round(t[key] * k);
      el.value = v; $(vid).textContent = fmt(v);
      el.style.setProperty('--fill', ((v - el.min) / (el.max - el.min) * 100) + '%');
    });
    document.querySelectorAll('[data-radius]').forEach(b => b.classList.toggle('active', b.dataset.radius === t.radiusStyle));
    document.querySelectorAll('[data-mascot]').forEach(b => b.classList.toggle('active', b.dataset.mascot === t.mascotMode));
    $('accentSwatches').innerHTML = s.accents.map(h => `<button type="button" class="d-swatch ${h.toLowerCase() === t.accent.toLowerCase() ? 'active' : ''}" style="--c:${h}" data-acc="${h}" title="${h}"></button>`).join('')
      + `<label class="d-picker" title="自定义强调色"><input type="color" id="accPicker" value="${t.accent}" /></label>`;
    $('optIntro').checked = state.prefs.intro;
    $('optIntroOnSwitch').checked = state.prefs.introOnSwitch;
    $('optParticles').checked = state.prefs.particles;
    $('optParallax').checked = state.prefs.parallax;
    document.documentElement.style.setProperty('--st-acc', t.accent);
  }
  function setOverride(key, value) {
    const s = skin();
    state.overrides[s.id] = { ...(state.overrides[s.id] || {}), [key]: value };
    applySkin(s);
    syncControls();
  }

  /* ---------------- panels ---------------- */
  function openSettings() { state.settings = true; $('qwSettings').classList.add('open'); }
  function closeSettings() { state.settings = false; $('qwSettings').classList.remove('open'); }
  function toggleDrawer(force) {
    state.drawer = typeof force === 'boolean' ? force : !state.drawer;
    $('drawer').classList.toggle('open', state.drawer);
    $('btnToggleDrawer').classList.toggle('is-on', state.drawer);
  }
  function toggleGallery(force) {
    state.gallery = typeof force === 'boolean' ? force : !state.gallery;
    if (state.gallery) renderGallery();
    $('gallery').classList.toggle('open', state.gallery);
    $('btnToggleGallery').classList.toggle('is-on', state.gallery);
  }

  function selectSkin(id, opts = {}) {
    if (!SKINS.some(s => s.id === id)) return;
    const changed = id !== state.skinId;
    state.skinId = id;
    savePrefs();
    const s = skin();
    applySkin(s, { intro: opts.intro !== undefined ? opts.intro : (changed && state.prefs.introOnSwitch && !!s.intro) });
    syncControls();
  }

  /* ---------------- helpers ---------------- */
  function burstAt(el, power = 1) {
    if (!el || !el.getBoundingClientRect) return;
    const r = el.getBoundingClientRect();
    AmbientEngine.burst(r.left + r.width / 2, r.top + r.height / 2, { power });
  }
  function escapeHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  let toastT = 0;
  function toast(msg) { const el = $('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2600); }

  function exportJson() {
    const s = skin(), t = tuning(s);
    const manifest = {
      schemaVersion: 1, id: `lady-qwen-${s.id}`, name: `千问大小姐 · ${s.name}`, subtitle: s.subtitle, baseGround: s.ground,
      tokens: { ...s.tokens, '--ty-theme-primary': t.accent, '--ty-text-on-inverse': inverseText(t.accent) },
      visuals: {
        wallpaper: { source: s.wallpaper ? './assets/' + s.wallpaper.split('/').pop() : null, opacity: t.wpOpacity, blur: t.wpBlur, posX: t.wpPosX + '%', scrimOpacity: t.scrimOpacity },
        chrome: { radiusStyle: t.radiusStyle, surfaceOpacity: t.surfaceOpacity },
        mascot: { mode: t.mascotMode, opacity: t.mascotOpacity },
        ambient: s.ambient ? { ...s.ambient, enabled: state.prefs.particles, parallax: state.prefs.parallax } : null,
        intro: s.intro ? { enabled: state.prefs.intro, style: s.intro.style, character: './assets/' + s.intro.character.split('/').pop(), title: s.intro.title, line: s.intro.line } : null
      }
    };
    const json = JSON.stringify(manifest, null, 2);
    navigator.clipboard && navigator.clipboard.writeText(json).catch(() => {});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = `${manifest.id}.skin.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(`已导出并复制 ${manifest.id}.skin.json`);
  }

  function importFile(file) {
    if (!file) return;
    if (/\.json$/i.test(file.name)) {
      file.text().then(txt => {
        const m = JSON.parse(txt);
        const basis = SKINS.find(s => m.id && m.id.endsWith(s.id)) || skin();
        const id = 'custom-' + Date.now().toString(36);
        SKINS.splice(SKINS.length - 1, 0, {
          ...basis, id, code: '自定', name: (m.name || '自定义皮肤').replace(/^千问大小姐 · /, ''), badge: 'Imported',
          ground: m.baseGround || basis.ground, tokens: { ...basis.tokens, ...(m.tokens || {}) },
          defaults: { ...basis.defaults, ...(m.visuals && m.visuals.chrome ? { surfaceOpacity: m.visuals.chrome.surfaceOpacity || basis.defaults.surfaceOpacity, radiusStyle: m.visuals.chrome.radiusStyle || basis.defaults.radiusStyle } : {}) }
        });
        selectSkin(id, { intro: state.prefs.introOnSwitch });
        toast(`已导入「${SKINS.find(s => s.id === id).name}」并应用`);
      }).catch(() => toast('skin.json 解析失败，请检查格式'));
    } else {
      toast(`已识别 ${file.name} · 预览版只校验包名，正式插件将解包 skin.json + assets/ 并自动安装`);
    }
  }

  /* ---------------- boot ---------------- */
  document.addEventListener('DOMContentLoaded', () => {
    AmbientEngine.init({ root: win, under: $('qwAmbientUnder'), over: $('qwAmbientOver') });
    AmbientEngine.setFlags({ particles: state.prefs.particles, trail: state.prefs.particles, parallax: state.prefs.parallax });
    IntroEngine.preload([CHAR_FULL, CHAR_CHIBI]);
    setTimeout(() => IntroEngine.preload(SKINS.map(s => s.wallpaper)), 4500);

    // studio
    $('skinRail').addEventListener('click', e => { const b = e.target.closest('[data-skin]'); if (b) selectSkin(b.dataset.skin); });
    $('btnReplayIntro').addEventListener('click', () => { toggleGallery(false); playIntro(); });
    $('btnOpenSettings').addEventListener('click', () => { toggleGallery(false); state.settings ? closeSettings() : openSettings(); });
    $('btnToggleDrawer').addEventListener('click', () => { toggleGallery(false); toggleDrawer(); });
    $('btnCloseDrawer').addEventListener('click', () => toggleDrawer(false));
    $('btnToggleGallery').addEventListener('click', () => toggleGallery());
    $('btnCloseGallery').addEventListener('click', () => toggleGallery(false));
    $('galleryGrid').addEventListener('click', e => {
      const a = e.target.closest('[data-apply]'), p = e.target.closest('[data-intro]');
      if (a) { toggleGallery(false); selectSkin(a.dataset.apply, { intro: false }); toast(`已切换至「${skin().name}」`); }
      if (p) { toggleGallery(false); selectSkin(p.dataset.intro, { intro: true }); }
    });
    $('galleryGrid').addEventListener('pointermove', e => {
      const c = e.target.closest('.g-card'); if (!c) return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--ry', ((x - 0.5) * 6).toFixed(2) + 'deg'); c.style.setProperty('--rx', ((0.5 - y) * 5).toFixed(2) + 'deg');
      c.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); c.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    });
    $('galleryGrid').addEventListener('pointerout', e => { const c = e.target.closest('.g-card'); if (c && !c.contains(e.relatedTarget)) { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); } });

    // sidebar
    const toggleSidebar = () => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
      win.classList.toggle('sidebar-collapsed', state.sidebarCollapsed);
      $('btnExpandSidebar').classList.toggle('hidden', !state.sidebarCollapsed);
    };
    $('btnCollapseSidebar').addEventListener('click', toggleSidebar);
    $('btnExpandSidebar').addEventListener('click', toggleSidebar);
    document.querySelectorAll('.qw-seg-btn').forEach(b => b.addEventListener('click', e => { if (state.mode !== b.dataset.mode) setMode(b.dataset.mode, e); }));
    document.querySelectorAll('.qw-nav-item[data-nav]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.nav === 'new') switchView('hero'); else switchView('chat', b.dataset.convo || 'skin-dev', b.dataset.nav);
    }));
    $('btnToolWork').addEventListener('click', e => setMode('work', e));
    $('btnPromoCta').addEventListener('click', e => { burstAt(e.currentTarget, 1.3); setMode('work'); });
    document.querySelectorAll('[data-quick]').forEach(b => b.addEventListener('click', e => send(b.dataset.quick, e)));
    document.querySelectorAll('#qwWorkRow [data-convo]').forEach(b => b.addEventListener('click', e => { burstAt(e.currentTarget, 1); switchView('chat', b.dataset.convo, b.dataset.convo === 'milktea' ? 't2' : 't1'); }));
    $('btnBackHome').addEventListener('click', () => switchView('hero'));

    // composer
    const input = $('qwInput');
    const arm = () => $('qwComposer').classList.toggle('is-armed', input.value.trim().length > 0);
    input.addEventListener('input', arm);
    const sendHero = e => { send(input.value, e); input.value = ''; arm(); };
    $('btnSend').addEventListener('click', sendHero);
    $('btnSendWork').addEventListener('click', sendHero);
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendHero({ currentTarget: $(state.mode === 'daily' ? 'btnSend' : 'btnSendWork') }); } });
    const chatInput = $('qwChatInput');
    const sendChat = e => { send(chatInput.value || '再演示一次对话态', e); chatInput.value = ''; };
    $('btnChatSend').addEventListener('click', sendChat);
    chatInput.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendChat({ currentTarget: $('btnChatSend') }); } });

    // settings
    ['btnInAppSettings', 'btnUserPill', 'btnTopbarSkin'].forEach(id => $(id).addEventListener('click', openSettings));
    $('btnCloseSettings').addEventListener('click', closeSettings);
    $('qwSettings').addEventListener('click', e => { if (e.target.id === 'qwSettings') closeSettings(); });
    $('settingsSkinGrid').addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b) selectSkin(b.dataset.pick, { intro: false }); });
    $('btnTestIntro').addEventListener('click', () => playIntro());
    $('optIntro').addEventListener('change', e => { state.prefs.intro = e.target.checked; savePrefs(); toast(e.target.checked ? '启动时将播放主题开场' : '启动将直接进入工作台'); });
    $('optIntroOnSwitch').addEventListener('change', e => { state.prefs.introOnSwitch = e.target.checked; savePrefs(); });
    $('optParticles').addEventListener('change', e => { state.prefs.particles = e.target.checked; savePrefs(); AmbientEngine.setFlags({ particles: e.target.checked, trail: e.target.checked }); applySkin(skin()); });
    $('optParallax').addEventListener('change', e => { state.prefs.parallax = e.target.checked; savePrefs(); AmbientEngine.setFlags({ parallax: e.target.checked }); win.classList.toggle('no-parallax', !e.target.checked); });
    document.querySelectorAll('[data-mascot]').forEach(b => b.addEventListener('click', () => setOverride('mascotMode', b.dataset.mascot)));
    $('importFile').addEventListener('change', e => importFile(e.target.files[0]));
    const drop = $('importDrop');
    drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('drag'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
    drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('drag'); importFile(e.dataTransfer.files[0]); });

    // drawer
    RANGES.forEach(([rid, , key, k]) => $(rid).addEventListener('input', e => setOverride(key, Number(e.target.value) / k)));
    document.querySelectorAll('[data-radius]').forEach(b => b.addEventListener('click', () => setOverride('radiusStyle', b.dataset.radius)));
    $('accentSwatches').addEventListener('click', e => { const b = e.target.closest('[data-acc]'); if (b) setOverride('accent', b.dataset.acc); });
    $('accentSwatches').addEventListener('input', e => { if (e.target.id === 'accPicker') setOverride('accent', e.target.value); });
    $('btnResetTuning').addEventListener('click', () => { delete state.overrides[state.skinId]; applySkin(skin()); syncControls(); toast('已恢复默认推荐参数'); });
    $('btnExport').addEventListener('click', exportJson);

    // mascot
    let li = 0, bt = 0;
    $('qwMascot').addEventListener('click', e => {
      burstAt(e.currentTarget.querySelector('.qw-mascot-body'), 1.2);
      const lines = skin().lines || ['千问大小姐随时待命！'];
      const b = $('qwMascotBubble'); b.textContent = lines[li++ % lines.length]; b.classList.add('show');
      clearTimeout(bt); bt = setTimeout(() => b.classList.remove('show'), 3200);
    });

    // keyboard
    document.addEventListener('keydown', e => {
      const typing = /textarea|input/i.test(e.target.tagName);
      if (e.key === 'Escape') { closeSettings(); toggleGallery(false); return; }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); state.settings ? closeSettings() : openSettings(); return; }
      if (typing || e.metaKey || e.ctrlKey || e.altKey || introBusy) return;
      if (e.key === 'r' || e.key === 'R') playIntro();
      else if (e.key === 'g' || e.key === 'G') toggleGallery();
      else if (/^[0-6]$/.test(e.key)) { const s = e.key === '0' ? SKINS.find(x => x.id === 'native-light') : SKINS[+e.key - 1]; if (s) selectSkin(s.id); }
    });

    // first paint
    setMode('daily');
    applySkin(skin());
    syncControls();
    if (state.prefs.intro && skin().intro) requestAnimationFrame(() => playIntro(skin(), { quiet: true }));
    else { const r = win.querySelector('.intro-root'); r.classList.remove('is-on', 'is-booting'); }
  });
})();
