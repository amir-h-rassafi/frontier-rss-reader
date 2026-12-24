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


def fail(msg: str) -> None:
    print(f"ERROR: {msg}", file=sys.stderr)
    sys.exit(1)


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate Frontier AI Feed Reader extension files.")
    parser.add_argument("--tag", help="Expected git release tag (e.g. v1.0.1) to match manifest version.")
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

    if "storage" not in manifest.get("permissions", []):
        fail("Missing 'storage' permission in manifest.json")

    if manifest.get("action", {}).get("default_popup") != "popup.html":
        fail("action.default_popup must be 'popup.html'")

    for size, rel in manifest.get("icons", {}).items():
        if not (ROOT / rel).exists():
            fail(f"Missing icon file for size {size}: {rel}")
    for size, rel in manifest.get("action", {}).get("default_icon", {}).items():
        if not (ROOT / rel).exists():
            fail(f"Missing action default_icon file for size {size}: {rel}")

    # 2. Validate OPML & popup.js feed URL parity and host_permissions coverage
    opml_path = ROOT / "frontier-ai.opml"
    opml_root = ET.parse(opml_path).getroot()
    opml_urls = [el.attrib["xmlUrl"] for el in opml_root.iter("outline") if "xmlUrl" in el.attrib]
    if not opml_urls:
        fail("No xmlUrl entries found in frontier-ai.opml")

    popup_js_path = ROOT / "popup.js"
    popup_js = popup_js_path.read_text(encoding="utf-8")
    js_urls = re.findall(r'url:\s*"([^"]+)"', popup_js)
    if js_urls != opml_urls:
        fail(f"Feed URLs differ between popup.js ({len(js_urls)}) and frontier-ai.opml ({len(opml_urls)})")

    host_perms = set(manifest.get("host_permissions", []))
    for url in opml_urls:
        parsed = urlparse(url)
        if parsed.scheme != "https" or not parsed.hostname:
            fail(f"Feed URL must be valid HTTPS: {url}")
        required = f"https://{parsed.hostname}/*"
        if required not in host_perms:
            fail(f"Missing host_permission {required!r} for feed {url}")

    # 3. Validate JS syntax and no innerHTML
    if "innerHTML" in popup_js:
        fail("innerHTML is disallowed in popup.js")

    node_bin = shutil.which("node")
    if node_bin:
        res = subprocess.run([node_bin, "--check", str(popup_js_path)], capture_output=True, text=True)
        if res.returncode != 0:
            fail(f"node --check popup.js failed:\n{res.stderr}")
    else:
        print("WARN: node not found, skipping node --check popup.js")

    # 4. Validate popup.html CSP compliance (no inline script body or on*= attributes)
    popup_html = (ROOT / "popup.html").read_text(encoding="utf-8")
    scripts = re.findall(r"<script\b([^>]*)>(.*?)</script>", popup_html, flags=re.I | re.S)
    if len(scripts) != 1 or 'src="popup.js"' not in scripts[0][0] or scripts[0][1].strip() != "":
        fail("popup.html must load only external popup.js with no inline script body")
    if re.search(r"\bon[a-z]+\s*=", popup_html, flags=re.I):
        fail("Inline event handler attribute detected in popup.html")

    tag_note = f", matches tag {args.tag}" if args.tag else ""
    print(f"OK: validated v{version}{tag_note} ({len(opml_urls)} feeds, {len(host_perms)} host_permissions, CSP clean)")


if __name__ == "__main__":
    main()
