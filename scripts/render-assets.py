#!/usr/bin/env python3
"""Render Chrome Web Store icons (RGBA) and layered-briefing store graphics (RGB) via headless Chrome."""

from __future__ import annotations

import base64
import json
import re
import subprocess
import tempfile
import time
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ICONS_DIR = ROOT / "icons"
STORE_DIR = ROOT / "store-assets"
FONTS_DIR = ROOT / "fonts"
CHROME_BIN = "google-chrome"

TOOLBAR_ICON_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <defs>
    <linearGradient id="bg" x1="4" y1="4" x2="124" y2="124" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1a73e8"/>
      <stop offset="55%" stop-color="#1967d2"/>
      <stop offset="100%" stop-color="#0b57d0"/>
    </linearGradient>
    <radialGradient id="topSpec" cx="28" cy="20" r="88" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#a8c7fa" stop-opacity="0.34"/>
      <stop offset="52%" stop-color="#669df6" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#1a73e8" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="rim" x1="4" y1="4" x2="124" y2="124" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.38"/>
      <stop offset="55%" stop-color="#d3e3fd" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#a8c7fa" stop-opacity="0.24"/>
    </linearGradient>
    <clipPath id="tbClip">
      <rect x="4" y="4" width="120" height="120" rx="28"/>
    </clipPath>
  </defs>
  <rect x="4" y="4" width="120" height="120" rx="28" fill="url(#bg)"/>
  <g clip-path="url(#tbClip)">
    <rect x="4" y="4" width="120" height="120" fill="url(#topSpec)"/>
    <ellipse cx="64" cy="6" rx="68" ry="20" fill="#ffffff" fill-opacity="0.08"/>
  </g>
  <rect x="5" y="5" width="118" height="118" rx="27" fill="none" stroke="url(#rim)" stroke-width="2"/>
  <path d="M33 62.5A32 32 0 0 1 65 94.5" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round"/>
  <path d="M33 35A59.5 59.5 0 0 1 92.5 94.5" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" stroke-opacity="0.96"/>
  <path d="M37 73.5C39 82.6 43.4 87 52.5 89C43.4 91 39 95.4 37 104.5C35 95.4 30.6 91 21.5 89C30.6 87 35 82.6 37 73.5Z" fill="#ffffff"/>
