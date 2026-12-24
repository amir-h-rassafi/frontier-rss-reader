#!/usr/bin/env python3
"""Render extension PNG icons and Chrome Web Store promotional assets via headless Chrome."""

from __future__ import annotations

import base64
import html
import re
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ICONS_DIR = ROOT / "icons"
STORE_DIR = ROOT / "store-assets"
CHROME_BIN = "google-chrome"

TOOLBAR_ICON_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <defs>
    <linearGradient id="bg" x1="4" y1="4" x2="124" y2="124" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#4f46e5"/>
      <stop offset="52%" stop-color="#6366f1"/>
      <stop offset="100%" stop-color="#7c3aed"/>
    </linearGradient>
    <linearGradient id="sheen" x1="64" y1="4" x2="64" y2="68" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="4" y="4" width="120" height="120" rx="28" fill="url(#bg)"/>
  <rect x="4" y="4" width="120" height="120" rx="28" fill="url(#sheen)"/>
  <rect x="5" y="5" width="118" height="118" rx="27" fill="none" stroke="#ffffff" stroke-opacity="0.26" stroke-width="2"/>
  <path d="M33 62.5A32 32 0 0 1 65 94.5" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round"/>
  <path d="M33 35A59.5 59.5 0 0 1 92.5 94.5" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" stroke-opacity="0.95"/>
  <path d="M37 73.5C39 82.6 43.4 87 52.5 89C43.4 91 39 95.4 37 104.5C35 95.4 30.6 91 21.5 89C30.6 87 35 82.6 37 73.5Z" fill="#ffffff"/>
