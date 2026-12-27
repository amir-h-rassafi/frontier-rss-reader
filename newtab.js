"use strict";

(() => {
  const FF = window.FrontierFeeds;
  const SKELETON_COUNT = 8;
  const POSTS_PER_SOURCE = 6;
  const POSTS_PER_CATEGORY = 6;
  const VIEW_KEY = "frontierAiNewTabView";
  const DAY_MS = 24 * 60 * 60 * 1000;

  const state = {
    items: [],
    failedFeeds: [],
    lastUpdated: 0,
    selectedSource: "all",
    selectedCategory: "all",
    searchQuery: "",
    view: "stream",
    isLoading: false,
    analysis: { categories: [], trends: [], categoryMap: {}, trendMap: {}, spotlight: [] },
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
      if (saved === "source" || saved === "category" || saved === "stream") {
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
      const row = document.createElement("div");
      row.className = "skeleton-row";
      const t = document.createElement("div");
      t.className = "skel skel-title";
      const l = document.createElement("div");
      l.className = "skel skel-line";
      row.appendChild(t);
      row.appendChild(l);
      fragment.appendChild(row);
    }
    dom.skeletonList.appendChild(fragment);
  }

  function updateSearchKbd() {
    const isFocused = document.activeElement === dom.searchInput;
    dom.searchKbd.hidden = isFocused || dom.searchInput.value.length > 0;
  }

  function updateWebSearchState() {
    dom.webSearchForm.classList.toggle("has-query", dom.webSearchInput.value.trim().length > 0);
  }

  function runWebSearch(rawQuery, openInNewTab) {
    const query = rawQuery.trim();
    if (!query) {
      dom.webSearchInput.focus();
      return;
    }
    const disposition = openInNewTab ? "NEW_TAB" : "CURRENT_TAB";
    if (typeof chrome !== "undefined" && chrome.search && typeof chrome.search.query === "function") {
      chrome.search.query({ text: query, disposition });
      return;
    }
    const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    if (openInNewTab) {
      window.open(url, "_blank", "noopener,noreferrer");
    } else {
      window.location.href = url;
    }
  }

  function updateViewButtons() {
    const isStream = state.view === "stream";
    const isCategory = state.view === "category";
    const isSource = state.view === "source";
    dom.viewStreamBtn.classList.toggle("is-active", isStream);
    dom.viewStreamBtn.setAttribute("aria-selected", String(isStream));
    dom.viewCategoryBtn.classList.toggle("is-active", isCategory);
    dom.viewCategoryBtn.setAttribute("aria-selected", String(isCategory));
    dom.viewSourceBtn.classList.toggle("is-active", isSource);
    dom.viewSourceBtn.setAttribute("aria-selected", String(isSource));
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

  function buildSparkline(buckets) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 34 14");
    svg.setAttribute("class", "sparkline");
    svg.setAttribute("aria-hidden", "true");

    const max = Math.max(1, ...buckets);
    const points = buckets.map((val, idx) => {
      const x = Math.round((idx / (buckets.length - 1)) * 30 + 2);
      const y = Math.round(12 - (val / max) * 10);
      return `${x},${y}`;
    });

    const line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", "currentColor");
    line.setAttribute("stroke-width", "1.7");
    line.setAttribute("stroke-linecap", "round");
    line.setAttribute("stroke-linejoin", "round");
    line.setAttribute("points", points.join(" "));
    svg.appendChild(line);

    const lastPt = points[points.length - 1].split(",");
    const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("cx", lastPt[0]);
    dot.setAttribute("cy", lastPt[1]);
    dot.setAttribute("r", "1.8");
    dot.setAttribute("fill", "currentColor");
    svg.appendChild(dot);

    return svg;
  }

  function buildDotCluster(sourceIds) {
    const cluster = document.createElement("span");
    cluster.className = "dot-cluster";
    cluster.setAttribute("aria-hidden", "true");
    for (const sid of sourceIds.slice(0, 4)) {
      const d = document.createElement("span");
      d.className = "mini-dot";
      d.dataset.source = sid;
      cluster.appendChild(d);
    }
    return cluster;
  }

  function selectCategory(categoryId) {
    if (categoryId === "all") {
      state.selectedCategory = "all";
    } else {
      state.selectedCategory = state.selectedCategory === categoryId ? "all" : categoryId;
    }
    renderTrendStrip();
    renderActiveTrendBar();
    renderSpotlight();
    renderContent();
  }

  function clearAllFilters() {
    state.selectedSource = "all";
    state.selectedCategory = "all";
    state.searchQuery = "";
    dom.sourceFilter.value = "all";
    dom.searchInput.value = "";
    updateSearchKbd();
    renderTrendStrip();
    renderActiveTrendBar();
    renderSpotlight();
    renderContent();
  }

  function renderTrendStrip() {
    const categories = state.analysis.categories || [];
    dom.trendStrip.textContent = "";

    if (categories.length === 0) {
      dom.trendStripSection.hidden = true;
      return;
    }

    const fragment = document.createDocumentFragment();

    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = `trend-pill${state.selectedCategory === "all" ? " is-active" : ""}`;
    allBtn.dataset.categoryId = "all";
    allBtn.setAttribute("aria-pressed", String(state.selectedCategory === "all"));

    const allName = document.createElement("span");
    allName.textContent = "All";
    allBtn.appendChild(allName);

    const allMeta = document.createElement("span");
    allMeta.className = "trend-pill-meta";
    allMeta.textContent = `${state.items.length}`;
    allBtn.appendChild(allMeta);

    allBtn.addEventListener("click", () => selectCategory("all"));
    fragment.appendChild(allBtn);

    for (const cat of categories) {
      const isActive = state.selectedCategory === cat.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `trend-pill${isActive ? " is-active" : ""}${cat.fallback ? " is-fallback" : ""}`;
      btn.dataset.categoryId = cat.id;
      btn.setAttribute("aria-pressed", String(isActive));

      const labCount = cat.recentSources.length || cat.displaySources.length;
      btn.title = cat.fallback
        ? `${cat.description} · ${cat.totalCount} posts`
        : `${cat.description} · ${labCount} ${labCount === 1 ? "lab" : "labs"} · ${cat.totalCount} posts`;

      const name = document.createElement("span");
      name.textContent = cat.label;
      btn.appendChild(name);

      if (!cat.fallback) {
        btn.appendChild(buildSparkline(cat.buckets));
      }

      const meta = document.createElement("span");
      meta.className = "trend-pill-meta";
      meta.textContent = `${cat.totalCount}`;
      btn.appendChild(meta);

      btn.addEventListener("click", () => selectCategory(cat.id));
      fragment.appendChild(btn);
    }

    dom.trendStrip.appendChild(fragment);
    dom.trendStripSection.hidden = false;
  }

  function renderActiveTrendBar() {
    dom.activeTrendBar.textContent = "";
    if (state.selectedCategory === "all") {
      dom.activeTrendBar.hidden = true;
      return;
    }
    const cat = state.analysis.categoryMap[state.selectedCategory];
    if (!cat) {
      dom.activeTrendBar.hidden = true;
      return;
    }

    const info = document.createElement("div");
    info.className = "active-trend-info";

    const strong = document.createElement("strong");
    strong.textContent = cat.label;
    info.appendChild(strong);

    if (cat.description) {
      const desc = document.createElement("span");
      desc.className = "active-trend-desc";
      desc.textContent = cat.description;
      info.appendChild(desc);
    }

    info.appendChild(buildDotCluster(cat.displaySources));

    const stats = document.createElement("span");
    const labs = cat.recentSources.length || cat.displaySources.length;
    stats.textContent = `${labs} ${labs === 1 ? "source" : "sources"} · ${cat.recent14d} in 14d · ${cat.totalCount} total`;
    info.appendChild(stats);

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "active-trend-clear";
    clearBtn.textContent = "Show all";
    clearBtn.addEventListener("click", () => selectCategory("all"));

    dom.activeTrendBar.appendChild(info);
    dom.activeTrendBar.appendChild(clearBtn);
    dom.activeTrendBar.hidden = false;
  }

  function renderSpotlight() {
    const isFiltering =
      state.selectedSource !== "all" ||
      state.selectedCategory !== "all" ||
      state.searchQuery.trim().length > 0;
    const entries = state.analysis.spotlight;

    if (isFiltering || state.view !== "stream" || entries.length === 0) {
      dom.spotlightSection.hidden = true;
      return;
    }

    dom.spotlightGrid.textContent = "";
    const fragment = document.createDocumentFragment();

    for (const entry of entries) {
      const { item, trend } = entry;
      const safeUrl = FF.sanitizeHttpUrl(item.link);
      if (!safeUrl) {
        continue;
      }

      const a = document.createElement("a");
      a.className = "spotlight-item";
      a.href = safeUrl;
      a.target = "_blank";
      a.rel = "noopener noreferrer";

      const kicker = document.createElement("div");
      kicker.className = "spotlight-kicker";

      const kickerLeft = document.createElement("span");
      kickerLeft.className = "spotlight-kicker-left";

      if (trend) {
        const label = document.createElement("span");
        label.textContent = trend.label;
        kickerLeft.appendChild(label);

        if (trend.momentum === "Hot" || trend.momentum === "Rising") {
          const tag = document.createElement("span");
          tag.className = `momentum-tag ${trend.momentum === "Hot" ? "is-hot" : "is-rising"}`;
          tag.textContent = trend.momentum;
          kickerLeft.appendChild(tag);
        }
      } else {
        const label = document.createElement("span");
        label.textContent = "Featured";
        kickerLeft.appendChild(label);
      }

      kicker.appendChild(kickerLeft);
      if (trend && trend.displaySources.length > 0) {
        kicker.appendChild(buildDotCluster(trend.displaySources));
      }

      const title = document.createElement("h2");
      title.className = "spotlight-title";
      title.textContent = item.title;

      a.appendChild(kicker);
      a.appendChild(title);

      if (item.excerpt) {
        const excerpt = document.createElement("p");
        excerpt.className = "spotlight-excerpt";
        excerpt.textContent = item.excerpt;
        a.appendChild(excerpt);
      }

      const meta = document.createElement("div");
      meta.className = "spotlight-meta";

      const metaLeft = document.createElement("div");
      metaLeft.className = "spotlight-meta-left";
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
      a.appendChild(meta);

      fragment.appendChild(a);
    }

    dom.spotlightGrid.appendChild(fragment);
    dom.spotlightSection.hidden = false;
  }

  function getFilteredItems() {
    const query = state.searchQuery.trim().toLowerCase();
    return state.items.filter((item) => {
      if (state.selectedSource !== "all" && item.sourceId !== state.selectedSource) {
        return false;
      }
      if (state.selectedCategory !== "all") {
        const cats = item.categories || item.trends || [];
        if (!cats.includes(state.selectedCategory)) {
          return false;
        }
      }
      if (query) {
        const cats = item.categories || item.trends || [];
        const catLabels = cats
          .map((id) => (state.analysis.categoryMap[id] ? state.analysis.categoryMap[id].label : ""))
          .join(" ");
        const hay = `${item.title} ${item.excerpt || ""} ${catLabels}`.toLowerCase();
        if (!hay.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }

  function getTimeBucketLabel(timestamp, now) {
    if (!timestamp) {
      return "Earlier";
    }
    const diff = now - timestamp;
    if (diff < DAY_MS) {
      return "Today";
    }
    if (diff < 7 * DAY_MS) {
      return "This Week";
    }
    if (diff < 30 * DAY_MS) {
      return "This Month";
    }
    return "Earlier";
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
        clearAllFilters();
        dom.searchInput.focus();
      });
      dom.emptyState.appendChild(clearBtn);
    }

    dom.emptyState.hidden = false;
  }

  function renderStreamView(filtered) {
    dom.streamList.textContent = "";
    const now = Date.now();
    const order = ["Today", "This Week", "This Month", "Earlier"];
    const groups = { Today: [], "This Week": [], "This Month": [], Earlier: [] };

    for (const item of filtered) {
      groups[getTimeBucketLabel(item.timestamp, now)].push(item);
    }

    const fragment = document.createDocumentFragment();
    for (const bucketName of order) {
      const list = groups[bucketName];
      if (list.length === 0) {
        continue;
      }

      const header = document.createElement("div");
      header.className = "time-group-header";
      const titleSpan = document.createElement("span");
      titleSpan.textContent = bucketName;
      const countSpan = document.createElement("span");
      countSpan.className = "time-group-count";
      countSpan.textContent = `${list.length}`;
      header.appendChild(titleSpan);
      header.appendChild(countSpan);
      fragment.appendChild(header);

      for (const item of list) {
        const safeUrl = FF.sanitizeHttpUrl(item.link);
        if (!safeUrl) {
          continue;
        }

        const row = document.createElement("article");
        row.className = "stream-row";

        const mainLink = document.createElement("a");
        mainLink.className = "row-main";
        mainLink.href = safeUrl;
        mainLink.target = "_blank";
        mainLink.rel = "noopener noreferrer";

        const rowTitle = document.createElement("div");
        rowTitle.className = "row-title";
        rowTitle.textContent = item.title;
        mainLink.appendChild(rowTitle);

        if (item.excerpt) {
          const rowExcerpt = document.createElement("div");
          rowExcerpt.className = "row-excerpt";
          rowExcerpt.textContent = item.excerpt;
          mainLink.appendChild(rowExcerpt);
        }

        const aside = document.createElement("div");
        aside.className = "row-aside";

        const primaryCatId = item.primaryCategory || (item.categories && item.categories[0]);
        if (primaryCatId) {
          const cat = state.analysis.categoryMap[primaryCatId];
          if (cat) {
            const catWrap = document.createElement("div");
            catWrap.className = "row-trends";
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = `trend-chip${state.selectedCategory === primaryCatId ? " is-active" : ""}`;
            chip.textContent = cat.shortLabel || cat.label;
            chip.title = `Filter by category: ${cat.label}`;
            chip.addEventListener("click", () => selectCategory(primaryCatId));
            catWrap.appendChild(chip);
            aside.appendChild(catWrap);
          }
        }

        aside.appendChild(FF.createSourceBadge(item.sourceId, item.sourceName));

        if (item.timestamp) {
          const dateObj = new Date(item.timestamp);
          const timeEl = document.createElement("time");
          timeEl.className = "post-date";
          timeEl.dateTime = dateObj.toISOString();
          timeEl.title = dateObj.toLocaleString();
          timeEl.textContent = FF.formatRelativeDate(item.timestamp);
          aside.appendChild(timeEl);
        }

        const arrow = document.createElement("span");
        arrow.className = "external-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "↗";
        aside.appendChild(arrow);

        row.appendChild(mainLink);
        row.appendChild(aside);
        fragment.appendChild(row);
      }
    }

    dom.streamList.appendChild(fragment);
    dom.streamList.hidden = false;
    dom.categoryGroups.hidden = true;
    dom.sourceGroups.hidden = true;
  }

  function renderByCategoryView(filtered) {
    dom.categoryGroups.textContent = "";
    const isSingle = state.selectedCategory !== "all";
    dom.categoryGroups.classList.toggle("is-single", isSingle);

    const categories = state.analysis.categories || [];
    const fragment = document.createDocumentFragment();

    for (const cat of categories) {
      if (isSingle && state.selectedCategory !== cat.id) {
        continue;
      }

      const list = filtered.filter((item) => {
        if (isSingle) {
          const cats = item.categories || [];
          return cats.includes(cat.id);
        }
        return item.primaryCategory === cat.id;
      });

      if (list.length === 0) {
        continue;
      }

      const section = document.createElement("article");
      section.className = "category-group";

      const head = document.createElement("div");
      head.className = "category-group-head";

      const titleWrap = document.createElement("div");
      titleWrap.className = "category-group-heading";

      const titleRow = document.createElement("div");
      titleRow.className = "category-group-title-row";

      const h2 = document.createElement("h2");
      h2.className = "category-group-title";
      h2.textContent = cat.label;
      titleRow.appendChild(h2);

      if (!cat.fallback && (cat.momentum === "Hot" || cat.momentum === "Rising")) {
        const tag = document.createElement("span");
        tag.className = `momentum-tag ${cat.momentum === "Hot" ? "is-hot" : "is-rising"}`;
        tag.textContent = cat.momentum;
        titleRow.appendChild(tag);
      }

      if (cat.displaySources.length > 0) {
        titleRow.appendChild(buildDotCluster(cat.displaySources));
      }

      titleWrap.appendChild(titleRow);

      if (cat.description) {
        const desc = document.createElement("p");
        desc.className = "category-group-desc";
        desc.textContent = cat.description;
        titleWrap.appendChild(desc);
      }

      const allBtn = document.createElement("button");
      allBtn.type = "button";
      allBtn.className = "category-group-all-btn";
      allBtn.textContent = `View all ${cat.totalCount} →`;
      allBtn.addEventListener("click", () => {
        state.selectedCategory = cat.id;
        state.view = "stream";
        saveViewPref("stream");
        updateViewButtons();
        renderTrendStrip();
        renderActiveTrendBar();
        renderSpotlight();
        renderContent();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });

      head.appendChild(titleWrap);
      head.appendChild(allBtn);

      const ul = document.createElement("ul");
      ul.className = "category-group-list";

      const visible = isSingle ? list : list.slice(0, POSTS_PER_CATEGORY);
      for (const item of visible) {
        const safeUrl = FF.sanitizeHttpUrl(item.link);
        if (!safeUrl) {
          continue;
        }
        const li = document.createElement("li");
        li.className = "category-group-item";

        const a = document.createElement("a");
        a.href = safeUrl;
        a.target = "_blank";
        a.rel = "noopener noreferrer";

        const titleSpan = document.createElement("span");
        titleSpan.className = "group-item-title";
        titleSpan.textContent = item.title;
        a.appendChild(titleSpan);

        const meta = document.createElement("span");
        meta.className = "category-item-meta";

        const dotWrap = document.createElement("span");
        dotWrap.className = "category-item-source";
        dotWrap.dataset.source = item.sourceId;

        const dot = document.createElement("span");
        dot.className = "source-dot";
        dot.setAttribute("aria-hidden", "true");
        dotWrap.appendChild(dot);

        const srcName = document.createElement("span");
        srcName.textContent = item.sourceName;
        dotWrap.appendChild(srcName);

        meta.appendChild(dotWrap);

        if (item.timestamp) {
          const dateObj = new Date(item.timestamp);
          const timeEl = document.createElement("time");
          timeEl.className = "post-date";
          timeEl.dateTime = dateObj.toISOString();
          timeEl.title = dateObj.toLocaleString();
          timeEl.textContent = FF.formatRelativeDate(item.timestamp);
          meta.appendChild(timeEl);
        }

        a.appendChild(meta);
        li.appendChild(a);
        ul.appendChild(li);
      }

      section.appendChild(head);
      section.appendChild(ul);
      fragment.appendChild(section);
    }

    dom.categoryGroups.appendChild(fragment);
    dom.categoryGroups.hidden = false;
    dom.streamList.hidden = true;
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
    dom.categoryGroups.hidden = true;
    dom.streamList.hidden = true;
  }

  function renderContent() {
    const filtered = getFilteredItems();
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
      dom.streamList.hidden = true;
      dom.categoryGroups.hidden = true;
      dom.sourceGroups.hidden = true;
      dom.emptyState.hidden = true;
      return;
    }

    if (shown === 0) {
      dom.streamList.textContent = "";
      dom.categoryGroups.textContent = "";
      dom.sourceGroups.textContent = "";
      dom.streamList.hidden = true;
      dom.categoryGroups.hidden = true;
      dom.sourceGroups.hidden = true;
      if (total === 0) {
        renderEmptyState("No posts loaded. Check your connection and try refreshing.", false);
      } else {
        renderEmptyState("No posts match your current search or filter.", true);
      }
      return;
    }

    dom.emptyState.hidden = true;
    if (state.view === "source") {
      renderBySourceView(filtered);
    } else if (state.view === "category") {
      renderByCategoryView(filtered);
    } else {
      renderStreamView(filtered);
    }
  }

  function applyCache(cache) {
    state.items = cache.items;
    state.failedFeeds = cache.failedFeeds;
    state.lastUpdated = cache.timestamp;
    state.analysis = FF.analyzeTrends(state.items);
    dom.statusDot.classList.toggle("is-live", !state.isLoading && state.lastUpdated > 0);
    dom.statusText.textContent = FF.formatStatusTimestamp(state.lastUpdated);
    renderWarnings();
    renderTrendStrip();
    renderActiveTrendBar();
    renderSpotlight();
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
      renderTrendStrip();
      renderActiveTrendBar();
      renderSpotlight();
      renderContent();
    }
  }

  async function init() {
    dom = {
      statusDot: document.getElementById("status-dot"),
      statusText: document.getElementById("status-text"),
      clockTime: document.getElementById("clock-time"),
      clockDate: document.getElementById("clock-date"),
      webSearchForm: document.getElementById("web-search-form"),
      webSearchInput: document.getElementById("web-search-input"),
      webSearchBtn: document.getElementById("web-search-btn"),
      viewStreamBtn: document.getElementById("view-stream-btn"),
      viewCategoryBtn: document.getElementById("view-category-btn"),
      viewSourceBtn: document.getElementById("view-source-btn"),
      refreshBtn: document.getElementById("refresh-btn"),
      trendStripSection: document.getElementById("trend-strip-section"),
      trendStrip: document.getElementById("trend-strip"),
      warningBanner: document.getElementById("warning-banner"),
      spotlightSection: document.getElementById("spotlight-section"),
      spotlightGrid: document.getElementById("spotlight-grid"),
      searchInput: document.getElementById("search-input"),
      searchKbd: document.getElementById("search-kbd"),
      sourceFilter: document.getElementById("source-filter"),
      countText: document.getElementById("count-text"),
      activeTrendBar: document.getElementById("active-trend-bar"),
      skeletonList: document.getElementById("skeleton-list"),
      streamList: document.getElementById("stream-list"),
      categoryGroups: document.getElementById("category-groups"),
      sourceGroups: document.getElementById("source-groups"),
      emptyState: document.getElementById("empty-state"),
    };

    populateSourceFilter();
    populateSkeletons();
    loadViewPref();
    updateViewButtons();
    updateSearchKbd();
    updateWebSearchState();
    updateClock();
    setInterval(updateClock, 30 * 1000);

    dom.webSearchInput.addEventListener("input", updateWebSearchState);

    dom.webSearchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      runWebSearch(dom.webSearchInput.value, false);
    });

    dom.webSearchBtn.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) {
        event.preventDefault();
        runWebSearch(dom.webSearchInput.value, true);
      }
    });

    dom.webSearchInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        runWebSearch(dom.webSearchInput.value, true);
      } else if (event.key === "Escape") {
        event.preventDefault();
        if (dom.webSearchInput.value) {
          dom.webSearchInput.value = "";
          updateWebSearchState();
        } else {
          dom.webSearchInput.blur();
        }
      }
    });

    dom.refreshBtn.addEventListener("click", refreshFeeds);

    dom.viewStreamBtn.addEventListener("click", () => {
      state.view = "stream";
      saveViewPref("stream");
      updateViewButtons();
      renderSpotlight();
      renderContent();
    });

    dom.viewCategoryBtn.addEventListener("click", () => {
      state.view = "category";
      saveViewPref("category");
      updateViewButtons();
      renderSpotlight();
      renderContent();
    });

    dom.viewSourceBtn.addEventListener("click", () => {
      state.view = "source";
      saveViewPref("source");
      updateViewButtons();
      renderSpotlight();
      renderContent();
    });

    dom.sourceFilter.addEventListener("change", () => {
      state.selectedSource = dom.sourceFilter.value;
      renderSpotlight();
      renderContent();
    });

    dom.searchInput.addEventListener("input", () => {
      state.searchQuery = dom.searchInput.value;
      updateSearchKbd();
      renderSpotlight();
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
        renderSpotlight();
        renderContent();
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
