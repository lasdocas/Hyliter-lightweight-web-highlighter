# Privacy Policy for Hyliter - Lightweight Web Highlighter

**Last updated: November 25, 2026** · **Applies to extension version 2.0.0 and later**

**Hyliter - Lightweight Web Highlighter** ("Hyliter", "the Extension") lets you highlight text on web pages, attach notes to highlights, and optionally back up your data to a WebDAV server that you own or choose. This Privacy Policy explains what data the Extension handles, where it is stored, and when (if ever) it leaves your device.

## Summary

* **The developer collects nothing.** We operate no servers, run no analytics, and receive no data from your use of the Extension.
* **Your highlights and notes are saved locally** in your browser (`chrome.storage.local`) so they are still there when you revisit a page. If you prefer the classic "use and forget" behavior, switch on *Temporary Highlighting Only* mode: highlights then exist only in the open page and nothing is saved.
* **Data leaves your device only if you configure WebDAV** and then explicitly press a backup, restore, or test button. It goes only to the WebDAV server address you entered, never to us.
* **You stay in control:** you can delete individual highlights or pages, export or import your data, clear everything from the Settings page, or uninstall the Extension to remove all of it.

---

## 1. Data Stored Locally on Your Device

Hyliter stores data in your browser's extension storage (`chrome.storage.local`, with the `unlimitedStorage` permission so large collections of notes are not cut off). This storage is private to the Extension on your device. Hyliter does **not** use Chrome Sync (`chrome.storage.sync`), so this data is not synced through your Google account by the Extension.

### 1.1 Highlight and note data (created only when you act)
When you highlight text, or add a note or page note, the Extension saves a record containing:

* the highlighted text, and a short snippet of text immediately before and after it (used only to find the same passage again when you reopen the page);
* the page address (URL) with the `#fragment` removed (the query string is kept), and the page title;
* the highlight color, position information, and creation/update timestamps;
* any note text you type (limited rich text: bold, italic, underline, strikethrough and similar), and any page-level note you write.

Nothing is saved until you create a highlight or note. Merely browsing a page does not create a record.

**Please be aware:** if you highlight text on a page whose URL or content contains sensitive information, that URL and text will be stored locally on your device as part of the record. Use *Temporary Highlighting Only* mode (below) on such pages if you prefer nothing to be saved.

### 1.2 Temporary Highlighting Only mode
For users who prefer not to keep any record, *Temporary Highlighting Only* mode preserves the ephemeral behavior of earlier versions. When you enable it from the toolbar icon's right-click menu, highlights exist only in the open page; no highlight, URL, title or note is written to storage, notes and the sidebar are unavailable, and highlights disappear when you reload or leave the page. Only the setting that this mode is switched on is stored. You can turn the mode off at any time to return to persistent saving. Turning it on does not delete data you saved earlier.

### 1.3 Preferences and settings
The Extension also stores small settings that make it work the way you left it:

* whether the Extension is enabled or paused, and whether Temporary Highlighting Only mode is on;
* your last-used highlight color;
* your interface language;
* the pinned/dragged position of the note popover;
* your WebDAV configuration, if you enter one (see Section 2), and the times of the last backup and restore.

### 1.4 Deleting local data
You can remove data at any time by: removing a single highlight or note; deleting a whole page's records from the sidebar; using "Clear all local data" in the Settings page; or uninstalling the Extension, which removes its storage from your browser.

---

## 2. Optional WebDAV Backup and Restore

WebDAV backup is **entirely optional and off by default**. It does nothing unless you enter a server address in the Settings page.

