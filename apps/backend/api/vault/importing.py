"""Move library photos into the private space by reference (2026-12-04).

A library row is an index over a file; copying the bytes into the vault would double the disk and
leave the library's copy behind. Each imported photo becomes a vault item that names its file and
points back at the photo, and the photo leaves the library's lists. Removing the item puts the photo
back, because nothing was ever moved.
"""

from __future__ import annotations

import logging
import os

from django.utils import timezone

from api.mime import VIDEO_EXTENSIONS, extension
from api.models.photo import Photo
from api.models.user import User
from api.vault import thumbnails
from api.vault.models import VaultAlbum, VaultItem

logger = logging.getLogger(__name__)


def _main_path(photo: Photo) -> str | None:
    main = photo.main_file
    if main is None or not main.path:
        return None
    return main.path if os.path.exists(main.path) else None


def import_photos(
    owner: User, album: VaultAlbum | None, photos: list[Photo]
) -> dict[str, list[str] | int]:
    """Make a vault item for each photo that still has a file, and hide the photo.

    Returns how many were imported and which were skipped (no file on disk, or already in the
    vault), named by image hash as the request named them. Nothing is copied: the item names the
    photo's file.
    """
    already = set(
        VaultItem.objects.owned_by(owner)
        .filter(photo_id__in=[photo.pk for photo in photos])
        .values_list("photo_id", flat=True)
    )
    imported: list[VaultItem] = []
    skipped: list[str] = []
    for photo in photos:
        path = _main_path(photo)
        if path is None or photo.pk in already:
            skipped.append(photo.image_hash)
            continue
        media_type = (
            VaultItem.VIDEO if extension(path) in VIDEO_EXTENSIONS else VaultItem.PHOTO
        )
        item = VaultItem.objects.create(
            album=album,
            owner=owner,
            name=os.path.basename(path),
            media_type=media_type,
            size=photo.size or 0,
            photo=photo,
            source_path=path,
        )
        thumbnails.make(item, path)
        imported.append(item)

    hid = list(imported)
    if hid:
        Photo.objects.filter(pk__in=[item.photo_id for item in hid]).update(
            out_of_library=True,
            out_of_library_at=timezone.now(),
            hidden=True,
            in_trashcan=False,
            trashed_at=None,
        )
    logger.info(
        "vault: imported %s photos into album %s, skipped %s",
        len(imported),
        album.pk if album is not None else None,
        len(skipped),
    )
    return {"imported": len(imported), "skipped": skipped}