</svg>
"""

SAMPLE_POSTS = [
    ("Reward Hacking in Reinforcement Learning & Long-Horizon Agents", "lillog", "Lil'Log", "2h ago"),
    ("Post-Training Recipes for Open Reasoning Models", "interconnects", "Interconnects", "5h ago"),
    ("Understanding Test-Time Scaling & Chain-of-Thought Architectures", "ahead-of-ai", "Ahead of AI", "1d ago"),
    ("Building Reliable Evaluation Harnesses for Production AI Agents", "chip-huyen", "Chip Huyen", "2d ago"),
    ("Structured Outputs, Caching & Latency Tradeoffs in LLM Systems", "eugene-yan", "Eugene Yan", "3d ago"),
    ("Notes on Local Tool-Use Models and Sandboxed Code Execution", "simon-willison", "Simon Willison", "4d ago"),
    ("Scaling Robotic Manipulation with Generalist Visuomotor Policies", "bair", "BAIR Blog", "5d ago"),
    ("Gemini Deep Research: Multi-Step Planning for Complex Synthesis", "deepmind", "Google DeepMind", "6d ago"),
    ("Open-Weight Reasoning & Multimodal Models: A Practical Guide", "huggingface", "Hugging Face", "Dec 16"),
    ("Efficient Attention Kernels for Long-Context Scientific Modeling", "sail", "SAIL", "Dec 12"),
]

FILTERED_POSTS = [
    ("Post-Training Recipes for Open Reasoning Models", "interconnects", "Interconnects", "5h ago"),
    ("Understanding Test-Time Scaling & Chain-of-Thought Architectures", "ahead-of-ai", "Ahead of AI", "1d ago"),
    ("Open-Weight Reasoning & Multimodal Models: A Practical Guide", "huggingface", "Hugging Face", "Dec 16"),
    ("Reward Hacking in Reinforcement Learning & Long-Horizon Agents", "lillog", "Lil'Log", "2h ago"),
    ("Building Reliable Evaluation Harnesses for Production AI Agents", "chip-huyen", "Chip Huyen", "2d ago"),
]


def chrome_screenshot(
    html_path: Path,
    out_path: Path,
    width: int,
    height: int,
    scale: int = 1,
    transparent: bool = False,
) -> None:
    cmd = [
        CHROME_BIN,
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--hide-scrollbars",
        f"--window-size={width},{height}",
        f"--force-device-scale-factor={scale}",
        f"--screenshot={out_path}",
    ]
    if transparent:
        cmd.append("--default-background-color=00000000")
    cmd.append(html_path.resolve().as_uri())

    result = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if result.returncode != 0 or not out_path.exists():
        raise RuntimeError(
            f"Chrome screenshot failed for {out_path.name} "
            f"(code={result.returncode}): {result.stderr}"
        )


def data_uri(path: Path, mime: str = "image/png") -> str:
    encoded = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{encoded}"


def extract_dark_rules(css_text: str) -> str:
    """Extract @media (prefers-color-scheme: dark) { ... } blocks and unwrap them for forced dark preview."""
    blocks = []
    token = "@media (prefers-color-scheme: dark)"
    idx = 0
    while True:
        start = css_text.find(token, idx)
        if start == -1:
            break
        brace_open = css_text.find("{", start)
        if brace_open == -1:
            break
        depth = 0
        end = brace_open
        for i in range(brace_open, len(css_text)):
            if css_text[i] == "{":
                depth += 1
            elif css_text[i] == "}":
                depth -= 1
                if depth == 0:
                    end = i
                    break
        blocks.append(css_text[brace_open + 1 : end])
        idx = end + 1
    return "\n".join(blocks)


def render_popup_items_html(posts: list[tuple[str, str, str, str]]) -> str:
    rows = []
    for title, src_id, src_name, date_str in posts:
        rows.append(
            f'<li class="feed-item">'
            f'<a class="feed-link" href="#">'
            f'<div class="feed-content">'
            f'<div class="feed-title">{html.escape(title)}</div>'
            f'<div class="feed-meta">'
            f'<span class="source-badge" data-source="{html.escape(src_id)}">'
            f'<span class="source-dot" aria-hidden="true"></span>'
            f'<span>{html.escape(src_name)}</span>'
            f'</span>'
            f'<time class="feed-date">{html.escape(date_str)}</time>'
            f'</div>'
            f'</div>'
            f'<span class="external-arrow" aria-hidden="true">↗</span>'
            f'</a>'
            f'</li>'
        )
    return "\n".join(rows)


def build_popup_preview_html(
    popup_html: str,
    popup_css: str,
    posts: list[tuple[str, str, str, str]],
    *,
    dark: bool = False,
    status_text: str = "Updated 2m ago",
    search_value: str = "",
    count_text: str = "128 posts",
    show_warning: bool = False,
    highlight_first: bool = False,
) -> str:
    body_match = re.search(r"<body[^>]*>(.*)</body>", popup_html, flags=re.S | re.I)
    if not body_match:
        raise RuntimeError("Could not extract <body> from popup.html")
    body = body_match.group(1)

    body = body.replace(
        '<span id="status-dot" class="status-dot" aria-hidden="true"></span>',
        '<span id="status-dot" class="status-dot is-live" aria-hidden="true"></span>',
    )
    body = body.replace(
        '<span id="status-text" class="status-text">Loading feeds…</span>',
        f'<span id="status-text" class="status-text">{html.escape(status_text)}</span>',
    )
    body = body.replace(
        '<span id="count-text" class="count-text">0 posts</span>',
        f'<span id="count-text" class="count-text">{html.escape(count_text)}</span>',
    )

    if search_value:
        body = body.replace(
            'placeholder="Search titles…"',
            f'placeholder="Search titles…" value="{html.escape(search_value)}"',
        )
        body = body.replace(
            '<kbd id="search-kbd" class="kbd-hint" aria-hidden="true">/</kbd>',
            '<kbd id="search-kbd" class="kbd-hint" aria-hidden="true" hidden>/</kbd>',
        )
        body = body.replace(
            'class="control search-input"',
            'class="control search-input is-focused"',
        )

    if show_warning:
        body = body.replace(
            '<div id="warning-banner" class="warning-banner" role="status" hidden></div>',
            '<div id="warning-banner" class="warning-banner" role="status">'
            '<svg viewBox="0 0 24 24" width="13" height="13" class="warning-icon" aria-hidden="true">'
            '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" '
            'd="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/>'
            '</svg>'
            '<span>Couldn\'t load 1 feed: BAIR Blog (showing cached posts)</span>'
            '</div>',
        )

    items_html = render_popup_items_html(posts)
    body = body.replace(
        '<ul id="feed-list" class="feed-list" aria-live="polite"></ul>',
        f'<ul id="feed-list" class="feed-list" aria-live="polite">{items_html}</ul>',
    )

    extra_css = ""
    if dark:
        extra_css += "\n" + extract_dark_rules(popup_css) + "\nhtml { color-scheme: dark; }\n"
    else:
        extra_css += "\nhtml { color-scheme: light; }\n"

    if search_value:
        extra_css += """
.search-input.is-focused {
  border-color: var(--accent);
  background: var(--surface);
  box-shadow: 0 0 0 3px var(--focus-ring);
}
"""
    if highlight_first:
        extra_css += """
.feed-item:first-child .feed-link {
  background: var(--surface-hover);
}
.feed-item:first-child .feed-title {
  color: var(--accent);
}
.feed-item:first-child .external-arrow {
  opacity: 1;
  transform: translate(1px, -1px);
  color: var(--accent);
}
"""

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <style>
{popup_css}
{extra_css}
  </style>
</head>
<body>
{body}
</body>
</html>
"""


