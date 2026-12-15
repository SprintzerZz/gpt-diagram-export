(() => {
  const HOST_ID = 'local-svg-png-host';
  const CURSOR_STYLE_ID = 'local-svg-png-cursor-style';
  const STORAGE_KEY = 'local-svg-png-prefs-v2';

  if (document.getElementById(HOST_ID)) return;

  const MAX_CANVAS_PIXELS = 32_000_000;
  const MAX_CANVAS_EDGE = 16384;

  const SVG_STYLE_PROPS = [
    'fill', 'fill-opacity', 'fill-rule',
    'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap',
    'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset',
    'opacity', 'color',
    'font-family', 'font-size', 'font-weight', 'font-style',
    'text-anchor', 'text-decoration', 'dominant-baseline', 'alignment-baseline',
    'letter-spacing', 'word-spacing', 'writing-mode', 'direction',
    'visibility', 'display', 'paint-order',
    'stop-color', 'stop-opacity',
    'clip-path', 'mask', 'filter',
    'marker-start', 'marker-mid', 'marker-end',
    'vector-effect', 'shape-rendering', 'text-rendering',
    'mix-blend-mode', 'isolation'
  ];

  const HTML_STYLE_PROPS = [
    'color', 'background-color', 'background-image', 'background-size', 'background-position', 'background-repeat', 'background-clip',
    'font-family', 'font-size', 'font-weight', 'font-style',
    'line-height', 'letter-spacing', 'word-spacing',
    'text-align', 'text-decoration', 'text-decoration-line', 'text-decoration-style', 'text-decoration-color', 'text-transform',
    'white-space', 'word-break', 'overflow-wrap',
    'display', 'position', 'top', 'right', 'bottom', 'left', 'z-index',
    'flex-direction', 'flex-wrap', 'flex-grow', 'flex-shrink', 'flex-basis',
    'align-items', 'align-self', 'align-content', 'justify-content', 'justify-items', 'justify-self', 'place-items',
    'gap', 'row-gap', 'column-gap',
    'grid-template-columns', 'grid-template-rows', 'grid-column', 'grid-row', 'grid-auto-flow', 'grid-auto-columns', 'grid-auto-rows',
    'box-sizing',
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'border-top-width', 'border-top-style', 'border-top-color',
    'border-right-width', 'border-right-style', 'border-right-color',
    'border-bottom-width', 'border-bottom-style', 'border-bottom-color',
    'border-left-width', 'border-left-style', 'border-left-color',
    'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius',
    'border-collapse', 'border-spacing', 'table-layout', 'outline',
    'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
    'overflow', 'overflow-x', 'overflow-y',
    'list-style-type', 'list-style-position',
    'appearance', '-webkit-appearance',
    'opacity', 'visibility', 'vertical-align', 'box-shadow'
  ];

  const FREEZING_SIZE_PROPS = new Set([
    'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height', 'grid-template-rows'
  ]);

  const BG_COLORS = {
    white: '#ffffff',
    dark: '#18181b',
    transparent: null
  };

  const FORMAT_META = {
    png: {
      label: 'PNG',
      mime: 'image/png',
      ext: 'png',
      copyLabel: '复制 PNG',
      saveLabel: '下载 PNG'
    },
    jpg: {
      label: 'JPG',
      mime: 'image/jpeg',
      ext: 'jpg',
      quality: 0.92,
      copyLabel: '复制图片',
      saveLabel: '下载 JPG'
    },
    webp: {
      label: 'WebP',
      mime: 'image/webp',
      ext: 'webp',
      quality: 0.92,
      copyLabel: '复制图片',
      saveLabel: '下载 WebP'
    },
    svg: {
      label: 'SVG',
      mime: 'image/svg+xml',
      ext: 'svg',
      copyLabel: '复制 SVG',
      saveLabel: '下载 SVG'
    },
    base64: {
      label: 'Base64',
      mime: 'text/plain',
      ext: 'txt',
      copyLabel: '复制 Base64',
      saveLabel: '下载 TXT'
    }
  };

  // --- Preferences ---
  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function savePrefs(patch) {
    try {
      const next = { ...loadPrefs(), ...patch };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or sandbox restrictions
    }
  }

  // --- Theme detection ---
  function detectPageDarkTheme() {
    const html = document.documentElement;
    const body = document.body;
    if (
      html.classList.contains('dark') ||
      html.getAttribute('data-theme') === 'dark' ||
      html.getAttribute('data-color-mode') === 'dark' ||
      html.style.colorScheme === 'dark'
    ) {
      return true;
    }
    if (
      html.classList.contains('light') ||
      html.getAttribute('data-theme') === 'light' ||
      html.getAttribute('data-color-mode') === 'light' ||
      html.style.colorScheme === 'light'
    ) {
      return false;
    }
    const targetEl = body || html;
    if (targetEl) {
      const bg = getComputedStyle(targetEl).backgroundColor;
      const m = bg && bg.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/);
      if (m) {
        const a = m[4] === undefined ? 1 : Number(m[4]);
        if (a > 0.5) {
          const lum = 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]);
          return lum < 128;
        }
      }
    }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  // --- Initial state ---
  const saved = loadPrefs();
  let pageIsDark = detectPageDarkTheme();
  let mode = 'single';

  const state = {
    format: Object.prototype.hasOwnProperty.call(FORMAT_META, saved.format) ? saved.format : 'png',
    scale: [1, 2, 3, 4].includes(Number(saved.scale)) ? Number(saved.scale) : 2,
    bg: ['white', 'dark', 'transparent'].includes(saved.bg)
      ? saved.bg
      : (pageIsDark ? 'dark' : 'white'),
    bgUserChosen: ['white', 'dark', 'transparent'].includes(saved.bg),
    padding: [0, 16, 32].includes(Number(saved.padding)) ? Number(saved.padding) : 16,
    collapsed: Boolean(saved.collapsed),
    picking: false,
    busy: false,
    target: null,
    get multi() { return mode !== 'single'; },
    hovered: null,
    hoverStack: [],
    scopeAdjusted: false,
    tabCaptureCache: null,
    autoIndex: -1,
    previewUrl: null,
    previewSeq: 0
  };

  // --- Host & Shadow DOM ---
  const host = document.createElement('div');
  host.id = HOST_ID;
  host.setAttribute('data-theme', pageIsDark ? 'dark' : 'light');
  document.documentElement.append(host);
  const root = host.attachShadow({ mode: 'open' });

  const photosIcon = `<svg class="photos" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5.5 5.5h11a5 5 0 0 1 5 5v6" transform="translate(0 -3)"/>
      <rect x="2" y="6.5" width="16" height="14.5" rx="3.5"/>
      <circle cx="6.5" cy="11" r="1.45" fill="currentColor" stroke="none"/>
      <path d="m3 19 4-4 2.5 2 4.5-5 4 4"/>
    </svg>`;

  root.innerHTML = `
<style>
  :host {
    all: initial;
    --bg-surface: rgba(255, 255, 255, 0.92);
    --bg-elevated: #f8fafc;
    --border-subtle: rgba(15, 23, 42, 0.10);
    --border-strong: rgba(15, 23, 42, 0.16);
    --text-primary: #0f172a;
    --text-secondary: #475569;
    --text-muted: #64748b;
    --accent: #3b82f6;
    --accent-soft: rgba(59, 130, 246, 0.12);
    --success: #10b981;
    --success-bg: rgba(16, 185, 129, 0.12);
    --warning: #d97706;
    --warning-bg: rgba(245, 158, 11, 0.12);
    --error: #ef4444;
    --error-bg: rgba(239, 68, 68, 0.11);
    --fab-bg: rgba(250, 250, 252, 0.76);
    --fab-hover: rgba(255, 255, 255, 0.9);
    --fab-ink: #1c1c1e;
    --fab-blue: #007aff;
    --fab-rim: rgba(255, 255, 255, 0.95);
    --checker-a: #e2e8f0;
    --checker-b: #f8fafc;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", Roboto, sans-serif;
    color-scheme: light;
  }

  :host([data-theme="dark"]) {
    --bg-surface: rgba(24, 24, 27, 0.90);
    --bg-elevated: #27272a;
    --border-subtle: rgba(255, 255, 255, 0.10);
    --border-strong: rgba(255, 255, 255, 0.18);
    --text-primary: #f4f4f5;
    --text-secondary: #a1a1aa;
    --text-muted: #71717a;
    --accent: #3b82f6;
    --accent-soft: rgba(59, 130, 246, 0.20);
    --success: #34d399;
    --success-bg: rgba(52, 211, 153, 0.14);
    --warning: #fbbf24;
    --warning-bg: rgba(251, 191, 36, 0.14);
    --error: #f87171;
    --error-bg: rgba(248, 113, 113, 0.14);
    --fab-bg: rgba(48, 48, 51, 0.78);
    --fab-hover: rgba(64, 64, 68, 0.9);
    --fab-ink: #fafafa;
    --fab-blue: #54aaff;
    --fab-rim: rgba(255, 255, 255, 0.18);
    --checker-a: #3f3f46;
    --checker-b: #27272a;
    color-scheme: dark;
  }

  *, *::before, *::after {
    box-sizing: border-box;
  }

  /* Highlight overlay */
  #outline {
    position: fixed;
    pointer-events: none;
    z-index: 2147483646;
    display: none;
    border: 2px solid #3b82f6;
    border-radius: 6px;
    background: rgba(59, 130, 246, 0.08);
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.18);
    transition: left 60ms ease-out, top 60ms ease-out, width 60ms ease-out, height 60ms ease-out;
  }

  #outline.flash {
    border-color: #10b981;
    background: rgba(16, 185, 129, 0.12);
    box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.24);
  }

  #outline-badge {
    position: absolute;
    left: 0;
    top: -26px;
    padding: 3px 8px;
    border-radius: 6px;
    background: #1d4ed8;
    color: #ffffff;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.25;
    white-space: nowrap;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.22);
    letter-spacing: 0.01em;
  }

  #outline.flash #outline-badge {
    background: #059669;
  }

  #outline-badge.inside {
    top: 6px;
    left: 6px;
  }

  /* Floating wrapper */
  #shell {
    position: fixed;
    right: 20px;
    bottom: 96px;
    z-index: 2147483647;
    user-select: none;
    -webkit-font-smoothing: antialiased;
  }

  /* Collapsed toolbar button */
  #fab {
    display: none;
    align-items: center;
    gap: 5px;
    height: 40px;
    padding: 0 15px 0 13px;
    border: 1px solid var(--fab-rim);
    border-radius: 999px;
    background: var(--fab-bg);
    backdrop-filter: blur(20px) saturate(165%);
    color: var(--fab-ink);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: -0.25px;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    touch-action: none;
    box-shadow: inset 0 1px 0 var(--fab-rim), 0 0 0 1px rgba(0, 0, 0, 0.055),
      0 3px 12px rgba(0, 0, 0, 0.10);
    transition: background-color 150ms ease;
  }

  #fab:hover {
    background: var(--fab-hover);
  }

  #fab:active {
    background: var(--fab-bg);
    filter: brightness(0.94);
  }

  #fab:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: 2px;
  }

  #fab .photos {
    color: var(--fab-blue);
    margin-right: 3px;
  }

  @media (prefers-reduced-transparency: reduce) {
    #fab, #fab:hover {
      background: var(--bg-elevated);
      backdrop-filter: none;
    }
  }

  #shell.collapsed #fab {
    display: inline-flex;
  }

  #shell.collapsed #panel {
    display: none;
  }

  /* Expanded panel */
  #panel {
    --surface: rgba(245, 245, 247, 0.86);
    --group: rgba(255, 255, 255, 0.84);
    --track: rgba(118, 118, 128, 0.12);
    --selected: #fff;
    --text-primary: var(--fab-ink);
    --text-secondary: #626267;
    --accent: #0069df;
    --accent-soft: rgba(0, 122, 255, 0.11);
    width: min(330px, calc(100vw - 28px));
    background: var(--surface);
    color: var(--text-primary);
    border: 1px solid var(--fab-rim);
    border-radius: 25px;
    box-shadow: inset 0 1px var(--fab-rim), 0 0 0 1px rgb(0 0 0 / 5%), 0 10px 36px rgb(0 0 0 / 13%);
    backdrop-filter: blur(28px) saturate(160%);
    overflow: hidden;
    font-size: 13px;
    line-height: 1.4;
  }

  :host([data-theme="dark"]) #panel {
    --surface: rgba(32, 32, 35, 0.88);
    --group: rgba(65, 65, 69, 0.72);
    --track: rgba(0, 0, 0, 0.26);
    --selected: #636366;
    --text-secondary: #c3c3c8;
    --accent: var(--fab-blue);
    --accent-soft: rgba(10, 132, 255, 0.19);
  }

  @media (prefers-reduced-transparency: reduce) {
    #panel { background: var(--bg-elevated); backdrop-filter: none; }
  }

  #panel button, #panel select { font-family: inherit; }
  #panel button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }

  #header, .brand {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  #header {
    justify-content: space-between;
    padding: 14px 15px 12px 18px;
    cursor: grab;
    touch-action: none;
  }

  #header:active { cursor: grabbing; }
  .brand .photos { color: var(--fab-blue); width: 22px; height: 22px; }
  .title { font-size: 16px; font-weight: 600; letter-spacing: -0.3px; }

  .icon-btn {
    width: 28px;
    height: 28px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: var(--track);
    color: var(--text-secondary);
    display: grid;
    place-items: center;
    cursor: pointer;
  }

  .icon-btn:hover { color: var(--text-primary); }
  .icon-btn svg { width: 17px; height: 17px; }

  #body {
    max-height: calc(100dvh - 160px);
    overflow-y: auto;
    scrollbar-width: thin;
    overscroll-behavior: contain;
    padding: 0 14px 14px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  #body > * { flex-shrink: 0; }

  /* Pick row */
  #layouts[hidden] { display: none; }
  #layouts .seg-btn { flex: 1; }
  #composer { font-size: 11px; color: var(--text-secondary); }
  #composer .setting-row { margin-bottom: 6px; }
  #composer select { background: var(--track); color: var(--text-primary); border: none; border-radius: 10px; padding: 6px; }
  #slots {
    display: grid;
    gap: 5px;
    max-height: 146px;
    overflow: auto;
    padding: 2px;
    margin-bottom: 5px;
  }
  .slot {
    position: relative;
    height: 62px;
    border: 1px dashed var(--border-strong);
    border-radius: 7px;
    background: var(--bg-elevated);
    display: grid;
    place-items: center;
  }
  .slot[draggable=true] { cursor: grab; border-style: solid; }
  .slot.over { border-color: var(--accent); background: var(--accent-soft); }
  .slot canvas { max-width: 90%; max-height: 44px; pointer-events: none; }
  .slot span { position: absolute; top: 2px; left: 5px; }
  .slot button {
    position: absolute;
    right: 1px;
    top: 1px;
    border: none;
    border-radius: 50%;
    background: var(--bg-surface);
    color: var(--text-primary);
    cursor: pointer;
    width: 18px;
    height: 18px;
    padding: 0;
  }
  .pick-row {
    display: flex;
    gap: 7px;
  }

  .btn {
    font-size: 13px;
    font-weight: 500;
    border: 0;
    border-radius: 999px;
    height: 36px;
    padding: 0 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    cursor: pointer;
    background: var(--group);
    color: var(--text-primary);
    transition: filter 120ms ease;
    white-space: nowrap;
  }

  .btn svg { width: 16px; height: 16px; flex-shrink: 0; }
  .btn:hover:not(:disabled) { filter: brightness(0.95); }
  .btn:active:not(:disabled) { filter: brightness(0.88); }
  .btn:disabled { cursor: not-allowed; }
  #pick { flex: 1; font-weight: 600; }
  #pick, #auto-pick { color: var(--accent); }
  #pick.active { background: var(--accent-soft); }

  .pulse-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--accent);
    display: none;
    animation: pulse 1.2s ease-in-out infinite;
  }

  #pick.active .pulse-dot {
    display: inline-block;
  }

  #pick.active .pick-icon {
    display: none;
  }

  @keyframes pulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.4; transform: scale(0.75); }
  }

  #auto-pick { flex: 1; }
  .pick-row .btn { min-width: 0; padding: 0 6px; }

  /* Live Preview */
  #preview-wrap {
    display: none;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    border-radius: 17px;
    background: var(--group);
  }

  #preview-wrap.visible {
    display: flex;
  }

  .preview-stage {
    position: relative;
    height: 108px;
    border-radius: 8px;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--border-subtle);
    background-image:
      linear-gradient(45deg, var(--checker-a) 25%, transparent 25%),
      linear-gradient(-45deg, var(--checker-a) 25%, transparent 25%),
      linear-gradient(45deg, transparent 75%, var(--checker-a) 75%),
      linear-gradient(-45deg, transparent 75%, var(--checker-a) 75%);
    background-size: 12px 12px;
    background-position: 0 0, 0 6px, 6px -6px, -6px 0;
    background-color: var(--checker-b);
  }

  #preview-img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
    display: block;
  }

  #preview-fallback {
    display: none;
    padding: 8px 10px;
    text-align: center;
    font-size: 11px;
    color: var(--text-secondary);
  }

  .preview-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    color: var(--text-secondary);
    padding: 0 2px;
  }

  .meta-dim {
    font-variant-numeric: tabular-nums;
    font-weight: 500;
  }

  .meta-tag {
    color: var(--text-muted);
    font-size: 10.5px;
  }

  /* Settings */
  .settings {
    padding: 2px 11px;
    border-radius: 17px;
    background: var(--group);
  }

  .setting-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .settings .setting-row { padding: 7px 0; }
  .settings .setting-row + .setting-row { border-top: 1px solid var(--border-subtle); }
  .setting-row.row-muted { opacity: 0.42; pointer-events: none; }
  .setting-label { font-size: 13px; flex: 0 0 32px; }

  .segmented {
    display: flex;
    align-items: center;
    padding: 3px;
    border-radius: 10px;
    background: var(--track);
  }

  .settings .segmented { flex: 1; }
  .settings .seg-btn { flex: 1 0 auto; padding: 0 3px; }
  #format-group .seg-btn { font-size: 11px; }

  .seg-btn {
    border: none;
    background: transparent;
    color: var(--text-primary);
    font-size: 12px;
    font-weight: 500;
    height: 25px;
    padding: 0 9px;
    border-radius: 7px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    white-space: nowrap;
  }

  .seg-btn:hover:not(.active) { color: var(--accent); }
  .seg-btn.active {
    background: var(--selected);
    font-weight: 600;
    box-shadow: 0 1px 4px rgb(0 0 0 / 14%), 0 0 0 0.5px rgb(0 0 0 / 4%);
  }

  .swatch {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 1px solid var(--border-strong);
    flex-shrink: 0;
  }

  .swatch-white { background: #ffffff; }
  .swatch-dark { background: #18181b; }
  .swatch-transparent {
    background-image:
      linear-gradient(45deg, #94a3b8 25%, transparent 25%),
      linear-gradient(-45deg, #94a3b8 25%, transparent 25%),
      linear-gradient(45deg, transparent 75%, #94a3b8 75%),
      linear-gradient(-45deg, transparent 75%, #94a3b8 75%);
    background-size: 6px 6px;
    background-position: 0 0, 0 3px, 3px -3px, -3px 0;
    background-color: #ffffff;
  }

  /* Primary Actions */
  #actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 9px;
  }

  #actions .btn { height: 40px; font-weight: 600; font-size: 14px; }
  .btn-primary { background: #0075ee; color: white; }
  .btn-primary.copied { background: #18864a; }
  .btn-secondary { color: var(--accent); background: var(--accent-soft); }
  #actions .btn:disabled { background: var(--track); color: var(--text-secondary); }

  #status {
    text-align: center;
    padding: 0 4px;
    color: var(--text-secondary);
    font-size: 11.5px;
    line-height: 1.42;
    overflow-wrap: anywhere;
    border-radius: 9px;
  }

  #status[data-tone="success"] { background: var(--success-bg); color: var(--success); }
  #status[data-tone="warning"] { background: var(--warning-bg); color: var(--warning); }
  #status[data-tone="error"] { background: var(--error-bg); color: var(--error); }

  .spin {
    animation: spin 0.9s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }
</style>

<div id="outline"><span id="outline-badge"></span></div>

<div id="shell">
  <button id="fab" type="button" title="展开 SVG 转 PNG 工具" aria-label="展开 SVG 转 PNG 工具">
    ${photosIcon}
    <span>SVG</span>
    <svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M2 8h12m-5-5 5 5-5 5"/>
    </svg>
    <span>PNG</span>
  </button>

  <div id="panel" role="region" aria-labelledby="panel-title">
    <div id="header" title="按住拖动面板位置">
      <div class="brand">
        ${photosIcon}
        <span class="title" id="panel-title">SVG 转 PNG/JPG/WebP/Base64</span>
      </div>
      <button id="collapse" class="icon-btn" type="button" title="收起为悬浮球" aria-label="收起面板">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
          <path d="M5 12h14"/>
        </svg>
      </button>
    </div>

    <div id="body">
      <div class="pick-row">
        <button id="pick" class="btn" type="button">
          <span class="pulse-dot" aria-hidden="true"></span>
          <svg class="pick-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="7"/>
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>
          </svg>
          <span id="pick-label">选择页面图表</span>
        </button>
        <button id="auto-pick" class="btn" type="button" title="自动定位最新图表（多次点击可切换）">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/>
            <path d="M19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16z"/>
          </svg>
          自动定位图表
        </button>
      </div>

      <div class="segmented" id="layouts" role="group" aria-label="选图模式" hidden>
        <button class="seg-btn active" data-mode="single" aria-pressed="true">单图</button>
        <button class="seg-btn" data-mode="row" aria-pressed="false">横拼</button>
        <button class="seg-btn" data-mode="column" aria-pressed="false">竖拼</button>
        <button class="seg-btn" data-mode="grid" aria-pressed="false">宫格</button>
      </div>
      <div id="composer" hidden>
        <div class="setting-row">
          <span id="slot-count"></span>
          <select id="grid-size" aria-label="宫格大小"></select>
          <button class="seg-btn" id="clear-all">清空</button>
        </div>
        <div id="slots"></div>
        拖动换位，点击 × 移除
      </div>
      <div id="preview-wrap">
        <div class="preview-stage">
          <img id="preview-img" alt="已选图表预览" />
          <div id="preview-fallback">预览加载失败</div>
        </div>
        <div class="preview-meta">
          <span id="meta-dim" class="meta-dim">-</span>
          <span id="meta-tag" class="meta-tag">PNG</span>
        </div>
      </div>

      <div class="settings">
        <div class="setting-row">
          <span class="setting-label">格式</span>
          <div class="segmented" id="format-group" role="group" aria-label="复制与导出格式">
            <button type="button" class="seg-btn" data-format="png">PNG</button>
            <button type="button" class="seg-btn" data-format="jpg">JPG</button>
            <button type="button" class="seg-btn" data-format="webp">WebP</button>
            <button type="button" class="seg-btn" data-format="svg">SVG</button>
            <button type="button" class="seg-btn" data-format="base64">Base64</button>
          </div>
        </div>

        <div class="setting-row" id="scale-row">
          <span class="setting-label">倍率</span>
          <div class="segmented" id="scale-group" role="group" aria-label="输出倍率">
            <button type="button" class="seg-btn" data-scale="1">1×</button>
            <button type="button" class="seg-btn" data-scale="2">2×</button>
            <button type="button" class="seg-btn" data-scale="3">3×</button>
            <button type="button" class="seg-btn" data-scale="4">4×</button>
          </div>
        </div>

        <div class="setting-row">
          <span class="setting-label">背景</span>
          <div class="segmented" id="bg-group" role="group" aria-label="背景颜色">
            <button type="button" class="seg-btn" data-bg="white"><span class="swatch swatch-white"></span>白底</button>
            <button type="button" class="seg-btn" data-bg="dark"><span class="swatch swatch-dark"></span>深底</button>
            <button type="button" class="seg-btn" data-bg="transparent"><span class="swatch swatch-transparent"></span>透明</button>
          </div>
        </div>

        <div class="setting-row">
          <span class="setting-label">留白</span>
          <div class="segmented" id="pad-group" role="group" aria-label="内边距留白">
            <button type="button" class="seg-btn" data-pad="0">无</button>
            <button type="button" class="seg-btn" data-pad="16">16px</button>
            <button type="button" class="seg-btn" data-pad="32">32px</button>
          </div>
        </div>
      </div>

      <div id="actions">
        <button id="copy" class="btn btn-primary" type="button" disabled>
          <svg id="copy-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2"/>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
          </svg>
          <span id="copy-label">复制 PNG</span>
        </button>
        <button id="save" class="btn btn-secondary" type="button" disabled>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          <span id="save-label">下载 PNG</span>
        </button>
      </div>

      <div id="status" role="status" data-tone="idle">
        <span id="status-text">选图后可切换单图、横拼、竖拼或宫格。</span>
      </div>
    </div>
  </div>
</div>
`;

  const $ = (id) => root.getElementById(id);
  const shellEl = $('shell');
  const panelEl = $('panel');
  const headerEl = $('header');
  const fabEl = $('fab');
  const collapseBtn = $('collapse');
  const pickBtn = $('pick');
  const pickLabelEl = $('pick-label');
  const autoPickBtn = $('auto-pick');
  const previewWrap = $('preview-wrap');
  const previewImg = $('preview-img');
  const previewFallback = $('preview-fallback');
  const metaDimEl = $('meta-dim');
  const metaTagEl = $('meta-tag');
  const copyBtn = $('copy');
  const copyLabelEl = $('copy-label');
  const saveBtn = $('save');
  const saveLabelEl = $('save-label');
  const scaleRowEl = $('scale-row');
  const statusEl = $('status');
  const statusTextEl = $('status-text');
  const outlineEl = $('outline');
  const outlineBadgeEl = $('outline-badge');

  let flashTimer = null;
  let copyResetTimer = null;

  // --- UI Helpers ---
  function setStatus(message, tone = 'idle') {
    statusEl.setAttribute('data-tone', tone);
    statusTextEl.textContent = message;
  }

  function syncTheme() {
    const isDark = detectPageDarkTheme();
    if (isDark !== pageIsDark) {
      pageIsDark = isDark;
      host.setAttribute('data-theme', isDark ? 'dark' : 'light');
      if (!state.bgUserChosen) {
        state.bg = isDark ? 'dark' : 'white';
        syncSegmentedControls();
        if (state.target && state.target.isConnected) {
          refreshPreview();
        }
      }
    }
  }

  const themeObserver = new MutationObserver(() => syncTheme());
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'data-theme', 'data-color-mode', 'style']
  });
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener?.('change', syncTheme);
  }

  function syncSegmentedControls() {
    root.querySelectorAll('#format-group .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.format === state.format);
    });
    root.querySelectorAll('#scale-group .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.scale) === state.scale);
    });
    root.querySelectorAll('#bg-group .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.bg === state.bg);
    });
    root.querySelectorAll('#pad-group .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.pad) === state.padding);
    });
    const meta = FORMAT_META[state.format] || FORMAT_META.png;
    scaleRowEl.classList.toggle('row-muted', state.format === 'svg');
    if (!copyBtn.classList.contains('copied')) {
      copyLabelEl.textContent = meta.copyLabel;
    }
    saveLabelEl.textContent = meta.saveLabel;
  }

  function syncActionButtons() {
    $('composer').inert = state.busy;
    if (state.busy && state.multi && state.picking) setPicking(false);
    const hasValidTarget = Boolean(state.target && state.target.isConnected);
    copyBtn.disabled = !hasValidTarget || state.busy;
    saveBtn.disabled = !hasValidTarget || state.busy;
  }

  function setCollapsed(collapsed, persist = true) {
    state.collapsed = collapsed;
    shellEl.classList.toggle('collapsed', collapsed);
    if (collapsed && state.picking) {
      setPicking(false);
    }
    clampShellPosition();
    if (persist) savePrefs({ collapsed });
  }

  // --- Position & Dragging ---
  function clampShellPosition() {
    if (!shellEl.style.left && !shellEl.style.top) return;
    const rect = shellEl.getBoundingClientRect();
    const margin = 8;
    const maxLeft = Math.max(margin, window.innerWidth - rect.width - margin);
    const maxTop = Math.max(margin, window.innerHeight - rect.height - margin);
    const curLeft = parseFloat(shellEl.style.left);
    const curTop = parseFloat(shellEl.style.top);
    if (!Number.isNaN(curLeft) && !Number.isNaN(curTop)) {
      shellEl.style.left = Math.min(Math.max(margin, curLeft), maxLeft) + 'px';
      shellEl.style.top = Math.min(Math.max(margin, curTop), maxTop) + 'px';
    }
  }

  if (saved.pos && typeof saved.pos.left === 'number' && typeof saved.pos.top === 'number') {
    shellEl.style.right = 'auto';
    shellEl.style.bottom = 'auto';
    shellEl.style.left = saved.pos.left + 'px';
    shellEl.style.top = saved.pos.top + 'px';
  }

  function setupDrag(handle, isFab = false) {
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let startLeft = 0;
    let startTop = 0;

    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (!isFab && e.target.closest('button')) return;
      const rect = shellEl.getBoundingClientRect();
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      startLeft = rect.left;
      startTop = rect.top;
      handle.setPointerCapture?.(e.pointerId);
    });

    handle.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      moved = true;
      const rect = shellEl.getBoundingClientRect();
      const margin = 8;
      const maxLeft = Math.max(margin, window.innerWidth - rect.width - margin);
      const maxTop = Math.max(margin, window.innerHeight - rect.height - margin);
      const nextLeft = Math.min(Math.max(margin, startLeft + dx), maxLeft);
      const nextTop = Math.min(Math.max(margin, startTop + dy), maxTop);
      shellEl.style.right = 'auto';
      shellEl.style.bottom = 'auto';
      shellEl.style.left = nextLeft + 'px';
      shellEl.style.top = nextTop + 'px';
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      handle.releasePointerCapture?.(e.pointerId);
      if (moved) {
        const rect = shellEl.getBoundingClientRect();
        savePrefs({ pos: { left: Math.round(rect.left), top: Math.round(rect.top) } });
        if (isFab) {
          handle.dataset.justDragged = '1';
          setTimeout(() => { delete handle.dataset.justDragged; }, 80);
        }
      }
    };

    handle.addEventListener('pointerup', endDrag);
    handle.addEventListener('pointercancel', endDrag);
  }

  setupDrag(headerEl, false);
  setupDrag(fabEl, true);

  // --- Universal Diagram Candidate Discovery (SVG, HTML Card, Canvas, Iframe) ---
  function safeContains(parent, child) {
    return parent instanceof Node && child instanceof Node && parent.contains(child);
  }

  function isInHost(node) {
    return safeContains(host, node);
  }

  function isSvgImgElement(node) {
    if (!(node instanceof HTMLImageElement)) return false;
    const src = node.currentSrc || node.src || '';
    return /(?:\.svg(?:[?#]|$)|^data:image\/svg\+xml)/i.test(src);
  }

  function getAccessibleIframeDoc(iframe) {
    try {
      const doc = iframe.contentDocument;
      if (doc && doc.body && doc.body.childElementCount > 0) return doc;
    } catch {
      // Cross-origin sandboxed iframe
    }
    return null;
  }

  function hasNonTransparentColor(colorStr) {
    if (!colorStr || colorStr === 'transparent' || colorStr === 'rgba(0, 0, 0, 0)') return false;
    const m = colorStr.match(/rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([\d.]+)\s*\)/);
    return !m || parseFloat(m[1]) > 0.02;
  }

  function isStyledCardElement(el) {
    if (!(el instanceof HTMLElement)) return false;
    const tag = el.tagName.toLowerCase();
    if (tag === 'body' || tag === 'html' || tag === 'main' || tag === 'header' || tag === 'nav' || tag === 'footer') {
      return false;
    }
    const r = el.getBoundingClientRect();
    if (r.width < 120 || r.height < 60) return false;
    if (r.width > window.innerWidth * 0.96 && r.height > 2600) return false;

    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) <= 0.05) return false;

    if (tag === 'table' || tag === 'figure' || el.getAttribute('role') === 'img') return true;

    const hasBorder =
      (parseFloat(cs.borderTopWidth) >= 0.5 && cs.borderTopStyle !== 'none' && hasNonTransparentColor(cs.borderTopColor)) ||
      (parseFloat(cs.borderLeftWidth) >= 0.5 && cs.borderLeftStyle !== 'none' && hasNonTransparentColor(cs.borderLeftColor));
    const hasRadius = parseFloat(cs.borderTopLeftRadius) >= 6 || parseFloat(cs.borderBottomRightRadius) >= 6;
    const hasBg = hasNonTransparentColor(cs.backgroundColor) || (cs.backgroundImage && cs.backgroundImage !== 'none');
    const hasShadow = cs.boxShadow && cs.boxShadow !== 'none';

    return hasBorder || (hasRadius && (hasBg || hasShadow)) || hasShadow;
  }

  function isStopBoundary(el) {
    if (!el || el === document.body || el === document.documentElement) return true;
    const tag = (el.tagName || '').toLowerCase();
    if (tag === 'main' || tag === 'article' || tag === 'nav' || tag === 'aside') return true;
    if (el.hasAttribute?.('data-message-author-role') || el.hasAttribute?.('data-testid') && /conversation-turn/i.test(el.getAttribute('data-testid'))) {
      return true;
    }
    return false;
  }

  function getMultiCardGroupParent(card) {
    const p = card && card.parentElement;
    if (!p || isStopBoundary(p) || isInHost(p)) return null;
    const pr = p.getBoundingClientRect();
    if (pr.width < 200 || pr.height < 60 || pr.width > window.innerWidth * 0.94 || pr.height > 2800) {
      return null;
    }
    const pcs = getComputedStyle(p);
    const isGridOrRow =
      pcs.display === 'grid' ||
      pcs.display === 'inline-grid' ||
      ((pcs.display === 'flex' || pcs.display === 'inline-flex') && !pcs.flexDirection.startsWith('column'));
    if (!isGridOrRow) return null;
    const siblingCards = Array.from(p.children).filter((c) => isStyledCardElement(c));
    return siblingCards.length >= 2 ? p : null;
  }

  function findHtmlDiagramContainer(startEl) {
    if (!(startEl instanceof Element) || isInHost(startEl)) return null;
    let cur = startEl;
    let bestCard = null;
    let fallbackBlock = null;
    let depth = 0;

    while (cur && !isStopBoundary(cur) && depth < 18) {
      if (cur instanceof HTMLElement && !isInHost(cur)) {
        const r = cur.getBoundingClientRect();
        if (r.width >= 120 && r.height >= 60 && r.width <= window.innerWidth * 0.94 && r.height <= 3000) {
          if (isStyledCardElement(cur)) {
            bestCard = cur;
          } else if (!fallbackBlock && cur.children.length >= 2 && r.width >= 200 && r.height >= 90) {
            fallbackBlock = cur;
          }
        }
      }
      cur = cur.parentElement;
      depth++;
    }

    if (bestCard) {
      const groupParent = getMultiCardGroupParent(bestCard);
      if (groupParent) {
        return { container: groupParent, innerCard: bestCard };
      }
      return { container: bestCard, innerCard: null };
    }
    return fallbackBlock ? { container: fallbackBlock, innerCard: null } : null;
  }

  function resolveSvgCandidate(node) {
    if (!(node instanceof Node) || isInHost(node)) return null;
    if (node instanceof SVGElement) {
      let rootSvg = node;
      while (rootSvg.ownerSVGElement) {
        rootSvg = rootSvg.ownerSVGElement;
      }
      if (isInHost(rootSvg)) return null;
      const r = rootSvg.getBoundingClientRect();
      // Ignore tiny inline icon/arrow SVGs (e.g. 14x14 down-arrow inside an HTML diagram card)
      if (!state.multi && r.width < 36 && r.height < 36) return null;
      return rootSvg;
    }
    if (isSvgImgElement(node)) {
      const r = node.getBoundingClientRect();
      if (!state.multi && r.width < 36 && r.height < 36) return null;
      return node;
    }
    if (node instanceof HTMLCanvasElement) {
      const r = node.getBoundingClientRect();
      if (!state.multi && (r.width < 48 || r.height < 48)) return null;
      return node;
    }
    return null;
  }

  function findIframeAtPoint(x, y) {
    const iframes = document.querySelectorAll('iframe');
    for (let i = iframes.length - 1; i >= 0; i--) {
      const fr = iframes[i];
      if (isInHost(fr)) continue;
      const r = fr.getBoundingClientRect();
      if (r.width < 100 || r.height < 60) continue;
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        const cs = getComputedStyle(fr);
        if (cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.05) {
          return fr;
        }
      }
    }
    return null;
  }

  function findCandidateFromEvent(e) {
    const path = e.composedPath ? e.composedPath() : [];
    for (const n of path) {
      if (n === host) return null;
    }

    // 1. Check iframes first (pointer-events: none is temporarily applied to iframes during pick mode)
    const iframeHit = findIframeAtPoint(e.clientX, e.clientY);
    if (iframeHit) return iframeHit;

    // 2. Check standalone SVG / SVG <img> / <canvas>
    for (const n of path) {
      const hit = resolveSvgCandidate(n);
      if (hit) return hit;
    }
    if (typeof document.elementsFromPoint === 'function') {
      const under = document.elementsFromPoint(e.clientX, e.clientY);
      for (const el of under) {
        if (el === host || isInHost(el)) continue;
        const hit = resolveSvgCandidate(el);
        if (hit) return hit;
      }
    }

    // 3. Fallback: detect HTML/CSS diagram card container (hierarchy diagrams, flow cards, tables, multi-card grids)
    for (const n of path) {
      if (n instanceof Element && !isInHost(n)) {
        const found = findHtmlDiagramContainer(n);
        if (found) return found;
        break;
      }
    }
    return null;
  }

  function unwrapCandidate(found) {
    if (!found) return { target: null, innerCard: null };
    if (found instanceof Element) return { target: found, innerCard: null };
    return { target: found.container || null, innerCard: found.innerCard || null };
  }

  function getTargetKindLabel(el) {
    if (el instanceof SVGElement) return 'SVG';
    if (el instanceof HTMLImageElement) return 'SVG IMG';
    if (el instanceof HTMLCanvasElement) return 'Canvas';
    if (el instanceof HTMLIFrameElement) return 'Iframe 图表';
    return 'HTML 图表卡片';
  }

  function findChartCandidates() {
    const list = [];
    const seen = new Set();

    const addUnique = (cand) => {
      if (!cand || seen.has(cand) || isInHost(cand)) return;
      const r = cand.getBoundingClientRect();
      if (r.width < 48 || r.height < 48) return;
      const cs = getComputedStyle(cand);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) <= 0.05) return;
      seen.add(cand);
      list.push(cand);
    };

    // 1. SVGs, SVG imgs, Canvases, and diagram Iframes
    document.querySelectorAll('svg, img, canvas, iframe').forEach((node) => {
      if (isInHost(node)) return;
      if (node instanceof HTMLIFrameElement) {
        const r = node.getBoundingClientRect();
        if (r.width >= 140 && r.height >= 90) addUnique(node);
        return;
      }
      addUnique(resolveSvgCandidate(node));
    });

    // 2. HTML/CSS diagram cards (bordered/rounded containers with structured sub-cards)
    const htmlCandidates = [];
    document.querySelectorAll('div, section, figure, table').forEach((el) => {
      if (isInHost(el) || seen.has(el)) return;
      if (!isStyledCardElement(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width < 220 || r.height < 120 || r.width > window.innerWidth * 0.94 || r.height > 2800) return;
      const isTableOrFigure = el.tagName === 'TABLE' || el.tagName === 'FIGURE';
      // Require structured diagram cues for generic divs so normal prose blocks are not falsely matched
      if (!isTableOrFigure) {
        const nestedCards = el.querySelectorAll('div, section').length;
        if (nestedCards < 3) return;
        const text = (el.textContent || '').trim();
        if (!text) return;
        const hasDiagramCue =
          el.querySelector('svg') !== null ||
          /[↓↑→←➜➔▼▲]/.test(text) ||
          el.querySelectorAll('[style*="border"], [style*="grid"], [style*="flex"]').length >= 2 ||
          Array.from(el.children).filter((c) => isStyledCardElement(c)).length >= 2;
        if (!hasDiagramCue) return;
      }
      htmlCandidates.push(el);
    });

    // Keep only outermost HTML diagram cards; promote multi-card grid/flex rows into one group
    const promotedCards = htmlCandidates.map((card) => getMultiCardGroupParent(card) || card);
    const uniquePromoted = Array.from(new Set(promotedCards));
    for (const card of uniquePromoted) {
      const hasOuterInList = uniquePromoted.some((other) => other !== card && safeContains(other, card));
      const alreadyContainsFound = list.some((existing) => safeContains(card, existing) || safeContains(existing, card));
      if (!hasOuterInList && !alreadyContainsFound) {
        addUnique(card);
      }
    }

    // Reverse order so the newest chart at the bottom of the chat comes first
    return list.reverse();
  }

  // --- Highlight Overlay ---
  function showHighlight(el, { flash = false, labelPrefix = null, showScopeHint = false } = {}) {
    clearTimeout(flashTimer);
    if (!el || !el.isConnected) {
      outlineEl.style.display = 'none';
      outlineEl.classList.remove('flash');
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) {
      outlineEl.style.display = 'none';
      return;
    }
    outlineEl.classList.toggle('flash', flash);
    Object.assign(outlineEl.style, {
      display: 'block',
      left: r.left + 'px',
      top: r.top + 'px',
      width: r.width + 'px',
      height: r.height + 'px'
    });
    const kind = getTargetKindLabel(el);
    const prefix = labelPrefix ? `${labelPrefix} · ` : '';
    const hint = showScopeHint && !(el instanceof SVGElement) ? ' · ↑↓调范围' : '';
    outlineBadgeEl.textContent = `${prefix}${kind} · ${Math.round(r.width)} × ${Math.round(r.height)}${hint}`;
    outlineBadgeEl.classList.toggle('inside', r.top < 30);

    if (flash) {
      flashTimer = setTimeout(() => {
        if (!state.picking) {
          outlineEl.style.display = 'none';
          outlineEl.classList.remove('flash');
        }
      }, 950);
    }
  }

  function updatePickCursor(active) {
    let styleEl = document.getElementById(CURSOR_STYLE_ID);
    if (active) {
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = CURSOR_STYLE_ID;
        styleEl.textContent =
          `*:not(#${HOST_ID}) { cursor: crosshair !important; }\n` +
          `iframe { pointer-events: none !important; }`;
        (document.head || document.documentElement).append(styleEl);
      }
    } else if (styleEl) {
      styleEl.remove();
    }
  }

  function setPicking(active) {
    state.picking = active;
    $('layouts').hidden = !active && !state.target && !state.multi && !slots.some(Boolean);
    state.scopeAdjusted = false;
    state.hovered = null;
    state.hoverStack = [];
    pickBtn.classList.toggle('active', active);
    pickLabelEl.textContent = state.multi
      ? (active ? '完成点选' : '继续添加')
      : (active ? '取消点选' : '选择页面图表');
    updatePickCursor(active);
    if (!active) {
      showHighlight(null);
    }
  }

  // --- SVG Measurement & Serialization ---
  function measureTarget(el) {
    if (el instanceof Montage) return el.layout();
    if (!el || !el.isConnected) {
      throw new Error('图表已变化或被移除，请重新选择');
    }
    const rect = el.getBoundingClientRect();
    let w = rect.width;
    let h = rect.height;

    if (el instanceof HTMLImageElement) {
      const cs = getComputedStyle(el);
      const px =
        (parseFloat(cs.paddingLeft) || 0) +
        (parseFloat(cs.paddingRight) || 0) +
        (parseFloat(cs.borderLeftWidth) || 0) +
        (parseFloat(cs.borderRightWidth) || 0);
      const py =
        (parseFloat(cs.paddingTop) || 0) +
        (parseFloat(cs.paddingBottom) || 0) +
        (parseFloat(cs.borderTopWidth) || 0) +
        (parseFloat(cs.borderBottomWidth) || 0);
      const cw = Math.max(0, rect.width - px);
      const ch = Math.max(0, rect.height - py);
      const nw = el.naturalWidth;
      const nh = el.naturalHeight;

      if (nw > 0 && nh > 0 && cw > 0 && ch > 0 && (cs.objectFit === 'contain' || cs.objectFit === 'scale-down')) {
        const ratio = Math.min(cw / nw, ch / nh);
        const factor = cs.objectFit === 'scale-down' ? Math.min(1, ratio) : ratio;
        w = nw * factor;
        h = nh * factor;
      } else if (cw > 0 && ch > 0) {
        w = cw;
        h = ch;
      } else if (nw > 0 && nh > 0) {
        w = nw;
        h = nh;
      }
    }

    if (w <= 0 || h <= 0) {
      throw new Error('图表当前不可见或尺寸为 0，请展开后重试');
    }
    return { w, h };
  }

  function computeLayout(el, scale, padding, { w, h } = measureTarget(el)) {
    const drawW = Math.max(1, Math.round(w * scale));
    const drawH = Math.max(1, Math.round(h * scale));
    const padPx = Math.max(0, Math.round(padding * scale));
    const canvasW = drawW + padPx * 2;
    const canvasH = drawH + padPx * 2;

    if (canvasW * canvasH > MAX_CANVAS_PIXELS || Math.max(canvasW, canvasH) > MAX_CANVAS_EDGE) {
      throw new Error(`输出尺寸 (${canvasW}×${canvasH}) 超出上限，请降低倍率或留白`);
    }
    return { w, h, drawW, drawH, padPx, canvasW, canvasH };
  }

  function normalizeSvgUrls(value) {
    return value.replace(/url\(["']?[^)"']*#([^)'"\s]+)["']?\)/g, 'url(#$1)');
  }

  function inlineExternalUseSymbols(clone) {
    const uses = clone.querySelectorAll('use');
    if (!uses.length) return;
    let defsEl = clone.querySelector('defs');
    const inlinedIds = new Set();

    for (const useEl of uses) {
      const href = useEl.getAttribute('href') || useEl.getAttribute('xlink:href');
      if (!href || !href.startsWith('#')) continue;
      const id = href.slice(1);
      if (!id || inlinedIds.has(id)) continue;
      if (clone.querySelector(`[id="${CSS.escape(id)}"]`)) continue;
      const externalRef = document.getElementById(id);
      if (!externalRef || isInHost(externalRef)) continue;
      if (!defsEl) {
        defsEl = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        clone.insertBefore(defsEl, clone.firstChild);
      }
      defsEl.appendChild(externalRef.cloneNode(true));
      inlinedIds.add(id);
    }
  }

  function serializeSvgToBlobUrl(svgEl, layout) {
    const clone = svgEl.cloneNode(true);
    const origNodes = [svgEl, ...svgEl.querySelectorAll('*')];
    const cloneNodes = [clone, ...clone.querySelectorAll('*')];

    for (let i = 0; i < origNodes.length; i++) {
      const origNode = origNodes[i];
      const cloneNode = cloneNodes[i];
      if (!cloneNode || !cloneNode.style) continue;

      const tag = (origNode.localName || '').toLowerCase();
      if (tag === 'script' || tag === 'style' || tag === 'title' || tag === 'desc' || tag === 'metadata' || tag === 'defs') {
        continue;
      }

      const isHtmlInForeign = origNode.namespaceURI === 'http://www.w3.org/1999/xhtml';
      const cs = getComputedStyle(origNode);

      if (isHtmlInForeign) {
        const isForeignRoot = Boolean(origNode.parentElement && origNode.parentElement.localName?.toLowerCase() === 'foreignobject');
        if (isForeignRoot) {
          cloneNode.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
        }
        applyHtmlComputedStyles(origNode, cloneNode, cs, { isRoot: isForeignRoot, tag });
        continue;
      }

      if (tag === 'stop') {
        const sc = cs.getPropertyValue('stop-color');
        const so = cs.getPropertyValue('stop-opacity');
        if (sc) cloneNode.style.setProperty('stop-color', sc);
        if (so) cloneNode.style.setProperty('stop-opacity', so);
        continue;
      }

      const inDefContainer = Boolean(origNode.closest('defs, symbol, marker, clipPath, mask, pattern'));

      for (const p of SVG_STYLE_PROPS) {
        if (inDefContainer) {
          if (p === 'display') continue;
          if (p === 'fill' || p === 'stroke') {
            const rawAttr = origNode.getAttribute(p);
            if (rawAttr === 'context-stroke' || rawAttr === 'context-fill') {
              continue;
            }
            if (!rawAttr && !origNode.style.getPropertyValue(p)) {
              const curVal = cs.getPropertyValue(p);
              if ((p === 'fill' && curVal === 'rgb(0, 0, 0)') || (p === 'stroke' && curVal === 'none')) {
                continue;
              }
            }
          }
        }
        let v = cs.getPropertyValue(p);
        if (v) {
          if (v.includes('url(')) {
            v = normalizeSvgUrls(v);
          }
          cloneNode.style.setProperty(p, v);
        }
      }

      if (i > 0 && !origNode.hasAttribute('transform') && cs.transform && cs.transform !== 'none') {
        cloneNode.style.setProperty('transform', cs.transform);
        const to = cs.getPropertyValue('transform-origin');
        if (to) cloneNode.style.setProperty('transform-origin', to);
        const tb = cs.getPropertyValue('transform-box');
        if (tb) cloneNode.style.setProperty('transform-box', tb);
      }
    }

    inlineExternalUseSymbols(clone);
    clone.querySelectorAll('script').forEach((n) => n.remove());

    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');

    if (!clone.hasAttribute('viewBox')) {
      const wVal = svgEl.width?.baseVal;
      const hVal = svgEl.height?.baseVal;
      const isConcreteLen = (len) =>
        len &&
        (len.unitType === SVGLength.SVG_LENGTHTYPE_NUMBER ||
          len.unitType === SVGLength.SVG_LENGTHTYPE_PX) &&
        len.value > 0;
      const vbW = isConcreteLen(wVal) ? wVal.value : layout.w;
      const vbH = isConcreteLen(hVal) ? hVal.value : layout.h;
      clone.setAttribute('viewBox', `0 0 ${vbW} ${vbH}`);
    }

    clone.setAttribute('width', String(layout.drawW));
    clone.setAttribute('height', String(layout.drawH));
    clone.style.setProperty('width', layout.drawW + 'px');
    clone.style.setProperty('height', layout.drawH + 'px');
    clone.style.setProperty('max-width', 'none');
    clone.style.setProperty('max-height', 'none');
    clone.style.setProperty('min-width', '0');
    clone.style.setProperty('min-height', '0');
    clone.style.setProperty('transform', 'none');
    clone.style.setProperty('display', 'block');

    const rootOverflow = getComputedStyle(svgEl).overflow;
    if (rootOverflow) {
      clone.style.setProperty('overflow', rootOverflow);
    }
    const rootBg = getComputedStyle(svgEl).backgroundColor;
    if (rootBg && rootBg !== 'rgba(0, 0, 0, 0)' && rootBg !== 'transparent') {
      clone.style.setProperty('background-color', rootBg);
    }

    const rawXml = new XMLSerializer().serializeToString(clone);
    // Strip illegal XML 1.0 control characters so the browser's SVG parser won't abort
    const cleanXml = rawXml.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
    const hasForeignObject = Boolean(clone.querySelector('foreignObject'));

    return { cleanXml, hasForeignObject };
  }

  // --- HTML Diagram Card -> Standalone SVG (<foreignObject>) Serializer ---
  function isVisuallyHiddenElement(origNode, cs) {
    if (!(origNode instanceof Element)) return false;
    if (
      origNode.classList?.contains('katex-mathml') ||
      origNode.classList?.contains('sr-only') ||
      origNode.classList?.contains('visually-hidden')
    ) {
      return true;
    }
    if (cs.display === 'none' || cs.visibility === 'hidden') return true;
    const clip = cs.getPropertyValue('clip');
    if (clip && /^rect\((?:0px|1px),\s*(?:0px|1px),\s*(?:0px|1px),\s*(?:0px|1px)\)$/.test(clip.trim())) {
      return true;
    }
    const clipPath = cs.getPropertyValue('clip-path');
    if (clipPath && clipPath.includes('inset(50%)')) return true;
    return false;
  }

  function shouldFreezeBoxSize(origNode, tag, isRoot = false) {
    if (isRoot) return true;
    if (tag === 'img' || tag === 'hr' || tag === 'video' || tag === 'svg' || tag === 'canvas') return true;
    // Preserve explicit dimensions on empty decorative dividers / dots / spacers (e.g. 1px separator lines)
    if (origNode.childElementCount === 0 && !(origNode.textContent || '').trim()) return true;
    return false;
  }

  function applyHtmlComputedStyles(origNode, cloneNode, cs, { isRoot = false, tag = '' } = {}) {
    const freezeSize = shouldFreezeBoxSize(origNode, tag, isRoot);
    const isFormControl = tag === 'button' || tag === 'input' || tag === 'select' || tag === 'textarea';
    const inKatexHtml = Boolean(origNode.closest?.('.katex-html'));

    for (const p of HTML_STYLE_PROPS) {
      if (p === 'overflow' || p === 'overflow-x' || p === 'overflow-y') {
        const v = cs.getPropertyValue(p);
        // Never paint scrollbars inside exported static images
        if (v === 'auto' || v === 'scroll' || v === 'overlay') {
          cloneNode.style.setProperty(p, inKatexHtml ? 'visible' : 'hidden');
        } else if (v) {
          cloneNode.style.setProperty(p, v);
        }
        continue;
      }

      if (!freezeSize && FREEZING_SIZE_PROPS.has(p)) {
        // Inside .katex-html, KaTeX relies on exact vertical strut/vlist heights for subscripts & fractions
        if (inKatexHtml && (p === 'height' || p === 'min-height')) {
          const val = cs.getPropertyValue(p);
          if (val && val !== 'auto') cloneNode.style.setProperty(p, val);
          continue;
        }
        if (isFormControl && (p === 'min-height' || p === 'height')) {
          const val = cs.getPropertyValue(p);
          if (val && val !== 'auto' && val !== '0px') cloneNode.style.setProperty(p, val);
          continue;
        }
        // Keep author-authored percentage/explicit width on structural containers only;
        // never freeze tight computed width/height on text nodes (avoids wrapping & overlap under fallback fonts).
        if (origNode.style && origNode.childElementCount > 0 && (p === 'width' || p === 'max-width')) {
          const inlineVal = origNode.style.getPropertyValue(p);
          if (inlineVal) cloneNode.style.setProperty(p, inlineVal);
        }
        continue;
      }
      const v = cs.getPropertyValue(p);
      if (v) cloneNode.style.setProperty(p, v);
    }

    if (isFormControl) {
      cloneNode.style.setProperty('appearance', 'none');
      cloneNode.style.setProperty('-webkit-appearance', 'none');
      // Full-width buttons inside block containers keep 100% width instead of shrinking to text
      const parentEl = origNode.parentElement;
      if (parentEl) {
        const pr = parentEl.getBoundingClientRect();
        const nr = origNode.getBoundingClientRect();
        const pcs = (origNode.ownerDocument.defaultView || window).getComputedStyle(parentEl);
        const padX = (parseFloat(pcs.paddingLeft) || 0) + (parseFloat(pcs.paddingRight) || 0);
        const contentW = pr.width - padX;
        if (contentW > 40 && Math.abs(nr.width - contentW) <= 4) {
          cloneNode.style.setProperty('width', '100%');
        }
      }
    }

    if (cs.transform && cs.transform !== 'none') {
      cloneNode.style.setProperty('transform', cs.transform);
      const to = cs.getPropertyValue('transform-origin');
      if (to) cloneNode.style.setProperty('transform-origin', to);
    }
  }

  function materializePseudoElement(origNode, cloneNode, pseudo, win) {
    const pcs = win.getComputedStyle(origNode, pseudo);
    const content = pcs.getPropertyValue('content');
    if (!content || content === 'none' || content === 'normal') return;
    if (pcs.display === 'none' || pcs.visibility === 'hidden' || parseFloat(pcs.opacity) === 0) return;

    // Only materialize pseudo-elements that render visible text glyphs (e.g. "↓", "→", "•").
    // Skipping empty content: "" pseudo-elements prevents Radix/Tailwind button rings from overlapping text.
    if (!/^["'].*["']$/.test(content)) return;
    const unquoted = content.slice(1, -1).replace(/\\(["'\\])/g, '$1');
    if (!unquoted.trim()) return;

    const span = origNode.ownerDocument.createElement('span');
    span.textContent = unquoted;
    for (const p of HTML_STYLE_PROPS) {
      if (FREEZING_SIZE_PROPS.has(p)) continue;
      const v = pcs.getPropertyValue(p);
      if (v) span.style.setProperty(p, v);
    }
    if (pseudo === '::before') {
      cloneNode.insertBefore(span, cloneNode.firstChild);
    } else {
      cloneNode.appendChild(span);
    }
  }

  function serializeHtmlElementToSvgXml(htmlEl, layout, win = window) {
    const clone = htmlEl.cloneNode(true);
    const origNodes = [htmlEl, ...htmlEl.querySelectorAll('*')];
    const cloneNodes = [clone, ...clone.querySelectorAll('*')];

    const hiddenClones = [];

    for (let i = 0; i < origNodes.length; i++) {
      const origNode = origNodes[i];
      const cloneNode = cloneNodes[i];
      if (!cloneNode || !cloneNode.style) continue;

      const tag = (origNode.localName || '').toLowerCase();
      if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'iframe') {
        continue;
      }

      const cs = win.getComputedStyle(origNode);

      // Remove accessibility-only hidden nodes (e.g. .katex-mathml, .sr-only) so duplicate text never leaks
      if (i > 0 && isVisuallyHiddenElement(origNode, cs)) {
        hiddenClones.push(cloneNode);
        continue;
      }

      if (origNode instanceof SVGElement || origNode.namespaceURI === 'http://www.w3.org/2000/svg') {
        if (tag === 'svg') {
          cloneNode.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
          const sr = origNode.getBoundingClientRect();
          if (sr.width > 0 && sr.height > 0) {
            if (!cloneNode.hasAttribute('viewBox') && origNode.width?.baseVal?.value > 0 && origNode.height?.baseVal?.value > 0) {
              cloneNode.setAttribute('viewBox', `0 0 ${origNode.width.baseVal.value} ${origNode.height.baseVal.value}`);
            }
            cloneNode.setAttribute('width', String(sr.width));
            cloneNode.setAttribute('height', String(sr.height));
            cloneNode.style.setProperty('width', sr.width + 'px');
            cloneNode.style.setProperty('height', sr.height + 'px');
          }
        }
        for (const p of SVG_STYLE_PROPS) {
          let v = cs.getPropertyValue(p);
          if (v) {
            if (v.includes('url(')) v = normalizeSvgUrls(v);
            cloneNode.style.setProperty(p, v);
          }
        }
        continue;
      }

      if (tag === 'canvas' && origNode instanceof HTMLCanvasElement) {
        try {
          const dataUrl = origNode.toDataURL('image/png');
          const imgEl = origNode.ownerDocument.createElement('img');
          imgEl.src = dataUrl;
          const cr = origNode.getBoundingClientRect();
          imgEl.style.width = cr.width + 'px';
          imgEl.style.height = cr.height + 'px';
          imgEl.style.display = cs.display === 'inline' ? 'inline-block' : cs.display;
          cloneNode.replaceWith(imgEl);
        } catch {
          // Ignore tainted embedded canvas
        }
        continue;
      }

      applyHtmlComputedStyles(origNode, cloneNode, cs, { isRoot: i === 0, tag });

      if (i > 0) {
        materializePseudoElement(origNode, cloneNode, '::before', win);
        materializePseudoElement(origNode, cloneNode, '::after', win);
      }
    }

    hiddenClones.forEach((n) => n.remove());
    clone.querySelectorAll('script, style, noscript, iframe').forEach((n) => n.remove());

    // Normalize root box inside foreignObject so margins, offsets, or transforms never shift the card
    const cssW = Math.max(1, Math.ceil(layout.w));
    const cssH = Math.max(1, Math.ceil(layout.h));
    clone.style.setProperty('position', 'static');
    clone.style.setProperty('top', 'auto');
    clone.style.setProperty('right', 'auto');
    clone.style.setProperty('bottom', 'auto');
    clone.style.setProperty('left', 'auto');
    clone.style.setProperty('margin', '0');
    clone.style.setProperty('box-sizing', 'border-box');
    clone.style.setProperty('width', cssW + 'px');
    clone.style.setProperty('height', cssH + 'px');
    clone.style.setProperty('max-width', 'none');
    clone.style.setProperty('max-height', 'none');
    clone.style.setProperty('transform', 'none');
    clone.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');

    const innerHtmlXml = new XMLSerializer().serializeToString(clone);
    const svgXml =
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
      `width="${layout.drawW}" height="${layout.drawH}" viewBox="0 0 ${cssW} ${cssH}">` +
      `<foreignObject x="0" y="0" width="${cssW}" height="${cssH}">` +
      `${innerHtmlXml}` +
      `</foreignObject></svg>`;

    return svgXml.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
  }

  // --- Native Local Tab Compositor Capture (100% pixel-exact for HTML Cards & Iframes) ---
  function canUseNativeTabCapture() {
    return typeof chrome !== 'undefined' && Boolean(chrome.runtime?.sendMessage);
  }

  function composeCapturedCanvas(cropCanvas, cssW, cssH, { bg, padding, scale, mime, quality }) {
    const drawW = Math.max(1, Math.round(cssW * scale));
    const drawH = Math.max(1, Math.round(cssH * scale));
    const padPx = Math.max(0, Math.round(padding * scale));
    const canvasW = drawW + padPx * 2;
    const canvasH = drawH + padPx * 2;

    if (canvasW * canvasH > MAX_CANVAS_PIXELS || Math.max(canvasW, canvasH) > MAX_CANVAS_EDGE) {
      throw new Error(`输出尺寸 (${canvasW}×${canvasH}) 超出上限，请降低倍率或留白`);
    }

    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建画布上下文，请尝试降低倍率');

    const bgColor = resolveBgColor(bg, mime);
    if (bgColor) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvasW, canvasH);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cropCanvas, 0, 0, cropCanvas.width, cropCanvas.height, padPx, padPx, drawW, drawH);

    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve({ blob, layout: { canvasW, canvasH } });
          else reject(new Error(`${mime} 编码失败`));
        },
        mime,
        quality
      );
    });
  }

  async function captureElementViaTabScreenshot(
    el,
    { bg = state.bg, padding = state.padding, scale = state.scale, mime = 'image/png', quality, allowScroll = true, useCache = false } = {}
  ) {
    if (!canUseNativeTabCapture()) {
      throw new Error('该图表位于受跨域保护的独立框架中，请在 Chrome 扩展环境下使用');
    }

    if (
      useCache &&
      state.tabCaptureCache &&
      state.tabCaptureCache.el === el &&
      Date.now() - state.tabCaptureCache.capturedAt < 30000
    ) {
      const c = state.tabCaptureCache;
      return await composeCapturedCanvas(c.canvas, c.cssW, c.cssH, { bg, padding, scale, mime, quality });
    }

    let rect = el.getBoundingClientRect();
    const needsScroll =
      rect.top < 2 ||
      rect.bottom > window.innerHeight - 2 ||
      rect.left < 2 ||
      rect.right > window.innerWidth - 2;
    if (needsScroll && allowScroll) {
      el.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      rect = el.getBoundingClientRect();
    }

    const visLeft = Math.max(0, rect.left);
    const visTop = Math.max(0, rect.top);
    const visRight = Math.min(window.innerWidth, rect.right);
    const visBottom = Math.min(window.innerHeight, rect.bottom);
    const visW = visRight - visLeft;
    const visH = visBottom - visTop;

    if (visW < 4 || visH < 4) {
      throw new Error('请将图表滚动到浏览器可视区域内后再试');
    }

    // Hide extension host (panel + highlight outline) completely before capturing the compositor frame
    const prevVis = host.style.visibility;
    const prevOutline = outlineEl.style.display;
    host.style.visibility = 'hidden';
    outlineEl.style.display = 'none';
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    let resp;
    try {
      resp = await chrome.runtime.sendMessage({ type: 'CAPTURE_VISIBLE_TAB' });
    } finally {
      host.style.visibility = prevVis;
      outlineEl.style.display = prevOutline;
    }

    if (!resp || !resp.ok || !resp.dataUrl) {
      throw new Error(resp?.error || '无法捕获页面画面，请刷新扩展后重试');
    }

    const shotImg = new Image();
    shotImg.decoding = 'async';
    shotImg.src = resp.dataUrl;
    await shotImg.decode();

    const dprX = shotImg.naturalWidth / Math.max(1, window.innerWidth);
    const dprY = shotImg.naturalHeight / Math.max(1, window.innerHeight);
    const sx = Math.round(visLeft * dprX);
    const sy = Math.round(visTop * dprY);
    const sw = Math.max(1, Math.round(visW * dprX));
    const sh = Math.max(1, Math.round(visH * dprY));

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = sw;
    cropCanvas.height = sh;
    const cropCtx = cropCanvas.getContext('2d');
    if (!cropCtx) throw new Error('无法创建画布上下文，请尝试降低倍率');
    cropCtx.drawImage(shotImg, sx, sy, sw, sh, 0, 0, sw, sh);

    state.tabCaptureCache = {
      el,
      canvas: cropCanvas,
      cssW: visW,
      cssH: visH,
      capturedAt: Date.now()
    };

    return await composeCapturedCanvas(cropCanvas, visW, visH, { bg, padding, scale, mime, quality });
  }

  function resolveBgColor(bg, mime) {
    const color = BG_COLORS[bg] ?? null;
    if (color) return color;
    // JPEG does not support alpha transparency; fall back to solid theme surface instead of black
    if (mime === 'image/jpeg') {
      return pageIsDark ? '#18181b' : '#ffffff';
    }
    return null;
  }

  async function buildStandaloneSvg(el, { bg = state.bg, padding = state.padding } = {}) {
    if (el instanceof Montage) return el.svg(bg, padding);
    const { w, h } = measureTarget(el);
    const outW = Math.max(1, Math.round(w));
    const outH = Math.max(1, Math.round(h));
    const pad = Math.max(0, Math.round(padding));
    const totalW = outW + pad * 2;
    const totalH = outH + pad * 2;
    const bgColor = BG_COLORS[bg] ?? null;

    if (el instanceof SVGElement) {
      const { cleanXml } = serializeSvgToBlobUrl(el, { w, h, drawW: outW, drawH: outH });
      if (!bgColor && pad === 0) {
        return { svgText: cleanXml, width: totalW, height: totalH };
      }
      const bgRect = bgColor
        ? `<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="${bgColor}"/>`
        : '';
      // Embed serialized SVG inside a padded wrapper to preserve original viewBox & styles
      const innerPositioned = cleanXml.replace(
        /<svg\b/,
        `<svg x="${pad}" y="${pad}"`
      );
      const wrapped =
        `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
        `width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">` +
        `${bgRect}${innerPositioned}</svg>`;
      return { svgText: wrapped, width: totalW, height: totalH };
    }

    if (el instanceof HTMLImageElement) {
      const src = el.currentSrc || el.src || '';
      if (!src) throw new Error('图片地址为空，无法导出 SVG');
      if (/^data:image\/svg\+xml/i.test(src)) {
        const commaIdx = src.indexOf(',');
        if (commaIdx < 0) throw new Error('无效的 SVG Data URL');
        const header = src.slice(0, commaIdx);
        const payload = src.slice(commaIdx + 1);
        const svgText = /;base64/i.test(header)
          ? new TextDecoder().decode(Uint8Array.from(atob(payload), (c) => c.charCodeAt(0)))
          : decodeURIComponent(payload);
        return { svgText, width: outW, height: outH };
      }

      try {
        const resp = await fetch(src, { credentials: 'omit' });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const svgText = await resp.text();
        if (!svgText.includes('<svg')) throw new Error('内容不是有效的 SVG');
        return { svgText, width: outW, height: outH };
      } catch {
        throw new Error('外部 SVG 图片受跨域限制，无法读取源码；请切换为 PNG/JPG/WebP 格式');
      }
    }

    if (el instanceof HTMLCanvasElement) {
      throw new Error('Canvas 位图不支持导出纯 SVG 矢量，请切换为 PNG / JPG / WebP 格式');
    }

    // HTML diagram card or accessible iframe -> self-contained SVG with <foreignObject>
    let htmlRoot = el;
    let win = window;
    if (el instanceof HTMLIFrameElement) {
      const doc = getAccessibleIframeDoc(el);
      if (!doc) {
        throw new Error('跨域 Iframe 图表不支持导出 SVG 源码，请切换为 PNG / JPG / WebP 格式');
      }
      htmlRoot = doc.body.firstElementChild && doc.body.children.length === 1 ? doc.body.firstElementChild : doc.body;
      win = doc.defaultView || window;
    }

    const innerSvg = serializeHtmlElementToSvgXml(htmlRoot, { w: outW, h: outH, drawW: outW, drawH: outH }, win);
    if (!bgColor && pad === 0) {
      return { svgText: innerSvg, width: totalW, height: totalH };
    }
    const bgRect = bgColor
      ? `<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="${bgColor}"/>`
      : '';
    const innerPositioned = innerSvg.replace(/<svg\b/, `<svg x="${pad}" y="${pad}"`);
    const wrapped =
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
      `width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">` +
      `${bgRect}${innerPositioned}</svg>`;
    return { svgText: wrapped, width: totalW, height: totalH };
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Base64 编码失败'));
      reader.readAsDataURL(blob);
    });
  }

  async function writeTextToClipboard(text) {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (!ok) throw new Error('浏览器禁止写入剪贴板');
  }

  async function renderToRasterBlob(
    el,
    { scale = state.scale, bg = state.bg, padding = state.padding, mime = 'image/png', quality, forPreview = false } = {}
  ) {
    if (el instanceof Montage) return el.raster({ scale, bg, padding, mime, quality, forPreview });
    // Direct <canvas> target
    if (el instanceof HTMLCanvasElement) {
      const layout = computeLayout(el, scale, padding);
      const canvas = document.createElement('canvas');
      canvas.width = layout.canvasW;
      canvas.height = layout.canvasH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('无法创建画布上下文，请尝试降低倍率');
      const bgColor = resolveBgColor(bg, mime);
      if (bgColor) {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(el, layout.padPx, layout.padPx, layout.drawW, layout.drawH);
      return await new Promise((resolve, reject) => {
        try {
          canvas.toBlob(
            (blob) => (blob ? resolve({ blob, layout }) : reject(new Error(`${mime} 编码失败`))),
            mime,
            quality
          );
        } catch (err) {
          if (err && err.name === 'SecurityError') {
            reject(new Error('Canvas 包含受跨域限制的资源，无法导出'));
          } else {
            reject(err || new Error('图片编码失败'));
          }
        }
      });
    }

    // For HTML diagram cards & iframes that fit inside the viewport, prefer Chrome's native local
    // compositor capture so custom webfonts, interactive pill buttons, shadows, and borders match
    // the screen pixel-for-pixel. Falls back seamlessly to DOM <foreignObject> when taller than viewport
    // or outside an extension context.
    const isHtmlOrIframe =
      el instanceof HTMLIFrameElement ||
      (!(el instanceof SVGElement) && !(el instanceof HTMLImageElement) && !(el instanceof HTMLCanvasElement));

    if (isHtmlOrIframe && canUseNativeTabCapture()) {
      const r = el.getBoundingClientRect();
      const fitsViewport = r.width <= window.innerWidth - 4 && r.height <= window.innerHeight - 4;
      const isCrossOriginIframe = el instanceof HTMLIFrameElement && !getAccessibleIframeDoc(el);
      if (fitsViewport || isCrossOriginIframe) {
        try {
          return await captureElementViaTabScreenshot(el, {
            scale,
            bg,
            padding,
            mime,
            quality,
            allowScroll: !forPreview,
            useCache: forPreview
          });
        } catch (err) {
          if (isCrossOriginIframe) throw err;
          // Otherwise gracefully fall through to DOM <foreignObject> renderer
        }
      }
    }

    // <iframe> target fallback (same-origin/srcdoc taller than viewport or non-extension page)
    if (el instanceof HTMLIFrameElement) {
      const doc = getAccessibleIframeDoc(el);
      if (!doc) {
        return await captureElementViaTabScreenshot(el, {
          scale,
          bg,
          padding,
          mime,
          quality,
          allowScroll: !forPreview,
          useCache: forPreview
        });
      }
      const layout = computeLayout(el, scale, padding);
      const htmlRoot = doc.body.firstElementChild && doc.body.children.length === 1 ? doc.body.firstElementChild : doc.body;
      const svgXml = serializeHtmlElementToSvgXml(htmlRoot, layout, doc.defaultView || window);
      const img = new Image();
      img.decoding = 'async';
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgXml);
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = layout.canvasW;
      canvas.height = layout.canvasH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('无法创建画布上下文，请尝试降低倍率');
      const bgColor = resolveBgColor(bg, mime);
      if (bgColor) {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, layout.padPx, layout.padPx, layout.drawW, layout.drawH);
      return await new Promise((resolve, reject) => {
        canvas.toBlob(
          (blob) => (blob ? resolve({ blob, layout }) : reject(new Error(`${mime} 编码失败`))),
          mime,
          quality
        );
      });
    }

    const layout = computeLayout(el, scale, padding);
    let url = '';
    let revoke = false;

    try {
      const img = new Image();
      img.decoding = 'async';

      if (el instanceof SVGElement) {
        const { cleanXml, hasForeignObject } = serializeSvgToBlobUrl(el, layout);
        // Chromium taints <canvas> when an SVG containing <foreignObject> is loaded via blob: URL,
        // whereas a data:image/svg+xml URL keeps the canvas clean and exportable.
        if (hasForeignObject) {
          url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cleanXml);
          revoke = false;
        } else {
          url = URL.createObjectURL(new Blob([cleanXml], { type: 'image/svg+xml;charset=utf-8' }));
          revoke = true;
        }
      } else if (el instanceof HTMLImageElement) {
        url = el.currentSrc || el.src;
        if (!url) throw new Error('图片地址为空，无法转换');
        if (/^https?:/i.test(url)) {
          try {
            const parsed = new URL(url, location.href);
            if (parsed.origin !== location.origin) {
              img.crossOrigin = 'anonymous';
            }
          } catch {
            // Keep default
          }
        }
      } else {
        // HTML / CSS Diagram Card (e.g. hierarchy diagrams, flow cards, tables)
        const svgXml = serializeHtmlElementToSvgXml(el, layout, window);
        url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgXml);
        revoke = false;
      }

      img.src = url;
      try {
        await img.decode();
      } catch {
        if (el instanceof HTMLImageElement && /^https?:/i.test(url)) {
          throw new Error('外部 SVG 图片受跨域限制或加载失败，无法导出');
        }
        throw new Error('图表解析失败，可能包含不受支持的外部资源或异常标签');
      }

      const canvas = document.createElement('canvas');
      canvas.width = layout.canvasW;
      canvas.height = layout.canvasH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('无法创建画布上下文，请尝试降低倍率');
      }

      const bgColor = resolveBgColor(bg, mime);
      if (bgColor) {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, layout.padPx, layout.padPx, layout.drawW, layout.drawH);

      return await new Promise((resolve, reject) => {
        try {
          canvas.toBlob(
            (blob) => {
              if (blob) resolve({ blob, layout });
              else reject(new Error(`${mime} 编码失败`));
            },
            mime,
            quality
          );
        } catch (err) {
          if (err && err.name === 'SecurityError') {
            reject(new Error('图表包含受跨域限制的外部资源，无法导出'));
          } else {
            reject(err || new Error('图片编码失败'));
          }
        }
      });
    } finally {
      if (revoke && url) URL.revokeObjectURL(url);
    }
  }

  // Page virtualization can detach previously picked charts while the user scrolls.
  function makeTile(el) {
    const { w, h } = measureTarget(el);
    const tile = { el, w, h, thumb: document.createElement('canvas') };
    if (el instanceof SVGElement) {
      tile.svgText = serializeSvgToBlobUrl(el, { w, h, drawW: w, drawH: h }).cleanXml;
    } else if (el instanceof HTMLCanvasElement) {
      // A chart may redraw in the same canvas between two picks.
      tile.canvas = document.createElement('canvas');
      tile.canvas.width = el.width;
      tile.canvas.height = el.height;
      tile.canvas.getContext('2d').drawImage(el, 0, 0);
    } else {
      // Start a fresh capture for each pick, even when the DOM node is reused.
      // Keep the source at export resolution, independently of the thumbnail.
      let scale = Math.max(state.scale, window.devicePixelRatio);
      while (scale > 1 && (w * h * scale * scale > MAX_CANVAS_PIXELS ||
        Math.max(w, h) * scale > MAX_CANVAS_EDGE)) {
        scale = Math.max(1, Math.floor(scale - 1));
      }
      tile.snapshot = renderToRasterBlob(el, { scale, padding: 0, bg: 'transparent' })
        .then(({ blob }) => ({ blob }), error => ({ error }));
    }
    return tile;
  }

  async function snapshotBlob(tile) {
    const { blob, error } = await tile.snapshot;
    if (error) throw error;
    return blob;
  }

  async function tileImage(tile) {
    if (tile.canvas) return tile.canvas;
    if (tile.svgText) {
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(tile.svgText);
      await img.decode();
      return img;
    }
    return createImageBitmap(await snapshotBlob(tile));
  }

  // A composition snapshots the slot order for each asynchronous render.
  class Montage {
    constructor(slots, mode, size) {
      this.slots = slots.slice();
      this.mode = mode;
      this.size = size;
    }

    get isConnected() {
      return this.slots.some(Boolean);
    }

    layout() {
      const tiles = [];
      this.slots.forEach((tile, index) => {
        if (tile) tiles.push({ tile, index, w: tile.w, h: tile.h });
      });
      const cellW = Math.max(...tiles.map(t => t.w));
      const cellH = Math.max(...tiles.map(t => t.h));
      let w = cellW, h = cellH;
      if (this.mode === 'grid') {
        w *= this.size;
        h *= this.size;
      } else if (this.mode === 'row') w = 0;
      else h = 0;

      for (const tile of tiles) {
        tile.x = (cellW - tile.w) / 2;
        tile.y = (cellH - tile.h) / 2;
        if (this.mode === 'row') {
          tile.x = w;
          w += tile.w;
        } else if (this.mode === 'column') {
          tile.y = h;
          h += tile.h;
        } else {
          tile.x += (tile.index % this.size) * cellW;
          tile.y += Math.floor(tile.index / this.size) * cellH;
        }
      }
      return { w, h, tiles };
    }

    async raster({ scale, bg, padding, mime, quality, forPreview }) {
      const geometry = this.layout();
      const layout = computeLayout(this, scale, padding, geometry);
      const canvas = document.createElement('canvas');
      canvas.width = layout.canvasW;
      canvas.height = layout.canvasH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('无法创建画布，请降低倍率');
      const color = resolveBgColor(bg, mime);
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      const seq = state.previewSeq;
      for (const { tile, index, x, y, w, h } of geometry.tiles) {
        if (forPreview && seq !== state.previewSeq) throw new Error('预览已更新');
        const tileScale = forPreview ? Math.max(scale, Math.min(2, 120 / Math.max(w, h))) : scale;
        const bitmap = forPreview && tile.thumbReady
          ? tile.thumb
          : await tileImage(tile);
        try {
          const left = Math.round(x * scale);
          const top = Math.round(y * scale);
          ctx.drawImage(bitmap, layout.padPx + left, layout.padPx + top,
            Math.max(1, Math.round((x + w) * scale) - left),
            Math.max(1, Math.round((y + h) * scale) - top));
          if (forPreview && !tile.thumbReady && seq === state.previewSeq) {
            const thumb = tile.thumb;
            thumb.width = Math.max(1, Math.round(w * tileScale));
            thumb.height = Math.max(1, Math.round(h * tileScale));
            thumb.getContext('2d').drawImage(bitmap, 0, 0, thumb.width, thumb.height);
            tile.thumbReady = true;
          }
        } finally {
          bitmap.close?.();
        }
      }
      const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, quality));
      if (!blob) throw new Error('拼图编码失败');
      return { blob, layout };
    }

    async svg(bg, padding) {
      const { w, h, tiles } = this.layout();
      const width = Math.max(1, Math.round(w)) + padding * 2;
      const height = Math.max(1, Math.round(h)) + padding * 2;
      const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`];
      if (BG_COLORS[bg]) parts.push(`<rect width="100%" height="100%" fill="${BG_COLORS[bg]}"/>`);
      for (const { tile, x, y } of tiles) {
        // Isolate each SVG's IDs, gradients and styles from its neighbours.
        const src = tile.snapshot
          ? await blobToDataUrl(await snapshotBlob(tile))
          : tile.canvas
            ? tile.canvas.toDataURL()
            : await blobToDataUrl(new Blob([tile.svgText], { type: 'image/svg+xml' }));
        parts.push(`<image x="${padding + x}" y="${padding + y}" width="${tile.w}" height="${tile.h}" href="${src}"/>`);
      }
      parts.push('</svg>');
      return { svgText: parts.join(''), width, height };
    }
  }

  const slotsEl = $('slots');
  const gridSize = $('grid-size');
  let slots = [];
  let size = 2;
  let lastAdded = null;
  let dragIndex = null;

  function updateComposition(addedIndex = -1) {
    dragIndex = null;
    const count = slots.filter(Boolean).length;
    if (mode !== 'grid') slots = slots.filter(Boolean);
    else {
      size = Math.max(size, Math.ceil(Math.sqrt(count)));
      while (slots.length < size * size) slots.push(null);
    }
    state.target = count ? new Montage(slots, mode, size) : null;
    $('slot-count').textContent = `已选 ${count} 张`;
    gridSize.hidden = mode !== 'grid';
    gridSize.replaceChildren();
    for (let n = Math.max(2, Math.ceil(Math.sqrt(count))); n <= Math.max(6, size); n++) {
      gridSize.add(new Option(`${n}×${n}`, String(n), false, n === size));
    }
    slotsEl.style.gridAutoFlow = mode === 'row' ? 'column' : 'row';
    slotsEl.style.gridAutoColumns = 'minmax(56px, 1fr)';
    slotsEl.style.gridTemplateColumns = mode === 'grid' ? `repeat(${size}, minmax(56px, 1fr))` : 'none';
    const { scrollTop, scrollLeft } = slotsEl;
    slotsEl.replaceChildren();
    slots.forEach((tile, index) => {
      const cell = document.createElement('div');
      cell.className = 'slot';
      cell.innerHTML = `<span>${index + 1}</span>`;
      if (tile) {
        cell.draggable = true;
        const remove = document.createElement('button');
        remove.textContent = '×';
        remove.title = `移除第 ${index + 1} 张`;
        remove.setAttribute('aria-label', remove.title);
        remove.onclick = () => {
          if (state.busy) return;
          slots[index] = null;
          if (lastAdded === tile) lastAdded = slots.findLast(Boolean) || null;
          updateComposition();
        };
        cell.append(tile.thumb, remove);
        cell.ondragstart = event => {
          dragIndex = index;
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', String(index + 1));
        };
        cell.ondragend = () => {
          dragIndex = null;
          slotsEl.querySelectorAll('.over').forEach(node => node.classList.remove('over'));
        };
      }
      cell.ondragover = event => {
        if (dragIndex === null) return;
        event.preventDefault();
        cell.classList.add('over');
      };
      cell.ondragleave = event => {
        if (!cell.contains(event.relatedTarget)) cell.classList.remove('over');
      };
      cell.ondrop = event => {
        if (dragIndex === null) return;
        event.preventDefault();
        [slots[index], slots[dragIndex]] = [slots[dragIndex], slots[index]];
        updateComposition();
      };
      slotsEl.append(cell);
    });
    slotsEl.scrollTo(scrollLeft, scrollTop);
    if (addedIndex >= 0) {
      const cell = slotsEl.children[addedIndex].getBoundingClientRect();
      const area = slotsEl.getBoundingClientRect();
      slotsEl.scrollBy(
        Math.min(0, cell.left - area.left) + Math.max(0, cell.right - area.left - slotsEl.clientWidth),
        Math.min(0, cell.top - area.top) + Math.max(0, cell.bottom - area.top - slotsEl.clientHeight)
      );
    }
    syncActionButtons();
    refreshPreview();
    clampShellPosition();
    setStatus(state.picking ? '每次点选都会添加一张，按 Esc 结束。' :
      count ? '可拖动换位，或继续添加图标。' : '点击「继续添加」选择图标。', 'info');
  }

  function addTile(el) {
    const tile = makeTile(el);
    const empty = mode === 'grid' ? slots.indexOf(null) : -1;
    const index = empty < 0 ? slots.length : empty;
    slots[index] = tile;
    lastAdded = tile;
    return index;
  }

  function appendPickedTile(el) {
    if (state.busy) return;
    let index;
    try {
      index = addTile(el);
    } catch (err) {
      setStatus(err.message, 'error');
      return;
    }
    updateComposition(index);
  }

  $('layouts').onclick = event => {
    const next = event.target.dataset.mode;
    if (!next || next === mode || state.busy) return;
    const wasSingle = !state.multi;
    mode = next;
    $('layouts').querySelectorAll('button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode));
    });
    $('composer').hidden = !state.multi;
    autoPickBtn.title = state.multi ? '定位并追加下一张图表' : '自动定位最新图表（多次点击可切换）';
    setPicking(state.picking || (wasSingle && state.multi));
    if (state.multi) {
      try {
        if (wasSingle && state.target?.isConnected && !slots.some(tile => tile?.el === state.target)) {
          addTile(state.target);
        }
      } catch (err) {
        updateComposition();
        setStatus(err.message, 'warning');
        return;
      }
      updateComposition();
    } else {
      state.target = slots.find(tile => tile?.el.isConnected)?.el || null;
      syncActionButtons();
      refreshPreview();
      setStatus(state.picking ? '点击选择一张图表，按 Esc 取消。' : '已切换为单图，拼图已保留。');
    }
    clampShellPosition();
  };
  gridSize.onchange = () => {
    const previous = size;
    size = Number(gridSize.value);
    const resized = Array(size * size).fill(null);
    const overflow = [];
    slots.forEach((el, index) => {
      if (!el) return;
      const row = Math.floor(index / previous);
      const col = index % previous;
      if (row < size && col < size) resized[row * size + col] = el;
      else overflow.push(el);
    });
    for (const el of overflow) resized[resized.indexOf(null)] = el;
    slots = resized;
    updateComposition();
  };
  $('clear-all').onclick = () => {
    slots = [];
    lastAdded = null;
    size = 2;
    setPicking(true);
    updateComposition();
  };

  // --- Preview & Metadata ---
  function updateMetaDisplay() {
    if (!state.target || !state.target.isConnected) {
      previewWrap.classList.remove('visible');
      syncActionButtons();
      return;
    }
    const meta = FORMAT_META[state.format] || FORMAT_META.png;
    try {
      const { w, h } = measureTarget(state.target);
      if (state.format === 'svg') {
        const outW = Math.max(1, Math.round(w)) + state.padding * 2;
        const outH = Math.max(1, Math.round(h)) + state.padding * 2;
        metaDimEl.textContent = `${Math.round(w)}×${Math.round(h)} → ${outW}×${outH} (矢量)`;
        metaTagEl.textContent = 'SVG';
        metaTagEl.style.color = '';
        return;
      }

      const drawW = Math.max(1, Math.round(w * state.scale));
      const drawH = Math.max(1, Math.round(h * state.scale));
      const padPx = Math.max(0, Math.round(state.padding * state.scale));
      const outW = drawW + padPx * 2;
      const outH = drawH + padPx * 2;
      metaDimEl.textContent = `${Math.round(w)}×${Math.round(h)} → ${outW}×${outH} px`;
      const overLimit = outW * outH > MAX_CANVAS_PIXELS || Math.max(outW, outH) > MAX_CANVAS_EDGE;
      if (overLimit) {
        metaTagEl.textContent = '尺寸超限';
        metaTagEl.style.color = 'var(--error)';
      } else if (state.format === 'jpg' && state.bg === 'transparent') {
        metaTagEl.textContent = 'JPG 自动铺底';
        metaTagEl.style.color = 'var(--warning)';
      } else {
        metaTagEl.textContent = `${state.scale}× ${meta.label}`;
        metaTagEl.style.color = '';
      }
    } catch {
      metaDimEl.textContent = '不可见';
      metaTagEl.textContent = meta.label;
      metaTagEl.style.color = '';
    }
  }

  async function refreshPreview() {
    const seq = ++state.previewSeq;
    if (!state.target || !state.target.isConnected) {
      if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
      state.previewUrl = null;
      previewImg.removeAttribute('src');
      previewWrap.classList.remove('visible');
      syncActionButtons();
      return;
    }
    previewWrap.classList.add('visible');
    updateMetaDisplay();

    try {
      const { w, h } = measureTarget(state.target);
      const previewScale = Math.min(1.5, Math.max(state.multi ? 0 : 0.5, 420 / Math.max(w, h, 1)));
      const previewMime = state.format === 'jpg' ? 'image/jpeg' : 'image/png';
      const { blob } = await renderToRasterBlob(state.target, {
        scale: previewScale,
        bg: state.bg,
        padding: state.padding,
        mime: previewMime,
        quality: previewMime === 'image/jpeg' ? 0.92 : undefined,
        forPreview: true
      });
      if (seq !== state.previewSeq) return;
      if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
      state.previewUrl = URL.createObjectURL(blob);
      previewImg.src = state.previewUrl;
      previewImg.style.display = 'block';
      previewFallback.style.display = 'none';
    } catch (err) {
      if (seq !== state.previewSeq) return;
      previewImg.style.display = 'none';
      previewFallback.style.display = 'block';
      previewFallback.textContent = err?.message || '预览生成失败';
    }
  }

  function selectTarget(el, { scrollIntoView = false, labelPrefix = null, statusMsg = null } = {}) {
    $('layouts').hidden = false;
    state.target = el;
    state.tabCaptureCache = null;
    syncActionButtons();
    if (scrollIntoView) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      setTimeout(() => showHighlight(el, { flash: true, labelPrefix }), 260);
    } else {
      showHighlight(el, { flash: true, labelPrefix });
    }
    const meta = FORMAT_META[state.format] || FORMAT_META.png;
    setStatus(statusMsg || `已选中图表，可一键复制或下载 ${meta.label}。`, 'info');
    refreshPreview();
  }

  function buildDownloadFilename(el, ext = 'png') {
    let rawTitle = '';
    if (el instanceof SVGElement) {
      rawTitle =
        el.querySelector(':scope > title')?.textContent?.trim() ||
        el.getAttribute('aria-label')?.trim() ||
        '';
    } else if (el instanceof HTMLImageElement) {
      rawTitle = el.alt?.trim() || '';
    } else if (el instanceof HTMLElement) {
      rawTitle =
        el.getAttribute('aria-label')?.trim() ||
        el.querySelector('h1, h2, h3, h4, strong, b')?.textContent?.trim() ||
        (el.textContent || '').trim().split(/\r?\n/)[0]?.trim() ||
        '';
    }
    const safeTitle = rawTitle
      .replace(/[\\/:*?"<>|]+/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);

    const d = new Date();
    const pad2 = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
    return `${safeTitle || 'svg-chart'}-${stamp}.${ext}`;
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function triggerCopiedFeedback() {
    const meta = FORMAT_META[state.format] || FORMAT_META.png;
    clearTimeout(copyResetTimer);
    copyBtn.classList.add('copied');
    copyLabelEl.textContent = '已复制';
    copyResetTimer = setTimeout(() => {
      copyBtn.classList.remove('copied');
      const curMeta = FORMAT_META[state.format] || meta;
      copyLabelEl.textContent = curMeta.copyLabel;
    }, 1600);
  }

  function triggerDownloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    root.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  // --- Event Bindings ---
  collapseBtn.onclick = () => setCollapsed(true);

  fabEl.onclick = () => {
    if (fabEl.dataset.justDragged) return;
    setCollapsed(false);
  };

  pickBtn.onclick = () => {
    if (state.busy) return;
    const next = !state.picking;
    setPicking(next);
    if (state.multi) {
      setStatus(next ? '继续点选添加，点击缩略图上的 × 删除。' : '已结束点选，可拖动排列。', 'info');
      return;
    }
    setStatus(
      next ? '移动鼠标高亮图表并点击选中，按 Esc 取消。' : '已取消选择。',
      next ? 'info' : 'idle'
    );
  };

  autoPickBtn.onclick = () => {
    if (state.busy) return;
    const charts = findChartCandidates();
    if (!charts.length) {
      setStatus('当前页面未检测到较大 SVG 图表，可尝试手动选择。', 'warning');
      return;
    }
    if (state.picking) setPicking(false);
    const currentIdx = charts.indexOf(state.multi ? lastAdded?.el : state.target);
    state.autoIndex = currentIdx >= 0 ? (currentIdx + 1) % charts.length : 0;
    const chosen = charts[state.autoIndex];
    const orderText = charts.length > 1 ? `图表 ${state.autoIndex + 1}/${charts.length}` : '最新图表';
    if (state.multi) {
      chosen.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' });
      appendPickedTile(chosen);
      showHighlight(chosen, { flash: true, labelPrefix: orderText });
      return;
    }
    const meta = FORMAT_META[state.format] || FORMAT_META.png;
    selectTarget(chosen, {
      scrollIntoView: true,
      labelPrefix: orderText,
      statusMsg: `已定位${orderText}，可复制或下载 ${meta.label}。`
    });
  };

  root.querySelectorAll('#format-group .seg-btn').forEach((btn) => {
    btn.onclick = () => {
      const nextFormat = btn.dataset.format;
      if (!Object.prototype.hasOwnProperty.call(FORMAT_META, nextFormat)) return;
      const prevFormat = state.format;
      state.format = nextFormat;
      savePrefs({ format: state.format });
      syncSegmentedControls();
      if ((prevFormat === 'jpg') !== (nextFormat === 'jpg')) {
        refreshPreview();
      } else {
        updateMetaDisplay();
      }
    };
  });

  root.querySelectorAll('#scale-group .seg-btn').forEach((btn) => {
    btn.onclick = () => {
      state.scale = Number(btn.dataset.scale);
      savePrefs({ scale: state.scale });
      syncSegmentedControls();
      updateMetaDisplay();
    };
  });

  root.querySelectorAll('#bg-group .seg-btn').forEach((btn) => {
    btn.onclick = () => {
      state.bg = btn.dataset.bg;
      state.bgUserChosen = true;
      savePrefs({ bg: state.bg });
      syncSegmentedControls();
      refreshPreview();
    };
  });

  root.querySelectorAll('#pad-group .seg-btn').forEach((btn) => {
    btn.onclick = () => {
      state.padding = Number(btn.dataset.pad);
      savePrefs({ padding: state.padding });
      syncSegmentedControls();
      refreshPreview();
    };
  });

  copyBtn.onclick = async () => {
    if (state.busy) return;
    if (!state.target || !state.target.isConnected) {
      syncActionButtons();
      setStatus('图表已变化或被移除，请重新选择。', 'warning');
      return;
    }

    const fmt = state.format;
    const meta = FORMAT_META[fmt] || FORMAT_META.png;
    state.busy = true;
    syncActionButtons();
    setStatus(`正在本地生成 ${meta.label}…`, 'info');

    let innerError = null;
    try {
      if (fmt === 'svg') {
        const { svgText, width, height } = await buildStandaloneSvg(state.target);
        const bytes = new Blob([svgText]).size;
        const supportsSvgClipboard =
          navigator.clipboard?.write &&
          typeof ClipboardItem !== 'undefined' &&
          typeof ClipboardItem.supports === 'function' &&
          ClipboardItem.supports('image/svg+xml');

        if (supportsSvgClipboard) {
          await navigator.clipboard.write([
            new ClipboardItem({
              'image/svg+xml': new Blob([svgText], { type: 'image/svg+xml' }),
              'text/plain': new Blob([svgText], { type: 'text/plain' })
            })
          ]);
        } else {
          await writeTextToClipboard(svgText);
        }

        setStatus(
          `已复制 SVG 矢量（${width}×${height}，${formatBytes(bytes)}），可 Ctrl+V 粘贴到设计软件或代码编辑器。`,
          'success'
        );
        triggerCopiedFeedback();
        return;
      }

      if (fmt === 'base64') {
        const { blob, layout } = await renderToRasterBlob(state.target, { mime: 'image/png' });
        const dataUrl = await blobToDataUrl(blob);
        await writeTextToClipboard(dataUrl);
        setStatus(
          `已复制 Base64 Data URL（${layout.canvasW}×${layout.canvasH}，${formatBytes(dataUrl.length)}），可直接粘贴到 Markdown、HTML 或任意应用。`,
          'success'
        );
        triggerCopiedFeedback();
        return;
      }

      // Raster image clipboard copy (PNG, JPG, WebP)
      // Browser Async Clipboard API natively accepts image/png for universal paste compatibility.
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
        throw new Error(`浏览器不支持图片剪贴板，请使用「${meta.saveLabel}」`);
      }

      computeLayout(state.target, state.scale, state.padding);

      let renderedInfo = null;
      const effectiveBg = fmt === 'jpg' && state.bg === 'transparent'
        ? (pageIsDark ? 'dark' : 'white')
        : state.bg;

      const blobPromise = renderToRasterBlob(state.target, {
        scale: state.scale,
        bg: effectiveBg,
        padding: state.padding,
        mime: 'image/png'
      })
        .then((res) => {
          renderedInfo = res;
          return res.blob;
        })
        .catch((err) => {
          innerError = err;
          throw err;
        });

      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })]);

      const sizeNote = renderedInfo
        ? `（${renderedInfo.layout.canvasW}×${renderedInfo.layout.canvasH}，${formatBytes(renderedInfo.blob.size)}）`
        : '';

      if (fmt === 'png') {
        setStatus(`已复制 PNG${sizeNote}，可直接 Ctrl+V 粘贴到任意应用。`, 'success');
      } else {
        setStatus(
          `已复制图片${sizeNote}（剪贴板统一以 PNG 写入以兼容各软件；下载将保存为 ${meta.label}）。`,
          'success'
        );
      }
      triggerCopiedFeedback();
    } catch (err) {
      const msg = (innerError && innerError.message) || err?.message || '未知错误';
      setStatus(`复制失败：${msg}；可尝试「${meta.saveLabel}」。`, 'error');
    } finally {
      state.busy = false;
      syncActionButtons();
    }
  };

  saveBtn.onclick = async () => {
    if (state.busy) return;
    if (!state.target || !state.target.isConnected) {
      syncActionButtons();
      setStatus('图表已变化或被移除，请重新选择。', 'warning');
      return;
    }

    const fmt = state.format;
    const meta = FORMAT_META[fmt] || FORMAT_META.png;
    state.busy = true;
    syncActionButtons();
    setStatus(`正在本地生成 ${meta.label}…`, 'info');

    try {
      if (fmt === 'svg') {
        const { svgText, width, height } = await buildStandaloneSvg(state.target);
        const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
        triggerDownloadBlob(blob, buildDownloadFilename(state.target, 'svg'));
        setStatus(`已下载 SVG（${width}×${height}，${formatBytes(blob.size)}）。`, 'success');
        return;
      }

      if (fmt === 'base64') {
        const { blob, layout } = await renderToRasterBlob(state.target, { mime: 'image/png' });
        const dataUrl = await blobToDataUrl(blob);
        const txtBlob = new Blob([dataUrl], { type: 'text/plain;charset=utf-8' });
        triggerDownloadBlob(txtBlob, buildDownloadFilename(state.target, 'base64.txt'));
        setStatus(
          `已下载 Base64 文本（${layout.canvasW}×${layout.canvasH}，${formatBytes(txtBlob.size)}）。`,
          'success'
        );
        return;
      }

      const { blob, layout } = await renderToRasterBlob(state.target, {
        mime: meta.mime,
        quality: meta.quality
      });
      triggerDownloadBlob(blob, buildDownloadFilename(state.target, meta.ext));
      setStatus(
        `已下载 ${meta.label}（${layout.canvasW}×${layout.canvasH}，${formatBytes(blob.size)}）。`,
        'success'
      );
    } catch (err) {
      setStatus(`转换失败：${err?.message || '未知错误'}`, 'error');
    } finally {
      state.busy = false;
      syncActionButtons();
    }
  };

  // --- Global Document Listeners (Picking, Scope Adjust, Scroll, Resize) ---
  let lastPointerX = -1;
  let lastPointerY = -1;

  document.addEventListener(
    'pointermove',
    (e) => {
      if (!state.picking) return;
      if (e.composedPath && e.composedPath().includes(host)) {
        state.hovered = null;
        state.hoverStack = [];
        showHighlight(null);
        return;
      }
      // Keep user's ArrowUp/ArrowDown scope override until pointer moves noticeably
      if (state.scopeAdjusted && Math.hypot(e.clientX - lastPointerX, e.clientY - lastPointerY) < 10) {
        return;
      }
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      state.scopeAdjusted = false;
      const { target: hit, innerCard } = unwrapCandidate(findCandidateFromEvent(e));
      state.hoverStack = innerCard ? [innerCard] : [];
      state.hovered = hit;
      showHighlight(hit, { showScopeHint: true });
    },
    true
  );

  const blockPointerDuringPick = (e) => {
    if (!state.picking) return;
    if (e.composedPath && e.composedPath().includes(host)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };

  document.addEventListener('pointerdown', blockPointerDuringPick, true);
  document.addEventListener('mousedown', blockPointerDuringPick, true);

  document.addEventListener(
    'click',
    (e) => {
      if (!state.picking) return;
      if (e.composedPath && e.composedPath().includes(host)) return;
      e.preventDefault();
      e.stopImmediatePropagation();

      const hit = state.scopeAdjusted && state.hovered?.isConnected
        ? state.hovered
        : unwrapCandidate(findCandidateFromEvent(e)).target;
      if (!hit) {
        setStatus('未点中图表或卡片区域，请重新点选或按 Esc 取消。', 'warning');
        return;
      }
      if (state.multi) {
        appendPickedTile(hit);
      } else {
        setPicking(false);
        selectTarget(hit);
      }
    },
    true
  );

  document.addEventListener(
    'keydown',
    (e) => {
      if (!state.picking) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        setPicking(false);
        setStatus(state.multi ? '已结束点选，保留当前拼图。' : '已取消选择。', 'idle');
        return;
      }
      if (e.key === 'ArrowUp' && state.hovered) {
        const parent = state.hovered.parentElement;
        if (parent && parent !== document.body && parent !== document.documentElement && !isInHost(parent)) {
          e.preventDefault();
          state.hoverStack.push(state.hovered);
          state.hovered = parent;
          state.scopeAdjusted = true;
          showHighlight(parent, { showScopeHint: true });
        }
        return;
      }
      if (e.key === 'ArrowDown' && state.hoverStack.length > 0) {
        e.preventDefault();
        const prev = state.hoverStack.pop();
        if (prev && prev.isConnected) {
          state.hovered = prev;
          state.scopeAdjusted = true;
          showHighlight(prev, { showScopeHint: true });
        }
      }
    },
    true
  );

  window.addEventListener(
    'scroll',
    () => {
      if (state.picking && state.hovered) {
        showHighlight(state.hovered);
      }
    },
    { capture: true, passive: true }
  );

  window.addEventListener(
    'resize',
    () => {
      clampShellPosition();
      if (state.picking && state.hovered) {
        showHighlight(state.hovered);
      }
    },
    { passive: true }
  );

  // Allow toggling panel from extension toolbar icon
  if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg && msg.type === 'TOGGLE_PANEL') {
        setCollapsed(!state.collapsed);
      }
    });
  }

  // --- Initial Render ---
  syncSegmentedControls();
  setCollapsed(state.collapsed, false);
  clampShellPosition();
  syncActionButtons();
})();
