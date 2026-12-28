# Store & Promotional Assets

All 4 Chrome Web Store graphics are exported as **24-bit RGB PNG (no alpha channel)** at exact store specifications. Abstract studio backdrops live in [`textures/`](textures/).

## Gallery

| Asset | Dimensions | Preview |
| :--- | :---: | :---: |
| `promo-marquee-1400x560.png` | `1400×560` RGB | <img src="promo-marquee-1400x560.png" alt="Marquee Promo Tile" width="420"> |
| `screenshot-1-showcase.png` | `1280×800` RGB | <img src="screenshot-1-showcase.png" alt="New Tab Desk and Layered Briefing (Dark and Light)" width="420"> |
| `screenshot-2-filtering.png` | `1280×800` RGB | <img src="screenshot-2-filtering.png" alt="Chrome Side Panel and Feature Breakdown" width="420"> |
| `promo-small-440x280.png` | `440×280` RGB | <img src="promo-small-440x280.png" alt="Small Promo Tile" width="260"> |

## Regenerate

```bash
python3 scripts/render-assets.py
```
