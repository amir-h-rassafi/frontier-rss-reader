#!/usr/bin/env python3
"""Zero-dependency Chrome Web Store Publish API uploader & submitter."""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

DEFAULT_EXTENSION_ID = "fahecahilojnminbenmjifpaopiofghk"


def request_json(req: urllib.request.Request) -> dict:
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"HTTP {exc.code} from {req.full_url}: {body}") from exc


def fetch_access_token(client_id: str, client_secret: str, refresh_token: str) -> str:
    payload = urllib.parse.urlencode(
        {
            "client_id": client_id,
            "client_secret": client_secret,
            "refresh_token": refresh_token,
            "grant_type": "refresh_token",
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        "https://oauth2.googleapis.com/token",
        data=payload,
        method="POST",
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    data = request_json(req)
    token = data.get("access_token")
    if not token:
        raise RuntimeError(f"OAuth token response missing access_token: {data}")
    return token


def upload_zip(item_id: str, token: str, zip_path: Path) -> dict:
    data = zip_path.read_bytes()
    req = urllib.request.Request(
        f"https://www.googleapis.com/upload/chromewebstore/v1.1/items/{item_id}",
        data=data,
        method="PUT",
        headers={
            "Authorization": f"Bearer {token}",
            "x-goog-api-version": "2",
            "Content-Type": "application/zip",
            "Content-Length": str(len(data)),
        },
    )
    result = request_json(req)
    state = result.get("uploadState")
    if state != "SUCCESS":
        raise RuntimeError(f"Chrome Web Store upload failed (uploadState={state}): {json.dumps(result, indent=2)}")
    return result


def publish_item(item_id: str, token: str) -> dict:
    req = urllib.request.Request(
        f"https://www.googleapis.com/chromewebstore/v1.1/items/{item_id}/publish",
        data=b"",
        method="POST",
        headers={
            "Authorization": f"Bearer {token}",
            "x-goog-api-version": "2",
            "Content-Length": "0",
        },
    )
    result = request_json(req)
    statuses = result.get("status", [])
    if not any(s in ("OK", "ITEM_PENDING_REVIEW") for s in statuses):
        raise RuntimeError(f"Chrome Web Store publish failed: {json.dumps(result, indent=2)}")
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description="Upload and publish an extension ZIP to Chrome Web Store.")
    parser.add_argument("zip_path", type=Path, help="Path to the built extension .zip archive.")
    parser.add_argument("--dry-run", action="store_true", help="Validate inputs without calling CWS API.")
    args = parser.parse_args()

    if not args.zip_path.is_file():
        print(f"ERROR: ZIP file not found: {args.zip_path}", file=sys.stderr)
        sys.exit(1)

    item_id = os.environ.get("CHROME_EXTENSION_ID") or DEFAULT_EXTENSION_ID
    client_id = os.environ.get("CHROME_CLIENT_ID", "")
    client_secret = os.environ.get("CHROME_CLIENT_SECRET", "")
    refresh_token = os.environ.get("CHROME_REFRESH_TOKEN", "")

    missing = [
        name
        for name, val in (
            ("CHROME_CLIENT_ID", client_id),
            ("CHROME_CLIENT_SECRET", client_secret),
            ("CHROME_REFRESH_TOKEN", refresh_token),
        )
        if not val
    ]
    if missing:
        print(f"ERROR: Missing required environment variable(s): {', '.join(missing)}", file=sys.stderr)
        sys.exit(1)

    if args.dry_run:
        print(f"DRY RUN: Would upload {args.zip_path} ({args.zip_path.stat().st_size} bytes) to item {item_id} and publish.")
        return

    print(f"Exchanging OAuth refresh token for access token…")
    token = fetch_access_token(client_id, client_secret, refresh_token)

    print(f"Uploading {args.zip_path.name} to Chrome Web Store item {item_id}…")
    upload_res = upload_zip(item_id, token, args.zip_path)
    print(f"Upload result: {json.dumps(upload_res)}")

    print(f"Submitting item {item_id} for review…")
    pub_res = publish_item(item_id, token)
    print(f"Publish result: {json.dumps(pub_res)}")


if __name__ == "__main__":
    main()
