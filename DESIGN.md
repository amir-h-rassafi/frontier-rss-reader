# Design System: Frontier AI Feed Reader

Boxes for the overview, then a listing for everything. Tokens live in [`theme.css`](theme.css).

## The idea
A new tab is opened to do something, so the first screen is a desk: search, the time, and one quiet line of news. The news itself starts one scroll below.

The page draws the frontier. The horizon at the bottom of the desk is made from the feed itself: one ridge per layer, height is stories per day over 14 days, and orange points are stories the reader has not reached yet. The clock stands on the same time axis, and its line marks now. Hover to read a day, click a ridge label to open its layer. The texture on the ridges is decorative; peak heights are the data.

## Hierarchy
1. **Desk:** search the web, or pick from up to five matching titles while typing.
2. **Lead and layers:** the most significant recent change, then one box for each kind of change.
3. **Title:** one line per story in the listing, grouped by date.

## Color
| Role | Light | Dark |
| :--- | :--- | :--- |
| Ground | `#f7f7f6` | `#070707` |
| Field | `#ffffff` | `#111111` |
| Hairline | `#d9d9d6` | `#262626` |
| Ink and interactive text | `#0c0c0c` | `#f5f5f3` |
| Muted text | `#5f5f5c` | `#9a9a97` |
| New marker | `#d43a00` | `#ff6a2b` |

Two neutral themes. The system setting decides until the reader chooses. Orange marks what is new or what the pointer is on in the terrain, nothing else. Colors use `light-dark()`, which sets the minimum Chrome version to 123.

## Type
Mona Sans, one variable file (SIL OFL) whose width axis carries the hierarchy: expanded wordmark, condensed headlines, normal width for reading. Condensed setting lets long AI headlines stay large.

## Rules
- The desk never interrupts: no autoplay after the first tab of the day, and one line of news at most.
- One search field: typing finds titles, Enter searches the web.
- Stories stay new until the reader scrolls to the news or opens the Side Panel.
- Boxes are one plate with shared edges and square corners. The box under the pointer inverts.
- No shadows, gradients, rounded cards or badges.
- The intro animation plays at most once a day and is skipped for reduced motion.
- Every action works from the keyboard: `/`, `j`/`k`, arrows, Enter, Esc.
