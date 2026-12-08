"""Media preparation, mask generation, and workflow template rendering."""

from __future__ import annotations

import copy
import datetime
import json
import os
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFilter

from api.models.user import User
from api.runtime.binaries import run_tool


def render_workflow(template: dict[str, Any], variables: dict[str, Any]) -> dict[str, Any]:
    """Recursively substitute ``{{KEY}}`` placeholders in a ComfyUI workflow dict.

    When a string value is an exact placeholder match (e.g. ``"{{FRAMES}}"``),
    the original typed value (int/float/bool) is preserved. Otherwise substrings
    inside a string are replaced with ``str(value)``.
    """

    def _walk(node: Any) -> Any:
        if isinstance(node, dict):
            return {k: _walk(v) for k, v in node.items()}
        if isinstance(node, list):
            return [_walk(item) for item in node]
        if isinstance(node, str):
            for key, val in variables.items():
                token = f"{{{{{key}}}}}"
                if node == token:
                    return val
            out = node
            for key, val in variables.items():
                token = f"{{{{{key}}}}}"
                if token in out:
                    out = out.replace(token, str(val))
            return out
        return node

    return _walk(copy.deepcopy(template))


def clamp_region(region: dict[str, Any] | None) -> dict[str, float]:
    """Validate and normalize a ``{left, top, right, bottom}`` dict in ``0..1``."""
    if not region:
        return {"left": 0.0, "top": 0.0, "right": 1.0, "bottom": 1.0}
    left = max(0.0, min(1.0, float(region.get("left", 0.0))))
    top = max(0.0, min(1.0, float(region.get("top", 0.0))))
    right = max(0.0, min(1.0, float(region.get("right", 1.0))))
    bottom = max(0.0, min(1.0, float(region.get("bottom", 1.0))))
    if right <= left:
        left, right = right, left
    if bottom <= top:
        top, bottom = bottom, top
    if right - left < 0.01 or bottom - top < 0.01:
        raise ValueError("Selected region is too small.")
    return {"left": left, "top": top, "right": right, "bottom": bottom}


def generate_mask_png(
    width: int,
    height: int,
    region: dict[str, float],
    dest_path: Path,
    feather: int = 8,
) -> tuple[Path, dict[str, int]]:
    """Create a grayscale mask PNG (white=255 inside selected box, black=0 outside)."""
    w = max(16, int(width))
    h = max(16, int(height))
    norm = clamp_region(region)
    x1 = max(0, min(w - 1, int(round(norm["left"] * w))))
    y1 = max(0, min(h - 1, int(round(norm["top"] * h))))
    x2 = max(x1 + 1, min(w, int(round(norm["right"] * w))))
    y2 = max(y1 + 1, min(h, int(round(norm["bottom"] * h))))

    mask = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(mask)
    draw.rectangle([x1, y1, x2 - 1, y2 - 1], fill=255)
    # Only feather when the region is smaller than the full frame.
    if feather > 0 and (x1 > 0 or y1 > 0 or x2 < w or y2 < h):
        mask = mask.filter(ImageFilter.GaussianBlur(radius=feather))

    dest_path.parent.mkdir(parents=True, exist_ok=True)
    mask.save(dest_path, format="PNG")
    return dest_path, {"x": x1, "y": y1, "w": x2 - x1, "h": y2 - y1}


def probe_media_dimensions(src_path: Path, is_video: bool) -> tuple[int, int, float]:
    """Return ``(width, height, duration_seconds)`` for an image or video."""
    if not is_video:
        with Image.open(src_path) as img:
            w, h = img.size
        return int(w), int(h), 0.0

    result = run_tool(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=width,height:format=duration",
            "-of",
            "json",
            str(src_path),
        ],
        timeout=30,
    )
    payload = json.loads(result.stdout or "{}")
    streams = payload.get("streams") or []
    fmt = payload.get("format") or {}
    w = int((streams[0] if streams else {}).get("width") or 512)
    h = int((streams[0] if streams else {}).get("height") or 512)
    duration = float(fmt.get("duration") or 0.0)
    return w, h, duration


def extract_video_clip(
    src_path: Path,
    start_time: float,
    duration_sec: float,
    fps: int,
    dest_path: Path,
) -> Path:
    """Extract a temporal video segment starting at ``start_time`` via ffmpeg."""
    dest_path.parent.mkdir(parents=True, exist_ok=True)
    run_tool(
        [
            "ffmpeg",
            "-y",
            "-ss",
            f"{max(0.0, start_time):.3f}",
            "-i",
            str(src_path),
            "-t",
            f"{max(0.1, duration_sec):.3f}",
            "-r",
            str(max(1, fps)),
            "-c:v",
            "libx264",
            "-crf",
            "16",
            "-pix_fmt",
            "yuv420p",
            "-an",
            str(dest_path),
        ],
        timeout=180,
    )
    if not dest_path.exists() or dest_path.stat().st_size == 0:
        raise RuntimeError("Failed to extract video segment for AI restoration.")
    return dest_path


def choose_output_path(user: User, source_path: Path, suffix: str) -> Path:
    """Pick a non-destructive destination path beside ``source_path``."""
    ext = suffix if suffix.startswith(".") else f".{suffix}"
    stamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"{source_path.stem}_ai_restored_{stamp}{ext}"
    preferred_dir = source_path.parent
    if preferred_dir.exists() and os.access(preferred_dir, os.W_OK):
        return preferred_dir / filename
    fallback_dir = Path(str(user.scan_directory or source_path.parent)) / "AI_Restored"
    fallback_dir.mkdir(parents=True, exist_ok=True)
    return fallback_dir / filename
