// Hyliter 后台脚本
// 职责：
// 1. 保留左键点击工具栏图标在“开启/暂停”之间切换整个插件（暂停显示 OFF 徽标）。
// 2. 在工具栏图标右键菜单中提供侧边栏、设置与快速备份入口，并随界面语言实时更新文案。
// 3. 代理执行 WebDAV 网络请求。

importScripts('i18n.js', 'webdav.js', 'ai.js');

const STORAGE_KEY = 'hyliterEnabled';
const TEMP_ONLY_KEY = 'hyliterTempOnly';
const DATA_KEY = 'hyliterData';
const WEBDAV_KEY = 'hyliterWebdavConfig';
const LANG_KEY = HyliterI18n.LANG_KEY;
const BADGE_OFF_BG = '#9AA0A6';
const BADGE_TEMP_BG = '#F06292'; // 粉红色：仅用于临时标记模式

const MENU_TEMP_ONLY = 'hyliter-temp-only';
const MENU_TOGGLE_SIDEBAR = 'hyliter-toggle-sidebar';
const MENU_OPEN_OPTIONS = 'hyliter-open-options';
const MENU_QUICK_BACKUP = 'hyliter-quick-backup';

function normalizePageUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    u.hash = '';
    return u.href;
  } catch (e) {
    return String(rawUrl || '');
  }
}

function isSamePageUrl(urlA, urlB) {
  const a = normalizePageUrl(urlA);
  const b = normalizePageUrl(urlB);
  if (a === b) return true;
  if (a.startsWith('file://') && b.startsWith('file://')) {
    const normFile = (s) => {
      let out = s;
      try { out = decodeURI(out); } catch (e) {}
      return out.replace(/^file:\/\/\/([a-zA-Z]):/, (_, d) => `file:///${d.toLowerCase()}:`);
    };
    return normFile(a) === normFile(b);
  }
  return false;
}

function createEmptyData() {
  return {
    version: 1,
    updatedAt: Date.now(),
    pages: {},
  };
}

async function getEnabled() {
  const result = await chrome.storage.local.get({ [STORAGE_KEY]: true });
  return result[STORAGE_KEY];
}

async function getTempOnly() {
  const result = await chrome.storage.local.get({ [TEMP_ONLY_KEY]: false });
  return !!result[TEMP_ONLY_KEY];
}

async function getLanguage() {
  const result = await chrome.storage.local.get({ [LANG_KEY]: HyliterI18n.DEFAULT_LANG });
  return HyliterI18n.normalizeLang(result[LANG_KEY]);
}

async function getHyliterData() {
  const result = await chrome.storage.local.get({ [DATA_KEY]: null });
  const data = result[DATA_KEY];
  if (!data || typeof data !== 'object' || !data.pages) {
    return createEmptyData();
  }
  return data;
}

async function getAiPromptsBackup() {
  const result = await chrome.storage.local.get({
    [HyliterAI.AI_CONFIG_KEY]: HyliterAI.createDefaultAiConfig(),
  });
  return HyliterAI.extractPromptsBackup(result[HyliterAI.AI_CONFIG_KEY]);
}

async function getWebdavConfig() {
  const result = await chrome.storage.local.get({
    [WEBDAV_KEY]: {
      url: '',
      username: '',
      password: '',
      remotePath: HyliterWebDAV.DEFAULT_REMOTE_PATH,
      lastBackupAt: null,
      lastRestoreAt: null,
    },
  });
  return result[WEBDAV_KEY];
}

const DEFAULT_ICON_PATHS = {
  16: 'ico16.png',
  48: 'ico48.png',
  128: 'ico128.png',
};

let tempIconImageDataPromise = null;

