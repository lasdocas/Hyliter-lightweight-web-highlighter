(() => {
  'use strict';

  const DATA_KEY = 'hyliterData';
  const WEBDAV_KEY = 'hyliterWebdavConfig';
  const AI_CONFIG_KEY = HyliterAI.AI_CONFIG_KEY;
  const EXPORT_CONFIG_KEY = HyliterAI.EXPORT_CONFIG_KEY;
  const LANG_KEY = HyliterI18n.LANG_KEY;
  const OPTIONS_THEME_KEY = 'hyliterOptionsTheme';
  const EXT_TOOLS_KEY = 'hyliterExtToolsConfig';
  const DEFAULT_EXT_TOOLS = {
    enabled: false,
  };

  const $ = (id) => document.getElementById(id);

  const els = {
    statusBanner: $('statusBanner'),
    statPages: $('statPages'),
    statHighlights: $('statHighlights'),
    statNotes: $('statNotes'),
    languageSelect: $('languageSelect'),
    langCodeBadge: $('langCodeBadge'),
    themeToggleBtn: $('themeToggleBtn'),
    themeToggleLabel: $('themeToggleLabel'),
    aiForm: $('aiForm'),
    aiProvider: $('aiProvider'),
    aiCustomNameField: $('aiCustomNameField'),
    aiCustomName: $('aiCustomName'),
    aiBaseUrl: $('aiBaseUrl'),
    aiApiKey: $('aiApiKey'),
    toggleAiKeyBtn: $('toggleAiKeyBtn'),
    clearAiKeyBtn: $('clearAiKeyBtn'),
    toggleUserBtn: $('toggleUserBtn'),
    aiModelId: $('aiModelId'),
    aiPromptSlot: $('aiPromptSlot'),
    aiPromptName: $('aiPromptName'),
    renameAiPromptBtn: $('renameAiPromptBtn'),
    aiPrompt: $('aiPrompt'),
    resetAiPromptBtn: $('resetAiPromptBtn'),
    saveAiBtn: $('saveAiBtn'),
    testAiBtn: $('testAiBtn'),
    exportPathForm: $('exportPathForm'),
    exportSubdir: $('exportSubdir'),
    exportSaveAs: $('exportSaveAs'),
    saveExportPathBtn: $('saveExportPathBtn'),
    extToolsEnabled: $('extToolsEnabled'),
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
  let currentTheme = 'dark';
  let cachedConfig = {};
  let cachedAiConfig = HyliterAI.createDefaultAiConfig();
  let cachedExportConfig = HyliterAI.createDefaultExportConfig();
  let cachedExtToolsConfig = { ...DEFAULT_EXT_TOOLS };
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

    syncAllEyeButtons();
    syncPromptRenameBtn();
    els.languageSelect.value = currentLang;
    if (els.langCodeBadge) {
      const codeMap = { 'zh-CN': 'ZH', en: 'EN', es: 'ES' };
      els.langCodeBadge.textContent = codeMap[currentLang] || 'ZH';
    }
    applyTheme(currentTheme);
    refreshCustomProviderLabels();
    refreshPromptSlotLabels();
    renderSyncMeta(cachedConfig);
  }

  function applyTheme(theme) {
    currentTheme = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', currentTheme);
    if (els.themeToggleLabel) {
      els.themeToggleLabel.textContent = currentTheme === 'dark' ? t('themeModeDark') : t('themeModeLight');
    }
  }

  function showStatus(message, type = 'success') {
    clearTimeout(bannerTimer);
    els.statusBanner.textContent = message;
    els.statusBanner.title = message;
    els.statusBanner.className = `status-banner ${type}`;
    bannerTimer = setTimeout(() => {
      els.statusBanner.classList.add('hidden');
    }, 6000);
  }

  const EYE_OPEN_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
  const EYE_CLOSED_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';

  function syncEyeButton(btn, input) {
    if (!btn || !input) return;
    const isHidden = input.type === 'password';
    const label = isHidden ? t('togglePassShow') : t('togglePassHide');
    btn.innerHTML = isHidden ? EYE_CLOSED_SVG : EYE_OPEN_SVG;
    btn.title = label;
    btn.setAttribute('aria-label', label);
  }

  function syncAllEyeButtons() {
    syncEyeButton(els.toggleUserBtn, els.davUser);
    syncEyeButton(els.togglePassBtn, els.davPass);
    syncEyeButton(els.toggleAiKeyBtn, els.aiApiKey);
  }

  function bindEyeToggle(btn, input) {
    if (!btn || !input) return;
    btn.addEventListener('click', () => {
      input.type = input.type === 'password' ? 'text' : 'password';
      syncEyeButton(btn, input);
    });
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
      els.saveAiBtn,
      els.testAiBtn,
      els.saveExportPathBtn,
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

  function refreshCustomProviderLabels() {
    HyliterAI.CUSTOM_PROVIDER_KEYS.forEach((key, idx) => {
      const opt = els.aiProvider.querySelector(`option[value="${key}"]`);
      if (!opt) return;
      const customName = cachedAiConfig?.providers?.[key]?.name?.trim();
      opt.textContent = customName || t(`aiCustom${idx + 1}`);
    });
  }

  function renderAiProviderFields(providerKey) {
    const provCfg = HyliterAI.getProviderConfig(cachedAiConfig, providerKey);
    const isCustom = HyliterAI.isCustomProvider(providerKey);
    els.aiCustomNameField.classList.toggle('hidden', !isCustom);
    els.aiCustomName.value = isCustom ? (provCfg.name || '') : '';
    els.aiBaseUrl.value = provCfg.baseUrl || '';
    els.aiApiKey.value = provCfg.apiKey || '';
    els.aiModelId.value = provCfg.modelId || '';
  }

  function readCurrentAiProviderFromForm() {
    const providerKey = els.aiProvider.value || 'gemini';
    const base = HyliterAI.PROVIDER_DEFAULTS[providerKey] || HyliterAI.PROVIDER_DEFAULTS.gemini;
    return {
      providerKey,
      config: {
        name: HyliterAI.isCustomProvider(providerKey) ? els.aiCustomName.value.trim() : base.name,
        baseUrl: els.aiBaseUrl.value.trim() || base.baseUrl,
        apiKey: els.aiApiKey.value.trim(),
        modelId: els.aiModelId.value.trim() || base.modelId,
      },
    };
  }

  function getPromptSlotLabel(slotKey, idx) {
    const slot = cachedAiConfig?.prompts?.[slotKey];
    const customName = slot && slot.name ? slot.name.trim() : '';
    return customName || t(`aiPromptSlot${idx + 1}`);
  }

  function refreshPromptSlotLabels() {
    if (!els.aiPromptSlot) return;
    HyliterAI.PROMPT_SLOT_KEYS.forEach((key, idx) => {
      const opt = els.aiPromptSlot.querySelector(`option[value="${key}"]`);
      if (opt) opt.textContent = getPromptSlotLabel(key, idx);
    });
  }

  const PENCIL_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 20h9"></path>' +
    '<path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"></path>' +
    '</svg>';
  const CHECK_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polyline points="20 6 9 17 4 12"></polyline>' +
    '</svg>';
  let isRenamingPrompt = false;

  function syncPromptRenameBtn() {
    if (!els.renameAiPromptBtn) return;
    els.renameAiPromptBtn.innerHTML = isRenamingPrompt ? CHECK_ICON_SVG : PENCIL_ICON_SVG;
    const label = isRenamingPrompt ? t('aiPromptRenameConfirm') : t('aiPromptRenameBtn');
    els.renameAiPromptBtn.setAttribute('aria-label', label);
    els.renameAiPromptBtn.setAttribute('title', label);
  }

  function enterPromptRenameMode() {
    if (!els.aiPromptSlot || !els.aiPromptName) return;
    isRenamingPrompt = true;
    els.aiPromptSlot.classList.add('hidden');
    els.aiPromptName.classList.remove('hidden');
    syncPromptRenameBtn();
    els.aiPromptName.focus();
    els.aiPromptName.select();
  }

  async function exitPromptRenameMode(commit = true) {
    if (!isRenamingPrompt) return;
    isRenamingPrompt = false;
    const activeKey = HyliterAI.PROMPT_SLOT_KEYS.includes(els.aiPromptSlot.value)
      ? els.aiPromptSlot.value
      : 'prompt_1';
    if (commit) {
      stashCurrentPromptSlot();
      refreshPromptSlotLabels();
      try {
        await chrome.storage.local.set({ [AI_CONFIG_KEY]: cachedAiConfig });
      } catch (e) {
        /* ignore storage error during inline rename */
      }
    } else {
      const slot = (cachedAiConfig.prompts && cachedAiConfig.prompts[activeKey]) || { name: '' };
      els.aiPromptName.value = slot.name || '';
    }
    els.aiPromptName.classList.add('hidden');
    els.aiPromptSlot.classList.remove('hidden');
    syncPromptRenameBtn();
  }

  function renderPromptSlotFields(slotKey) {
    if (isRenamingPrompt) {
      isRenamingPrompt = false;
      if (els.aiPromptName) els.aiPromptName.classList.add('hidden');
      if (els.aiPromptSlot) els.aiPromptSlot.classList.remove('hidden');
      syncPromptRenameBtn();
    }
    const key = HyliterAI.PROMPT_SLOT_KEYS.includes(slotKey) ? slotKey : 'prompt_1';
    const slot = (cachedAiConfig.prompts && cachedAiConfig.prompts[key]) || { name: '', content: '' };
    els.aiPromptSlot.value = key;
    els.aiPromptName.value = slot.name || '';
    const displayContent = HyliterAI.isDefaultPrompt(slot.content)
      ? HyliterAI.getDefaultPrompt(currentLang)
      : (slot.content || '');
    els.aiPrompt.value = displayContent;
  }

  function stashCurrentPromptSlot() {
    const prevKey = HyliterAI.PROMPT_SLOT_KEYS.includes(cachedAiConfig.activePromptId)
      ? cachedAiConfig.activePromptId
      : 'prompt_1';
    cachedAiConfig.prompts = {
      ...(cachedAiConfig.prompts || HyliterAI.createDefaultPrompts()),
      [prevKey]: {
        name: els.aiPromptName.value.trim(),
        content: els.aiPrompt.value,
      },
    };
  }

  async function saveAiConfig() {
    const { providerKey, config } = readCurrentAiProviderFromForm();
    const slotKey = HyliterAI.PROMPT_SLOT_KEYS.includes(els.aiPromptSlot.value)
      ? els.aiPromptSlot.value
      : 'prompt_1';
    const promptName = els.aiPromptName.value.trim();
    const promptContent = els.aiPrompt.value;
    const nextPrompts = {
      ...(cachedAiConfig.prompts || HyliterAI.createDefaultPrompts()),
      [slotKey]: {
        name: promptName,
        content: promptContent,
      },
    };
    const effectivePrompt = promptContent.trim() || HyliterAI.getDefaultPrompt(currentLang);
    const nextAi = {
      activeProvider: providerKey,
      activePromptId: slotKey,
      prompt: effectivePrompt,
      prompts: nextPrompts,
      providers: {
        ...(cachedAiConfig.providers || {}),
        [providerKey]: config,
      },
    };
    await chrome.storage.local.set({ [AI_CONFIG_KEY]: nextAi });
    cachedAiConfig = nextAi;
    refreshCustomProviderLabels();
    refreshPromptSlotLabels();
    return { providerKey, config, full: nextAi };
  }

  function normalizeExtToolsConfig(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
      enabled: !!src.enabled,
    };
  }

  function renderExtToolsUI() {
    if (!els.extToolsEnabled) return;
    els.extToolsEnabled.checked = !!cachedExtToolsConfig.enabled;
  }

  async function persistExtToolsConfig(showToast = true) {
    const next = normalizeExtToolsConfig(cachedExtToolsConfig);
    cachedExtToolsConfig = next;
    await chrome.storage.local.set({ [EXT_TOOLS_KEY]: next });
    if (showToast) {
      showStatus(t('extToolsSaved'), 'success');
    }
  }

  async function loadConfig() {
    const res = await chrome.storage.local.get({
      [LANG_KEY]: HyliterI18n.DEFAULT_LANG,
      [OPTIONS_THEME_KEY]: 'dark',
      [AI_CONFIG_KEY]: HyliterAI.createDefaultAiConfig(),
      [EXPORT_CONFIG_KEY]: HyliterAI.createDefaultExportConfig(),
      [EXT_TOOLS_KEY]: DEFAULT_EXT_TOOLS,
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
    currentTheme = res[OPTIONS_THEME_KEY] === 'light' ? 'light' : 'dark';

    cachedAiConfig = HyliterAI.normalizeAiConfig(res[AI_CONFIG_KEY]);
    els.aiProvider.value = cachedAiConfig.activeProvider;
    renderAiProviderFields(els.aiProvider.value);
    renderPromptSlotFields(cachedAiConfig.activePromptId);

    const expCfg = res[EXPORT_CONFIG_KEY] || HyliterAI.createDefaultExportConfig();
    cachedExportConfig = {
      subdir: HyliterAI.normalizeExportSubdir(expCfg.subdir || ''),
      saveAs: !!expCfg.saveAs,
    };
    els.exportSubdir.value = cachedExportConfig.subdir;
    els.exportSaveAs.checked = cachedExportConfig.saveAs;

    cachedExtToolsConfig = normalizeExtToolsConfig(res[EXT_TOOLS_KEY]);
    renderExtToolsUI();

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
    if (els.aiPrompt && HyliterAI.isDefaultPrompt(els.aiPrompt.value)) {
      const localizedDefault = HyliterAI.getDefaultPrompt(currentLang);
      els.aiPrompt.value = localizedDefault;
      if (cachedAiConfig && cachedAiConfig.prompts) {
        let changed = false;
        HyliterAI.PROMPT_SLOT_KEYS.forEach((k) => {
          const s = cachedAiConfig.prompts[k];
          if (s && HyliterAI.isDefaultPrompt(s.content)) {
            s.content = localizedDefault;
            changed = true;
          }
        });
        if (HyliterAI.isDefaultPrompt(cachedAiConfig.prompt)) {
          cachedAiConfig.prompt = localizedDefault;
          changed = true;
        }
        if (changed) {
          await chrome.storage.local.set({ [AI_CONFIG_KEY]: cachedAiConfig });
        }
      }
    }
    showStatus(t('langSavedStatus'), 'success');
  });

  if (els.themeToggleBtn) {
    els.themeToggleBtn.addEventListener('click', async () => {
      const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
      applyTheme(nextTheme);
      await chrome.storage.local.set({ [OPTIONS_THEME_KEY]: nextTheme });
    });
  }

  els.aiProvider.addEventListener('change', () => {
    renderAiProviderFields(els.aiProvider.value);
  });

  els.aiPromptSlot.addEventListener('change', async () => {
    stashCurrentPromptSlot();
    const nextKey = HyliterAI.PROMPT_SLOT_KEYS.includes(els.aiPromptSlot.value)
      ? els.aiPromptSlot.value
      : 'prompt_1';
    cachedAiConfig.activePromptId = nextKey;
    renderPromptSlotFields(nextKey);
    const activeSlot = cachedAiConfig.prompts[nextKey] || { name: '', content: '' };
    cachedAiConfig.prompt = (activeSlot.content && activeSlot.content.trim())
      ? activeSlot.content
      : HyliterAI.getDefaultPrompt(currentLang);
    await chrome.storage.local.set({ [AI_CONFIG_KEY]: cachedAiConfig });
    refreshPromptSlotLabels();
    const idx = HyliterAI.PROMPT_SLOT_KEYS.indexOf(nextKey);
    showStatus(t('aiPromptSwitched', { name: getPromptSlotLabel(nextKey, idx >= 0 ? idx : 0) }), 'success');
  });

  if (els.renameAiPromptBtn) {
    els.renameAiPromptBtn.addEventListener('mousedown', (e) => {
      if (isRenamingPrompt) e.preventDefault();
    });
    els.renameAiPromptBtn.addEventListener('click', () => {
      if (isRenamingPrompt) exitPromptRenameMode(true);
      else enterPromptRenameMode();
    });
  }

  if (els.aiPromptName) {
    els.aiPromptName.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        exitPromptRenameMode(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        exitPromptRenameMode(false);
      }
    });
    els.aiPromptName.addEventListener('blur', () => {
      if (isRenamingPrompt) exitPromptRenameMode(true);
    });
  }

  bindEyeToggle(els.toggleUserBtn, els.davUser);
  bindEyeToggle(els.togglePassBtn, els.davPass);
  bindEyeToggle(els.toggleAiKeyBtn, els.aiApiKey);

  els.clearAiKeyBtn.addEventListener('click', async () => {
    els.aiApiKey.value = '';
    await saveAiConfig();
    showStatus(t('aiStatusKeyCleared'), 'success');
  });

  els.resetAiPromptBtn.addEventListener('click', () => {
    els.aiPrompt.value = HyliterAI.getDefaultPrompt(currentLang);
    showStatus(t('aiStatusPromptReset'), 'success');
  });

  els.aiForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await saveAiConfig();
      showStatus(t('aiStatusSaved'), 'success');
    } catch (err) {
      showStatus(err.message || String(err), 'error');
    }
  });

  els.testAiBtn.addEventListener('click', async () => {
    setBusy(true);
    try {
      const { providerKey, config } = await saveAiConfig();
      const res = await chrome.runtime.sendMessage({
        type: 'HYLITER_AI_TEST',
        provider: providerKey,
        config,
      });
      if (res && res.ok) {
        showStatus(t('aiStatusTestOk'), 'success');
      } else {
        showStatus(t('aiStatusTestFail', { err: (res && res.error) || 'Unknown error' }), 'error');
      }
    } catch (err) {
      showStatus(t('aiStatusTestFail', { err: err.message || String(err) }), 'error');
    } finally {
      setBusy(false);
    }
  });

  if (els.extToolsEnabled) {
    els.extToolsEnabled.addEventListener('change', async () => {
      cachedExtToolsConfig = { enabled: !!els.extToolsEnabled.checked };
      renderExtToolsUI();
      await persistExtToolsConfig(true);
    });
  }

  els.exportPathForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const subdir = HyliterAI.normalizeExportSubdir(els.exportSubdir.value);
    const saveAs = !!els.exportSaveAs.checked;
    els.exportSubdir.value = subdir;
    const nextExp = { subdir, saveAs };
    await chrome.storage.local.set({ [EXPORT_CONFIG_KEY]: nextExp });
    cachedExportConfig = nextExp;
    showStatus(t('exportPathSaved'), 'success');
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
    const res = await chrome.storage.local.get({
      [DATA_KEY]: { version: 1, updatedAt: Date.now(), pages: {} },
      [AI_CONFIG_KEY]: HyliterAI.createDefaultAiConfig(),
    });
    const aiCfg = HyliterAI.normalizeAiConfig(res[AI_CONFIG_KEY]);
    const payload = {
      app: 'Hyliter',
      schemaVersion: 2,
      exportedAt: Date.now(),
      data: res[DATA_KEY],
      promptsData: {
        activePromptId: aiCfg.activePromptId,
        prompts: aiCfg.prompts,
      },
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

      const updates = { [DATA_KEY]: nextData };

      if (parsed && parsed.promptsData && typeof parsed.promptsData.prompts === 'object') {
        const curAiRaw = (await chrome.storage.local.get({ [AI_CONFIG_KEY]: HyliterAI.createDefaultAiConfig() }))[AI_CONFIG_KEY];
        const curAi = HyliterAI.normalizeAiConfig(curAiRaw);
        const impPrompts = parsed.promptsData.prompts;
        const mergedPrompts = {};
        HyliterAI.PROMPT_SLOT_KEYS.forEach((key) => {
          const impSlot = impPrompts[key];
          const curSlot = curAi.prompts[key] || { name: '', content: '' };
          if (strategy === 'overwrite') {
            mergedPrompts[key] = {
              name: impSlot && typeof impSlot === 'object' ? String(impSlot.name || '') : '',
              content: impSlot && typeof impSlot === 'object' ? String(impSlot.content || '') : '',
            };
          } else {
            const hasImp = impSlot && typeof impSlot === 'object' && (String(impSlot.content || '').trim() || String(impSlot.name || '').trim());
            mergedPrompts[key] = hasImp
              ? { name: String(impSlot.name || ''), content: String(impSlot.content || '') }
              : { ...curSlot };
          }
        });
        const nextActivePromptId = HyliterAI.PROMPT_SLOT_KEYS.includes(parsed.promptsData.activePromptId)
          ? parsed.promptsData.activePromptId
          : curAi.activePromptId;
        const activeSlotContent = (mergedPrompts[nextActivePromptId] && mergedPrompts[nextActivePromptId].content) || '';
        const nextAi = {
          ...curAi,
          activePromptId: nextActivePromptId,
          prompt: activeSlotContent.trim() ? activeSlotContent : HyliterAI.getDefaultPrompt(currentLang),
          prompts: mergedPrompts,
        };
        updates[AI_CONFIG_KEY] = nextAi;
        cachedAiConfig = nextAi;
        renderPromptSlotFields(nextAi.activePromptId);
        refreshPromptSlotLabels();
      }

      await chrome.storage.local.set(updates);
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
    if (changes[OPTIONS_THEME_KEY]) {
      applyTheme(changes[OPTIONS_THEME_KEY].newValue);
    }
    if (changes[EXT_TOOLS_KEY]) {
      cachedExtToolsConfig = normalizeExtToolsConfig(changes[EXT_TOOLS_KEY].newValue);
      renderExtToolsUI();
    }
  });

  loadConfig();
  refreshStats();
})();
