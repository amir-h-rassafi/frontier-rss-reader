"use strict";

(() => {
  const FF = window.FrontierFeeds;
  const UI = window.FrontierUI;
  const { el } = UI;
  const LIST_STEP = 40;
  const QUICK_TITLES = 5;
  const RANGE_KEY = "frontierRange";
  const LAYER_LABELS = Object.fromEntries(FF.LAYERS.map((l) => [l.id, l.label]));
  const TOPICS = Object.fromEntries(FF.CATEGORIES.map((c) => [c.id, c]));

  const state = {
    stories: [],
    failed: [],
    updated: 0,
    loading: false,
    layer: "all",
    topic: "all",
    query: "",
    days: 7,
    limit: LIST_STEP,
    since: UI.visitBaseline(),
  };
  const $ = (id) => document.getElementById(id);

  function inRange() {
    const floor = state.days ? Date.now() - state.days * UI.DAY_MS : 0;
    return state.stories.filter((s) => s.timestamp >= floor);
  }

  function rows(stories, options = {}) {
    return stories.map((s) => UI.storyRow(s, { since: state.since, query: state.query, ...options }));
  }

  function topStory(stories) {
    return stories.reduce((best, s) => (!best || s.score > best.score ? s : best), null);
  }

  function openLayer(id) {
    state.layer = id;
    state.topic = "all";
    clearFind();
    render();
    toNews();
  }

  function toNews() {
    $("news").scrollIntoView();
  }

  function clearFind() {
    state.query = "";
    state.showFound = false;
    $("find").value = "";
  }

  function searchWeb(newTab) {
    const text = $("find").value.trim();
    if (!text) {
      $("find").focus();
      return;
    }
    if (typeof chrome !== "undefined" && chrome.search) {
      chrome.search.query({ text, disposition: newTab ? "NEW_TAB" : "CURRENT_TAB" });
    }
  }

  function renderTabs(stories) {
    const tab = (id, label, count) =>
      el(
        "button",
        { class: "tab", type: "button", "data-layer": id, "aria-pressed": !state.showFound && state.layer === id, onclick: () => openLayer(id) },
        label,
        count === undefined ? null : el("span", {}, String(count))
      );
    const focused = document.activeElement && document.activeElement.dataset.layer;
    $("tabs").replaceChildren(
      tab("all", "Briefing"),
      ...FF.LAYERS.map((l) => tab(l.id, l.label, stories.filter((s) => s.layer === l.id).length))
    );
    if (focused) {
      $("tabs").querySelector(`[data-layer="${focused}"]`).focus();
    }
  }

  function storyLink(story, className) {
    const props = { class: className, href: FF.sanitizeHttpUrl(story.link), target: "_blank", rel: "noopener noreferrer", title: story.title };
    return el("a", props, UI.unbroken(story.title));
  }

  // The drawing only changes when the stories do, so filters and typing leave it alone.
  function renderHorizon() {
    if (state.drawn !== state.stories) {
      state.drawn = state.stories;
      $("horizon").replaceChildren(window.FrontierTerrain.create(state.stories, FF.LAYERS, state.since, openLayer));
    }
  }

  function renderGlance(stories) {
    const fresh = state.stories.filter((s) => s.timestamp > state.since).length;
    const lead = topStory(stories);
    $("glance").hidden = !lead;
    // Keep its space while results cover it, so the horizon stays still.
    $("glance").style.visibility = state.query ? "hidden" : "";
    if (lead) {
      $("glance").replaceChildren(
        el("strong", { class: fresh ? "is-fresh" : "" }, fresh ? `${fresh} new` : "News"),
        el("span", {}, UI.unbroken(lead.title)),
        el("span", { "aria-hidden": "true" }, "\u2193")
      );
    }
  }

  // A few matching titles under the search box; the rest of the desk stays put.
  function renderQuick() {
    const found = state.query ? state.stories.filter((s) => UI.matches(s, state.query)) : [];
    const inTitle = (s) => UI.searchable(s.title).includes(state.query);
    found.sort((a, b) => inTitle(b) - inTitle(a) || b.timestamp - a.timestamp);
    $("quick").hidden = !found.length;
    $("quick").replaceChildren(
      ...rows(found.slice(0, QUICK_TITLES)),
      found.length > QUICK_TITLES ? el("button", { class: "more", type: "button", onclick: showAllFound }, `All ${found.length} matching stories`) : ""
    );
  }

  function showAllFound() {
    state.showFound = true;
    render();
    toNews();
  }

  function box(layer, story, count, isLead = false) {
    return el(
      "article",
      { class: isLead ? "box is-lead" : "box" },
      el(
        "button",
        { class: "box-layer", type: "button", title: `Open ${layer.label}`, onclick: () => openLayer(layer.id) },
        el("span", {}, layer.label),
        count ? el("span", { class: "box-count" }, String(count)) : null
      ),
      el("h2", {}, storyLink(story, "box-title")),
      isLead && story.excerpt ? el("p", { class: "box-excerpt" }, story.excerpt) : null,
      el("p", { class: "box-meta" }, `${story.sourceName}, `, UI.timeNode(story.timestamp))
    );
  }

  function layerBlock(layer, side, body) {
    return el(
      "section",
      { class: "split layer" },
      el("div", { class: "layer-head" }, el("h2", {}, layer.label), el("p", {}, layer.description), side),
      el("div", {}, ...body)
    );
  }

  // The lead story and one box per layer. Below it: everything, newest first.
  function renderBriefing(stories) {
    const lead = topStory(stories);
    const boxes = [box(FF.LAYERS.find((l) => l.id === lead.layer), lead, 0, true)];
    for (const layer of FF.LAYERS) {
      const current = stories.filter((s) => s.layer === layer.id);
      const others = current.filter((s) => s !== lead);
      // In a quiet week, a layer shows its latest earlier story; the date shows its age.
      const story = topStory(others) || state.stories.find((s) => s.layer === layer.id && s !== lead);
      if (story) {
        boxes.push(box(layer, story, current.length));
      }
    }
    const fresh = stories.filter((s) => s.timestamp > state.since).length;
    const shown = stories.slice(0, state.limit);
    return [
      el("section", { class: "boxes", "aria-label": "Top stories" }, ...boxes),
      el(
        "section",
        { class: "listing" },
        el(
          "div",
          { class: "listing-head" },
          el("h2", {}, "All stories"),
          fresh ? el("p", {}, `${fresh} new since your last visit`) : null
        ),
        ...calendar(shown),
        stories.length > shown.length
          ? el(
              "button",
              {
                class: "more",
                type: "button",
                onclick: () => {
                  state.limit += LIST_STEP;
                  render();
                },
              },
              `Show ${Math.min(LIST_STEP, stories.length - shown.length)} more`
            )
          : null
      ),
    ];
  }

  function dayLabel(timestamp) {
    const midnight = new Date().setHours(0, 0, 0, 0);
    if (timestamp >= midnight) {
      return "Today";
    }
    if (timestamp >= midnight - UI.DAY_MS) {
      return "Yesterday";
    }
    if (timestamp >= midnight - 6 * UI.DAY_MS) {
      return new Date(timestamp).toLocaleDateString(undefined, { weekday: "long" });
    }
    const date = new Date(timestamp);
    if (date.getMonth() === new Date().getMonth() && date.getFullYear() === new Date().getFullYear()) {
      return `Earlier in ${date.toLocaleDateString(undefined, { month: "long" })}`;
    }
    return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  }

  function byDay(stories) {
    const out = [];
    let current = "";
    for (const story of stories) {
      const label = dayLabel(story.timestamp);
      if (label !== current) {
        current = label;
        out.push(el("h3", { class: "when" }, label));
      }
      out.push(...rows([story]));
    }
    return out;
  }

  // The full listing, one block per calendar day.
  function calendar(stories) {
    const days = new Map();
    for (const story of stories) {
      const key = new Date(story.timestamp).toDateString();
      days.set(key, [...(days.get(key) || []), story]);
    }
    return [...days.values()].map((list) => {
      const date = new Date(list[0].timestamp);
      const name = `${date.toLocaleDateString(undefined, { weekday: "long" })}, ${date.toLocaleDateString(undefined, { month: "long" })}`;
      return el(
        "section",
        { class: "split day" },
        el("h3", { class: "day-date" }, el("strong", {}, String(date.getDate())), el("span", {}, name)),
        el("div", {}, ...list.map((s) => rows([s], { layer: LAYER_LABELS[s.layer] })[0]))
      );
    });
  }

  function renderLayer(stories) {
    const layer = FF.LAYERS.find((l) => l.id === state.layer);
    const list = stories.filter((s) => s.layer === layer.id);
    const topicButton = (id, label, count) =>
      el(
        "button",
        {
          type: "button",
          "aria-pressed": state.topic === id,
          onclick: () => {
            state.topic = id;
            render();
          },
        },
        label,
        el("span", {}, String(count))
      );
    const counts = FF.CATEGORIES.map((c) => [c, list.filter((s) => s.categories.includes(c.id)).length]).filter(([, n]) => n);
    if (state.topic !== "all" && !counts.some(([c]) => c.id === state.topic)) {
      state.topic = "all";
    }
    const side = el(
      "div",
      { class: "topics", role: "group", "aria-label": "Topics" },
      topicButton("all", "All topics", list.length),
      ...counts.map(([c, n]) => topicButton(c.id, TOPICS[c.id].shortLabel, n))
    );
    const shown = list.filter((s) => state.topic === "all" || s.categories.includes(state.topic));
    return [layerBlock(layer, side, shown.length ? byDay(shown) : [el("p", { class: "note" }, "Nothing in this layer for the selected time range.")])];
  }

  function renderFind() {
    const found = state.stories.filter((s) => UI.matches(s, state.query));
    const web = el(
      "button",
      { class: "web", type: "button", onclick: (e) => searchWeb(e.metaKey || e.ctrlKey) },
      `Search the web for “${$("find").value.trim()}”`,
      el("kbd", { "aria-hidden": "true" }, "Enter")
    );
    const blocks = FF.LAYERS.map((layer) => [layer, found.filter((s) => s.layer === layer.id)])
      .filter(([, list]) => list.length)
      .map(([layer, list]) => layerBlock({ label: layer.label, description: `${list.length} found, all time` }, null, rows(list)));
    return [web, ...(blocks.length ? blocks : [el("p", { class: "note" }, "No titles match. Press Enter to search the web instead.")])];
  }

  function renderFooter() {
    const down = new Map(state.failed.map((f) => [f.id, f.error]));
    $("sources").replaceChildren(
      ...FF.FEEDS.map((feed) =>
        el(
          "button",
          {
            class: `quiet${down.has(feed.id) ? " is-down" : ""}`,
            type: "button",
            title: down.has(feed.id) ? `Couldn't load: ${down.get(feed.id)}` : `Find everything from ${feed.name}`,
            onclick: () => {
              $("find").value = feed.name;
              state.query = feed.name.toLowerCase();
              showAllFound();
            },
          },
          feed.name
        )
      )
    );
  }

  function render() {
    const stories = inRange();
    renderTabs(stories);
    renderFooter();
    renderHorizon();
    renderGlance(stories);
    renderQuick();
    $("status").textContent =
      UI.statusText(state) + (!state.loading && state.failed.length ? `, ${state.failed.length} sources failed` : "");
    $("refresh").disabled = state.loading;

    let content;
    if (!state.stories.length) {
      content = [el("p", { class: "note" }, state.loading ? "Gathering the latest from every source…" : "No stories loaded. Check your connection, then refresh.")];
    } else if (state.query && state.showFound) {
      content = renderFind();
    } else if (state.layer !== "all") {
      content = renderLayer(stories);
    } else if (stories.length) {
      content = renderBriefing(stories);
    } else {
      content = [el("p", { class: "note" }, "Nothing published in this time range. Choose a longer one above.")];
    }
    $("main").replaceChildren(...content);
  }

  function init() {
    try {
      const saved = localStorage.getItem(RANGE_KEY);
      state.days = ["0", "1", "7", "30"].includes(saved) ? Number(saved) : 7;
    } catch {
      state.days = 7;
    }
    $("range").value = String(state.days);
    $("range").addEventListener("change", () => {
      state.days = Number($("range").value);
      try {
        localStorage.setItem(RANGE_KEY, String(state.days));
      } catch {
        // The choice still applies to this tab.
      }
      render();
    });

    $("find").addEventListener("input", () => {
      state.query = UI.searchable($("find").value.trim());
      state.showFound = false;
      render();
    });
    $("find-form").addEventListener("submit", (event) => {
      event.preventDefault();
      searchWeb(false);
    });
    $("find").addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        searchWeb(true);
      }
    });

    // Stories stop being new once the reader has actually reached the news.
    new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && UI.markSeen(state.since), { rootMargin: "0px 0px -35% 0px" }).observe($("main"));

    UI.bindThemeButton($("theme"));
    $("refresh").addEventListener("click", () => state.refresh());
    UI.bindStoryKeys($("find"));
    UI.connect(state, render);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
