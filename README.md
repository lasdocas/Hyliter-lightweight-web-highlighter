# Hyliter - Lightweight Web Highlighter

<p align="center">
  <a href="#简体中文">简体中文</a> | 
  <a href="#english">English</a> | 
  <a href="#español">Español</a>
</p>

<p align="center">
  <em>A fast, local-first web highlighter with notes, a sidebar and optional WebDAV backup.</em>
</p>

---

## 简体中文

**Hyliter** 是一款轻量、注重隐私的网页文本高亮扩展。选中文本即可高亮、记笔记；高亮与笔记默认**自动保存在浏览器本地**，下次打开同一网页会自动恢复。无需注册账号，没有开发者云端，需要跨设备备份时可选用自己的 **WebDAV**（坚果云 / Nextcloud / Alist 等）。

### ✨ 核心特性 (Features)
- 🎨 **多色高亮**：选中文本弹出轻量级面板，7 种颜色可选，一键完成高亮；面板还提供「高亮并记笔记」、「复制文本」与「清除本页全部高亮」。
- 💾 **自动本地持久化**：高亮与笔记保存在浏览器本地存储（`chrome.storage.local`），刷新、重启浏览器后依然保留，并在页面加载（含单页应用路由切换）时自动恢复。
- 📝 **笔记与侧边栏**：为任意高亮添加笔记（支持加粗、斜体、下划线、波浪线、删除线、字符底纹），也可为整个网页写页面笔记。侧边栏提供「当前页面 / 全部页面」视图、全文搜索、点击定位到高亮、修改颜色、删除单条或整页记录。
- ☁️ **WebDAV 备份与恢复（可选）**：在设置页填写自己的 WebDAV 服务器，即可手动备份到云端或从云端恢复，支持「合并」与「覆盖」两种恢复策略。**仅在你主动点击时才会联网**，没有自动同步。
- 📤 **本地 JSON 导入 / 导出**：随时把全部高亮与笔记导出为 JSON 文件，或导入已有备份。
- 🕶️ **「仅用于临时标记」模式（保留旧版“阅后即焚”习惯）**：不想留下记录？右键点击工具栏图标勾选该模式，即可像 1.x 版本一样使用：高亮只存在于当前页面，**不写入任何存储**、不记笔记、不弹出侧边栏，刷新或关闭页面即消失。开启时工具栏图标会显示粉色「T」标记；再次点击菜单项即可回到持久保存模式。
- ⚡ **键盘驱动**：数字键 `1-7` 快速选色、`Esc` 关闭面板、`Ctrl/Cmd + Z` 撤销、`Alt + Shift + N` 打开/收起笔记侧边栏；笔记内 `Ctrl/Cmd + Enter` 保存、`Ctrl/Cmd + B / I / U` 格式化。
- 🌓 **深浅色自适应**：面板、侧边栏与高亮颜色会根据所在区域的背景明暗自动切换皮肤。
- 🎯 **精准撤销与防误触**：鼠标悬浮在高亮上即可取消单条高亮或添加/查看笔记；「清除全部」按钮采用 2.5 秒跳动二次确认设计。
- 🌍 **多语言界面**：简体中文 / English / Español，可在设置页即时切换。

### 🌐 兼容性
本插件基于 Chrome Extension Manifest V3 标准开发，适用于 Chromium 内核浏览器：
- 🌐 **Google Chrome** | 🔷 **Microsoft Edge** | 🦁 **Brave Browser** | 🔴 **Opera / Vivaldi** 等

支持 **open / closed Shadow DOM**、嵌套组件与 slot 内文本的高亮。现代 Chromium 支持跨多个 ShadowRoot 划词，并将同一次操作作为一组撤销、悬浮取消或清除；各片段会按所在位置的背景明暗配色。closed root 的访问依赖 Chromium 扩展提供的能力。旧浏览器缺少跨树选区能力时，仅处理能准确定位的单个 root 内选区，跳过无法准确定位的跨 root 选区。

选色面板与悬浮取消按钮使用浏览器 Top Layer 显示，支持在 Shadow DOM 的 Popover 弹窗和模态对话框内操作。弹窗关闭时，相关插件浮层会一起清理。

### 🛠️ 安装方法

#### 方法一：从应用商店安装 (推荐)
*🚀 即将上架 Chrome Web Store 敬请期待！*

