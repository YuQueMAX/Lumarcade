from unittest.mock import patch

from django.test import TestCase

from api.models.scopes import set_private_door
from api.tests.utils import create_test_photo, create_test_user
from api.views.upload import UploadPhotosChunkedComplete


class PrivateUploadTest(TestCase):
    def setUp(self) -> None:
        self.user = create_test_user()
        self.photo = create_test_photo(owner=self.user)

    def import_photo(self, private: bool) -> None:
        view = UploadPhotosChunkedComplete()
        set_private_door(private)
        try:
            with (
                patch("api.views.upload.create_new_image", return_value=self.photo),
                patch("api.views.upload.enqueue_task"),
            ):
                view.import_photo(self.user, "/tmp/one.png")
        finally:
            set_private_door(False)
        self.photo.refresh_from_db()

    def test_an_upload_on_the_private_door_moves_out_of_the_library(self) -> None:
        self.import_photo(True)
        self.assertTrue(self.photo.out_of_library)
        self.assertTrue(self.photo.hidden)

    def test_an_upload_on_the_library_door_stays_in_the_library(self) -> None:
        self.import_photo(False)
        self.assertFalse(self.photo.out_of_library)
