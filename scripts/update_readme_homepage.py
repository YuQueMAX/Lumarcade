"""Sync README.md homepage blocks from the latest GitHub Releases (Beijing Time)."""

from __future__ import annotations

import datetime
import json
import os
import re
import urllib.request
from pathlib import Path

REPO = os.environ.get("GITHUB_REPOSITORY", "YuQueMAX/Lumarcade")
TOKEN = os.environ.get("GITHUB_TOKEN", "")
README_PATH = Path(__file__).resolve().parents[1] / "README.md"
MAX_RELEASES = 6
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


def clean_body_lines(body: str) -> list[str]:
    lines = []
    for raw in (body or "").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or line.startswith("> 版本完成时间"):
            continue
        lines.append(line)
    return lines[:8]


def extract_bjt_time(body: str, published_at: str) -> str:
    match = re.search(r"版本完成时间（北京时间）：([0-9\-: ]+)", body or "")
    if match:
        return match.group(1).strip()
    try:
        dt = datetime.datetime.fromisoformat(published_at.replace("Z", "+00:00"))
        return dt.astimezone(BJT).strftime("%Y-%m-%d %H:%M")
    except Exception:
        return ""


def zip_asset_url(release: dict) -> str:
    for asset in release.get("assets", []):
        if str(asset.get("name", "")).endswith(".zip"):
            return str(asset.get("browser_download_url", ""))
    return str(release.get("html_url", f"https://github.com/{REPO}/releases/latest"))


def build_latest_banner(release: dict) -> str:
    tag = release["tag_name"]
    rel_url = release["html_url"]
    dl_url = zip_asset_url(release)
    bjt_time = extract_bjt_time(release.get("body", ""), release.get("published_at", ""))
    now_bjt = datetime.datetime.now(BJT).strftime("%Y-%m-%d %H:%M")
    time_part = f"（{bjt_time} 北京时间）" if bjt_time else ""
    return (
        f"> **最新版本**：[`{tag}`]({rel_url}){time_part} · "
        f"[⬇️ 直接下载 Windows x64 独立版]({dl_url}) · "
        f"[📦 全部版本](https://github.com/{REPO}/releases)\n"
        f">\n"
        f"> <sub>官网自动同步时间（北京时间）：{now_bjt}（每日 13:30 自动更新）</sub>"
    )


def build_releases_section(releases: list[dict]) -> str:
    blocks: list[str] = []
    for idx, rel in enumerate(releases):
        tag = rel["tag_name"]
        rel_url = rel["html_url"]
        dl_url = zip_asset_url(rel)
        bjt_time = extract_bjt_time(rel.get("body", ""), rel.get("published_at", ""))
        bullets = clean_body_lines(rel.get("body", ""))
        body_md = "\n".join(bullets) if bullets else "- 详见 GitHub Release 说明。"
        open_attr = " open" if idx == 0 else ""
        header = f"<strong>{tag}</strong>" + (f" · {bjt_time}" if bjt_time else "")
        blocks.append(
            f"<details{open_attr}>\n"
            f"<summary>{header} — <a href=\"{rel_url}\">查看详情</a> · <a href=\"{dl_url}\">下载安装包</a></summary>\n\n"
            f"{body_md}\n\n"
            f"</details>"
        )
    return "\n\n".join(blocks)


def replace_block(content: str, start_marker: str, end_marker: str, new_body: str) -> str:
    pattern = re.compile(
        rf"({re.escape(start_marker)}\n).*?(\n{re.escape(end_marker)})",
        re.DOTALL,
    )
    updated, count = pattern.subn(rf"\g<1>{new_body}\g<2>", content, count=1)
    if count != 1:
        raise RuntimeError(f"Markers not found: {start_marker} .. {end_marker}")
    return updated


def main() -> None:
    releases = fetch_releases()
    if not releases:
        print("No releases found; skipping README update.")
        return
    original = README_PATH.read_text(encoding="utf-8")
    updated = replace_block(
        original,
        "<!-- LATEST_VERSION_START -->",
        "<!-- LATEST_VERSION_END -->",
        build_latest_banner(releases[0]),
    )
    updated = replace_block(
        updated,
        "<!-- LATEST_RELEASES_START -->",
        "<!-- LATEST_RELEASES_END -->",
        build_releases_section(releases),
    )
    if updated != original:
        README_PATH.write_text(updated, encoding="utf-8")
        print(f"Updated README.md with latest release {releases[0]['tag_name']}")
    else:
        print("README.md is already up to date.")


if __name__ == "__main__":
    main()
