# Hyliter - Lightweight Web Highlighter

[简体中文](#简体中文) | [English](#english) | [Español](#español)

*A fast, local-first web highlighter with collapsible sidebar notes, TXT & AI Markdown export, and optional WebDAV backup.*

## 简体中文

**Hyliter** 是一款轻量、注重隐私的网页文本高亮与阅读笔记扩展。选中文本即可高亮、划线、记笔记并自动记录所在原句；高亮与笔记默认**自动保存在浏览器本地**，下次打开同一网页自动恢复。无需注册账号，没有开发者云端——支持按颜色筛选导出 `.txt` 文档、对接自己的 AI API（BYOK / 本地模型）生成 `.md` 词汇或学习笔记，也可选用自己的 **WebDAV**（坚果云 / Nextcloud / Alist 等）进行跨设备备份。

### ✨ 核心特性 (Features)

* 🎨 **多色高亮与下划线扩展工具**：选中文本弹出轻量级面板，7 种颜色可选，一键完成高亮；面板同时提供「高亮并记笔记」、「复制文本」与「清除本页全部高亮」。在设置页开启**「标记扩展工具」**后，气泡面板将新增**下划直线**与**下划波浪线**按钮（自动适配浅色/深色网页显示黑色或白色细线）。高亮或划线单词、词组时，自动记录其**所在原句**以保留上下文（自动过滤段落前粘连序号，并在导出时对历史高亮从页面 DOM 智能补提）。

* 💾 **自动本地持久化**：高亮与笔记保存在浏览器本地存储（`chrome.storage.local`），刷新、重启浏览器后依然保留，并在页面加载（含单页应用路由切换）时自动恢复。

* 📝 **精简折叠式侧边栏与笔记**：

  * 支持为任意标记添加富文本笔记（加粗、斜体、下划线、波浪线、删除线、字符底纹）及页面级笔记；筛选栏提供「全部 / 笔记」快速切换。

  * 支持**拖拽调整高亮标记顺序**，侧边栏展示顺序、文档导出顺序与 WebDAV 合并恢复均保持同步；下划直线与波浪线条目在侧边栏中以透明背景与统一边框清晰呈现。

  * 高亮卡片默认紧凑单行折叠（有笔记的条目展示只读预览），页面笔记支持一键展开/收起（默认折叠）；「全部页面」仅在存在页面笔记时展示笔记预览，点击标题时若对应网页（含本地 `file://` HTML 文件）已打开则直接跳转至原标签页并**同步将侧边栏切换至「当前页面」**；删除记录提供原地「确定 / 取消」二次确认，防止误删。

  * 侧边栏顶栏内置**浅色 / 深色模式切换**；侧边栏收起后，屏幕边缘以**插件图标 + 笔记数量**形式常驻，点击即可展开。

* ✨ **AI 增强导出（BYOK / 本地模型，可选）**：

  * 内置 **Gemini / DeepSeek / Groq** 及最多 **5 个自定义 OpenAI 兼容接口**（支持 `localhost` / `127.0.0.1` 本地模型免 Key 调用）。

  * 支持保存 **5 份自定义提示词**（支持原地铅笔重命名）；内置默认词汇表提示词随中/英/西界面语言自动切换，采用 **Oxford 3000™（CEFR A1–B2）** 核心词汇与《牛津高阶词典》释义规范（中/西语附带 Collins 双解风格简明词义锚定）。

  * 在侧边栏点击导出「高亮 + 相关原文 + AI 处理」时，若配置了多份提示词，可在菜单内原地展开列表切换（当前默认项以左侧 `#D3EF06` 强调竖线标示）并自动记为下次默认；AI 会结合网页标题、链接与筛选后的高亮原句输出结构化 Markdown（`.md`）文档。

* 📥 **按色筛选与灵活导出路径**：

  * 导出菜单第一行提供 **7 色色块筛选开关**（开启标记扩展工具后同步联动显示下划直线与波浪线开关），点击即可排除或包含特定颜色/类型的标记，并自动记住上次的筛选选择，同时作用于 TXT 与 AI Markdown 导出。

  * 导出菜单提供 4 种格式：`高亮`（`[Highlights] 标题.txt`）、`高亮 + 相关原文`（`[Highlights and Context] 标题.txt`）、`高亮 + 相关原文 + 笔记`（`[Highlights, Context and Notes] 标题.txt`）以及 `高亮 + 相关原文 + AI 处理`（`[AI] 标题_ModelID.md`，末尾自动附带当前使用的 Model ID，便于多模型横向对比）。支持最长 160 字符完整标题与英文单词边界智能截断。

  * 可在设置页自定义浏览器下载目录内的导出子文件夹，或开启每次导出弹出「另存为」窗口。

* ☁️ **WebDAV 备份与恢复（可选）**：在设置页填写自己的 WebDAV 服务器，即可手动备份到云端或从云端恢复，支持「合并」（保留自定义排序）与「覆盖」两种恢复策略。**仅在你主动点击时才会联网**，没有自动同步。

* 📤 **本地 JSON 导入 / 导出**：随时把全部高亮、笔记与**提示词**打包导出为本地 JSON 文件（严格排除 API Key），或一键导入恢复。

* 🕶️ **「仅用于临时标记」模式**：不想留下记录？右键点击工具栏图标勾选该模式，即可像 1.x 版本一样使用：高亮只存在于当前页面，**不写入任何存储**、不记笔记、不弹出侧边栏，刷新或关闭页面即消失。

* ⚡ **键盘驱动**：数字键 `1-7` 快速选色、`8` / `9` 快速添加下划直线 / 下划波浪线（开启扩展工具后）、`Esc` 关闭面板、`Ctrl/Cmd + Z` 撤销、`Alt + Shift + N` 打开/收起笔记侧边栏；笔记内 `Ctrl/Cmd + Enter` 保存、`Ctrl/Cmd + B / I / U` 格式化。

* 🌓 **深浅色主题与双栏设置页**：划词面板、侧边栏与双栏设置页均支持深浅色模式切换，设置变动提示语常驻吸顶顶栏无抖动显示，API Key 与 WebDAV 凭据输入框内置小眼睛显示/隐藏开关。

* 🌍 **多语言界面**：简体中文 / English / Español，可在设置页顶栏即时切换。

### 🌐 兼容性

本插件基于 Chrome Extension Manifest V3 标准开发，适用于 Chromium 内核浏览器：

* 🌐 **Google Chrome** | 🔷 **Microsoft Edge** | 🦁 **Brave Browser** | 🔴 **Opera / Vivaldi** 等

支持 **open / closed Shadow DOM**、嵌套组件与 slot 内文本的高亮。选色面板与悬浮取消按钮使用浏览器 Top Layer 显示，支持在 Shadow DOM 的 Popover 弹窗和模态对话框内操作。

### 🛠️ 安装方法

#### 方法一：从应用商店安装 (推荐)

*🚀 即将上架 Chrome Web Store，敬请期待！*

#### 方法二：开发者模式安装 (本地使用 / 源码下载)

1. 点击本页面右上角的 `Code` -> `Download ZIP` 下载源码并解压。

2. 打开浏览器扩展管理页面：Chrome 输入 `chrome://extensions/` ，Edge 输入 `edge://extensions/`。

3. 开启页面右上角的 **“开发者模式”**。

4. 点击左上角的 **“加载已解压的扩展程序”**，选择解压后的项目根目录（包含 `manifest.json` 的文件夹）即可。

### ⚙️ 使用说明

* **启用 / 暂停**：左键点击工具栏的 Hyliter 图标切换开关（跨标签页同步，暂停时显示 `OFF` 徽标）。暂停后，已显示的高亮将保留，但不再响应新的划词操作。

* **右键菜单**（右键点击工具栏图标）：仅用于临时标记、打开/收起笔记侧边栏、设置页面、立即备份到 WebDAV。

* **设置页**：查看已记录的网页 / 高亮 / 笔记统计，开启或关闭标记扩展工具，切换界面语言与深浅色主题，配置文档导出路径、WebDAV 备份与恢复、本地 JSON 管理，以及右侧独立的 AI 增强与多提示词配置面板。

### 🔒 数据与隐私声明

* Hyliter **不收集、不上传、不出售**任何用户数据，没有任何统计、追踪或广告组件，也不运行远程代码。

* 高亮文本、所在原句、前后文片段、网页地址（去除 `#` 片段）与标题、笔记及提示词**仅保存在你本机的浏览器存储中**（`tabs` 权限仅用于在点击「全部页面」链接时匹配并切换到已打开的网页或本地 HTML 标签页）。

* 仅在你**主动点击** WebDAV 备份/恢复/测试，或主动点击 AI 导出/测试连接时，扩展才会直接与**你自己填写的**服务器或 AI API 通信，绝不经过开发者服务器。本地 JSON 导出严格排除 API Key。

* 完整说明请见 [隐私政策 (Privacy Policy)](https://www.google.com/search?q=.%2FPRIVACY_POLICY.md)。

## English

**Hyliter** is a lightweight, privacy-first Chrome extension for highlighting text and taking notes on web pages. Highlights, underlines, notes, and containing sentences are **saved automatically in your browser** and restored whenever you revisit the page. No account and no developer cloud — filter and export `.txt` files directly, optionally process highlights into structured `.md` study notes using **your own AI API key or local LLM**, and optionally back up via **your own WebDAV server** (Nextcloud / Nutstore / Alist, etc.).

### ✨ Key Features

* 🎨 **Multi-Color Highlighting & Optional Underline Tools**: Select text to reveal a quick panel with 7 colors, "Highlight & add note", "Copy text", and "Clear all". Enable **Mark Extension Tools** in Settings to add **straight underline** and **wavy underline** buttons to the selection popup (rendered as thin black/white lines adapting automatically to light and dark pages). Marking a word or phrase automatically captures its **containing sentence** locally (stripping leading glued paragraph numbers and backfilling legacy highlights from the live DOM on export).

* 💾 **Automatic Local Persistence**: Highlights and notes are stored in `chrome.storage.local`, survive reloads and restarts, and restore automatically across standard pages and SPA route changes.

* 📝 **Collapsible Sidebar, Drag-to-Reorder & Rich-Text Notes**:

  * Attach formatted notes (bold, italic, underline, wavy underline, strikethrough, shading) to any mark or write a page-level note, with an "All / Notes" filter toggle.

  * **Drag and drop** highlight cards in the sidebar to reorder them — the custom order persists locally, carries over into exports, and is preserved on WebDAV merge restores. Straight and wavy underline items appear inline with a clean transparent background and standard border.

  * Highlight cards stay compact and collapsible by default (with read-only previews for noted items); the Page Note box is collapsible (collapsed by default); "All pages" cards only preview existing page notes, clicking a title focuses an already-open tab (including local `file://` HTML pages) and **automatically switches the target tab's sidebar to "Current page"**, and deleting a page uses an inline Confirm / Cancel control to prevent accidental loss.

  * Built-in **light / dark theme toggle** in the sidebar header, plus a compact edge pill showing the **extension icon + note count** when collapsed.

* ✨ **AI Enhancement (BYOK / Local LLM, optional)**:

  * Supports **Gemini, DeepSeek, Groq**, and up to **5 custom OpenAI-compatible endpoints** (including key-free local models on `localhost` / `127.0.0.1`).

  * Save up to **5 custom prompts** with inline pencil renaming and a built-in language-aware default vocabulary prompt following **Oxford 3000™ (CEFR A1–B2)** defining vocabulary and OALD-style definitions (with concise bilingual anchors in Chinese and Spanish).

  * When exporting **Highlights + Context + AI** from the sidebar with 2+ prompts configured, pick your prompt inline right inside the export menu (active default marked with a `#D3EF06` left accent bar) and automatically remember it for next time.

* 📥 **Color-Filtered Export & Custom Path**:

  * Toggle any of the **7 highlight colors** (plus straight/wavy underlines when Mark Extension Tools is enabled) right in the first row of the export menu to include or exclude specific marks from both TXT and AI Markdown exports, with your last selection remembered automatically.

  * Export 4 formats from the menu: **Highlights** (`[Highlights] Title.txt`), **Highlights + Context** (`[Highlights and Context] Title.txt`), **Highlights + Context + Notes** (`[Highlights, Context and Notes] Title.txt`), or **Highlights + Context + AI** (`[AI] Title_ModelID.md`, appending the active Model ID for easy model comparison), with up to 160-character smart word-boundary filenames.

  * Configure a custom subfolder inside your Downloads directory or enable the "Save As" dialog in Settings.

* ☁️ **WebDAV Backup & Restore (optional)**: Connect your own WebDAV server for manual backups and Merge (preserving custom highlight order) / Overwrite restores. **Connects only when you click a button** — no background sync.

* 📤 **Local JSON Import / Export**: Export and import all highlights, notes, and **saved prompts** as a local JSON file (API keys are strictly excluded).

* 🕶️ **"Temporary Highlighting Only" Mode**: Tick it in the toolbar icon's right-click menu for classic 1.x ephemeral highlighting — nothing is written to storage and highlights vanish on reload.

* ⚡ **Keyboard-First Workflow**: `1-7` pick a color, `8` / `9` apply straight / wavy underline (when enabled), `Esc` closes the panel, `Ctrl/Cmd + Z` undoes, `Alt + Shift + N` toggles the sidebar; inside notes, `Ctrl/Cmd + Enter` saves and `Ctrl/Cmd + B / I / U` formats.

* 🌓 **Dual-Column Light / Dark Settings Page**: Clean two-column layout with sticky top-bar status notifications and inline show/hide eye toggles for credentials and API keys.

* 🌍 **Multilingual UI**: 简体中文 / English / Español, switchable instantly from the Settings top bar.

### 🌐 Compatibility

Built on Chrome Extension Manifest V3 for Chromium-based browsers:

* 🌐 **Google Chrome** | 🔷 **Microsoft Edge** | 🦁 **Brave Browser** | 🔴 **Opera / Vivaldi**

Supports text in **open and closed Shadow DOM**, nested components, and slots, with Top Layer floating controls for Shadow DOM popovers and modal dialogs.

### 🛠️ Installation

#### Method 1: Install from Web Store (Recommended)

*🚀 Coming soon to Chrome Web Store!*

#### Method 2: Developer Mode (Local Installation)

1. Click `Code` -> `Download ZIP` at the top right to download and extract the source code.

2. Navigate to your browser's extension management page (`chrome://extensions/` or `edge://extensions/`).

3. Toggle on **"Developer mode"** in the top right corner.

4. Click **"Load unpacked"** and select the root folder of the extracted project (the one containing `manifest.json`).

### ⚙️ Usage

* **Enable / Pause**: Left-click the toolbar icon to toggle the extension (syncs across tabs; an `OFF` badge shows while paused).

* **Right-click menu** (on the toolbar icon): Temporary Highlighting Only, Open/Close Notes Sidebar, Settings, Quick Backup to WebDAV.

* **Settings page**: View saved pages / highlights / notes stats, toggle Mark Extension Tools, switch language and light/dark theme, configure export path, WebDAV backup & restore, local JSON management, and AI providers & prompts.

### 🔒 Data & Privacy

* Hyliter does **not** collect, upload, or sell any user data. No analytics, tracking, ads, or remote code.

* Highlights, containing sentences, notes, and prompts stay in your browser's local storage (the `tabs` permission is used solely to locate and focus an already-open tab—including local `file://` HTML files—when clicked from "All pages").

* External requests happen **only** when you explicitly click a WebDAV or AI button, going directly to the server or API endpoint **you** configured. Local JSON exports strictly exclude API keys.

* See the full [Privacy Policy](https://www.google.com/search?q=.%2FPRIVACY_POLICY.md).

## Español

**Hyliter** es una extensión de Chrome ligera y centrada en la privacidad para resaltar texto y tomar notas en páginas web. Los resaltados, subrayados, notas y oraciones originales **se guardan automáticamente en tu navegador** y se restauran al volver a abrir la página. Sin cuentas ni nube del desarrollador: filtra y exporta archivos `.txt`, procesa resaltados en Markdown (`.md`) con **tu propia API de IA o un modelo local**, y haz copias opcionales en **tu propio servidor WebDAV** (Nextcloud / Nutstore / Alist, etc.).

### ✨ Características Principales

* 🎨 **Múltiples Colores y Herramientas de Subrayado**: Selecciona texto para abrir un panel con 7 colores, "Resaltar y añadir nota", "Copiar texto" y "Borrar todo". Al activar **Herramientas de marcado** en Ajustes, la burbuja de selección añade botones de **subrayado recto** y **subrayado ondulado** (líneas finas en negro o blanco adaptadas automáticamente a páginas claras y oscuras). Al marcar palabras o frases, captura automáticamente la **oración completa** para dar contexto al exportar (limpiando números de párrafo pegados al inicio y recuperando oraciones faltantes desde el DOM actual si hace falta).

* 💾 **Persistencia Local Automática**: Los resaltados y notas se guardan en `chrome.storage.local` y se restauran automáticamente al recargar o cambiar de ruta en SPAs.

* 📝 **Panel Lateral Plegable, Reordenación y Notas con Formato**:

  * Notas con formato (negrita, cursiva, subrayado, ondulado, tachado, sombreado) y nota de página plegable (contraída por defecto), junto con el filtro rápido "Todos / Notas".

  * **Arrastra y suelta** las tarjetas en el panel lateral para reordenar tus resaltados (el orden personalizado se conserva al exportar y al combinar copias desde WebDAV). Los elementos con subrayado recto u ondulado se muestran con fondo transparente y borde uniforme.

  * Tarjetas compactas plegables con vista previa de notas; en "Todas las páginas", solo se muestra vista previa cuando existe una nota de página, al hacer clic en un título salta directamente a la pestaña ya abierta (incluidos archivos HTML locales `file://`) y **cambia automáticamente el panel lateral a "Página actual"**; confirmación integrada (Confirmar / Cancelar) al eliminar una página completa; cambio de **tema claro / oscuro** en la cabecera y botón lateral compacto con el **icono de la extensión + contador**.

* ✨ **Mejora con IA (BYOK / LLM local, opcional)**:

  * Compatible con **Gemini, DeepSeek, Groq** y hasta **5 endpoints personalizados compatibles con OpenAI** (incluidos modelos locales en `localhost` / `127.0.0.1` sin API Key).

  * Guarda hasta **5 prompts personalizados** con renombrado integrado y un prompt predeterminado adaptado al idioma de la interfaz (chino / inglés / español) basado en el vocabulario básico **Oxford 3000™ (MCER A1–B2)** y estilo del *Oxford Advanced Learner's Dictionary* (con anclaje breve en español o chino).

  * Al exportar **Resaltados + Contexto + IA** con 2 o más prompts configurados, elige el prompt directamente dentro del menú de exportación (la opción activa se marca con una barra vertical `#D3EF06` a la izquierda) y queda guardada como predeterminada.

* 📥 **Exportación Filtrada por Color y Ruta Personalizada**:

  * La primera fila del menú de exportación incluye **7 botones de color** (más los interruptores de subrayado recto y ondulado cuando las Herramientas de marcado están activas) para incluir o excluir marcas específicas en exportaciones TXT y Markdown con IA, recordando automáticamente tu última selección.

  * El menú de exportación ofrece 4 formatos: **Resaltados** (`[Highlights] Título.txt`), **Resaltados + Contexto** (`[Highlights and Context] Título.txt`), **Resaltados + Contexto + Notas** (`[Highlights, Context and Notes] Título.txt`) y **Resaltados + Contexto + IA** (`[AI] Título_ModelID.md`, añadiendo el Model ID activo al final para comparar modelos fácilmente), con títulos de hasta 160 caracteres.

  * Configura una subcarpeta dentro de Descargas o activa el diálogo "Guardar como" en Ajustes.

* ☁️ **Copia y Restauración WebDAV (opcional)**: Conecta tu propio servidor WebDAV para copias manuales y restauración con estrategia Combinar (respetando el orden personalizado) o Sobrescribir. **Solo se conecta cuando pulsas un botón**.

* 📤 **Importar / Exportar JSON local**: Exporta e importa resaltados, notas y **prompts guardados** en JSON local (las API keys se excluyen estrictamente).

* 🕶️ **Modo "Solo resaltado temporal"**: Resaltados efímeros al estilo 1.x sin escribir nada en el almacenamiento.

* ⚡ **Atajos de Teclado**: `1-7` elige color, `8` / `9` aplica subrayado recto / ondulado (si está activado), `Esc` cierra el panel, `Ctrl/Cmd + Z` deshace, `Alt + Shift + N` abre/cierra el panel lateral; dentro de una nota, `Ctrl/Cmd + Enter` guarda y `Ctrl/Cmd + B / I / U` da formato.

* 🌍 **Interfaz Multilingüe**: 简体中文 / English / Español, con cambio inmediato y avisos de estado integrados en la barra superior de Ajustes.

### 🌐 Compatibilidad

Desarrollada bajo Chrome Extension Manifest V3 para navegadores Chromium:

* 🌐 **Google Chrome** | 🔷 **Microsoft Edge** | 🦁 **Brave Browser** | 🔴 **Opera / Vivaldi**

Admite texto en **Shadow DOM abierto y cerrado**, componentes anidados y slots, con controles flotantes en Top Layer.

### 🛠️ Instalación

#### Método 1: Chrome Web Store (Recomendado)

*🚀 ¡Próximamente disponible!*

#### Método 2: Modo Desarrollador (Instalación Local)

1. Haz clic en `Code` -> `Download ZIP` para descargar y extraer el código fuente.

2. Abre la página de extensiones en tu navegador (`chrome://extensions/` o `edge://extensions/`).

3. Activa el **"Modo de desarrollador"** (Developer mode).

4. Haz clic en **"Cargar descomprimida"** y selecciona la carpeta raíz del proyecto extraído.

### 🔒 Datos y Privacidad

* Hyliter **no** recopila, sube ni vende datos de usuario. Sin analíticas, rastreo, anuncios ni código remoto.

* Los resaltados, oraciones originales, notas y prompts permanecen en el almacenamiento local de tu navegador (el permiso `tabs` se usa únicamente para localizar y enfocar una pestaña ya abierta—incluidos archivos locales `file://`—al hacer clic desde "Todas las páginas").

* Las solicitudes externas solo ocurren cuando pulsas manualmente un botón de WebDAV o IA, dirigiéndose directamente al servidor o API que **tú** configuraste. Las exportaciones JSON excluyen estrictamente las API keys.

* Consulta la [Política de Privacidad](https://www.google.com/search?q=.%2FPRIVACY_POLICY.md) completa.

## 📄 License

MIT License © 2026 [lasdocas](https://www.google.com/search?q=https%3A%2F%2Fgithub.com%2Flasdocas)
