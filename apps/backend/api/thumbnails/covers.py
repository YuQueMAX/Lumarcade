from __future__ import annotations

from api.models.photo import Photo

DEFAULT_FRACTION = 0.25
ALTERNATE_FRACTIONS = (0.4, 0.55, 0.7, 0.15, 0.85)
MIN_SECONDS = 3.0
MAX_SECONDS = 600.0
SHORT_VIDEO_SECONDS = 6.0


def video_seconds(photo: Photo) -> float:
    try:
        return max(0.0, float(photo.video_length or 0))
    except TypeError, ValueError:
        return 0.0


def default_cover_seconds(duration: float) -> float:
    if duration <= 0:
        return 0.0
    if duration < SHORT_VIDEO_SECONDS:
        return duration / 2
    return clamp_seconds(min(duration * DEFAULT_FRACTION, MAX_SECONDS), duration)


def clamp_seconds(seconds: float, duration: float) -> float:
    if duration <= 0:
        return 0.0
    return min(max(seconds, 0.0), max(duration - 0.5, 0.0))


def cover_seconds_for(photo: Photo) -> float:
    duration = video_seconds(photo)
    if photo.cover_seconds is not None:
        return clamp_seconds(float(photo.cover_seconds), duration)
    return default_cover_seconds(duration)


def alternate_cover_seconds(duration: float, current: float) -> list[float]:
    if duration <= 0:
        return [0.0]
    choices = [
        clamp_seconds(duration * fraction, duration) for fraction in ALTERNATE_FRACTIONS
    ]
    return [seconds for seconds in choices if abs(seconds - current) >= 1.0]