async function buildTempIconImageData() {
  if (!tempIconImageDataPromise) {
    tempIconImageDataPromise = (async () => {
      const resp = await fetch(chrome.runtime.getURL('ico128.png'));
      const blob = await resp.blob();
      const bitmap = await createImageBitmap(blob);

      const renderSize = (size) => {
        const canvas = new OffscreenCanvas(size, size);
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(bitmap, 0, 0, size, size);

        // 右下角粉色实心圆（无白色外圈）+ 居中白色大写字母 T
        const r = Math.round(size * 0.32);
        const cx = size - r;
        const cy = size - r;

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = BADGE_TEMP_BG;
        ctx.fill();

        // 用几何矢量绘制大写 T：加宽顶部横杠，在 16x16 / 32x32 图标尺寸下更锐利易识别
        const stroke = Math.max(1.5, Math.round(size * 0.095 * 2) / 2);
        const barW = Math.round(r * 1.28);
        const stemH = Math.round(r * 1.16);
        const topY = Math.round(cy - stemH / 2);
        const leftX = Math.round(cx - barW / 2);
        const stemX = Math.round(cx - stroke / 2);

        ctx.fillStyle = '#ffffff';
        // 顶部加长横杠
        ctx.fillRect(leftX, topY, barW, stroke);
        // 居中竖杠
        ctx.fillRect(stemX, topY, stroke, stemH);
        ctx.restore();

        return ctx.getImageData(0, 0, size, size);
      };

      return {
        16: renderSize(16),
        32: renderSize(32),
      };
    })().catch((err) => {
      tempIconImageDataPromise = null;
      throw err;
    });
  }
  return tempIconImageDataPromise;
}

async function applyBadge(enabled, tempOnly = false) {
  if (!enabled) {
    await chrome.action.setIcon({ path: DEFAULT_ICON_PATHS }).catch(() => {});
    await chrome.action.setBadgeText({ text: 'OFF' });
    await chrome.action.setBadgeBackgroundColor({ color: BADGE_OFF_BG });
  } else if (tempOnly) {
    try {
      const imageData = await buildTempIconImageData();
      await chrome.action.setBadgeText({ text: '' });
      await chrome.action.setIcon({ imageData });
    } catch (e) {
      // 兜底：若环境不支持 OffscreenCanvas，使用粉色单字母 t 徽标
      await chrome.action.setIcon({ path: DEFAULT_ICON_PATHS }).catch(() => {});
      await chrome.action.setBadgeText({ text: 'T' });
      await chrome.action.setBadgeBackgroundColor({ color: BADGE_TEMP_BG });
    }
  } else {
    await chrome.action.setIcon({ path: DEFAULT_ICON_PATHS }).catch(() => {});
    await chrome.action.setBadgeText({ text: '' });
  }
}

async function syncBadge() {
  const [enabled, tempOnly] = await Promise.all([getEnabled(), getTempOnly()]);
  await applyBadge(enabled, tempOnly);
}

function getBrowserMenuLang() {
  const uiLang = (chrome.i18n && typeof chrome.i18n.getUILanguage === 'function')
    ? chrome.i18n.getUILanguage()
    : 'en';
  return HyliterI18n.detectBrowserLang(uiLang);
}

async function setupContextMenus() {
  const lang = getBrowserMenuLang();
  const t = (key) => HyliterI18n.t(lang, key);
  const tempOnly = await getTempOnly();

  chrome.action.setTitle({ title: t('actionTitle') }).catch(() => {});

  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_TEMP_ONLY,
      type: 'checkbox',
      checked: tempOnly,
      title: t('menuTempOnly'),
      contexts: ['action'],
    });
    chrome.contextMenus.create({
      id: MENU_TOGGLE_SIDEBAR,
      title: t('menuToggleSidebar'),
      contexts: ['action', 'page'],
    });
    chrome.contextMenus.create({
      id: MENU_OPEN_OPTIONS,
      title: t('menuOpenOptions'),
      contexts: ['action'],
    });
    chrome.contextMenus.create({
      id: MENU_QUICK_BACKUP,
      title: t('menuQuickBackup'),
      contexts: ['action'],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  syncBadge();
  setupContextMenus();
});

chrome.runtime.onStartup.addListener(() => {
  syncBadge();
  setupContextMenus();
});

syncBadge();


// 左键点击工具栏图标：保留原有“开启/暂停”开关行为
chrome.action.onClicked.addListener(async () => {
  const [enabled, tempOnly] = await Promise.all([getEnabled(), getTempOnly()]);
  const next = !enabled;
  await chrome.storage.local.set({ [STORAGE_KEY]: next });
  await applyBadge(next, tempOnly);
});

