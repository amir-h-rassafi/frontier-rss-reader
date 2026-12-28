"use strict";

// Side Panel: a few metrics, then the same layers as New Tab with a few titles each.
(() => {
  const FF = window.FrontierFeeds;
  const UI = window.FrontierUI;
  const { el } = UI;
  const TITLES_PER_LAYER = 3;
  const RANGE_DAYS = 7;

  const state = {
    stories: [],
    failed: [],
    updated: 0,
    loading: false,
    query: "",
    expanded: new Set(),
    since: UI.visitBaseline(),
  };
  const $ = (id) => document.getElementById(id);

  function layerBlock(layer, list) {
    const isOpen = Boolean(state.query) || state.expanded.has(layer.id);
    const best = list.reduce((a, b) => (b.score > a.score ? b : a));
    const shown = isOpen ? list : [best, ...list.filter((s) => s !== best)].slice(0, TITLES_PER_LAYER);
    const toggle =
      !state.query && list.length > TITLES_PER_LAYER
        ? el(
            "button",
            {
              type: "button",
              "aria-expanded": isOpen,
              onclick: () => {
                state.expanded[isOpen ? "delete" : "add"](layer.id);
                render();
              },
            },
            isOpen ? "Show fewer" : `All ${list.length}`
          )
        : null;
    return el(
      "section",
      { class: "panel-layer" },
      el("div", { class: "panel-head" }, el("h2", {}, layer.label), toggle),
      ...shown.map((s) => UI.storyRow(s, { since: state.since, query: state.query }))
    );
  }

  function renderMetrics(week) {
    const figures = [
      ["New for you", week.filter((s) => s.timestamp > state.since).length],
      ["This week", week.length],
      ["Model launches", week.filter((s) => s.layer === "models").length],
    ];
    $("metrics").replaceChildren(...figures.map(([label, n]) => el("div", {}, el("dt", {}, label), el("dd", {}, String(n)))));
    $("metrics").hidden = !state.stories.length || Boolean(state.query);
  }

  function render() {
    $("refresh").title = UI.statusText(state);
    $("refresh").textContent = state.loading ? "Checking…" : "Refresh";
    $("refresh").disabled = state.loading;
    const floor = Date.now() - RANGE_DAYS * UI.DAY_MS;
    renderMetrics(state.stories.filter((s) => s.timestamp >= floor));
    const stories = state.stories.filter((s) => (state.query ? UI.matches(s, state.query) : s.timestamp >= floor));
    const blocks = FF.LAYERS.map((layer) => [layer, stories.filter((s) => s.layer === layer.id)])
      .filter(([, list]) => list.length)
      .map(([layer, list]) => layerBlock(layer, list));
    if (!blocks.length) {
      const text = state.loading
        ? "Gathering the latest from every source…"
        : state.query
          ? "No titles match."
          : "No stories loaded. Check your connection, then refresh.";
      blocks.push(el("p", { class: "note" }, text));
    }
    $("main").replaceChildren(...blocks);
  }

  function init() {
    UI.markSeen(state.since);
    $("find").addEventListener("input", () => {
      state.query = UI.searchable($("find").value.trim());
      render();
    });
    $("refresh").addEventListener("click", () => state.refresh());
    UI.bindThemeButton($("theme"));
    UI.bindStoryKeys($("find"));
    UI.connect(state, render);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
