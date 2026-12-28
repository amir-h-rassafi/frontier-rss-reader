# Architecture

Frontier AI Feed Reader is a **zero-dependency, client-side Chrome Extension (Manifest V3)** with no backend server, no content scripts, and no external network calls beyond the 17 curated RSS/Atom feeds.

## Dataflow & Cross-Surface Sync

```mermaid
flowchart LR
    F["17 Public RSS 2.0 / Atom Feeds"]
    N["Concurrent Fetch\nPromise.allSettled · 10s timeout"]
    P["feeds.js\nDOMParser · Sanitizer · Excerpt (60/feed cap)"]
    C["chrome.storage.local\nfrontierAiFeedCache (30m TTL)"]
    E["feeds.js\nLayers, topics, lead story"]
    NT["New Tab (newtab.html)\nBriefing · Layers · Find"]
    SP["Side Panel (sidepanel.html)\nTitles by layer"]

    F --> N --> P --> C
    C -->|onChanged sync| E
    E --> NT
    E --> SP
    N -.->|failed sources in footer| NT
```

When any surface refreshes, it writes parsed posts and per-feed errors to `chrome.storage.local`. All open surfaces listen to `chrome.storage.onChanged` via `FrontierFeeds.onCacheChanged` and re-render immediately without refetching.

## Runtime Bundle (18 files)

Only these 18 runtime files are packaged by [`scripts/build-zip.sh`](../scripts/build-zip.sh) into `dist/frontier-ai-feed-reader-v<version>.zip`:

| File | Role |
| :--- | :--- |
| `manifest.json` | MV3 manifest (`storage`, `sidePanel`, `search`, 17 `host_permissions`, `newtab` override, `side_panel` path) |
| `feeds.js` | Shared feed registry, RSS/Atom `DOMParser` (newest-first, `MAX_ITEMS_PER_FEED = 60`), URL sanitizer, excerpt extractor, cache sync, topic and layer classifiers, and briefing builder |
| `ui.js`, `theme.css` | Shared story rows, title search, keyboard navigation, loading and theme; color and type tokens |
| `fonts/mona-sans.woff2`, `fonts/OFL.txt` | Bundled typeface and its license |
| `terrain.js` | The horizon and clock on the first screen, on canvas: one ridge per layer, stories per day over 14 days |
| `newtab.html`, `newtab.css`, `newtab.js` | Lead story and a box per layer, then every story as a listing; layer pages with topic filters, time range, title find and web search |
| `sidepanel.html`, `panel.css`, `panel.js` | Side Panel: metrics, then a few titles per layer |
| `background.js` | Service worker that makes the toolbar icon open the Side Panel; it does nothing else |
| `icons/icon-{16,32,48,128}.png` | Extension toolbar, favicon, and Chrome Web Store icons (`RGBA`) |

Visual tokens and layout rules are documented in [`DESIGN.md`](../DESIGN.md).

## Local Topic and Layer Engine (`feeds.js`)

All classification runs 100% locally on post titles and plain-text excerpts (up to 155 characters):

| Category | Role |
| :--- | :--- |
| **Major Releases & Labs** | Model launches & updates across OpenAI, Google, Anthropic, Meta & NVIDIA |
| **Agent Harnesses** | Agents, harnesses, tool use, MCP, coding agents & orchestration |
| **Robotics** | Embodied AI, manipulation, VLA models, sim-to-real & world models |
| **Self-Improvement & RL** | Self-improvement, RLHF/RLVR, reasoning, test-time scaling & reward learning |
| **LLM Knowledge** | Architectures, scaling laws, pre-training, RAG, memory & interpretability |
| **Inference & Systems** | Speed, quantization, GPUs, serving, caching & data systems |
| **Evals & Safety** | Benchmarks, evals, alignment, red-teaming, security & AI risk |
| **Multimodal & Vision** | Vision, video, audio, speech, diffusion & generative media |
| **Essays & Notes** | Fallback category for commentary, release notes, essays & general reflections |

Topic weight is `titleHits * 4 + excerptHits + (specific && titleHits > 0 ? 1.5 : 0)`; the top two are kept.

### Layers and the briefing (`buildBriefing`)
- **Duplicates:** identical headlines from different sources within 7 days become one story listing every source.
- **Layer:** a model launch title goes to Models and an announced deal to Funding & Companies. Otherwise title keywords (2 points each) and excerpt keywords (up to 1 point) compete with the source's usual layer (1.5 points, or 3 for `focused` sources).
- **Lead story:** the highest score, from the layer's `leadWeight`, lab sources (+10), launch wording (+6) and coverage of the same named model by other sources (+6 each), minus 2.5 per day of age.
- **New markers:** stories published since the reader last reached the news (scrolled to it in the New Tab, or opened the Side Panel). A visit ends after 30 idle minutes.

These are keyword rules, so some stories will be filed in a neighbouring layer.

## Storage & Sync Schema

| Storage API | Key | Contents |
| :--- | :--- | :--- |
| `chrome.storage.local` | `frontierAiFeedCache` | `{ timestamp, items: [{ title, link, excerpt, sourceId, sourceName, timestamp }], failedFeeds: [{ id, name, error }] }` (30-minute TTL; shared across both surfaces via `onChanged`) |
| `localStorage` | `frontierRange`, `frontierTheme`, `frontierVisit`, `frontierIntro` | Time range, theme, last-visit times, and the day the intro last played |

## Security & MV3 Invariants

- **Zero runtime dependencies** and **zero remote code** — all HTML, CSS, JS, and icons are bundled locally.
- **Zero `innerHTML`** — all DOM nodes are built with `createElement` / `createElementNS` and `textContent`.
- **Strict URL sanitization** — every article and site URL is validated to `http:` or `https:` via `sanitizeHttpUrl`.
- **Strict MV3 CSP** — external deferred scripts only; no inline `<script>` blocks and no `on*=` handler attributes.
- **Minimal surface area** — no content scripts, a service worker used only to open the Side Panel, no `chrome.storage.sync`, and no telemetry.
- **Native Web Search delegation** — the New Tab search field, on Enter, uses Chrome's official `chrome.search.query` API to search strictly via the browser's configured default search engine without altering default search settings or routing queries through any intermediary.
- **CI enforcement** — [`scripts/validate.py`](../scripts/validate.py) verifies manifest integrity, OPML/`feeds.js` parity, `host_permissions`, JS syntax, CSP cleanliness, runtime bundle count, and documentation consistency on every push, PR, and release tag.
