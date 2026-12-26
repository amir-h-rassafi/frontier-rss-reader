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

  function analyzeTrends(items) {
    const now = Date.now();
    const t14 = now - 14 * DAY_MS;
    const t30 = now - 30 * DAY_MS;
    const t28 = now - 28 * DAY_MS;

    const statsById = {};
    CATEGORIES.forEach((cat, order) => {
      statsById[cat.id] = {
        id: cat.id,
        label: cat.label,
        shortLabel: cat.shortLabel,
        description: cat.description,
        fallback: Boolean(cat.fallback),
        order,
        totalCount: 0,
        primaryCount: 0,
        recent14d: 0,
        recent30d: 0,
        recentSourceSet: new Set(),
        allSourceSet: new Set(),
        buckets: [0, 0, 0, 0],
        items: [],
        primaryItems: [],
      };
    });

    for (const item of items) {
      const catIds = classifyPostCategories(item);
      item.categories = catIds;
      item.primaryCategory = catIds[0];
      item.trends = catIds;
      const ts = item.timestamp || 0;

      catIds.forEach((cid, idx) => {
        const s = statsById[cid];
        if (!s) {
          return;
        }
        s.totalCount += 1;
        s.allSourceSet.add(item.sourceId);
        s.items.push(item);

        if (idx === 0) {
          s.primaryCount += 1;
          s.primaryItems.push(item);
        }
        if (ts >= t30) {
          s.recent30d += 1;
          s.recentSourceSet.add(item.sourceId);
        }
        if (ts >= t14) {
          s.recent14d += 1;
        }
        if (ts >= t28) {
          const ageDays = Math.max(0, Math.floor((now - ts) / DAY_MS));
          const bucketIdx = Math.min(3, Math.max(0, 3 - Math.floor(ageDays / 7)));
          s.buckets[bucketIdx] += 1;
        }
      });
    }

    const categories = Object.values(statsById)
      .filter((s) => s.totalCount > 0)
      .map((s) => {
        const recentSources = Array.from(s.recentSourceSet);
        const allSources = Array.from(s.allSourceSet);
        const displaySources = recentSources.length > 0 ? recentSources : allSources;
        const recentPair = s.buckets[2] + s.buckets[3];
        const priorPair = s.buckets[0] + s.buckets[1];

        let momentum = "Steady";
        if (!s.fallback) {
          if (recentSources.length >= 3 || s.recent14d >= 5) {
            momentum = "Hot";
          } else if (recentPair > priorPair && recentPair >= 2) {
            momentum = "Rising";
          }
        }

        const score = s.fallback
          ? 0
          : recentSources.length * 10 +
            s.recent14d * 3 +
            s.recent30d * 1.2 +
            allSources.length * 0.5 +
            s.totalCount * 0.1;

        return {
          id: s.id,
          label: s.label,
          shortLabel: s.shortLabel,
          description: s.description,
          fallback: s.fallback,
          order: s.order,
          totalCount: s.totalCount,
          primaryCount: s.primaryCount,
          recent14d: s.recent14d,
          recent30d: s.recent30d,
          recentSources,
          allSources,
          displaySources,
          buckets: s.buckets,
          momentum,
          score,
          topItems: s.items,
          primaryItems: s.primaryItems,
        };
      })
      .sort((a, b) => a.order - b.order);

    const trends = categories
      .filter((c) => !c.fallback)
      .slice()
      .sort((a, b) => b.score - a.score);

    const categoryMap = {};
    for (const c of categories) {
      categoryMap[c.id] = c;
    }

    // Pick 3 spotlight stories from 3 strictly distinct sources tied to top converging trends
    const spotlight = [];
    const usedLinks = new Set();
    const usedSources = new Set();

    for (const trend of trends) {
      if (spotlight.length >= 3) {
        break;
      }
      const pick = trend.topItems.find(
        (it) => !usedLinks.has(it.link) && !usedSources.has(it.sourceId)
      );
      if (pick) {
        usedLinks.add(pick.link);
        usedSources.add(pick.sourceId);
        spotlight.push({ item: pick, trend });
      }
    }

    // Fallback fill if fewer than 3 trends had distinct sources
    if (spotlight.length < 3) {
      for (const it of items) {
        if (spotlight.length >= 3) {
          break;
        }
        if (!usedLinks.has(it.link) && !usedSources.has(it.sourceId)) {
          usedLinks.add(it.link);
          usedSources.add(it.sourceId);
          const cid = it.primaryCategory || (it.categories && it.categories[0]);
          const cat = cid ? categoryMap[cid] : null;
          spotlight.push({ item: it, trend: cat && !cat.fallback ? cat : null });
        }
      }
    }

    return { categories, trends, categoryMap, trendMap: categoryMap, spotlight };
  }

  const FEEDS = [
    {
      id: "lillog",
      name: "Lil'Log",
      label: "Lil'Log (Lilian Weng)",
      url: "https://lilianweng.github.io/index.xml",
      siteUrl: "https://lilianweng.github.io/",
    },
    {
      id: "interconnects",
      name: "Interconnects",
      label: "Interconnects (Nathan Lambert)",
      url: "https://www.interconnects.ai/feed",
      siteUrl: "https://www.interconnects.ai/",
    },
    {
      id: "ahead-of-ai",
      name: "Ahead of AI",
      label: "Ahead of AI (Sebastian Raschka)",
      url: "https://magazine.sebastianraschka.com/feed",
      siteUrl: "https://magazine.sebastianraschka.com/",
    },
    {
      id: "chip-huyen",
      name: "Chip Huyen",
      label: "Chip Huyen",
      url: "https://huyenchip.com/feed.xml",
      siteUrl: "https://huyenchip.com/",
    },
    {
      id: "eugene-yan",
      name: "Eugene Yan",
      label: "Eugene Yan",
      url: "https://eugeneyan.com/rss/",
      siteUrl: "https://eugeneyan.com/",
    },
    {
      id: "simon-willison",
      name: "Simon Willison",
      label: "Simon Willison",
      url: "https://simonwillison.net/atom/everything/",
      siteUrl: "https://simonwillison.net/",
    },
    {
      id: "bair",
      name: "BAIR Blog",
      label: "BAIR Blog",
      url: "https://bair.berkeley.edu/blog/feed.xml",
      siteUrl: "https://bair.berkeley.edu/blog/",
    },
    {
      id: "deepmind",
      name: "Google DeepMind",
      label: "Google DeepMind",
      url: "https://deepmind.google/blog/rss.xml",
      siteUrl: "https://deepmind.google/blog/",
    },
    {
      id: "huggingface",
      name: "Hugging Face",
      label: "Hugging Face Blog",
      url: "https://huggingface.co/blog/feed.xml",
      siteUrl: "https://huggingface.co/blog/",
    },
    {
      id: "sail",
      name: "SAIL",
      label: "Stanford AI Lab (SAIL)",
      url: "https://ai.stanford.edu/blog/feed.xml",
      siteUrl: "https://ai.stanford.edu/blog/",
    },
    {
      id: "openai",
      name: "OpenAI",
      label: "OpenAI News",
      url: "https://openai.com/news/rss.xml",
      siteUrl: "https://openai.com/news/",
    },
    {
      id: "google-ai",
      name: "Google AI",
      label: "Google AI Blog",
      url: "https://blog.google/technology/ai/rss/",
      siteUrl: "https://blog.google/technology/ai/",
    },
    {
      id: "meta-ai",
      name: "Meta Engineering",
      label: "Meta Engineering (AI/ML)",
      url: "https://engineering.fb.com/category/ml-applications/feed/",
      siteUrl: "https://engineering.fb.com/category/ml-applications/",
    },
    {
      id: "nvidia",
      name: "NVIDIA Technical",
      label: "NVIDIA Technical Blog",
      url: "https://developer.nvidia.com/blog/feed/",
      siteUrl: "https://developer.nvidia.com/blog/",
    },
  ];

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

  function createWarningContent(failed) {
    const fragment = document.createDocumentFragment();
    const label = failed.length === 1 ? "feed" : "feeds";
    const names = failed.map((entry) => entry.name).join(", ");

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "14");
    svg.setAttribute("height", "14");
    svg.setAttribute("class", "warning-icon");
    svg.setAttribute("aria-hidden", "true");

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    path.setAttribute(
      "d",
      "M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
    );
    svg.appendChild(path);

    const msg = document.createElement("span");
    msg.textContent = `Couldn't load ${failed.length} ${label}: ${names}`;

    fragment.appendChild(svg);
    fragment.appendChild(msg);
    return fragment;
  }

  function createSourceBadge(sourceId, sourceName) {
    const badge = document.createElement("span");
    badge.className = "source-badge";
    badge.dataset.source = sourceId;

    const dot = document.createElement("span");
    dot.className = "source-dot";
    dot.setAttribute("aria-hidden", "true");
    badge.appendChild(dot);

    const label = document.createElement("span");
    label.textContent = sourceName;
    badge.appendChild(label);

    return badge;
  }

  window.FrontierFeeds = Object.freeze({
    CACHE_KEY,
    CACHE_TTL_MS,
    FETCH_TIMEOUT_MS,
    FEEDS,
    CATEGORIES,
    TREND_TOPICS: CATEGORIES,
    fetchFeed,
    fetchAllFeeds,
    parseFeedXml,
    classifyPostCategories,
    classifyPostTrends: classifyPostCategories,
    analyzeTrends,
    sanitizeHttpUrl,
    formatRelativeDate,
    formatStatusTimestamp,
    readCache,
    writeCache,
    onCacheChanged,
    createWarningContent,
    createSourceBadge,
  });
})();