// 右键菜单点击处理
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === MENU_TEMP_ONLY) {
    const curTempOnly = await getTempOnly();
    const nextTempOnly = !curTempOnly;
    // 开启或退出“仅用于临时标记”时，均保持插件处于启用状态
    await chrome.storage.local.set({
      [STORAGE_KEY]: true,
      [TEMP_ONLY_KEY]: nextTempOnly,
    });
    await applyBadge(true, nextTempOnly);
    chrome.contextMenus.update(MENU_TEMP_ONLY, { checked: nextTempOnly }, () => {
      void chrome.runtime.lastError;
    });
    return;
  }

  if (info.menuItemId === MENU_OPEN_OPTIONS) {
    chrome.runtime.openOptionsPage();
    return;
  }

  if (info.menuItemId === MENU_TOGGLE_SIDEBAR) {
    if (await getTempOnly()) return;
    const targetTab = tab && tab.id ? tab : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
    if (targetTab && targetTab.id) {
      chrome.tabs.sendMessage(targetTab.id, { type: 'HYLITER_TOGGLE_SIDEBAR' }).catch(() => {
        chrome.runtime.openOptionsPage();
      });
    }
    return;
  }

  if (info.menuItemId === MENU_QUICK_BACKUP) {
    const config = await getWebdavConfig();
    if (!config.url) {
      chrome.runtime.openOptionsPage();
      return;
    }
    try {
      const [lang, data, promptsData] = await Promise.all([
        getLanguage(),
        getHyliterData(),
        getAiPromptsBackup(),
      ]);
      const res = await HyliterWebDAV.uploadBackup(config, data, lang, { promptsData });
      await chrome.storage.local.set({
        [WEBDAV_KEY]: { ...config, lastBackupAt: res.exportedAt },
      });
      await flashBadge('OK', '#30a46c');
    } catch (err) {
      await flashBadge('ERR', '#e5484d');
    }
  }
});

async function flashBadge(text, color) {
  await chrome.action.setBadgeText({ text });
  await chrome.action.setBadgeBackgroundColor({ color });
  setTimeout(syncBadge, 2200);
}

const pendingOpenSidebarTabs = new Map();

