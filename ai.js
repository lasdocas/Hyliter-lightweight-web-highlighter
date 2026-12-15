// Hyliter AI 增强与导出路径工具（兼容 Service Worker 与 Options 页面）

(function (global) {
  'use strict';

  const AI_CONFIG_KEY = 'hyliterAiConfig';
  const EXPORT_CONFIG_KEY = 'hyliterExportConfig';

  const DEFAULT_PROMPTS = {
    'zh-CN': "请结合文档中提供的文章标题、出处语境及每个词条附带的原文句子，将这份单词和词组列表整理成一份高可读性的英文词汇学习 Markdown 文档。\n\n【内容要求】\n\n1. **严格保留顺序**：完整保留原文档中所有单词和词组及其原始顺序，禁止遗漏、合并或中途简化。\n2. **Oxford 3000™ 定义词汇约束**：全部英文部分——包括 `Quick Meaning`、`Context`、`Meaning` 中的英文定义以及例句——均须参考《牛津高阶词典》标准，使用 **Oxford 3000™ 核心词汇（CEFR A1–B2 级别）** 编写，语言自然、地道、清晰易懂，且释义需精准贴合该出处文章的实际语境。\n3. **牛津词典规范与双解锚定**：\n- **禁止循环定义**：英文解释中不得出现目标词本身或其直接词形变化（例如不用 *happy* 解释 *happiness*）。\n- **禁止同义词敷衍**：不得仅用另一个冷门近义词直接替换，必须用高频基础词把逻辑讲清楚。\n- **标准词典句式**：动词释义以 `to do something...` 开头，名词以 `a person/thing that...` 开头，形容词以 `used to describe...` 或直接描述特征的简单短语开头；若为保证准确性必须引入极个别超纲专有名词，请用全大写字母（如 `INTERNET`）标出。\n- **简明中文锚定（Collins 双解风格）**：在 `Meaning` 的英文定义句号后，**直接空一格附上简明、精准的简体中文对应词（不加粗、不加破折号）**。中文部分仅给出贴合当前词性与文章语境的 1–2 个核心词义（例如形容词译为 `详细的`，动词译为 `激增；飙升`），**严禁把前面的整句英文解释直接翻译成中文长句**。\n\n4. **精准词性标注**：为每个词条补充准确的词性或短语类型标注（如 `adj.` / `n.` / `v.` / `phr. v.` / `phrase` / `n. phrase`）。\n5. **原句忠实保留**：若输入中提供了该词条所在的原句，原样保留该原句（不要改写或修正原文标点），使用引用块配合斜体展示，并在句中将对应的高亮词或词组（含时态、单复数或大小写变化）加粗；若未提供原句，直接省略原句引用块，不要自行编造。\n6. **高质量英文例句**：每个词条提供 2 句自然实用的英文例句（同样控制在 Oxford 3000™ 词汇范围内，让学习者能零障碍聚焦于目标词的用法）。\n\n【Markdown 排版结构】\n\n1. 顶部使用一级标题 `# [Glossary] 文章标题`，紧接单行引用块直接给出出处与完整原文网址（不用文字超链接，不加词条数统计；若未提供媒体名或网址，仅保留已有项，不要编造）：\n\n> **Source:** *媒体名* — 完整原文网址\n\n2. `## Quick Reference` 速查表格，包含 4 列：`| # | Word / Phrase | Type | Quick Meaning |`。\n- `Word / Phrase` 列仅使用加粗（`**词条**`）。\n- `Type` 列使用斜体（如 `*adj.*`）。\n- `Quick Meaning` 列用简短的 **Oxford 3000™** 英文词组概括核心义项（控制在 3–8 个英文词以内）。\n\n3. `## Detailed Notes` 详细笔记（与速查表之间不加分割线），每个词条严格按以下模板排版：\n\n### 序号. word or phrase *(type)*\n\n> *原文所在句子，句中对应的高亮词或词组用 **keyword** 加粗标记（未提供原句时省略此引用块）。*\n\n- **Context:** 用 1 句基于 Oxford 3000™ 的简单英语说明该词在文章或同类报道中的使用语境。\n- **Meaning:** 用 1 句符合《牛津高阶词典》风格、严格基于 Oxford 3000™ 的简单英语解释核心含义。 简明中文词义\n- **Examples:**\n1. 第一条例句（使用 Oxford 3000™ 基础词构建语境），目标词头或词组（含时态、单复数或大小写变化）用 `keyword` 标记。\n2. 第二条例句（使用 Oxford 3000™ 基础词构建语境），同样用 `keyword` 标记。\n\n【格式与输出限制】\n\n1. 全篇仅在例句中使用行内代码 `keyword` 标记关键词；原句中仅使用引用块配斜体加粗（`> *... **keyword** ...*`）；标题与表格中均不使用行内代码。\n2. 请直接输出 Markdown 正文，不要添加任何开场白、结束语或最外层代码块（如 ```markdown）。",
    en: "Using the article title, source context, and the original sentence provided with each entry, organize this list of words and phrases into a clean, highly readable English vocabulary study guide in Markdown.\n\n[Content Requirements]\n\n1. **Strictly Preserve Order**: Keep every word and phrase from the input in its exact original order. Do not omit, merge, or simplify entries partway through.\n2. **Oxford 3000™ Defining Vocabulary**: All English text—including `Quick Meaning`, `Context`, `Meaning`, and example sentences—must follow *Oxford Advanced Learner's Dictionary* standards, written strictly using **Oxford 3000™ core vocabulary (CEFR A1–B2)** in natural, clear, idiomatic English tailored to the source article's context.\n3. **Oxford Dictionary Definition Rules**:\n- **No Circular Definitions**: Never use the target word itself or its direct morphological variants in the definition (e.g., do not define *happiness* using *happy*).\n- **No Obscure Synonyms**: Never gloss over a word with another rare synonym; explain the core logic using high-frequency basic words.\n- **Standard Dictionary Phrasing**: Start verb definitions with `to do something...`, noun definitions with `a person/thing that...`, and adjective definitions with `used to describe...` or a simple descriptive phrase. If an advanced proper noun is strictly necessary for accuracy, write it in ALL CAPS (e.g., `INTERNET`).\n4. **Accurate Part-of-Speech Labels**: Add a precise part-of-speech or phrase-type label for each entry (e.g., `adj.` / `n.` / `v.` / `phr. v.` / `phrase` / `n. phrase`).\n5. **Faithful Original Sentence**: If an original sentence is provided for an entry, keep it verbatim (do not rewrite it or alter its punctuation) inside an italicized blockquote, bolding the matching highlighted word or phrase (including tense, plural, or capitalization variants). If no original sentence is provided, omit the blockquote rather than inventing one.\n6. **Practical Example Sentences**: Provide 2 natural, practical English example sentences for each entry, also written within Oxford 3000™ vocabulary so learners can focus effortlessly on how the target item is used.\n\n[Markdown Formatting]\n\n1. Start with a level-1 heading `# [Glossary] <Article Title>`, followed immediately by a single-line blockquote showing the publication name and full raw URL (no Markdown hyperlink text, no entry count; if either the publication name or URL is missing, include only what is provided without inventing anything):\n\n> **Source:** *Publication Name* — Full Source URL\n\n2. Add a `## Quick Reference` table with 4 columns: `| # | Word / Phrase | Type | Quick Meaning |`.\n- Use bold only (`**entry**`) in `Word / Phrase`.\n- Use italics (e.g., `*adj.*`) in `Type`.\n- Keep `Quick Meaning` to a short Oxford 3000™ English phrase (3–8 words) summarizing the core meaning.\n\n3. Add a `## Detailed Notes` section (with no horizontal rule between the table and this section), formatting every entry strictly with the template below:\n\n### Number. word or phrase *(type)*\n\n> *Original sentence from the article, with the target **keyword** in bold (omit this blockquote if no original sentence is provided).*\n\n- **Context:** One simple Oxford 3000™ sentence explaining how this word or phrase is used in the article or similar reporting.\n- **Meaning:** One simple Oxford 3000™ sentence in *Oxford Advanced Learner's Dictionary* style explaining the core meaning.\n- **Examples:**\n1. First example sentence using Oxford 3000™ core words, marking the target word or phrase (including tense, plural, or capitalization variants) with inline code `keyword`.\n2. Second example sentence using Oxford 3000™ core words, likewise marking the target word or phrase with `keyword`.\n\n[Format & Output Restrictions]\n\n1. Use inline code `keyword` strictly inside the example sentences only. In the original sentence blockquote, use italics with bold (`> *... **keyword** ...*`) only. Never use inline code in headings or tables.\n2. Output the Markdown content directly without any opening remarks, closing remarks, or outer code fences (such as ```markdown).",
    es: "A partir del título del artículo, el contexto de la fuente y la oración original proporcionada para cada entrada, organiza esta lista de palabras y frases en una guía de estudio de vocabulario en inglés clara y legible en formato Markdown.\n\n[Requisitos de contenido]\n\n1. **Conserva estrictamente el orden**: Mantén todas las palabras y frases de la entrada en su orden original exacto, sin omitir, fusionar ni simplificar elementos.\n2. **Vocabulario definitorio Oxford 3000™**: Todo el texto en inglés—incluidos `Quick Meaning`, `Context`, la definición en inglés de `Meaning` y las oraciones de ejemplo—debe seguir el estándar del *Oxford Advanced Learner's Dictionary*, redactado con **vocabulario básico Oxford 3000™ (MCER A1–B2)** de forma natural, clara y fiel al contexto real del artículo.\n3. **Normas de diccionario y anclaje bilingüe**:\n- **Sin definiciones circulares**: No uses la palabra objetivo ni sus variantes morfológicas directas dentro de la explicación en inglés.\n- **Sin sinónimos poco frecuentes**: No sustituyas una palabra difícil por otro sinónimo raro; explica el sentido con palabras básicas de alta frecuencia.\n- **Fraseo estándar de diccionario**: Comienza los verbos con `to do something...`, los sustantivos con `a person/thing that...`, y los adjetivos con `used to describe...` o una frase descriptiva sencilla. Si es imprescindible incluir algún nombre propio avanzado, escríbelo en MAYÚSCULAS (p. ej., `INTERNET`).\n- **Anclaje breve en español**: Justo después del punto final de la definición en inglés de `Meaning`, **añade un espacio y 1 o 2 equivalentes breves y precisos en español acordes al contexto (sin negrita ni guion)**. No traduzcas la oración completa de definición al español.\n4. **Etiqueta gramatical precisa**: Añade a cada entrada su categoría gramatical o tipo de expresión (p. ej., `adj.` / `n.` / `v.` / `phr. v.` / `phrase` / `n. phrase`).\n5. **Oración original fiel**: Si se proporciona una oración original para la entrada, consérvala literalmente (sin reescribirla ni cambiar su puntuación) dentro de una cita en cursiva, resaltando en negrita la palabra o frase destacada (incluidas variantes de tiempo verbal, plural o mayúsculas). Si no se proporciona, omite la cita y no la inventes.\n6. **Oraciones de ejemplo útiles**: Incluye 2 oraciones de ejemplo en inglés naturales y prácticas por entrada, también dentro del vocabulario Oxford 3000™.\n\n[Formato Markdown]\n\n1. Empieza con un encabezado de nivel 1 `# [Glossary] Título del artículo`, seguido inmediatamente por una cita de una sola línea con el medio y la URL completa sin formato de hipervínculo ni conteo de entradas (si falta el nombre del medio o la URL, incluye solo lo disponible sin inventar nada):\n\n> **Source:** *Nombre del medio* — URL completa de origen\n\n2. Añade una tabla `## Quick Reference` con 4 columnas: `| # | Word / Phrase | Type | Quick Meaning |`.\n- Usa solo negrita (`**entrada**`) en `Word / Phrase`.\n- Usa cursiva (p. ej., `*adj.*`) en `Type`.\n- Resume el significado principal en `Quick Meaning` con una frase breve en inglés Oxford 3000™ (3–8 palabras).\n\n3. Añade la sección `## Detailed Notes` (sin línea divisoria entre la tabla y esta sección), dando formato a cada entrada estrictamente con esta plantilla:\n\n### Número. word or phrase *(type)*\n\n> *Oración original del artículo con el término **keyword** en negrita (omite esta cita si no se proporcionó oración original).*\n\n- **Context:** Una oración sencilla en inglés Oxford 3000™ explicando cómo se usa esta palabra o frase en el artículo o en noticias similares.\n- **Meaning:** Una oración sencilla en inglés Oxford 3000™ al estilo del *Oxford Advanced Learner's Dictionary* explicando el significado principal. Equivalente breve en español\n- **Examples:**\n1. Primera oración de ejemplo con vocabulario Oxford 3000™, marcando el término objetivo (incluidas variantes de tiempo, plural o mayúsculas) con código en línea `keyword`.\n2. Segunda oración de ejemplo con vocabulario Oxford 3000™, marcando igualmente el término objetivo con `keyword`.\n\n[Restricciones de formato y salida]\n\n1. Usa código en línea `keyword` únicamente dentro de las oraciones de ejemplo. En la cita de la oración original usa solo cursiva con negrita (`> *... **keyword** ...*`). Nunca uses código en línea en encabezados ni tablas.\n2. Devuelve directamente el contenido Markdown sin comentarios iniciales, despedidas ni bloques de código externos (como ```markdown).",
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