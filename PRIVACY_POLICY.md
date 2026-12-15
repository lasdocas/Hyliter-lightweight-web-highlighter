# Privacy Policy for Hyliter - Lightweight Web Highlighter

**Last updated: December 16, 2026** · **Applies to extension version 2.2.4 and later**

**Hyliter - Lightweight Web Highlighter** ("Hyliter", "the Extension") lets you highlight text on web pages, attach notes to highlights, export highlights as text or AI-processed Markdown, and optionally back up your data to a WebDAV server that you own or choose. This Privacy Policy explains what data the Extension handles, where it is stored, and when (if ever) it leaves your device.

## Summary

* **The developer collects nothing.** We operate no servers, run no analytics, and receive no data from your use of the Extension.
* **Your highlights and notes are saved locally** in your browser (`chrome.storage.local`) so they are still there when you revisit a page. If you prefer the classic "use and forget" behavior, switch on *Temporary Highlighting Only* mode: highlights then exist only in the open page and nothing is saved.
* **Data leaves your device only when you explicitly trigger a network action:**
  * If you configure **WebDAV** and press *Test connection*, *Backup*, or *Restore*, data is sent only to the WebDAV server address you entered.
  * If you configure **AI Enhancement** (Bring Your Own Key or a local LLM) and press *Test connection* or export *AI-processed highlights*, only the current page's title, URL, highlighted entries (with their containing sentences when available), and your chosen prompt are sent directly to the AI API endpoint you configured.
* **You stay in control:** you can delete individual highlights or pages, export or import your data, clear everything from the Settings page, or uninstall the Extension to remove all of it.

---

## 1. Data Stored Locally on Your Device

Hyliter stores data in your browser's extension storage (`chrome.storage.local`, with the `unlimitedStorage` permission so large collections of notes are not cut off). This storage is private to the Extension on your device. Hyliter does **not** use Chrome Sync (`chrome.storage.sync`), so this data is not synced through your Google account by the Extension.

### 1.1 Highlight and note data (created only when you act)
When you highlight text, or add a note or page note, the Extension saves a record containing:

* the highlighted text, a short snippet of text immediately before and after it (used to re-locate the same passage when you reopen the page), and the containing sentence (captured locally so you can optionally include original sentence context during AI Markdown export);
* the page address (URL) with the `#fragment` removed (the query string is kept), and the page title;
* the highlight color, position information, and creation/update timestamps;
* any note text you type (limited rich text: bold, italic, underline, strikethrough and similar), and any page-level note you write.

Nothing is saved until you create a highlight or note. Merely browsing a page does not create a record.

**Please be aware:** if you highlight text on a page whose URL or content contains sensitive information, that URL, highlighted text, and containing sentence will be stored locally on your device as part of the record. Use *Temporary Highlighting Only* mode (below) on such pages if you prefer nothing to be saved.

### 1.2 Temporary Highlighting Only mode
For users who prefer not to keep any record, *Temporary Highlighting Only* mode preserves the ephemeral behavior of earlier versions. When you enable it from the toolbar icon's right-click menu, highlights exist only in the open page; no highlight, URL, title, sentence, or note is written to storage, notes and the sidebar are unavailable, and highlights disappear when you reload or leave the page. Only the setting that this mode is switched on is stored. You can turn the mode off at any time to return to persistent saving. Turning it on does not delete data you saved earlier.

### 1.3 Preferences, export settings, prompts, and credentials
The Extension also stores settings that make it work the way you left it:

