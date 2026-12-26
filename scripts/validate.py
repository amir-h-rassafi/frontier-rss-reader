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
HTML_FILES = ("popup.html", "sidepanel.html", "newtab.html")
JS_FILES = ("feeds.js", "popup.js", "sidepanel.js", "newtab.js")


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
    for req_perm in ("storage", "sidePanel"):
        if req_perm not in perms:
            fail(f"Missing {req_perm!r} permission in manifest.json")

    if manifest.get("action", {}).get("default_popup") != "popup.html":
        fail("action.default_popup must be 'popup.html'")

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

    tag_note = f", matches tag {args.tag}" if args.tag else ""
    print(
        f"OK: validated v{version}{tag_note} "
        f"({len(opml_urls)} feeds, {len(host_perms)} host_permissions, "
        f"{len(HTML_FILES)} surfaces, {len(JS_FILES)} JS files, CSP clean)"
    )


if __name__ == "__main__":
    main()
