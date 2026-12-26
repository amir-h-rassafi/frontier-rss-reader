"use strict";

(() => {
  const FF = window.FrontierFeeds;
  const SKELETON_COUNT = 9;
  const POSTS_PER_SOURCE = 6;
  const VIEW_KEY = "frontierAiNewTabView";

  const state = {
    items: [],
    failedFeeds: [],
    lastUpdated: 0,
    selectedSource: "all",
    searchQuery: "",
    view: "latest",
    isLoading: false,
  };

  let dom = {};

  function updateClock() {
    const now = new Date();
    dom.clockTime.textContent = now.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    });
    dom.clockDate.textContent = now.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  }

  function loadViewPref() {
    try {
      const saved = localStorage.getItem(VIEW_KEY);
      if (saved === "source" || saved === "latest") {
        state.view = saved;
      }
    } catch {
      // Ignore storage errors.
    }
  }

  function saveViewPref(view) {
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch {
      // Ignore storage errors.
    }
  }

  function populateSkeletons() {
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < SKELETON_COUNT; i += 1) {
      const card = document.createElement("div");
      card.className = "skeleton-card";
      for (const cls of ["skel skel-pill", "skel skel-title", "skel skel-title short", "skel skel-line", "skel skel-line short"]) {
        const div = document.createElement("div");
        div.className = cls;
        card.appendChild(div);
      }
      fragment.appendChild(card);
    }
    dom.skeletonGrid.appendChild(fragment);
  }

  function updateSearchKbd() {
    const isFocused = document.activeElement === dom.searchInput;
    dom.searchKbd.hidden = isFocused || dom.searchInput.value.length > 0;
  }

  function updateViewButtons() {
    const isLatest = state.view === "latest";
    dom.viewLatestBtn.classList.toggle("is-active", isLatest);
    dom.viewLatestBtn.setAttribute("aria-selected", String(isLatest));
    dom.viewSourceBtn.classList.toggle("is-active", !isLatest);
    dom.viewSourceBtn.setAttribute("aria-selected", String(!isLatest));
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

  function getFilteredItems() {
    const query = state.searchQuery.trim().toLowerCase();
    return state.items.filter((item) => {
      if (state.selectedSource !== "all" && item.sourceId !== state.selectedSource) {
        return false;
      }
      if (query) {
        const hay = `${item.title} ${item.excerpt || ""}`.toLowerCase();
        if (!hay.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }

  function renderSourceChips() {
    const counts = {};
    for (const item of state.items) {
      counts[item.sourceId] = (counts[item.sourceId] || 0) + 1;
    }

    dom.sourceChips.textContent = "";
    const fragment = document.createDocumentFragment();

    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = `chip-btn${state.selectedSource === "all" ? " is-active" : ""}`;
    allBtn.dataset.sourceId = "all";
    allBtn.textContent = "All";
    const allCount = document.createElement("span");
    allCount.className = "chip-count";
    allCount.textContent = String(state.items.length);
    allBtn.appendChild(allCount);
    fragment.appendChild(allBtn);

    for (const feed of FF.FEEDS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `chip-btn${state.selectedSource === feed.id ? " is-active" : ""}`;
      btn.dataset.sourceId = feed.id;
      btn.dataset.source = feed.id;

      const dot = document.createElement("span");
      dot.className = "source-dot";
      dot.setAttribute("aria-hidden", "true");
      btn.appendChild(dot);

      const label = document.createElement("span");
      label.textContent = feed.name;
      btn.appendChild(label);

      const c = document.createElement("span");
      c.className = "chip-count";
      c.textContent = String(counts[feed.id] || 0);
      btn.appendChild(c);

      fragment.appendChild(btn);
    }

    dom.sourceChips.appendChild(fragment);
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
        dom.searchInput.value = "";
        updateSearchKbd();
        renderSourceChips();
        renderContent();
        dom.searchInput.focus();
      });
      dom.emptyState.appendChild(clearBtn);
    }

    dom.emptyState.hidden = false;
  }

  function buildPostCard(item) {
    const safeUrl = FF.sanitizeHttpUrl(item.link);
    if (!safeUrl) {
      return null;
    }

    const card = document.createElement("a");
    card.className = "post-card";
    card.href = safeUrl;
    card.target = "_blank";
    card.rel = "noopener noreferrer";

    const meta = document.createElement("div");
    meta.className = "post-meta";

    const metaLeft = document.createElement("div");
    metaLeft.className = "post-meta-left";
    metaLeft.appendChild(FF.createSourceBadge(item.sourceId, item.sourceName));

    if (item.timestamp) {
      const dateObj = new Date(item.timestamp);
      const timeEl = document.createElement("time");
      timeEl.className = "post-date";
      timeEl.dateTime = dateObj.toISOString();
      timeEl.title = dateObj.toLocaleString();
      timeEl.textContent = FF.formatRelativeDate(item.timestamp);
      metaLeft.appendChild(timeEl);
    }

    const arrow = document.createElement("span");
    arrow.className = "external-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗";

    meta.appendChild(metaLeft);
    meta.appendChild(arrow);

    const title = document.createElement("h2");
    title.className = "post-title";
    title.textContent = item.title;

    card.appendChild(meta);
    card.appendChild(title);

    if (item.excerpt) {
      const excerpt = document.createElement("p");
      excerpt.className = "post-excerpt";
      excerpt.textContent = item.excerpt;
      card.appendChild(excerpt);
    }

    return card;
  }

  function renderLatestView(filtered) {
    dom.latestGrid.textContent = "";
    const fragment = document.createDocumentFragment();
    for (const item of filtered) {
      const card = buildPostCard(item);
      if (card) {
        fragment.appendChild(card);
      }
    }
    dom.latestGrid.appendChild(fragment);
    dom.latestGrid.hidden = false;
    dom.sourceGroups.hidden = true;
  }

  function renderBySourceView(filtered) {
    dom.sourceGroups.textContent = "";
    const bySource = {};
    for (const item of filtered) {
      if (!bySource[item.sourceId]) {
        bySource[item.sourceId] = [];
      }
      bySource[item.sourceId].push(item);
    }

    const fragment = document.createDocumentFragment();
    for (const feed of FF.FEEDS) {
      if (state.selectedSource !== "all" && state.selectedSource !== feed.id) {
        continue;
      }
      const list = bySource[feed.id] || [];
      if (list.length === 0) {
        continue;
      }

      const section = document.createElement("article");
      section.className = "source-group";

      const head = document.createElement("div");
      head.className = "source-group-head";
      head.appendChild(FF.createSourceBadge(feed.id, feed.name));

      const siteUrl = FF.sanitizeHttpUrl(feed.siteUrl);
      if (siteUrl) {
        const visit = document.createElement("a");
        visit.className = "source-group-link";
        visit.href = siteUrl;
        visit.target = "_blank";
        visit.rel = "noopener noreferrer";
        visit.textContent = "Visit site ↗";
        head.appendChild(visit);
      }

      const ul = document.createElement("ul");
      ul.className = "source-group-list";

      for (const item of list.slice(0, POSTS_PER_SOURCE)) {
        const safeUrl = FF.sanitizeHttpUrl(item.link);
        if (!safeUrl) {
          continue;
        }
        const li = document.createElement("li");
        li.className = "source-group-item";

        const a = document.createElement("a");
        a.href = safeUrl;
        a.target = "_blank";
        a.rel = "noopener noreferrer";

        const titleSpan = document.createElement("span");
        titleSpan.className = "group-item-title";
        titleSpan.textContent = item.title;
        a.appendChild(titleSpan);

        if (item.timestamp) {
          const dateObj = new Date(item.timestamp);
          const timeEl = document.createElement("time");
          timeEl.className = "post-date";
          timeEl.dateTime = dateObj.toISOString();
          timeEl.title = dateObj.toLocaleString();
          timeEl.textContent = FF.formatRelativeDate(item.timestamp);
          a.appendChild(timeEl);
        }

        li.appendChild(a);
        ul.appendChild(li);
      }

      section.appendChild(head);
      section.appendChild(ul);
      fragment.appendChild(section);
    }

    dom.sourceGroups.appendChild(fragment);
    dom.sourceGroups.hidden = false;
    dom.latestGrid.hidden = true;
  }

  function renderContent() {
    const filtered = getFilteredItems();
    const total = state.items.length;
    const shown = filtered.length;
    const isFiltered = state.selectedSource !== "all" || state.searchQuery.trim().length > 0;

    dom.countText.textContent = isFiltered
      ? `${shown} of ${total} ${total === 1 ? "post" : "posts"}`
      : `${total} ${total === 1 ? "post" : "posts"}`;

    const showSkeleton = state.isLoading && total === 0;
    dom.skeletonGrid.hidden = !showSkeleton;
    if (showSkeleton) {
      dom.latestGrid.hidden = true;
      dom.sourceGroups.hidden = true;
      dom.emptyState.hidden = true;
      return;
    }

    if (shown === 0) {
      dom.latestGrid.textContent = "";
      dom.sourceGroups.textContent = "";
      dom.latestGrid.hidden = true;
      dom.sourceGroups.hidden = true;
      if (total === 0) {
        renderEmptyState("No posts loaded. Check your connection and try refreshing.", false);
      } else {
        renderEmptyState("No posts match your current search or source filter.", true);
      }
      return;
    }

    dom.emptyState.hidden = true;
    if (state.view === "source") {
      renderBySourceView(filtered);
    } else {
      renderLatestView(filtered);
    }
  }

  function applyCache(cache) {
    state.items = cache.items;
    state.failedFeeds = cache.failedFeeds;
    state.lastUpdated = cache.timestamp;
    dom.statusDot.classList.toggle("is-live", !state.isLoading && state.lastUpdated > 0);
    dom.statusText.textContent = FF.formatStatusTimestamp(state.lastUpdated);
    renderWarnings();
    renderSourceChips();
    renderContent();
  }

  async function refreshFeeds() {
    if (state.isLoading) {
      return;
    }

    setLoadingState(true);
    renderContent();

    try {
      const { items, failedFeeds } = await FF.fetchAllFeeds();
      if (items.length > 0) {
        state.items = items;
        state.failedFeeds = failedFeeds;
        state.lastUpdated = Date.now();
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
      renderSourceChips();
      renderContent();
    }
  }

  async function init() {
    dom = {
      statusDot: document.getElementById("status-dot"),
      statusText: document.getElementById("status-text"),
      clockTime: document.getElementById("clock-time"),
      clockDate: document.getElementById("clock-date"),
      viewLatestBtn: document.getElementById("view-latest-btn"),
      viewSourceBtn: document.getElementById("view-source-btn"),
      refreshBtn: document.getElementById("refresh-btn"),
      searchInput: document.getElementById("search-input"),
      searchKbd: document.getElementById("search-kbd"),
      countText: document.getElementById("count-text"),
      sourceChips: document.getElementById("source-chips"),
      warningBanner: document.getElementById("warning-banner"),
      skeletonGrid: document.getElementById("skeleton-grid"),
      latestGrid: document.getElementById("latest-grid"),
      sourceGroups: document.getElementById("source-groups"),
      emptyState: document.getElementById("empty-state"),
    };

    loadViewPref();
    updateViewButtons();
    populateSkeletons();
    updateSearchKbd();
    updateClock();
    setInterval(updateClock, 30 * 1000);

    dom.refreshBtn.addEventListener("click", refreshFeeds);

    dom.viewLatestBtn.addEventListener("click", () => {
      state.view = "latest";
      saveViewPref("latest");
      updateViewButtons();
      renderContent();
    });

    dom.viewSourceBtn.addEventListener("click", () => {
      state.view = "source";
      saveViewPref("source");
      updateViewButtons();
      renderContent();
    });

    dom.sourceChips.addEventListener("click", (event) => {
      const btn = event.target.closest(".chip-btn");
      if (!btn) {
        return;
      }
      state.selectedSource = btn.dataset.sourceId || "all";
      renderSourceChips();
      renderContent();
    });

    dom.searchInput.addEventListener("input", () => {
      state.searchQuery = dom.searchInput.value;
      updateSearchKbd();
      renderContent();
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
        renderContent();
      }
    });

    FF.onCacheChanged((cache) => {
      if (!state.isLoading) {
        applyCache(cache);
      }
    });

    renderSourceChips();
    const cached = await FF.readCache();
    if (cached) {
      applyCache(cached);
      const isStale = Date.now() - cached.timestamp >= FF.CACHE_TTL_MS;
      const needsExcerpts = cached.items.length > 0 && cached.items.every((it) => !it.excerpt);
      if (isStale || needsExcerpts) {
        refreshFeeds();
      }
    } else {
      refreshFeeds();
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
