#!/usr/bin/env python3
"""Validate manifest.json, OPML/JS feed parity, host_permissions, CSP rules, and optional release tag."""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
VERSION_RE = re.compile(r"^\d+(\.\d+){0,3}$")
HTML_FILES = ("sidepanel.html", "newtab.html")
JS_FILES = ("feeds.js", "ui.js", "terrain.js", "newtab.js", "panel.js", "background.js")


def fail(msg: str) -> None:
    print(f"ERROR: {msg}", file=sys.stderr)
    sys.exit(1)


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate Frontier AI Feed Reader extension files.")
    parser.add_argument("--tag", help="Expected git release tag (e.g. v1.1.0) to match manifest version.")
    args = parser.parse_args()

    # 1. Validate manifest.json
    manifest_path = ROOT / "manifest.json"
    if not manifest_path.exists():
        fail("manifest.json not found")
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        fail(f"manifest.json is invalid JSON: {exc}")

    if manifest.get("manifest_version") != 3:
        fail(f"manifest_version must be 3, got {manifest.get('manifest_version')!r}")

    version = str(manifest.get("version", ""))
    if not VERSION_RE.match(version):
        fail(f"Invalid Chrome extension version format: {version!r}")

    if args.tag:
        expected = args.tag[1:] if args.tag.startswith("v") else args.tag
        if version != expected:
            fail(f"Tag {args.tag!r} (version {expected!r}) does not match manifest.json version {version!r}")

    description = manifest.get("description", "")
    if not description or len(description) > 132:
        fail(f"manifest description must be 1..132 chars, got {len(description)}")

    perms = set(manifest.get("permissions", []))
    for req_perm in ("storage", "sidePanel", "search"):
        if req_perm not in perms:
            fail(f"Missing {req_perm!r} permission in manifest.json")

    # A popup would stop the toolbar icon from opening the Side Panel.
    if "default_popup" in manifest.get("action", {}):
        fail("action.default_popup must not be set")

    if manifest.get("background", {}).get("service_worker") != "background.js":
        fail("background.service_worker must be 'background.js'")

    if manifest.get("chrome_url_overrides", {}).get("newtab") != "newtab.html":
        fail("chrome_url_overrides.newtab must be 'newtab.html'")

    if manifest.get("side_panel", {}).get("default_path") != "sidepanel.html":
        fail("side_panel.default_path must be 'sidepanel.html'")

    for size, rel in manifest.get("icons", {}).items():
        if not (ROOT / rel).exists():
            fail(f"Missing icon file for size {size}: {rel}")
    for size, rel in manifest.get("action", {}).get("default_icon", {}).items():
        if not (ROOT / rel).exists():
            fail(f"Missing action default_icon file for size {size}: {rel}")

    # 2. Validate OPML & feeds.js feed URL parity and host_permissions coverage
    opml_path = ROOT / "frontier-ai.opml"
    opml_root = ET.parse(opml_path).getroot()
    opml_urls = [el.attrib["xmlUrl"] for el in opml_root.iter("outline") if "xmlUrl" in el.attrib]
    if not opml_urls:
        fail("No xmlUrl entries found in frontier-ai.opml")

    feeds_js = (ROOT / "feeds.js").read_text(encoding="utf-8")
    js_urls = re.findall(r'url:\s*"([^"]+)"', feeds_js)
    if js_urls != opml_urls:
        fail(f"Feed URLs differ between feeds.js ({len(js_urls)}) and frontier-ai.opml ({len(opml_urls)})")

    host_perms = set(manifest.get("host_permissions", []))
    for url in opml_urls:
        parsed = urlparse(url)
        if parsed.scheme != "https" or not parsed.hostname:
            fail(f"Feed URL must be valid HTTPS: {url}")
        required = f"https://{parsed.hostname}/*"
        if required not in host_perms:
            fail(f"Missing host_permission {required!r} for feed {url}")

    # 3. Validate JS syntax and no innerHTML across all JS modules
    node_bin = shutil.which("node")
    for js_name in JS_FILES:
        js_path = ROOT / js_name
        if not js_path.exists():
            fail(f"Missing JS file: {js_name}")
        content = js_path.read_text(encoding="utf-8")
        if "innerHTML" in content:
            fail(f"innerHTML is disallowed in {js_name}")
        if node_bin:
            res = subprocess.run([node_bin, "--check", str(js_path)], capture_output=True, text=True)
            if res.returncode != 0:
                fail(f"node --check {js_name} failed:\n{res.stderr}")

    if not node_bin:
        print("WARN: node not found, skipping node --check")

    # 4. Validate CSP compliance across all HTML surfaces
    for html_name in HTML_FILES:
        html_path = ROOT / html_name
        if not html_path.exists():
            fail(f"Missing HTML file: {html_name}")
        content = html_path.read_text(encoding="utf-8")
        scripts = re.findall(r"<script\b([^>]*)>(.*?)</script>", content, flags=re.I | re.S)
        if not scripts:
            fail(f"{html_name} must include script tags")
        for attrs, body in scripts:
            if 'src="' not in attrs or body.strip() != "":
                fail(f"Inline script detected in {html_name}")
        if re.search(r"\bon[a-z]+\s*=", content, flags=re.I):
            fail(f"Inline event handler attribute detected in {html_name}")

    # 5. Validate documentation & architecture consistency
    cat_block_match = re.search(r"const\s+CATEGORIES\s*=\s*\[(.*?)\n  \];", feeds_js, flags=re.S)
    if not cat_block_match:
        fail("Could not locate CATEGORIES array in feeds.js")
    category_labels = re.findall(r'^\s+label:\s*"([^"]+)"', cat_block_match.group(1), flags=re.M)
    if not category_labels:
        fail("No category labels parsed from CATEGORIES in feeds.js")

    readme_text = (ROOT / "README.md").read_text(encoding="utf-8")
    arch_text = (ROOT / "docs" / "ARCHITECTURE.md").read_text(encoding="utf-8")
    feeds_doc_text = (ROOT / "docs" / "FEEDS.md").read_text(encoding="utf-8")
    privacy_text = (ROOT / "PRIVACY.md").read_text(encoding="utf-8")
    scripts_readme_text = (ROOT / "scripts" / "README.md").read_text(encoding="utf-8")

    for cat_label in category_labels:
        if cat_label not in feeds_doc_text:
            fail(f"Category {cat_label!r} missing from docs/FEEDS.md")
        if cat_label not in arch_text:
            fail(f"Category {cat_label!r} missing from docs/ARCHITECTURE.md")

    layer_labels = re.findall(r'\{ id: "\w+", label: "([^"]+)"', feeds_js)
    if not layer_labels:
        fail("No layers parsed from LAYERS in feeds.js")
    for layer_label in layer_labels:
        if layer_label not in feeds_doc_text:
            fail(f"Layer {layer_label!r} missing from docs/FEEDS.md")

    for url in opml_urls:
        if url not in feeds_doc_text:
            fail(f"Feed URL {url!r} missing from docs/FEEDS.md")
        if url not in privacy_text:
            fail(f"Feed URL {url!r} missing from PRIVACY.md")

    if "```mermaid" not in readme_text:
        fail("README.md must include a Mermaid architecture diagram")
    for token in ("New Tab", "Side Panel", "docs/ARCHITECTURE.md", "DESIGN.md"):
        if token not in readme_text:
            fail(f"README.md is missing expected reference: {token!r}")

    for runtime_file in ("manifest.json", *HTML_FILES, *JS_FILES):
        if runtime_file not in arch_text:
            fail(f"docs/ARCHITECTURE.md is missing runtime file reference: {runtime_file!r}")

    build_zip_text = (ROOT / "scripts" / "build-zip.sh").read_text(encoding="utf-8")
    zip_block_match = re.search(r'zip\s+-r\s+"\$OUT_ZIP"\s+\\\n(.*?)\s+-x\s+', build_zip_text, flags=re.S)
    if not zip_block_match:
        fail("Could not parse packaged runtime file list from scripts/build-zip.sh")
    zip_files = [
        line.strip().rstrip("\\").strip()
        for line in zip_block_match.group(1).splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]
    bundle_count = len(zip_files)
    for rel_zip in zip_files:
        if not (ROOT / rel_zip).exists():
            fail(f"Packaged file listed in scripts/build-zip.sh does not exist: {rel_zip}")
    if f"{bundle_count} runtime files" not in scripts_readme_text:
        fail(f"scripts/README.md must reference '{bundle_count} runtime files'")
    if f"{bundle_count} runtime files" not in arch_text and f"({bundle_count} files)" not in arch_text:
        fail(f"docs/ARCHITECTURE.md must reference '{bundle_count} runtime files' or '({bundle_count} files)'")

    doc_paths = [
        ROOT / "README.md",
        ROOT / "DESIGN.md",
        ROOT / "PRIVACY.md",
        *sorted((ROOT / "docs").glob("*.md")),
        ROOT / "scripts" / "README.md",
        ROOT / "icons" / "README.md",
        ROOT / "store-assets" / "README.md",
        ROOT / ".github" / "workflows" / "README.md",
    ]
    link_re = re.compile(r"\[[^\]]+\]\(([^)]+)\)")
    for doc_path in doc_paths:
        if not doc_path.exists():
            fail(f"Expected doc file missing: {doc_path.relative_to(ROOT)}")
        # Strip fenced code blocks before scanning links
        stripped = re.sub(r"```.*?```", "", doc_path.read_text(encoding="utf-8"), flags=re.S)
        for target in link_re.findall(stripped):
            t = target.strip()
            if not t or t.startswith(("http://", "https://", "mailto:", "#")):
                continue
            rel_target = t.split("#", 1)[0]
            if not rel_target:
                continue
            resolved = (doc_path.parent / rel_target).resolve()
            if not resolved.exists():
                fail(f"Broken relative link in {doc_path.relative_to(ROOT)}: {target!r}")

    tag_note = f", matches tag {args.tag}" if args.tag else ""
    print(
        f"OK: validated v{version}{tag_note} "
        f"({len(opml_urls)} feeds, {len(category_labels)} categories, {len(host_perms)} host_permissions, "
        f"{len(HTML_FILES)} surfaces, {len(JS_FILES)} JS files, {bundle_count} packaged files, CSP clean, docs consistent)"
    )


if __name__ == "__main__":
    main()
