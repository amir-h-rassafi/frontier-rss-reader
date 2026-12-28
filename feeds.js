"use strict";

(() => {
  const CACHE_KEY = "frontierAiFeedCache";
  const CACHE_TTL_MS = 30 * 60 * 1000;
  const FETCH_TIMEOUT_MS = 10000;
  const MAX_EXCERPT_LENGTH = 155;
  const MAX_ITEMS_PER_FEED = 60;
  const DAY_MS = 24 * 60 * 60 * 1000;

  const CATEGORIES = [
    {
      id: "releases",
      label: "Major Releases & Labs",
      shortLabel: "Releases",
      description: "Model launches & updates across OpenAI, Google, Anthropic, Meta & NVIDIA",
      specific: true,
      pattern: /\b(introduc(?:ing|e)|announc(?:ing|e|ement)|launch(?:ing|ed|es)?|releas(?:ing|ed|es)|unveil(?:ing|ed)?|meet\s+(?:gemini|gpt|claude|llama|qwen|nemotron|muse|deepseek|gemma|openai)|what'?s\s+new|now\s+available|generally\s+available|new\s+(?:model|version|feature|generation|release|api)|major\s+(?:update|change|release)|year\s+in\s+review|gpt-?[456](?:\.\d)?|o[134](?:-mini|-pro)?|claude\s+(?:opus|sonnet|haiku|\d)|gemini\s+\d(?:\.\d)?|gemma\s+\d|embeddinggemma|llama\s+\d|nemotron\s+\d|deepseek-?[vr]\d|qwen\s*\d|rubin\s+platform|openai\s+voyager|gemini\s+robotics|gemini\s+titanium|genie\s+\d)\b/gi,
    },
    {
      id: "harness",
      label: "Agent Harnesses",
      shortLabel: "Harnesses",
      description: "Agents, harnesses, tool use, MCP, coding agents & orchestration",
      specific: true,
      pattern: /\b(harness(?:es)?|agents?|agentic|tool[- ]use|tool calling|mcp|model context protocol|browser[- ]use|computer[- ]use|coding agent\w*|claude code|codex|cursor|copilot|sandbox(?:es|ing)?|orchestrat(?:ion|e|or)|multi[- ]agent|sub-?agents?|autonomous agent\w*|cli agent\w*|agent skills?)\b/gi,
    },
    {
      id: "robotics",
      label: "Robotics",
      shortLabel: "Robotics",
      description: "Embodied AI, manipulation, VLA models, sim-to-real & world models",
      specific: true,
      pattern: /\b(robot(?:ics|s)?|embodied|manipulation|locomotion|humanoid\w*|vla|vision[- ]language[- ]action|sim[- ]?2[- ]?real|sim[- ]to[- ]real|world model\w*|teleoperat\w*|dexterous|dexterity|grasp(?:ing)?|lerobot|mujoco|corl|icra|actuator\w*|motion planning|quadruped|bimanual)\b/gi,
    },
    {
      id: "self-improvement",
      label: "Self-Improvement & RL",
      shortLabel: "Self-Improvement",
      description: "Self-improvement, RLHF/RLVR, reasoning, test-time scaling & reward learning",
      specific: true,
      pattern: /\b(self[- ]improv\w*|self[- ]play|self[- ]evolv\w*|self[- ]train\w*|self[- ]reflect\w*|self[- ]correct\w*|self[- ]supervised|recursive\s+self|reinforcement learning|policy gradient\w*|rlhf|rlvr|rlaif|grpo|ppo|dpo|reasoning|chain[- ]of[- ]thought|test[- ]time(?: compute| scaling)?|inference[- ]time scaling|post[- ]training|reward(?: model\w*| hack\w*)?|verif(?:ier|iable)\s+reward|alphazero|alphaevolve|synthetic data|curriculum learning|active learning|exploration strateg\w*|meta[- ]learning)\b/gi,
    },
    {
      id: "llm-knowledge",
      label: "LLM Knowledge",
      shortLabel: "LLM Knowledge",
      description: "Architectures, scaling laws, pre-training, RAG, memory & interpretability",
      specific: false,
      pattern: /\b(llms?|large language model\w*|language model\w*|transformer\w*|attention mechanism|scaling law\w*|pre[- ]train\w*|fine[- ]tun\w*|lora|qlora|rag|retrieval[- ]augmented|embeddings?|context(?: window| length| engineering)|prompt engineering|prompting|memory|knowledge(?: graph| base| distill\w*)|interpretability|mechanistic|open[- ]weight\w*|open[- ]source\s+(?:ai|model\w*|llm\w*)|tokeniz\w*|moe|mixture of experts|foundation model\w*|llama\s*\d|qwen\s*\d?|deepseek|mistral|gemma|claude|gpt-?\d|gemini|o[134]-?mini|frontier model\w*)\b/gi,
    },
    {
      id: "inference",
      label: "Inference & Systems",
      shortLabel: "Systems",
      description: "Speed, quantization, GPUs, serving, caching & data systems",
      specific: true,
      pattern: /\b(inference|latency|quantiz\w*|speculative decod\w*|kv[- ]?cache|flash[- ]?attention|gpu(?:s)?|tpu(?:s)?|cuda|triton|throughput|distill\w*|model serving|vllm|sglang|on[- ]device|edge ai|distributed training|training cluster|prompt caching|mlops|feature store\w*|data pipeline\w*|sqlite|datasette|fastapi|vector database\w*)\b/gi,
    },
    {
      id: "evals-safety",
      label: "Evals & Safety",
      shortLabel: "Evals & Safety",
      description: "Benchmarks, evals, alignment, red-teaming, security & AI risk",
      specific: true,
      pattern: /\b(evals?|evaluations?|benchmarks?|leaderboard\w*|rubric\w*|llm[- ]as[- ]a[- ]judge|safety|guardrails?|alignment|security|hallucinat\w*|jailbreak\w*|prompt injection|red[- ]team\w*|adversarial|toxicity|oversight|ai\s+(?:risk|policy|govern\w*)|bias|fairness|privacy|watermark\w*|fact[- ]check\w*)\b/gi,
    },
    {
      id: "multimodal",
      label: "Multimodal & Vision",
      shortLabel: "Multimodal",
      description: "Vision, video, audio, speech, diffusion & generative media",
      specific: true,
      pattern: /\b(multimodal|vision[- ]language|vlms?|lmms?|video generation|image generation|object detection|segmentation|diffusion model\w*|text[- ]to[- ]image|text[- ]to[- ]video|audio|speech|voice|tts|asr|music generation|3d\s+(?:generat\w*|reconstruct\w*)|nerf|gaussian splat\w*|visual language|ocr|computer vision)\b/gi,
    },
    {
      id: "perspectives",
      label: "Essays & Notes",
      shortLabel: "Essays & Notes",
      description: "Industry commentary, release notes, essays & general reflections",
      specific: false,
      fallback: true,
      pattern: null,
    },
  ];

  // Level 1 of the hierarchy: what kind of change a post describes.
  // CATEGORIES above are level 2 (topics); titles are level 3.
  const LAYERS = [
    { id: "models", label: "Models", description: "New models and capability jumps", leadWeight: 40 },
    { id: "features", label: "Features", description: "What shipped in products and tools", leadWeight: 14 },
    { id: "funding", label: "Funding & Companies", description: "Rounds, deals and company moves", leadWeight: 14 },
    { id: "research", label: "Research", description: "Papers, methods and results", leadWeight: 10 },
    { id: "infrastructure", label: "Infrastructure", description: "Chips, compute and inference", leadWeight: 8 },
    { id: "policy", label: "Safety & Policy", description: "Safeguards, security and regulation", leadWeight: 12 },
    { id: "perspectives", label: "Perspectives", description: "Essays, interviews and notes", leadWeight: 2 },
  ];

  const MODEL_NAME =
    "(?:gpt|claude|gemini|gemma|\\w+gemma|llama|qwen|\\w+stral|deepseek|nemotron|genie|lyria|veo|imagen|nano banana|glm|kimi|grok|muse|phi|sora|alpha(?:fold|genome|proof|evolve)|lfm|molmo|granite)";
  const MODEL_LAUNCH = [
    new RegExp(`^(?:introducing|announcing|meet)\\b.*\\b${MODEL_NAME}\\b`, "i"),
    new RegExp(`^${MODEL_NAME}\\b[\\w .-]{0,32}(?::|\\bis now available|\\bbrings\\b|\\baccelerates\\b|$)`, "i"),
    new RegExp(`\\b${MODEL_NAME}\\b.*\\b(?:sota|state[- ]of[- ]the[- ]art|frontier model|our next)\\b`, "i"),
  ];
  const LAYER_RULES = {
    features:
      /\b(introducing|now available|new features?|launch(?:es|ed)?|rolls? out|app|chatgpt|codex|devin|ios|iphone|plugins?|connectors?|studio|flow|tips|gets? smarter|works with|ship(?:s|ped)?|release[sd]?|sdk|api)\b/gi,
    funding:
      /(?:[$€£]\s?\d[\d.,]*\s?(?:k|m|b|t|bn|million|billion|trillion)\b)|\b(rais(?:es|ed|ing)|series [a-h]|seed|funding|valuation|ipos?|acquir(?:e|es|ed|ing)|acquisition|merger|venture|vcs?|unicorns?|investors?|invests?|startups?|deals?|revenue|partner(?:s|ship)?|office in|layoffs?|hires?)\b/gi,
    research:
      /\b(scaling laws?|neurips|icml|iclr|acl|aaai|cdc|cvpr|papers?|learning|theor(?:y|em)|discover\w*|scientific|scientists?|physicists?|cells?|dna|quantum|distillation|interpretability|benchmark(?:s|ing)?|evaluation|post-training|reasoning|transformers?|embeddings?)\b/gi,
    infrastructure:
      /\b(inference|gpus?|tpus?|chips?|cuda|data ?cent(?:er|re)s?|latency|throughput|vllm|kernels?|faster|quantiz\w*|compute|tsmc|semiconductors?|serving|containers?|jetson|rtx|dgx|tensorrt|dynamo|on-device|power grid)\b/gi,
    policy:
      /\b(safety|safeguards?|guardrails?|security|cyber\w*|regulat\w*|polic(?:y|ies)|congress|senate|trump|court|judge|lawsuits?|ban(?:s|ned)?|export|federal|oversight|alignment|misuse|privacy|risks?|watermark\w*|authenticity|crypto wars?|election|hack(?:s|ing)?|red[- ]team\w*)\b/gi,
    perspectives:
      /^(?:quoting|podcast|how i|why|advice|my |the state of|is it|do |are )|\b(year in review|interview|essay|podcast|keynote|thoughts)\b/gi,
  };
  // An announced round, acquisition or listing decides the layer on its own.
  const DEAL =
    /\b(?:acquires?|acquired|to buy|raises|raised|series [a-h]|ipo|funding rounds?)\b|[$€£]\s?\d[\d.,]*\s?(?:m|b|t|bn|million|billion|trillion)\b/i;
  // One title keyword outweighs a general source's usual layer; writers and research labs are stickier.
  const SOURCE_PRIOR = 1.5;
  const STRONG_PRIOR = 3;

  function countMatches(text, pattern) {
    if (!text || !pattern) {
      return 0;
    }
    pattern.lastIndex = 0;
    const matches = text.match(pattern);
    return matches ? matches.length : 0;
  }

  function classifyPostCategories(item) {
    const title = item && item.title ? item.title : "";
    const excerpt = item && item.excerpt ? item.excerpt : "";
    const scored = [];

    CATEGORIES.forEach((cat, order) => {
      if (cat.fallback || !cat.pattern) {
        return;
      }
      const titleHits = countMatches(title, cat.pattern);
      const excerptHits = countMatches(excerpt, cat.pattern);
      const weight = titleHits * 4 + excerptHits + (cat.specific && titleHits > 0 ? 1.5 : 0);
      if (weight > 0) {
        scored.push({ id: cat.id, weight, order });
      }
    });

    if (scored.length === 0) {
      return ["perspectives"];
    }

    scored.sort((a, b) => b.weight - a.weight || a.order - b.order);
    return scored.slice(0, 2).map((entry) => entry.id);
  }


  const FEEDS = [
    {
      id: "lillog",
      name: "Lil'Log",
      label: "Lil'Log (Lilian Weng)",
      url: "https://lilianweng.github.io/index.xml",
      siteUrl: "https://lilianweng.github.io/",
      layer: "research",
      focused: true,
    },
    {
      id: "interconnects",
      name: "Interconnects",
      label: "Interconnects (Nathan Lambert)",
      url: "https://www.interconnects.ai/feed",
      siteUrl: "https://www.interconnects.ai/",
      layer: "perspectives",
      focused: true,
    },
    {
      id: "ahead-of-ai",
      name: "Ahead of AI",
      label: "Ahead of AI (Sebastian Raschka)",
      url: "https://magazine.sebastianraschka.com/feed",
      siteUrl: "https://magazine.sebastianraschka.com/",
      layer: "research",
      focused: true,
    },
    {
      id: "chip-huyen",
      name: "Chip Huyen",
      label: "Chip Huyen",
      url: "https://huyenchip.com/feed.xml",
      siteUrl: "https://huyenchip.com/",
      layer: "perspectives",
      focused: true,
    },
    {
      id: "eugene-yan",
      name: "Eugene Yan",
      label: "Eugene Yan",
      url: "https://eugeneyan.com/rss/",
      siteUrl: "https://eugeneyan.com/",
      layer: "perspectives",
      focused: true,
    },
    {
      id: "simon-willison",
      name: "Simon Willison",
      label: "Simon Willison",
      url: "https://simonwillison.net/atom/everything/",
      siteUrl: "https://simonwillison.net/",
      layer: "perspectives",
      focused: true,
    },
    {
      id: "bair",
      name: "BAIR Blog",
      label: "BAIR Blog",
      url: "https://bair.berkeley.edu/blog/feed.xml",
      siteUrl: "https://bair.berkeley.edu/blog/",
      layer: "research",
      focused: true,
    },
    {
      id: "deepmind",
      name: "Google DeepMind",
      label: "Google DeepMind",
      url: "https://deepmind.google/blog/rss.xml",
      siteUrl: "https://deepmind.google/blog/",
      layer: "research",
      lab: true,
    },
    {
      id: "huggingface",
      name: "Hugging Face",
      label: "Hugging Face Blog",
      url: "https://huggingface.co/blog/feed.xml",
      siteUrl: "https://huggingface.co/blog/",
      layer: "research",
    },
    {
      id: "openai",
      name: "OpenAI",
      label: "OpenAI News",
      url: "https://openai.com/news/rss.xml",
      siteUrl: "https://openai.com/news/",
      layer: "features",
      lab: true,
    },
    {
      id: "google-ai",
      name: "Google AI",
      label: "Google AI Blog",
      url: "https://blog.google/technology/ai/rss/",
      siteUrl: "https://blog.google/technology/ai/",
      layer: "features",
      lab: true,
    },
    {
      id: "meta-ai",
      name: "Meta Engineering",
      label: "Meta Engineering (AI/ML)",
      url: "https://engineering.fb.com/category/ml-applications/feed/",
      siteUrl: "https://engineering.fb.com/category/ml-applications/",
      layer: "infrastructure",
    },
    {
      id: "nvidia",
      name: "NVIDIA Technical",
      label: "NVIDIA Technical Blog",
      url: "https://developer.nvidia.com/blog/feed/",
      siteUrl: "https://developer.nvidia.com/blog/",
      layer: "infrastructure",
    },
    {
      id: "mistral",
      name: "Mistral",
      label: "Mistral AI News",
      url: "https://mistral.ai/news/rss",
      siteUrl: "https://mistral.ai/news",
      layer: "features",
      lab: true,
    },
    {
      id: "techcrunch-ai",
      name: "TechCrunch",
      label: "TechCrunch AI",
      url: "https://techcrunch.com/category/artificial-intelligence/feed/",
      siteUrl: "https://techcrunch.com/category/artificial-intelligence/",
      layer: "perspectives",
    },
    {
      id: "crunchbase",
      name: "Crunchbase News",
      label: "Crunchbase News",
      url: "https://news.crunchbase.com/feed/",
      siteUrl: "https://news.crunchbase.com/",
      layer: "funding",
      focused: true,
    },
    {
      id: "latent-space",
      name: "Latent Space",
      label: "Latent Space",
      url: "https://latent.space/feed",
      siteUrl: "https://latent.space/",
      layer: "perspectives",
      focused: true,
    },
  ];

  const FEEDS_BY_ID = Object.fromEntries(FEEDS.map((feed) => [feed.id, feed]));

  function plainTitle(title) {
    return String(title || "")
      .replace(/[\u2010-\u2015]/g, "-")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/^\[[^\]]+\]\s*/, "")
      .trim();
  }

  function isModelLaunch(title) {
    return !/^(?:how\b|mistral (?!\w* ?\d))/i.test(title) && MODEL_LAUNCH.some((re) => re.test(title));
  }

  function classifyLayer(item) {
    const title = plainTitle(item.title);
    const feed = FEEDS_BY_ID[item.sourceId];
    if (isModelLaunch(title)) {
      return "models";
    }
    const prior = feed && feed.focused ? STRONG_PRIOR : SOURCE_PRIOR;
    if (DEAL.test(title) && !(feed && feed.focused)) {
      return "funding";
    }
    let best = feed ? feed.layer : "perspectives";
    let bestScore = 0;
    for (const layer of LAYERS) {
      const rule = LAYER_RULES[layer.id];
      const score =
        (rule ? countMatches(title, rule) * 2 + Math.min(2, countMatches(item.excerpt, rule)) * 0.5 : 0) +
        (feed && feed.layer === layer.id ? prior : 0);
      if (score > bestScore) {
        best = layer.id;
        bestScore = score;
      }
    }
    return best;
  }

  // Named models in a title ("gpt-6.3", "gemini titanium"), used to link coverage across sources.
  function namedModels(title) {
    const re = new RegExp(`\\b(${MODEL_NAME})[- ]?((?:[A-Z]\\w+|\\d[\\w.]*))?`, "gi");
    const names = new Set();
    for (const match of plainTitle(title).matchAll(re)) {
      const suffix = match[2] && /^[A-Z\d]/.test(match[2]) ? match[2].replace(/\.$/, "") : "";
      const compound = /gemma$|stral$/i.test(match[1]) && match[1].length > 7;
      if (suffix || compound) {
        names.add(`${match[1]} ${suffix}`.trim().toLowerCase());
      }
    }
    return names;
  }

  // Collapse the same headline from several feeds, assign layer + topics, and score for lead position.
  function buildBriefing(items) {
    const now = Date.now();
    const byTitle = new Map();
    const stories = [];
    for (const item of items) {
      const key = plainTitle(item.title).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
      const known = byTitle.get(key);
      if (known && Math.abs(known.timestamp - item.timestamp) < 7 * DAY_MS) {
        if (known.sourceId !== item.sourceId && !known.alsoIn.some((o) => o.sourceId === item.sourceId)) {
          known.alsoIn.push(item);
        }
        continue;
      }
      const topics = classifyPostCategories(item);
      const story = {
        ...item,
        title: item.title.replace(/^\[[^\]]+\]\s*/, "") || item.title,
        categories: topics,
        primaryCategory: topics[0],
        layer: classifyLayer(item),
        alsoIn: [],
      };
      byTitle.set(key, story);
      stories.push(story);
    }

    const mentions = new Map();
    for (const story of stories) {
      story.names = namedModels(story.title);
      for (const name of story.names) {
        mentions.set(name, [...(mentions.get(name) || []), story]);
      }
    }
    for (const story of stories) {
      const seen = new Set([story.sourceId, ...story.alsoIn.map((o) => o.sourceId)]);
      story.related = [];
      for (const name of story.names) {
        for (const other of mentions.get(name)) {
          if (!seen.has(other.sourceId) && Math.abs(other.timestamp - story.timestamp) < 10 * DAY_MS) {
            seen.add(other.sourceId);
            story.related.push(other);
          }
        }
      }
      const layer = LAYERS.find((l) => l.id === story.layer);
      const feed = FEEDS_BY_ID[story.sourceId];
      const ageDays = Math.max(0, (now - story.timestamp) / DAY_MS);
      story.score =
        layer.leadWeight +
        (feed && feed.lab ? 10 : 0) +
        (/^(introducing|announcing|meet)\b/i.test(story.title) ? 6 : 0) +
        (story.alsoIn.length + story.related.length) * 6 -
        ageDays * 2.5;
    }
    return stories;
  }

  function collapseWhitespace(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function stripHtmlToText(raw) {
    const str = String(raw || "");
    if (!str.trim()) {
      return "";
    }
    const needsDecode =
      /<[a-z][\s\S]*>/i.test(str) ||
      /&(?:#\d+|#x[0-9a-f]+|[a-z]+);/i.test(str);
    if (!needsDecode) {
      return collapseWhitespace(str);
    }
    const parsed = new DOMParser().parseFromString(str, "text/html");
    return collapseWhitespace(parsed.body ? parsed.body.textContent : str);
  }

  function truncateAtWord(text, maxLen) {
    const clean = collapseWhitespace(text);
    if (clean.length <= maxLen) {
      return clean;
    }
    const slice = clean.slice(0, maxLen);
    const lastSpace = slice.lastIndexOf(" ");
    const cut = lastSpace > maxLen * 0.6 ? slice.slice(0, lastSpace) : slice;
    return `${cut.replace(/[,:;.\-\u2013\u2014]+$/, "").trim()}…`;
  }

  function getDirectChildText(parent, tagNames) {
    for (const child of parent.children) {
      const localName = child.localName || child.tagName;
      if (tagNames.includes(localName)) {
        const text = child.textContent;
        if (text && text.trim()) {
          return text.trim();
        }
      }
    }
    return "";
  }

  function getFirstTagNode(parent, tagName) {
    for (const child of parent.children) {
      const localName = child.localName || child.tagName;
      if (localName === tagName) {
        return child;
      }
    }
    const nodes = parent.getElementsByTagName(tagName);
    return nodes.length > 0 ? nodes[0] : null;
  }

  function getDateString(node, format) {
    const names =
      format === "atom"
        ? ["published", "updated", "date"]
        : ["pubDate", "date", "published", "updated"];

    for (const name of names) {
      const text = getDirectChildText(node, [name]);
      if (text) {
        return text;
      }
    }

    const dcDates = node.getElementsByTagNameNS("*", "date");
    if (dcDates.length > 0 && dcDates[0].textContent) {
      return dcDates[0].textContent.trim();
    }

    return "";
  }

  function decodeTitle(titleNode) {
    if (!titleNode) {
      return "Untitled";
    }
    const raw = titleNode.textContent || "";
    const type = (titleNode.getAttribute("type") || "").toLowerCase();
    if (type === "html" || type === "xhtml") {
      return stripHtmlToText(raw) || "Untitled";
    }
    return stripHtmlToText(raw) || "Untitled";
  }

  function extractExcerpt(node, format, title) {
    const names =
      format === "atom"
        ? ["summary", "content"]
        : ["description", "encoded", "summary", "content"];

    let raw = getDirectChildText(node, names);
    if (!raw && format === "rss") {
      const encoded = node.getElementsByTagNameNS("*", "encoded");
      if (encoded.length > 0 && encoded[0].textContent) {
        raw = encoded[0].textContent.trim();
      }
    }

    const plain = stripHtmlToText(raw);
    if (!plain) {
      return "";
    }
    if (title && plain.toLowerCase() === title.toLowerCase()) {
      return "";
    }
    return truncateAtWord(plain, MAX_EXCERPT_LENGTH);
  }

  function sanitizeHttpUrl(rawUrl, baseUrl) {
    const trimmed = String(rawUrl || "").trim();
    if (!trimmed) {
      return "";
    }
    try {
      const parsed = new URL(trimmed, baseUrl);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.href;
      }
    } catch {
      return "";
    }
    return "";
  }

  function extractLink(node, format, baseUrl) {
    let candidate = "";

    if (format === "atom") {
      const links = Array.from(node.children).filter(
        (child) => (child.localName || child.tagName) === "link"
      );

      const alternate = links.find((el) => {
        const rel = (el.getAttribute("rel") || "alternate").toLowerCase();
        return rel === "alternate" && el.getAttribute("href");
      });

      if (alternate) {
        candidate = alternate.getAttribute("href");
      } else {
        const anyHref = links.find((el) => el.getAttribute("href"));
        if (anyHref) {
          candidate = anyHref.getAttribute("href");
        } else {
          const idText = getDirectChildText(node, ["id"]);
          if (/^https?:\/\//i.test(idText)) {
            candidate = idText;
          }
        }
      }
    } else {
      const linkNode = getFirstTagNode(node, "link");
      if (linkNode) {
        candidate = (linkNode.textContent || "").trim() || linkNode.getAttribute("href") || "";
      }
      if (!candidate) {
        const guidText = getDirectChildText(node, ["guid"]);
        if (/^https?:\/\//i.test(guidText)) {
          candidate = guidText;
        }
      }
    }

    return sanitizeHttpUrl(candidate, baseUrl);
  }

  function parseEntry(node, format, feed) {
    const titleNode = getFirstTagNode(node, "title");
    const title = decodeTitle(titleNode);
    const link = extractLink(node, format, feed.url);
    if (!link) {
      return null;
    }

    const rawDate = getDateString(node, format);
    const parsedMs = rawDate ? Date.parse(rawDate) : NaN;
    const timestamp = Number.isFinite(parsedMs) ? parsedMs : 0;
    const excerpt = extractExcerpt(node, format, title);

    return {
      title,
      link,
      excerpt,
      sourceId: feed.id,
      sourceName: feed.name,
      timestamp,
    };
  }

  function parseFeedXml(xmlText, feed) {
    const cleanedXml = String(xmlText || "")
      .replace(/^\uFEFF/, "")
      .trim();

    if (!cleanedXml) {
      throw new Error("Empty response");
    }

    const doc = new DOMParser().parseFromString(cleanedXml, "application/xml");
    if (doc.getElementsByTagName("parsererror").length > 0) {
      throw new Error("Invalid XML");
    }

    const rssItems = doc.getElementsByTagName("item");
    if (rssItems.length > 0) {
      return Array.from(rssItems)
        .map((node) => parseEntry(node, "rss", feed))
        .filter(Boolean)
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, MAX_ITEMS_PER_FEED);
    }

    const atomEntries = doc.getElementsByTagName("entry");
    if (atomEntries.length > 0) {
      return Array.from(atomEntries)
        .map((node) => parseEntry(node, "atom", feed))
        .filter(Boolean)
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, MAX_ITEMS_PER_FEED);
    }

    return [];
  }

  async function fetchFeed(feed) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(feed.url, {
        signal: controller.signal,
        headers: {
          Accept:
            "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const xmlText = await response.text();
      return parseFeedXml(xmlText, feed);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function fetchAllFeeds() {
    const results = await Promise.allSettled(FEEDS.map((feed) => fetchFeed(feed)));
    const items = [];
    const failedFeeds = [];

    results.forEach((result, index) => {
      const feed = FEEDS[index];
      if (result.status === "fulfilled") {
        items.push(...result.value);
      } else {
        const reason = result.reason;
        const error =
          reason && reason.name === "AbortError"
            ? "Timed out"
            : reason && reason.message
              ? reason.message
              : "Request failed";
        failedFeeds.push({ id: feed.id, name: feed.name, error });
      }
    });

    items.sort((a, b) => b.timestamp - a.timestamp);
    return { items, failedFeeds };
  }

  function formatRelativeDate(timestamp) {
    if (!timestamp) {
      return "";
    }

    const now = Date.now();
    const diffMs = now - timestamp;

    if (diffMs >= 0 && diffMs < 60 * 1000) {
      return "Just now";
    }

    const diffMins = Math.floor(diffMs / (60 * 1000));
    if (diffMins >= 1 && diffMins < 60) {
      return `${diffMins}m ago`;
    }

    const diffHours = Math.floor(diffMs / (60 * 60 * 1000));
    if (diffHours >= 1 && diffHours < 24) {
      return `${diffHours}h ago`;
    }

    const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));
    if (diffDays >= 1 && diffDays < 7) {
      return `${diffDays}d ago`;
    }

    const date = new Date(timestamp);
    const sameYear = date.getFullYear() === new Date(now).getFullYear();
    return date.toLocaleDateString(
      undefined,
      sameYear
        ? { month: "short", day: "numeric" }
        : { month: "short", day: "numeric", year: "numeric" }
    );
  }

  function formatStatusTimestamp(timestamp) {
    if (!timestamp) {
      return "Not updated yet";
    }
    const rel = formatRelativeDate(timestamp);
    return rel ? `Updated ${rel}` : "Updated";
  }

  function normalizeCachedItem(item) {
    if (!item || typeof item !== "object") {
      return null;
    }
    return {
      title: typeof item.title === "string" ? item.title : "Untitled",
      link: typeof item.link === "string" ? item.link : "",
      excerpt: typeof item.excerpt === "string" ? item.excerpt : "",
      sourceId: typeof item.sourceId === "string" ? item.sourceId : "",
      sourceName: typeof item.sourceName === "string" ? item.sourceName : "",
      timestamp: typeof item.timestamp === "number" ? item.timestamp : 0,
    };
  }

  async function readCache() {
    try {
      const result = await chrome.storage.local.get(CACHE_KEY);
      const cache = result ? result[CACHE_KEY] : null;
      if (cache && Array.isArray(cache.items) && typeof cache.timestamp === "number") {
        return {
          timestamp: cache.timestamp,
          items: cache.items.map(normalizeCachedItem).filter((it) => it && it.link),
          failedFeeds: Array.isArray(cache.failedFeeds) ? cache.failedFeeds : [],
        };
      }
    } catch {
      // Ignore storage read errors and fall back to network fetch.
    }
    return null;
  }

  async function writeCache(data) {
    try {
      await chrome.storage.local.set({ [CACHE_KEY]: data });
    } catch {
      // Ignore storage write errors so the UI still renders fetched items.
    }
  }

  function onCacheChanged(callback) {
    try {
      if (
        typeof chrome !== "undefined" &&
        chrome.storage &&
        chrome.storage.onChanged &&
        typeof chrome.storage.onChanged.addListener === "function"
      ) {
        chrome.storage.onChanged.addListener((changes, areaName) => {
          if (areaName !== "local" || !changes[CACHE_KEY]) {
            return;
          }
          const cache = changes[CACHE_KEY].newValue;
          if (cache && Array.isArray(cache.items) && typeof cache.timestamp === "number") {
            callback({
              timestamp: cache.timestamp,
              items: cache.items.map(normalizeCachedItem).filter((it) => it && it.link),
              failedFeeds: Array.isArray(cache.failedFeeds) ? cache.failedFeeds : [],
            });
          }
        });
      }
    } catch {
      // Ignore listener registration errors outside extension context.
    }
  }

  window.FrontierFeeds = Object.freeze({
    CACHE_KEY,
    CACHE_TTL_MS,
    FETCH_TIMEOUT_MS,
    FEEDS,
    CATEGORIES,
    LAYERS,
    fetchFeed,
    fetchAllFeeds,
    parseFeedXml,
    classifyPostCategories,
    classifyLayer,
    buildBriefing,
    sanitizeHttpUrl,
    formatRelativeDate,
    formatStatusTimestamp,
    readCache,
    writeCache,
    onCacheChanged,
  });
})();
