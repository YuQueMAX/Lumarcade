import logging

from django.core.management.base import BaseCommand

from api.models import Thumbnail
from api.models.thumbnail import GRID_SQUARE_DIR
from api.thumbnails import render

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = "Make the 250px grid square of every still photo that has none yet."

    def handle(self, *args: object, **options: object) -> None:
        made = 0
        failed = 0
        for thumbnail in Thumbnail.objects.filter(photo__video=False).select_related("photo"):
            photo_hash = thumbnail.photo.image_hash
            if render.does_static_thumbnail_exist(GRID_SQUARE_DIR, photo_hash):
                continue
            if render.big_thumbnail_size(photo_hash) is None:
                failed += 1
                continue
            try:
                render.create_static_thumbnails(
                    input_path=thumbnail.thumbnail_big.path,
                    hash=photo_hash,
                    output_paths=[GRID_SQUARE_DIR],
                )
            except (OSError, ValueError) as error:
                logger.warning("could not make the 250px square of %s: %s", photo_hash, error)
                failed += 1
                continue
            made += 1
        self.stdout.write(f"made {made} 250px squares, {failed} failed")