#### 方法二：开发者模式安装 (本地使用 / 源码下载)
1. 点击本页面右上角的 `Code` -> `Download ZIP` 下载源码并解压。
2. 打开浏览器扩展管理页面：Chrome 输入 `chrome://extensions/` ，Edge 输入 `edge://extensions/`。
3. 开启页面右上角的 **“开发者模式”**。
4. 点击左上角的 **“加载已解压的扩展程序”**，选择解压后的项目根目录（包含 `manifest.json` 的文件夹）即可。

### ⚙️ 使用说明
- **启用 / 暂停**：左键点击工具栏的 Hyliter 图标切换开关（跨标签页同步，暂停时显示 `OFF` 徽标）。暂停后，已显示的高亮将保留，但不再响应新的划词操作。
- **右键菜单**（右键点击工具栏图标）：仅用于临时标记、打开/收起笔记侧边栏、设置与 WebDAV 备份、立即备份到 WebDAV。
- **设置页**：查看已记录的网页 / 高亮 / 笔记数量，切换界面语言，配置 WebDAV，执行备份与恢复，导入 / 导出 JSON，或清空全部本地数据。

### 🔒 数据与隐私声明
- Hyliter **不收集、不上传、不出售**任何用户数据，没有任何统计、追踪或广告组件，也不运行远程代码。
- 高亮文本、前后文片段、网页地址（去除 `#` 片段）与标题、笔记等内容**仅保存在你本机的浏览器存储中**。需要时可在设置页导出、清空，卸载扩展即同时移除。
- 只有在你配置 WebDAV 并**主动点击**测试、备份或恢复时，数据才会发送到**你自己填写的** WebDAV 服务器，而不会经过开发者的任何服务器。WebDAV 账号信息保存在扩展的本地存储中（未额外加密），建议使用应用专用密码并使用 `https://` 地址。
- 完整说明请见 [隐私政策 (Privacy Policy)](./PRIVACY_POLICY.md)。

---

## English

**Hyliter** is a lightweight, privacy-first Chrome extension for highlighting text on web pages. Highlights and notes are **saved automatically in your browser** and restored the next time you open the same page. There is no account and no developer cloud; if you want cross-device backups, you can optionally use **your own WebDAV server** (Nutstore / Nextcloud / Alist, etc.).

### ✨ Key Features
- 🎨 **Multi-Color Highlighting**: Select text to reveal a quick panel with 7 colors. It also offers "Highlight & add note", "Copy text" and "Clear all highlights on this page".
- 💾 **Automatic Local Persistence**: Highlights and notes are stored in your browser (`chrome.storage.local`), survive reloads and browser restarts, and are restored automatically when the page loads, including single-page-app route changes.
- 📝 **Notes & Sidebar**: Attach rich-text notes to any highlight (bold, italic, underline, wavy underline, strikethrough, shading) or write a page-level note. The sidebar has "Current page / All pages" views, full-text search, click-to-locate, color change, and deletion of single items or whole pages.
- ☁️ **WebDAV Backup & Restore (optional)**: Enter your own WebDAV server in Settings to back up or restore manually, with a "Merge" or "Overwrite" restore strategy. **It only connects when you click a button**; there is no automatic sync.
- 📤 **Local JSON Import / Export**: Export all highlights and notes to a JSON file, or import an existing backup, at any time.
- 🕶️ **"Temporary Highlighting Only" mode (keep the classic ephemeral habit)**: Prefer to leave no trace? Tick it in the toolbar icon's right-click menu and Hyliter works like version 1.x: highlights live only in the open page, **nothing is written to storage**, notes and the sidebar are hidden, and everything vanishes on reload or close. The toolbar icon shows a pink "T" badge while it is on; untick it to return to persistent saving.
- ⚡ **Keyboard-First Workflow**: `1-7` pick a color, `Esc` closes the panel, `Ctrl/Cmd + Z` undoes, `Alt + Shift + N` toggles the notes sidebar; inside a note, `Ctrl/Cmd + Enter` saves and `Ctrl/Cmd + B / I / U` formats.
- 🌓 **Dark Mode Aware**: The panel, sidebar, and highlight colors adapt to the background behind the text.
- 🎯 **Smart Undo & Clear**: Hover a highlight to remove it or add/view its note. The "Clear All" button uses a 2.5-second pulsing confirmation to prevent accidental clicks.
- 🌍 **Multilingual UI**: 简体中文 / English / Español, switchable instantly in Settings.