* whether the Extension is enabled or paused, and whether Temporary Highlighting Only mode is on;
* your last-used highlight color, interface language, and light/dark theme preferences (for both the sidebar and Settings page);
* the pinned/dragged position of the note popover;
* your document export preferences (optional download subfolder name and whether to show the browser's "Save As" dialog);
* your saved AI prompts (up to 5 named prompt slots and the active slot selection) and optional AI provider configuration (provider, Base URL, Model ID, and API Key);
* your WebDAV configuration, if you enter one (see Section 2), and the times of the last backup and restore.

### 1.4 Deleting local data
You can remove data at any time by: removing a single highlight or note; deleting a whole page's records from the sidebar (with inline confirmation); clearing your AI API Key in Settings; using "Clear all local data" in the Settings page; or uninstalling the Extension, which removes its storage from your browser.

---

## 2. Optional WebDAV Backup and Restore

WebDAV backup is **entirely optional and off by default**. It does nothing unless you enter a server address in the Settings page.

* **What you provide:** a WebDAV server URL, and optionally a username, password (or app-specific password), and a remote file path. These are saved in the Extension's local storage on your device so you do not have to retype them. **They are stored unencrypted in the Extension's local storage**, like other extension settings. For this reason we recommend using an app-specific password rather than your main account password, and using an `https://` server address.
* **When data is sent:** only when you click *Test connection*, *Backup now* / *Quick backup* (in the toolbar menu, the Settings page, or the sidebar), or *Restore*. There is no automatic, scheduled, or background syncing.
* **What is sent:** for a backup, a single JSON file containing all of your saved highlights, page URLs and titles, and notes, uploaded to the remote path you chose, together with your credentials in the standard HTTP `Authorization` header. For a restore, the Extension downloads that JSON file and merges it with, or replaces, your local data according to the strategy you select. A connection test sends only a standard WebDAV request (`PROPFIND`/`OPTIONS`) to your server.
* **Where it goes:** only to the server address you entered. The requests are made from the Extension's background service worker straight to that server. They do not pass through any server operated by the developer.
* **Third-party providers:** if you use a hosted WebDAV service (for example a cloud-storage provider), that provider receives and stores your backup under its own terms and privacy policy. We have no access to it and no control over it.

---

## 3. Optional AI Enhancement (Bring Your Own Key / Local LLM)

AI Enhancement is **entirely optional and inactive unless you configure an AI provider and trigger an AI action**.

* **What you provide:** an AI provider selection (Gemini, DeepSeek, Groq, or up to 5 custom OpenAI-compatible endpoints), a Base URL, a Model ID, your own API Key (optional for local endpoints such as `http://localhost` or `http://127.0.0.1`), and up to 5 custom prompts. Like other settings, your API Key is stored locally in `chrome.storage.local` on your device and is **never** included in local JSON exports or WebDAV backups.
* **When data is sent:** only when you click *Test connection* in Settings, or when you explicitly choose *AI-processed highlights* from the sidebar's Export menu. There is no background or automatic AI processing.
* **What is sent:**
  * For *Test connection*: a minimal `"Reply with OK."` test message to verify your endpoint and credentials.
  * For *AI-processed highlights*: the active prompt, the current page's title and URL, and the current page's highlighted words/phrases (plus their containing sentences, if captured). Highlights from other pages, your personal notes, and your WebDAV settings are **not** sent.
* **Where it goes:** directly from the Extension's background service worker to the API Base URL you configured. It never passes through any server operated by the developer. If you use a third-party AI API provider, your request is subject to that provider's own terms and privacy policy.

---

## 4. Local Export, Import, and Downloads

* **TXT and AI Markdown Export:** From the sidebar, you can export the current page's highlights (or highlights and notes) as a `.txt` file, or export AI-processed results as a `.md` file. Files are saved locally via Chrome's `downloads` API into your configured Downloads subfolder (or via the "Save As" prompt).
* **Local JSON Backup & Restore:** The Settings page can export your highlights, notes, and saved AI prompts as a JSON file to your own device, and import a JSON file you select. **API keys and WebDAV passwords are strictly excluded from local JSON exports.** These operations happen entirely locally.

---

## 5. What We Do Not Do

The Extension and its developer:

* do **not** collect, receive, store, sell, rent or share any of your data, including personal information, browsing history, page content, selections, notes, prompts, API keys, or WebDAV credentials;
* do **not** use any analytics, telemetry, crash reporting, tracking libraries, or advertising;
* do **not** use or transfer user data for any purpose unrelated to the Extension's single purpose (highlighting text, keeping your own notes, and exporting them), for advertising, for personalised ads, or to determine creditworthiness or for lending purposes;
* do **not** allow humans to read your data;
* do **not** load or execute remotely hosted code. All code ships inside the Extension package.

The Extension's use of information is consistent with the Chrome Web Store User Data Policy, including its Limited Use requirements.

---

## 6. Permissions and Why They Are Needed

| Permission | Why it is needed |
| --- | --- |
| `storage` | Save your highlights, notes, prompts, export path, and settings locally in `chrome.storage.local`. |
| `unlimitedStorage` | Keep large collections of highlights and notes without hitting the default storage quota. |
| `contextMenus` | Provide the right-click menu on the toolbar icon (Temporary mode, open sidebar, open settings, quick backup) and on the page (toggle sidebar). |
| `downloads` | Save exported `.txt` highlight/note files and `.md` AI-processed documents to your chosen Downloads subfolder (or open the "Save As" dialog). |
| Host access to all `http://` and `https://` sites (and a content script that runs on all pages) | Let you select and highlight text on any website you choose to use, restore your saved highlights when you revisit a page, and show the selection panel and notes sidebar. The content script reads page text **locally in your browser** only to apply and re-locate your highlights (and capture the containing sentence of a highlight). Page content is never transmitted to the developer. This access also lets the background service worker reach the WebDAV server or AI API endpoint you manually configure, which can be any address you enter, and check currently open `http://` / `https://` tab URLs locally in memory when you click a link in the "All pages" sidebar so it can focus an already-open tab instead of opening a duplicate (open tab URLs are never stored or transmitted). |

The Extension also exposes its stylesheet (`content.css`) and icon (`ico48.png`) to web pages as web-accessible resources (with `use_dynamic_url: true`) so highlight styling and the sidebar/edge-button icon can render cleanly inside pages and Shadow DOM components. They expose no user data.

---

## 7. Third-Party Services

Hyliter does not integrate any third-party SDKs, analytics, advertising, or tracking services. The only external services that can ever receive data are a WebDAV server (Section 2) or an AI API endpoint (Section 3) that **you** explicitly configure and trigger.

---

## 8. Data Security

Your data stays in your browser's extension storage and is protected by your device's and browser profile's own security. We do not have access to it. Because WebDAV credentials, AI API keys, and notes are held in local extension storage without additional encryption, please keep your device and browser profile secure, and treat exported files and backups as you would any file containing personal notes.

---

## 9. Children's Privacy

The Extension does not knowingly collect any information from anyone, including children under 13.

---

## 10. Changes to This Policy

We may update this Privacy Policy as the Extension changes. The "Last updated" date at the top shows the most recent revision, and any changes will be published on this page. If a future version changes how data is handled in a material way, we will update this policy before or at the time that version is released.

---

## 11. Contact Us

If you have any questions about this Privacy Policy or Hyliter, please open an issue on our official GitHub repository: [https://github.com/lasdocas/Hyliter-lightweight-web-highlighter](https://www.google.com/search?q=https%3A%2F%2Fgithub.com%2Flasdocas%2FHyliter-lightweight-web-highlighter)