def save_rgb_png(src: Path, dst: Path, size: tuple[int, int]) -> None:
    with Image.open(src) as img:
        if img.mode in ("RGBA", "LA", "P"):
            rgba = img.convert("RGBA")
            bg = Image.new("RGB", rgba.size, (11, 14, 20))
            bg.paste(rgba, mask=rgba.split()[3])
            rgb = bg
        else:
            rgb = img.convert("RGB")
        if rgb.size != size:
            rgb = rgb.resize(size, Image.Resampling.LANCZOS)
        rgb.save(dst, format="PNG", optimize=True)


def render_icons(tmp: Path) -> None:
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    icon_svg = ICONS_DIR / "icon.svg"

    # 128x128 CWS icon with 16px transparent margin around 96x96 squircle
    cws_html = tmp / "icon-cws.html"
    cws_html.write_text(
        f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>
        html,body{{margin:0;padding:0;width:512px;height:512px;background:transparent;overflow:hidden;}}
        img{{display:block;width:512px;height:512px;}}
        </style></head><body><img src="{data_uri(icon_svg, 'image/svg+xml')}" alt=""></body></html>""",
        encoding="utf-8",
    )
    cws_raw = tmp / "icon-cws-512.png"
    chrome_screenshot(cws_html, cws_raw, 512, 512, scale=1, transparent=True)
    with Image.open(cws_raw) as im:
        im.convert("RGBA").resize((128, 128), Image.Resampling.LANCZOS).save(
            ICONS_DIR / "icon-128.png", format="PNG", optimize=True
        )

    # Tighter-cropped toolbar icons (48, 32, 16)
    tb_svg = tmp / "icon-toolbar.svg"
    tb_svg.write_text(TOOLBAR_ICON_SVG, encoding="utf-8")
    tb_html = tmp / "icon-toolbar.html"
    tb_html.write_text(
        f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>
        html,body{{margin:0;padding:0;width:512px;height:512px;background:transparent;overflow:hidden;}}
        img{{display:block;width:512px;height:512px;}}
        </style></head><body><img src="{data_uri(tb_svg, 'image/svg+xml')}" alt=""></body></html>""",
        encoding="utf-8",
    )
    tb_raw = tmp / "icon-toolbar-512.png"
    chrome_screenshot(tb_html, tb_raw, 512, 512, scale=1, transparent=True)
    with Image.open(tb_raw) as im:
        rgba = im.convert("RGBA")
        for sz in (48, 32, 16):
            rgba.resize((sz, sz), Image.Resampling.LANCZOS).save(
                ICONS_DIR / f"icon-{sz}.png", format="PNG", optimize=True
            )