### 🌐 Compatibility
Built on Chrome Extension Manifest V3 for Chromium-based browsers:
- 🌐 **Google Chrome** | 🔷 **Microsoft Edge** | 🦁 **Brave Browser** | 🔴 **Opera / Vivaldi**

Supports text in **open and closed Shadow DOM**, nested components, and slots. Modern Chromium supports selections across multiple ShadowRoots, with each operation removed or undone as one group and each fragment colored for its local background. Closed roots require Chromium's extension API. Older browsers without composed selection support handle accurately resolved selections within one root and skip ambiguous selections across roots.

The color panel and hover removal button use the browser's Top Layer to remain accessible inside Shadow DOM popovers and modal dialogs. Their floating controls are removed when the containing popup closes.

### 🛠️ Installation

#### Method 1: Install from Web Store (Recommended)
*🚀 Coming soon to Chrome Web Store!*

#### Method 2: Developer Mode (Local Installation)
1. Click `Code` -> `Download ZIP` at the top right to download and extract the source code.
2. Navigate to your browser's extension management page (`chrome://extensions/` or `edge://extensions/`).
3. Toggle on **"Developer mode"** in the top right corner.
4. Click **"Load unpacked"** and select the root folder of the extracted project (the one containing `manifest.json`).

### ⚙️ Usage
- **Enable / Pause**: Left-click the toolbar icon to toggle the extension (syncs across tabs; an `OFF` badge shows while paused). When paused, existing highlights remain, but new selections won't trigger the panel.
- **Right-click menu** (on the toolbar icon): Temporary Highlighting Only, Open/Close Notes Sidebar, Settings & WebDAV Backup, Quick Backup to WebDAV.
- **Settings page**: see how many pages / highlights / notes are saved, switch language, configure WebDAV, back up and restore, import / export JSON, or clear all local data.

### 🔒 Data & Privacy
- Hyliter does **not** collect, upload, or sell any user data. It has no analytics, tracking, or ads, and runs no remote code.
- Highlighted text, short surrounding context, the page URL (without the `#` fragment) and title, and your notes are stored **only in your browser's local storage**. Export or clear them in Settings, or uninstall the extension to remove them.
- Data is sent anywhere only if you configure WebDAV and **click** test, backup or restore, and then only to **the server you entered**, never through a developer-operated server. WebDAV credentials are kept in the extension's local storage (not additionally encrypted), so an app-specific password and an `https://` address are recommended.
- See the full [Privacy Policy](./PRIVACY_POLICY.md).

---

## Español

**Hyliter** es una extensión de Chrome ligera y centrada en la privacidad para resaltar texto en páginas web. Los resaltados y las notas **se guardan automáticamente en tu navegador** y se restauran al volver a abrir la misma página. No requiere cuenta ni usa la nube del desarrollador; si quieres copias de seguridad entre dispositivos, puedes usar opcionalmente **tu propio servidor WebDAV** (Nutstore / Nextcloud / Alist, etc.).

### ✨ Características Principales
- 🎨 **Múltiples Colores**: Selecciona texto para abrir un panel con 7 colores. También ofrece "Resaltar y añadir nota", "Copiar texto" y "Borrar todos los resaltados de esta página".
- 💾 **Persistencia Local Automática**: Los resaltados y las notas se guardan en el navegador (`chrome.storage.local`), se conservan al recargar o reiniciar y se restauran al cargar la página, incluidos los cambios de ruta en aplicaciones de una sola página.
- 📝 **Notas y Panel Lateral**: Añade notas con formato (negrita, cursiva, subrayado, subrayado ondulado, tachado, sombreado) a cualquier resaltado o escribe una nota para toda la página. El panel lateral ofrece las vistas "Página actual / Todas las páginas", búsqueda de texto, localizar al hacer clic, cambio de color y eliminación de elementos o páginas completas.
- ☁️ **Copia y Restauración WebDAV (opcional)**: Introduce tu propio servidor WebDAV en Ajustes para copiar o restaurar manualmente, con estrategia de "Combinar" o "Sobrescribir". **Solo se conecta cuando pulsas un botón**; no hay sincronización automática.
- 📤 **Importar / Exportar JSON local**: Exporta todos tus resaltados y notas a un archivo JSON o importa una copia existente en cualquier momento.
- 🕶️ **Modo "Solo resaltado temporal" (mantén el hábito clásico de uso efímero)**: ¿Prefieres no dejar rastro? Márcalo en el menú contextual del icono y Hyliter funciona como la versión 1.x: los resaltados solo existen en la página abierta, **no se escribe nada en el almacenamiento**, se ocultan las notas y el panel lateral, y todo desaparece al recargar o cerrar. El icono muestra una "T" rosa mientras está activo; desmárcalo para volver al guardado persistente.
- ⚡ **Atajos de Teclado**: `1-7` elige el color, `Esc` cierra el panel, `Ctrl/Cmd + Z` deshace, `Alt + Shift + N` abre/cierra el panel lateral; dentro de una nota, `Ctrl/Cmd + Enter` guarda y `Ctrl/Cmd + B / I / U` da formato.
- 🌓 **Modo Oscuro Adaptable**: El panel, el panel lateral y los colores de resaltado se adaptan al fondo del texto.
- 🎯 **Deshacer Inteligente**: Pasa el cursor sobre un resaltado para quitarlo o añadir/ver su nota. El botón "Borrar Todo" tiene una confirmación visual de 2,5 segundos para evitar borrados accidentales.
- 🌍 **Interfaz Multilingüe**: 简体中文 / English / Español, con cambio inmediato en Ajustes.