</svg>
"""


def _build_snapshot_items() -> list[dict[str, object]]:
    """Deterministic representative snapshot across all 17 curated sources and 7 layers over 14 days."""
    now_ms = int(time.time() * 1000)
    hour = 3600 * 1000
    day = 24 * hour

    # New baseline is set 4h ago so the first 6 items render with the orange new marker.
    rows = [
        # Recent (new markers, <= 3.5h)
        (
            "Claude Opus 4.5 and Sonnet Updates: Higher Reliability on Long-Horizon Coding",
            "State-of-the-art tool use and repository-scale reasoning with lower latency across multi-turn sessions.",
            "simon-willison",
            "Simon Willison",
            "https://simonwillison.net/",
            35 * 60 * 1000,
        ),
        (
            "Introducing Gemini 2.5 Flash and Pro for Low-Latency Agent Workflows",
            "New frontier model family bringing faster multimodal decoding, structured outputs, and stronger coding evals.",
            "deepmind",
            "Google DeepMind",
            "https://deepmind.google/blog/",
            75 * 60 * 1000,
        ),
        (
            "GPT-5.2 Brings Faster Deep Technical Reasoning to ChatGPT and API",
            "Updated reasoning model now available with stronger multi-step verification and improved instruction adherence.",
            "openai",
            "OpenAI",
            "https://openai.com/news/",
            115 * 60 * 1000,
        ),
        (
            "Mistral Small 3.1: Open-Weight Multimodal Reasoning Under 24B",
            "New open-weight model checkpoint delivers 128k context and rapid single-GPU inference.",
            "mistral",
            "Mistral",
            "https://mistral.ai/news",
            150 * 60 * 1000,
        ),
        (
            "Inference Frontier Raises $180M Series B for Disaggregated KV Clusters",
            "New funding backs multi-gigawatt liquid-cooled inference clusters across North America.",
            "crunchbase",
            "Crunchbase News",
            "https://news.crunchbase.com/",
            185 * 60 * 1000,
        ),
        (
            "Harness Engineering for Reliable Autonomous Code Verification",
            "Designing deterministic sandboxes, replay traces, and verification loops for coding agents.",
            "lillog",
            "Lil'Log",
            "https://lilianweng.github.io/",
            215 * 60 * 1000,
        ),
        # Day 1-3 across layers & sources
        (
            "EmbeddingGemma Now Available in Browser & On-Device SDKs",
            "Compact open embeddings tuned for local semantic retrieval, RAG, and private indexing.",
            "google-ai",
            "Google AI",
            "https://blog.google/technology/ai/",
            1 * day + 2 * hour,
        ),
        (
            "From Prompt to Action: Simulating Embodied Manipulation with LeRobot",
            "Open-source imitation learning pipelines for bimanual control and sim-to-real transfer.",
            "huggingface",
            "Hugging Face",
            "https://huggingface.co/blog/",
            1 * day + 6 * hour,
        ),
        (
            "Modular Inference Containers: Running Disaggregated Prefill at Scale",
            "Decoupling TensorRT-LLM schedulers and FP8 kernels for predictable tail latency.",
            "nvidia",
            "NVIDIA Technical",
            "https://developer.nvidia.com/blog/",
            1 * day + 10 * hour,
        ),
        (
            "Scaling Ads Ranking & Inference Fleets with Adaptive Batching",
            "Combining custom GPU kernels with hierarchical caching across production ML clusters.",
            "meta-ai",
            "Meta Engineering",
            "https://engineering.fb.com/category/ml-applications/",
            2 * day + 3 * hour,
        ),
        (
            "OpenAI Launches Workspace Connectors & Automated Deep Research Mode",
            "Ships structured connectors and scheduled synthesis across engineering teams.",
            "techcrunch-ai",
            "TechCrunch",
            "https://techcrunch.com/category/artificial-intelligence/",
            2 * day + 8 * hour,
        ),
        (
            "Post-Training Recipes: GRPO, Verifiable Rewards, and RLVR Scaling",
            "How reasoning post-training shifts compute budgets from pre-training into verifier rollouts.",
            "interconnects",
            "Interconnects",
            "https://www.interconnects.ai/",
            2 * day + 14 * hour,
        ),
        (
            "Podcast: The State of Long-Horizon Agents & Context Engineering",
            "Interview on multi-agent memory, tool schemas, and real-world evals in production.",
            "latent-space",
            "Latent Space",
            "https://latent.space/",
            3 * day + 2 * hour,
        ),
        (
            "Categories of Inference-Time Compute for Frontier Reasoning Models",
            "Structured walkthrough of test-time search, verifier voting, and self-correction.",
            "ahead-of-ai",
            "Ahead of AI",
            "https://magazine.sebastianraschka.com/",
            3 * day + 9 * hour,
        ),
        # Day 4-8 (shape ridges cleanly across the 14-day terrain)
        (
            "Lessons from Production Evals: Contamination Checks and Grading Rubrics",
            "Why real-world eval suites diverge from static leaderboards once agents ship to users.",
            "eugene-yan",
            "Eugene Yan",
            "https://eugeneyan.com/",
            4 * day + 4 * hour,
        ),
        (
            "Evaluating Tool-Use Guardrails and Security Oversight for Browser Agents",
            "Measuring prompt-injection resilience and sandboxed execution boundaries.",
            "openai",
            "OpenAI",
            "https://openai.com/news/",
            4 * day + 12 * hour,
        ),
        (
            "Fine-Grained Manipulation: Aligning Tactile Robot Policies with Preference",
            "Using preference feedback on contact-rich manipulation tasks for higher grasp success.",
            "bair",
            "BAIR Blog",
            "https://bair.berkeley.edu/blog/",
            5 * day + 5 * hour,
        ),
        (
            "Practical Multimodality: Latency and Token Budgets Across Production Stacks",
            "Comparing OCR grounding, speech pipelines, and video frame sampling in deployment.",
            "chip-huyen",
            "Chip Huyen",
            "https://huyenchip.com/",
            5 * day + 15 * hour,
        ),
        (
            "Nemotron 4.5 Technical Report: Post-Trained Open Checkpoints for Agents",
            "Released open checkpoints optimized for code synthesis and constrained tool schemas.",
            "nvidia",
            "NVIDIA Technical",
            "https://developer.nvidia.com/blog/",
            6 * day + 4 * hour,
        ),
        (
            "Cloud Sovereign Compute Agreements Expand Across European Data Centers",
            "New energy and chip commitments target regional training capacity through 2027.",
            "techcrunch-ai",
            "TechCrunch",
            "https://techcrunch.com/category/artificial-intelligence/",
            6 * day + 14 * hour,
        ),
        (
            "Series A Valuation Climb for Developer Sandboxes and Code Verification",
            "Seed and Series A deals cluster around deterministic execution environments.",
            "crunchbase",
            "Crunchbase News",
            "https://news.crunchbase.com/",
            7 * day + 6 * hour,
        ),
        (
            "Mechanistic Interpretability of Sparse Mixture-of-Experts Routing",
            "Tracking how specialized expert heads compose factual recall and code syntax.",
            "google-ai",
            "Google AI",
            "https://blog.google/technology/ai/",
            8 * day + 3 * hour,
        ),
        # Day 9-13 (earlier peaks on the horizon)
        (
            "Reward Hacking & Calibration in Reinforcement Learning Pipelines",
            "Diagnosing length exploitation and verifier drift during sustained RL runs.",
            "lillog",
            "Lil'Log",
            "https://lilianweng.github.io/",
            9 * day + 4 * hour,
        ),
        (
            "Safety Framework Updates: Red-Teaming Frontier Cyber and Bio Risks",
            "Updated frontier safety threshold evaluations and external audit protocols.",
            "deepmind",
            "Google DeepMind",
            "https://deepmind.google/blog/",
            10 * day + 2 * hour,
        ),
        (
            "Open Weights, Synthetic Curricula, and Distillation Trade-offs in 2026",
            "Comparing downstream task retention when distilling reasoning traces into compact models.",
            "ahead-of-ai",
            "Ahead of AI",
            "https://magazine.sebastianraschka.com/",
            10 * day + 12 * hour,
        ),
        (
            "Cutting Diffusion Video Latency with FP8 Kernels and Sequence Parallelism",
            "Hardware-aware scheduling yields lower per-frame generation cost on clustered GPUs.",
            "nvidia",
            "NVIDIA Technical",
            "https://developer.nvidia.com/blog/",
            11 * day + 5 * hour,
        ),
        (
            "Why Inference Economics Shape Enterprise Model Routing Strategies",
            "Field notes on cascading lightweight classifiers ahead of frontier reasoning calls.",
            "interconnects",
            "Interconnects",
            "https://www.interconnects.ai/",
            12 * day + 4 * hour,
        ),
        (
            "Export Controls, Frontier Safeguards, and Federal Compliance Standards",
            "Analysis of new evaluation reporting rules and domestic compute safety reviews.",
            "simon-willison",
            "Simon Willison",
            "https://simonwillison.net/",
            12 * day + 14 * hour,
        ),
        (
            "Self-Improving Sim-to-Real Policies via Automated Curriculum Design",
            "Agents autonomously propose harder manipulation tasks as simulator competency grows.",
            "bair",
            "BAIR Blog",
            "https://bair.berkeley.edu/blog/",
            13 * day + 3 * hour,
        ),
    ]

    items = [
        {
            "title": title,
            "excerpt": excerpt,
            "sourceId": source_id,
            "sourceName": source_name,
            "link": link,
            "timestamp": now_ms - age_ms,
        }
        for title, excerpt, source_id, source_name, link, age_ms in rows
    ]
    items.sort(key=lambda it: it["timestamp"], reverse=True)
    return items


def chrome_screenshot(
    html_path: Path,
    out_path: Path,
    width: int,
    height: int,
    scale: int = 1,
    transparent: bool = False,
    virtual_time_ms: int = 2500,
) -> None:
    cmd = [
        CHROME_BIN,
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--hide-scrollbars",
        f"--virtual-time-budget={virtual_time_ms}",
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


def _inline_theme_css() -> str:
    """Read theme.css and embed fonts/mona-sans.woff2 as a data URI so temp HTML renders cleanly."""
    theme_css = (ROOT / "theme.css").read_text(encoding="utf-8")
    font_uri = data_uri(FONTS_DIR / "mona-sans.woff2", "font/woff2")
    return theme_css.replace('url("fonts/mona-sans.woff2")', f'url("{font_uri}")')


def build_surface_preview_html(
    html_name: str,
    css_name: str,
    script_names: list[str],
    snapshot: dict[str, object],
    *,
    dark: bool = False,
    extra_css: str = "",
) -> str:
    """Bundle a real extension HTML surface + styles + scripts with an in-memory chrome shim."""
    h = (ROOT / html_name).read_text(encoding="utf-8")
    theme_css = _inline_theme_css()
    surface_css = (ROOT / css_name).read_text(encoding="utf-8")
    theme_mode = "dark" if dark else "light"
    visit_ts = int(snapshot["timestamp"]) - 4 * 3600 * 1000

    shim = (
        "<script>(() => {\n"
        f"  const SNAP = {json.dumps(snapshot)};\n"
        f"  const VISIT_TS = {visit_ts};\n"
        f"  document.documentElement.dataset.theme = {json.dumps(theme_mode)};\n"
        "  try {\n"
        f"    localStorage.setItem('frontierTheme', {json.dumps(theme_mode)});\n"
        "    localStorage.setItem('frontierIntro', new Date().toDateString());\n"
        "    localStorage.setItem('frontierVisit', JSON.stringify({ since: VISIT_TS, last: VISIT_TS }));\n"
        "    localStorage.setItem('frontierRange', '7');\n"
        "  } catch {}\n"
        "  window.chrome = {\n"
        "    storage: {\n"
        "      local: {\n"
        "        get: async () => ({ frontierAiFeedCache: SNAP }),\n"
        "        set: async () => {},\n"
        "      },\n"
        "      onChanged: { addListener: () => {} },\n"
        "    },\n"
        "    search: { query: () => {} },\n"
        "  };\n"
        "})();</script>"
    )

    h = re.sub(r'<link rel="icon"[^>]*>', "", h)
    h = re.sub(
        r'<link rel="stylesheet" href="theme\.css">',
        lambda _: f"<style>{theme_css}\n:root {{ color-scheme: {theme_mode}; }}\n</style>",
        h,
    )
    h = re.sub(
        rf'<link rel="stylesheet" href="{re.escape(css_name)}">',
        lambda _: f"<style>{surface_css}\n{extra_css}</style>",
        h,
    )

    first = True
    for s_name in script_names:
        js_code = (ROOT / s_name).read_text(encoding="utf-8")
        prefix = shim + "\n" if first else ""
        first = False
        h = re.sub(
            rf'<script src="{re.escape(s_name)}" defer></script>',
            lambda _m, p=prefix, code=js_code: f"{p}<script>{code}</script>",
            h,
        )
    return h


def save_rgb_png(src: Path, dst: Path, size: tuple[int, int]) -> None:
    with Image.open(src) as img:
        if img.mode in ("RGBA", "LA", "P"):
            rgba = img.convert("RGBA")
            bg = Image.new("RGB", rgba.size, (7, 7, 7))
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
    chrome_screenshot(cws_html, cws_raw, 512, 512, scale=1, transparent=True, virtual_time_ms=500)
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
    chrome_screenshot(tb_html, tb_raw, 512, 512, scale=1, transparent=True, virtual_time_ms=500)
    with Image.open(tb_raw) as im:
        rgba = im.convert("RGBA")
        for sz in (48, 32, 16):
            rgba.resize((sz, sz), Image.Resampling.LANCZOS).save(
                ICONS_DIR / f"icon-{sz}.png", format="PNG", optimize=True
            )
    print("Rendered icons/icon-{16,32,48,128}.png (RGBA, Google Blue Material 3)")


def render_store_assets(tmp: Path) -> None:
    STORE_DIR.mkdir(parents=True, exist_ok=True)
    icon_uri = data_uri(ICONS_DIR / "icon-128.png")
    font_uri = data_uri(FONTS_DIR / "mona-sans.woff2", "font/woff2")
    items = _build_snapshot_items()
    snapshot = {
        "timestamp": int(time.time() * 1000) - 2 * 60 * 1000,
        "items": items,
        "failedFeeds": [],
    }

    # 1. Capture real extension UI surfaces @ 2x
    captures = [
        (
            "newtab-desk-dark",
            "newtab.html",
            "newtab.css",
            ["feeds.js", "ui.js", "terrain.js", "newtab.js"],
            1280,
            800,
            True,
            ".desk { height: 800px; min-height: 800px; } .desk-main { padding-top: 68px; }",
        ),
        (
            "newtab-briefing-light",
            "newtab.html",
            "newtab.css",
            ["feeds.js", "ui.js", "terrain.js", "newtab.js"],
            1280,
            800,
            False,
            "#desk { display: none; } .boxes { margin-top: 22px; }",
        ),
        (
            "sidepanel-dark",
            "sidepanel.html",
            "panel.css",
            ["feeds.js", "ui.js", "panel.js"],
            390,
            680,
            True,
            "",
        ),
        (
            "sidepanel-light",
            "sidepanel.html",
            "panel.css",
            ["feeds.js", "ui.js", "panel.js"],
            390,
            680,
            False,
            "",
        ),
    ]
    preview_uris: dict[str, str] = {}
    for name, h_name, c_name, scripts, w, h, dark, extra_css in captures:
        content = build_surface_preview_html(
            h_name, c_name, scripts, snapshot, dark=dark, extra_css=extra_css
        )
        h_path = tmp / f"{name}.html"
        p_path = tmp / f"{name}.png"
        h_path.write_text(content, encoding="utf-8")
        chrome_screenshot(h_path, p_path, w, h, scale=2, transparent=False, virtual_time_ms=2600)
        preview_uris[name] = data_uri(p_path)

    font_face = f"""
      @font-face {{
        font-family: "Mona Sans";
        src: url("{font_uri}") format("woff2");
        font-weight: 200 900;
        font-stretch: 75% 125%;
      }}
    """

    # 2. Screenshot 1 — New Tab Desk + Layered Briefing (1280x800 RGB)
    s1_html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><style>
  {font_face}
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0; width: 1280px; height: 800px; overflow: hidden;
    font-family: "Mona Sans", system-ui, sans-serif;
    background: #070707; color: #f5f5f3;
    -webkit-font-smoothing: antialiased;
  }}
  .canvas {{
    position: relative; width: 1280px; height: 800px; padding: 48px 54px;
    display: flex; align-items: center; justify-content: space-between;
    background: #070707;
  }}
  .left {{
    position: relative; z-index: 3; width: 416px; flex-shrink: 0;
  }}
  .kicker {{
    display: inline-flex; align-items: center; gap: 8px;
    padding: 5px 11px; border: 1px solid #262626; background: #111111;
    color: #9a9a97; font-size: 11px; font-weight: 600; letter-spacing: 0.06em;
    text-transform: uppercase;
  }}
  .dot {{ width: 6px; height: 6px; border-radius: 50%; background: #ff6a2b; }}
  .brand {{
    display: flex; align-items: center; gap: 12px; margin-top: 22px;
  }}
  .brand img {{ width: 48px; height: 48px; }}
  .brand-word {{
    font-size: 19px; font-weight: 800; font-stretch: 125%; letter-spacing: -0.03em; color: #f5f5f3;
  }}
  .brand-sub {{ font-size: 12.5px; color: #9a9a97; margin-top: 2px; }}
  h1 {{
    margin: 26px 0 0; font-size: 46px; font-weight: 720; font-stretch: 75%;
    line-height: 0.98; letter-spacing: -0.025em; color: #f5f5f3;
  }}
  h1 span {{ color: #ff6a2b; }}
  .lead {{
    margin: 18px 0 0; font-size: 15px; line-height: 1.54; color: #9a9a97; max-width: 39ch;
  }}
  .plates {{
    margin-top: 28px; border-top: 1px solid #262626; border-left: 1px solid #262626;
    display: grid; grid-template-columns: 1fr 1fr;
  }}
  .plate {{
    padding: 13px 14px; border-right: 1px solid #262626; border-bottom: 1px solid #262626;
    background: #111111;
  }}
  .plate strong {{
    display: block; font-size: 22px; font-weight: 700; font-stretch: 75%;
    line-height: 1; color: #f5f5f3; font-variant-numeric: tabular-nums;
  }}
  .plate span {{
    display: block; margin-top: 5px; font-size: 12px; color: #9a9a97;
  }}
  .right {{
    position: relative; width: 730px; height: 704px; flex-shrink: 0;
  }}
  .frame-win {{
    position: absolute; background: #111111; border: 1px solid #262626; overflow: hidden;
  }}
  .frame-head {{
    height: 28px; padding: 0 12px; display: flex; align-items: center; justify-content: space-between;
    font-size: 11px; font-weight: 560; border-bottom: 1px solid #262626;
    background: #0c0c0c; color: #9a9a97;
  }}
  .frame-head.light {{
    background: #f7f7f6; color: #5f5f5c; border-bottom: 1px solid #d9d9d6;
  }}
  .frame-win img {{ display: block; width: 100%; height: auto; }}
  .win-desk {{ width: 616px; top: 8px; left: 0; z-index: 1; }}
  .win-brief {{
    width: 604px; bottom: 8px; right: 0; z-index: 2;
    background: #f7f7f6; border: 1px solid #0c0c0c;
  }}
</style></head>
<body>
  <div class="canvas">
    <div class="left">
      <div class="kicker"><span class="dot"></span>Manifest V3 · Local Reader</div>
      <div class="brand">
        <img src="{icon_uri}" alt="">
        <div>
          <div class="brand-word">Frontier</div>
          <div class="brand-sub">17 curated sources · 7 layers</div>
        </div>
      </div>
      <h1>See what changed,<br><span>sorted by layer.</span></h1>
      <p class="lead">Open a new tab on a calm desk: web search, clock, and a 14-day horizon drawn from the news. Scroll once for today&rsquo;s lead story and seven layer plates.</p>
      <div class="plates">
        <div class="plate"><strong>17</strong><span>Curated AI feeds</span></div>
        <div class="plate"><strong>7</strong><span>Editorial layers</span></div>
        <div class="plate"><strong>9</strong><span>Topic filters</span></div>
        <div class="plate"><strong>0</strong><span>Trackers or accounts</span></div>
      </div>
    </div>
    <div class="right">
      <div class="frame-win win-desk">
        <div class="frame-head"><span>New Tab &mdash; Desk &amp; Horizon</span><span>Dark</span></div>
        <img src="{preview_uris['newtab-desk-dark']}" alt="New Tab Desk Dark">
      </div>
      <div class="frame-win win-brief">
        <div class="frame-head light"><span>Layered Briefing &mdash; One Scroll Below</span><span>Light</span></div>
        <img src="{preview_uris['newtab-briefing-light']}" alt="New Tab Briefing Light">
      </div>
    </div>
  </div>
</body></html>"""

    # 3. Screenshot 2 — Side Panel + Layered Architecture (1280x800 RGB)
    s2_html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><style>
  {font_face}
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0; width: 1280px; height: 800px; overflow: hidden;
    font-family: "Mona Sans", system-ui, sans-serif;
    background: #f7f7f6; color: #0c0c0c;
    -webkit-font-smoothing: antialiased;
  }}
  .canvas {{
    width: 1280px; height: 800px; padding: 48px 54px;
    display: flex; align-items: center; justify-content: space-between; gap: 48px;
    background: #f7f7f6;
  }}
  .left {{
    position: relative; width: 576px; height: 704px; flex-shrink: 0;
  }}
  .panel-win {{
    position: absolute; background: #111111; border: 1px solid #0c0c0c; overflow: hidden;
  }}
  .panel-head {{
    height: 28px; padding: 0 12px; display: flex; align-items: center; justify-content: space-between;
    font-size: 11px; font-weight: 560; background: #0c0c0c; color: #9a9a97;
    border-bottom: 1px solid #262626;
  }}
  .panel-head.light {{
    background: #ffffff; color: #5f5f5c; border-bottom: 1px solid #d9d9d6;
  }}
  .panel-win img {{ display: block; width: 100%; height: auto; }}
  .p-dark {{ width: 326px; top: 10px; left: 0; z-index: 1; }}
  .p-light {{
    width: 326px; bottom: 10px; right: 0; z-index: 2;
    background: #ffffff; border: 1px solid #0c0c0c;
  }}
  .right {{
    flex: 1; min-width: 0;
  }}
  .eyebrow {{
    display: inline-block; padding: 4px 10px; border: 1px solid #0c0c0c;
    font-size: 11px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase;
    color: #0c0c0c; background: #ffffff;
  }}
  h1 {{
    margin: 20px 0 0; font-size: 46px; font-weight: 720; font-stretch: 75%;
    line-height: 0.98; letter-spacing: -0.025em; color: #0c0c0c;
  }}
  .lead {{
    margin: 16px 0 26px; font-size: 15px; line-height: 1.54; color: #5f5f5c; max-width: 44ch;
  }}
  .grid {{
    display: grid; grid-template-columns: 1fr 1fr;
    border-top: 1px solid #d9d9d6; border-left: 1px solid #d9d9d6;
  }}
  .card {{
    padding: 20px; background: #ffffff;
    border-right: 1px solid #d9d9d6; border-bottom: 1px solid #d9d9d6;
  }}
  .card-tag {{
    font-size: 11px; font-weight: 620; text-transform: uppercase; letter-spacing: 0.06em;
    color: #d43a00; margin-bottom: 8px;
  }}
  .card h3 {{
    margin: 0; font-size: 17px; font-weight: 680; letter-spacing: -0.015em; color: #0c0c0c;
  }}
  .card p {{
    margin: 6px 0 0; font-size: 13px; line-height: 1.5; color: #5f5f5c;
  }}
  .privacy-bar {{
    margin-top: 20px; padding: 12px 16px; background: #0c0c0c; color: #f5f5f3;
    font-size: 13px; font-weight: 560; display: flex; justify-content: space-between;
  }}
  .privacy-bar span {{ color: #ff6a2b; }}
</style></head>
<body>
  <div class="canvas">
    <div class="left">
      <div class="panel-win p-dark">
        <div class="panel-head"><span>Side Panel &middot; Dark</span><span>30m cache</span></div>
        <img src="{preview_uris['sidepanel-dark']}" alt="Side Panel Dark">
      </div>
      <div class="panel-win p-light">
        <div class="panel-head light"><span>Side Panel &middot; Light</span><span>Press / to find</span></div>
        <img src="{preview_uris['sidepanel-light']}" alt="Side Panel Light">
      </div>
    </div>
    <div class="right">
      <span class="eyebrow">Every Surface Synced</span>
      <h1>Speed, clarity &amp; zero noise.</h1>
      <p class="lead">Read across Chrome&rsquo;s full New Tab briefing or the persistent Side Panel, synchronized offline.</p>
      <div class="grid">
        <div class="card">
          <div class="card-tag">Hierarchy</div>
          <h3>7 Layers &amp; 9 Topics</h3>
          <p>Models, Features, Funding &amp; Companies, Research, Infrastructure, Safety &amp; Policy, and Perspectives.</p>
        </div>
        <div class="card">
          <div class="card-tag">Coverage</div>
          <h3>17 Official &amp; Lab Feeds</h3>
          <p>Concurrent RSS 2.0 and Atom fetching with per-feed timeouts and duplicate headline merging.</p>
        </div>
        <div class="card">
          <div class="card-tag">Navigation</div>
          <h3>Keyboard-First Desk</h3>
          <p>Type to filter titles inline, press Enter to search with your default engine, or step stories with j/k.</p>
        </div>
        <div class="card">
          <div class="card-tag">Portability</div>
          <h3>OPML &amp; Local Engine</h3>
          <p>Pure client-side classification with zero dependencies and an exportable OPML reading list.</p>
        </div>
      </div>
      <div class="privacy-bar">
        <b>Zero dependencies &middot; Zero accounts &middot; Zero telemetry</b>
        <span>100% on-device</span>
      </div>
    </div>
  </div>
</body></html>"""

    # 4. Small Promo Tile (440x280 RGB)
    small_html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><style>
  {font_face}
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0; width: 440px; height: 280px; overflow: hidden;
    font-family: "Mona Sans", system-ui, sans-serif;
    background: #070707; color: #f5f5f3;
    -webkit-font-smoothing: antialiased;
  }}
  .tile {{
    width: 440px; height: 280px; padding: 26px 28px;
    display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center;
    background: #070707; border: 1px solid #262626;
  }}
  .icon {{ width: 64px; height: 64px; }}
  h1 {{
    margin: 14px 0 0; font-size: 25px; font-weight: 720; font-stretch: 85%;
    letter-spacing: -0.02em; line-height: 1.1; color: #f5f5f3;
  }}
  p {{
    margin: 8px 0 0; font-size: 13px; color: #9a9a97; line-height: 1.45;
  }}
  .tag {{
    margin-top: 16px; display: inline-flex; align-items: center; gap: 7px;
    padding: 4px 11px; border: 1px solid #262626; background: #111111;
    font-size: 10.5px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: #f5f5f3;
  }}
  .dot {{ width: 5.5px; height: 5.5px; border-radius: 50%; background: #ff6a2b; }}
</style></head>
<body>
  <div class="tile">
    <img class="icon" src="{icon_uri}" alt="">
    <h1>Frontier AI Feed Reader</h1>
    <p>17 AI feeds &middot; 7 editorial layers<br>New Tab desk &amp; Chrome Side Panel</p>
    <div class="tag"><span class="dot"></span>Zero-Dependency &middot; Manifest V3</div>
  </div>
</body></html>"""

    # 5. Marquee Promo Tile / GitHub Hero Banner (1400x560 RGB)
    marquee_html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><style>
  {font_face}
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0; width: 1400px; height: 560px; overflow: hidden;
    font-family: "Mona Sans", system-ui, sans-serif;
    background: #070707; color: #f5f5f3;
    -webkit-font-smoothing: antialiased;
  }}
  .banner {{
    width: 1400px; height: 560px; padding: 44px 60px;
    display: flex; align-items: center; justify-content: space-between; gap: 44px;
    background: #070707;
  }}
  .left {{ width: 610px; flex-shrink: 0; }}
  .brand-line {{ display: flex; align-items: center; gap: 14px; }}
  .icon {{ width: 56px; height: 56px; }}
  .meta-pill {{
    display: inline-flex; align-items: center; gap: 8px;
    padding: 5px 12px; border: 1px solid #262626; background: #111111;
    color: #9a9a97; font-size: 11px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase;
  }}
  .dot {{ width: 6px; height: 6px; border-radius: 50%; background: #ff6a2b; }}
  h1 {{
    margin: 20px 0 0; font-size: 56px; font-weight: 720; font-stretch: 75%;
    line-height: 0.98; letter-spacing: -0.025em; color: #f5f5f3;
  }}
  h1 span {{ color: #ff6a2b; }}
  p {{
    margin: 15px 0 0; font-size: 17px; line-height: 1.5; color: #9a9a97; max-width: 48ch;
  }}
  .layers {{
    margin-top: 24px; display: flex; flex-wrap: wrap; gap: 6px;
  }}
  .layer-chip {{
    padding: 5px 11px; background: #111111; border: 1px solid #262626;
    font-size: 12px; font-weight: 560; color: #f5f5f3;
  }}
  .right {{
    position: relative; width: 626px; height: 472px; flex-shrink: 0;
  }}
  .win {{
    position: absolute; background: #111111; border: 1px solid #262626; overflow: hidden;
  }}
  .win img {{ display: block; width: 100%; height: auto; }}
  .win-nt {{ width: 520px; top: 18px; left: 0; z-index: 1; }}
  .win-bar {{
    height: 26px; padding: 0 11px; display: flex; align-items: center; justify-content: space-between;
    background: #0c0c0c; border-bottom: 1px solid #262626; font-size: 10.5px; color: #9a9a97;
  }}
  .win-sp {{
    width: 224px; bottom: 0; right: 0; z-index: 2;
    background: #ffffff; border: 1px solid #f5f5f3;
  }}
</style></head>
<body>
  <div class="banner">
    <div class="left">
      <div class="brand-line">
        <img class="icon" src="{icon_uri}" alt="">
        <div class="meta-pill"><span class="dot"></span>Chrome Extension &middot; MV3 &middot; Zero Dependencies</div>
      </div>
      <h1>Frontier AI <span>Feed Reader</span></h1>
      <p>17 AI labs &amp; engineering blogs, structured into seven layers across a quiet New Tab desk and persistent Side Panel.</p>
      <div class="layers">
        <span class="layer-chip">Models</span>
        <span class="layer-chip">Features</span>
        <span class="layer-chip">Funding &amp; Companies</span>
        <span class="layer-chip">Research</span>
        <span class="layer-chip">Infrastructure</span>
        <span class="layer-chip">Safety &amp; Policy</span>
        <span class="layer-chip">Perspectives</span>
      </div>
    </div>
    <div class="right">
      <div class="win win-nt">
        <div class="win-bar"><span>New Tab &mdash; Horizon &amp; Briefing</span><span>Dark</span></div>
        <img src="{preview_uris['newtab-desk-dark']}" alt="New Tab Desk">
      </div>
      <div class="win win-sp">
        <img src="{preview_uris['sidepanel-light']}" alt="Side Panel">
      </div>
    </div>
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
        chrome_screenshot(h_path, raw_png, w, h, scale=1, transparent=False, virtual_time_ms=1000)
        save_rgb_png(raw_png, out_png, (w, h))
        print(f"Rendered {out_png.relative_to(ROOT)} ({w}x{h} RGB)")


def main() -> None:
    with tempfile.TemporaryDirectory(prefix="frontier-assets-") as tmpdir:
        tmp = Path(tmpdir)
        render_icons(tmp)
        render_store_assets(tmp)


if __name__ == "__main__":
    main()
