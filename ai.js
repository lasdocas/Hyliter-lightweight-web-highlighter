// Hyliter AI 增强与导出路径工具（兼容 Service Worker 与 Options 页面）

(function (global) {
  'use strict';

  const AI_CONFIG_KEY = 'hyliterAiConfig';
  const EXPORT_CONFIG_KEY = 'hyliterExportConfig';

  const DEFAULT_PROMPTS = {
    'zh-CN': [
      '请结合文档中提供的文章标题、出处语境及每个词条附带的原文句子，将这份单词和词组列表整理成一份高可读性的英文词汇学习 Markdown 文档。请直接输出 Markdown 正文，不要添加多余开场白或外层代码块。',
      '',
      '【内容要求】',
      '1. 严格保留原文档中所有单词和词组及其原始顺序，不要遗漏。',
      '2. 全部解释、语境说明和例句均使用简单、地道、易懂的英语（Simple English），且释义需贴合该出处文章的实际语境。',
      '3. 为每个词条补充词性或短语类型标注（如 adj. / n. / v. / phr. v. / phrase / n. phrase）。',
      '4. 若输入中提供了该词条所在的原句，原样保留该原句（不要改写），使用引用块配合斜体展示，并在句中将对应的高亮词或词组（含时态、单复数或大小写变化）加粗；若未提供原句，则直接省略原句引用块，不要自行编造。',
      '5. 每个词条提供 2 句自然实用的英文例句。',
      '',
      '【Markdown 排版结构】',
      '1. 顶部使用一级标题 `# [Glossary] 文章标题`，紧接单行引用块直接给出完整原文网址（不用文字超链接，不加词条数统计）：',
      '> **Source:** *媒体名* — 完整原文网址',
      '',
      '2. `## Quick Reference` 速查表格，包含 4 列：`| # | Word / Phrase | Type | Quick Meaning |`。Word / Phrase 列仅使用加粗（`**词条**`），Type 列使用斜体（如 `*adj.*`）。',
      '',
      '3. `## Detailed Notes` 详细笔记（与速查表之间不加分割线），每个词条严格按以下模板排版：',
      '### 序号. word or phrase *(type)*',
      '> *原文所在句子，句中对应的高亮词或词组用 **keyword** 加粗标记（未提供原句时省略此引用块）。*',
      '- **Context:** 用 1 句简单英语说明该词在文章或同类报道中的使用语境。',
      '- **Meaning:** 用 1 句简单英语解释核心含义。',
      '- **Examples:**',
      '  1. 第一条例句，目标词头或词组（含时态、单复数或大小写变化）用 `keyword` 标记。',
      '  2. 第二条例句，同样用 `keyword` 标记。',
      '',
      '4. 全篇仅在例句中使用行内代码 `keyword` 标记关键词，原句中仅使用引用块配斜体加粗（`> *... **keyword** ...*`），标题与表格中均不使用行内代码。',
    ].join('\n'),
    en: [
      'Using the article title, source context, and the original sentence provided with each entry, organize this list of words and phrases into a clean, highly readable English vocabulary study guide in Markdown. Output the Markdown content directly without extra commentary or outer code fences.',
      '',
      '[Content Requirements]',
      '1. Strictly preserve every word and phrase from the input in its exact original order without omitting any item.',
      '2. Write all explanations, context notes, and example sentences in simple, natural, easy-to-understand English (Simple English), ensuring each definition fits the actual context of the source article.',
      '3. Add a part-of-speech or phrase-type label for each entry (e.g., adj. / n. / v. / phr. v. / phrase / n. phrase).',
      '4. If an original sentence is provided for an entry, keep it verbatim (do not rewrite it) inside a blockquote in italics, and bold the target word or phrase within the sentence (including tense, plural, or capitalization variants). If no original sentence is provided, omit the blockquote rather than inventing one.',
      '5. Provide 2 natural, practical English example sentences for each entry.',
      '',
      '[Markdown Formatting]',
      '1. Start with a level-1 heading `# [Glossary] <Article Title>`, followed immediately by a single-line blockquote containing the source publication and the full raw URL (no Markdown hyperlink text, no entry count):',
      '> **Source:** *Publication Name* — Full Source URL',
      '',
      '2. Add a `## Quick Reference` table with 4 columns: `| # | Word / Phrase | Type | Quick Meaning |`. In the Word / Phrase column, use bold only (`**entry**`). In the Type column, use italics (e.g., `*adj.*`).',
      '',
      '3. Add a `## Detailed Notes` section (with no horizontal rule between the table and this section), formatting every entry strictly with the template below:',
      '### Number. word or phrase *(type)*',
      '> *Original sentence from the article, with the target **keyword** in bold (omit this blockquote if no original sentence is provided).*',
      '- **Context:** One simple English sentence explaining how this word or phrase is used in the article or similar reporting.',
      '- **Meaning:** One simple English sentence explaining the core meaning.',
      '- **Examples:**',
      '  1. First example sentence, marking the target word or phrase (including tense, plural, or capitalization variants) with inline code `keyword`.',
      '  2. Second example sentence, likewise marking the target word or phrase with `keyword`.',
      '',
      '4. Use inline code `keyword` strictly inside the example sentences only. In the original sentence blockquote, use italics with bold (`> *... **keyword** ...*`) only. Never use inline code in headings or tables.',
    ].join('\n'),
    es: [
      'A partir del título del artículo, el contexto de la fuente y la oración original proporcionada para cada entrada, organiza esta lista de palabras y frases en una guía de estudio de vocabulario en inglés clara y legible en formato Markdown. Devuelve directamente el contenido Markdown sin comentarios adicionales ni bloques de código externos.',
      '',
      '[Requisitos de contenido]',
      '1. Conserva estrictamente todas las palabras y frases de la lista en su orden original exacto, sin omitir ninguna.',
      '2. Redacta todas las explicaciones, notas de contexto y ejemplos en inglés sencillo, natural y fácil de entender (Simple English), asegurándote de que cada definición encaje con el contexto real del artículo.',
      '3. Añade a cada entrada su categoría gramatical o tipo de expresión (p. ej., adj. / n. / v. / phr. v. / phrase / n. phrase).',
      '4. Si se proporciona una oración original para una entrada, consérvala literalmente (sin reescribirla) dentro de una cita en cursiva y resalta en negrita la palabra o frase destacada (incluidas variantes de tiempo verbal, plural o mayúsculas). Si no se proporciona oración original, omite la cita y no la inventes.',
      '5. Incluye 2 oraciones de ejemplo en inglés que sean naturales y prácticas para cada entrada.',
      '',
      '[Formato Markdown]',
      '1. Empieza con un encabezado de nivel 1 `# [Glossary] Título del artículo`, seguido inmediatamente por una cita de una sola línea con el medio y la URL completa sin formato de hipervínculo ni conteo de entradas:',
      '> **Source:** *Nombre del medio* — URL completa de origen',
      '',
      '2. Añade una tabla `## Quick Reference` con 4 columnas: `| # | Word / Phrase | Type | Quick Meaning |`. En la columna Word / Phrase usa solo negrita (`**entrada**`) y en Type usa cursiva (p. ej., `*adj.*`).',
      '',
      '3. Añade la sección `## Detailed Notes` (sin línea divisoria entre la tabla y esta sección) y da formato a cada entrada estrictamente con esta plantilla:',
      '### Número. word or phrase *(type)*',
      '> *Oración original del artículo con el término **keyword** en negrita (omite esta cita si no se proporcionó oración original).*',
      '- **Context:** Una oración en inglés sencillo explicando cómo se usa esta palabra o frase en el artículo o en noticias similares.',
      '- **Meaning:** Una oración en inglés sencillo explicando el significado principal.',
      '- **Examples:**',
      '  1. Primera oración de ejemplo marcando el término objetivo (incluidas variantes de tiempo, plural o mayúsculas) con código en línea `keyword`.',
      '  2. Segunda oración de ejemplo marcando igualmente el término objetivo con `keyword`.',
      '',
      '4. Usa código en línea `keyword` únicamente dentro de las oraciones de ejemplo. En la cita de la oración original usa solo cursiva con negrita (`> *... **keyword** ...*`). Nunca uses código en línea en encabezados ni tablas.',
    ].join('\n'),
  };

  function getDefaultPrompt(lang) {
    const raw = String(lang || '').toLowerCase();
    if (raw.startsWith('zh')) return DEFAULT_PROMPTS['zh-CN'];
    if (raw.startsWith('es')) return DEFAULT_PROMPTS.es;
    return DEFAULT_PROMPTS.en;
  }

  function isDefaultPrompt(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return false;
    return Object.values(DEFAULT_PROMPTS).some((p) => p.trim() === trimmed);
  }

  const DEFAULT_PROMPT = DEFAULT_PROMPTS.en;

  const CUSTOM_PROVIDER_KEYS = ['custom_1', 'custom_2', 'custom_3', 'custom_4', 'custom_5'];
  const PROMPT_SLOT_KEYS = ['prompt_1', 'prompt_2', 'prompt_3', 'prompt_4', 'prompt_5'];

  const PROVIDER_DEFAULTS = {
    gemini: {
      name: 'Gemini',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
      modelId: 'gemini-2.5-flash',
      apiKey: '',
    },
    deepseek: {
      name: 'DeepSeek',
      baseUrl: 'https://api.deepseek.com',
      modelId: 'deepseek-chat',
      apiKey: '',
    },
    groq: {
      name: 'Groq',
      baseUrl: 'https://api.groq.com/openai/v1',
      modelId: 'llama-3.3-70b-versatile',
      apiKey: '',
    },
    custom_1: { name: '', baseUrl: 'https://api.openai.com/v1', modelId: 'gpt-4o-mini', apiKey: '' },
    custom_2: { name: '', baseUrl: 'https://api.openai.com/v1', modelId: 'gpt-4o-mini', apiKey: '' },
    custom_3: { name: '', baseUrl: 'https://api.openai.com/v1', modelId: 'gpt-4o-mini', apiKey: '' },
    custom_4: { name: '', baseUrl: 'https://api.openai.com/v1', modelId: 'gpt-4o-mini', apiKey: '' },
    custom_5: { name: '', baseUrl: 'https://api.openai.com/v1', modelId: 'gpt-4o-mini', apiKey: '' },
  };

  function isCustomProvider(provider) {
    return CUSTOM_PROVIDER_KEYS.includes(provider);
  }

  function createDefaultPrompts(legacyPrompt) {
    const firstContent = (legacyPrompt && String(legacyPrompt).trim()) ? String(legacyPrompt) : DEFAULT_PROMPT;
    return {
      prompt_1: { name: '', content: firstContent },
      prompt_2: { name: '', content: '' },
      prompt_3: { name: '', content: '' },
      prompt_4: { name: '', content: '' },
      prompt_5: { name: '', content: '' },
    };
  }

  function createDefaultAiConfig() {
    return {
      activeProvider: 'gemini',
      activePromptId: 'prompt_1',
      prompt: DEFAULT_PROMPT,
      prompts: createDefaultPrompts(DEFAULT_PROMPT),
      providers: {},
    };
  }

  function normalizeAiConfig(raw) {
    const cfg = (raw && typeof raw === 'object') ? raw : {};
    const activeProvider = PROVIDER_DEFAULTS[cfg.activeProvider] ? cfg.activeProvider : 'gemini';
    const activePromptId = PROMPT_SLOT_KEYS.includes(cfg.activePromptId) ? cfg.activePromptId : 'prompt_1';
    const basePrompts = createDefaultPrompts(cfg.prompt);
    const savedPrompts = (cfg.prompts && typeof cfg.prompts === 'object') ? cfg.prompts : {};
    const prompts = {};
    PROMPT_SLOT_KEYS.forEach((key) => {
      const slot = savedPrompts[key];
      if (slot && typeof slot === 'object') {
        prompts[key] = {
          name: String(slot.name || ''),
          content: slot.content !== undefined ? String(slot.content) : basePrompts[key].content,
        };
      } else {
        prompts[key] = { ...basePrompts[key] };
      }
    });
    const activeContent = (prompts[activePromptId] && prompts[activePromptId].content) || '';
    return {
      activeProvider,
      activePromptId,
      prompt: activeContent.trim() ? activeContent : DEFAULT_PROMPT,
      prompts,
      providers: (cfg.providers && typeof cfg.providers === 'object') ? cfg.providers : {},
    };
  }

  function getActivePromptContent(aiConfig, lang) {
    const normalized = normalizeAiConfig(aiConfig);
    const slot = normalized.prompts[normalized.activePromptId];
    const candidate = (slot && slot.content && slot.content.trim()) ? slot.content.trim() : '';
    if (!candidate || (lang && isDefaultPrompt(candidate))) {
      return getDefaultPrompt(lang);
    }
    return candidate;
  }

  function extractPromptsBackup(aiConfig) {
    const normalized = normalizeAiConfig(aiConfig);
    return {
      activePromptId: normalized.activePromptId,
      prompts: normalized.prompts,
    };
  }

  function applyPromptsBackup(curAiRaw, promptsData, strategy = 'merge', lang = 'en') {
    const curAi = normalizeAiConfig(curAiRaw);
    if (!promptsData || typeof promptsData !== 'object' || !promptsData.prompts || typeof promptsData.prompts !== 'object') {
      return curAi;
    }
    const impPrompts = promptsData.prompts;
    const mergedPrompts = {};
    PROMPT_SLOT_KEYS.forEach((key) => {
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
    const nextActivePromptId = PROMPT_SLOT_KEYS.includes(promptsData.activePromptId)
      ? promptsData.activePromptId
      : curAi.activePromptId;
    const activeSlotContent = (mergedPrompts[nextActivePromptId] && mergedPrompts[nextActivePromptId].content) || '';
    return {
      ...curAi,
      activePromptId: nextActivePromptId,
      prompt: activeSlotContent.trim() ? activeSlotContent : getDefaultPrompt(lang),
      prompts: mergedPrompts,
    };
  }

  function getProviderConfig(aiConfig, providerKey) {
    const key = PROVIDER_DEFAULTS[providerKey] ? providerKey : 'gemini';
    const base = PROVIDER_DEFAULTS[key];
    const saved = (aiConfig && aiConfig.providers && aiConfig.providers[key]) || {};
    return {
      name: saved.name !== undefined ? saved.name : base.name,
      baseUrl: (saved.baseUrl !== undefined && saved.baseUrl !== '') ? saved.baseUrl : base.baseUrl,
      modelId: (saved.modelId !== undefined && saved.modelId !== '') ? saved.modelId : base.modelId,
      apiKey: saved.apiKey || '',
    };
  }

  function createDefaultExportConfig() {
    return {
      subdir: '',
      saveAs: false,
    };
  }

  function normalizeExportSubdir(raw) {
    const cleaned = String(raw || '')
      .trim()
      .replace(/\\/g, '/')
      .replace(/^\/+|\/+$/g, '');
    if (!cleaned) return '';
    const segments = cleaned
      .split('/')
      .map((seg) => seg.trim().replace(/[:*?"<>|]/g, '_'))
      .filter((seg) => seg && seg !== '.' && seg !== '..');
    return segments.join('/');
  }

  function sanitizeFilename(name, fallback = 'hyliter-export.txt') {
    const cleaned = String(name || '')
      .trim()
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/^\.+/, '');
    return cleaned || fallback;
  }

  function buildDownloadFilename(subdir, filename) {
    const safeSubdir = normalizeExportSubdir(subdir);
    const safeFile = sanitizeFilename(filename);
    return safeSubdir ? `${safeSubdir}/${safeFile}` : safeFile;
  }

  function buildChatEndpoint(baseUrl) {
    const trimmed = String(baseUrl || '').trim().replace(/\/+$/, '');
    if (!trimmed) return '';
    if (/\/chat\/completions$/i.test(trimmed)) return trimmed;
    return `${trimmed}/chat/completions`;
  }

  function isLocalEndpoint(baseUrl) {
    const lower = String(baseUrl || '').toLowerCase();
    return lower.includes('localhost') || lower.includes('127.0.0.1');
  }

  function extractMessageText(choice, allowReasoningFallback = false) {
    if (!choice || typeof choice !== 'object') return '';
    const msg = choice.message || {};
    const rawContent = msg.content;

    if (typeof rawContent === 'string' && rawContent.trim()) {
      return rawContent.trim();
    }
    if (Array.isArray(rawContent)) {
      const joined = rawContent
        .map((part) => {
          if (typeof part === 'string') return part;
          if (part && typeof part === 'object') {
            if (typeof part.text === 'string') return part.text;
            if (typeof part.content === 'string') return part.content;
          }
          return '';
        })
        .join('')
        .trim();
      if (joined) return joined;
    }
    if (typeof choice.text === 'string' && choice.text.trim()) {
      return choice.text.trim();
    }
    if (allowReasoningFallback) {
      const reasoning = msg.reasoning_content || msg.reasoning;
      if (typeof reasoning === 'string' && reasoning.trim()) {
        return reasoning.trim();
      }
    }
    return '';
  }

  async function callAiChat({
    provider,
    config,
    systemPrompt,
    userContent,
    maxTokens,
    temperature = 0.3,
    allowReasoningFallback = false,
    timeoutMs = 90000,
  }) {
    const provKey = PROVIDER_DEFAULTS[provider] ? provider : 'gemini';
    const defaults = PROVIDER_DEFAULTS[provKey];
    const baseUrl = String((config && config.baseUrl) || defaults.baseUrl || '').trim();
    const modelId = String((config && config.modelId) || defaults.modelId || '').trim();
    const apiKey = String((config && config.apiKey) || '').trim();

    if (!baseUrl) {
      throw new Error('Base URL is required. Please configure AI settings first.');
    }
    if (!/^https?:\/\//i.test(baseUrl)) {
      throw new Error('Base URL must start with https:// or http://');
    }
    if (!apiKey && !isLocalEndpoint(baseUrl)) {
      throw new Error(`Missing API Key for ${provKey.toUpperCase()}. Please configure it in Settings.`);
    }
    if (!modelId) {
      throw new Error('Model ID is required. Please configure it in Settings.');
    }

    const endpoint = buildChatEndpoint(baseUrl);
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const payload = {
      model: modelId,
      messages: [
        { role: 'system', content: String(systemPrompt || DEFAULT_PROMPT) },
        { role: 'user', content: String(userContent || '') },
      ],
      stream: false,
    };
    if (typeof temperature === 'number') {
      payload.temperature = temperature;
    }
    if (typeof maxTokens === 'number' && maxTokens > 0) {
      payload.max_tokens = maxTokens;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('AI request timed out. Please try again or check your network.');
      }
      throw new Error(`Network error: ${(err && err.message) || err}`);
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      let detail = '';
      try {
        const errJson = await res.json();
        detail = errJson?.error?.message || errJson?.message || '';
      } catch (e) {
        detail = await res.text().catch(() => '');
      }
      throw new Error(detail ? `API Error (${res.status}): ${detail}` : `API Error (${res.status})`);
    }

    let data;
    try {
      data = await res.json();
    } catch (e) {
      throw new Error('Invalid JSON response from AI endpoint. Please check your Base URL.');
    }

    if (data && data.error) {
      const errMsg = typeof data.error === 'string'
        ? data.error
        : (data.error.message || data.error.type || JSON.stringify(data.error));
      throw new Error(`API Error: ${errMsg}`);
    }

    if (!Array.isArray(data?.choices) || data.choices.length === 0) {
      const altMsg = data?.message || data?.msg || '';
      throw new Error(
        altMsg
          ? `API Error: ${altMsg}`
          : 'Unexpected API response format (missing choices). Please check your Base URL.'
      );
    }

    const firstChoice = data.choices[0];
    const content = extractMessageText(firstChoice, allowReasoningFallback);
    if (!content) {
      const finishReason = firstChoice?.finish_reason;
      if (finishReason === 'length') {
        throw new Error('AI returned an empty response (output truncated by max_tokens limit).');
      }
      if (finishReason === 'content_filter') {
        throw new Error('AI response was blocked by content filter.');
      }
      throw new Error('AI returned an empty response.');
    }
    return content;
  }

  async function testAiConnection(provider, config) {
    await callAiChat({
      provider,
      config,
      systemPrompt: 'You are a helpful assistant.',
      userContent: 'Reply with OK.',
      temperature: null,
      allowReasoningFallback: true,
      timeoutMs: 25000,
    });
    return { ok: true };
  }

  global.HyliterAI = {
    AI_CONFIG_KEY,
    EXPORT_CONFIG_KEY,
    DEFAULT_PROMPT,
    DEFAULT_PROMPTS,
    getDefaultPrompt,
    isDefaultPrompt,
    CUSTOM_PROVIDER_KEYS,
    PROMPT_SLOT_KEYS,
    PROVIDER_DEFAULTS,
    isCustomProvider,
    createDefaultPrompts,
    createDefaultAiConfig,
    normalizeAiConfig,
    getActivePromptContent,
    extractPromptsBackup,
    applyPromptsBackup,
    getProviderConfig,
    createDefaultExportConfig,
    normalizeExportSubdir,
    sanitizeFilename,
    buildDownloadFilename,
    callAiChat,
    testAiConnection,
  };
})(typeof self !== 'undefined' ? self : window);