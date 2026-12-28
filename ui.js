"use strict";

// Shared by New Tab and Side Panel: DOM helpers, story rows, feed loading and theme.
(() => {
  const FF = window.FrontierFeeds;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const VISIT_GAP_MS = 30 * 60 * 1000;
  const THEME_KEY = "frontierTheme";
  const VISIT_KEY = "frontierVisit";

  function readLocal(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function writeLocal(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Preferences are optional; the page works without them.
    }
  }

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null) {
        continue;
      }
      if (key === "class") {
        node.className = value;
      } else if (key.startsWith("on")) {
        node.addEventListener(key.slice(2), value);
      } else {
        node.setAttribute(key, String(value));
      }
    }
    node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
    return node;
  }

  // Same-length normalization, so typing "gpt-6.2" finds titles set with typographic hyphens or quotes.
  function searchable(text) {
    return text.toLowerCase().replace(/[\u2010-\u2015]/g, "-").replace(/[\u2018\u2019]/g, "'");
  }

  function highlight(text, query) {
    const at = query ? searchable(text).indexOf(query) : -1;
    if (at < 0) {
      return [text];
    }
    return [text.slice(0, at), el("mark", {}, text.slice(at, at + query.length)), text.slice(at + query.length)];
  }

  // Keep version numbers such as GPT-6.3 on one line.
  function unbroken(text) {
    return text.replace(/-(?=\d)/g, "\u2011");
  }

  // A visit ends after 30 idle minutes, so opening several tabs keeps the same "new" markers.
  function visitBaseline() {
    const now = Date.now();
    let visit = {};
    try {
      visit = JSON.parse(readLocal(VISIT_KEY) || "{}") || {};
    } catch {
      visit = {};
    }
    const isNewVisit = !visit.last || now - visit.last > VISIT_GAP_MS;
    return isNewVisit ? visit.last || now - DAY_MS : visit.since;
  }

  function markSeen(since) {
    writeLocal(VISIT_KEY, JSON.stringify({ since, last: Date.now() }));
  }

  function timeNode(timestamp) {
    if (!timestamp) {
      return null;
    }
    const date = new Date(timestamp);
    return el(
      "time",
      { datetime: date.toISOString(), title: date.toLocaleString() },
      FF.formatRelativeDate(timestamp).replace(" ago", "")
    );
  }

  function sourceNames(story) {
    return [story, ...story.alsoIn].map((s) => s.sourceName).join(", ");
  }

  function storyRow(story, { since, query = "", layer = "" } = {}) {
    const url = FF.sanitizeHttpUrl(story.link);
    if (!url) {
      return null;
    }
    const isNew = story.timestamp > since;
    return el(
      "a",
      {
        class: `story${isNew ? " is-new" : ""}${layer ? " has-layer" : ""}`,
        href: url,
        target: "_blank",
        rel: "noopener noreferrer",
      },
      layer ? el("span", { class: "story-layer" }, layer) : null,
      el("span", { class: "story-title" }, ...highlight(unbroken(story.title), query), isNew && el("span", { class: "sr" }, " (new)")),
      el("span", { class: "story-meta" }, sourceNames(story), " ", timeNode(story.timestamp)),
      story.excerpt ? el("span", { class: "story-excerpt" }, story.excerpt) : null
    );
  }

  function matches(story, query) {
    const hay = searchable(`${story.title} ${sourceNames(story)} ${story.excerpt}`);
    return query.split(/\s+/).every((word) => hay.includes(word));
  }

  // Arrow keys and j/k move real focus between stories, so Enter opens natively.
  function bindStoryKeys(input) {
    document.addEventListener("keydown", (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const inField = event.target.matches("input, select, textarea");
      if (event.key === "/" && !inField) {
        event.preventDefault();
        input.focus();
        input.select();
        input.scrollIntoView({ block: "nearest" });
        return;
      }
      if (event.key === "Escape") {
        if (input.value) {
          input.value = "";
          input.dispatchEvent(new Event("input"));
        }
        document.activeElement.blur();
        return;
      }
      const down = event.key === "ArrowDown" || (event.key === "j" && !inField);
      const up = event.key === "ArrowUp" || (event.key === "k" && !inField);
      const active = document.activeElement;
      const onStory = active.matches(".story, .box-title");
      const isArrow = event.key.startsWith("Arrow");
      // Leave plain arrow scrolling alone until the reader is in the find field or on a story.
      if ((!down && !up) || (isArrow && !onStory && active !== input)) {
        return;
      }
      const rows = [...document.querySelectorAll(".box-title, .story")];
      const at = rows.indexOf(active);
      const next = down ? rows[at + 1] : at > 0 ? rows[at - 1] : input;
      if (next) {
        event.preventDefault();
        next.focus({ preventScroll: true });
        next.scrollIntoView({ block: "center" });
      }
    });
  }

  // Two themes. Until the reader picks one, follow the system.
  function currentTheme() {
    const saved = readLocal(THEME_KEY);
    return saved === "light" || saved === "dark" ? saved : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function applyTheme() {
    document.documentElement.dataset.theme = currentTheme();
  }

  function bindThemeButton(button) {
    const other = () => (currentTheme() === "dark" ? "light" : "dark");
    const update = () => {
      applyTheme();
      button.textContent = other() === "dark" ? "Dark" : "Light";
      button.title = `Switch to ${other()} theme`;
    };
    button.addEventListener("click", () => {
      writeLocal(THEME_KEY, other());
      update();
    });
    window.addEventListener("storage", update);
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", update);
    update();
  }

  // Cache-first loading. `state` receives stories, failed, updated and loading; `render` runs on each change.
  async function connect(state, render) {
    function apply(data) {
      state.stories = FF.buildBriefing(data.items);
      state.failed = data.failedFeeds;
      state.updated = data.timestamp;
    }

    async function refresh() {
      if (state.loading) {
        return;
      }
      state.loading = true;
      render();
      try {
        const { items, failedFeeds } = await FF.fetchAllFeeds();
        if (items.length > 0) {
          const data = { timestamp: Date.now(), items, failedFeeds };
          apply(data);
          await FF.writeCache(data);
        } else {
          state.failed = failedFeeds;
        }
      } finally {
        state.loading = false;
        render();
      }
    }

    FF.onCacheChanged((data) => {
      if (!state.loading) {
        apply(data);
        render();
      }
    });

    state.refresh = refresh;
    const cached = await FF.readCache();
    if (cached) {
      apply(cached);
      render();
    }
    if (!cached || Date.now() - cached.timestamp >= FF.CACHE_TTL_MS) {
      await refresh();
    }
  }

  function statusText(state) {
    if (state.loading) {
      return "Checking sources…";
    }
    return state.updated ? FF.formatStatusTimestamp(state.updated) : "";
  }

  applyTheme();

  window.FrontierUI = Object.freeze({
    DAY_MS,
    el,
    storyRow,
    timeNode,
    matches,
    searchable,
    unbroken,
    visitBaseline,
    markSeen,
    bindStoryKeys,
    bindThemeButton,
    connect,
    statusText,
  });
})();