* **What you provide:** a WebDAV server URL, and optionally a username, password (or app-specific password), and a remote file path. These are saved in the Extension's local storage on your device so you do not have to retype them. **They are stored unencrypted in the Extension's local storage**, like other extension settings. For this reason we recommend using an app-specific password rather than your main account password, and using an `https://` server address.
* **When data is sent:** only when you click *Test connection*, *Backup now* / *Quick backup* (in the toolbar menu, the Settings page, or the sidebar), or *Restore*. There is no automatic, scheduled, or background syncing.
* **What is sent:** for a backup, a single JSON file containing all of your saved highlights, page URLs and titles, and notes, uploaded to the remote path you chose, together with your credentials in the standard HTTP `Authorization` header. For a restore, the Extension downloads that JSON file and merges it with, or replaces, your local data according to the strategy you select. A connection test sends only a standard WebDAV request (`PROPFIND`/`OPTIONS`) to your server.
* **Where it goes:** only to the server address you entered. The requests are made from the Extension's background service worker straight to that server. They do not pass through any server operated by the developer.
* **Third-party providers:** if you use a hosted WebDAV service (for example a cloud-storage provider), that provider receives and stores your backup under its own terms and privacy policy. We have no access to it and no control over it.

---

## 3. Import and Export

The Settings page can export your data as a JSON file (saved by your browser to your own device) and import a JSON file you select. These operations happen locally. Hyliter does not upload exported files anywhere; what you do with an exported file is up to you.

---

## 4. What We Do Not Do

The Extension and its developer:

* do **not** collect, receive, store, sell, rent or share any of your data, including personal information, browsing history, page content, selections, notes, or WebDAV credentials;
* do **not** use any analytics, telemetry, crash reporting, tracking libraries, or advertising;
* do **not** use or transfer user data for any purpose unrelated to the Extension's single purpose (highlighting text and keeping your own notes), for advertising, for personalised ads, or to determine creditworthiness or for lending purposes;
* do **not** allow humans to read your data;
* do **not** load or execute remotely hosted code. All code ships inside the Extension package.

The Extension's use of information is consistent with the Chrome Web Store User Data Policy, including its Limited Use requirements.

---

## 5. Permissions and Why They Are Needed

| Permission | Why it is needed |
| --- | --- |
| `storage` | Save your highlights, notes, and settings locally in `chrome.storage.local`. |
| `unlimitedStorage` | Keep large collections of highlights and notes without hitting the default storage quota. |
| `contextMenus` | Provide the right-click menu on the toolbar icon (Temporary mode, open sidebar, open settings, quick backup) and on the page (toggle sidebar). |
| Host access to all `http://` and `https://` sites (and a content script that runs on all pages) | Let you select and highlight text on any website you choose to use, restore your saved highlights when you revisit a page, and show the selection panel and notes sidebar. The content script reads page text **locally in your browser** only to apply and re-locate your highlights. Page content is never transmitted to the developer. This access also lets the background service worker reach the WebDAV server you configure, which can be any address you enter. |

The Extension also exposes its stylesheet (`content.css`) to web pages as a web-accessible resource so the highlight styling can be applied inside pages and Shadow DOM components. It exposes no data.

---

## 6. Third-Party Services

Hyliter does not integrate any third-party SDKs, analytics, advertising, or tracking services. The only third party that can ever receive your data is a WebDAV server **you** choose to configure (Section 2).

---

## 7. Data Security

Your data stays in your browser's extension storage and is protected by your device's and browser profile's own security. We do not have access to it. Because WebDAV credentials and notes are held in local extension storage without additional encryption, please keep your device and browser profile secure, and treat exported JSON files and WebDAV backups as you would any file containing personal notes.

---

## 8. Children's Privacy

The Extension does not knowingly collect any information from anyone, including children under 13.

---

## 9. Changes to This Policy

We may update this Privacy Policy as the Extension changes. The "Last updated" date at the top shows the most recent revision, and any changes will be published on this page. If a future version changes how data is handled in a material way, we will update this policy before or at the time that version is released.

---

## 10. Contact Us

If you have any questions about this Privacy Policy or Hyliter, please open an issue on our official GitHub repository: <https://github.com/lasdocas>
