// Hyliter WebDAV 客户端模块（供 background.js 与 options.html 引入）
// 职责：实现标准 WebDAV 协议的连接测试、目录创建（MKCOL）、JSON 备份（PUT）与恢复（GET），
// 以及本地与云端数据的合并算法，并支持多语言错误提示。

(function (global) {
  'use strict';

  const DEFAULT_REMOTE_PATH = 'Hyliter/hyliter-backup.json';

  function tr(lang, key, params) {
    if (global.HyliterI18n && typeof global.HyliterI18n.t === 'function') {
      return global.HyliterI18n.t(lang, key, params);
    }
    return key;
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function normalizeBaseUrl(rawUrl, lang = 'zh-CN') {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) {
      throw new Error(tr(lang, 'errEmptyUrl'));
    }
    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch (e) {
      throw new Error(tr(lang, 'errInvalidUrl'));
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(tr(lang, 'errInvalidProtocol'));
    }
    return parsed.href.endsWith('/') ? parsed.href : parsed.href + '/';
  }

  function normalizeRemotePath(rawPath) {
    const cleaned = String(rawPath || DEFAULT_REMOTE_PATH)
      .trim()
      .replace(/\\/g, '/')
      .replace(/^\/+/, '')
      .replace(/\/+$/, '');
    if (!cleaned) return DEFAULT_REMOTE_PATH;
    return cleaned.endsWith('.json') ? cleaned : cleaned + '/hyliter-backup.json';
  }

  function encodePathSegments(relPath) {
    return relPath
      .split('/')
      .filter(Boolean)
      .map((seg) => encodeURIComponent(seg))
      .join('/');
  }

  function buildAuthHeaders(config, extra = {}) {
    const headers = { ...extra };
    const username = String(config.username || '');
    const password = String(config.password || '');
    if (username || password) {
      headers['Authorization'] = 'Basic ' + utf8ToBase64(`${username}:${password}`);
    }
    return headers;
  }

  function buildTargetUrl(config, lang = 'zh-CN') {
    const base = normalizeBaseUrl(config.url, lang);
    const relPath = normalizeRemotePath(config.remotePath);
    return {
      base,
      relPath,
      fileUrl: base + encodePathSegments(relPath),
    };
  }

  function describeHttpError(status, actionKey, lang = 'zh-CN') {
    const action = tr(lang, actionKey);
    if (status === 401) return tr(lang, 'errHttp401', { action });
    if (status === 403) return tr(lang, 'errHttp403', { action });
    if (status === 404) return tr(lang, 'errHttp404', { action });
    if (status === 409) return tr(lang, 'errHttp409', { action });
    return tr(lang, 'errHttpOther', { action, status });
  }

  async function testConnection(config, lang = 'zh-CN') {
    const { base } = buildTargetUrl(config, lang);
    let resp;
    try {
      resp = await fetch(base, {
        method: 'PROPFIND',
        headers: buildAuthHeaders(config, { Depth: '0' }),
      });
    } catch (err) {
      throw new Error(tr(lang, 'errConnect', { err: err.message || err }));
    }

    if (resp.status === 405 || resp.status === 501) {
      resp = await fetch(base, {
        method: 'OPTIONS',
        headers: buildAuthHeaders(config),
      });
    }

    if (resp.status >= 200 && resp.status < 300) {
      return { ok: true, message: tr(lang, 'testConnSuccess') };
    }
    throw new Error(describeHttpError(resp.status, 'actTest', lang));
  }

  async function ensureParentDirectories(config, lang = 'zh-CN') {
    const { base, relPath } = buildTargetUrl(config, lang);
    const segments = relPath.split('/').filter(Boolean);
    if (segments.length <= 1) return;

    let current = base;
    for (let i = 0; i < segments.length - 1; i++) {
      current += encodeURIComponent(segments[i]) + '/';
      let resp;
      try {
        resp = await fetch(current, {
          method: 'MKCOL',
          headers: buildAuthHeaders(config),
        });
      } catch (err) {
        throw new Error(tr(lang, 'errMkcol', { err: err.message || err }));
      }
      if (
        resp.status === 201 ||
        resp.status === 200 ||
        resp.status === 204 ||
        resp.status === 301 ||
        resp.status === 405
      ) {
        continue;
      }
      throw new Error(describeHttpError(resp.status, 'actMkcol', lang));
    }
  }

  async function uploadBackup(config, hyliterData, lang = 'zh-CN', extra = {}) {
    const { fileUrl, relPath } = buildTargetUrl(config, lang);
    await ensureParentDirectories(config, lang);

    const hasPrompts = extra && extra.promptsData && typeof extra.promptsData === 'object';
    const payload = {
      app: 'Hyliter',
      schemaVersion: hasPrompts ? 2 : 1,
      exportedAt: Date.now(),
      data: hyliterData,
    };
    if (hasPrompts) {
      payload.promptsData = extra.promptsData;
    }

    let resp;
    try {
      resp = await fetch(fileUrl, {
        method: 'PUT',
        headers: buildAuthHeaders(config, {
          'Content-Type': 'application/json; charset=utf-8',
        }),
        body: JSON.stringify(payload, null, 2),
      });
    } catch (err) {
      throw new Error(tr(lang, 'errUpload', { err: err.message || err }));
    }

    if (resp.status >= 200 && resp.status < 300) {
      return {
        ok: true,
        remotePath: relPath,
        exportedAt: payload.exportedAt,
      };
    }
    throw new Error(describeHttpError(resp.status, 'actUpload', lang));
  }

  async function downloadBackup(config, lang = 'zh-CN') {
    const { fileUrl, relPath } = buildTargetUrl(config, lang);
    let resp;
    try {
      resp = await fetch(fileUrl, {
        method: 'GET',
        headers: buildAuthHeaders(config, {
          Accept: 'application/json',
        }),
      });
    } catch (err) {
      throw new Error(tr(lang, 'errDownload', { err: err.message || err }));
    }

    if (!resp.ok) {
      throw new Error(describeHttpError(resp.status, 'actDownload', lang));
    }

    let parsed;
    try {
      parsed = await resp.json();
    } catch (err) {
      throw new Error(tr(lang, 'errInvalidJson'));
    }

    const data = extractHyliterData(parsed, lang);
    return {
      ok: true,
      remotePath: relPath,
      exportedAt: parsed.exportedAt || Date.now(),
      data,
      promptsData: extractPromptsData(parsed),
    };
  }

  function extractPromptsData(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const pd = raw.promptsData;
    if (!pd || typeof pd !== 'object' || !pd.prompts || typeof pd.prompts !== 'object') {
      return null;
    }
    return {
      activePromptId: pd.activePromptId,
      prompts: pd.prompts,
    };
  }

  function extractHyliterData(raw, lang = 'zh-CN') {
    if (!raw || typeof raw !== 'object') {
      throw new Error(tr(lang, 'errEmptyBackup'));
    }
    const candidate = raw.data && typeof raw.data === 'object' ? raw.data : raw;
    if (!candidate.pages || typeof candidate.pages !== 'object') {
      throw new Error(tr(lang, 'errMissingPages'));
    }
    return {
      version: candidate.version || 1,
      updatedAt: candidate.updatedAt || Date.now(),
      pages: candidate.pages,
    };
  }

  function mergeHyliterData(localData, remoteData) {
    const basePages = (localData && localData.pages) || {};
    const incomingPages = (remoteData && remoteData.pages) || {};
    const mergedPages = {};

    const allUrls = new Set([...Object.keys(basePages), ...Object.keys(incomingPages)]);
    for (const url of allUrls) {
      const localPage = basePages[url];
      const remotePage = incomingPages[url];

      if (!localPage) {
        mergedPages[url] = JSON.parse(JSON.stringify(remotePage));
        continue;
      }
      if (!remotePage) {
        mergedPages[url] = JSON.parse(JSON.stringify(localPage));
        continue;
      }

      const hlMap = new Map();
      (localPage.highlights || []).forEach((h) => {
        if (h && h.id) hlMap.set(h.id, { ...h });
      });
      (remotePage.highlights || []).forEach((h) => {
        if (!h || !h.id) return;
        const existing = hlMap.get(h.id);
        if (!existing || (h.updatedAt || 0) >= (existing.updatedAt || 0)) {
          hlMap.set(h.id, { ...h });
        }
      });

      const highlights = [...hlMap.values()].sort((a, b) => {
        const hasA = typeof a.order === 'number' && Number.isFinite(a.order);
        const hasB = typeof b.order === 'number' && Number.isFinite(b.order);
        if (hasA && hasB && a.order !== b.order) return a.order - b.order;
        if (hasA !== hasB) return hasA ? -1 : 1;
        return (a.createdAt || 0) - (b.createdAt || 0);
      });

      const localUpdated = localPage.updatedAt || 0;
      const remoteUpdated = remotePage.updatedAt || 0;
      const pageNote =
        remoteUpdated >= localUpdated
          ? (remotePage.pageNote ?? localPage.pageNote ?? '')
          : (localPage.pageNote ?? remotePage.pageNote ?? '');

      mergedPages[url] = {
        url,
        title: remoteUpdated >= localUpdated ? (remotePage.title || localPage.title || url) : (localPage.title || remotePage.title || url),
        updatedAt: Math.max(localUpdated, remoteUpdated, Date.now()),
        pageNote,
        highlights,
      };
    }

    return {
      version: 1,
      updatedAt: Date.now(),
      pages: mergedPages,
    };
  }

  global.HyliterWebDAV = {
    DEFAULT_REMOTE_PATH,
    normalizeBaseUrl,
    normalizeRemotePath,
    testConnection,
    uploadBackup,
    downloadBackup,
    extractHyliterData,
    extractPromptsData,
    mergeHyliterData,
  };
})(typeof self !== 'undefined' ? self : globalThis);
