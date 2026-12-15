<div align="center">

# gpt-diagram-export · 本地图表导出扩展

**中文** | [English](./README.en.md)

在 ChatGPT 网页端一键将 **SVG、HTML 层级卡片图、Canvas 与 Iframe 图表** 本地转换为高清位图或独立矢量，支持通用剪贴板复制与本地下载，**零网络请求、无模型调用**。

</div>

---

## 核心特性

- **100% 本地处理**：纯浏览器端 DOM + Canvas + Clipboard API 执行，不上传任何图表内容，不消耗额外模型上下文。
- **多格式复制与导出（默认 PNG）**：支持 **PNG**（默认）、**JPG**、**WebP**、**SVG** 矢量源码以及 **Base64 Data URL**，满足文档、笔记、聊天软件、PPT、设计工具与前端开发等各类场景。
- **高清矢量渲染（1×–4×）**：自动保留或补全 `viewBox` 并直接按目标倍率光栅化，放大不模糊、不裁切。
- **全类型图表兼容**：不仅支持内联 **SVG**（含 CSS 变量、`Mermaid <foreignObject>`、`<defs>/<symbol>/<use>` 颜色继承、`context-stroke` 箭头与 CSS `transform`），还全面支持 **HTML/CSS 层级卡片图**、**`<canvas>` 图表** 与 **`<iframe>` 可视化组件**（同源/`srcdoc` 本地矢量渲染，跨域沙箱 Iframe 自动通过本地可视画面裁切捕获）。
- **所见即所得实时预览**：选中图表后立即预览导出效果，实时显示原始尺寸与目标输出像素，深色/浅色主题自动适配，彻底告别白字白底看不清的问题。
- **顺滑悬浮交互**：智能吸附完整卡片容器并支持悬停时按 **`↑` / `↓` 方向键微调父子层级范围**；支持一键自动定位（多图循环切换）、自定义背景（白底 / 深底 / 透明）与留白（0 / 16px / 32px）、自由拖拽定位与一键收起悬浮球。

---

## 支持的格式

| 格式 | 默认 | 复制行为（Ctrl+V） | 下载文件 | 适用场景 |
| :--- | :---: | :--- | :---: | :--- |
| **PNG** | 是 | 写入通用 `image/png` 剪贴板，可粘贴到任意文档、笔记、聊天或演示软件 | `.png` | 日常粘贴分享、支持透明底、无损清晰 |
| **JPG** | - | 写入通用位图（透明背景自动铺底防发黑） | `.jpg` | 体积更小的文档插图与演示稿 |
| **WebP** | - | 写入通用位图（保留透明效果） | `.webp` | 博客与网页发布、高压缩且支持透明 |
| **SVG** | - | 写入 `image/svg+xml` + `text/plain` 独立矢量源码 | `.svg` | 粘贴到 Figma / Illustrator 二次编辑，或嵌入代码 |
| **Base64** | - | 复制 `data:image/png;base64,...` 文本 | `.base64.txt` | 直接嵌入 Markdown、HTML、CSS 或接口文档 |

> 说明：受浏览器 Async Clipboard API 安全规范限制，位图剪贴板统一以 `image/png` 写入以保证各桌面/网页应用通用粘贴；点击「下载」则会按所选格式（`.png` / `.jpg` / `.webp` / `.svg` / `.base64.txt`）保存真实对应文件。

---

## 底层实现原理

<div align="center">
  <img src="./assets/architecture-zh.svg" alt="插件底层实现原理图" width="660" />
</div>

1. **提取 SVG DOM 与计算样式**：克隆目标 SVG 节点，通过 `getComputedStyle` 将 CSS 变量、`currentColor`、`<foreignObject>` HTML 样式及外部 `<use>` 符号内联为自包含结构，同时保护 `<defs>`/`<symbol>` 与箭头 `context-stroke` 继承。
2. **安全序列化**：补齐 `xmlns` / `xmlns:xlink` 与 `viewBox`，清理非法 XML 控制字符；含 `<foreignObject>` 时使用 `data:image/svg+xml` 避免 Chromium Canvas 跨域污染。
3. **高清 Canvas 合成**：按选定倍率（1×–4×）、背景色与留白在离屏 `<canvas>` 上进行高分辨率矢量绘制。
4. **本地编码与输出**：通过 `canvas.toBlob()` / `FileReader` / 独立 SVG 封装编码，分别对接 **通用 Clipboard API** 与 **本地文件下载**。

