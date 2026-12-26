#!/usr/bin/env python3
"""Fetch and validate all RSS/Atom feeds listed in frontier-ai.opml."""

from __future__ import annotations

import argparse
import gzip
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OPML_PATH = ROOT / "frontier-ai.opml"
USER_AGENT = "FrontierAIFeedReader-HealthCheck/1.0 (+https://github.com/amir-h-rassafi/frontier-rss-reader)"
TIMEOUT_SECONDS = 15


def local_name(tag: str) -> str:
    return tag.rsplit("}", 1)[-1] if "}" in tag else tag


def check_feed(name: str, url: str) -> tuple[bool, int, str]:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT_SECONDS) as resp:
            status = resp.status
            body = resp.read()
            encoding = (resp.headers.get("Content-Encoding") or "").lower()
            if encoding == "gzip" or body[:2] == b"\x1f\x8b":
                body = gzip.decompress(body)
    except urllib.error.HTTPError as exc:
        return False, 0, f"HTTP {exc.code}: {exc.reason}"
    except Exception as exc:  # noqa: BLE001
        return False, 0, f"{type(exc).__name__}: {exc}"

    if status != 200:
        return False, 0, f"HTTP {status}"

    try:
        cleaned = body.lstrip(b"\xef\xbb\xbf").strip()
        root = ET.fromstring(cleaned)
    except ET.ParseError as exc:
        return False, 0, f"Invalid XML: {exc}"

    items = sum(1 for el in root.iter() if local_name(el.tag) in ("item", "entry"))
    if items == 0:
        return False, 0, "XML valid, but 0 <item>/<entry> elements found"

    return True, items, "OK"


def main() -> None:
    parser = argparse.ArgumentParser(description="Health-check all feeds in frontier-ai.opml.")
    parser.add_argument("--report", help="Optional path to write a Markdown report.")
    args = parser.parse_args()

    opml_root = ET.parse(OPML_PATH).getroot()
    feeds = [
        (el.attrib.get("title") or el.attrib.get("text") or el.attrib["xmlUrl"], el.attrib["xmlUrl"])
        for el in opml_root.iter("outline")
        if "xmlUrl" in el.attrib
    ]

    timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    lines = [
        f"### Feed Health Report ({timestamp})",
        "",
        "| Source | Status | Items | Details |",
        "| :--- | :---: | :---: | :--- |",
    ]

    failures = 0
    for name, url in feeds:
        ok, count, detail = check_feed(name, url)
        badge = "OK" if ok else "FAIL"
        if not ok:
            failures += 1
        safe_detail = detail.replace("|", "\\|").replace("\n", " ")
        lines.append(f"| [{name}]({url}) | **{badge}** | {count} | {safe_detail} |")

    lines.append("")
    lines.append(f"**Summary:** {len(feeds) - failures}/{len(feeds)} feeds healthy.")
    report = "\n".join(lines) + "\n"

    print(report)
    if args.report:
        Path(args.report).write_text(report, encoding="utf-8")

    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
