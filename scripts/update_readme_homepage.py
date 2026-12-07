"""Sync docs/releases.json for the GitHub Pages homepage from latest GitHub Releases."""

from __future__ import annotations

import datetime
import json
import os
import re
import urllib.request
from pathlib import Path

REPO = os.environ.get("GITHUB_REPOSITORY", "YuQueMAX/Lumarcade")
TOKEN = os.environ.get("GITHUB_TOKEN", "")
OUT_PATH = Path(__file__).resolve().parents[1] / "docs" / "releases.json"
MAX_RELEASES = 8
BJT = datetime.timezone(datetime.timedelta(hours=8))


def fetch_releases() -> list[dict]:
    url = f"https://api.github.com/repos/{REPO}/releases?per_page=15"
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "Lumarcade-Homepage-Updater",
    }
    if TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    return [r for r in data if not r.get("draft") and not r.get("prerelease")][:MAX_RELEASES]


def clean_bullets(body: str) -> list[str]:
    lines: list[str] = []
    for raw in (body or "").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or line.startswith("> 版本完成时间"):
            continue
        lines.append(line)
    return lines[:10]


def extract_bjt_time(body: str, published_at: str) -> str:
    match = re.search(r"版本完成时间（北京时间）：([0-9\-: ]+)", body or "")
    if match:
        return match.group(1).strip()
    try:
        dt = datetime.datetime.fromisoformat(published_at.replace("Z", "+00:00"))
        return dt.astimezone(BJT).strftime("%Y-%m-%d %H:%M")
    except Exception:
        return ""


def zip_asset(release: dict) -> tuple[str, int | None]:
    for asset in release.get("assets", []):
        if str(asset.get("name", "")).endswith(".zip"):
            size = asset.get("size")
            mb = round(size / (1024 * 1024)) if isinstance(size, int) and size > 0 else None
            return str(asset.get("browser_download_url", "")), mb
    return str(release.get("html_url", "")), None


def main() -> None:
    releases = fetch_releases()
    if not releases:
        print("No releases found; skipping docs/releases.json update.")
        return

    items = []
    for rel in releases:
        zip_url, zip_mb = zip_asset(rel)
        items.append(
            {
                "tag": rel["tag_name"],
                "html_url": rel["html_url"],
                "zip_url": zip_url,
                "zip_mb": zip_mb,
                "bjt_time": extract_bjt_time(rel.get("body", ""), rel.get("published_at", "")),
                "bullets": clean_bullets(rel.get("body", "")),
            }
        )

    payload = {
        "repo": REPO,
        "synced_at_bjt": datetime.datetime.now(BJT).strftime("%Y-%m-%d %H:%M"),
        "releases": items,
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    rendered = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    OUT_PATH.write_text(rendered, encoding="utf-8")
    print(f"Updated docs/releases.json with {len(items)} releases (latest {items[0]['tag']})")


if __name__ == "__main__":
    main()
