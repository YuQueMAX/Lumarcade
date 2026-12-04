import logging

from django.core.management.base import BaseCommand

from api.models import Thumbnail
from api.models.thumbnail import GRID_SQUARE_DIR
from api.thumbnails import render

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = "Make the 250px still of every video that has none yet."

    def handle(self, *args: object, **options: object) -> None:
        made = 0
        failed = 0
        for thumbnail in Thumbnail.objects.filter(photo__video=True).select_related("photo"):
            if render.does_static_thumbnail_exist(GRID_SQUARE_DIR, thumbnail.photo.image_hash):
                continue
            try:
                render.create_video_posters(thumbnail)
            except (OSError, ValueError) as error:
                logger.warning("could not make the 250px poster of %s: %s", thumbnail.photo.image_hash, error)
                failed += 1
                continue
            thumbnail.save(update_fields=["video_poster"])
            made += 1
        self.stdout.write(f"made {made} 250px posters, {failed} failed")
