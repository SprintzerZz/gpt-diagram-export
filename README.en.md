<div align="center">

# gpt-diagram-export · Local Chrome Extension

[中文](./README.md) | **English**

Convert **SVG charts, HTML/CSS hierarchy cards, Canvas charts, and Iframe visual widgets** on ChatGPT into crisp raster images or standalone vectors right inside your browser — supporting universal clipboard copy and local file download with **zero network requests and no model calls**.

</div>

---

## Key Features

- **100% Local Processing**: Runs entirely in the browser via DOM, Canvas, and Clipboard APIs. Nothing is uploaded and no extra model context is consumed.
- **Multi-Format Copy & Export (PNG by Default)**: Export or copy as **PNG** (default), **JPG**, **WebP**, standalone **SVG**, or **Base64 Data URL** — ready for docs, notes, chat apps, slides, design tools, and code editors.
- **Hi-DPI Vector Rasterization (1×–4×)**: Preserves or synthesizes `viewBox` and rasterizes vectors directly at target resolution without blurring or cropping.
- **Universal Diagram Compatibility**: Supports inline **SVG** (CSS variables, Mermaid `<foreignObject>`, `<defs>/<symbol>/<use>` inheritance, `context-stroke` arrows, CSS `transform`), **HTML/CSS hierarchy & flow cards**, **`<canvas>` charts**, and **`<iframe>` visual widgets** (DOM vector rendering for same-origin/`srcdoc` iframes, plus local visible-tab crop capture for cross-origin sandboxed iframes).
- **WYSIWYG Live Preview**: Instant checkerboard thumbnail preview with source → output pixel readout and automatic Light / Dark theme matching (no more invisible white text on white backgrounds).
- **Refined Floating UX**: Smart card snapping with **`↑` / `↓` arrow keys to expand or narrow container scope while hovering**, one-click auto-locate (cycle across all diagrams on the page), customizable background (`White` / `Dark` / `Transparent`) and padding (`0` / `16px` / `32px`), draggable header, and collapsible floating pill.

---

## Supported Formats

| Format | Default | Clipboard Copy (`Ctrl+V` / `Cmd+V`) | Download File | Best For |
| :--- | :---: | :--- | :---: | :--- |
| **PNG** | Yes | Writes universal `image/png` to clipboard — paste into any doc, note, chat, or slide app | `.png` | Lossless sharing, transparent backgrounds, everyday pasting |
| **JPG** | - | Writes universal raster image (auto-fills solid background if transparent is selected) | `.jpg` | Smaller file size for reports and presentations |
| **WebP** | - | Writes universal raster image (preserves transparency) | `.webp` | Compact web/blog publishing with alpha support |
| **SVG** | - | Writes `image/svg+xml` + `text/plain` standalone vector markup | `.svg` | Editable vector pasting into Figma / Illustrator or code |
| **Base64** | - | Copies `data:image/png;base64,...` text string | `.base64.txt` | Embedding directly into Markdown, HTML, or CSS |

> Note: Per the browser Async Clipboard API specification, raster images are written to the clipboard as `image/png` for maximum cross-app paste compatibility, while **Download** encodes and saves the exact selected format (`.png`, `.jpg`, `.webp`, `.svg`, or `.base64.txt`).

---

## How It Works

<div align="center">
  <img src="./assets/architecture-en.svg" alt="Extension Local Architecture Diagram" width="660" />
</div>

1. **Extract SVG DOM & Computed Styles**: Clones the target SVG and inlines computed CSS variables, `currentColor`, `<foreignObject>` HTML styles, and external `<use>` symbols while preserving `<defs>`/`<symbol>` and `context-stroke` inheritance.
2. **Safe XML Serialization**: Ensures `xmlns` / `xmlns:xlink` and `viewBox`, strips invalid XML control characters, and switches to `data:image/svg+xml` when `<foreignObject>` is present to avoid Chromium canvas tainting.
3. **Hi-DPI Canvas Rendering**: Renders vectors cleanly onto an offscreen `<canvas>` at 1×–4× scale with the chosen background color and padding.
4. **Local Encoding & Output**: Encodes locally via `canvas.toBlob()`, `FileReader`, or standalone SVG packaging and outputs through the **Universal Clipboard API** or **Local File Download**.

---

## Installation

1. Clone or download this repository.
2. Open `chrome://extensions/` (or `edge://extensions/`) in Chrome / Edge.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the [`svg-png-extension`](./svg-png-extension) folder (the directory containing `manifest.json`).
5. Refresh `https://chatgpt.com` or `https://chat.openai.com` — the floating panel will appear in the bottom-right corner.

---

## Usage

**Combine icons and diagrams**　Click **选择页面图表** or **自动定位图表** to reveal the mode selector. Choose a layout to start combining charts. Each click adds another item, including duplicates. Rows and columns append at the end. Grids fill the first empty cell in reading order. Click × on a thumbnail to remove that item. Press `Esc` to finish picking. Choose a row (横拼), column (竖拼), or square grid (宫格). The grid starts at 2×2 and grows automatically, or you can select a size. Drag thumbnails to swap them or move one into an empty cell. Empty cells show the chosen background. Padding applies to the outer edge. Select 单图 to return to single selection. Reopen the collage on the same page to resume editing. Clear it with 清空 or refresh the page.

1. **Pick a Diagram**: Click **Pick Chart** (`选择页面图表`) and click any SVG, HTML diagram card, Canvas, or Iframe on the page (press `↑` / `↓` while hovering to expand/narrow the container scope; `Esc` to cancel), or click the **自动定位图表** to auto-locate the latest diagram (click again to cycle in single mode or append in collage mode).
2. **Customize Output**: Inspect the live preview and adjust **Format**, **Scale (1×–4×)**, **Background (White / Dark / Transparent)**, and **Padding (0 / 16px / 32px)**.
3. **Copy or Download**: Click **Copy** to paste with `Ctrl+V` / `Cmd+V` into any app, or click **Download** to save locally.
4. **Move & Collapse**: Drag the header to reposition the panel; click `−` or the browser toolbar icon to collapse/expand into a compact pill.

---

## Project Structure

```text
.
├── README.md                    # Chinese README
├── README.en.md                 # English README
├── assets/
│   ├── architecture-zh.svg      # Chinese architecture diagram
│   └── architecture-en.svg      # English architecture diagram
└── svg-png-extension/           # Unpacked Chrome extension folder
    ├── manifest.json            # Manifest V3 config
    ├── content.js               # Core converter engine & Shadow DOM UI
    ├── background.js            # Toolbar icon toggle listener
    ├── README.txt               # Quick install notes
    └── icons/                   # 16 / 48 / 128px extension icons
```

---

## Privacy & Limitations

- **Privacy First**: Only requests `clipboardWrite` and ChatGPT-scoped host permissions (solely for local visible-tab cropping of cross-origin sandboxed iframes). Zero external API calls, analytics, or remote requests; preferences are stored locally in `localStorage`.
- **Known Limitations**: Works on inline SVGs, HTML/CSS diagram cards, `<canvas>` charts, and `<iframe>` widgets. For cross-origin sandboxed iframes taller than the viewport, only the visible portion can be captured — zoom out (`Ctrl + -`) if needed to fit the entire diagram in view.
