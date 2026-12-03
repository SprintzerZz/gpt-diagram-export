# Privacy Policy / 隐私权政策

**Effective Date / 生效日期**: 2026-12-03  
**Extension / 扩展名称**: SVG / 图表转 PNG · 本地转换 (`gpt-diagram-export`)  
**Repository / 项目主页**: https://github.com/SprintzerZz/gpt-diagram-export

---

## English

### 1. Overview
**gpt-diagram-export** is a 100% local browser extension that converts SVG charts, HTML/CSS diagram cards, `<canvas>` charts, and `<iframe>` visual widgets on ChatGPT web pages (`https://chatgpt.com/*` and `https://chat.openai.com/*`) into PNG, JPG, WebP, SVG, or Base64 Data URLs for clipboard copy or local download.

### 2. Data Collection & Transmission
- **We do NOT collect, store, transmit, sell, or share any personal data, conversation text, or diagram content.**
- The extension makes **zero external network requests** and uses **no analytics, tracking scripts, telemetry, ads, or remote servers**.
- All rendering, image encoding, clipboard writing, and file downloading run strictly inside your local browser session.

### 3. Local Storage
- The extension saves only your UI preferences (selected output format, scale factor, background style, padding, collapsed state, and floating panel position) locally in your browser's `localStorage` on the ChatGPT origin. This preference data never leaves your device.

### 4. Permissions Explanation
- **`clipboardWrite`**: Used exclusively when you click the Copy button to write the converted image, SVG markup, or Base64 string to your system clipboard.
- **`activeTab` & Host Permissions (`https://chatgpt.com/*`, `https://chat.openai.com/*`)**: Used exclusively to inject the local floating converter UI on ChatGPT pages and to capture the visible portion of user-selected HTML cards or sandboxed diagram iframes locally via `chrome.tabs.captureVisibleTab` when requested by the user.

### 5. Contact
If you have any privacy questions, please open an issue at:  
https://github.com/SprintzerZz/gpt-diagram-export/issues  
or email: `xiyang0707@gmail.com`

---

## 中文

### 1. 概述
**SVG / 图表转 PNG · 本地转换（gpt-diagram-export）** 是一款 100% 本地运行的浏览器扩展，用于在 ChatGPT 网页（`https://chatgpt.com/*` 与 `https://chat.openai.com/*`）上将 SVG、HTML/CSS 层级卡片图、Canvas 与 Iframe 图表本地转换为 PNG、JPG、WebP、SVG 或 Base64，并支持复制到剪贴板或保存到本地。

### 2. 数据收集与传输
- **本扩展不收集、不存储、不传输、不出售也不向任何第三方共享任何个人数据、对话内容或图表信息。**
- 本扩展**不发起任何外部网络请求**，不包含任何统计埋点、广告、追踪代码或远程服务器接口。
- 所有图表解析、渲染编码、剪贴板写入与文件下载均完全在用户本地浏览器中完成。

### 3. 本地存储
- 本扩展仅在本地浏览器的 `localStorage` 中保存您的界面偏好设置（输出格式、倍率、背景颜色、留白大小、面板收起状态与拖动位置），这些数据不会离开您的设备。

### 4. 权限说明
- **`clipboardWrite`**：仅在您主动点击「复制」按钮时，将转换生成的图片、SVG 源码或 Base64 文本写入系统剪贴板。
- **`activeTab` 与站点权限（`https://chatgpt.com/*`、`https://chat.openai.com/*`）**：仅用于在 ChatGPT 网页注入本地转换面板，并在您选中 HTML 交互卡片或跨域沙箱 Iframe 图表时，通过浏览器本地 `chrome.tabs.captureVisibleTab` 接口裁切可视画面用于导出。

### 5. 联系方式
如有隐私相关疑问，请通过以下方式联系：  
GitHub Issues: https://github.com/SprintzerZz/gpt-diagram-export/issues  
Email: `xiyang0707@gmail.com`
