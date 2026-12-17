(() => {
  'use strict';

  // 浅色模式配色（网页为浅色模式时使用）—— 7 个色相区分度较高的颜色，
  // 同时与键盘快捷键 1~7 一一对应
  const LIGHT_COLORS = ['#FFD9E3', '#FFE0C7', '#FFF2B8', '#E3F2C1', '#C8F0DE', '#CDE8F5', '#E5D9F2'];
  // 深色模式配色（网页为深色模式时使用），顺序与上面一一对应，同一下标即同一色相的深浅两版
  const DARK_COLORS  = ['#7A3C52', '#7A5638', '#6E5A20', '#556429', '#276B4E', '#2A5C74', '#5B4478'];

  const HL_CLASS = 'twh-highlight-mark';
  const SIDEBAR_HOST_ID = 'hyliter-sidebar-host';
  const GAP = 8; // 面板与选区之间的间距，避免遮挡文本

  const ENABLED_KEY = 'hyliterEnabled';
  const TEMP_ONLY_KEY = 'hyliterTempOnly';
  const DATA_KEY = 'hyliterData';
  const LAST_COLOR_KEY = 'hyliterLastColorIndex';
  const SIDEBAR_THEME_KEY = 'hyliterSidebarTheme';
  const EXT_TOOLS_KEY = 'hyliterExtToolsConfig';
  const EXPORT_FILTER_KEY = 'hyliterExportFilter';
  const DEFAULT_EXT_TOOLS = {
    enabled: false,
  };
  let extToolsConfig = { ...DEFAULT_EXT_TOOLS };
  let exportFilterState = {
    disabledColors: [],
    disableUnderline: false,
    disableWavy: false,
  };

  function normalizeExtToolsConfig(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
      enabled: !!src.enabled,
    };
  }

  function normalizeExportFilter(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const disabled = Array.isArray(src.disabledColors)
      ? [...new Set(src.disabledColors.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < LIGHT_COLORS.length))]
      : [];
    return {
      disabledColors: disabled,
      disableUnderline: !!src.disableUnderline,
      disableWavy: !!src.disableWavy,
    };
  }

  let isWritingExportFilter = false;
  function persistExportFilter() {
    isWritingExportFilter = true;
    chrome.storage.local.set({ [EXPORT_FILTER_KEY]: exportFilterState })
      .catch(() => {})
      .finally(() => {
        setTimeout(() => { isWritingExportFilter = false; }, 120);
      });
  }

  function getMarkType(record) {
    if (record && (record.markType === 'underline' || record.markType === 'wavy')) {
      return record.markType;
    }
    return 'highlight';
  }

  function getLineColorForMode(usedMode) {
    return usedMode === 'dark' ? '#FFFFFF' : '#000000';
  }

  function getColorIndexForHighlight(h) {
    if (!h) return -1;
    const lc = String(h.lightColor || '').toUpperCase();
    if (lc) {
      const idx = LIGHT_COLORS.findIndex((c) => c.toUpperCase() === lc);
      if (idx >= 0) return idx;
    }
    const dc = String(h.darkColor || '').toUpperCase();
    if (dc) {
      const idx = DARK_COLORS.findIndex((c) => c.toUpperCase() === dc);
      if (idx >= 0) return idx;
    }
    return -1;
  }

  function isHighlightAllowedForExport(h) {
    const mt = getMarkType(h);
    if (mt === 'underline') {
      return !(extToolsConfig.enabled && exportFilterState.disableUnderline);
    }
    if (mt === 'wavy') {
      return !(extToolsConfig.enabled && exportFilterState.disableWavy);
    }
    const idx = getColorIndexForHighlight(h);
    if (idx >= 0 && exportFilterState.disabledColors.includes(idx)) {
      return false;
    }
    return true;
  }
  const LANG_KEY = (typeof HyliterI18n !== 'undefined' && HyliterI18n.LANG_KEY) || 'hyliterLanguage';
  let currentLang = (typeof HyliterI18n !== 'undefined' && HyliterI18n.DEFAULT_LANG) || 'zh-CN';

  function t(key, params) {
    if (typeof HyliterI18n !== 'undefined' && typeof HyliterI18n.t === 'function') {
      return HyliterI18n.t(currentLang, key, params);
    }
    return key;
  }

  /* ============ 笔记富文本安全处理（仅允许加粗/斜体/下划线/换行） ============ */

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function hasAllowedNoteTags(str) {
    return /<\/?(b|strong|i|em|u|s|strike|del|ins|mark|br|div|p)(\s[^>]*)?>/i.test(String(str || ''));
  }

  function sanitizeNoteHtml(raw) {
    const input = String(raw || '');
    if (!input.trim()) return '';
    if (!hasAllowedNoteTags(input)) {
      return escapeHtml(input).replace(/\r?\n/g, '<br>');
    }
    const tpl = document.createElement('template');
    tpl.innerHTML = input;

    const serializeChildren = (childNodes) => {
      let result = '';
      let prevWasBlock = false;
      for (const node of childNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          const tag = node.tagName.toUpperCase();
          if (tag === 'DIV' || tag === 'P') {
            if (result && !prevWasBlock && !result.endsWith('<br>')) {
              result += '<br>';
            }
            const inner = serializeChildren(node.childNodes);
            if (!inner || inner === '<br>') {
              result += '<br>';
            } else {
              result += inner.endsWith('<br>') ? inner : inner + '<br>';
            }
            prevWasBlock = true;
            continue;
          }
        }
        const piece = serializeNode(node);
        if (piece) {
          result += piece;
          prevWasBlock = false;
        }
      }
      return result;
    };

    const serializeNode = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        return escapeHtml(node.nodeValue).replace(/\r?\n/g, '<br>');
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return '';
      const tag = node.tagName.toUpperCase();
      if (tag === 'BR') return '<br>';
      const inner = serializeChildren(node.childNodes);
      if (tag === 'B' || tag === 'STRONG') return inner ? `<b>${inner}</b>` : '';
      if (tag === 'I' || tag === 'EM') return inner ? `<i>${inner}</i>` : '';
      if (tag === 'U') return inner ? `<u>${inner}</u>` : '';
      if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL') return inner ? `<s>${inner}</s>` : '';
      if (tag === 'INS') return inner ? `<ins>${inner}</ins>` : '';
      if (tag === 'MARK') return inner ? `<mark>${inner}</mark>` : '';
      return inner;
    };

    let out = serializeChildren(tpl.content.childNodes);
    out = out.replace(/(<br>)+$/i, '');
    return noteToPlainText(out).trim() ? out : '';
  }

  function noteToPlainText(note) {
    const str = String(note || '');
    if (!str) return '';
    if (!hasAllowedNoteTags(str)) return str;
    const tpl = document.createElement('template');
    tpl.innerHTML = str.replace(/<br\s*\/?>/gi, '\n');
    return tpl.content.textContent || '';
  }

  function renderNoteIntoElement(el, note) {
    el.innerHTML = sanitizeNoteHtml(note);
  }

  function getSelectionForEditable(editableEl) {
    const root = editableEl.getRootNode();
    if (root && root !== document && typeof root.getSelection === 'function') {
      return root.getSelection();
    }
    return window.getSelection();
  }

  function findAncestorTag(node, stopEl, tagName) {
    const upper = tagName.toUpperCase();
    for (let cur = node; cur && cur !== stopEl; cur = cur.parentNode) {
      if (cur.nodeType === Node.ELEMENT_NODE && cur.tagName === upper) return cur;
    }
    return null;
  }

  function isSelectionInsideTag(editableEl, tagName) {
    const sel = getSelectionForEditable(editableEl);
    if (!sel || !sel.rangeCount) return false;
    const range = sel.getRangeAt(0);
    if (!editableEl.contains(range.commonAncestorContainer)) return false;
    return !!findAncestorTag(range.commonAncestorContainer, editableEl, tagName);
  }

  function toggleInlineTag(editableEl, tagName) {
    editableEl.focus();
    const sel = getSelectionForEditable(editableEl);
    if (!sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if (!editableEl.contains(range.commonAncestorContainer)) return;

    const existing = findAncestorTag(range.commonAncestorContainer, editableEl, tagName);
    if (existing) {
      const parent = existing.parentNode;
      if (!parent) return;
      const firstChild = existing.firstChild;
      const lastChild = existing.lastChild;
      while (existing.firstChild) {
        parent.insertBefore(existing.firstChild, existing);
      }
      existing.remove();
      if (firstChild && lastChild) {
        const nextRange = document.createRange();
        nextRange.setStartBefore(firstChild);
        nextRange.setEndAfter(lastChild);
        sel.removeAllRanges();
        sel.addRange(nextRange);
      }
      return;
    }

    if (range.isCollapsed) return;
    const wrapper = document.createElement(tagName);
    const fragment = range.extractContents();
    wrapper.appendChild(fragment);
    range.insertNode(wrapper);
    const nextRange = document.createRange();
    nextRange.selectNodeContents(wrapper);
    sel.removeAllRanges();
    sel.addRange(nextRange);
  }


  const CONTEXT_LEN = 32; // 持久化锚点前后上下文字符长度

  const NOTE_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M12 20h9"></path>' +
    '<path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>';

  const HOVER_NOTE_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" ' +
    'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M12 20h9"></path>' +
    '<path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>';

  const COPY_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect x="8" y="8" width="12" height="12" rx="2"></rect>' +
    '<path d="M4 16V4a2 2 0 0 1 2-2h10"></path></svg>';

  const CLEAR_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M3 6h18"></path>' +
    '<path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>' +
    '<path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>' +
    '<line x1="10" y1="11" x2="10" y2="17"></line>' +
    '<line x1="14" y1="11" x2="14" y2="17"></line></svg>';

  const UNMARK_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" ' +
    'stroke-width="2.5" stroke-linecap="round"><path d="M6 6L18 18M18 6L6 18"/></svg>';

  const PIN_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M12 17v5"></path>' +
    '<path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path></svg>';

  let mode = 'light';
  let panelEl = null;
  let savedSelection = null;
  let panelRequest = 0;
  let unmarkRequest = 0;
  const POPOVER_PIN_KEY = 'hyliterNotePopoverPin';
  let notePopoverEl = null;
  let notePopoverGroupId = null;
  let notePopoverRequest = 0;
  let notePopoverEditing = false;
  let notePopoverPinState = { pinned: false, left: null, top: null };
  let notePopoverDragCleanup = null;
  let floatingStyleSheet = null;
  let lastColorIndex = 2; // 默认暖黄
  const floatingLifetimes = new WeakMap();

  /* ============ 持久化数据状态 ============ */

  let hyliterData = { version: 1, updatedAt: Date.now(), pages: {} };
  let currentPageUrl = normalizePageUrl(location.href);
  let storageWriteQueue = Promise.resolve();
  let isWritingLocalStorage = false;

  function normalizePageUrl(rawUrl) {
    try {
      const u = new URL(rawUrl);
      u.hash = '';
      return u.href;
    } catch (e) {
      return rawUrl;
    }
  }

  function getPageRecord(url = currentPageUrl, createIfMissing = false) {
    if (!hyliterData || !hyliterData.pages) {
      hyliterData = { version: 1, updatedAt: Date.now(), pages: {} };
    }
    let page = hyliterData.pages[url];
    if (!page && createIfMissing) {
      page = {
        url,
        title: document.title || url,
        updatedAt: Date.now(),
        pageNote: '',
        highlights: [],
      };
      hyliterData.pages[url] = page;
    }
    return page || null;
  }

  function findHighlightRecord(groupId, url = currentPageUrl) {
    const page = getPageRecord(url, false);
    if (!page || !Array.isArray(page.highlights)) return null;
    return page.highlights.find((h) => h.id === groupId) || null;
  }

  function pruneEmptyPage(url = currentPageUrl) {
    const page = getPageRecord(url, false);
    if (!page) return;
    const hasHighlights = Array.isArray(page.highlights) && page.highlights.length > 0;
    const hasPageNote = !!(page.pageNote && page.pageNote.trim());
    if (!hasHighlights && !hasPageNote) {
      delete hyliterData.pages[url];
    }
  }

  function persistData() {
    hyliterData.updatedAt = Date.now();
    const snapshot = JSON.parse(JSON.stringify(hyliterData));
    storageWriteQueue = storageWriteQueue
      .then(async () => {
        isWritingLocalStorage = true;
        await chrome.storage.local.set({ [DATA_KEY]: snapshot });
      })
      .catch(() => {
        /* 忽略扩展上下文失效等瞬态错误 */
      })
      .finally(() => {
        setTimeout(() => {
          isWritingLocalStorage = false;
        }, 50);
      });
    return storageWriteQueue;
  }

  /* ============ Shadow DOM / composed tree ============ */

  const knownRoots = new Set();
  const boundRoots = new WeakSet();
  const handledEvents = new WeakSet();
  const assignedSlots = new WeakMap();
  // 保留每组高亮的实际节点和所属 root，宿主移除/移动后仍能撤销整组。
  const highlightGroups = new Map();

  function isSidebarNode(node) {
    if (!node) return false;
    for (let cur = node; cur; cur = cur.parentNode || cur.host) {
      if (cur.nodeType === Node.ELEMENT_NODE && cur.id === SIDEBAR_HOST_ID) return true;
    }
    return false;
  }

  function shadowRootOf(host) {
    if (!host || host.id === SIDEBAR_HOST_ID) return null;
    if (host.shadowRoot) return host.shadowRoot;
    try {
      return chrome.dom && chrome.dom.openOrClosedShadowRoot(host);
    } catch (e) {
      return null;
    }
  }

  function discoverRoots() {
    knownRoots.clear();
    const visit = (root) => {
      if (knownRoots.has(root)) return;
      knownRoots.add(root);
      bindRootEvents(root);
      root.querySelectorAll('*').forEach((el) => {
        if (el.id === SIDEBAR_HOST_ID) return;
        if (el.localName === 'slot' && typeof el.assignedNodes === 'function') {
          el.assignedNodes().forEach((node) => assignedSlots.set(node, el));
        }
        const shadow = shadowRootOf(el);
        if (shadow) visit(shadow);
      });
    };
    visit(document);
    return [...knownRoots];
  }

  function queryAllRoots(selector) {
    return discoverRoots().flatMap((root) => [...root.querySelectorAll(selector)]);
  }

  function assignedSlotOf(node) {
    if (node.assignedSlot) return node.assignedSlot;
    const slot = assignedSlots.get(node);
    return slot && slot.assignedNodes().includes(node) ? slot : null;
  }

  function composedParent(node) {
    return assignedSlotOf(node) || node.parentElement ||
      (node.parentNode && node.parentNode.host) || node.host || null;
  }

  function manualSlotFor(node) {
    const slot = assignedSlotOf(node);
    return slot && slot.getRootNode().slotAssignment === 'manual' ? slot : null;
  }

  function eventPath(e) {
    return typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
  }

  function eventIncludes(e, el) {
    return !!el && eventPath(e).some((node) => node === el ||
      (node instanceof Node && el.contains(node)));
  }

  function isMarkableText(node) {
    if (!node.nodeValue) return false;
    for (let el = composedParent(node); el; el = composedParent(el)) {
      if (el.nodeType === Node.ELEMENT_NODE) {
        if (el.id === SIDEBAR_HOST_ID) return false;
        if (el.matches('.twh-panel, .twh-hover-bar, .twh-note-popover, script, style, noscript, textarea, input')) return false;
      }
    }
    return true;
  }

  // 遍历整棵 composed tree，收集可标记文本节点及其全局字符偏移，供持久化锚点计算与恢复使用
  function collectComposedText() {
    const visited = new WeakSet();
    const entries = [];
    const chunks = [];
    let position = 0;

    function visit(node) {
      if (!node || visited.has(node)) return;
      if (node.nodeType === Node.ELEMENT_NODE && node.id === SIDEBAR_HOST_ID) return;
      visited.add(node);

      if (node.nodeType === Node.TEXT_NODE) {
        if (isMarkableText(node)) {
          const start = position;
          const val = node.nodeValue;
          position += val.length;
          entries.push({ node, start, end: position });
          chunks.push(val);
        }
        return;
      }

      const shadow = node.nodeType === Node.ELEMENT_NODE && shadowRootOf(node);
      if (shadow) {
        visit(shadow);
      } else {
        const assigned = node.nodeType === Node.ELEMENT_NODE && node.localName === 'slot' &&
          typeof node.assignedNodes === 'function' ? node.assignedNodes() : [];
        [...(assigned.length ? assigned : node.childNodes)].forEach(visit);
      }
    }

    visit(document);
    return { entries, fullText: chunks.join('') };
  }

  function buildAnchorFromRanges(ranges) {
    const { entries, fullText } = collectComposedText();
    const nodeMap = new Map(entries.map((item) => [item.node, item]));
    let minStart = Infinity;
    let maxEnd = -1;

    ranges.forEach((range) => {
      const entry = nodeMap.get(range.startContainer);
      if (!entry) return;
      const s = entry.start + range.startOffset;
      const e = entry.start + range.endOffset;
      if (s < minStart) minStart = s;
      if (e > maxEnd) maxEnd = e;
    });

    if (minStart === Infinity || maxEnd <= minStart) {
      const fallbackText = ranges.map((r) => r.toString()).join('');
      return {
        text: fallbackText,
        prefix: '',
        suffix: '',
        textStart: -1,
        textEnd: -1,
      };
    }

    const selectedText = fullText.slice(minStart, maxEnd);
    const sentence = extractContainingSentence(ranges, selectedText, fullText, minStart, maxEnd);

    return {
      text: selectedText,
      prefix: fullText.slice(Math.max(0, minStart - CONTEXT_LEN), minStart),
      suffix: fullText.slice(maxEnd, Math.min(fullText.length, maxEnd + CONTEXT_LEN)),
      textStart: minStart,
      textEnd: maxEnd,
      sentence,
    };
  }

  const SENTENCE_ABBREV_RE = /(?:^|\s)(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|U\.S|U\.K|U\.N|a\.m|p\.m|No|Inc|Ltd|Corp|Jan|Feb|Mar|Apr|Aug|Sept|Oct|Nov|Dec|[A-Za-z])\.$/i;
  const BLOCK_TAG_SET = new Set([
    'P', 'LI', 'BLOCKQUOTE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
    'TD', 'TH', 'DD', 'DT', 'FIGCAPTION', 'PRE', 'DIV', 'ARTICLE', 'SECTION',
  ]);

  function findSentenceBlock(node) {
    let cur = node && node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (BLOCK_TAG_SET.has(cur.tagName)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  function sliceSentenceAroundOffset(sourceText, startIdx, endIdx, selectedText, { allowSameAsSelection = false, maxLen = 600, maxScan = 500 } = {}) {
    if (!sourceText || startIdx < 0 || endIdx <= startIdx) return '';
    const minBound = Math.max(0, startIdx - maxScan);
    const maxBound = Math.min(sourceText.length, endIdx + maxScan);

    const isWesternTerminator = (idx) => {
      const ch = sourceText[idx];
      if (ch !== '.' && ch !== '!' && ch !== '?') return false;
      const next = sourceText[idx + 1] || '';
      const prev = sourceText[idx - 1] || '';
      if (ch === '.' && /\d/.test(prev) && /\d/.test(next)) return false;
      if (ch === '.') {
        const before = sourceText.slice(Math.max(minBound, idx - 16), idx + 1);
        if (SENTENCE_ABBREV_RE.test(before)) return false;
      }
      if (!next || /[\s"”'’)\]]/.test(next)) return true;
      return false;
    };

    const isCjkTerminator = (ch) => ch === '。' || ch === '！' || ch === '？' || ch === '；';

    // Scan backward for sentence start
    let s = startIdx;
    while (s > minBound) {
      const ch = sourceText[s - 1];
      if (ch === '\n' || ch === '\r') break;
      if (isCjkTerminator(ch)) break;
      if (isWesternTerminator(s - 1)) break;
      s -= 1;
    }
    while (s < startIdx && /[\s"”'’)\]」』）]/.test(sourceText[s])) {
      s += 1;
    }

    // Scan forward for sentence end
    let e = endIdx;
    while (e < maxBound) {
      const ch = sourceText[e];
      if (ch === '\n' || ch === '\r') break;
      if (isCjkTerminator(ch)) {
        e += 1;
        while (e < maxBound && /[”’」』）"')]/.test(sourceText[e])) e += 1;
        break;
      }
      if (isWesternTerminator(e)) {
        e += 1;
        while (e < maxBound && /["”'’)\]]/.test(sourceText[e])) e += 1;
        break;
      }
      e += 1;
    }

    let cleaned = sourceText.slice(s, e).replace(/\s+/g, ' ').trim();
    const normSel = String(selectedText || '').replace(/\s+/g, ' ').trim();
    if (/^\d{1,3}(?=[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ])/.test(cleaned) && !/^\d/.test(normSel)) {
      cleaned = cleaned.replace(/^\d{1,3}(?=[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ])/, '');
    }
    if (!cleaned || (!allowSameAsSelection && cleaned === normSel) || cleaned.length > maxLen) return '';
    return cleaned;
  }

  function extractContainingSentence(ranges, selectedText, fallbackFullText, minStart, maxEnd) {
    try {
      if (ranges && ranges.length) {
        const firstRange = ranges[0];
        const lastRange = ranges[ranges.length - 1];
        const block = findSentenceBlock(firstRange.startContainer);
        if (block && block.contains(lastRange.endContainer)) {
          const preRange = document.createRange();
          preRange.selectNodeContents(block);
          preRange.setEnd(firstRange.startContainer, firstRange.startOffset);
          const selStart = preRange.toString().length;

          const endRange = document.createRange();
          endRange.selectNodeContents(block);
          endRange.setEnd(lastRange.endContainer, lastRange.endOffset);
          const selEnd = endRange.toString().length;

          const blockText = block.textContent || '';
          const res = sliceSentenceAroundOffset(blockText, selStart, selEnd, selectedText);
          if (res) return res;
        }
      }
    } catch (e) {
      /* 回退到整页组合文本 */
    }
    return sliceSentenceAroundOffset(fallbackFullText, minStart, maxEnd, selectedText);
  }

  function isLikelyClippedAnchorFragment(h, sentence) {
    if (!h || !sentence) return false;
    const normSentence = String(sentence).replace(/\s+/g, ' ').trim();
    const prefix = String(h.prefix || '');
    const rawText = String(h.text || '');
    const suffix = String(h.suffix || '');
    if (!prefix && !suffix) return false;

    const endsCleanly = /[.!?。！？；"”'’)\]]$/.test(normSentence);
    if (endsCleanly) return false;

    const normSuffix = suffix.replace(/\s+/g, ' ').trim();
    const normPrefix = prefix.replace(/\s+/g, ' ').trim();
    const combined = (prefix + rawText + suffix).replace(/\s+/g, ' ').trim();
    if (normSentence === combined) return true;
    if (normSuffix && normSentence.endsWith(normSuffix)) return true;
    if (normPrefix && normSentence.startsWith(normPrefix)) return true;
    return false;
  }

  function cleanSentenceLeadingParaNum(sentence, selectedText) {
    const s = String(sentence || '').trim();
    const sel = String(selectedText || '').trim();
    if (s && /^\d{1,3}(?=[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ])/.test(s) && !/^\d/.test(sel)) {
      return s.replace(/^\d{1,3}(?=[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ])/, '');
    }
    return s;
  }

  function resolveHighlightSentenceForExport(h, composedCache) {
    const existingRaw = String((h && h.sentence) || '').trim();
    const existing = cleanSentenceLeadingParaNum(existingRaw, h && h.text);
    if (existing && !isLikelyClippedAnchorFragment(h, existing)) return existing;

    const selectedText = String((h && h.text) || '').trim();
    if (!selectedText) return '';

    // 1. 优先从已挂载的高亮 DOM 节点所在块级容器提取完整原句
    try {
      const marks = [];
      highlightGroups.get(h.id)?.forEach((spans) => {
        spans.forEach((s) => {
          if (s && s.isConnected) marks.push(s);
        });
      });
      if (marks.length) {
        const ranges = marks.map((s) => {
          const r = document.createRange();
          r.selectNodeContents(s);
          return r;
        });
        const firstRange = ranges[0];
        const lastRange = ranges[ranges.length - 1];
        const block = findSentenceBlock(firstRange.startContainer);
        if (block && block.contains(lastRange.endContainer)) {
          const preRange = document.createRange();
          preRange.selectNodeContents(block);
          preRange.setEnd(firstRange.startContainer, firstRange.startOffset);
          const selStart = preRange.toString().length;

          const endRange = document.createRange();
          endRange.selectNodeContents(block);
          endRange.setEnd(lastRange.endContainer, lastRange.endOffset);
          const selEnd = endRange.toString().length;

          const blockText = block.textContent || '';
          const extracted = sliceSentenceAroundOffset(blockText, selStart, selEnd, selectedText, {
            allowSameAsSelection: true,
            maxLen: 2000,
            maxScan: 1000,
          });
          if (extracted) return extracted;
        }
      }
    } catch (e) {
      /* 回退到全文检索 */
    }

    // 2. 若 DOM 节点未找到或无块级父容器，则在整页组合文本中按锚点定位并提取完整原句
    try {
      if (composedCache && !composedCache.value) {
        composedCache.value = collectComposedText();
      }
      const composed = composedCache ? composedCache.value : collectComposedText();
      if (composed && composed.fullText) {
        const match = findBestAnchorMatch(composed.fullText, {
          text: String(h.text || ''),
          prefix: String(h.prefix || ''),
          suffix: String(h.suffix || ''),
          textStart: typeof h.textStart === 'number' ? h.textStart : -1,
          textEnd: typeof h.textEnd === 'number' ? h.textEnd : -1,
        });
        if (match && match.end > match.start) {
          const extracted = sliceSentenceAroundOffset(
            composed.fullText,
            match.start,
            match.end,
            selectedText,
            { allowSameAsSelection: true, maxLen: 2000, maxScan: 1000 }
          );
          if (extracted) return extracted;
        }
      }
    } catch (e) {
      /* 忽略异常 */
    }

    return '';
  }
  function commonSuffixLen(a, b) {
    let i = a.length - 1;
    let j = b.length - 1;
    let count = 0;
    while (i >= 0 && j >= 0 && a[i] === b[j]) {
      count += 1;
      i -= 1;
      j -= 1;
    }
    return count;
  }

  function commonPrefixLen(a, b) {
    const len = Math.min(a.length, b.length);
    let count = 0;
    while (count < len && a[count] === b[count]) count += 1;
    return count;
  }

  function locateAnchorInComposedText(record, fullText) {
    const text = record.text;
    if (!text) return null;

    // 1. 优先尝试精确偏移匹配
    if (
      typeof record.textStart === 'number' &&
      record.textStart >= 0 &&
      record.textEnd > record.textStart &&
      fullText.slice(record.textStart, record.textEnd) === text
    ) {
      return { start: record.textStart, end: record.textEnd };
    }

    // 2. 在全文中查找所有候选出现位置，按前后文相似度与偏移距离综合打分
    const candidates = [];
    let from = 0;
    while (from <= fullText.length - text.length) {
      const idx = fullText.indexOf(text, from);
      if (idx === -1) break;
      candidates.push(idx);
      from = idx + 1;
    }
    if (!candidates.length) return null;
    if (candidates.length === 1) {
      return { start: candidates[0], end: candidates[0] + text.length };
    }

    const prefix = record.prefix || '';
    const suffix = record.suffix || '';
    let bestIdx = candidates[0];
    let bestScore = -Infinity;

    candidates.forEach((idx) => {
      const preActual = fullText.slice(Math.max(0, idx - CONTEXT_LEN), idx);
      const sufActual = fullText.slice(idx + text.length, idx + text.length + CONTEXT_LEN);
      const preScore = prefix ? commonSuffixLen(preActual, prefix) * 3 : 0;
      const sufScore = suffix ? commonPrefixLen(sufActual, suffix) * 3 : 0;
      const distPenalty =
        typeof record.textStart === 'number' && record.textStart >= 0
          ? Math.min(50, Math.abs(idx - record.textStart) / 200)
          : 0;
      const score = preScore + sufScore - distPenalty;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    });

    return { start: bestIdx, end: bestIdx + text.length };
  }

  function rangesFromOffsets(entries, start, end) {
    const ranges = [];
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (entry.end <= start) continue;
      if (entry.start >= end) break;
      const s = Math.max(0, start - entry.start);
      const e = Math.min(entry.node.length, end - entry.start);
      if (s < e) {
        const range = document.createRange();
        range.setStart(entry.node, s);
        range.setEnd(entry.node, e);
        ranges.push(range);
      }
    }
    return ranges;
  }

  // Range 不能跨树。按实际显示的 composed tree（含 slot）给文本和边界编号，
  // 再把浏览器返回的 StaticRange 拆成各 root 内可修改的普通 Range。
  function splitComposedRanges(staticRanges) {
    const bounds = new WeakMap();
    const visited = new WeakSet();
    const texts = [];
    let position = 0;
    function visit(node) {
      if (visited.has(node)) return;
      if (node.nodeType === Node.ELEMENT_NODE && node.id === SIDEBAR_HOST_ID) return;
      visited.add(node);
      const start = position;
      if (node.nodeType === Node.TEXT_NODE) {
        position += node.length;
        texts.push(node);
      } else {
        const shadow = node.nodeType === Node.ELEMENT_NODE && shadowRootOf(node);
        if (shadow) {
          visit(shadow);
        } else {
          const assigned = node.nodeType === Node.ELEMENT_NODE && node.localName === 'slot' &&
            typeof node.assignedNodes === 'function' ? node.assignedNodes() : [];
          [...(assigned.length ? assigned : node.childNodes)].forEach(visit);
        }
      }
      bounds.set(node, { start, end: position });
    }
    visit(document);

    function boundary(node, offset) {
      const box = bounds.get(node);
      if (!box) return null;
      if (node.nodeType === Node.TEXT_NODE) return box.start + offset;
      if (offset === 0) return box.start;
      if (offset === node.childNodes.length) return box.end;
      for (let i = offset; i < node.childNodes.length; i++) {
        const next = bounds.get(node.childNodes[i]);
        if (next) return next.start;
      }
      for (let i = offset - 1; i >= 0; i--) {
        const previous = bounds.get(node.childNodes[i]);
        if (previous) return previous.end;
      }
      return null;
    }

    const intervals = staticRanges.map((range) => {
      const start = boundary(range.startContainer, range.startOffset);
      const end = boundary(range.endContainer, range.endOffset);
      return start === null || end === null ? null :
        { start: Math.min(start, end), end: Math.max(start, end) };
    }).filter(Boolean);
    const ranges = [];
    texts.forEach((node) => {
      if (!isMarkableText(node)) return;
      const box = bounds.get(node);
      const parts = intervals.map((interval) => ({
        start: Math.max(0, interval.start - box.start),
        end: Math.min(node.length, interval.end - box.start),
      })).filter((part) => part.start < part.end).sort((a, b) => a.start - b.start);
      const merged = [];
      parts.forEach((part) => {
        const last = merged[merged.length - 1];
        if (last && part.start <= last.end) last.end = Math.max(last.end, part.end);
        else merged.push(part);
      });
      merged.forEach((part) => {
        const range = document.createRange();
        range.setStart(node, part.start);
        range.setEnd(node, part.end);
        ranges.push(range);
      });
    });
    return ranges;
  }

  function captureSelection() {
    const roots = discoverRoots();
    const selection = window.getSelection();
    if (!selection) return null;
    let ranges;
    if (typeof selection.getComposedRanges === 'function') {
      const composedRanges = selection.getComposedRanges({
        shadowRoots: roots.filter((root) => root !== document),
      }).filter((range) => range.startContainer !== range.endContainer || range.startOffset !== range.endOffset);
      if (!composedRanges.length) return null;
      ranges = splitComposedRanges(composedRanges);
    } else {
      if (selection.isCollapsed || !selection.anchorNode || !selection.focusNode ||
          selection.anchorNode.getRootNode() !== selection.focusNode.getRootNode()) return null;
      const localRanges = [];
      roots.forEach((root) => {
        const sel = root === document ? selection :
          (typeof root.getSelection === 'function' ? root.getSelection() : null);
        if (!sel || sel.isCollapsed || !sel.anchorNode || !sel.focusNode ||
            sel.anchorNode.getRootNode() !== root || sel.focusNode.getRootNode() !== root) return;
        for (let i = 0; i < sel.rangeCount; i++) {
          const range = sel.getRangeAt(i);
          if (range.startContainer.getRootNode() === root && range.endContainer.getRootNode() === root) {
            localRanges.push(range);
          }
        }
      });
      if (!localRanges.length ||
          new Set(localRanges.map((range) => range.startContainer.getRootNode())).size > 1) return null;
      ranges = splitComposedRanges(localRanges);
    }
    if (!ranges.length) return null;
    const spansRoots = new Set(ranges.map((range) => range.startContainer.getRootNode())).size > 1;
    return { ranges, text: (!spansRoots && selection.toString()) ||
      ranges.map((range) => range.toString()).join('') };
  }

  function clearSelection() {
    window.getSelection()?.removeAllRanges();
    knownRoots.forEach((root) => {
      if (root !== document && typeof root.getSelection === 'function') root.getSelection()?.removeAllRanges();
    });
  }

  let enabled = true;
  let tempOnly = false;

  let clearConfirmTimer = null;
  const CLEAR_CONFIRM_TIMEOUT = 2500;

  let hoveredMark = null;
  let hoverBar = null;
  let unmarkHideTimer = null;
  let switchCandidateMark = null;
  let switchCandidateTimer = null;
  let lastMouseX = -1;
  let lastMouseY = -1;

  const UNMARK_ZONE_MARGIN = 10;
  const UNMARK_HIDE_DELAY = 250;
  const UNMARK_SWITCH_DELAY = 220;

  /* ============ 自动判断浅色 / 深色模式 ============ */

  function parseRgb(str) {
    const m = str && str.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+))?\)/);
    if (!m) return null;
    return {
      r: parseFloat(m[1]),
      g: parseFloat(m[2]),
      b: parseFloat(m[3]),
      a: m[4] !== undefined ? parseFloat(m[4]) : 1,
    };
  }

  function brightnessOf(rgb) {
    return (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000;
  }

  function findBackgroundColor(node) {
    let el = node && node.nodeType === Node.ELEMENT_NODE ? node : (node ? composedParent(node) : document.body);
    while (el && el.nodeType === Node.ELEMENT_NODE) {
      const rgb = parseRgb(getComputedStyle(el).backgroundColor);
      if (rgb && rgb.a > 0) return rgb;
      el = composedParent(el);
    }
    const origin = node && node.nodeType === Node.ELEMENT_NODE ? node : (node ? composedParent(node) : document.documentElement);
    const scheme = origin && getComputedStyle(origin).colorScheme;
    if (scheme && scheme.split(/\s+/).includes('dark') &&
        (!scheme.split(/\s+/).includes('light') || matchMedia('(prefers-color-scheme: dark)').matches)) {
      return { r: 18, g: 18, b: 18, a: 1 };
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  }

  function detectModeForRange(range) {
    const rgb = findBackgroundColor(range.commonAncestorContainer);
    return brightnessOf(rgb) < 128 ? 'dark' : 'light';
  }

  function detectPageTheme() {
    const rgb = findBackgroundColor(document.body || document.documentElement);
    return brightnessOf(rgb) < 128 ? 'dark' : 'light';
  }

  /* ============ 面板显示 / 隐藏 ============ */

  function isOpenFloatingOwner(node) {
    return node.nodeType === Node.ELEMENT_NODE &&
      ((typeof node.showPopover === 'function' && node.hasAttribute('popover') && node.matches(':popover-open')) ||
        node.matches('dialog[open]'));
  }

  async function prepareFloatingLayer(source) {
    const ancestors = [];
    for (let node = source; node; node = composedParent(node)) {
      if (isOpenFloatingOwner(node)) ancestors.push(node);
    }
    const owner = ancestors[0];
    const container = owner ? (shadowRootOf(owner) || owner) : document.body;
    const root = container.getRootNode();
    if (root !== document) {
      if (!floatingStyleSheet) {
        floatingStyleSheet = fetch(chrome.runtime.getURL('content.css')).then(async (response) => {
          if (!response.ok) throw new Error('Cannot load Hyliter floating styles');
          const sheet = new CSSStyleSheet();
          sheet.replaceSync(await response.text());
          return sheet;
        }).catch((error) => {
          floatingStyleSheet = null;
          throw error;
        });
      }
      const sheet = await floatingStyleSheet;
      if (!root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    }
    return { container, ancestors };
  }

  function showFloatingElement(el, layer, onOwnerClose) {
    layer.container.appendChild(el);
    const lifetime = new AbortController();
    floatingLifetimes.set(el, lifetime);
    layer.ancestors.forEach((owner) => {
      owner.addEventListener('beforetoggle', (e) => {
        if (e.target === owner && e.newState === 'closed') onOwnerClose();
      }, { signal: lifetime.signal });
      owner.addEventListener('close', (e) => {
        if (e.target === owner) onOwnerClose();
      }, { signal: lifetime.signal });
    });
    if (typeof el.showPopover === 'function') {
      el.setAttribute('popover', 'manual');
      el.showPopover();
    }
  }

  function removeFloatingElement(el) {
    floatingLifetimes.get(el)?.abort();
    floatingLifetimes.delete(el);
    el.remove();
  }

  async function showPanelForSelection() {
    if (!enabled) return;
    const request = ++panelRequest;
    const snapshot = captureSelection();
    if (!snapshot || !snapshot.text.trim()) return;
    const firstRange = snapshot.ranges.find((range) => range.toString().trim());
    if (!firstRange) return;
    const layer = await prepareFloatingLayer(firstRange.startContainer);
    if (request !== panelRequest || !enabled || !firstRange.startContainer.isConnected ||
        layer.ancestors.some((owner) => !isOpenFloatingOwner(owner))) return;
    savedSelection = snapshot;
    mode = detectModeForRange(firstRange);
    ensurePanel();
    renderPanel();
    showFloatingElement(panelEl, layer, hidePanel);
    positionPanel(savedSelection.ranges);
    requestAnimationFrame(() => panelEl && panelEl.classList.add('twh-visible'));
  }

  function hidePanel() {
    panelRequest += 1;
    clearTimeout(clearConfirmTimer);
    savedSelection = null;
    if (panelEl) {
      removeFloatingElement(panelEl);
      panelEl = null;
    }
  }

  function ensurePanel() {
    if (panelEl) removeFloatingElement(panelEl);
    panelEl = document.createElement('div');
    panelEl.className = 'twh-panel';
    panelEl.addEventListener('mousedown', (e) => e.preventDefault());
  }

  function renderPanel() {
    panelEl.classList.toggle('twh-theme-light', mode === 'light');
    panelEl.classList.toggle('twh-theme-dark', mode === 'dark');

    const extButtonsHtml = extToolsConfig.enabled
      ? `<div class="twh-ext-mark-group">
          <button class="twh-line-btn" data-action="mark-underline" title="${t('panelUnderlineTip')}">
            <span class="twh-line-btn-glyph" style="text-decoration: underline solid currentColor; text-decoration-thickness: 1.2px;">U</span>
          </button>
          <button class="twh-line-btn" data-action="mark-wavy" title="${t('panelWavyTip')}">
            <span class="twh-line-btn-glyph" style="text-decoration: underline wavy currentColor; text-decoration-thickness: 1px;">W</span>
          </button>
        </div>`
      : '';

    panelEl.innerHTML = `
      <div class="twh-arrow"></div>
      <div class="twh-row twh-row-swatches">
        ${LIGHT_COLORS.map((lc, i) => {
          const dc = DARK_COLORS[i];
          return `<button class="twh-swatch" data-action="mark" data-color-index="${i}" data-color-light="${lc}" data-color-dark="${dc}" style="background: linear-gradient(135deg, ${lc} 50%, ${dc} 50%); background-clip: padding-box; -webkit-background-clip: padding-box;" title="${t('shortcutTip', { n: i + 1 })}"></button>`;
        }).join('')}
        ${extButtonsHtml}
        <div class="twh-actions-group">
          ${tempOnly ? '' : `<button class="twh-btn" data-action="note" title="${t('panelNoteTip')}">${NOTE_ICON_SVG}</button>`}
          <button class="twh-btn" data-action="copy" title="${t('panelCopyTip')}">${COPY_ICON_SVG}</button>
          <button class="twh-btn" data-action="clear" data-confirm="0" title="${t('panelClearTip')}">${CLEAR_ICON_SVG}</button>
        </div>
      </div>
    `;

    panelEl.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', onPanelButtonClick);
    });
  }

  function onPanelButtonClick(e) {
    const action = e.currentTarget.dataset.action;

    if (action === 'copy') {
      copySelection();
    } else if (action === 'clear') {
      handleClearClick(e.currentTarget);
    } else if (action === 'note') {
      if (tempOnly) return;
      if (savedSelection) {
        const idx = Math.max(0, Math.min(LIGHT_COLORS.length - 1, lastColorIndex));
        const groupId = highlightSelection(savedSelection, LIGHT_COLORS[idx], DARK_COLORS[idx]);
        hidePanel();
        clearSelection();
        if (groupId) {
          const selector = '.' + HL_CLASS + '[data-twh-group="' + CSS.escape(groupId) + '"]';
          const firstMark = queryAllRoots(selector)[0];
          const record = findHighlightRecord(groupId);
          if (firstMark && record) {
            showNotePopover(firstMark, record, { editing: true });
          }
        }
      }
    } else if (action === 'mark') {
      const ds = e.currentTarget.dataset;
      const idx = Number(ds.colorIndex);
      if (!Number.isNaN(idx)) {
        lastColorIndex = idx;
        chrome.storage.local.set({ [LAST_COLOR_KEY]: idx }).catch(() => {});
      }
      if (savedSelection) highlightSelection(savedSelection, ds.colorLight, ds.colorDark, 'highlight');
      hidePanel();
      clearSelection();
    } else if (action === 'mark-underline' || action === 'mark-wavy') {
      const mt = action === 'mark-wavy' ? 'wavy' : 'underline';
      if (savedSelection) highlightSelection(savedSelection, '', '', mt);
      hidePanel();
      clearSelection();
    }
  }

  function pulseConfirm(btn) {
    if (btn._twhPulseAnim) btn._twhPulseAnim.cancel();
    btn._twhPulseAnim = btn.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }],
      { duration: 1000, iterations: Infinity, easing: 'ease-in-out' }
    );
  }

  function stopPulseConfirm(btn) {
    if (btn._twhPulseAnim) {
      btn._twhPulseAnim.cancel();
      btn._twhPulseAnim = null;
    }
  }

  function handleClearClick(btn) {
    if (btn.dataset.confirm === '1') {
      clearTimeout(clearConfirmTimer);
      stopPulseConfirm(btn);
      clearAllHighlights();
      hidePanel();
      return;
    }

    btn.dataset.confirm = '1';
    btn.classList.add('twh-btn-confirm');
    pulseConfirm(btn);
    clearTimeout(clearConfirmTimer);
    clearConfirmTimer = setTimeout(() => resetClearButton(btn), CLEAR_CONFIRM_TIMEOUT);
  }

  function resetClearButton(btn) {
    if (!btn || !btn.isConnected) return;
    btn.dataset.confirm = '0';
    btn.classList.remove('twh-btn-confirm');
    stopPulseConfirm(btn);
  }

  /* ============ 定位：不遮挡正在高亮的文本 ============ */

  function positionPanel(ranges) {
    const rects = ranges.flatMap((range) => [...range.getClientRects()])
      .filter((rect) => rect.width || rect.height);
    const rect = rects.length ? {
      left: Math.min(...rects.map((r) => r.left)),
      right: Math.max(...rects.map((r) => r.right)),
      top: Math.min(...rects.map((r) => r.top)),
      bottom: Math.max(...rects.map((r) => r.bottom)),
    } : ranges[0].getBoundingClientRect();
    const selectionWidth = rect.right - rect.left;

    panelEl.style.visibility = 'hidden';
    panelEl.style.left = '0px';
    panelEl.style.top = '0px';
    const pw = panelEl.offsetWidth;
    const ph = panelEl.offsetHeight;

    let placement = 'below';
    let top = rect.bottom + GAP;
    if (top + ph > window.innerHeight) {
      top = rect.top - ph - GAP;
      placement = 'above';
    }
    if (top < 0) top = GAP;

    let left = rect.left + selectionWidth / 2 - pw / 2;
    left = Math.max(GAP, Math.min(left, window.innerWidth - pw - GAP));

    panelEl.style.left = `${left}px`;
    panelEl.style.top = `${top}px`;
    panelEl.style.visibility = 'visible';

    positionArrow({ left: rect.left, width: selectionWidth }, left, placement, pw);
  }

  function positionArrow(selectionRect, panelLeft, placement, panelWidth) {
    const arrow = panelEl.querySelector('.twh-arrow');
    if (!arrow) return;

    const HALF = 6;
    const MARGIN = 14;

    let center = selectionRect.left + selectionRect.width / 2 - panelLeft;
    center = Math.max(MARGIN, Math.min(center, panelWidth - MARGIN));

    arrow.style.left = `${center - HALF}px`;
    arrow.classList.toggle('twh-arrow-up', placement === 'below');
    arrow.classList.toggle('twh-arrow-down', placement === 'above');
  }

  /* ============ 复制 ============ */

  const COPY_ANIM_DURATION = 700;

  function copySelection() {
    if (!savedSelection) return;
    const btn = panelEl && panelEl.querySelector('[data-action="copy"]');
    const text = savedSelection.text;
    const done = () => playCopyAnimation(btn);

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, cb) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch (e) {
      /* 忽略 */
    }
    document.body.removeChild(ta);
    cb && cb();
  }

  function playCopyAnimation(btn) {
    if (!btn) return;
    btn.classList.add('twh-btn-copied');
    if (btn._twhCopyAnim) btn._twhCopyAnim.cancel();
    btn._twhCopyAnim = btn.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.3)', offset: 0.4 },
        { transform: 'scale(1)' },
      ],
      { duration: 350, easing: 'ease' }
    );
    setTimeout(() => {
      if (!btn.isConnected) return;
      btn.classList.remove('twh-btn-copied');
    }, COPY_ANIM_DURATION);
  }

  /* ============ 高亮标记的添加与持久化 ============ */

  let groupSeq = 0;
  function makeGroupId() {
    groupSeq += 1;
    return 'g' + Date.now().toString(36) + groupSeq.toString(36);
  }

  let highlightHistory = [];

  function applySpanVisualStyle(span, { markType, bgColor, fgColor }) {
    const mt = (markType === 'underline' || markType === 'wavy') ? markType : 'highlight';
    span.dataset.twhType = mt;
    if (mt === 'underline' || mt === 'wavy') {
      const usedMode = span.dataset.twhMode === 'dark' ? 'dark' : 'light';
      const lineColor = getLineColorForMode(usedMode);
      span.style.backgroundColor = 'transparent';
      span.style.color = '';
      span.style.textDecorationLine = 'underline';
      span.style.textDecorationStyle = mt === 'wavy' ? 'wavy' : 'solid';
      span.style.textDecorationColor = lineColor;
      span.style.textDecorationThickness = mt === 'wavy' ? '1px' : '1.2px';
      span.style.textUnderlineOffset = '3px';
    } else {
      span.style.backgroundColor = bgColor;
      span.style.color = fgColor;
      span.style.textDecorationLine = '';
      span.style.textDecorationStyle = '';
      span.style.textDecorationColor = '';
      span.style.textDecorationThickness = '';
      span.style.textUnderlineOffset = '';
    }
  }

  function applyRangesHighlight(ranges, lightColor, darkColor, groupId, forcedMode = null, hasNote = false, markType = 'highlight') {
    const parts = ranges.map((range) => ({
      node: range.startContainer,
      start: range.startOffset,
      end: range.endOffset,
      mode: forcedMode || detectModeForRange(range),
    }));
    let primaryMode = parts[0] ? parts[0].mode : 'light';
    let markedLast = false;

    parts.reverse().forEach(({ node, start, end, mode: usedMode }) => {
      if (!node.isConnected || node.nodeType !== Node.TEXT_NODE || start >= end || end > node.length ||
          !node.nodeValue.slice(start, end).trim()) return;
      const bgColor = usedMode === 'light' ? lightColor : darkColor;
      const fgColor = usedMode === 'light' ? darkColor : lightColor;

      const manualSlot = manualSlotFor(node);
      const assigned = manualSlot && manualSlot.assignedNodes();
      let target = node;
      const tail = end < target.nodeValue.length ? target.splitText(end) : null;
      if (start > 0) target = target.splitText(start);

      const isLast = !markedLast;
      markedLast = true;
      const span = wrapWithHighlight(target, bgColor, fgColor, groupId, usedMode, hasNote, markType, isLast);
      if (manualSlot) {
        const replacements = [...(start > 0 ? [node] : []), span, ...(tail ? [tail] : [])];
        manualSlot.assign(...assigned.flatMap((item) => item === node ? replacements : [item]));
        replacements.forEach((item) => assignedSlots.set(item, manualSlot));
      }
    });

    return primaryMode;
  }

  function highlightSelection(snapshot, lightColor, darkColor, markType = 'highlight') {
    const mt = (markType === 'underline' || markType === 'wavy') ? markType : 'highlight';
    const anchor = buildAnchorFromRanges(snapshot.ranges);
    const groupId = makeGroupId();
    const usedMode = applyRangesHighlight(snapshot.ranges, lightColor, darkColor, groupId, null, false, mt);

    if (highlightGroups.has(groupId)) {
      highlightHistory.push(groupId);
      if (!tempOnly) {
        const page = getPageRecord(currentPageUrl, true);
        page.title = document.title || page.title || currentPageUrl;
        page.updatedAt = Date.now();
        page.highlights.push({
          id: groupId,
          text: anchor.text || snapshot.text,
          prefix: anchor.prefix,
          suffix: anchor.suffix,
          textStart: anchor.textStart,
          textEnd: anchor.textEnd,
          sentence: anchor.sentence || '',
          markType: mt,
          lightColor: mt === 'highlight' ? lightColor : '',
          darkColor: mt === 'highlight' ? darkColor : '',
          mode: usedMode,
          note: '',
          order: page.highlights.length,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
        persistData();
        refreshSidebarUI();
      }
      return groupId;
    }
    return null;
  }

  function wrapWithHighlight(textNode, bgColor, fgColor, groupId, usedMode, hasNote, markType = 'highlight', isLast = false) {
    const span = document.createElement('span');
    span.className = HL_CLASS;
    span.style.borderRadius = '2px';
    span.style.boxDecorationBreak = 'clone';
    span.style.webkitBoxDecorationBreak = 'clone';
    span.style.cursor = 'pointer';
    span.dataset.twhGroup = groupId;
    span.dataset.twhMode = usedMode === 'dark' ? 'dark' : 'light';
    if (isLast) span.dataset.twhLast = '1';
    if (hasNote) span.dataset.twhHasNote = '1';
    applySpanVisualStyle(span, { markType, bgColor, fgColor });
    textNode.parentNode.insertBefore(span, textNode);
    span.appendChild(textNode);
    const root = span.getRootNode();
    bindRootEvents(root);
    if (!highlightGroups.has(groupId)) highlightGroups.set(groupId, new Map());
    const roots = highlightGroups.get(groupId);
    if (!roots.has(root)) roots.set(root, new Set());
    roots.get(root).add(span);
    return span;
  }

  function updateGroupVisuals(groupId, { lightColor, darkColor, hasNote, markType } = {}) {
    const selector = '.' + HL_CLASS + '[data-twh-group="' + CSS.escape(groupId) + '"]';
    const marks = new Set(queryAllRoots(selector));
    highlightGroups.get(groupId)?.forEach((spans) => spans.forEach((s) => marks.add(s)));

    marks.forEach((span) => {
      const effectiveType = markType || span.dataset.twhType || 'highlight';
      if (effectiveType === 'underline' || effectiveType === 'wavy') {
        applySpanVisualStyle(span, { markType: effectiveType, bgColor: '', fgColor: '' });
      } else if (lightColor && darkColor) {
        const usedMode = span.dataset.twhMode === 'dark' ? 'dark' : 'light';
        applySpanVisualStyle(span, {
          markType: 'highlight',
          bgColor: usedMode === 'light' ? lightColor : darkColor,
          fgColor: usedMode === 'light' ? darkColor : lightColor,
        });
      }
      if (typeof hasNote === 'boolean') {
        if (hasNote) span.dataset.twhHasNote = '1';
        else delete span.dataset.twhHasNote;
      }
    });
  }

  function refreshUnderlineVisualsInDom() {
    const marks = new Set(queryAllRoots('.' + HL_CLASS + '[data-twh-type="underline"], .' + HL_CLASS + '[data-twh-type="wavy"]'));
    highlightGroups.forEach((roots) => {
      roots.forEach((spans) => {
        spans.forEach((span) => {
          if (span.dataset.twhType === 'underline' || span.dataset.twhType === 'wavy') {
            marks.add(span);
          }
        });
      });
    });
    marks.forEach((span) => {
      applySpanVisualStyle(span, { markType: span.dataset.twhType, bgColor: '', fgColor: '' });
    });
  }

  function clearDomHighlightsOnly() {
    const marks = new Set(queryAllRoots('.' + HL_CLASS));
    highlightGroups.forEach((roots) => {
      roots.forEach((spans) => spans.forEach((span) => marks.add(span)));
    });
    unwrapHighlights(marks);
    highlightGroups.clear();
    highlightHistory = [];
    hideHoverBar();
    hideNotePopover();
  }

  function clearAllHighlights() {
    clearDomHighlightsOnly();
    if (tempOnly) return;
    const page = getPageRecord(currentPageUrl, false);
    if (page) {
      page.highlights = [];
      page.updatedAt = Date.now();
      pruneEmptyPage(currentPageUrl);
      persistData();
    }
    refreshSidebarUI();
  }

  function unwrapHighlights(marks) {
    const parents = new Set();
    marks.forEach((span) => {
      const parent = span && span.parentNode;
      if (!parent) return;
      const manualSlot = manualSlotFor(span);
      const assigned = manualSlot && manualSlot.assignedNodes();
      const children = [...span.childNodes];
      while (span.firstChild) parent.insertBefore(span.firstChild, span);
      span.remove();
      if (manualSlot) {
        manualSlot.assign(...assigned.flatMap((item) => item === span ? children : [item]));
        children.forEach((item) => assignedSlots.set(item, manualSlot));
      }
      parents.add(parent);
    });
    parents.forEach((parent) => {
      if (shadowRootOf(parent)?.slotAssignment !== 'manual') parent.normalize();
    });
  }

  /* ============ 页面加载与同步恢复高亮 ============ */

  function restorePageHighlights({ resetExisting = false } = {}) {
    if (tempOnly) {
      updateFabVisibility();
      return 0;
    }
    if (resetExisting) {
      clearDomHighlightsOnly();
    }
    const page = getPageRecord(currentPageUrl, false);
    if (!page || !Array.isArray(page.highlights) || !page.highlights.length) {
      refreshSidebarUI();
      return 0;
    }

    let restoredCount = 0;
    page.highlights.forEach((record) => {
      if (!record || !record.id || !record.text) return;
      const mt = getMarkType(record);
      if (highlightGroups.has(record.id)) {
        // 已存在于 DOM 中，仅同步颜色与笔记下划线状态
        updateGroupVisuals(record.id, {
          markType: mt,
          lightColor: record.lightColor,
          darkColor: record.darkColor,
          hasNote: !!(record.note && record.note.trim()),
        });
        return;
      }
      // 每次包裹可能拆分文本节点，因此在未命中已有组时重新采集当前文本偏移
      const { entries, fullText } = collectComposedText();
      const loc = locateAnchorInComposedText(record, fullText);
      if (!loc) return;
      const ranges = rangesFromOffsets(entries, loc.start, loc.end);
      if (!ranges.length) return;
      applyRangesHighlight(
        ranges,
        mt === 'highlight' ? (record.lightColor || LIGHT_COLORS[2]) : '',
        mt === 'highlight' ? (record.darkColor || DARK_COLORS[2]) : '',
        record.id,
        record.mode || null,
        !!(record.note && record.note.trim()),
        mt
      );
      if (highlightGroups.has(record.id)) {
        restoredCount += 1;
      }
    });

    refreshSidebarUI();
    return restoredCount;
  }

  function scheduleInitialRestore() {
    restorePageHighlights({ resetExisting: false });
    // 兼容异步渲染的 SPA 页面：短时间补扫两次未命中的高亮
    setTimeout(() => restorePageHighlights({ resetExisting: false }), 800);
    setTimeout(() => restorePageHighlights({ resetExisting: false }), 2200);
  }

  /* ============ 悬浮操作条（笔记 + 取消单条高亮） ============ */

  function firstRectOf(mark) {
    const rects = mark.getClientRects();
    return rects[0] || mark.getBoundingClientRect();
  }

  function currentSafeZone() {
    if (!hoveredMark) return null;
    const mr = firstRectOf(hoveredMark);
    let left = mr.left, right = mr.right, top = mr.top, bottom = mr.bottom;
    if (hoverBar) {
      const br = hoverBar.getBoundingClientRect();
      left = Math.min(left, br.left);
      right = Math.max(right, br.right);
      top = Math.min(top, br.top);
      bottom = Math.max(bottom, br.bottom);
    }
    return {
      left: left - UNMARK_ZONE_MARGIN,
      right: right + UNMARK_ZONE_MARGIN,
      top: top - UNMARK_ZONE_MARGIN,
      bottom: bottom + UNMARK_ZONE_MARGIN,
    };
  }

  function pointInZone(x, y, zone) {
    return !!zone && x >= zone.left && x <= zone.right && y >= zone.top && y <= zone.bottom;
  }

  function onDocMouseOver(e) {
    if (!enabled) return;
    const mark = eventPath(e).find((node) => node.nodeType === Node.ELEMENT_NODE &&
      node.classList.contains(HL_CLASS));
    if (!mark) return;

    if (!hoveredMark) {
      hoveredMark = mark;
      showHoverBar(mark);
      return;
    }

    if (mark === hoveredMark) {
      clearTimeout(unmarkHideTimer);
      return;
    }

    if (pointInZone(lastMouseX, lastMouseY, currentSafeZone())) return;

    if (switchCandidateMark !== mark) {
      switchCandidateMark = mark;
      clearTimeout(switchCandidateTimer);
      switchCandidateTimer = setTimeout(() => {
        if (switchCandidateMark === mark) {
          hoveredMark = mark;
          showHoverBar(mark);
        }
      }, UNMARK_SWITCH_DELAY);
    }
  }

  function onDocMouseOut(e) {
    if (!e.relatedTarget && !e.toElement) {
      scheduleHideHoverBar();
    }
  }

  function onDocMouseMove(e) {
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    if (!hoveredMark) return;

    if (pointInZone(e.clientX, e.clientY, currentSafeZone())) {
      clearTimeout(unmarkHideTimer);
    } else {
      scheduleHideHoverBar();
    }
  }

  function scheduleHideHoverBar() {
    clearTimeout(unmarkHideTimer);
    unmarkHideTimer = setTimeout(hideHoverBar, UNMARK_HIDE_DELAY);
  }

  function hideHoverBar() {
    unmarkRequest += 1;
    clearTimeout(switchCandidateTimer);
    switchCandidateMark = null;
    if (hoverBar) {
      removeFloatingElement(hoverBar);
      hoverBar = null;
    }
    hoveredMark = null;
  }

  async function showHoverBar(mark) {
    const request = ++unmarkRequest;
    const layer = await prepareFloatingLayer(mark);
    if (request !== unmarkRequest || !enabled || hoveredMark !== mark || !mark.isConnected ||
        layer.ancestors.some((owner) => !isOpenFloatingOwner(owner))) return;
    if (hoverBar) removeFloatingElement(hoverBar);

    const markMode = mark.dataset.twhMode === 'dark' ? 'dark' : 'light';
    const groupId = mark.dataset.twhGroup;
    const record = groupId ? findHighlightRecord(groupId) : null;
    const hasNote = !!(record && record.note && record.note.trim());

    hoverBar = document.createElement('div');
    hoverBar.className = 'twh-hover-bar ' + (markMode === 'light' ? 'twh-theme-light' : 'twh-theme-dark');
    hoverBar.addEventListener('mousedown', (e) => e.preventDefault());

    const noteBtn = document.createElement('button');
    noteBtn.className = 'twh-hover-action' + (hasNote ? ' twh-has-note-dot' : '');
    noteBtn.title = hasNote ? t('hoverViewNoteTip') : t('hoverAddNoteTip');
    noteBtn.innerHTML = HOVER_NOTE_ICON_SVG;
    noteBtn.addEventListener('click', () => {
      hideHoverBar();
      const rec = groupId ? findHighlightRecord(groupId) : null;
      if (rec) {
        showNotePopover(mark, rec, { editing: true });
      }
    });

    const delBtn = document.createElement('button');
    delBtn.className = 'twh-hover-action';
    delBtn.title = t('hoverUnmarkTip');
    delBtn.innerHTML = UNMARK_ICON_SVG;
    delBtn.addEventListener('click', () => {
      unwrapMark(mark);
      hideHoverBar();
    });

    if (!tempOnly) hoverBar.appendChild(noteBtn);
    hoverBar.appendChild(delBtn);

    showFloatingElement(hoverBar, layer, hideHoverBar);
    positionHoverBar(mark);
  }

  function positionHoverBar(mark) {
    if (!hoverBar) return;
    const rects = mark.getClientRects();
    const rect = rects[0] || mark.getBoundingClientRect();

    hoverBar.style.visibility = 'hidden';
    const bw = hoverBar.offsetWidth;
    const bh = hoverBar.offsetHeight;

    let top = rect.top - bh - 6;
    if (top < 0) top = rect.bottom + 6;

    let left = rect.left + rect.width / 2 - bw / 2;
    left = Math.max(4, Math.min(left, window.innerWidth - bw - 4));

    hoverBar.style.left = `${left}px`;
    hoverBar.style.top = `${top}px`;
    hoverBar.style.visibility = 'visible';
  }


  /* ============ 点击带笔记的高亮弹出笔记浮窗 ============ */

  function savePopoverPinState(nextState) {
    notePopoverPinState = {
      pinned: !!nextState.pinned,
      left: typeof nextState.left === 'number' ? nextState.left : null,
      top: typeof nextState.top === 'number' ? nextState.top : null,
    };
    chrome.storage.local.set({ [POPOVER_PIN_KEY]: notePopoverPinState }).catch(() => {});
  }

  function clampPopoverPosition(left, top, pw, ph) {
    const clampedLeft = Math.max(GAP, Math.min(left, Math.max(GAP, window.innerWidth - pw - GAP)));
    const clampedTop = Math.max(GAP, Math.min(top, Math.max(GAP, window.innerHeight - ph - GAP)));
    return { left: clampedLeft, top: clampedTop };
  }

  function hideNotePopover() {
    notePopoverRequest += 1;
    notePopoverGroupId = null;
    notePopoverEditing = false;
    if (notePopoverDragCleanup) {
      notePopoverDragCleanup();
      notePopoverDragCleanup = null;
    }
    if (notePopoverEl) {
      removeFloatingElement(notePopoverEl);
      notePopoverEl = null;
    }
  }

  function keepNotePopoverInViewport() {
    if (!notePopoverEl) return;
    const rect = notePopoverEl.getBoundingClientRect();
    const pos = clampPopoverPosition(rect.left, rect.top, notePopoverEl.offsetWidth, notePopoverEl.offsetHeight);
    notePopoverEl.style.left = `${pos.left}px`;
    notePopoverEl.style.top = `${pos.top}px`;
  }

  async function showNotePopover(mark, record, { editing = false } = {}) {
    const request = ++notePopoverRequest;
    const layer = await prepareFloatingLayer(mark);
    if (
      request !== notePopoverRequest ||
      !enabled ||
      !mark.isConnected ||
      layer.ancestors.some((owner) => !isOpenFloatingOwner(owner))
    ) {
      return;
    }

    hideHoverBar();
    if (notePopoverDragCleanup) {
      notePopoverDragCleanup();
      notePopoverDragCleanup = null;
    }
    if (notePopoverEl) removeFloatingElement(notePopoverEl);

    const markMode = mark.dataset.twhMode === 'dark' ? 'dark' : 'light';
    const recordMarkType = getMarkType(record);
    const isLineMark = recordMarkType === 'underline' || recordMarkType === 'wavy';
    const dotColor = isLineMark
      ? getLineColorForMode(markMode)
      : (markMode === 'dark'
          ? (record.darkColor || DARK_COLORS[2])
          : (record.lightColor || LIGHT_COLORS[2]));

    notePopoverGroupId = record.id;
    notePopoverEditing = !!editing;
    notePopoverEl = document.createElement('div');
    notePopoverEl.className = 'twh-note-popover ' + (markMode === 'light' ? 'twh-theme-light' : 'twh-theme-dark');

    const arrow = document.createElement('div');
    arrow.className = 'twh-arrow';

    const header = document.createElement('div');
    header.className = 'twh-note-popover-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'twh-note-popover-title';

    const dotWrap = document.createElement('div');
    dotWrap.className = 'twh-note-popover-dot-wrap';

    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'twh-note-popover-dot' + (isLineMark ? ' twh-dot-locked' : '');
    if (isLineMark) {
      dot.style.backgroundColor = 'transparent';
      dot.style.borderColor = dotColor;
      dot.style.borderWidth = '2px';
      dot.title = recordMarkType === 'wavy' ? t('extToolsWavyColorLabel') : t('extToolsUnderlineColorLabel');
    } else {
      dot.style.backgroundColor = dotColor;
      dot.title = t('changeColorTip');
    }

    const colorPicker = document.createElement('div');
    colorPicker.className = 'twh-note-color-picker';

    const renderColorPickerOptions = () => {
      colorPicker.innerHTML = '';
      const latestRec = findHighlightRecord(record.id) || record;
      LIGHT_COLORS.forEach((lc, idx) => {
        const dc = DARK_COLORS[idx];
        const opt = document.createElement('button');
        opt.type = 'button';
        opt.className = 'twh-note-color-option' + (latestRec.lightColor === lc ? ' twh-selected' : '');
        opt.style.backgroundColor = markMode === 'dark' ? dc : lc;
        opt.title = t('shortcutTip', { n: idx + 1 });
        opt.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const target = findHighlightRecord(record.id);
          if (target) {
            target.lightColor = lc;
            target.darkColor = dc;
            target.updatedAt = Date.now();
            const page = getPageRecord(currentPageUrl, false);
            if (page) page.updatedAt = Date.now();
            updateGroupVisuals(record.id, { lightColor: lc, darkColor: dc });
            persistData();
            refreshSidebarUI();
          }
          dot.style.backgroundColor = markMode === 'dark' ? dc : lc;
          colorPicker.classList.remove('twh-open');
        });
        colorPicker.appendChild(opt);
      });
    };

    dot.addEventListener('mousedown', (ev) => ev.stopPropagation());
    if (!isLineMark) {
      dot.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const willOpen = !colorPicker.classList.contains('twh-open');
        if (willOpen) renderColorPickerOptions();
        colorPicker.classList.toggle('twh-open', willOpen);
      });
    }
    colorPicker.addEventListener('mousedown', (ev) => ev.stopPropagation());

    dotWrap.appendChild(dot);

    const label = document.createElement('span');
    label.textContent = t('popoverNoteTitle');

    const timeSpan = document.createElement('span');
    timeSpan.className = 'twh-note-popover-time';
    timeSpan.textContent = formatShortTime(record.updatedAt || record.createdAt);

    titleWrap.appendChild(dotWrap);
    titleWrap.appendChild(label);
    titleWrap.appendChild(timeSpan);

    const actions = document.createElement('div');
    actions.className = 'twh-note-popover-actions';

    // 置顶按钮（位于编辑按钮左侧）
    const pinBtn = document.createElement('button');
    pinBtn.className = 'twh-note-popover-btn twh-note-popover-pin' + (notePopoverPinState.pinned ? ' twh-pin-active' : '');
    pinBtn.innerHTML = PIN_ICON_SVG;
    pinBtn.title = notePopoverPinState.pinned ? t('popoverUnpinTip') : t('popoverPinTip');
    pinBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!notePopoverEl) return;
      const nextPinned = !notePopoverPinState.pinned;
      if (nextPinned) {
        const rect = notePopoverEl.getBoundingClientRect();
        savePopoverPinState({ pinned: true, left: Math.round(rect.left), top: Math.round(rect.top) });
        arrow.style.display = 'none';
      } else {
        savePopoverPinState({ pinned: false, left: null, top: null });
      }
      pinBtn.classList.toggle('twh-pin-active', nextPinned);
      pinBtn.title = nextPinned ? t('popoverUnpinTip') : t('popoverPinTip');
    });

    const editBtn = document.createElement('button');
    editBtn.className = 'twh-note-popover-btn twh-note-popover-edit';
    editBtn.textContent = t('popoverEdit');
    editBtn.title = t('popoverEditTip');

    const closeBtn = document.createElement('button');
    closeBtn.className = 'twh-note-popover-btn twh-note-popover-close';
    closeBtn.innerHTML = UNMARK_ICON_SVG;
    closeBtn.title = t('popoverCloseTip');
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      hideNotePopover();
    });

    actions.appendChild(pinBtn);
    actions.appendChild(editBtn);
    actions.appendChild(closeBtn);
    header.appendChild(titleWrap);
    header.appendChild(actions);

    const contentContainer = document.createElement('div');
    contentContainer.className = 'twh-note-popover-content';

    function renderPopoverContent(isEditMode) {
      notePopoverEditing = isEditMode;
      editBtn.style.display = isEditMode ? 'none' : '';
      contentContainer.innerHTML = '';

      const latest = findHighlightRecord(record.id) || record;

      if (!isEditMode) {
        const body = document.createElement('div');
        body.className = 'twh-note-popover-body';
        renderNoteIntoElement(body, latest.note || '');
        contentContainer.appendChild(body);
        requestAnimationFrame(keepNotePopoverInViewport);
        return;
      }

      const editor = document.createElement('div');
      editor.className = 'twh-note-popover-editor';

      // 加粗 / 斜体 / 下划线样式工具栏
      const fmtBar = document.createElement('div');
      fmtBar.className = 'twh-note-popover-fmt-bar';

      const fmtDefs = [
        { cmd: 'bold', html: '<b>B</b>', tipKey: 'fmtBoldTip' },
        { cmd: 'italic', html: '<i>I</i>', tipKey: 'fmtItalicTip' },
        { cmd: 'underline', html: '<u>U</u>', tipKey: 'fmtUnderlineTip' },
        { cmd: 'wavy', tag: 'ins', html: '<span class="twh-fmt-wavy-icon">W</span>', tipKey: 'fmtWavyTip' },
        { cmd: 'strikeThrough', html: '<s>S</s>', tipKey: 'fmtStrikeTip' },
        { cmd: 'shade', tag: 'mark', html: '<span class="twh-fmt-shade-icon">A</span>', tipKey: 'fmtShadeTip' },
      ];
      const fmtBtns = [];

      const editable = document.createElement('div');
      editable.className = 'twh-note-popover-richtext';
      editable.contentEditable = 'true';
      editable.dataset.placeholder = t('notePlaceholder');
      renderNoteIntoElement(editable, latest.note || '');

      const syncFmtStates = () => {
        fmtBtns.forEach(({ btn, cmd, tag }) => {
          let active = false;
          if (tag) {
            active = isSelectionInsideTag(editable, tag);
          } else {
            try {
              active = document.queryCommandState(cmd);
            } catch (e) {
              active = false;
            }
          }
          btn.classList.toggle('twh-fmt-active', !!active);
        });
      };

      fmtDefs.forEach(({ cmd, tag, html, tipKey }) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'twh-note-fmt-btn';
        btn.dataset.fmtCmd = cmd;
        btn.innerHTML = html;
        btn.title = t(tipKey);
        btn.addEventListener('mousedown', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
        });
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (tag) {
            toggleInlineTag(editable, tag);
          } else {
            editable.focus();
            try {
              document.execCommand(cmd, false);
            } catch (e) {
              /* 忽略 */
            }
          }
          syncFmtStates();
        });
        fmtBar.appendChild(btn);
        fmtBtns.push({ btn, cmd, tag });
      });

      // 粘贴时剥离外部网页样式，仅保留纯文本
      editable.addEventListener('paste', (ev) => {
        ev.preventDefault();
        const plain = (ev.clipboardData || window.clipboardData)?.getData('text/plain') || '';
        document.execCommand('insertText', false, plain);
      });
      editable.addEventListener('keyup', syncFmtStates);
      editable.addEventListener('mouseup', syncFmtStates);

      const footer = document.createElement('div');
      footer.className = 'twh-note-popover-edit-footer';

      const hint = document.createElement('span');
      hint.className = 'twh-note-popover-hint';
      hint.textContent = t('popoverSaveHint');

      const btnGroup = document.createElement('div');
      btnGroup.className = 'twh-note-popover-edit-btns';

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'twh-note-popover-btn twh-note-popover-cancel';
      cancelBtn.textContent = t('popoverCancel');

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'twh-note-popover-save';
      saveBtn.textContent = t('popoverSave');

      const commitSave = () => {
        const target = findHighlightRecord(record.id);
        if (!target) {
          hideNotePopover();
          return;
        }
        const cleanedHtml = sanitizeNoteHtml(editable.innerHTML);
        const hasText = !!noteToPlainText(cleanedHtml).trim();
        target.note = cleanedHtml;
        target.updatedAt = Date.now();
        const page = getPageRecord(currentPageUrl, false);
        if (page) page.updatedAt = Date.now();
        updateGroupVisuals(record.id, { hasNote: hasText });
        persistData();
        refreshSidebarUI();
        timeSpan.textContent = formatShortTime(target.updatedAt);

        if (hasText) {
          renderPopoverContent(false);
        } else {
          hideNotePopover();
        }
      };

      const cancelEdit = () => {
        const cur = findHighlightRecord(record.id);
        if (cur && noteToPlainText(cur.note).trim()) {
          renderPopoverContent(false);
        } else {
          hideNotePopover();
        }
      };

      editable.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          commitSave();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          cancelEdit();
        } else if ((e.ctrlKey || e.metaKey) && ['b', 'i', 'u'].includes(e.key.toLowerCase())) {
          setTimeout(syncFmtStates, 0);
        }
      });

      cancelBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        cancelEdit();
      });

      saveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        commitSave();
      });

      btnGroup.appendChild(cancelBtn);
      btnGroup.appendChild(saveBtn);
      footer.appendChild(hint);
      footer.appendChild(btnGroup);
      editor.appendChild(fmtBar);
      editor.appendChild(editable);
      editor.appendChild(footer);
      contentContainer.appendChild(editor);

      requestAnimationFrame(() => {
        keepNotePopoverInViewport();
        editable.focus();
        const range = document.createRange();
        range.selectNodeContents(editable);
        range.collapse(false);
        const sel = window.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(range);
        }
        syncFmtStates();
      });
    }

    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      renderPopoverContent(true);
    });

    notePopoverEl.appendChild(arrow);
    notePopoverEl.appendChild(colorPicker);
    notePopoverEl.appendChild(header);
    notePopoverEl.appendChild(contentContainer);

    // 拖动标题栏移动笔记弹窗
    notePopoverEl.addEventListener('mousedown', (ev) => {
      if (
        colorPicker.classList.contains('twh-open') &&
        !eventIncludes(ev, dotWrap) &&
        !eventIncludes(ev, colorPicker)
      ) {
        colorPicker.classList.remove('twh-open');
      }
    });

    const onHeaderMouseDown = (e) => {
      if (e.button !== 0) return;
      if (eventIncludes(e, actions) || eventIncludes(e, dotWrap)) return;
      colorPicker.classList.remove('twh-open');
      e.preventDefault();
      if (!notePopoverEl) return;

      const rect = notePopoverEl.getBoundingClientRect();
      const offsetX = e.clientX - rect.left;
      const offsetY = e.clientY - rect.top;
      const pw = notePopoverEl.offsetWidth;
      const ph = notePopoverEl.offsetHeight;

      notePopoverEl.classList.add('twh-dragging');
      arrow.style.display = 'none';

      const onMove = (moveEvent) => {
        if (!notePopoverEl) return;
        const pos = clampPopoverPosition(moveEvent.clientX - offsetX, moveEvent.clientY - offsetY, pw, ph);
        notePopoverEl.style.left = `${pos.left}px`;
        notePopoverEl.style.top = `${pos.top}px`;
      };

      const onUp = () => {
        window.removeEventListener('mousemove', onMove, true);
        window.removeEventListener('mouseup', onUp, true);
        notePopoverDragCleanup = null;
        if (!notePopoverEl) return;
        notePopoverEl.classList.remove('twh-dragging');
        if (notePopoverPinState.pinned) {
          const finalRect = notePopoverEl.getBoundingClientRect();
          savePopoverPinState({
            pinned: true,
            left: Math.round(finalRect.left),
            top: Math.round(finalRect.top),
          });
        }
      };

      window.addEventListener('mousemove', onMove, true);
      window.addEventListener('mouseup', onUp, true);
      notePopoverDragCleanup = () => {
        window.removeEventListener('mousemove', onMove, true);
        window.removeEventListener('mouseup', onUp, true);
      };
    };

    header.addEventListener('mousedown', onHeaderMouseDown);

    renderPopoverContent(!!editing);
    showFloatingElement(notePopoverEl, layer, hideNotePopover);
    positionNotePopover(mark);
    requestAnimationFrame(() => notePopoverEl && notePopoverEl.classList.add('twh-visible'));
  }

  function positionNotePopover(mark) {
    if (!notePopoverEl) return;
    notePopoverEl.style.visibility = 'hidden';
    notePopoverEl.style.left = '0px';
    notePopoverEl.style.top = '0px';
    const pw = notePopoverEl.offsetWidth;
    const ph = notePopoverEl.offsetHeight;
    const arrow = notePopoverEl.querySelector('.twh-arrow');

    // 若已置顶并记录了拖动位置，下次弹窗继续显示在上一次拖动的位置
    if (
      notePopoverPinState.pinned &&
      typeof notePopoverPinState.left === 'number' &&
      typeof notePopoverPinState.top === 'number'
    ) {
      const pos = clampPopoverPosition(notePopoverPinState.left, notePopoverPinState.top, pw, ph);
      notePopoverEl.style.left = `${pos.left}px`;
      notePopoverEl.style.top = `${pos.top}px`;
      if (arrow) arrow.style.display = 'none';
      notePopoverEl.style.visibility = 'visible';
      return;
    }

    const rects = mark.getClientRects();
    const rect = rects[0] || mark.getBoundingClientRect();

    let placement = 'below';
    let top = rect.bottom + GAP;
    if (top + ph > window.innerHeight) {
      top = rect.top - ph - GAP;
      placement = 'above';
    }
    if (top < GAP) top = GAP;

    let left = rect.left + rect.width / 2 - pw / 2;
    left = Math.max(GAP, Math.min(left, window.innerWidth - pw - GAP));

    notePopoverEl.style.left = `${left}px`;
    notePopoverEl.style.top = `${top}px`;
    notePopoverEl.style.visibility = 'visible';

    if (arrow) {
      arrow.style.display = '';
      const HALF = 6;
      const MARGIN = 14;
      let center = rect.left + rect.width / 2 - left;
      center = Math.max(MARGIN, Math.min(center, pw - MARGIN));
      arrow.style.left = `${center - HALF}px`;
      arrow.classList.toggle('twh-arrow-up', placement === 'below');
      arrow.classList.toggle('twh-arrow-down', placement === 'above');
    }
  }

  function onRootClick(e) {
    if (!enabled || tempOnly) return;
    if (e.button !== 0) return;
    if (eventPath(e).some(isSidebarNode)) return;
    if (eventIncludes(e, panelEl) || eventIncludes(e, hoverBar) || eventIncludes(e, notePopoverEl)) return;

    const mark = eventPath(e).find(
      (node) => node.nodeType === Node.ELEMENT_NODE && node.classList.contains(HL_CLASS)
    );
    if (!mark) return;

    // 如果用户是在拖拽选中文字，不弹出笔记浮窗
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim()) return;

    const groupId = mark.dataset.twhGroup;
    if (!groupId) return;
    const record = findHighlightRecord(groupId);
    if (!record || !record.note || !record.note.trim()) return;

    if (notePopoverEl && notePopoverGroupId === groupId) {
      hideNotePopover();
      return;
    }
    showNotePopover(mark, record);
  }

  function deleteHighlightById(groupId, fallbackMark = null) {
    removeHighlightGroup(groupId, fallbackMark);
    if (groupId) {
      removeFromHistory(groupId);
      if (!tempOnly) {
        const page = getPageRecord(currentPageUrl, false);
        if (page && Array.isArray(page.highlights)) {
          page.highlights = page.highlights.filter((h) => h.id !== groupId);
          page.updatedAt = Date.now();
          pruneEmptyPage(currentPageUrl);
          persistData();
        }
      }
      if (hoveredMark && hoveredMark.dataset.twhGroup === groupId) {
        hideHoverBar();
      }
      if (notePopoverGroupId === groupId) {
        hideNotePopover();
      }
    }
    if (!tempOnly) refreshSidebarUI();
  }

  function unwrapMark(mark) {
    const groupId = mark.dataset.twhGroup;
    deleteHighlightById(groupId, mark);
  }

  function removeHighlightGroup(groupId, fallbackMark) {
    const marks = new Set(fallbackMark ? [fallbackMark] : []);
    if (groupId) {
      const selector = '.' + HL_CLASS + '[data-twh-group="' + CSS.escape(groupId) + '"]';
      queryAllRoots(selector).forEach((span) => marks.add(span));
      highlightGroups.get(groupId)?.forEach((spans, root) => {
        root.querySelectorAll(selector).forEach((span) => marks.add(span));
        spans.forEach((span) => marks.add(span));
      });
      highlightGroups.delete(groupId);
      expandedCardIds.delete(groupId);
    }
    unwrapHighlights(marks);
  }

  function removeFromHistory(groupId) {
    const idx = highlightHistory.indexOf(groupId);
    if (idx !== -1) highlightHistory.splice(idx, 1);
  }

  function undoLastHighlight() {
    const groupId = highlightHistory.pop();
    if (!groupId) return false;
    deleteHighlightById(groupId);
    return true;
  }

  function scrollToHighlight(groupId) {
    const selector = '.' + HL_CLASS + '[data-twh-group="' + CSS.escape(groupId) + '"]';
    const marks = queryAllRoots(selector);
    const first = marks[0];
    if (!first) return false;
    first.scrollIntoView({ behavior: 'smooth', block: 'center' });
    marks.forEach((span) => {
      span.animate(
        [
          { outline: '2px solid transparent', outlineOffset: '2px' },
          { outline: '2px solid currentColor', outlineOffset: '3px' },
          { outline: '2px solid transparent', outlineOffset: '2px' },
        ],
        { duration: 900, easing: 'ease-in-out' }
      );
    });
    return true;
  }

  /* ============ 侧边栏笔记 UI（独立 Shadow DOM 封装） ============ */

  let sidebarHost = null;
  let sidebarShadow = null;
  let sidebarOpen = false;
  let sidebarTab = 'current'; // 'current' | 'all'
  let sidebarThemeOverride = null; // null | 'light' | 'dark'
  let sidebarFilterNotesOnly = false;
  let sidebarSearchQuery = '';
  let sidebarToastTimer = null;
  let aiExportRunning = false;
  let pageNoteSaveTimer = null;
  let pageNoteExpanded = false;
  const noteSaveTimers = new Map();
  const expandedCardIds = new Set();

  const SIDEBAR_CSS = `
    :host {
      all: initial;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    * { box-sizing: border-box; }

    .hs-root {
      --bg: #ffffff;
      --bg-subtle: #f5f6f8;
      --border: #e5e7eb;
      --text: #1f2328;
      --text-muted: #656d76;
      --accent: #3a3a3d;
      --accent-text: #ffffff;
      --danger: #e5484d;
      --success: #30a46c;
      --shadow: -6px 0 24px rgba(0, 0, 0, 0.14);
      font-size: 13px;
      color: var(--text);
    }
    .hs-root.hs-dark {
      --bg: #1e1e22;
      --bg-subtle: #28282d;
      --border: #36363d;
      --text: #f2f2f5;
      --text-muted: #a1a1aa;
      --accent: #e9e9ec;
      --accent-text: #1e1e22;
      --shadow: -6px 0 28px rgba(0, 0, 0, 0.45);
    }

    .hs-fab {
      position: fixed;
      right: 0;
      top: 50%;
      transform: translateY(-50%);
      z-index: 2147483645;
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 8px 10px 8px 12px;
      border: 1px solid var(--border);
      border-right: none;
      border-radius: 999px 0 0 999px;
      background: var(--bg);
      color: var(--text);
      box-shadow: -2px 2px 12px rgba(0, 0, 0, 0.14);
      cursor: pointer;
      font-size: 12px;
      font-weight: 600;
      transition: transform 0.15s ease, opacity 0.15s ease;
    }
    .hs-fab:hover {
      transform: translateY(-50%) translateX(-2px);
    }
    .hs-fab.hs-hidden {
      display: none;
    }
    .hs-fab-icon {
      width: 16px;
      height: 16px;
      border-radius: 3px;
      object-fit: contain;
      flex-shrink: 0;
      display: block;
    }

    .hs-drawer {
      position: fixed;
      top: 0;
      right: 0;
      width: 360px;
      max-width: 92vw;
      height: 100vh;
      z-index: 2147483646;
      background: var(--bg);
      color: var(--text);
      border-left: 1px solid var(--border);
      box-shadow: var(--shadow);
      display: flex;
      flex-direction: column;
      transform: translateX(100%);
      transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .hs-drawer.hs-open {
      transform: translateX(0);
    }

    .hs-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 14px;
      border-bottom: 1px solid var(--border);
      gap: 8px;
      flex-shrink: 0;
    }
    .hs-title-wrap {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .hs-title-icon {
      width: 18px;
      height: 18px;
      border-radius: 4px;
      flex-shrink: 0;
      display: block;
    }
    .hs-title {
      font-size: 14px;
      font-weight: 600;
      margin: 0;
    }
    .hs-count {
      font-size: 11px;
      padding: 1px 7px;
      border-radius: 999px;
      background: var(--bg-subtle);
      color: var(--text-muted);
    }
    .hs-header-actions {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .hs-icon-btn {
      width: 28px;
      height: 28px;
      border-radius: 7px;
      border: none;
      background: transparent;
      color: var(--text-muted);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0;
    }
    .hs-icon-btn:hover {
      background: var(--bg-subtle);
      color: var(--text);
    }

    .hs-toast {
      margin: 8px 14px 0;
      padding: 7px 10px;
      border-radius: 8px;
      font-size: 12px;
      background: var(--bg-subtle);
      color: var(--text);
      display: none;
    }
    .hs-toast.hs-show { display: block; }
    .hs-toast.hs-ok { background: rgba(48, 164, 108, 0.15); color: var(--success); }
    .hs-toast.hs-err { background: rgba(229, 72, 77, 0.15); color: var(--danger); }

    .hs-tabs {
      display: flex;
      padding: 8px 14px 0;
      gap: 6px;
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }
    .hs-tab {
      flex: 1;
      padding: 8px 6px;
      border: none;
      border-bottom: 2px solid transparent;
      background: transparent;
      color: var(--text-muted);
      font-size: 12.5px;
      font-weight: 500;
      cursor: pointer;
      text-align: center;
    }
    .hs-tab.hs-active {
      color: var(--text);
      border-bottom-color: var(--text);
    }

    .hs-body {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 12px 14px 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .hs-body > * {
      flex-shrink: 0;
    }

    .hs-page-note-box {
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px;
    }
    .hs-page-note-box.hs-collapsed {
      padding: 7px 10px;
    }
    .hs-page-note-box.hs-collapsed .hs-section-label {
      margin-bottom: 0;
    }
    .hs-page-note-box.hs-collapsed .hs-textarea {
      display: none;
    }
    .hs-page-note-header {
      cursor: pointer;
      user-select: none;
    }
    .hs-page-note-actions {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .hs-section-label {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--text-muted);
      margin-bottom: 6px;
    }
    .hs-textarea {
      width: 100%;
      min-height: 56px;
      resize: vertical;
      border: 1px solid var(--border);
      border-radius: 7px;
      background: var(--bg);
      color: var(--text);
      font-family: inherit;
      font-size: 12.5px;
      line-height: 1.5;
      padding: 7px 9px;
      outline: none;
    }
    .hs-textarea:focus {
      border-color: var(--text-muted);
    }
    .hs-fmt-bar {
      display: flex;
      align-items: center;
      gap: 3px;
      margin-bottom: 4px;
    }
    .hs-fmt-btn {
      width: 22px;
      height: 22px;
      border-radius: 5px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--text-muted);
      font-size: 12px;
      font-family: Georgia, "Times New Roman", serif;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
    }
    .hs-fmt-btn:hover {
      background: var(--bg-subtle);
      color: var(--text);
    }
    .hs-richtext {
      width: 100%;
      min-height: 54px;
      max-height: 180px;
      overflow-y: auto;
      border: 1px solid var(--border);
      border-radius: 7px;
      background: var(--bg);
      color: var(--text);
      font-family: inherit;
      font-size: 12.5px;
      line-height: 1.5;
      padding: 7px 9px;
      outline: none;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .hs-richtext:focus {
      border-color: var(--text-muted);
    }
    .hs-richtext:empty::before {
      content: attr(data-placeholder);
      color: var(--text-muted);
      opacity: 0.7;
      pointer-events: none;
    }
    .hs-richtext b, .hs-richtext strong { font-weight: 700; }
    .hs-richtext i, .hs-richtext em { font-style: italic; }
    .hs-richtext u { text-decoration: underline; text-underline-offset: 2px; }
    .hs-richtext s, .hs-richtext strike { text-decoration: line-through; }
    .hs-richtext ins { text-decoration: underline wavy #e5484d; text-underline-offset: 2px; }
    .hs-richtext mark { background: rgba(255, 224, 102, 0.58); color: inherit; border-radius: 3px; padding: 0 2px; }
    .hs-root.hs-dark .hs-richtext mark { background: rgba(255, 212, 59, 0.32); }
    .hs-fmt-wavy { text-decoration: underline wavy #e5484d; text-underline-offset: 1px; }
    .hs-fmt-shade { display: inline-block; line-height: 1.1; padding: 1px 4px; border-radius: 3px; background: rgba(255, 212, 59, 0.55); color: inherit; }

    .hs-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .hs-filter-group {
      display: inline-flex;
      background: var(--bg-subtle);
      border-radius: 7px;
      padding: 2px;
    }
    .hs-filter-btn {
      border: none;
      background: transparent;
      color: var(--text-muted);
      font-size: 11.5px;
      padding: 4px 9px;
      border-radius: 5px;
      cursor: pointer;
    }
    .hs-filter-btn.hs-active {
      background: var(--bg);
      color: var(--text);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    }
    .hs-export-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
    }
    .hs-export-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--text-muted);
      font-size: 11.5px;
      padding: 4px 8px;
      border-radius: 6px;
      cursor: pointer;
      transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
    }
    .hs-export-btn:hover {
      background: var(--bg-subtle);
      color: var(--text);
    }
    .hs-export-menu {
      position: absolute;
      right: 0;
      top: calc(100% + 5px);
      min-width: 184px;
      padding: 4px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg);
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.14);
      display: none;
      flex-direction: column;
      gap: 2px;
      z-index: 20;
    }
    .hs-export-filter-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      padding: 5px 6px 6px;
      margin-bottom: 2px;
      border-bottom: 1px solid var(--border);
      flex-wrap: wrap;
    }
    .hs-export-swatch {
      position: relative;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      border: 1.5px solid rgba(0, 0, 0, 0.18);
      padding: 0;
      cursor: pointer;
      flex-shrink: 0;
      transition: transform 0.12s ease, opacity 0.12s ease;
    }
    .hs-root.hs-dark .hs-export-swatch {
      border-color: rgba(255, 255, 255, 0.28);
    }
    .hs-export-swatch:hover {
      transform: scale(1.15);
    }
    .hs-export-swatch.hs-off {
      opacity: 0.26;
      filter: grayscale(0.4);
    }
    .hs-export-swatch.hs-off::after,
    .hs-export-line-toggle.hs-off::after {
      content: '';
      position: absolute;
      left: 1px;
      right: 1px;
      top: 50%;
      height: 1.5px;
      background: var(--text);
      transform: translateY(-50%) rotate(-45deg);
      pointer-events: none;
    }
    .hs-export-filter-divider {
      width: 1px;
      height: 14px;
      background: var(--border);
      margin: 0 1px;
      flex-shrink: 0;
    }
    .hs-export-line-toggle {
      position: relative;
      width: 18px;
      height: 18px;
      border-radius: 4px;
      border: 1px solid var(--border);
      background: transparent;
      color: var(--text);
      font-family: Georgia, "Times New Roman", serif;
      font-size: 11px;
      font-weight: 700;
      line-height: 1;
      padding: 0;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: transform 0.12s ease, opacity 0.12s ease, background 0.12s ease;
    }
    .hs-export-line-toggle:hover {
      background: var(--bg-subtle);
      transform: scale(1.1);
    }
    .hs-export-line-toggle.hs-off {
      opacity: 0.28;
    }
    .hs-root.hs-dark .hs-export-menu {
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
    }
    .hs-export-menu.hs-open {
      display: flex;
    }
    .hs-export-item {
      border: none;
      background: transparent;
      color: var(--text);
      font-size: 12px;
      text-align: left;
      padding: 6px 9px;
      border-radius: 6px;
      cursor: pointer;
      white-space: nowrap;
    }
    .hs-export-item:hover {
      background: var(--bg-subtle);
    }
    .hs-export-item-ai {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .hs-export-chevron {
      display: none;
      align-items: center;
      color: var(--text-muted);
      transition: transform 0.15s ease;
      flex-shrink: 0;
    }
    .hs-export-item-ai.hs-has-prompts .hs-export-chevron {
      display: inline-flex;
    }
    .hs-export-item-ai.hs-expanded .hs-export-chevron {
      transform: rotate(90deg);
    }
    .hs-export-sublist {
      display: none;
      flex-direction: column;
      gap: 2px;
      margin-top: 2px;
      padding-top: 4px;
      border-top: 1px solid var(--border);
    }
    .hs-export-sublist.hs-open {
      display: flex;
    }
    .hs-export-subitem {
      position: relative;
      border: none;
      background: transparent;
      color: var(--text-muted);
      font-size: 11.5px;
      text-align: left;
      padding: 5px 9px 5px 14px;
      border-radius: 6px;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 220px;
    }
    .hs-export-subitem:hover {
      background: var(--bg-subtle);
      color: var(--text);
    }
    .hs-export-subitem.hs-active {
      color: var(--text);
      font-weight: 600;
    }
    .hs-export-subitem.hs-active::before {
      content: '';
      position: absolute;
      left: 5px;
      top: 5px;
      bottom: 5px;
      width: 3px;
      border-radius: 999px;
      background: #D3EF06;
    }

    .hs-search {
      width: 100%;
      padding: 8px 10px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg-subtle);
      color: var(--text);
      font-size: 12.5px;
      outline: none;
    }
    .hs-search:focus {
      border-color: var(--text-muted);
      background: var(--bg);
    }

    .hs-card-list {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .hs-card {
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--bg);
      overflow: hidden;
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      transition: box-shadow 0.15s ease, opacity 0.15s ease;
    }
    .hs-card.hs-card-line {
      background: transparent;
    }
    .hs-card.hs-dragging {
      opacity: 0.58;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.2);
      z-index: 5;
    }
    .hs-card.hs-focused {
      border-color: var(--text);
      box-shadow: 0 0 0 1px var(--text);
    }
    .hs-quote {
      padding: 5px 6px 5px 8px;
      background: #FFF2B8;
      color: var(--text);
      font-size: 12.5px;
      line-height: 18px;
      cursor: pointer;
      word-break: break-word;
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 5px;
    }
    .hs-quote:hover {
      filter: brightness(0.97);
    }
    .hs-card.hs-card-line .hs-quote {
      background: transparent;
    }
    .hs-card.hs-card-line .hs-quote:hover {
      filter: none;
      background: var(--bg-subtle);
    }
    .hs-drag-handle {
      flex-shrink: 0;
      width: 14px;
      height: 18px;
      border: none;
      background: transparent;
      color: var(--text);
      opacity: 0.42;
      cursor: grab;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      margin-left: -2px;
      touch-action: none;
      transition: opacity 0.14s ease;
    }
    .hs-drag-handle:hover {
      opacity: 0.9;
    }
    .hs-card.hs-dragging .hs-drag-handle {
      cursor: grabbing;
      opacity: 1;
    }
    .hs-quote-text {
      flex: 1;
      min-width: 0;
    }
    .hs-card-toggle {
      flex-shrink: 0;
      width: 18px;
      height: 18px;
      margin-top: 0;
      border: none;
      border-radius: 6px;
      background: transparent;
      color: var(--text);
      opacity: 0.68;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      transition: background 0.15s ease, opacity 0.15s ease;
    }
    .hs-card-toggle:hover {
      background: rgba(0, 0, 0, 0.08);
      opacity: 1;
    }
    .hs-root.hs-dark .hs-card-toggle:hover {
      background: rgba(255, 255, 255, 0.14);
    }
    .hs-card-toggle svg {
      transition: transform 0.18s ease;
    }
    .hs-card-toggle.hs-expanded svg {
      transform: rotate(180deg);
    }
    .hs-note-preview {
      padding: 5px 10px;
      font-size: 12.5px;
      line-height: 1.5;
      color: var(--text);
      white-space: pre-wrap;
      word-break: break-word;
      cursor: pointer;
      transition: background 0.15s ease;
    }
    .hs-note-preview:hover {
      background: var(--bg-subtle);
    }
    .hs-note-preview.hs-hidden {
      display: none;
    }
    .hs-note-preview b, .hs-note-preview strong { font-weight: 700; }
    .hs-note-preview i, .hs-note-preview em { font-style: italic; }
    .hs-note-preview u { text-decoration: underline; text-underline-offset: 2px; }
    .hs-note-preview s, .hs-note-preview strike { text-decoration: line-through; }
    .hs-note-preview ins { text-decoration: underline wavy #e5484d; text-underline-offset: 2px; }
    .hs-note-preview mark { background: rgba(255, 224, 102, 0.58); color: inherit; border-radius: 3px; padding: 0 2px; }
    .hs-root.hs-dark .hs-note-preview mark { background: rgba(255, 212, 59, 0.32); }
    .hs-card-body {
      padding: 5px 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .hs-card-body.hs-hidden {
      display: none;
    }
    .hs-card-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .hs-mini-swatches {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .hs-mini-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      border: 1px solid rgba(0, 0, 0, 0.18);
      cursor: pointer;
      padding: 0;
    }
    .hs-mini-dot.hs-selected {
      transform: scale(1.22);
      box-shadow: 0 0 0 1.5px var(--text);
    }
    .hs-card-meta {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      color: var(--text-muted);
    }
    .hs-text-btn {
      border: none;
      background: transparent;
      color: var(--text-muted);
      font-size: 11.5px;
      cursor: pointer;
      padding: 2px 5px;
      border-radius: 5px;
    }
    .hs-text-btn:hover {
      background: var(--bg-subtle);
      color: var(--text);
    }
    .hs-text-btn.hs-danger:hover {
      color: var(--danger);
    }
    .hs-confirm-group {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .hs-text-btn.hs-confirm-yes {
      background: rgba(229, 72, 77, 0.14);
      color: var(--danger);
      font-weight: 600;
      padding: 2px 7px;
    }
    .hs-text-btn.hs-confirm-yes:hover {
      background: rgba(229, 72, 77, 0.14);
      color: #ff6368;
    }

    .hs-page-item {
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px 11px;
      background: var(--bg);
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex-shrink: 0;
    }
    .hs-page-item-title {
      font-size: 13px;
      font-weight: 600;
      color: var(--text);
      text-decoration: none;
      word-break: break-word;
    }
    .hs-page-item-title:hover {
      text-decoration: underline;
    }
    .hs-page-item-url {
      font-size: 11px;
      color: var(--text-muted);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .hs-page-preview {
      font-size: 12px;
      color: var(--text-muted);
      border-left: 3px solid var(--border);
      padding-left: 8px;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .hs-empty {
      text-align: center;
      padding: 36px 16px;
      color: var(--text-muted);
      font-size: 12.5px;
      line-height: 1.7;
    }
  `;

  function ensureSidebarHost() {
    if (sidebarHost && sidebarHost.isConnected) return;
    sidebarHost = document.createElement('div');
    sidebarHost.id = SIDEBAR_HOST_ID;
    sidebarShadow = sidebarHost.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = SIDEBAR_CSS;
    sidebarShadow.appendChild(style);

    const root = document.createElement('div');
    root.className = 'hs-root';
    root.innerHTML = `
      <button class="hs-fab hs-hidden" id="hsFab" title="打开 Hyliter 笔记侧边栏">
        <img class="hs-fab-icon" id="hsFabIcon" alt="Hyliter" />
        <span id="hsFabCount">0</span>
      </button>
      <aside class="hs-drawer" id="hsDrawer" aria-label="Hyliter 笔记侧边栏">
        <div class="hs-header">
          <div class="hs-title-wrap">
            <img class="hs-title-icon" id="hsTitleIcon" alt="Hyliter" />
            <h2 class="hs-title" id="hsTitle">Hyliter</h2>
          </div>
          <div class="hs-header-actions">
            <button class="hs-icon-btn" id="hsBackupBtn" title="立即备份到 WebDAV">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"></path>
                <polyline points="12 12 12 17"></polyline>
                <polyline points="9.5 14.5 12 12 14.5 14.5"></polyline>
              </svg>
            </button>
            <button class="hs-icon-btn" id="hsThemeBtn" title="切换到深色模式"></button>
            <button class="hs-icon-btn" id="hsSettingsBtn" title="设置与 WebDAV 备份">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="3"></circle>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
              </svg>
            </button>
            <button class="hs-icon-btn" id="hsCloseBtn" title="收起侧边栏 (Esc)">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
                <path d="M6 6L18 18M18 6L6 18"></path>
              </svg>
            </button>
          </div>
        </div>
        <div class="hs-toast" id="hsToast"></div>
        <div class="hs-tabs">
          <button class="hs-tab hs-active" id="hsTabCurrent">当前页面</button>
          <button class="hs-tab" id="hsTabAll">全部页面</button>
        </div>
        <div class="hs-body" id="hsBody"></div>
      </aside>
    `;
    sidebarShadow.appendChild(root);
    (document.documentElement || document.body).appendChild(sidebarHost);

    // 绑定固定控件事件
    const iconUrl = chrome.runtime.getURL('ico48.png');
    const titleIconEl = sidebarShadow.getElementById('hsTitleIcon');
    if (titleIconEl) titleIconEl.src = iconUrl;
    const fabIconEl = sidebarShadow.getElementById('hsFabIcon');
    if (fabIconEl) fabIconEl.src = iconUrl;
    sidebarShadow.getElementById('hsFab').addEventListener('click', () => openSidebar());
    sidebarShadow.getElementById('hsCloseBtn').addEventListener('click', closeSidebar);
    sidebarShadow.getElementById('hsSettingsBtn').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'HYLITER_OPEN_OPTIONS' }).catch(() => {});
    });
    sidebarShadow.getElementById('hsBackupBtn').addEventListener('click', triggerQuickBackup);
    sidebarShadow.getElementById('hsThemeBtn').addEventListener('click', () => {
      const nextTheme = getEffectiveSidebarTheme() === 'dark' ? 'light' : 'dark';
      sidebarThemeOverride = nextTheme;
      chrome.storage.local.set({ [SIDEBAR_THEME_KEY]: nextTheme }).catch(() => {});
      refreshSidebarUI();
    });
    sidebarShadow.getElementById('hsTabCurrent').addEventListener('click', () => {
      sidebarTab = 'current';
      refreshSidebarUI();
    });
    sidebarShadow.getElementById('hsTabAll').addEventListener('click', () => {
      sidebarTab = 'all';
      refreshSidebarUI();
    });
  }

  function showSidebarToast(msg, type = 'ok', duration = 3500) {
    ensureSidebarHost();
    const toast = sidebarShadow.getElementById('hsToast');
    clearTimeout(sidebarToastTimer);
    toast.textContent = msg;
    toast.className = `hs-toast hs-show ${type === 'err' ? 'hs-err' : 'hs-ok'}`;
    if (duration > 0) {
      sidebarToastTimer = setTimeout(() => {
        toast.className = 'hs-toast';
      }, duration);
    }
  }

  async function triggerQuickBackup() {
    showSidebarToast(t('toastBackingUp'), 'ok');
    try {
      const res = await chrome.runtime.sendMessage({ type: 'HYLITER_WEBDAV_BACKUP' });
      if (res && res.ok) {
        showSidebarToast(t('toastBackupOk', { path: res.remotePath }), 'ok');
      } else {
        const errMsg = (res && res.error) || t('toastBackupFail');
        showSidebarToast(errMsg, 'err');
      }
    } catch (e) {
      showSidebarToast(t('toastBgError'), 'err');
    }
  }

  function getEffectiveSidebarTheme() {
    if (sidebarThemeOverride === 'light' || sidebarThemeOverride === 'dark') {
      return sidebarThemeOverride;
    }
    return detectPageTheme();
  }

  function updateSidebarThemeBtn(isDark) {
    if (!sidebarShadow) return;
    const btn = sidebarShadow.getElementById('hsThemeBtn');
    if (!btn) return;
    btn.title = isDark ? t('sidebarSwitchLightTip') : t('sidebarSwitchDarkTip');
    btn.setAttribute('aria-label', btn.title);
    btn.innerHTML = isDark
      ? `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"></path></svg>`
      : `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;
  }

  function openSidebar({ tab = null, focusHighlightId = null } = {}) {
    if (tempOnly) return;
    ensureSidebarHost();
    if (tab) sidebarTab = tab;
    sidebarOpen = true;
    const isDark = getEffectiveSidebarTheme() === 'dark';
    const root = sidebarShadow.querySelector('.hs-root');
    root.classList.toggle('hs-dark', isDark);
    updateSidebarThemeBtn(isDark);
    sidebarShadow.getElementById('hsDrawer').classList.add('hs-open');
    refreshSidebarUI(focusHighlightId);
  }

  function closeSidebar() {
    sidebarOpen = false;
    expandedCardIds.clear();
    if (!sidebarShadow) return;
    sidebarShadow.getElementById('hsDrawer').classList.remove('hs-open');
    updateFabVisibility();
  }

  function toggleSidebar() {
    if (sidebarOpen) closeSidebar();
    else openSidebar();
  }

  function updateFabVisibility() {
    if (!sidebarShadow) return;
    const fab = sidebarShadow.getElementById('hsFab');
    const fabCount = sidebarShadow.getElementById('hsFabCount');
    const page = getPageRecord(currentPageUrl, false);
    const hlCount = page && Array.isArray(page.highlights) ? page.highlights.length : 0;
    const hasPageNote = !!(page && page.pageNote && page.pageNote.trim());
    const total = hlCount + (hasPageNote ? 1 : 0);

    fabCount.textContent = String(hlCount || (hasPageNote ? 1 : 0));
    const shouldShow = enabled && !tempOnly && !sidebarOpen && total > 0;
    fab.classList.toggle('hs-hidden', !shouldShow);
  }

  function formatShortTime(ts) {
    if (!ts) return '';
    try {
      const d = new Date(ts);
      const pad = (n) => String(n).padStart(2, '0');
      return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    } catch (e) {
      return '';
    }
  }

  function refreshSidebarUI(focusHighlightId = null) {
    ensureSidebarHost();
    const isDark = getEffectiveSidebarTheme() === 'dark';
    const root = sidebarShadow.querySelector('.hs-root');
    root.classList.toggle('hs-dark', isDark);
    updateSidebarThemeBtn(isDark);

    const page = getPageRecord(currentPageUrl, false);
    const hlList = (page && Array.isArray(page.highlights)) ? page.highlights : [];
    const allPages = Object.values((hyliterData && hyliterData.pages) || {});

    const titleEl = sidebarShadow.getElementById('hsTitle');
    if (titleEl) titleEl.textContent = 'Hyliter';
    const drawerEl = sidebarShadow.getElementById('hsDrawer');
    if (drawerEl) drawerEl.setAttribute('aria-label', t('sidebarTitle'));
    sidebarShadow.getElementById('hsFab').title = t('sidebarFabTip');
    sidebarShadow.getElementById('hsBackupBtn').title = t('sidebarQuickBackupTip');
    sidebarShadow.getElementById('hsSettingsBtn').title = t('sidebarSettingsTip');
    sidebarShadow.getElementById('hsCloseBtn').title = t('sidebarCloseTip');
    const tabCurrent = sidebarShadow.getElementById('hsTabCurrent');
    const tabAll = sidebarShadow.getElementById('hsTabAll');
    tabCurrent.textContent = t('tabCurrentPage', { n: hlList.length });
    tabAll.textContent = t('tabAllPages', { n: allPages.length });
    tabCurrent.classList.toggle('hs-active', sidebarTab === 'current');
    tabAll.classList.toggle('hs-active', sidebarTab === 'all');

    updateFabVisibility();

    if (!sidebarOpen) return;

    const body = sidebarShadow.getElementById('hsBody');
    body.innerHTML = '';

    if (sidebarTab === 'current') {
      renderCurrentPageTab(body, page, hlList, focusHighlightId);
    } else {
      renderAllPagesTab(body, allPages);
    }
  }

  function renderCurrentPageTab(container, page, hlList, focusHighlightId) {
    // 1. 页面级笔记
    const pageNoteBox = document.createElement('div');
    pageNoteBox.className = 'hs-page-note-box' + (pageNoteExpanded ? '' : ' hs-collapsed');
    pageNoteBox.innerHTML = `
      <div class="hs-section-label hs-page-note-header" id="hsPageNoteHeader">
        <span>${t('pageNoteLabel')}</span>
        <span class="hs-page-note-actions">
          <span id="hsPageNoteState" style="font-weight:400;"></span>
          <button type="button" class="hs-card-toggle${pageNoteExpanded ? ' hs-expanded' : ''}" id="hsPageNoteToggle" title="${pageNoteExpanded ? t('cardCollapseTip') : t('cardExpandTip')}" aria-label="${pageNoteExpanded ? t('cardCollapseTip') : t('cardExpandTip')}">
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
          </button>
        </span>
      </div>
      <textarea class="hs-textarea" id="hsPageNoteInput" placeholder="${t('pageNotePlaceholder')}"></textarea>
    `;
    const pageNoteHeader = pageNoteBox.querySelector('#hsPageNoteHeader');
    const pageNoteToggle = pageNoteBox.querySelector('#hsPageNoteToggle');
    const pageNoteInput = pageNoteBox.querySelector('#hsPageNoteInput');
    const pageNoteState = pageNoteBox.querySelector('#hsPageNoteState');
    const togglePageNoteBox = () => {
      pageNoteExpanded = !pageNoteExpanded;
      pageNoteBox.classList.toggle('hs-collapsed', !pageNoteExpanded);
      pageNoteToggle.classList.toggle('hs-expanded', pageNoteExpanded);
      const tip = pageNoteExpanded ? t('cardCollapseTip') : t('cardExpandTip');
      pageNoteToggle.title = tip;
      pageNoteToggle.setAttribute('aria-label', tip);
      if (pageNoteExpanded) pageNoteInput.focus();
    };
    pageNoteHeader.addEventListener('click', togglePageNoteBox);
    pageNoteInput.value = (page && page.pageNote) || '';
    const savePageNoteNow = () => {
      clearTimeout(pageNoteSaveTimer);
      const rec = getPageRecord(currentPageUrl, true);
      rec.title = document.title || rec.title || currentPageUrl;
      rec.pageNote = pageNoteInput.value;
      rec.updatedAt = Date.now();
      pruneEmptyPage(currentPageUrl);
      persistData();
      pageNoteState.textContent = t('autoSaved');
      updateFabVisibility();
    };
    pageNoteInput.addEventListener('input', () => {
      pageNoteState.textContent = t('saving');
      clearTimeout(pageNoteSaveTimer);
      pageNoteSaveTimer = setTimeout(savePageNoteNow, 350);
    });
    pageNoteInput.addEventListener('blur', savePageNoteNow);
    container.appendChild(pageNoteBox);

    // 2. 筛选栏与导出按钮
    const downloadExportFile = async (content, filename, mimeType = 'text/plain') => {
      try {
        const res = await chrome.runtime.sendMessage({
          type: 'HYLITER_DOWNLOAD_FILE',
          content,
          filename,
          mimeType,
        });
        if (res && res.ok) return true;
      } catch (e) {
        /* 后台下载不可用时回退到浏览器本地触发下载 */
      }
      const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    };

    const buildSafeExportTitle = (rawTitle, maxLen = 160) => {
      const cleaned = String(rawTitle || '')
        .replace(/[\\/:*?"<>|\x00-\x1f]/g, '_')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/[. ]+$/, '');
      if (!cleaned) return 'hyliter';
      if (cleaned.length <= maxLen) return cleaned;
      let cut = cleaned.slice(0, maxLen);
      const nextChar = cleaned[maxLen] || '';
      if (/[A-Za-z0-9]/.test(cut[cut.length - 1] || '') && /[A-Za-z0-9]/.test(nextChar)) {
        const lastSpace = cut.lastIndexOf(' ');
        if (lastSpace >= Math.floor(maxLen * 0.6)) {
          cut = cut.slice(0, lastSpace);
        }
      }
      return cut.replace(/[. \-_]+$/, '') || 'hyliter';
    };

    const exportCurrentPageTxt = async ({ includeSentence = false, includeNotes = false } = {}) => {
      const latestPage = getPageRecord(currentPageUrl, false) || page;
      const allHighlights = (latestPage && Array.isArray(latestPage.highlights)) ? latestPage.highlights : [];
      const latestHighlights = allHighlights.filter(isHighlightAllowedForExport);
      const pageNoteText = (latestPage && latestPage.pageNote || '').trim();

      if (!latestHighlights.length && !(includeNotes && pageNoteText)) {
        showSidebarToast(allHighlights.length ? t('exportFilteredEmptyToast') : t('exportEmptyToast'), 'err');
        return;
      }

      const pageTitle = (document.title || (latestPage && latestPage.title) || 'Hyliter').trim();
      const lines = [pageTitle, currentPageUrl, ''];

      if (includeNotes && pageNoteText) {
        lines.push(`[${t('pageNoteLabel')}]`);
        lines.push(pageNoteText);
        lines.push('');
      }

      let backfilled = false;
      const composedCache = { value: null };
      latestHighlights.forEach((h) => {
        const hlText = String(h.text || '').trim();
        lines.push(hlText);
        if (includeSentence && hlText) {
          let sentence = cleanSentenceLeadingParaNum(String(h.sentence || '').trim(), hlText);
          if (!sentence || isLikelyClippedAnchorFragment(h, sentence)) {
            const resolved = resolveHighlightSentenceForExport(h, composedCache);
            if (resolved) {
              sentence = resolved;
              if (h.sentence !== resolved) {
                h.sentence = resolved;
                backfilled = true;
              }
            }
          } else if (h.sentence !== sentence) {
            h.sentence = sentence;
            backfilled = true;
          }
          if (sentence) {
            lines.push(`${t('exportSentencePrefix')}${sentence}`);
          }
        }
        if (includeNotes) {
          const noteText = noteToPlainText(h.note).trim();
          if (noteText) {
            lines.push(includeSentence ? `${t('exportNotePrefix')}${noteText}` : noteText);
          }
        }
        lines.push('');
      });

      if (backfilled) {
        persistData();
      }

      const content = lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
      const safeTitle = buildSafeExportTitle(pageTitle, 160);
      let prefix = '[Highlights]';
      if (includeSentence && includeNotes) prefix = '[Highlights, Context and Notes]';
      else if (includeSentence) prefix = '[Highlights and Context]';
      else if (includeNotes) prefix = '[Highlights and Notes]';
      const filename = `${prefix} ${safeTitle}.txt`;

      await downloadExportFile(content, filename, 'text/plain');
      showSidebarToast(t('exportSuccessToast'), 'ok');
    };

    const exportCurrentPageAiMd = async (promptId) => {
      if (aiExportRunning) {
        showSidebarToast(t('exportAiProcessingToast'), 'ok', 0);
        return;
      }
      const latestPage = getPageRecord(currentPageUrl, false) || page;
      const allHighlights = (latestPage && Array.isArray(latestPage.highlights)) ? latestPage.highlights : [];
      const latestHighlights = allHighlights.filter(isHighlightAllowedForExport);
      let backfilled = false;
      const composedCache = { value: null };
      const items = latestHighlights
        .map((h) => {
          const text = String(h.text || '').trim();
          let sentence = cleanSentenceLeadingParaNum(String(h.sentence || '').trim(), text);
          if (sentence && h.sentence !== sentence) {
            h.sentence = sentence;
            backfilled = true;
          }
          const needsResolve = text && (!sentence || isLikelyClippedAnchorFragment(h, sentence));
          if (needsResolve) {
            const resolved = resolveHighlightSentenceForExport(h, composedCache);
            if (resolved) {
              sentence = resolved;
              if (h.sentence !== resolved) {
                h.sentence = resolved;
                backfilled = true;
              }
            } else if (isLikelyClippedAnchorFragment(h, sentence)) {
              sentence = '';
              h.sentence = '';
              backfilled = true;
            }
          }
          return { text, sentence };
        })
        .filter((h) => h.text);
      if (backfilled) {
        persistData();
      }
      if (!items.length) {
        showSidebarToast(allHighlights.length ? t('exportFilteredEmptyToast') : t('exportEmptyToast'), 'err');
        return;
      }

      aiExportRunning = true;
      const pageTitle = (document.title || (latestPage && latestPage.title) || 'Hyliter').trim();
      showSidebarToast(t('exportAiProcessingToast'), 'ok', 0);

      try {
        const res = await chrome.runtime.sendMessage({
          type: 'HYLITER_AI_PROCESS_HIGHLIGHTS',
          pageTitle,
          pageUrl: currentPageUrl,
          highlights: items,
          promptId: promptId || '',
        });
        if (!res || !res.ok || !res.markdown) {
          const errMsg = (res && res.error) || t('toastBgError');
          if (/Missing API Key/i.test(errMsg)) {
            showSidebarToast(t('exportAiMissingKeyToast'), 'err');
          } else {
            showSidebarToast(t('exportAiFailToast', { err: errMsg }), 'err');
          }
          return;
        }
        const rawModelId = String(res.modelId || '').trim();
        const safeModelId = rawModelId
          ? rawModelId
              .replace(/[\\/:*?"<>|\x00-\x1f]/g, '-')
              .replace(/\s+/g, '-')
              .replace(/[. \-_]+$/, '')
              .slice(0, 60)
              .replace(/[. \-_]+$/, '')
          : '';
        const safeTitle = buildSafeExportTitle(pageTitle, safeModelId ? 140 : 160);
        const rawMd = res.markdown.trim();
        const hasOwnH1 = /^#\s+/.test(rawMd);
        const mdContent = hasOwnH1
          ? `${rawMd}\n`
          : `# ${pageTitle}\n\n> ${currentPageUrl}\n\n${rawMd}\n`;
        const filename = safeModelId ? `[AI] ${safeTitle}_${safeModelId}.md` : `[AI] ${safeTitle}.md`;
        await downloadExportFile(mdContent, filename, 'text/markdown');
        showSidebarToast(t('exportAiSuccessToast'), 'ok');
      } catch (err) {
        showSidebarToast(t('exportAiFailToast', { err: (err && err.message) || t('toastBgError') }), 'err');
      } finally {
        aiExportRunning = false;
      }
    };

    const toolbar = document.createElement('div');
    toolbar.className = 'hs-toolbar';
    toolbar.innerHTML = `
      <div class="hs-filter-group">
        <button class="hs-filter-btn ${!sidebarFilterNotesOnly ? 'hs-active' : ''}" data-filter="all">${t('filterAll', { n: hlList.length })}</button>
        <button class="hs-filter-btn ${sidebarFilterNotesOnly ? 'hs-active' : ''}" data-filter="notes">${t('filterNotesOnly', { n: hlList.filter((h) => h.note && h.note.trim()).length })}</button>
      </div>
      <div class="hs-export-wrap">
        <button type="button" class="hs-export-btn" id="hsExportBtn" title="${t('exportBtnTip')}" aria-haspopup="menu" aria-expanded="false">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>
          <span>${t('exportBtn')}</span>
        </button>
        <div class="hs-export-menu" id="hsExportMenu" role="menu">
          <div class="hs-export-filter-row" id="hsExportFilterRow"></div>
          <button type="button" class="hs-export-item" data-export-mode="highlights" role="menuitem">${t('exportHighlightsOnly')}</button>
          <button type="button" class="hs-export-item" data-export-mode="highlights-context" role="menuitem">${t('exportHighlightsAndSentence')}</button>
          <button type="button" class="hs-export-item" data-export-mode="both" role="menuitem">${t('exportHighlightsAndNotes')}</button>
          <button type="button" class="hs-export-item hs-export-item-ai" data-export-mode="ai" id="hsExportAiItem" role="menuitem">
            <span>${t('exportAiResult')}</span>
            <span class="hs-export-chevron" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"></polyline></svg>
            </span>
          </button>
          <div class="hs-export-sublist" id="hsExportAiSublist" role="menu"></div>
        </div>
      </div>
    `;
    toolbar.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sidebarFilterNotesOnly = btn.dataset.filter === 'notes';
        refreshSidebarUI();
      });
    });

    const exportBtn = toolbar.querySelector('#hsExportBtn');
    const exportMenu = toolbar.querySelector('#hsExportMenu');
    const exportFilterRow = toolbar.querySelector('#hsExportFilterRow');

    const renderExportFilterRow = () => {
      if (!exportFilterRow) return;
      const dark = getEffectiveSidebarTheme() === 'dark';
      exportFilterRow.innerHTML = '';

      LIGHT_COLORS.forEach((lc, idx) => {
        const dc = DARK_COLORS[idx];
        const isOff = exportFilterState.disabledColors.includes(idx);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hs-export-swatch' + (isOff ? ' hs-off' : '');
        btn.style.background = dark ? dc : lc;
        btn.title = t('exportFilterColorTip');
        btn.setAttribute('aria-pressed', isOff ? 'false' : 'true');
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const cur = new Set(exportFilterState.disabledColors);
          if (cur.has(idx)) cur.delete(idx);
          else cur.add(idx);
          exportFilterState = { ...exportFilterState, disabledColors: [...cur] };
          persistExportFilter();
          renderExportFilterRow();
        });
        exportFilterRow.appendChild(btn);
      });

      if (extToolsConfig.enabled) {
        const div = document.createElement('span');
        div.className = 'hs-export-filter-divider';
        exportFilterRow.appendChild(div);

        const uOff = !!exportFilterState.disableUnderline;
        const uBtn = document.createElement('button');
        uBtn.type = 'button';
        uBtn.className = 'hs-export-line-toggle' + (uOff ? ' hs-off' : '');
        uBtn.title = t('exportFilterUnderlineTip');
        uBtn.setAttribute('aria-pressed', uOff ? 'false' : 'true');
        uBtn.innerHTML = `<span style="text-decoration: underline solid currentColor; text-decoration-thickness: 1.2px; text-underline-offset: 2px;">U</span>`;
        uBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          exportFilterState = { ...exportFilterState, disableUnderline: !exportFilterState.disableUnderline };
          persistExportFilter();
          renderExportFilterRow();
        });
        exportFilterRow.appendChild(uBtn);

        const wOff = !!exportFilterState.disableWavy;
        const wBtn = document.createElement('button');
        wBtn.type = 'button';
        wBtn.className = 'hs-export-line-toggle' + (wOff ? ' hs-off' : '');
        wBtn.title = t('exportFilterWavyTip');
        wBtn.setAttribute('aria-pressed', wOff ? 'false' : 'true');
        wBtn.innerHTML = `<span style="text-decoration: underline wavy currentColor; text-decoration-thickness: 1px; text-underline-offset: 2px;">W</span>`;
        wBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          exportFilterState = { ...exportFilterState, disableWavy: !exportFilterState.disableWavy };
          persistExportFilter();
          renderExportFilterRow();
        });
        exportFilterRow.appendChild(wBtn);
      }
    };
    renderExportFilterRow();
    const exportAiItem = toolbar.querySelector('#hsExportAiItem');
    const exportAiSublist = toolbar.querySelector('#hsExportAiSublist');
    let configuredPromptSlots = [];

    const loadConfiguredPrompts = async () => {
      try {
        const res = await chrome.storage.local.get('hyliterAiConfig');
        const cfg = (res && res.hyliterAiConfig && typeof res.hyliterAiConfig === 'object') ? res.hyliterAiConfig : {};
        const prompts = (cfg.prompts && typeof cfg.prompts === 'object') ? cfg.prompts : {};
        const activePromptId = cfg.activePromptId || 'prompt_1';
        const keys = ['prompt_1', 'prompt_2', 'prompt_3', 'prompt_4', 'prompt_5'];
        const slots = [];
        keys.forEach((key, idx) => {
          const slot = prompts[key];
          if (slot && typeof slot.content === 'string' && slot.content.trim()) {
            const label = (slot.name && slot.name.trim()) ? slot.name.trim() : t(`aiPromptSlot${idx + 1}`);
            slots.push({ id: key, label });
          }
        });
        return { slots, activePromptId };
      } catch (e) {
        return { slots: [], activePromptId: 'prompt_1' };
      }
    };

    const closeExportMenu = () => {
      exportMenu.classList.remove('hs-open');
      exportBtn.setAttribute('aria-expanded', 'false');
      if (exportAiSublist) exportAiSublist.classList.remove('hs-open');
      if (exportAiItem) exportAiItem.classList.remove('hs-expanded');
    };

    exportBtn.addEventListener('click', async (ev) => {
      ev.stopPropagation();
      const willOpen = !exportMenu.classList.contains('hs-open');
      if (!willOpen) {
        closeExportMenu();
        return;
      }
      if (exportAiSublist) exportAiSublist.classList.remove('hs-open');
      if (exportAiItem) exportAiItem.classList.remove('hs-expanded');
      const { slots, activePromptId } = await loadConfiguredPrompts();
      configuredPromptSlots = slots;
      const hasMultiple = slots.length >= 2;
      if (exportAiItem) exportAiItem.classList.toggle('hs-has-prompts', hasMultiple);
      if (exportAiSublist) {
        exportAiSublist.innerHTML = '';
        if (hasMultiple) {
          slots.forEach((slot) => {
            const subBtn = document.createElement('button');
            subBtn.type = 'button';
            subBtn.className = 'hs-export-subitem' + (slot.id === activePromptId ? ' hs-active' : '');
            subBtn.textContent = slot.label;
            subBtn.title = slot.label;
            subBtn.setAttribute('role', 'menuitem');
            subBtn.addEventListener('click', (subEv) => {
              subEv.stopPropagation();
              closeExportMenu();
              exportCurrentPageAiMd(slot.id);
            });
            exportAiSublist.appendChild(subBtn);
          });
        }
      }
      renderExportFilterRow();
      exportMenu.classList.add('hs-open');
      exportBtn.setAttribute('aria-expanded', 'true');
    });

    exportMenu.querySelectorAll('[data-export-mode]').forEach((itemBtn) => {
      itemBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const mode = itemBtn.dataset.exportMode;
        if (mode === 'ai') {
          if (configuredPromptSlots.length >= 2 && exportAiSublist && exportAiItem) {
            const nextOpen = !exportAiSublist.classList.contains('hs-open');
            exportAiSublist.classList.toggle('hs-open', nextOpen);
            exportAiItem.classList.toggle('hs-expanded', nextOpen);
            return;
          }
          closeExportMenu();
          exportCurrentPageAiMd();
        } else if (mode === 'highlights-context') {
          closeExportMenu();
          exportCurrentPageTxt({ includeSentence: true, includeNotes: false });
        } else if (mode === 'both') {
          closeExportMenu();
          exportCurrentPageTxt({ includeSentence: true, includeNotes: true });
        } else {
          closeExportMenu();
          exportCurrentPageTxt({ includeSentence: false, includeNotes: false });
        }
      });
    });
    const onOutsideClick = (ev) => {
      if (!exportMenu.isConnected) {
        document.removeEventListener('click', onOutsideClick);
        return;
      }
      if (!exportMenu.classList.contains('hs-open')) return;
      const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [];
      if (!path.includes(exportBtn) && !path.includes(exportMenu)) {
        closeExportMenu();
      }
    };
    document.addEventListener('click', onOutsideClick);

    container.appendChild(toolbar);

    // 3. 高亮与批注卡片列表
    const visibleList = sidebarFilterNotesOnly
      ? hlList.filter((h) => h.note && h.note.trim())
      : hlList;

    if (!visibleList.length) {
      const empty = document.createElement('div');
      empty.className = 'hs-empty';
      empty.textContent = sidebarFilterNotesOnly
        ? t('emptyNotesOnly')
        : t('emptyHighlights');
      container.appendChild(empty);
      return;
    }

    const isDark = getEffectiveSidebarTheme() === 'dark';

    const cardList = document.createElement('div');
    cardList.className = 'hs-card-list';
    container.appendChild(cardList);

    const canDragReorder = !sidebarFilterNotesOnly && visibleList.length > 1;
    const DRAG_HANDLE_SVG = '<svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="3.5" r="1.2"></circle><circle cx="10.5" cy="3.5" r="1.2"></circle><circle cx="5.5" cy="8" r="1.2"></circle><circle cx="10.5" cy="8" r="1.2"></circle><circle cx="5.5" cy="12.5" r="1.2"></circle><circle cx="10.5" cy="12.5" r="1.2"></circle></svg>';

    const startCardDrag = (card, startEvent) => {
      if (startEvent.button !== 0) return;
      startEvent.preventDefault();
      startEvent.stopPropagation();

      const scrollHost = sidebarShadow && sidebarShadow.getElementById('hsBody');
      const initialIds = [...cardList.children].map((el) => el.dataset.hlId);
      card.classList.add('hs-dragging');

      const onMove = (ev) => {
        ev.preventDefault();
        const pointerY = ev.clientY;

        // 接近侧边栏上下边缘时自动平滑滚动
        if (scrollHost) {
          const rect = scrollHost.getBoundingClientRect();
          if (pointerY < rect.top + 36) {
            scrollHost.scrollTop -= 10;
          } else if (pointerY > rect.bottom - 36) {
            scrollHost.scrollTop += 10;
          }
        }

        const siblings = [...cardList.children].filter((el) => el !== card);
        let inserted = false;
        for (const sib of siblings) {
          const r = sib.getBoundingClientRect();
          if (pointerY < r.top + r.height / 2) {
            cardList.insertBefore(card, sib);
            inserted = true;
            break;
          }
        }
        if (!inserted) {
          cardList.appendChild(card);
        }
      };

      const finishDrag = () => {
        window.removeEventListener('pointermove', onMove, true);
        window.removeEventListener('pointerup', finishDrag, true);
        window.removeEventListener('pointercancel', finishDrag, true);
        card.classList.remove('hs-dragging');

        const nextIds = [...cardList.children].map((el) => el.dataset.hlId);
        const changed = nextIds.length === initialIds.length && nextIds.some((id, idx) => id !== initialIds[idx]);
        if (changed) {
          const latestPage = getPageRecord(currentPageUrl, false);
          if (latestPage && Array.isArray(latestPage.highlights)) {
            const byId = new Map(latestPage.highlights.map((h) => [h.id, h]));
            const reordered = [];
            nextIds.forEach((id) => {
              const rec = byId.get(id);
              if (rec) {
                reordered.push(rec);
                byId.delete(id);
              }
            });
            // 兜底保留任何未在列表中的记录
            byId.forEach((rec) => reordered.push(rec));
            const now = Date.now();
            reordered.forEach((rec, idx) => {
              rec.order = idx;
            });
            latestPage.highlights = reordered;
            latestPage.updatedAt = now;
            persistData();
          }
        }
      };

      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', finishDrag, true);
      window.addEventListener('pointercancel', finishDrag, true);
    };

    visibleList.forEach((item) => {
      if (focusHighlightId === item.id) {
        expandedCardIds.add(item.id);
      }

      const itemMarkType = getMarkType(item);
      const isLineMark = itemMarkType === 'underline' || itemMarkType === 'wavy';
      const lineColor = isLineMark ? getLineColorForMode(isDark ? 'dark' : 'light') : '';

      const card = document.createElement('div');
      card.dataset.hlId = item.id;
      card.className = 'hs-card'
        + (isLineMark ? ' hs-card-line ' + (itemMarkType === 'wavy' ? 'hs-card-wavy' : 'hs-card-underline') : '')
        + (focusHighlightId === item.id ? ' hs-focused' : '');

      const quote = document.createElement('div');
      quote.className = 'hs-quote';
      quote.style.background = isLineMark
        ? 'transparent'
        : (isDark ? (item.darkColor || DARK_COLORS[2]) : (item.lightColor || LIGHT_COLORS[2]));
      quote.title = t('quoteScrollTip');
      quote.addEventListener('click', () => {
        if (!scrollToHighlight(item.id)) {
          showSidebarToast(t('quoteNotFoundToast'), 'err');
        }
      });

      if (canDragReorder) {
        const dragHandle = document.createElement('button');
        dragHandle.type = 'button';
        dragHandle.className = 'hs-drag-handle';
        dragHandle.title = t('dragReorderTip');
        dragHandle.setAttribute('aria-label', t('dragReorderTip'));
        dragHandle.innerHTML = DRAG_HANDLE_SVG;
        dragHandle.addEventListener('click', (ev) => ev.stopPropagation());
        dragHandle.addEventListener('pointerdown', (ev) => startCardDrag(card, ev));
        quote.appendChild(dragHandle);
      }

      const quoteText = document.createElement('span');
      quoteText.className = 'hs-quote-text';
      quoteText.textContent = item.text;
      if (isLineMark) {
        quoteText.style.textDecorationLine = 'underline';
        quoteText.style.textDecorationStyle = itemMarkType === 'wavy' ? 'wavy' : 'solid';
        quoteText.style.textDecorationColor = lineColor;
        quoteText.style.textDecorationThickness = itemMarkType === 'wavy' ? '1px' : '1.2px';
        quoteText.style.textUnderlineOffset = '3px';
      }

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'hs-card-toggle';
      toggleBtn.innerHTML = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`;

      quote.appendChild(quoteText);
      quote.appendChild(toggleBtn);

      const notePreview = document.createElement('div');
      notePreview.className = 'hs-note-preview';
      notePreview.title = t('notePreviewClickTip');

      const bodyDiv = document.createElement('div');
      bodyDiv.className = 'hs-card-body';

      const fmtBar = document.createElement('div');
      fmtBar.className = 'hs-fmt-bar';

      const noteArea = document.createElement('div');
      noteArea.className = 'hs-richtext';
      noteArea.contentEditable = 'true';
      noteArea.dataset.placeholder = t('notePlaceholder');
      renderNoteIntoElement(noteArea, item.note || '');

      const saveItemNoteNow = () => {
        clearTimeout(noteSaveTimers.get(item.id));
        const target = findHighlightRecord(item.id);
        if (!target) return;
        const cleaned = sanitizeNoteHtml(noteArea.innerHTML);
        target.note = cleaned;
        target.updatedAt = Date.now();
        const p = getPageRecord(currentPageUrl, false);
        if (p) p.updatedAt = Date.now();
        updateGroupVisuals(item.id, { hasNote: !!noteToPlainText(cleaned).trim() });
        persistData();
      };

      [
        { cmd: 'bold', html: '<b>B</b>', tipKey: 'fmtBoldTip' },
        { cmd: 'italic', html: '<i>I</i>', tipKey: 'fmtItalicTip' },
        { cmd: 'underline', html: '<u>U</u>', tipKey: 'fmtUnderlineTip' },
        { cmd: 'wavy', tag: 'ins', html: '<span class="hs-fmt-wavy">W</span>', tipKey: 'fmtWavyTip' },
        { cmd: 'strikeThrough', html: '<s>S</s>', tipKey: 'fmtStrikeTip' },
        { cmd: 'shade', tag: 'mark', html: '<span class="hs-fmt-shade">A</span>', tipKey: 'fmtShadeTip' },
      ].forEach(({ cmd, tag, html, tipKey }) => {
        const fb = document.createElement('button');
        fb.type = 'button';
        fb.className = 'hs-fmt-btn';
        fb.innerHTML = html;
        fb.title = t(tipKey);
        fb.addEventListener('mousedown', (ev) => ev.preventDefault());
        fb.addEventListener('click', () => {
          if (tag) {
            toggleInlineTag(noteArea, tag);
          } else {
            noteArea.focus();
            try {
              document.execCommand(cmd, false);
            } catch (e) {
              /* 忽略 */
            }
          }
          saveItemNoteNow();
        });
        fmtBar.appendChild(fb);
      });

      noteArea.addEventListener('paste', (ev) => {
        ev.preventDefault();
        const plain = (ev.clipboardData || window.clipboardData)?.getData('text/plain') || '';
        document.execCommand('insertText', false, plain);
      });
      noteArea.addEventListener('input', () => {
        clearTimeout(noteSaveTimers.get(item.id));
        noteSaveTimers.set(item.id, setTimeout(saveItemNoteNow, 300));
      });
      noteArea.addEventListener('blur', saveItemNoteNow);

      const footer = document.createElement('div');
      footer.className = 'hs-card-footer';

      const swatches = document.createElement('div');
      swatches.className = 'hs-mini-swatches';
      if (!isLineMark) {
        LIGHT_COLORS.forEach((lc, idx) => {
          const dc = DARK_COLORS[idx];
          const dot = document.createElement('button');
          dot.className = 'hs-mini-dot' + (item.lightColor === lc ? ' hs-selected' : '');
          dot.style.background = isDark ? dc : lc;
          dot.title = t('changeColorTip');
          dot.addEventListener('click', () => {
            const target = findHighlightRecord(item.id);
            if (!target) return;
            target.lightColor = lc;
            target.darkColor = dc;
            target.updatedAt = Date.now();
            updateGroupVisuals(item.id, { lightColor: lc, darkColor: dc });
            persistData();
            refreshSidebarUI();
          });
          swatches.appendChild(dot);
        });
      }

      const meta = document.createElement('div');
      meta.className = 'hs-card-meta';
      const timeSpan = document.createElement('span');
      timeSpan.textContent = formatShortTime(item.updatedAt || item.createdAt);

      const delBtn = document.createElement('button');
      delBtn.className = 'hs-text-btn hs-danger';
      delBtn.textContent = t('deleteBtn');
      delBtn.addEventListener('click', () => {
        deleteHighlightById(item.id);
      });

      meta.appendChild(timeSpan);
      meta.appendChild(delBtn);

      footer.appendChild(swatches);
      footer.appendChild(meta);

      bodyDiv.appendChild(fmtBar);
      bodyDiv.appendChild(noteArea);
      bodyDiv.appendChild(footer);

      const syncCardExpansion = () => {
        const expanded = expandedCardIds.has(item.id);
        const latestRec = findHighlightRecord(item.id) || item;
        const latestNote = latestRec.note || '';
        const hasNote = !!noteToPlainText(latestNote).trim();

        toggleBtn.classList.toggle('hs-expanded', expanded);
        toggleBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        toggleBtn.title = expanded ? t('cardCollapseTip') : t('cardExpandTip');

        if (expanded) {
          notePreview.classList.add('hs-hidden');
          bodyDiv.classList.remove('hs-hidden');
        } else {
          bodyDiv.classList.add('hs-hidden');
          if (hasNote) {
            renderNoteIntoElement(notePreview, latestNote);
            notePreview.classList.remove('hs-hidden');
          } else {
            notePreview.innerHTML = '';
            notePreview.classList.add('hs-hidden');
          }
        }
      };

      toggleBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (expandedCardIds.has(item.id)) {
          saveItemNoteNow();
          expandedCardIds.delete(item.id);
        } else {
          expandedCardIds.add(item.id);
        }
        syncCardExpansion();
      });

      notePreview.addEventListener('click', () => {
        const sel = (sidebarShadow && typeof sidebarShadow.getSelection === 'function')
          ? sidebarShadow.getSelection()
          : window.getSelection();
        if (sel && !sel.isCollapsed) return;
        expandedCardIds.add(item.id);
        syncCardExpansion();
        requestAnimationFrame(() => noteArea.focus());
      });

      syncCardExpansion();

      card.appendChild(quote);
      card.appendChild(notePreview);
      card.appendChild(bodyDiv);
      cardList.appendChild(card);

      if (focusHighlightId === item.id) {
        requestAnimationFrame(() => {
          card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          noteArea.focus();
        });
      }
    });
  }

  function renderAllPagesTab(container, allPages) {
    const searchInput = document.createElement('input');
    searchInput.className = 'hs-search';
    searchInput.type = 'search';
    searchInput.placeholder = t('searchPlaceholder');
    searchInput.value = sidebarSearchQuery;
    searchInput.addEventListener('input', () => {
      sidebarSearchQuery = searchInput.value;
      renderAllPagesList(listWrap, allPages, sidebarSearchQuery);
    });
    container.appendChild(searchInput);

    const listWrap = document.createElement('div');
    listWrap.style.display = 'flex';
    listWrap.style.flexDirection = 'column';
    listWrap.style.gap = '10px';
    container.appendChild(listWrap);

    renderAllPagesList(listWrap, allPages, sidebarSearchQuery);
  }

  function renderAllPagesList(listWrap, allPages, query) {
    listWrap.innerHTML = '';
    const q = (query || '').trim().toLowerCase();

    const filtered = allPages
      .filter((p) => {
        if (!q) return true;
        if ((p.title || '').toLowerCase().includes(q)) return true;
        if ((p.url || '').toLowerCase().includes(q)) return true;
        if ((p.pageNote || '').toLowerCase().includes(q)) return true;
        return (p.highlights || []).some(
          (h) => (h.text || '').toLowerCase().includes(q) || noteToPlainText(h.note).toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'hs-empty';
      empty.textContent = q ? t('emptySearch') : t('emptyAllPages');
      listWrap.appendChild(empty);
      return;
    }

    filtered.forEach((p) => {
      const card = document.createElement('div');
      card.className = 'hs-page-item';

      const link = document.createElement('a');
      link.className = 'hs-page-item-title';
      link.href = p.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = p.title || p.url;
      link.addEventListener('click', async (e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
          return;
        }
        e.preventDefault();
        sidebarTab = 'current';
        refreshSidebarUI();
        try {
          const res = await chrome.runtime.sendMessage({
            type: 'HYLITER_OPEN_OR_FOCUS_PAGE',
            url: p.url,
          });
          if (!res || !res.ok) {
            window.open(p.url, '_blank', 'noopener,noreferrer');
          }
        } catch (err) {
          window.open(p.url, '_blank', 'noopener,noreferrer');
        }
      });

      const urlLine = document.createElement('div');
      urlLine.className = 'hs-page-item-url';
      urlLine.textContent = p.url;

      const hlCount = (p.highlights || []).length;
      const noteCount =
        (p.highlights || []).filter((h) => h.note && h.note.trim()).length +
        (p.pageNote && p.pageNote.trim() ? 1 : 0);

      const footer = document.createElement('div');
      footer.className = 'hs-card-footer';
      footer.innerHTML = `<span class="hs-card-meta">${t('pageStatsLine', { hl: hlCount, notes: noteCount, time: formatShortTime(p.updatedAt) })}</span>`;

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'hs-text-btn hs-danger';
      delBtn.textContent = t('deletePageBtn');

      const confirmGroup = document.createElement('span');
      confirmGroup.className = 'hs-confirm-group';
      confirmGroup.style.display = 'none';

      const confirmYesBtn = document.createElement('button');
      confirmYesBtn.type = 'button';
      confirmYesBtn.className = 'hs-text-btn hs-confirm-yes';
      confirmYesBtn.textContent = t('confirmDeleteBtn');
      confirmYesBtn.addEventListener('click', () => {
        if (p.url === currentPageUrl) {
          clearDomHighlightsOnly();
        }
        delete hyliterData.pages[p.url];
        persistData();
        refreshSidebarUI();
      });

      const confirmNoBtn = document.createElement('button');
      confirmNoBtn.type = 'button';
      confirmNoBtn.className = 'hs-text-btn';
      confirmNoBtn.textContent = t('cancelBtn');
      confirmNoBtn.addEventListener('click', () => {
        confirmGroup.style.display = 'none';
        delBtn.style.display = '';
      });

      confirmGroup.appendChild(confirmYesBtn);
      confirmGroup.appendChild(confirmNoBtn);

      delBtn.addEventListener('click', () => {
        delBtn.style.display = 'none';
        confirmGroup.style.display = 'inline-flex';
      });

      footer.appendChild(delBtn);
      footer.appendChild(confirmGroup);

      card.appendChild(link);
      card.appendChild(urlLine);

      const sampleNote = (p.pageNote && p.pageNote.trim()) || '';
      if (sampleNote) {
        const preview = document.createElement('div');
        preview.className = 'hs-page-preview';
        preview.textContent = sampleNote;
        card.appendChild(preview);
      }

      card.appendChild(footer);
      listWrap.appendChild(card);
    });
  }

  /* ============ 键盘快捷键 ============ */

  function isEditableTarget(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || !!el.isContentEditable;
  }

  function onDocKeyDown(e) {
    if (!enabled) return;

    if (e.key === 'Escape' && notePopoverEl) {
      e.preventDefault();
      hideNotePopover();
      return;
    }

    if (e.key === 'Escape' && sidebarOpen && !panelEl) {
      closeSidebar();
      return;
    }

    // Alt+Shift+N 打开/收起笔记侧边栏
    if (e.altKey && e.shiftKey && (e.key === 'n' || e.key === 'N')) {
      if (!eventPath(e).some(isEditableTarget)) {
        e.preventDefault();
        toggleSidebar();
        return;
      }
    }

    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z')) {
      if (eventPath(e).some(isEditableTarget)) return;
      if (highlightHistory.length === 0) return;
      e.preventDefault();
      undoLastHighlight();
      return;
    }

    if (!panelEl) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      hidePanel();
      clearSelection();
      return;
    }

    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key >= '1' && e.key <= '7') {
      const idx = Number(e.key) - 1;
      if (savedSelection && !eventPath(e).some(isEditableTarget)) {
        e.preventDefault();
        lastColorIndex = idx;
        chrome.storage.local.set({ [LAST_COLOR_KEY]: idx }).catch(() => {});
        highlightSelection(savedSelection, LIGHT_COLORS[idx], DARK_COLORS[idx], 'highlight');
        hidePanel();
        clearSelection();
      }
    } else if (!e.ctrlKey && !e.metaKey && !e.altKey && extToolsConfig.enabled && (e.key === '8' || e.key === '9')) {
      if (savedSelection && !eventPath(e).some(isEditableTarget)) {
        e.preventDefault();
        const mt = e.key === '8' ? 'underline' : 'wavy';
        highlightSelection(savedSelection, '', '', mt);
        hidePanel();
        clearSelection();
      }
    }
  }

  /* ============ 事件绑定与存储同步 ============ */

  function bindRootEvents(root) {
    if (boundRoots.has(root)) return;
    boundRoots.add(root);
    const oncePerEvent = (handler) => (e) => {
      if (handledEvents.has(e)) return;
      handledEvents.add(e);
      handler(e);
    };
    root.addEventListener('mouseover', oncePerEvent(onDocMouseOver));
    root.addEventListener('keydown', oncePerEvent(onDocKeyDown));
    root.addEventListener('mouseup', oncePerEvent(onRootMouseUp));
    root.addEventListener('mousedown', oncePerEvent(onRootMouseDown));
    root.addEventListener('click', oncePerEvent(onRootClick));
  }

  document.addEventListener('mouseout', onDocMouseOut);
  document.addEventListener('mousemove', onDocMouseMove);

  function onRootMouseUp(e) {
    if (eventPath(e).some(isSidebarNode)) return;
    if (eventIncludes(e, panelEl) || eventIncludes(e, hoverBar) || eventIncludes(e, notePopoverEl)) return;
    if (!enabled) return;
    if (e.button !== 0 || e.detail !== 1) return;
    setTimeout(showPanelForSelection, 0);
  }

  function onRootMouseDown(e) {
    if (panelEl && !eventIncludes(e, panelEl)) {
      hidePanel();
    }
    if (notePopoverEl && !notePopoverPinState.pinned && !notePopoverEditing && !eventIncludes(e, notePopoverEl)) {
      const clickedSameMark = eventPath(e).some(
        (node) =>
          node.nodeType === Node.ELEMENT_NODE &&
          node.classList.contains(HL_CLASS) &&
          node.dataset.twhGroup === notePopoverGroupId
      );
      if (!clickedSameMark) hideNotePopover();
    }
  }

  document.addEventListener('mousedown', () => { if (enabled) discoverRoots(); }, true);
  document.addEventListener('keydown', (e) => {
    if (enabled && (panelEl || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z'))) discoverRoots();
  }, true);
  discoverRoots();

  window.addEventListener(
    'scroll',
    (e) => {
      if (notePopoverEl && eventIncludes(e, notePopoverEl)) return;
      hidePanel();
      hideHoverBar();
      if (!notePopoverPinState.pinned && !notePopoverEditing) hideNotePopover();
    },
    true
  );
  window.addEventListener('resize', () => {
    hidePanel();
    hideHoverBar();
    if (notePopoverEl && (notePopoverPinState.pinned || notePopoverEditing)) {
      const rect = notePopoverEl.getBoundingClientRect();
      const pos = clampPopoverPosition(rect.left, rect.top, notePopoverEl.offsetWidth, notePopoverEl.offsetHeight);
      notePopoverEl.style.left = `${pos.left}px`;
      notePopoverEl.style.top = `${pos.top}px`;
    } else {
      hideNotePopover();
    }
  });

  // 监听 SPA 路由切换，自动切换并恢复对应 URL 的高亮与笔记
  function handleUrlChange() {
    const nextUrl = normalizePageUrl(location.href);
    if (nextUrl === currentPageUrl) return;
    currentPageUrl = nextUrl;
    hidePanel();
    hideHoverBar();
    hideNotePopover();
    restorePageHighlights({ resetExisting: true });
  }

  window.addEventListener('popstate', handleUrlChange);
  setInterval(handleUrlChange, 1000);
  const origPushState = history.pushState;
  history.pushState = function (...args) {
    const ret = origPushState.apply(this, args);
    setTimeout(handleUrlChange, 120);
    return ret;
  };
  const origReplaceState = history.replaceState;
  history.replaceState = function (...args) {
    const ret = origReplaceState.apply(this, args);
    setTimeout(handleUrlChange, 120);
    return ret;
  };

  // 接收来自 background.js 右键菜单的侧边栏开关指令
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message && message.type === 'HYLITER_TOGGLE_SIDEBAR') {
      toggleSidebar();
      sendResponse({ ok: true, open: sidebarOpen });
    } else if (message && message.type === 'HYLITER_OPEN_SIDEBAR') {
      openSidebar({ tab: message.tab || 'current' });
      sendResponse({ ok: true, open: sidebarOpen });
    }
    return false;
  });

  // 监听本地存储变化：开关状态同步 & WebDAV 恢复/跨标签页数据同步
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;

    if (changes[ENABLED_KEY]) {
      enabled = changes[ENABLED_KEY].newValue;
      if (!enabled) {
        hidePanel();
        hideHoverBar();
        hideNotePopover();
        closeSidebar();
      }
      updateFabVisibility();
    }

    if (changes[TEMP_ONLY_KEY]) {
      tempOnly = !!changes[TEMP_ONLY_KEY].newValue;
      if (tempOnly) {
        hidePanel();
        hideHoverBar();
        hideNotePopover();
        closeSidebar();
        updateFabVisibility();
      } else {
        restorePageHighlights({ resetExisting: false });
        updateFabVisibility();
      }
    }

    if (changes[DATA_KEY] && !isWritingLocalStorage) {
      const next = changes[DATA_KEY].newValue;
      hyliterData = next && next.pages ? next : { version: 1, updatedAt: Date.now(), pages: {} };
      restorePageHighlights({ resetExisting: true });
    }

    if (changes[POPOVER_PIN_KEY]) {
      const nextPin = changes[POPOVER_PIN_KEY].newValue;
      notePopoverPinState = nextPin && typeof nextPin === 'object'
        ? { pinned: !!nextPin.pinned, left: nextPin.left ?? null, top: nextPin.top ?? null }
        : { pinned: false, left: null, top: null };
      if (notePopoverEl) {
        const pinBtnEl = notePopoverEl.querySelector('.twh-note-popover-pin');
        if (pinBtnEl) {
          pinBtnEl.classList.toggle('twh-pin-active', notePopoverPinState.pinned);
          pinBtnEl.title = notePopoverPinState.pinned ? t('popoverUnpinTip') : t('popoverPinTip');
        }
      }
    }

    if (changes[SIDEBAR_THEME_KEY]) {
      const nextTheme = changes[SIDEBAR_THEME_KEY].newValue;
      sidebarThemeOverride = (nextTheme === 'light' || nextTheme === 'dark') ? nextTheme : null;
      if (sidebarHost && sidebarHost.isConnected) {
        refreshSidebarUI();
      }
    }

    if (changes[EXT_TOOLS_KEY]) {
      extToolsConfig = normalizeExtToolsConfig(changes[EXT_TOOLS_KEY].newValue);
      refreshUnderlineVisualsInDom();
      if (panelEl && panelEl.isConnected) {
        renderPanel();
      }

      if (sidebarHost && sidebarHost.isConnected) {
        refreshSidebarUI();
      }
    }

    if (changes[EXPORT_FILTER_KEY] && !isWritingExportFilter) {
      exportFilterState = normalizeExportFilter(changes[EXPORT_FILTER_KEY].newValue);
      if (sidebarHost && sidebarHost.isConnected && sidebarOpen) {
        refreshSidebarUI();
      }
    }

    if (changes[LANG_KEY]) {
      currentLang = typeof HyliterI18n !== 'undefined'
        ? HyliterI18n.normalizeLang(changes[LANG_KEY].newValue)
        : 'zh-CN';
      refreshSidebarUI();
      if (notePopoverEl) {
        const titleLabel = notePopoverEl.querySelector('.twh-note-popover-title span:nth-child(2)');
        if (titleLabel) titleLabel.textContent = t('popoverNoteTitle');
        const pinBtnEl = notePopoverEl.querySelector('.twh-note-popover-pin');
        if (pinBtnEl) pinBtnEl.title = notePopoverPinState.pinned ? t('popoverUnpinTip') : t('popoverPinTip');
        const editBtnEl = notePopoverEl.querySelector('.twh-note-popover-edit');
        if (editBtnEl) {
          editBtnEl.textContent = t('popoverEdit');
          editBtnEl.title = t('popoverEditTip');
        }
        const closeBtnEl = notePopoverEl.querySelector('.twh-note-popover-close');
        if (closeBtnEl) closeBtnEl.title = t('popoverCloseTip');
        const rtEl = notePopoverEl.querySelector('.twh-note-popover-richtext');
        if (rtEl) rtEl.dataset.placeholder = t('notePlaceholder');
        const dotEl = notePopoverEl.querySelector('.twh-note-popover-dot');
        if (dotEl) dotEl.title = t('changeColorTip');
        const fmtMap = { bold: 'fmtBoldTip', italic: 'fmtItalicTip', underline: 'fmtUnderlineTip', wavy: 'fmtWavyTip', strikeThrough: 'fmtStrikeTip', shade: 'fmtShadeTip' };
        notePopoverEl.querySelectorAll('.twh-note-fmt-btn').forEach((fb) => {
          if (fmtMap[fb.dataset.fmtCmd]) fb.title = t(fmtMap[fb.dataset.fmtCmd]);
        });
        const hintEl = notePopoverEl.querySelector('.twh-note-popover-hint');
        if (hintEl) hintEl.textContent = t('popoverSaveHint');
        const cancelEl = notePopoverEl.querySelector('.twh-note-popover-cancel');
        if (cancelEl) cancelEl.textContent = t('popoverCancel');
        const saveEl = notePopoverEl.querySelector('.twh-note-popover-save');
        if (saveEl) saveEl.textContent = t('popoverSave');
      }
    }
  });

  // 初始化加载开关状态、上次颜色偏好与本地持久化高亮/笔记数据
  chrome.storage.local.get(
    {
      [ENABLED_KEY]: true,
      [TEMP_ONLY_KEY]: false,
      [LAST_COLOR_KEY]: 2,
      [DATA_KEY]: null,
      [LANG_KEY]: 'zh-CN',
      [POPOVER_PIN_KEY]: null,
      [SIDEBAR_THEME_KEY]: null,
      [EXT_TOOLS_KEY]: DEFAULT_EXT_TOOLS,
      [EXPORT_FILTER_KEY]: null,
    },
    (res) => {
      extToolsConfig = normalizeExtToolsConfig(res[EXT_TOOLS_KEY]);
      exportFilterState = normalizeExportFilter(res[EXPORT_FILTER_KEY]);
      tempOnly = !!res[TEMP_ONLY_KEY];
      if (res[SIDEBAR_THEME_KEY] === 'light' || res[SIDEBAR_THEME_KEY] === 'dark') {
        sidebarThemeOverride = res[SIDEBAR_THEME_KEY];
      }
      if (res[POPOVER_PIN_KEY] && typeof res[POPOVER_PIN_KEY] === 'object') {
        notePopoverPinState = {
          pinned: !!res[POPOVER_PIN_KEY].pinned,
          left: typeof res[POPOVER_PIN_KEY].left === 'number' ? res[POPOVER_PIN_KEY].left : null,
          top: typeof res[POPOVER_PIN_KEY].top === 'number' ? res[POPOVER_PIN_KEY].top : null,
        };
      }
      enabled = res[ENABLED_KEY];
      if (typeof HyliterI18n !== 'undefined') {
        currentLang = HyliterI18n.normalizeLang(res[LANG_KEY]);
      }
      if (typeof res[LAST_COLOR_KEY] === 'number') {
        lastColorIndex = res[LAST_COLOR_KEY];
      }
      if (res[DATA_KEY] && res[DATA_KEY].pages) {
        hyliterData = res[DATA_KEY];
      }
      if (!enabled) {
        hidePanel();
        hideHoverBar();
      }
      scheduleInitialRestore();
      chrome.runtime.sendMessage({ type: 'HYLITER_CONSUME_PENDING_SIDEBAR' })
        .then((pendingRes) => {
          if (pendingRes && pendingRes.ok && pendingRes.open) {
            openSidebar({ tab: pendingRes.tab || 'current' });
          }
        })
        .catch(() => {});
    }
  );
})();