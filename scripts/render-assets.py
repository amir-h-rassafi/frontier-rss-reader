#!/usr/bin/env python3
"""Render Chrome Refresh 2023 PNG icons and store assets from the real extension UI via headless Chrome."""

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
    """Deterministic representative snapshot across all 14 curated sources and 9 categories."""
    now_ms = int(time.time() * 1000)
    hour = 3600 * 1000
    day = 24 * hour

    # (title, excerpt, sourceId, sourceName, url, age_ms)
    rows = [
        # Major Releases & Labs
        (
            "Introducing GPT-5.2 for Deep Technical Reasoning & Coding",
            "Updated reasoning model with stronger multi-step tool use, lower latency, and expanded context reliability.",
            "openai",
            "OpenAI",
            "https://openai.com/news/",
            2 * hour,
        ),
        (
            "Introducing EmbeddingGemma for Biomedical & Scientific Search",
            "Compact open-weight embedding models tuned for clinical literature, retrieval pipelines, and on-device RAG.",
            "google-ai",
            "Google AI",
            "https://blog.google/technology/ai/",
            5 * hour,
        ),
        (
            "Claude Sonnet & Opus Updates: Safer Autonomous Coding Sessions",
            "Field notes on long-horizon coding reliability, tool sandboxing, and tighter instruction adherence.",
            "simon-willison",
            "Simon Willison",
            "https://simonwillison.net/",
            9 * hour,
        ),
        (
            "Gemini 2.5 Flash & Pro: Lower-Latency Reasoning at Scale",
            "Major release bringing improved structured outputs, faster multimodal decoding, and stronger code evals.",
            "deepmind",
            "Google DeepMind",
            "https://deepmind.google/blog/",
            1 * day + 2 * hour,
        ),
        (
            "Open-Weight Nemotron Family Update: Data Center to Desktop",
            "New post-trained open models engineered for high throughput inference and specialized agentic workflows.",
            "nvidia",
            "NVIDIA Technical",
            "https://developer.nvidia.com/blog/",
            2 * day,
        ),
        (
            "Launching Long-Horizon Reasoning Benchmarks for Open Models",
            "How open-weight model releases compare on verifiable coding, math, and multi-turn research tasks.",
            "interconnects",
            "Interconnects",
            "https://www.interconnects.ai/",
            3 * day,
        ),
        # Agent Harnesses
        (
            "Harness Engineering for Reliable Multi-Step Coding Agents",
            "Designing deterministic sandboxes, verification loops, and context compaction around tool-using agents.",
            "lillog",
            "Lil'Log",
            "https://lilianweng.github.io/",
            4 * hour,
        ),
        (
            "From Prompt to Action: Agentic Control in Isaac Sim & Jetson",
            "Connecting language-guided MCP tool interfaces to simulated robot controllers with closed-loop retries.",
            "huggingface",
            "Hugging Face",
            "https://huggingface.co/blog/",
            14 * hour,
        ),
        (
            "Building News & Research Agents with MCP and Local Tool Calling",
            "Practical architecture notes on lightweight agent harnesses, structured tool schemas, and replay traces.",
            "eugene-yan",
            "Eugene Yan",
            "https://eugeneyan.com/",
            2 * day + 5 * hour,
        ),
        (
            "Components of a Modern Local Coding Agent Harness",
            "Breaking down context retrieval, diff application, shell sandboxing, and automated test-repair loops.",
            "ahead-of-ai",
            "Ahead of AI",
            "https://magazine.sebastianraschka.com/",
            4 * day,
        ),
        (
            "Scaling Ads Inference Fleet Optimization with AI Agents",
            "Combining domain heuristics with autonomous agent orchestration to tune production serving clusters.",
            "meta-ai",
            "Meta Engineering",
            "https://engineering.fb.com/category/ml-applications/",
            5 * day,
        ),
        (
            "Evaluating Tool-Use Harnesses Across Production Workloads",
            "Why harness design often explains larger accuracy swings than swapping the underlying foundation model.",
            "chip-huyen",
            "Chip Huyen",
            "https://huyenchip.com/",
            8 * day,
        ),
        # Robotics
        (
            "Gemini Robotics Accelerates Real-World General Dexterity",
            "Vision-language-action policies generalizing across unseen objects and bimanual manipulation tasks.",
            "deepmind",
            "Google DeepMind",
            "https://deepmind.google/blog/",
            1 * day + 8 * hour,
        ),
        (
            "Fine-Grained Manipulation: Aligning Robot Policies with Preference",
            "Using human feedback on subtle contact-rich tasks to improve sim-to-real transfer and grasping.",
            "bair",
            "BAIR Blog",
            "https://bair.berkeley.edu/blog/",
            3 * day + 4 * hour,
        ),
        (
            "Deploying Open Manipulation Policies on an 8 GB Jetson Edge Arm",
            "Quantized VLA checkpoints running real-time closed-loop control from simulation-learned skills.",
            "huggingface",
            "Hugging Face",
            "https://huggingface.co/blog/",
            6 * day,
        ),
        (
            "Genie World Models for Interactive Simulation & Locomotion",
            "High-framerate controllable environments for training embodied agents before hardware deployment.",
            "deepmind",
            "Google DeepMind",
            "https://deepmind.google/blog/",
            11 * day,
        ),
        # Self-Improvement & RL
        (
            "Reward Hacking in Reinforcement Learning for Reasoning Models",
            "Diagnosing verifier shortcuts, length drift, and calibration strategies during large-scale RLVR runs.",
            "lillog",
            "Lil'Log",
            "https://lilianweng.github.io/",
            1 * day + 14 * hour,
        ),
        (
            "Post-Training Recipes: GRPO, Verifiable Rewards & Test-Time Scaling",
            "Comparing policy optimization trade-offs across open reasoning checkpoints and synthetic curricula.",
            "interconnects",
            "Interconnects",
            "https://www.interconnects.ai/",
            4 * day + 6 * hour,
        ),
        (
            "Continual Self-Improvement from Inference-Time Compute",
            "Turning verified rollout traces into higher-signal post-training data with minimal human labeling.",
            "bair",
            "BAIR Blog",
            "https://bair.berkeley.edu/blog/",
            9 * day,
        ),
        (
            "Categories of Inference-Time Scaling for Improved LLM Reasoning",
            "A structured taxonomy spanning self-consistency, verifier search, and iterative refinement loops.",
            "ahead-of-ai",
            "Ahead of AI",
            "https://magazine.sebastianraschka.com/",
            14 * day,
        ),
        # LLM Knowledge
        (
            "Scaling Laws & Long-Context Memory Architectures Revisited",
            "Empirical trade-offs between sparse MoE capacity, context engineering, and retrieval-augmented memory.",
            "lillog",
            "Lil'Log",
            "https://lilianweng.github.io/",
            7 * day,
        ),
        (
            "Meta Long Memory Search Modeling for Extended History Context",
            "Efficiently encoding long user sequences with structured retrieval and hybrid attention layers.",
            "meta-ai",
            "Meta Engineering",
            "https://engineering.fb.com/category/ml-applications/",
            12 * day,
        ),
        # Inference & Systems
        (
            "Modular Inference Serving: Run Any Engine in Its Own Container",
            "Decoupling KV-cache routing, speculative decoding, and GPU schedulers for predictable low latency.",
            "nvidia",
            "NVIDIA Technical",
            "https://developer.nvidia.com/blog/",
            2 * day + 10 * hour,
        ),
        (
            "Structured Outputs, Prompt Caching & Latency in LLM Systems",
            "Production measurements comparing quantization, batching, and prefix cache hit rates.",
            "eugene-yan",
            "Eugene Yan",
            "https://eugeneyan.com/",
            10 * day,
        ),
        # Evals & Safety
        (
            "Lessons from 12 Production Evals: Where Benchmarks Break",
            "Designing task-specific rubrics, contamination checks, and reliable LLM-as-a-judge grading pipelines.",
            "eugene-yan",
            "Eugene Yan",
            "https://eugeneyan.com/",
            3 * day + 12 * hour,
        ),
        (
            "Real-Time Security Oversight & Prompt Injection Defenses",
            "Evaluating runtime guardrails and red-teaming suites for browser-using autonomous agents.",
            "openai",
            "OpenAI",
            "https://openai.com/news/",
            6 * day + 5 * hour,
        ),
        (
            "Efficient Attention Kernels for Scientific & Safety Modeling",
            "Memory-efficient sequence modeling techniques enabling reproducible open academic evaluations.",
            "sail",
            "SAIL",
            "https://ai.stanford.edu/blog/",
            16 * day,
        ),
        # Multimodal & Vision
        (
            "Cut Diffusion Model Video Latency with TensorRT Quantization",
            "Fusing attention blocks and FP8 kernels to accelerate high-resolution video generation pipelines.",
            "nvidia",
            "NVIDIA Technical",
            "https://developer.nvidia.com/blog/",
            4 * day + 2 * hour,
        ),
        (
            "Practical Multimodality: Vision-Language Models in Production",
            "Comparing VLM token budgets, OCR grounding, and audio-speech latency across real applications.",
            "chip-huyen",
            "Chip Huyen",
            "https://huyenchip.com/",
            15 * day,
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


def build_surface_preview_html(
    html_name: str,
    css_name: str,
    js_name: str,
    snapshot: dict[str, object],
    *,
    dark: bool = False,
    default_view: str | None = None,
    extra_css: str = "",
) -> str:
    """Bundle the real extension HTML/CSS/JS with an in-memory chrome.storage.local shim."""
    h = (ROOT / html_name).read_text(encoding="utf-8")
    css = (ROOT / css_name).read_text(encoding="utf-8")
    feeds_js = (ROOT / "feeds.js").read_text(encoding="utf-8")
    js = (ROOT / js_name).read_text(encoding="utf-8")

    theme_css = extract_dark_rules(css) + "\nhtml { color-scheme: dark; }\n" if dark else "\nhtml { color-scheme: light; }\n"
    view_line = f"try {{ localStorage.setItem('frontierAiNewTabView', {json.dumps(default_view)}); }} catch {{}}" if default_view else ""

    shim = (
        "<script>(() => {\n"
        f"  const SNAP = {json.dumps(snapshot)};\n"
        f"  {view_line}\n"
        "  window.chrome = {\n"
        "    storage: {\n"
        "      local: {\n"
        "        get: async () => ({ frontierAiFeedCache: SNAP }),\n"
        "        set: async () => {},\n"
        "      },\n"
        "      onChanged: { addListener: () => {} },\n"
        "    },\n"
        "    sidePanel: { open: async () => {} },\n"
        "    search: { query: () => {} },\n"
        "    windows: { getCurrent: async () => ({ id: 1 }) },\n"
        "  };\n"
        "})();</script>"
    )

    h = re.sub(
        rf'<link rel="stylesheet" href="{re.escape(css_name)}">',
        lambda _: f"<style>{css}\n{theme_css}\n{extra_css}</style>",
        h,
    )
    h = re.sub(r'<link rel="icon"[^>]*>', "", h)
    h = re.sub(
        r'<script src="feeds\.js" defer></script>',
        lambda _: shim + f"\n<script>{feeds_js}</script>",
        h,
    )
    h = re.sub(
        rf'<script src="{re.escape(js_name)}" defer></script>',
        lambda _: f"<script>{js}</script>",
        h,
    )
    return h


def save_rgb_png(src: Path, dst: Path, size: tuple[int, int]) -> None:
    with Image.open(src) as img:
        if img.mode in ("RGBA", "LA", "P"):
            rgba = img.convert("RGBA")
            bg = Image.new("RGB", rgba.size, (32, 33, 36))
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
    items = _build_snapshot_items()
    snapshot = {
        "timestamp": int(time.time() * 1000) - 2 * 60 * 1000,
        "items": items,
        "failedFeeds": [],
    }

    # 1. Capture real rendered v1.2.0 extension surfaces @ 2x
    captures = [
        ("newtab-cat-dark", "newtab.html", "newtab.css", "newtab.js", 1220, 780, True, "category", ".shell { max-width: 1180px; }"),
        ("newtab-stream-light", "newtab.html", "newtab.css", "newtab.js", 1220, 780, False, "stream", ".shell { max-width: 1180px; }"),
        ("sidepanel-dark", "sidepanel.html", "sidepanel.css", "sidepanel.js", 380, 680, True, None, "body { height: 680px; } .feed-container { overflow: hidden; }"),
        ("popup-light", "popup.html", "popup.css", "popup.js", 420, 560, False, None, "body { height: 560px; } .feed-container { overflow: hidden; }"),
    ]
    preview_uris: dict[str, str] = {}
    for name, h_name, c_name, j_name, w, h, dark, view, extra_css in captures:
        content = build_surface_preview_html(
            h_name, c_name, j_name, snapshot, dark=dark, default_view=view, extra_css=extra_css
        )
        h_path = tmp / f"{name}.html"
        p_path = tmp / f"{name}.png"
        h_path.write_text(content, encoding="utf-8")
        chrome_screenshot(h_path, p_path, w, h, scale=2, transparent=False, virtual_time_ms=2500)
        preview_uris[name] = data_uri(p_path)

    # 2. Screenshot 1 — New Tab Showcase: By Category (Dark) + Stream (Light) (1280x800 RGB)
    s1_html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><style>
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0; width: 1280px; height: 800px; overflow: hidden;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background: #202124; color: #e3e3e3;
    -webkit-font-smoothing: antialiased;
  }}
  .canvas {{
    position: relative; width: 1280px; height: 800px; padding: 52px 54px;
    display: flex; align-items: center; justify-content: space-between;
    background:
      radial-gradient(ellipse 720px 540px at 84% 20%, rgba(26, 115, 232, 0.14), transparent 68%),
      radial-gradient(ellipse 520px 420px at 10% 90%, rgba(168, 199, 250, 0.08), transparent 66%),
      #202124;
  }}
  .grid-lines {{
    position: absolute; inset: 0; pointer-events: none;
    background-image:
      linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px);
    background-size: 64px 64px;
    mask-image: radial-gradient(ellipse 1000px 680px at 50% 50%, black 30%, transparent 100%);
  }}
  .left {{
    position: relative; z-index: 3; width: 392px; flex-shrink: 0;
  }}
  .pill {{
    display: inline-flex; align-items: center; gap: 7px;
    padding: 5px 12px; border-radius: 999px;
    background: rgba(168, 199, 250, 0.14);
    border: 1px solid rgba(168, 199, 250, 0.30);
    color: #d3e3fd; font-size: 11px; font-weight: 600; letter-spacing: 0.04em;
    text-transform: uppercase;
  }}
  .pill-dot {{ width: 6px; height: 6px; border-radius: 50%; background: #81c995; }}
  .brand-row {{
    display: flex; align-items: center; gap: 12px; margin-top: 22px;
  }}
  .brand-icon {{ width: 52px; height: 52px; margin-left: -4px; }}
  .brand-name {{ font-size: 17px; font-weight: 600; color: #e3e3e3; letter-spacing: -0.015em; }}
  .brand-sub {{ font-size: 12.5px; color: #9aa0a6; margin-top: 2px; }}
  h1 {{
    margin: 24px 0 0; font-size: 40px; font-weight: 600; line-height: 1.12; letter-spacing: -0.03em;
    color: #f1f3f4;
  }}
  h1 span {{ color: #a8c7fa; }}
  .lead {{
    margin: 16px 0 0; font-size: 15px; line-height: 1.56; color: #9aa0a6;
  }}
  .bullets {{
    margin: 26px 0 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 11px;
  }}
  .bullets li {{
    display: flex; align-items: center; gap: 10px; font-size: 13.5px; color: #e3e3e3; font-weight: 500;
  }}
  .check {{
    display: inline-flex; align-items: center; justify-content: center;
    width: 20px; height: 20px; border-radius: 999px; flex-shrink: 0;
    background: rgba(168, 199, 250, 0.16); color: #a8c7fa; font-size: 11.5px; font-weight: 700;
  }}
  .right {{
    position: relative; z-index: 2; width: 748px; height: 676px; flex-shrink: 0;
  }}
  .win {{
    position: absolute; border-radius: 12px; overflow: hidden;
    background: #202124;
    border: 1px solid #3c4043;
    box-shadow: 0 28px 64px rgba(0, 0, 0, 0.55);
  }}
  .win-bar {{
    height: 30px; padding: 0 12px;
    display: flex; align-items: center; gap: 10px;
    background: #292a2d; border-bottom: 1px solid #3c4043;
  }}
  .win-bar.light {{
    background: #f1f3f4; border-bottom: 1px solid #dadce0;
  }}
  .win-dots {{ display: flex; gap: 5px; }}
  .win-dots span {{ width: 8px; height: 8px; border-radius: 50%; background: #5f6368; }}
  .win-dots.light span {{ background: #bdc1c6; }}
  .win-tab {{
    font-size: 10.5px; font-weight: 500; color: #9aa0a6;
    padding: 3px 10px; border-radius: 999px; background: #202124; border: 1px solid #3c4043;
  }}
  .win-tab.light {{
    color: #444746; background: #ffffff; border: 1px solid #dadce0;
  }}
  .win img {{ display: block; width: 100%; height: auto; }}
  .win-dark {{
    width: 660px; top: 8px; left: 0; z-index: 1;
  }}
  .win-light {{
    width: 520px; bottom: 0; right: 0; z-index: 2;
    border-color: #dadce0;
    box-shadow: 0 32px 72px rgba(0, 0, 0, 0.62);
  }}
</style></head>
<body>
  <div class="canvas">
    <div class="grid-lines"></div>
    <div class="left">
      <div class="pill"><span class="pill-dot"></span>Chrome Refresh 2023 · MV3</div>
      <div class="brand-row">
        <img class="brand-icon" src="{icon_uri}" alt="">
        <div>
          <div class="brand-name">Frontier AI Feed Reader</div>
          <div class="brand-sub">14 labs &amp; writers · 9 categories</div>
        </div>
      </div>
      <h1>Your frontier AI desk, <span>built into Chrome.</span></h1>
      <p class="lead">Open a new tab to scan model launches, agent harnesses, robotics, RL, and research trends — all classified locally with zero tracking.</p>
      <ul class="bullets">
        <li><span class="check">✓</span>14 curated AI labs &amp; engineering blogs</li>
        <li><span class="check">✓</span>9 human-organized AI categories</li>
        <li><span class="check">✓</span>Local 4-week cross-lab sparklines</li>
        <li><span class="check">✓</span>Stream, By Category &amp; By Source views</li>
        <li><span class="check">✓</span>Native light &amp; dark Material 3 themes</li>
      </ul>
    </div>
    <div class="right">
      <div class="win win-dark">
        <div class="win-bar">
          <div class="win-dots"><span></span><span></span><span></span></div>
          <div class="win-tab">New Tab · By Category (Dark)</div>
        </div>
        <img src="{preview_uris['newtab-cat-dark']}" alt="New Tab By Category Dark">
      </div>
      <div class="win win-light">
        <div class="win-bar light">
          <div class="win-dots light"><span></span><span></span><span></span></div>
          <div class="win-tab light">New Tab · Stream (Light)</div>
        </div>
        <img src="{preview_uris['newtab-stream-light']}" alt="New Tab Stream Light">
      </div>
    </div>
  </div>
</body></html>"""

    # 3. Screenshot 2 — Side Panel (Dark), Popup (Light) & Feature Breakdown (1280x800 RGB)
    s2_html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><style>
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0; width: 1280px; height: 800px; overflow: hidden;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background: #f8f9fa; color: #1f1f1f;
    -webkit-font-smoothing: antialiased;
  }}
  .canvas {{
    position: relative; width: 1280px; height: 800px; padding: 52px 58px;
    display: flex; align-items: center; justify-content: space-between; gap: 48px;
    background:
      radial-gradient(ellipse 680px 520px at 14% 20%, rgba(26, 115, 232, 0.08), transparent 68%),
      radial-gradient(ellipse 520px 420px at 88% 88%, rgba(211, 227, 253, 0.5), transparent 65%),
      #f8f9fa;
  }}
  .left {{
    position: relative; width: 552px; height: 676px; flex-shrink: 0;
  }}
  .panel-win {{
    position: absolute; border-radius: 12px; overflow: hidden;
    box-shadow: 0 24px 56px rgba(32, 33, 36, 0.18);
  }}
  .panel-win img {{ display: block; width: 100%; height: auto; }}
  .panel-head {{
    height: 28px; padding: 0 11px;
    display: flex; align-items: center; justify-content: space-between;
    font-size: 10.5px; font-weight: 600;
  }}
  .panel-side {{
    width: 320px; top: 10px; left: 0; z-index: 1;
    background: #202124; border: 1px solid #3c4043;
  }}
  .panel-side .panel-head {{
    background: #292a2d; color: #9aa0a6; border-bottom: 1px solid #3c4043;
  }}
  .panel-popup {{
    width: 344px; bottom: 8px; right: 0; z-index: 2;
    background: #ffffff; border: 1px solid #dadce0;
    box-shadow: 0 28px 64px rgba(32, 33, 36, 0.22);
  }}
  .panel-popup .panel-head {{
    background: #f1f3f4; color: #444746; border-bottom: 1px solid #dadce0;
  }}
  .right {{ flex: 1; min-width: 0; }}
  .eyebrow {{
    display: inline-block; font-size: 11.5px; font-weight: 600; letter-spacing: 0.06em;
    text-transform: uppercase; color: #0b57d0;
  }}
  h1 {{
    margin: 10px 0 0; font-size: 40px; font-weight: 600; line-height: 1.12; letter-spacing: -0.03em;
    color: #1f1f1f;
  }}
  .lead {{
    margin: 14px 0 26px; font-size: 15.5px; line-height: 1.54; color: #5f6368;
  }}
  .grid {{
    display: grid; grid-template-columns: 1fr 1fr; gap: 14px;
  }}
  .card {{
    padding: 20px; border-radius: 12px;
    background: #ffffff;
    border: 1px solid #e8eaed;
  }}
  .icon-box {{
    width: 34px; height: 34px; border-radius: 8px;
    display: flex; align-items: center; justify-content: center;
    background: #d3e3fd; color: #0b57d0; margin-bottom: 12px;
  }}
  .card h3 {{
    margin: 0; font-size: 15.5px; font-weight: 600; color: #1f1f1f; letter-spacing: -0.01em;
  }}
  .card p {{
    margin: 6px 0 0; font-size: 13px; line-height: 1.5; color: #5f6368;
  }}
  .card code {{
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11.5px; padding: 1px 5px; border-radius: 4px;
    background: #f1f3f4; color: #1f1f1f; white-space: nowrap;
  }}
  .privacy-bar {{
    margin-top: 16px; display: flex; align-items: center; gap: 10px;
    padding: 12px 15px; border-radius: 10px; white-space: nowrap;
    background: #d3e3fd; color: #041e49; font-size: 12.5px; font-weight: 600;
  }}
</style></head>
<body>
  <div class="canvas">
    <div class="left">
      <div class="panel-win panel-side">
        <div class="panel-head"><span>Side Panel · Dark</span><span>30m cache</span></div>
        <img src="{preview_uris['sidepanel-dark']}" alt="Side Panel Dark">
      </div>
      <div class="panel-win panel-popup">
        <div class="panel-head"><span>Toolbar Popup · Light</span><span>Press / to search</span></div>
        <img src="{preview_uris['popup-light']}" alt="Toolbar Popup Light">
      </div>
    </div>
    <div class="right">
      <span class="eyebrow">Every surface synced</span>
      <h1>Built for speed, clarity &amp; zero noise.</h1>
      <p class="lead">Read anywhere inside Chrome — full New Tab dashboard, persistent Side Panel, or one-click toolbar popup — synchronized offline.</p>
      <div class="grid">
        <div class="card">
          <div class="icon-box">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M7 12h10m-6 6h2"/></svg>
          </div>
          <h3>9 Human AI Categories</h3>
          <p>Major Releases, Harnesses, Robotics, Self-Improvement &amp; RL, LLM Knowledge, Systems, Safety, Multimodal &amp; Essays.</p>
        </div>
        <div class="card">
          <div class="icon-box">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 7-8.5 8.5-5-5L2 17M16 7h6v6"/></svg>
          </div>
          <h3>14 Labs &amp; Writers</h3>
          <p>Official feeds from OpenAI, Google AI, DeepMind, Meta &amp; NVIDIA alongside independent AI engineering blogs.</p>
        </div>
        <div class="card">
          <div class="icon-box">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16"/></svg>
          </div>
          <h3>3 Synced Surfaces</h3>
          <p>Shared <code>chrome.storage.local</code> cache with live <code>onChanged</code> sync keeps New Tab, Side Panel &amp; Popup instant.</p>
        </div>
        <div class="card">
          <div class="icon-box">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>
          </div>
          <h3>OPML &amp; Resilient Parser</h3>
          <p>Concurrent RSS/Atom fetching with <code>DOMParser</code>, 60-post cap per feed, plus exportable <code>frontier-ai.opml</code>.</p>
        </div>
      </div>
      <div class="privacy-bar">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 4 5v6c0 5 3.5 9.7 8 11 4.5-1.3 8-6 8-11V5l-8-3Z"/><path d="m9 12 2 2 4-4"/></svg>
        Zero dependencies · Zero accounts · Zero telemetry — 100% local classification.
      </div>
    </div>
  </div>
</body></html>"""

    # 4. Small Promo Tile (440x280 RGB)
    small_html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><style>
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0; width: 440px; height: 280px; overflow: hidden;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background: #202124; color: #e3e3e3;
    -webkit-font-smoothing: antialiased;
  }}
  .tile {{
    position: relative; width: 440px; height: 280px; padding: 26px 28px;
    display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center;
    background:
      radial-gradient(ellipse 320px 220px at 50% 25%, rgba(26, 115, 232, 0.16), transparent 72%),
      #202124;
  }}
  .icon {{ width: 72px; height: 72px; }}
  h1 {{
    margin: 12px 0 0; font-size: 24px; font-weight: 600; letter-spacing: -0.025em; line-height: 1.15; color: #f1f3f4;
  }}
  p {{
    margin: 8px 0 0; font-size: 13px; font-weight: 400; color: #9aa0a6; max-width: 340px; line-height: 1.42;
  }}
  .badge {{
    margin-top: 16px; display: inline-flex; align-items: center; gap: 6px;
    padding: 4px 12px; border-radius: 999px;
    background: rgba(168, 199, 250, 0.14); border: 1px solid rgba(168, 199, 250, 0.30);
    font-size: 10.5px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: #d3e3fd;
  }}
</style></head>
<body>
  <div class="tile">
    <img class="icon" src="{icon_uri}" alt="">
    <h1>Frontier AI Feed Reader</h1>
    <p>14 AI labs &amp; blogs · 9 categories<br>New Tab, Side Panel &amp; Popup</p>
    <div class="badge">Zero-Dependency · Manifest V3</div>
  </div>
</body></html>"""

    # 5. Marquee Promo Tile / GitHub Hero Banner (1400x560 RGB)
    marquee_html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><style>
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0; width: 1400px; height: 560px; overflow: hidden;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background: #202124; color: #e3e3e3;
    -webkit-font-smoothing: antialiased;
  }}
  .banner {{
    position: relative; width: 1400px; height: 560px; padding: 48px 64px;
    display: flex; align-items: center; justify-content: space-between; gap: 40px;
    background:
      radial-gradient(ellipse 720px 520px at 82% 28%, rgba(26, 115, 232, 0.14), transparent 70%),
      radial-gradient(ellipse 500px 380px at 10% 85%, rgba(168, 199, 250, 0.08), transparent 65%),
      #202124;
  }}
  .grid-lines {{
    position: absolute; inset: 0; pointer-events: none;
    background-image:
      linear-gradient(to right, rgba(255,255,255,0.028) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(255,255,255,0.028) 1px, transparent 1px);
    background-size: 64px 64px;
  }}
  .left {{ position: relative; z-index: 2; width: 610px; flex-shrink: 0; }}
  .brand-line {{ display: flex; align-items: center; gap: 14px; }}
  .icon {{ width: 64px; height: 64px; margin-left: -4px; }}
  .meta-pill {{
    display: inline-flex; align-items: center; gap: 7px;
    padding: 5px 13px; border-radius: 999px;
    background: rgba(168, 199, 250, 0.14); border: 1px solid rgba(168, 199, 250, 0.30);
    color: #d3e3fd; font-size: 11.5px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase;
  }}
  .dot {{ width: 6.5px; height: 6.5px; border-radius: 50%; background: #81c995; }}
  h1 {{
    margin: 20px 0 0; font-size: 52px; font-weight: 600; line-height: 1.07; letter-spacing: -0.03em;
    color: #f1f3f4;
  }}
  h1 span {{ color: #a8c7fa; }}
  p {{
    margin: 15px 0 0; font-size: 17.5px; line-height: 1.5; color: #9aa0a6; max-width: 540px;
  }}
  .chips {{
    margin-top: 24px; display: flex; flex-wrap: wrap; gap: 8px;
  }}
  .chip {{
    padding: 5px 12px; border-radius: 999px;
    background: #292a2d; border: 1px solid #3c4043;
    font-size: 12px; font-weight: 500; color: #e3e3e3;
  }}
  .right {{
    position: relative; z-index: 2; width: 620px; height: 472px; flex-shrink: 0;
  }}
  .win {{
    position: absolute; border-radius: 12px; overflow: hidden;
    box-shadow: 0 28px 64px rgba(0, 0, 0, 0.56);
  }}
  .win img {{ display: block; width: 100%; height: auto; }}
  .win-nt {{
    width: 560px; top: 18px; left: 0; z-index: 1;
    background: #202124; border: 1px solid #3c4043;
  }}
  .win-bar {{
    height: 26px; padding: 0 11px;
    display: flex; align-items: center; gap: 6px;
    background: #292a2d; border-bottom: 1px solid #3c4043;
    font-size: 10px; color: #9aa0a6;
  }}
  .win-bar span {{ width: 7px; height: 7px; border-radius: 50%; background: #5f6368; }}
  .win-bar b {{ margin-left: 6px; font-weight: 500; }}
  .win-pp {{
    width: 224px; bottom: 0; right: 0; z-index: 2;
    background: #ffffff; border: 1px solid #dadce0;
    box-shadow: 0 24px 56px rgba(0, 0, 0, 0.62);
  }}
</style></head>
<body>
  <div class="banner">
    <div class="grid-lines"></div>
    <div class="left">
      <div class="brand-line">
        <img class="icon" src="{icon_uri}" alt="">
        <div class="meta-pill"><span class="dot"></span>Chrome Extension · MV3 · Zero Dependencies</div>
      </div>
      <h1>Frontier AI <span>Feed Reader</span></h1>
      <p>14 AI labs &amp; engineering blogs · 9 human categories · New Tab, Side Panel &amp; Popup.</p>
      <div class="chips">
        <span class="chip">Major Releases &amp; Labs</span>
        <span class="chip">Agent Harnesses</span>
        <span class="chip">Robotics</span>
        <span class="chip">Self-Improvement &amp; RL</span>
        <span class="chip">LLM Knowledge</span>
        <span class="chip">Inference &amp; Systems</span>
        <span class="chip">Evals &amp; Safety</span>
        <span class="chip">Multimodal &amp; Vision</span>
      </div>
    </div>
    <div class="right">
      <div class="win win-nt">
        <div class="win-bar"><span></span><span></span><span></span><b>Frontier AI — By Category</b></div>
        <img src="{preview_uris['newtab-cat-dark']}" alt="New Tab By Category">
      </div>
      <div class="win win-pp">
        <img src="{preview_uris['popup-light']}" alt="Toolbar Popup">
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