// 统一消息通道：供 content.js 与 options.js 调用
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return false;

  if (message.type === 'HYLITER_OPEN_OPTIONS') {
    chrome.runtime.openOptionsPage();
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === 'HYLITER_OPEN_OR_FOCUS_PAGE') {
    (async () => {
      const rawUrl = String(message.url || '').trim();
      if (!rawUrl) {
        sendResponse({ ok: false, error: 'Missing url' });
        return;
      }
      const targetNorm = normalizePageUrl(rawUrl);
      const senderTabId = sender && sender.tab ? sender.tab.id : null;
      const senderWindowId = sender && sender.tab ? sender.tab.windowId : null;
      const senderIncognito = sender && sender.tab && typeof sender.tab.incognito === 'boolean'
        ? sender.tab.incognito
        : null;

      let matchedTab = null;
      try {
        const tabs = await chrome.tabs.query({});
        const matches = tabs.filter((t) => {
          if (senderIncognito !== null && t.incognito !== senderIncognito) return false;
          const candidateUrl = t.url || t.pendingUrl || '';
          return candidateUrl && isSamePageUrl(candidateUrl, targetNorm);
        });

        if (matches.length > 0) {
          matchedTab =
            matches.find((t) => senderTabId != null && t.id === senderTabId) ||
            matches.find((t) => senderWindowId != null && t.windowId === senderWindowId) ||
            matches[0];
        }
      } catch (e) {
        matchedTab = null;
      }

      if (matchedTab && matchedTab.id != null) {
        if (matchedTab.windowId != null) {
          await chrome.windows.update(matchedTab.windowId, { focused: true }).catch(() => {});
        }
        await chrome.tabs.update(matchedTab.id, { active: true });
        if (senderTabId == null || matchedTab.id !== senderTabId) {
          chrome.tabs.sendMessage(matchedTab.id, { type: 'HYLITER_OPEN_SIDEBAR', tab: 'current' }).catch(() => {});
        }
        sendResponse({ ok: true, action: 'focused', tabId: matchedTab.id });
        return;
      }

      const createOpts = { url: rawUrl, active: true };
      if (senderWindowId != null) {
        createOpts.windowId = senderWindowId;
      }
      const created = await chrome.tabs.create(createOpts);
      if (created && created.id != null) {
        const now = Date.now();
        for (const [k, v] of pendingOpenSidebarTabs.entries()) {
          if (!v || v.expiresAt <= now) pendingOpenSidebarTabs.delete(k);
        }
        pendingOpenSidebarTabs.set(created.id, { tab: 'current', expiresAt: now + 30000 });
      }
      sendResponse({ ok: true, action: 'created', tabId: created && created.id });
    })().catch((err) => sendResponse({ ok: false, error: err.message || String(err) }));
    return true;
  }

  if (message.type === 'HYLITER_CONSUME_PENDING_SIDEBAR') {
    const tabId = sender && sender.tab ? sender.tab.id : null;
    if (tabId != null && pendingOpenSidebarTabs.has(tabId)) {
      const pending = pendingOpenSidebarTabs.get(tabId);
      pendingOpenSidebarTabs.delete(tabId);
      if (pending && pending.expiresAt > Date.now()) {
        sendResponse({ ok: true, open: true, tab: pending.tab || 'current' });
        return false;
      }
    }
    sendResponse({ ok: true, open: false });
    return false;
  }

  if (message.type === 'HYLITER_WEBDAV_TEST') {
    getLanguage()
      .then((lang) => HyliterWebDAV.testConnection(message.config, lang))
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err.message || String(err) }));
    return true;
  }

  if (message.type === 'HYLITER_WEBDAV_BACKUP') {
    (async () => {
      const [lang, data, promptsData] = await Promise.all([
        getLanguage(),
        getHyliterData(),
        getAiPromptsBackup(),
      ]);
      const config = message.config || (await getWebdavConfig());
      const res = await HyliterWebDAV.uploadBackup(config, data, lang, { promptsData });
      await chrome.storage.local.set({
        [WEBDAV_KEY]: { ...config, lastBackupAt: res.exportedAt },
      });
      sendResponse({ ok: true, exportedAt: res.exportedAt, remotePath: res.remotePath });
    })().catch((err) => sendResponse({ ok: false, error: err.message || String(err) }));
    return true;
  }

  if (message.type === 'HYLITER_WEBDAV_RESTORE') {
    (async () => {
      const lang = await getLanguage();
      const config = message.config || (await getWebdavConfig());
      const strategy = message.strategy === 'overwrite' ? 'overwrite' : 'merge';
      const remote = await HyliterWebDAV.downloadBackup(config, lang);
      let nextData;
      if (strategy === 'overwrite') {
        nextData = remote.data;
      } else {
        const localData = await getHyliterData();
        nextData = HyliterWebDAV.mergeHyliterData(localData, remote.data);
      }
      const restoredAt = Date.now();
      const updates = {
        [DATA_KEY]: nextData,
        [WEBDAV_KEY]: { ...config, lastRestoreAt: restoredAt },
      };
      if (remote.promptsData) {
        const curAiRaw = (await chrome.storage.local.get({
          [HyliterAI.AI_CONFIG_KEY]: HyliterAI.createDefaultAiConfig(),
        }))[HyliterAI.AI_CONFIG_KEY];
        updates[HyliterAI.AI_CONFIG_KEY] = HyliterAI.applyPromptsBackup(
          curAiRaw,
          remote.promptsData,
          strategy,
          lang
        );
      }
      await chrome.storage.local.set(updates);
      sendResponse({
        ok: true,
        restoredAt,
        strategy,
        pageCount: Object.keys(nextData.pages || {}).length,
      });
    })().catch((err) => sendResponse({ ok: false, error: err.message || String(err) }));
    return true;
  }

  if (message.type === 'HYLITER_AI_TEST') {
    (async () => {
      await HyliterAI.testAiConnection(message.provider, message.config);
      sendResponse({ ok: true });
    })().catch((err) => sendResponse({ ok: false, error: err.message || String(err) }));
    return true;
  }

  if (message.type === 'HYLITER_AI_PROCESS_HIGHLIGHTS') {
    (async () => {
      const stored = await chrome.storage.local.get({
        [HyliterAI.AI_CONFIG_KEY]: HyliterAI.createDefaultAiConfig(),
        hyliterLang: 'zh-CN',
      });
      const aiCfg = HyliterAI.normalizeAiConfig(stored[HyliterAI.AI_CONFIG_KEY]);
      const requestedPromptId = String(message.promptId || '').trim();
      if (requestedPromptId && HyliterAI.PROMPT_SLOT_KEYS.includes(requestedPromptId)) {
        aiCfg.activePromptId = requestedPromptId;
        const chosenSlot = aiCfg.prompts && aiCfg.prompts[requestedPromptId];
        if (chosenSlot && chosenSlot.content && chosenSlot.content.trim()) {
          aiCfg.prompt = chosenSlot.content;
        }
        await chrome.storage.local.set({ [HyliterAI.AI_CONFIG_KEY]: aiCfg });
      }
      const activeProvider = aiCfg.activeProvider || 'gemini';
      const provCfg = HyliterAI.getProviderConfig(aiCfg, activeProvider);
      const systemPrompt = HyliterAI.getActivePromptContent(aiCfg, stored.hyliterLang);

      const highlights = Array.isArray(message.highlights) ? message.highlights : [];
      const pageTitle = String(message.pageTitle || '').trim();
      const pageUrl = String(message.pageUrl || '').trim();

      const userLines = [];
      if (pageTitle) userLines.push(`网页标题：${pageTitle}`);
      if (pageUrl) userLines.push(`网页链接：${pageUrl}`);
      userLines.push('');
      let hasAnySentence = false;
      const normalizedItems = highlights
        .map((h) => {
          if (h && typeof h === 'object') {
            const text = String(h.text || '').trim();
            const sentence = String(h.sentence || '').trim();
            if (sentence) hasAnySentence = true;
            return { text, sentence };
          }
          return { text: String(h || '').trim(), sentence: '' };
        })
        .filter((item) => item.text);

      userLines.push('高亮标记列表：');
      if (hasAnySentence) {
        userLines.push('（说明：请仅针对「词条」本身进行解释和处理；若附带了「原句」，可结合该语境准确释义，并将原句直接插入对应词条结果中。）');
      }
      normalizedItems.forEach((item) => {
        if (item.sentence) {
          userLines.push(`- 词条：${item.text}`);
          userLines.push(`  原句：${item.sentence}`);
        } else {
          userLines.push(`- ${item.text}`);
        }
      });

      const markdown = await HyliterAI.callAiChat({
        provider: activeProvider,
        config: provCfg,
        systemPrompt,
        userContent: userLines.join('\n'),
        timeoutMs: 120000,
      });

      sendResponse({ ok: true, markdown, modelId: String((provCfg && provCfg.modelId) || '').trim() });
    })().catch((err) => sendResponse({ ok: false, error: err.message || String(err) }));
    return true;
  }

  if (message.type === 'HYLITER_DOWNLOAD_FILE') {
    (async () => {
      const stored = await chrome.storage.local.get({
        [HyliterAI.EXPORT_CONFIG_KEY]: HyliterAI.createDefaultExportConfig(),
      });
      const exportCfg = stored[HyliterAI.EXPORT_CONFIG_KEY] || HyliterAI.createDefaultExportConfig();
      const mimeType = message.mimeType || 'text/plain';
      const content = String(message.content || '');
      const finalPath = HyliterAI.buildDownloadFilename(exportCfg.subdir || '', message.filename || 'hyliter-export.txt');
      const dataUrl = `data:${mimeType};charset=utf-8,${encodeURIComponent(content)}`;

      const downloadId = await chrome.downloads.download({
        url: dataUrl,
        filename: finalPath,
        saveAs: !!exportCfg.saveAs,
        conflictAction: 'uniquify',
      });
      sendResponse({ ok: true, downloadId, filename: finalPath });
    })().catch((err) => sendResponse({ ok: false, error: err.message || String(err) }));
    return true;
  }

  return false;
});
