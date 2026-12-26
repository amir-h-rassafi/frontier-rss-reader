"use strict";

(() => {
  const CACHE_KEY = "frontierAiFeedCache";
  const CACHE_TTL_MS = 30 * 60 * 1000;
  const FETCH_TIMEOUT_MS = 10000;
  const MAX_EXCERPT_LENGTH = 155;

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
        .filter(Boolean);
    }

    const atomEntries = doc.getElementsByTagName("entry");
    if (atomEntries.length > 0) {
      return Array.from(atomEntries)
        .map((node) => parseEntry(node, "atom", feed))
        .filter(Boolean);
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
    fetchFeed,
    fetchAllFeeds,
    parseFeedXml,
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
