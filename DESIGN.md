# Design System: Frontier AI Feed Reader

Grounded in Google Labs' [`taste-design`](https://github.com/google-labs-code/stitch-skills/tree/main/plugins/stitch-utilities/skills/taste-design) and [`design-md`](https://github.com/google-labs-code/stitch-skills/tree/main/plugins/stitch-utilities/skills/design-md) specifications, aligned with **Google Chrome Refresh 2023 / Material Design 3** native tokens so the extension feels built directly into Chrome.

## 1. Visual Theme & Atmosphere
- **Atmosphere:** Calm, native Chrome editorial reader — "Daily App Balanced" density (5/10), restrained hairline geometry, and zero visual noise.
- **Philosophy:** Seamlessly inherits Google Chrome's New Tab Page and Side Panel chrome rather than shouting over the browser with dark-neon or purple-glow SaaS aesthetics.

## 2. Color Palette & Roles

Single calibrated accent (**Google Blue**) across both light and dark modes, paired with authentic Chrome Grey neutrals.

### Light Mode (Chrome Refresh 2023)
| Role | Descriptive Name | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Canvas | Crisp White | `#ffffff` | Main New Tab, Side Panel, and popup reading canvas |
| Surface Subtle | Cool Alabaster | `#f8f9fa` | Secondary headers, footers, segmented control track |
| Surface Container | Chrome Omnibox Grey | `#f1f3f4` | Pill search bar, neutral chips, hover highlight |
| Border Hairline | Soft Chrome Divider | `#e8eaed` | List row dividers, subtle control edges |
| Border Strong | Chrome Outline | `#dadce0` | Section headers, active field borders |
| Text Primary | Google Ink | `#1f1f1f` | Headlines, titles, active labels |
| Text Secondary | Muted Slate Grey | `#5f6368` | Summaries, secondary icons, dates |
| Text Tertiary | Quiet Chrome Grey | `#747775` | Captions, footer notes, keyboard hints |
| Primary Accent | Google Blue 600 | `#0b57d0` | Active tabs, focus rings, hovered headlines, active categories & trends |
| Accent Container | Tonal Blue Wash | `#d3e3fd` | Selected pills, active segmented button, subtle callouts |
| On Accent Container | Deep Ink Blue | `#041e49` | Text inside tonal blue pills |

### Dark Mode (Chrome Refresh 2023)
| Role | Descriptive Name | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Canvas | Chrome Dark NTP | `#202124` | Exact Chrome dark New Tab & Side Panel background |
| Surface Subtle | Chrome Elevated Bar | `#292a2d` | Header, footer, segmented control track |
| Surface Container | Chrome Dark Omnibox | `#303134` | Pill search bar, neutral chips, hover surfaces |
| Hover Surface | Soft Graphite | `#35363a` | Hovered stream rows and buttons |
| Border Hairline | Chrome Dark Divider | `#3c4043` | List row dividers, chip outlines |
| Border Strong | Chrome Dark Outline | `#5f6368` | Section dividers, focused control outlines |
| Text Primary | Chrome Light Ink | `#e3e3e3` | Headlines, titles, primary controls |
| Text Secondary | Chrome Silver | `#9aa0a6` | Summaries, dates, secondary icons |
| Text Tertiary | Dim Ash | `#80868b` | Footer captions, keyboard hints |
| Primary Accent | M3 Dark Sky Blue | `#a8c7fa` | Active tabs, focus rings, hovered headlines, active categories & trends |
| Accent Container | Muted Blue Tint | `rgba(168, 199, 250, 0.14)` | Selected pills, active segmented controls |
| On Primary | Deep Chrome Navy | `#062e6f` | Text on solid `#a8c7fa` active category/trend pills |

### Semantic Status & Muted Source Dots
- Live status dot: `#1e8e3e` (light) / `#81c995` (dark).
- Warning banner: `#fef7e0` / `#b06000` (light) and `rgba(253, 214, 99, 0.12)` / `#fdd663` (dark).
- Source pills use a **calm neutral chip surface** with a low-saturation `6px` identifying dot — never bright rainbow pastel boxes.

## 3. Typography Rules
- **Font stack:** `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif` (native OS/Chrome rendering, zero webfont download).
- **Hierarchy:** Tight headline tracking (`-0.015em` to `-0.02em`), crisp weight contrast (`500`–`600` Chrome Medium/SemiBold feel, never screaming extra-heavy weights).
- **Numerics:** `font-variant-numeric: tabular-nums` on clocks, post counts, and relative timestamps.

## 4. Component & Geometry Rules
- **Search bars:** Full pill (`border-radius: 999px`) matching Chrome's omnibox aesthetic — a sticky topbar Web Search pill (`36px`, powered by `chrome.search`) alongside the feed filter pill (`40px`, `/` shortcut).
- **Buttons & chips:** Soft rounded pills (`999px`) and subtle `8px` icon buttons with flat hover fills — no floating drop shadows.
- **Category & Trend Pulse rail:** Unified `All` + 9 curated category pills with inline 4-week SVG sparklines and post counts on New Tab (`newtab.html`), paired with horizontally scrollable compact chip bars (`.category-bar`, `.cat-chip`, `.cat-tag`) on Side Panel and Popup.
- **Editorial grids & readability:** `By Category` uses a 2-column hairline desk grid grouped by primary category (single column when focused); `Stream` summaries allow 2 readable lines (`-webkit-line-clamp: 2`).
- **Dividers:** Refined `1px` hairlines only (never harsh `2px` high-contrast horizontal rules).

## 5. Anti-Patterns (Banned per `taste-design`)
- No "AI purple/violet neon" gradients, top rainbow bars, or glowing shadows.
- No pure `#000000` backgrounds — always `#202124` Chrome Dark NTP grey.
- No candy-rainbow pastel pill backgrounds competing with headlines.
- Maximum **1 accent color** (`#0b57d0` light / `#a8c7fa` dark).
