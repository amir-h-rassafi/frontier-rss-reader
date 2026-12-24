"use strict";

const CACHE_KEY = "frontierAiFeedCache";
const CACHE_TTL_MS = 30 * 60 * 1000;
const FETCH_TIMEOUT_MS = 10000;
const SKELETON_COUNT = 5;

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

const state = {
  items: [],
  failedFeeds: [],
  lastUpdated: 0,
  selectedSource: "all",
  searchQuery: "",
  isLoading: false,
};

let dom = {};

function collapseWhitespace(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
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
  const needsHtmlDecode =
    type === "html" ||
    type === "xhtml" ||
    /<[a-z][\s\S]*>/i.test(raw) ||
    /&(?:#\d+|#x[0-9a-f]+|[a-z]+);/i.test(raw);

  if (needsHtmlDecode) {
    const parsed = new DOMParser().parseFromString(raw, "text/html");
    const decoded = collapseWhitespace(parsed.body ? parsed.body.textContent : raw);
    return decoded || "Untitled";
  }

  return collapseWhitespace(raw) || "Untitled";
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

  return {
    title,
    link,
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

async function readCache() {
  try {
    const result = await chrome.storage.local.get(CACHE_KEY);
    const cache = result ? result[CACHE_KEY] : null;
    if (cache && Array.isArray(cache.items) && typeof cache.timestamp === "number") {
      return {
        timestamp: cache.timestamp,
        items: cache.items,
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

function populateSourceFilter() {
  const fragment = document.createDocumentFragment();
  for (const feed of FEEDS) {
    const option = document.createElement("option");
    option.value = feed.id;
    option.textContent = feed.label;
    fragment.appendChild(option);
  }
  dom.sourceFilter.appendChild(fragment);
}

function populateSkeletons() {
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < SKELETON_COUNT; i += 1) {
    const li = document.createElement("li");
    li.className = "skeleton-item";

    const line1 = document.createElement("div");
    line1.className = "skeleton-line w-88";

    const line2 = document.createElement("div");
    line2.className = "skeleton-line w-62";

    const meta = document.createElement("div");
    meta.className = "skeleton-meta";

    const pill = document.createElement("div");
    pill.className = "skeleton-pill";

    const date = document.createElement("div");
    date.className = "skeleton-line skeleton-date";

    meta.appendChild(pill);
    meta.appendChild(date);
    li.appendChild(line1);
    li.appendChild(line2);
    li.appendChild(meta);
    fragment.appendChild(li);
  }
  dom.skeletonList.appendChild(fragment);
}

function updateSearchKbd() {
  const isFocused = document.activeElement === dom.searchInput;
  const hasValue = dom.searchInput.value.length > 0;
  dom.searchKbd.hidden = isFocused || hasValue;
}

function setLoadingState(loading) {
  state.isLoading = loading;
  dom.refreshBtn.disabled = loading;
  dom.refreshBtn.classList.toggle("is-loading", loading);
  dom.statusDot.classList.toggle("is-live", !loading && state.lastUpdated > 0);

  if (loading) {
    dom.statusText.textContent =
      state.items.length > 0 ? "Refreshing feeds…" : "Loading feeds…";
  } else {
    dom.statusText.textContent = formatStatusTimestamp(state.lastUpdated);
  }
}

function renderWarnings() {
  const failed = state.failedFeeds;
  dom.warningBanner.textContent = "";

  if (!failed || failed.length === 0) {
    dom.warningBanner.hidden = true;
    dom.warningBanner.title = "";
    return;
  }

  const label = failed.length === 1 ? "feed" : "feeds";
  const names = failed.map((entry) => entry.name).join(", ");

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "13");
  svg.setAttribute("height", "13");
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

  dom.warningBanner.appendChild(svg);
  dom.warningBanner.appendChild(msg);
  dom.warningBanner.title = failed
    .map((entry) => `${entry.name}: ${entry.error}`)
    .join("\n");
  dom.warningBanner.hidden = false;
}

function getFilteredItems() {
  const query = state.searchQuery.trim().toLowerCase();
  return state.items.filter((item) => {
    if (state.selectedSource !== "all" && item.sourceId !== state.selectedSource) {
      return false;
    }
    if (query && !item.title.toLowerCase().includes(query)) {
      return false;
    }
    return true;
  });
}

function renderEmptyState(message, showClearButton) {
  dom.emptyState.textContent = "";
  const text = document.createElement("p");
  text.textContent = message;
  text.style.margin = "0";
  dom.emptyState.appendChild(text);

  if (showClearButton) {
    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "clear-filters-btn";
    clearBtn.textContent = "Clear filters";
    clearBtn.addEventListener("click", () => {
      state.selectedSource = "all";
      state.searchQuery = "";
      dom.sourceFilter.value = "all";
      dom.searchInput.value = "";
      updateSearchKbd();
      renderList();
      dom.searchInput.focus();
    });
    dom.emptyState.appendChild(clearBtn);
  }

  dom.emptyState.hidden = false;
}

function renderList() {
  const filtered = getFilteredItems();
  dom.feedList.textContent = "";

  const total = state.items.length;
  const shown = filtered.length;
  const isFiltered = state.selectedSource !== "all" || state.searchQuery.trim().length > 0;

  if (isFiltered) {
    dom.countText.textContent = `${shown} of ${total} ${total === 1 ? "post" : "posts"}`;
  } else {
    dom.countText.textContent = `${total} ${total === 1 ? "post" : "posts"}`;
  }

  const showSkeleton = state.isLoading && total === 0;
  dom.skeletonList.hidden = !showSkeleton;
  if (showSkeleton) {
    dom.emptyState.hidden = true;
    return;
  }

  if (shown === 0) {
    if (total === 0) {
      renderEmptyState("No posts loaded. Check your connection and try refreshing.", false);
    } else {
      renderEmptyState("No posts match your current filter.", true);
    }
    return;
  }

  dom.emptyState.hidden = true;
  const fragment = document.createDocumentFragment();

  for (const item of filtered) {
    const safeUrl = sanitizeHttpUrl(item.link);
    if (!safeUrl) {
      continue;
    }

    const li = document.createElement("li");
    li.className = "feed-item";

    const anchor = document.createElement("a");
    anchor.className = "feed-link";
    anchor.href = safeUrl;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";

    const content = document.createElement("div");
    content.className = "feed-content";

    const titleEl = document.createElement("div");
    titleEl.className = "feed-title";
    titleEl.textContent = item.title;

    const metaEl = document.createElement("div");
    metaEl.className = "feed-meta";

    const badge = document.createElement("span");
    badge.className = "source-badge";
    badge.dataset.source = item.sourceId;

    const dot = document.createElement("span");
    dot.className = "source-dot";
    dot.setAttribute("aria-hidden", "true");
    badge.appendChild(dot);

    const badgeLabel = document.createElement("span");
    badgeLabel.textContent = item.sourceName;
    badge.appendChild(badgeLabel);

    metaEl.appendChild(badge);

    if (item.timestamp) {
      const dateObj = new Date(item.timestamp);
      const timeEl = document.createElement("time");
      timeEl.className = "feed-date";
      timeEl.dateTime = dateObj.toISOString();
      timeEl.title = dateObj.toLocaleString();
      timeEl.textContent = formatRelativeDate(item.timestamp);
      metaEl.appendChild(timeEl);
    }

    content.appendChild(titleEl);
    content.appendChild(metaEl);

    const arrow = document.createElement("span");
    arrow.className = "external-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗";

    anchor.appendChild(content);
    anchor.appendChild(arrow);
    li.appendChild(anchor);
    fragment.appendChild(li);
  }

  dom.feedList.appendChild(fragment);
}

async function refreshFeeds() {
  if (state.isLoading) {
    return;
  }

  setLoadingState(true);
  renderList();

  try {
    const { items, failedFeeds } = await fetchAllFeeds();

    if (items.length > 0) {
      state.items = items;
      state.failedFeeds = failedFeeds;
      state.lastUpdated = Date.now();
      await writeCache({
        timestamp: state.lastUpdated,
        items: state.items,
        failedFeeds: state.failedFeeds,
      });
    } else if (state.items.length > 0) {
      // Preserve cached items if every feed failed (e.g., offline).
      state.failedFeeds = failedFeeds;
    } else {
      state.items = [];
      state.failedFeeds = failedFeeds;
    }
  } finally {
    setLoadingState(false);
    renderWarnings();
    renderList();
  }
}

async function init() {
  dom = {
    statusDot: document.getElementById("status-dot"),
    statusText: document.getElementById("status-text"),
    refreshBtn: document.getElementById("refresh-btn"),
    searchInput: document.getElementById("search-input"),
    searchKbd: document.getElementById("search-kbd"),
    sourceFilter: document.getElementById("source-filter"),
    warningBanner: document.getElementById("warning-banner"),
    skeletonList: document.getElementById("skeleton-list"),
    feedList: document.getElementById("feed-list"),
    emptyState: document.getElementById("empty-state"),
    countText: document.getElementById("count-text"),
  };

  populateSourceFilter();
  populateSkeletons();
  updateSearchKbd();

  dom.refreshBtn.addEventListener("click", () => {
    refreshFeeds();
  });

  dom.sourceFilter.addEventListener("change", () => {
    state.selectedSource = dom.sourceFilter.value;
    renderList();
  });

  dom.searchInput.addEventListener("input", () => {
    state.searchQuery = dom.searchInput.value;
    updateSearchKbd();
    renderList();
  });

  dom.searchInput.addEventListener("focus", updateSearchKbd);
  dom.searchInput.addEventListener("blur", updateSearchKbd);

  document.addEventListener("keydown", (event) => {
    const target = event.target;
    const isEditable =
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "SELECT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable);

    if (event.key === "/" && !isEditable && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      dom.searchInput.focus();
      dom.searchInput.select();
    } else if (event.key === "Escape" && target === dom.searchInput && dom.searchInput.value) {
      event.preventDefault();
      state.searchQuery = "";
      dom.searchInput.value = "";
      updateSearchKbd();
      renderList();
    }
  });

  const cached = await readCache();
  if (cached) {
    state.items = cached.items;
    state.failedFeeds = cached.failedFeeds;
    state.lastUpdated = cached.timestamp;
    dom.statusDot.classList.add("is-live");
    dom.statusText.textContent = formatStatusTimestamp(state.lastUpdated);
    renderWarnings();
    renderList();

    const isStale = Date.now() - cached.timestamp >= CACHE_TTL_MS;
    if (isStale) {
      refreshFeeds();
    }
  } else {
    refreshFeeds();
  }
}

document.addEventListener("DOMContentLoaded", init);