def render_store_assets(tmp: Path) -> None:
    STORE_DIR.mkdir(parents=True, exist_ok=True)
    popup_html = (ROOT / "popup.html").read_text(encoding="utf-8")
    popup_css = (ROOT / "popup.css").read_text(encoding="utf-8")
    icon_uri = data_uri(ICONS_DIR / "icon-128.png")

    # 1. Capture 3 real popup previews @ 2x
    previews = {
        "light": build_popup_preview_html(
            popup_html,
            popup_css,
            SAMPLE_POSTS,
            dark=False,
            status_text="Updated 2m ago",
            count_text="128 posts",
            highlight_first=True,
        ),
        "dark": build_popup_preview_html(
            popup_html,
            popup_css,
            SAMPLE_POSTS,
            dark=True,
            status_text="Updated 2m ago",
            count_text="128 posts",
            highlight_first=True,
        ),
        "filtered": build_popup_preview_html(
            popup_html,
            popup_css,
            FILTERED_POSTS,
            dark=False,
            status_text="Updated 2m ago",
            search_value="reasoning",
            count_text="5 of 128 posts",
            highlight_first=True,
        ),
    }
    preview_uris = {}
    for name, content in previews.items():
        h_path = tmp / f"preview-{name}.html"
        p_path = tmp / f"preview-{name}.png"
        h_path.write_text(content, encoding="utf-8")
        chrome_screenshot(h_path, p_path, 420, 560, scale=2, transparent=False)
        preview_uris[name] = data_uri(p_path)

    # 2. Screenshot 1 — Dark Editorial Showcase (1280x800)
    s1_html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><style>
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0; width: 1280px; height: 800px; overflow: hidden;
    font-family: "Lato", system-ui, -apple-system, "Segoe UI", sans-serif;
    background: #0a0d16; color: #f8fafc;
    -webkit-font-smoothing: antialiased;
  }}
  .canvas {{
    position: relative; width: 1280px; height: 800px; padding: 66px 70px;
    display: flex; align-items: center; justify-content: space-between;
    background:
      radial-gradient(ellipse 680px 520px at 78% 42%, rgba(99, 102, 241, 0.28), transparent 68%),
      radial-gradient(ellipse 520px 420px at 14% 12%, rgba(124, 58, 237, 0.18), transparent 65%),
      radial-gradient(ellipse 460px 360px at 88% 88%, rgba(56, 189, 248, 0.12), transparent 65%),
      #0a0d16;
  }}
  .grid-overlay {{
    position: absolute; inset: 0; pointer-events: none;
    background-image:
      linear-gradient(rgba(148, 163, 184, 0.05) 1px, transparent 1px),
      linear-gradient(90deg, rgba(148, 163, 184, 0.05) 1px, transparent 1px);
    background-size: 48px 48px;
    mask-image: radial-gradient(ellipse 900px 640px at 50% 50%, #000 35%, transparent 100%);
  }}
  .left {{
    position: relative; z-index: 2; width: 500px;
  }}
  .pill {{
    display: inline-flex; align-items: center; gap: 8px;
    padding: 6px 14px; border-radius: 999px;
    background: rgba(99, 102, 241, 0.14);
    border: 1px solid rgba(129, 140, 248, 0.34);
    color: #c7d2fe; font-size: 12.5px; font-weight: 700; letter-spacing: 0.04em;
    text-transform: uppercase;
  }}
  .pill-dot {{ width: 7px; height: 7px; border-radius: 50%; background: #34d399; box-shadow: 0 0 8px #34d399; }}
  .brand-row {{
    display: flex; align-items: center; gap: 14px; margin-top: 22px;
  }}
  .brand-icon {{ width: 62px; height: 62px; margin-left: -6px; filter: drop-shadow(0 12px 24px rgba(79, 70, 229, 0.42)); }}
  .brand-name {{ font-size: 18px; font-weight: 800; color: #e2e8f0; letter-spacing: -0.01em; }}
  .brand-sub {{ font-size: 13px; color: #94a3b8; margin-top: 2px; }}
  h1 {{
    margin: 26px 0 0; font-size: 52px; font-weight: 900; line-height: 1.07; letter-spacing: -0.03em;
    color: #f8fafc;
  }}
  h1 .grad {{
    background: linear-gradient(95deg, #a5b4fc 0%, #c084fc 55%, #67e8f9 100%);
    -webkit-background-clip: text; background-clip: text; color: transparent;
  }}
  .lead {{
    margin: 20px 0 0; font-size: 18px; line-height: 1.55; color: #cbd5e1; max-width: 470px;
  }}
  .bullets {{
    margin: 30px 0 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 13px;
  }}
  .bullets li {{
    display: flex; align-items: center; gap: 12px; font-size: 15.5px; color: #e2e8f0; font-weight: 600;
  }}
  .check {{
    display: inline-flex; align-items: center; justify-content: center;
    width: 24px; height: 24px; border-radius: 7px; flex-shrink: 0;
    background: rgba(99, 102, 241, 0.22); border: 1px solid rgba(129, 140, 248, 0.35);
    color: #a5b4fc; font-size: 13px; font-weight: 800;
  }}
  .chips {{
    margin-top: 34px; display: flex; flex-wrap: wrap; gap: 8px;
  }}
  .chip {{
    padding: 5px 11px; border-radius: 999px; font-size: 12px; font-weight: 700;
    background: rgba(30, 41, 59, 0.72); border: 1px solid rgba(148, 163, 184, 0.2);
    color: #cbd5e1;
  }}
  .right {{
    position: relative; z-index: 2; width: 615px; height: 640px;
  }}
  .frame {{
    position: absolute; border-radius: 16px; overflow: hidden;
    background: #111622;
  }}
  .frame img {{ display: block; width: 100%; height: auto; }}
  .frame-light {{
    width: 356px; top: 38px; left: 0; transform: rotate(-2.2deg);
    border: 1px solid rgba(255, 255, 255, 0.22);
    box-shadow: 0 32px 70px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.08);
    z-index: 1;
  }}
  .frame-dark {{
    width: 386px; top: 72px; right: 0; transform: rotate(1.2deg);
    border: 1px solid rgba(129, 140, 248, 0.35);
    box-shadow: 0 42px 90px rgba(0, 0, 0, 0.72), 0 0 60px rgba(99, 102, 241, 0.18);
    z-index: 2;
  }}
  .theme-tag {{
    position: absolute; padding: 5px 12px; border-radius: 999px;
    font-size: 11px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase;
    z-index: 4;
  }}
  .tag-light {{ top: 2px; left: 108px; background: #ffffff; color: #0f172a; box-shadow: 0 6px 18px rgba(0,0,0,0.3); }}
  .tag-dark {{ top: 32px; right: 122px; background: #1e293b; color: #e2e8f0; border: 1px solid rgba(129,140,248,0.45); box-shadow: 0 6px 18px rgba(0,0,0,0.4); }}
</style></head>
<body>
  <div class="canvas">
    <div class="grid-overlay"></div>
    <div class="left">
      <div class="pill"><span class="pill-dot"></span>Zero-dependency · Manifest V3</div>
      <div class="brand-row">
        <img class="brand-icon" src="{icon_uri}" alt="">
        <div>
          <div class="brand-name">Frontier AI Feed Reader</div>
          <div class="brand-sub">10 curated AI research labs &amp; writers</div>
        </div>
      </div>
      <h1>Every frontier AI post, <span class="grad">one click away.</span></h1>
      <p class="lead">A fast, minimal RSS &amp; Atom reader built for researchers and engineers. Zero tracking, zero bloat, instant cached loads.</p>
      <ul class="bullets">
        <li><span class="check">✓</span>10 leading AI labs &amp; engineering blogs</li>
        <li><span class="check">✓</span>Automatic light &amp; dark editorial themes</li>
        <li><span class="check">✓</span>Color-coded sources &amp; live title search</li>
        <li><span class="check">✓</span>30-minute local cache with offline fallback</li>
      </ul>
      <div class="chips">
        <span class="chip">Lil'Log</span>
        <span class="chip">Interconnects</span>
        <span class="chip">Ahead of AI</span>
        <span class="chip">Chip Huyen</span>
        <span class="chip">Google DeepMind</span>
        <span class="chip">BAIR</span>
        <span class="chip">+4 more</span>
      </div>
    </div>
    <div class="right">
      <div class="theme-tag tag-light">Light Mode</div>
      <div class="frame frame-light"><img src="{preview_uris['light']}" alt="Light mode popup"></div>
      <div class="theme-tag tag-dark">Dark Mode</div>
      <div class="frame frame-dark"><img src="{preview_uris['dark']}" alt="Dark mode popup"></div>
    </div>
  </div>
</body></html>"""

    # 3. Screenshot 2 — Light Editorial Feature Breakdown (1280x800)
    s2_html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><style>
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0; width: 1280px; height: 800px; overflow: hidden;
    font-family: "Lato", system-ui, -apple-system, "Segoe UI", sans-serif;
    background: #f5f7fc; color: #0f172a;
    -webkit-font-smoothing: antialiased;
  }}
  .canvas {{
    position: relative; width: 1280px; height: 800px; padding: 62px 72px;
    display: flex; align-items: center; justify-content: space-between; gap: 58px;
    background:
      radial-gradient(ellipse 680px 480px at 22% 52%, rgba(99, 102, 241, 0.14), transparent 68%),
      radial-gradient(ellipse 520px 420px at 88% 18%, rgba(124, 58, 237, 0.09), transparent 65%),
      #f5f7fc;
  }}
  .left {{
    position: relative; width: 430px; flex-shrink: 0; display: flex; flex-direction: column; align-items: center;
  }}
  .frame {{
    width: 404px; border-radius: 16px; overflow: hidden;
    background: #ffffff;
    border: 1px solid #dde2ef;
    box-shadow: 0 34px 70px rgba(15, 23, 42, 0.16), 0 8px 20px rgba(79, 70, 229, 0.08);
  }}
  .frame img {{ display: block; width: 100%; height: auto; }}
  .caption {{
    margin-top: 16px; display: inline-flex; align-items: center; gap: 8px;
    padding: 6px 14px; border-radius: 999px; background: #ffffff;
    border: 1px solid #e2e8f0; color: #475569; font-size: 12.5px; font-weight: 700;
    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.05);
  }}
  .kbd {{
    padding: 1px 6px; border-radius: 4px; background: #eef2ff; border: 1px solid #c7d2fe;
    color: #4338ca; font-size: 11px; font-weight: 800;
  }}
  .right {{ flex: 1; min-width: 0; }}
  .eyebrow {{
    display: inline-block; font-size: 12.5px; font-weight: 800; letter-spacing: 0.08em;
    text-transform: uppercase; color: #4f46e5;
  }}
  h1 {{
    margin: 12px 0 0; font-size: 46px; font-weight: 900; line-height: 1.09; letter-spacing: -0.03em;
    color: #0f172a;
  }}
  .lead {{
    margin: 14px 0 30px; font-size: 17px; line-height: 1.52; color: #475569; max-width: 580px;
  }}
  .grid {{
    display: grid; grid-template-columns: 1fr 1fr; gap: 18px;
  }}
  .card {{
    padding: 22px 22px 20px; border-radius: 14px; background: #ffffff;
    border: 1px solid #e2e8f0;
    box-shadow: 0 10px 26px rgba(15, 23, 42, 0.05);
  }}
  .icon-box {{
    width: 38px; height: 38px; border-radius: 10px;
    display: flex; align-items: center; justify-content: center;
    background: #eef2ff; color: #4f46e5; margin-bottom: 13px;
  }}
  .card h3 {{
    margin: 0; font-size: 17px; font-weight: 800; color: #0f172a; letter-spacing: -0.01em;
  }}
  .card p {{
    margin: 7px 0 0; font-size: 13.5px; line-height: 1.5; color: #64748b;
  }}
  .card code {{
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11.5px; padding: 1px 5px; border-radius: 4px;
    background: #f1f5f9; border: 1px solid #e2e8f0; color: #334155;
    white-space: nowrap;
  }}
  .privacy-bar {{
    margin-top: 22px; display: flex; align-items: center; gap: 12px;
    padding: 13px 16px; border-radius: 12px;
    background: linear-gradient(90deg, #eef2ff 0%, #f5f3ff 100%);
    border: 1px solid #ddd6fe; color: #3730a3; font-size: 13.5px; font-weight: 700;
  }}
</style></head>
<body>
  <div class="canvas">
    <div class="left">
      <div class="frame"><img src="{preview_uris['filtered']}" alt="Filtered popup view"></div>
      <div class="caption">Press <span class="kbd">/</span> to search &nbsp;·&nbsp; <span class="kbd">Esc</span> to clear</div>
    </div>
    <div class="right">
      <span class="eyebrow">Thoughtful engineering</span>
      <h1>Built for speed, clarity &amp; zero noise.</h1>
      <p class="lead">Everything you need to stay current on AI research — without algorithms, accounts, or background bloat.</p>
      <div class="grid">
        <div class="card">
          <div class="icon-box">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          </div>
          <h3>Instant Search</h3>
          <p>Live title filtering with keyboard shortcuts (<code style="white-space:nowrap">/</code> and <code>Esc</code>) to find papers and essays in milliseconds.</p>
        </div>
        <div class="card">
          <div class="icon-box" style="background:#f3e8ff;color:#7e22ce;">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M7 12h10m-6 6h2"/></svg>
          </div>
          <h3>Source Filtering</h3>
          <p>Color-coded badges distinguish every lab and writer. Jump to a single source or view all 10 sorted newest first.</p>
        </div>
        <div class="card">
          <div class="icon-box" style="background:#d1fae5;color:#047857;">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1.5" fill="currentColor"/></svg>
          </div>
          <h3>Resilient RSS &amp; Atom</h3>
          <p>Concurrent <code>Promise.allSettled</code> fetching with 10s timeouts, <code>DOMParser</code> parsing, and subtle inline failure warnings.</p>
        </div>
        <div class="card">
          <div class="icon-box" style="background:#fef3c7;color:#b45309;">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>
          </div>
          <h3>OPML Export Included</h3>
          <p>Repository includes <code>frontier-ai.opml</code> so you can also import all 10 feeds into any desktop or mobile RSS reader.</p>
        </div>
      </div>
      <div class="privacy-bar">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 4 5v6c0 5 3.5 9.7 8 11 4.5-1.3 8-6 8-11V5l-8-3Z"/><path d="m9 12 2 2 4-4"/></svg>
        100% private by design — zero analytics, zero external servers, local-only storage.
      </div>
    </div>
  </div>
</body></html>"""

    # 4. Small Promo Tile (440x280)
    small_html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><style>
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0; width: 440px; height: 280px; overflow: hidden;
    font-family: "Lato", system-ui, -apple-system, "Segoe UI", sans-serif;
    background: #0d1020; color: #f8fafc;
    -webkit-font-smoothing: antialiased;
  }}
  .tile {{
    position: relative; width: 440px; height: 280px; padding: 26px 28px;
    display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center;
    background:
      radial-gradient(ellipse 340px 220px at 50% 25%, rgba(99, 102, 241, 0.42), transparent 70%),
      radial-gradient(ellipse 260px 180px at 85% 95%, rgba(124, 58, 237, 0.32), transparent 70%),
      linear-gradient(145deg, #0b0e18 0%, #151933 100%);
  }}
  .ring {{
    position: absolute; inset: 0;
    background-image: radial-gradient(rgba(199, 210, 254, 0.08) 1px, transparent 1px);
    background-size: 20px 20px;
    mask-image: radial-gradient(ellipse 360px 220px at 50% 50%, #000 30%, transparent 100%);
  }}
  .top-bar {{ position: absolute; top: 0; left: 0; right: 0; height: 3px; background: linear-gradient(90deg, #4f46e5, #818cf8, #a855f7); }}
  .icon {{
    position: relative; z-index: 2; width: 78px; height: 78px;
    filter: drop-shadow(0 12px 24px rgba(79, 70, 229, 0.55));
  }}
  h1 {{
    position: relative; z-index: 2; margin: 10px 0 0;
    font-size: 27px; font-weight: 900; letter-spacing: -0.025em; line-height: 1.1; color: #ffffff;
  }}
  p {{
    position: relative; z-index: 2; margin: 8px 0 0;
    font-size: 13.5px; font-weight: 600; color: #cbd5e1; max-width: 340px; line-height: 1.4;
  }}
  .badge {{
    position: relative; z-index: 2; margin-top: 14px;
    display: inline-flex; align-items: center; gap: 6px;
    padding: 4px 12px; border-radius: 999px;
    background: rgba(129, 140, 248, 0.16); border: 1px solid rgba(165, 180, 252, 0.34);
    font-size: 11px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; color: #e0e7ff;
  }}
</style></head>
<body>
  <div class="tile">
    <div class="top-bar"></div>
    <div class="ring"></div>
    <img class="icon" src="{icon_uri}" alt="">
    <h1>Frontier AI Feed Reader</h1>
    <p>10 top AI research labs &amp; blogs in one clean popup</p>
    <div class="badge">Zero-Dependency · RSS &amp; Atom</div>
  </div>
</body></html>"""

    # 5. Marquee Promo Tile / GitHub Hero Banner (1400x560)
    marquee_html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><style>
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0; width: 1400px; height: 560px; overflow: hidden;
    font-family: "Lato", system-ui, -apple-system, "Segoe UI", sans-serif;
    background: #090c16; color: #f8fafc;
    -webkit-font-smoothing: antialiased;
  }}
  .banner {{
    position: relative; width: 1400px; height: 560px; padding: 52px 72px;
    display: flex; align-items: center; justify-content: space-between;
    background:
      radial-gradient(ellipse 720px 520px at 78% 45%, rgba(99, 102, 241, 0.34), transparent 65%),
      radial-gradient(ellipse 520px 440px at 14% 20%, rgba(124, 58, 237, 0.24), transparent 65%),
      radial-gradient(ellipse 460px 360px at 56% 96%, rgba(14, 165, 233, 0.14), transparent 65%),
      #090c16;
  }}
  .grid {{
    position: absolute; inset: 0; pointer-events: none;
    background-image:
      linear-gradient(rgba(148, 163, 184, 0.05) 1px, transparent 1px),
      linear-gradient(90deg, rgba(148, 163, 184, 0.05) 1px, transparent 1px);
    background-size: 44px 44px;
    mask-image: radial-gradient(ellipse 1100px 500px at 50% 50%, #000 35%, transparent 100%);
  }}
  .left {{ position: relative; z-index: 2; width: 640px; }}
  .brand-line {{ display: flex; align-items: center; gap: 14px; }}
  .icon {{ width: 68px; height: 68px; margin-left: -6px; filter: drop-shadow(0 14px 28px rgba(79, 70, 229, 0.5)); }}
  .meta-pill {{
    display: inline-flex; align-items: center; gap: 8px;
    padding: 5px 13px; border-radius: 999px;
    background: rgba(99, 102, 241, 0.16); border: 1px solid rgba(129, 140, 248, 0.36);
    color: #c7d2fe; font-size: 12px; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase;
  }}
  .dot {{ width: 7px; height: 7px; border-radius: 50%; background: #34d399; box-shadow: 0 0 8px #34d399; }}
  h1 {{
    margin: 20px 0 0; font-size: 56px; font-weight: 900; line-height: 1.05; letter-spacing: -0.032em;
    color: #ffffff;
  }}
  h1 span {{
    background: linear-gradient(95deg, #a5b4fc 0%, #c084fc 55%, #67e8f9 100%);
    -webkit-background-clip: text; background-clip: text; color: transparent;
  }}
  p {{
    margin: 16px 0 0; font-size: 19px; line-height: 1.5; color: #cbd5e1; max-width: 560px;
  }}
  .chips {{
    margin-top: 26px; display: flex; flex-wrap: wrap; gap: 8px;
  }}
  .chip {{
    display: inline-flex; align-items: center; gap: 6px;
    padding: 6px 12px; border-radius: 999px;
    background: rgba(17, 22, 34, 0.85); border: 1px solid rgba(148, 163, 184, 0.22);
    font-size: 12px; font-weight: 700; color: #e2e8f0;
  }}
  .chip i {{ width: 6px; height: 6px; border-radius: 50%; display: inline-block; }}
  .right {{
    position: relative; z-index: 2; width: 575px; height: 480px;
  }}
  .frame {{
    position: absolute; border-radius: 14px; overflow: hidden;
  }}
  .frame img {{ display: block; width: 100%; height: auto; }}
  .frame-light {{
    width: 318px; top: 32px; left: 0; transform: rotate(-3deg);
    border: 1px solid rgba(255, 255, 255, 0.24);
    box-shadow: 0 28px 60px rgba(0, 0, 0, 0.55);
    z-index: 1;
  }}
  .frame-dark {{
    width: 344px; top: 22px; right: 0; transform: rotate(1.5deg);
    border: 1px solid rgba(129, 140, 248, 0.4);
    box-shadow: 0 36px 80px rgba(0, 0, 0, 0.72), 0 0 54px rgba(99, 102, 241, 0.22);
    z-index: 2;
  }}
  .bottom-fade {{
    position: absolute; left: 0; right: 0; bottom: 0; height: 44px;
    background: linear-gradient(transparent, rgba(9, 12, 22, 0.75));
    z-index: 3; pointer-events: none;
  }}
</style></head>
<body>
  <div class="banner">
    <div class="grid"></div>
    <div class="left">
      <div class="brand-line">
        <img class="icon" src="{icon_uri}" alt="">
        <div class="meta-pill"><span class="dot"></span>Chrome Extension · Manifest V3 · Zero Dependencies</div>
      </div>
      <h1>Frontier AI <span>Feed Reader</span></h1>
      <p>Instant, private RSS &amp; Atom reader for the 10 AI research labs and technical writers worth following.</p>
      <div class="chips">
        <span class="chip"><i style="background:#c084fc"></i>Lil'Log</span>
        <span class="chip"><i style="background:#38bdf8"></i>Interconnects</span>
        <span class="chip"><i style="background:#818cf8"></i>Ahead of AI</span>
        <span class="chip"><i style="background:#fb7185"></i>Chip Huyen</span>
        <span class="chip"><i style="background:#34d399"></i>Eugene Yan</span>
        <span class="chip"><i style="background:#fbbf24"></i>Simon Willison</span>
        <span class="chip"><i style="background:#60a5fa"></i>BAIR Blog</span>
        <span class="chip"><i style="background:#22d3ee"></i>Google DeepMind</span>
        <span class="chip"><i style="background:#facc15"></i>Hugging Face</span>
        <span class="chip"><i style="background:#f87171"></i>SAIL</span>
      </div>
    </div>
    <div class="right">
      <div class="frame frame-light"><img src="{preview_uris['light']}" alt=""></div>
      <div class="frame frame-dark"><img src="{preview_uris['dark']}" alt=""></div>
    </div>
    <div class="bottom-fade"></div>
  </div>
</body></html>"""

    jobs = [
        ("screenshot-1-showcase", s1_html, 1280, 800),
        ("screenshot-2-filtering", s2_html, 1280, 800),
        ("promo-small-440x280", small_html, 440, 280),
        ("promo-marquee-1400x560", marquee_html, 1400, 560),
    ]
    for stem, markup, w, h in jobs:
        h_path = tmp / f"{stem}.html"
        raw_png = tmp / f"{stem}-raw.png"
        out_png = STORE_DIR / f"{stem}.png"
        h_path.write_text(markup, encoding="utf-8")
        chrome_screenshot(h_path, raw_png, w, h, scale=1, transparent=False)
        save_rgb_png(raw_png, out_png, (w, h))
        print(f"Rendered {out_png.relative_to(ROOT)} ({w}x{h} RGB)")


def main() -> None:
    with tempfile.TemporaryDirectory(prefix="frontier-assets-") as tmpdir:
        tmp = Path(tmpdir)
        render_icons(tmp)
        render_store_assets(tmp)


if __name__ == "__main__":
    main()
