"""``GET /api/photos/roam/`` (1.6.0.77): five at random, and the next five are new ones."""

from django.test import TestCase
from rest_framework.test import APIClient

from api.tests.utils import create_test_photo, create_test_user


class RoamTest(TestCase):
    def setUp(self):
        self.user = create_test_user()
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def roam(self, params: dict[str, object] | None = None) -> list[dict]:
        response = self.client.get("/api/photos/roam/", params or {})
        self.assertEqual(200, response.status_code, response.content[:200])
        return response.json()

    def test_it_draws_five_by_default(self):
        for _ in range(8):
            create_test_photo(owner=self.user)

        self.assertEqual(5, len(self.roam()))

    def test_a_bigger_count_is_clamped_to_the_library(self):
        for _ in range(3):
            create_test_photo(owner=self.user)

        self.assertEqual(3, len(self.roam({"count": 20})))

    def test_videos_only_draws_only_videos(self):
        video = create_test_photo(owner=self.user, video=True)
        create_test_photo(owner=self.user)

        drawn = self.roam({"videos_only": "true", "count": 20})

        self.assertEqual([str(video.pk)], [row["id"] for row in drawn])

    def test_excluded_ids_do_not_come_back(self):
        photos = [create_test_photo(owner=self.user) for _ in range(4)]
        excluded = [str(photo.pk) for photo in photos[:3]]

        drawn = self.roam({"count": 20, "exclude": excluded})

        self.assertEqual([str(photos[3].pk)], [row["id"] for row in drawn])

    def test_another_users_photos_are_not_drawn(self):
        create_test_photo(owner=create_test_user())

        self.assertEqual([], self.roam())

    def test_anonymous_is_refused(self):
        self.assertEqual(401, APIClient().get("/api/photos/roam/").status_code)

    def _create_oriented_videos(self):
        portrait_tall = create_test_photo(owner=self.user, video=True, aspect_ratio=0.5625)
        portrait_mid = create_test_photo(owner=self.user, video=True, aspect_ratio=0.75)
        landscape = create_test_photo(owner=self.user, video=True, aspect_ratio=1.777)
        square = create_test_photo(owner=self.user, video=True, aspect_ratio=1.0)
        return {
            "portrait_tall": str(portrait_tall.pk),
            "portrait_mid": str(portrait_mid.pk),
            "landscape": str(landscape.pk),
            "square": str(square.pk),
        }

    def test_orientation_portrait_filters_by_aspect_ratio(self):
        ids = self._create_oriented_videos()

        drawn = self.roam({"videos_only": "true", "orientation": "portrait", "count": 20})

        self.assertEqual(
            {ids["portrait_tall"], ids["portrait_mid"]},
            {row["id"] for row in drawn},
        )

    def test_orientation_landscape_includes_landscape_and_square(self):
        ids = self._create_oriented_videos()

        drawn = self.roam({"videos_only": "true", "orientation": "landscape", "count": 20})

        self.assertEqual(
            {ids["landscape"], ids["square"]},
            {row["id"] for row in drawn},
        )

    def test_orientation_all_and_default_return_all(self):
        ids = self._create_oriented_videos()
        expected = set(ids.values())

        drawn_all = self.roam({"videos_only": "true", "orientation": "all", "count": 20})
        drawn_default = self.roam({"videos_only": "true", "count": 20})

        self.assertEqual(expected, {row["id"] for row in drawn_all})
        self.assertEqual(expected, {row["id"] for row in drawn_default})

    def test_orientation_invalid_value_returns_400(self):
        response = self.client.get("/api/photos/roam/", {"orientation": "diagonal"})
        self.assertEqual(400, response.status_code)
