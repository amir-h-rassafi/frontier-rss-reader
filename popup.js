"use strict";

(() => {
  const FF = window.FrontierFeeds;
  const SKELETON_COUNT = 5;

  const state = {
    items: [],
    failedFeeds: [],
    lastUpdated: 0,
    selectedSource: "all",
    selectedCategory: "all",
    searchQuery: "",
    isLoading: false,
    analysis: { categories: [], trends: [], categoryMap: {}, trendMap: {}, spotlight: [] },
  };

  let dom = {};

  function populateSourceFilter() {
    const fragment = document.createDocumentFragment();
    for (const feed of FF.FEEDS) {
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
    dom.searchKbd.hidden = isFocused || dom.searchInput.value.length > 0;
  }

  function setLoadingState(loading) {
    state.isLoading = loading;
    dom.refreshBtn.disabled = loading;
    dom.refreshBtn.classList.toggle("is-loading", loading);
    dom.statusDot.classList.toggle("is-live", !loading && state.lastUpdated > 0);
    dom.statusText.textContent = loading
      ? state.items.length > 0
        ? "Refreshing feeds…"
        : "Loading feeds…"
      : FF.formatStatusTimestamp(state.lastUpdated);
  }

  function renderWarnings() {
    dom.warningBanner.textContent = "";
    if (!state.failedFeeds || state.failedFeeds.length === 0) {
      dom.warningBanner.hidden = true;
      dom.warningBanner.title = "";
      return;
    }
    dom.warningBanner.appendChild(FF.createWarningContent(state.failedFeeds));
    dom.warningBanner.title = state.failedFeeds
      .map((entry) => `${entry.name}: ${entry.error}`)
      .join("\n");
    dom.warningBanner.hidden = false;
  }

  function selectCategory(categoryId) {
    if (categoryId === "all") {
      state.selectedCategory = "all";
    } else {
      state.selectedCategory = state.selectedCategory === categoryId ? "all" : categoryId;
    }
    renderCategoryBar();
    renderList();
  }

  function renderCategoryBar() {
    const categories = state.analysis.categories || [];
    dom.categoryBar.textContent = "";

    if (categories.length === 0) {
      dom.categoryBar.hidden = true;
      return;
    }

    const fragment = document.createDocumentFragment();

    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = `cat-chip${state.selectedCategory === "all" ? " is-active" : ""}`;
    allBtn.setAttribute("aria-pressed", String(state.selectedCategory === "all"));
    allBtn.textContent = "All";
    allBtn.addEventListener("click", () => selectCategory("all"));
    fragment.appendChild(allBtn);

    for (const cat of categories) {
      const isActive = state.selectedCategory === cat.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `cat-chip${isActive ? " is-active" : ""}`;
      btn.setAttribute("aria-pressed", String(isActive));
      btn.title = cat.description || cat.label;

      const label = document.createElement("span");
      label.textContent = cat.shortLabel || cat.label;
      btn.appendChild(label);

      const count = document.createElement("span");
      count.className = "cat-chip-count";
      count.textContent = `${cat.totalCount}`;
      btn.appendChild(count);

      btn.addEventListener("click", () => selectCategory(cat.id));
      fragment.appendChild(btn);
    }

    dom.categoryBar.appendChild(fragment);
    dom.categoryBar.hidden = false;
  }

  function getFilteredItems() {
    const query = state.searchQuery.trim().toLowerCase();
    return state.items.filter((item) => {
      if (state.selectedSource !== "all" && item.sourceId !== state.selectedSource) {
        return false;
      }
      if (state.selectedCategory !== "all") {
        const cats = item.categories || [];
        if (!cats.includes(state.selectedCategory)) {
          return false;
        }
      }
      if (query) {
        const catLabels = (item.categories || [])
          .map((id) => (state.analysis.categoryMap[id] ? state.analysis.categoryMap[id].label : ""))
          .join(" ");
        const hay = `${item.title} ${catLabels}`.toLowerCase();
        if (!hay.includes(query)) {
          return false;
        }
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
        state.selectedCategory = "all";
        state.searchQuery = "";
        dom.sourceFilter.value = "all";
        dom.searchInput.value = "";
        updateSearchKbd();
        renderCategoryBar();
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
    const isFiltered =
      state.selectedSource !== "all" ||
      state.selectedCategory !== "all" ||
      state.searchQuery.trim().length > 0;

    dom.countText.textContent = isFiltered
      ? `${shown} of ${total} ${total === 1 ? "post" : "posts"}`
      : `${total} ${total === 1 ? "post" : "posts"}`;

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
      const safeUrl = FF.sanitizeHttpUrl(item.link);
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
      metaEl.appendChild(FF.createSourceBadge(item.sourceId, item.sourceName));

      const primaryCatId = item.primaryCategory || (item.categories && item.categories[0]);
      if (primaryCatId && state.analysis.categoryMap[primaryCatId]) {
        const cat = state.analysis.categoryMap[primaryCatId];
        const catTag = document.createElement("span");
        catTag.className = "cat-tag";
        catTag.textContent = cat.shortLabel || cat.label;
        metaEl.appendChild(catTag);
      }

      if (item.timestamp) {
        const dateObj = new Date(item.timestamp);
        const timeEl = document.createElement("time");
        timeEl.className = "feed-date";
        timeEl.dateTime = dateObj.toISOString();
        timeEl.title = dateObj.toLocaleString();
        timeEl.textContent = FF.formatRelativeDate(item.timestamp);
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

  function applyCache(cache) {
    state.items = cache.items;
    state.failedFeeds = cache.failedFeeds;
    state.lastUpdated = cache.timestamp;
    state.analysis = FF.analyzeTrends(state.items);
    dom.statusDot.classList.toggle("is-live", !state.isLoading && state.lastUpdated > 0);
    dom.statusText.textContent = FF.formatStatusTimestamp(state.lastUpdated);
    renderWarnings();
    renderCategoryBar();
    renderList();
  }

  async function openSidePanel() {
    try {
      if (chrome.sidePanel && typeof chrome.sidePanel.open === "function") {
        const win = await chrome.windows.getCurrent();
        await chrome.sidePanel.open({ windowId: win.id });
        window.close();
      }
    } catch {
      // Fallback: open standalone sidepanel.html if sidePanel API is unavailable.
      window.open("sidepanel.html", "_blank", "noopener,noreferrer");
    }
  }

  async function refreshFeeds() {
    if (state.isLoading) {
      return;
    }

    setLoadingState(true);
    renderList();

    try {
      const { items, failedFeeds } = await FF.fetchAllFeeds();
      if (items.length > 0) {
        state.items = items;
        state.failedFeeds = failedFeeds;
        state.lastUpdated = Date.now();
        state.analysis = FF.analyzeTrends(state.items);
        await FF.writeCache({
          timestamp: state.lastUpdated,
          items: state.items,
          failedFeeds: state.failedFeeds,
        });
      } else {
        state.failedFeeds = failedFeeds;
      }
    } finally {
      setLoadingState(false);
      renderWarnings();
      renderCategoryBar();
      renderList();
    }
  }

  async function init() {
    dom = {
      statusDot: document.getElementById("status-dot"),
      statusText: document.getElementById("status-text"),
      openSidepanelBtn: document.getElementById("open-sidepanel-btn"),
      refreshBtn: document.getElementById("refresh-btn"),
      searchInput: document.getElementById("search-input"),
      searchKbd: document.getElementById("search-kbd"),
      sourceFilter: document.getElementById("source-filter"),
      categoryBar: document.getElementById("category-bar"),
      warningBanner: document.getElementById("warning-banner"),
      skeletonList: document.getElementById("skeleton-list"),
      feedList: document.getElementById("feed-list"),
      emptyState: document.getElementById("empty-state"),
      countText: document.getElementById("count-text"),
    };

    populateSourceFilter();
    populateSkeletons();
    updateSearchKbd();

    dom.openSidepanelBtn.addEventListener("click", openSidePanel);
    dom.refreshBtn.addEventListener("click", refreshFeeds);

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

    FF.onCacheChanged((cache) => {
      if (!state.isLoading) {
        applyCache(cache);
      }
    });

    const cached = await FF.readCache();
    if (cached) {
      applyCache(cached);
      if (Date.now() - cached.timestamp >= FF.CACHE_TTL_MS) {
        refreshFeeds();
      }
    } else {
      refreshFeeds();
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