### 🌐 Compatibilidad
Desarrollada bajo el estándar Chrome Extension Manifest V3 para navegadores Chromium:
- 🌐 **Google Chrome** | 🔷 **Microsoft Edge** | 🦁 **Brave Browser** | 🔴 **Opera / Vivaldi**

Admite texto en **Shadow DOM abierto y cerrado**, componentes anidados y slots. Chromium moderno permite seleccionar texto entre varios ShadowRoots y deshacer o eliminar cada operación como un solo grupo, adaptando los colores al fondo de cada fragmento. El acceso a raíces cerradas requiere la API de extensiones de Chromium. Los navegadores antiguos sin selecciones compuestas solo procesan selecciones que pueden localizar con precisión dentro de una raíz y omiten las selecciones ambiguas entre raíces.

El panel de colores y el botón de eliminación usan la capa superior del navegador (Top Layer) para funcionar dentro de popovers y diálogos modales en Shadow DOM. Sus controles flotantes se eliminan al cerrar la ventana que los contiene.

### 🛠️ Instalación

#### Método 1: Chrome Web Store (Recomendado)
*🚀 ¡Próximamente disponible!*

#### Método 2: Modo Desarrollador (Instalación Local)
1. Haz clic en `Code` -> `Download ZIP` para descargar y extraer el código fuente.
2. Abre la página de extensiones en tu navegador (`chrome://extensions/` o `edge://extensions/`).
3. Activa el **"Modo de desarrollador"** (Developer mode).
4. Haz clic en **"Cargar descomprimida"** (Load unpacked) y selecciona la carpeta raíz del proyecto extraído.

### ⚙️ Uso
- **Activar/Pausar**: Haz clic izquierdo en el icono de la barra de herramientas (se sincroniza entre pestañas; muestra la insignia `OFF` en pausa). Al pausar, no se eliminan los resaltados actuales, pero se ignoran nuevas selecciones.
- **Menú contextual** (clic derecho en el icono): Solo resaltado temporal, Abrir/Cerrar panel lateral, Ajustes y copia WebDAV, Copia rápida en WebDAV.
- **Página de ajustes**: consulta cuántas páginas / resaltados / notas hay guardados, cambia el idioma, configura WebDAV, copia y restaura, importa / exporta JSON o borra todos los datos locales.

### 🔒 Datos y Privacidad
- Hyliter **no** recopila, sube ni vende datos de usuario. No incluye analíticas, rastreo ni anuncios, y no ejecuta código remoto.
- El texto resaltado, un breve contexto circundante, la URL de la página (sin el fragmento `#`), el título y tus notas se guardan **solo en el almacenamiento local de tu navegador**. Puedes exportarlos o borrarlos en Ajustes, o desinstalar la extensión para eliminarlos.
- Los datos solo se envían si configuras WebDAV y **pulsas** probar, copiar o restaurar, y únicamente a **el servidor que indicaste**, nunca a través de un servidor del desarrollador. Las credenciales WebDAV se guardan en el almacenamiento local de la extensión (sin cifrado adicional), por lo que se recomienda una contraseña de aplicación y una dirección `https://`.
- Consulta la [Política de Privacidad](./PRIVACY_POLICY.md) completa.

---

## 📄 License

MIT License © 2026 [lasdocas](https://github.com/lasdocas)