---

## 安装步骤

1. 下载或克隆本仓库到本地。
2. 在 Chrome 或 Edge 地址栏打开 `chrome://extensions/`（或 `edge://extensions/`）。
3. 开启右上角 **「开发者模式」**。
4. 点击 **「加载已解压的扩展程序」**，选择本仓库中的 [`svg-png-extension`](./svg-png-extension) 目录（包含 `manifest.json`）。
5. 刷新 `https://chatgpt.com` 或 `https://chat.openai.com` 页面即可在右下角看到悬浮工具面板。

---

## 使用指南

**多选拼图**　点击「选择页面图表」或「自动定位图表」，在模式栏选择横拼、竖拼或宫格后，依次点选页面上的图标或图表，每次点选都会新增一张，重复点选也会保留。横拼和竖拼追加到末尾，宫格按从左到右、从上到下的顺序填入空位。点击缩略图上的「×」可单独删除。按 `Esc` 或点击「完成点选」保留选择。横拼和竖拼按顺序紧密排列，宫格默认 2×2，选满后继续添加会自动扩展，也可手动调整。拖动缩略图到另一张图上可交换位置，拖到空格可移动。空格保留所选背景，留白只加在整张拼图外侧。切换到「单图」会恢复单选，当前页面保留拼图和排列。再次进入可继续添加，点击「清空」或刷新页面即可重置。

1. **选择图表**：点击 **「选择页面图表」** 后将鼠标移到 SVG、HTML 层级卡片、Canvas 或 Iframe 图表上点击选中（悬停时可按 `↑` / `↓` 微调父子范围，按 `Esc` 取消），或直接点击右侧 **「自动定位图表」** 自动定位页面最新图表（单图模式下循环切换，拼图模式下依次追加）。
2. **调整参数**：在面板中实时预览效果，按需切换 **格式**、**倍率（1×–4×）**、**背景（白底 / 深底 / 透明）** 与 **留白（无 / 16px / 32px）**。
3. **复制或下载**：点击 **「复制」** 直接 `Ctrl+V` 粘贴到任意应用，或点击 **「下载」** 保存到本地。
4. **收起与拖拽**：按住顶部标题栏可自由拖动面板位置；点击右上角 `−` 或浏览器工具栏扩展图标可随时收起/展开悬浮球。

---

## 目录结构

```text
.
├── README.md                    # 中文文档
├── README.en.md                 # 英文文档
├── assets/
│   ├── architecture-zh.svg      # 中文原理图
│   └── architecture-en.svg      # 英文原理图
└── svg-png-extension/           # Chrome 扩展加载目录
    ├── manifest.json            # Manifest V3 配置
    ├── content.js               # 核心转换引擎与 Shadow DOM UI
    ├── background.js            # 工具栏图标展开/收起监听
    ├── README.txt               # 精简安装说明
    └── icons/                   # 16 / 48 / 128px 扩展图标
```

---

## 隐私与限制

- **隐私安全**：仅申请 `clipboardWrite` 及 ChatGPT 站点本地画面捕获权限（用于跨域沙箱 Iframe 图表的本地裁切），无任何外部网络请求、统计埋点或服务端接口；偏好设置仅保存在浏览器本地 `localStorage`。
- **已知限制**：支持网页内联 SVG、HTML/CSS 卡片图、Canvas 及 Iframe 图表；跨域沙箱 Iframe 仅能捕获当前浏览器可视区域内的部分，若图表高度超出屏幕可适当缩小页面缩放比例（`Ctrl + -`）后再导出。
