(() => {
  'use strict';

  const DATA_KEY = 'hyliterData';
  const WEBDAV_KEY = 'hyliterWebdavConfig';
  const LANG_KEY = HyliterI18n.LANG_KEY;

  const $ = (id) => document.getElementById(id);

  const els = {
    statusBanner: $('statusBanner'),
    statPages: $('statPages'),
    statHighlights: $('statHighlights'),
    statNotes: $('statNotes'),
    languageSelect: $('languageSelect'),
    webdavForm: $('webdavForm'),
    davUrl: $('davUrl'),
    davUser: $('davUser'),
    davPass: $('davPass'),
    davPath: $('davPath'),
    togglePassBtn: $('togglePassBtn'),
    saveConfigBtn: $('saveConfigBtn'),
    testConnBtn: $('testConnBtn'),
    syncMeta: $('syncMeta'),
    restoreStrategy: $('restoreStrategy'),
    backupBtn: $('backupBtn'),
    restoreBtn: $('restoreBtn'),
    exportJsonBtn: $('exportJsonBtn'),
    importJsonBtn: $('importJsonBtn'),
    importFileInput: $('importFileInput'),
    clearAllBtn: $('clearAllBtn'),
  };

  let currentLang = HyliterI18n.DEFAULT_LANG;
  let cachedConfig = {};
  let bannerTimer = null;

  function t(key, params) {
    return HyliterI18n.t(currentLang, key, params);
  }

  function applyTranslations() {
    document.documentElement.lang = currentLang;
    document.title = t('optionsDocTitle');

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n;
      if (key) el.textContent = t(key);
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.dataset.i18nPlaceholder;
      if (key) el.setAttribute('placeholder', t(key));
    });

    const isHidden = els.davPass.type === 'password';
    els.togglePassBtn.textContent = isHidden ? t('togglePassShow') : t('togglePassHide');
    els.languageSelect.value = currentLang;
    renderSyncMeta(cachedConfig);
  }

  function showStatus(message, type = 'success') {
    clearTimeout(bannerTimer);
    els.statusBanner.textContent = message;
    els.statusBanner.className = `status-banner ${type}`;
    bannerTimer = setTimeout(() => {
      els.statusBanner.classList.add('hidden');
    }, 6000);
  }

  function formatTime(ts) {
    if (!ts) return '';
    try {
      return new Date(ts).toLocaleString(currentLang);
    } catch (e) {
      return '';
    }
  }

  function readFormConfig() {
    return {
      url: els.davUrl.value.trim(),
      username: els.davUser.value.trim(),
      password: els.davPass.value,
      remotePath: els.davPath.value.trim() || HyliterWebDAV.DEFAULT_REMOTE_PATH,
    };
  }

  function setBusy(busy) {
    [
      els.saveConfigBtn,
      els.testConnBtn,
      els.backupBtn,
      els.restoreBtn,
      els.exportJsonBtn,
      els.importJsonBtn,
      els.clearAllBtn,
    ].forEach((btn) => {
      btn.disabled = busy;
    });
  }

  async function refreshStats() {
    const res = await chrome.storage.local.get({ [DATA_KEY]: null });
    const data = res[DATA_KEY];
    const pages = (data && data.pages) || {};
    const pageList = Object.values(pages);
    let hlCount = 0;
    let noteCount = 0;

    pageList.forEach((p) => {
      const hls = p.highlights || [];
      hlCount += hls.length;
      hls.forEach((h) => {
        if (h.note && h.note.trim()) noteCount += 1;
      });
      if (p.pageNote && p.pageNote.trim()) noteCount += 1;
    });

    els.statPages.textContent = String(pageList.length);
    els.statHighlights.textContent = String(hlCount);
    els.statNotes.textContent = String(noteCount);
  }

  async function loadConfig() {
    const res = await chrome.storage.local.get({
      [LANG_KEY]: HyliterI18n.DEFAULT_LANG,
      [WEBDAV_KEY]: {
        url: '',
        username: '',
        password: '',
        remotePath: HyliterWebDAV.DEFAULT_REMOTE_PATH,
        lastBackupAt: null,
        lastRestoreAt: null,
      },
    });
    currentLang = HyliterI18n.normalizeLang(res[LANG_KEY]);
    const cfg = res[WEBDAV_KEY];
    cachedConfig = cfg;
    els.davUrl.value = cfg.url || '';
    els.davUser.value = cfg.username || '';
    els.davPass.value = cfg.password || '';
    els.davPath.value = cfg.remotePath || HyliterWebDAV.DEFAULT_REMOTE_PATH;
    applyTranslations();
  }

  function renderSyncMeta(cfg) {
    if (!cfg || (!cfg.lastBackupAt && !cfg.lastRestoreAt)) {
      els.syncMeta.textContent = t('syncMetaNever');
      return;
    }
    const parts = [];
    if (cfg.lastBackupAt) parts.push(t('syncMetaLastBackup', { time: formatTime(cfg.lastBackupAt) }));
    if (cfg.lastRestoreAt) parts.push(t('syncMetaLastRestore', { time: formatTime(cfg.lastRestoreAt) }));
    els.syncMeta.textContent = parts.join(' | ');
  }

  async function saveConfig() {
    const formCfg = readFormConfig();
    if (formCfg.url) {
      HyliterWebDAV.normalizeBaseUrl(formCfg.url, currentLang);
    }
    formCfg.remotePath = HyliterWebDAV.normalizeRemotePath(formCfg.remotePath);
    els.davPath.value = formCfg.remotePath;

    const existing = (await chrome.storage.local.get({ [WEBDAV_KEY]: {} }))[WEBDAV_KEY];
    const next = {
      ...existing,
      ...formCfg,
    };
    await chrome.storage.local.set({ [WEBDAV_KEY]: next });
    cachedConfig = next;
    renderSyncMeta(next);
    return next;
  }

  els.languageSelect.addEventListener('change', async () => {
    currentLang = HyliterI18n.normalizeLang(els.languageSelect.value);
    await chrome.storage.local.set({ [LANG_KEY]: currentLang });
    applyTranslations();
    showStatus(t('langSavedStatus'), 'success');
  });

  els.togglePassBtn.addEventListener('click', () => {
    const isPassword = els.davPass.type === 'password';
    els.davPass.type = isPassword ? 'text' : 'password';
    els.togglePassBtn.textContent = isPassword ? t('togglePassHide') : t('togglePassShow');
  });

  els.webdavForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await saveConfig();
      showStatus(t('statusConfigSaved'), 'success');
    } catch (err) {
      showStatus(err.message || String(err), 'error');
    }
  });

  els.testConnBtn.addEventListener('click', async () => {
    setBusy(true);
    try {
      const cfg = await saveConfig();
      const res = await chrome.runtime.sendMessage({
        type: 'HYLITER_WEBDAV_TEST',
        config: cfg,
      });
      if (res && res.ok) {
        showStatus(res.message || t('testConnSuccess'), 'success');
      } else {
        showStatus((res && res.error) || t('statusTestFail'), 'error');
      }
    } catch (err) {
      showStatus(err.message || String(err), 'error');
    } finally {
      setBusy(false);
    }
  });

  els.backupBtn.addEventListener('click', async () => {
    setBusy(true);
    try {
      const cfg = await saveConfig();
      const res = await chrome.runtime.sendMessage({
        type: 'HYLITER_WEBDAV_BACKUP',
        config: cfg,
      });
      if (res && res.ok) {
        showStatus(t('statusBackupOk', { path: res.remotePath }), 'success');
        await loadConfig();
      } else {
        showStatus((res && res.error) || t('statusBackupFail'), 'error');
      }
    } catch (err) {
      showStatus(err.message || String(err), 'error');
    } finally {
      setBusy(false);
    }
  });

  els.restoreBtn.addEventListener('click', async () => {
    const strategy = els.restoreStrategy.value;
    if (strategy === 'overwrite' && !window.confirm(t('confirmOverwriteRemote'))) {
      return;
    }
    setBusy(true);
    try {
      const cfg = await saveConfig();
      const res = await chrome.runtime.sendMessage({
        type: 'HYLITER_WEBDAV_RESTORE',
        config: cfg,
        strategy,
      });
      if (res && res.ok) {
        const modeText = strategy === 'overwrite' ? t('modeOverwrite') : t('modeMerge');
        showStatus(t('statusRestoreOk', { mode: modeText, count: res.pageCount }), 'success');
        await Promise.all([loadConfig(), refreshStats()]);
      } else {
        showStatus((res && res.error) || t('statusRestoreFail'), 'error');
      }
    } catch (err) {
      showStatus(err.message || String(err), 'error');
    } finally {
      setBusy(false);
    }
  });

  els.exportJsonBtn.addEventListener('click', async () => {
    const res = await chrome.storage.local.get({ [DATA_KEY]: { version: 1, updatedAt: Date.now(), pages: {} } });
    const payload = {
      app: 'Hyliter',
      schemaVersion: 1,
      exportedAt: Date.now(),
      data: res[DATA_KEY],
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `hyliter-backup-${dateStr}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showStatus(t('statusExportOk'), 'success');
  });

  els.importJsonBtn.addEventListener('click', () => {
    els.importFileInput.value = '';
    els.importFileInput.click();
  });

  els.importFileInput.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const imported = HyliterWebDAV.extractHyliterData(parsed, currentLang);
      const strategy = els.restoreStrategy.value;

      let nextData;
      if (strategy === 'overwrite') {
        if (!window.confirm(t('confirmOverwriteImport'))) return;
        nextData = imported;
      } else {
        const local = (await chrome.storage.local.get({ [DATA_KEY]: { version: 1, updatedAt: Date.now(), pages: {} } }))[DATA_KEY];
        nextData = HyliterWebDAV.mergeHyliterData(local, imported);
      }

      await chrome.storage.local.set({ [DATA_KEY]: nextData });
      await refreshStats();
      showStatus(t('statusImportOk', { count: Object.keys(nextData.pages || {}).length }), 'success');
    } catch (err) {
      showStatus(t('statusImportFail', { err: err.message || err }), 'error');
    }
  });

  els.clearAllBtn.addEventListener('click', async () => {
    if (!window.confirm(t('confirmClearAll'))) {
      return;
    }
    await chrome.storage.local.set({
      [DATA_KEY]: { version: 1, updatedAt: Date.now(), pages: {} },
    });
    await refreshStats();
    showStatus(t('statusClearAllOk'), 'success');
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[DATA_KEY]) refreshStats();
    if (changes[WEBDAV_KEY]) {
      cachedConfig = changes[WEBDAV_KEY].newValue || {};
      renderSyncMeta(cachedConfig);
    }
    if (changes[LANG_KEY]) {
      currentLang = HyliterI18n.normalizeLang(changes[LANG_KEY].newValue);
      applyTranslations();
    }
  });

  loadConfig();
  refreshStats();
})();
