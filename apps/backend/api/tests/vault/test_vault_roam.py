"""``GET /api/vault/roam/``: a random handful of the private space, and the next one is new.

The batch is drawn from the requester's own unlocked space, one album or the
whole of it, never from trashed items and never from another account's items.
"""

from __future__ import annotations

from typing import Any

from api.tests.vault.test_vault_security import VaultTestCase


class VaultRoamTest(VaultTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.set_passphrase()
        self.token = self.unlock()
        self.album_id = self.create_album(self.token, "Private")
        self.photo_ids = [
            self.upload(self.token, self.album_id, f"photo-{index}.jpg")
            for index in range(6)
        ]
        self.video_id = self.upload(self.token, self.album_id, "clip.mp4")
        self.other_album = self.create_album(self.token, "Elsewhere")
        self.other_id = self.upload(self.token, self.other_album, "other.jpg")

    def roam(
        self, params: dict[str, object] | None = None, token: str | None = None
    ) -> list[dict[str, Any]]:
        response = self.client.get(
            "/api/vault/roam/",
            params or {},
            HTTP_X_VAULT_TOKEN=token if token is not None else self.token,
        )
        self.assertEqual(response.status_code, 200, response.content)
        return list(response.json())

    def test_a_batch_of_ten_is_the_whole_space_when_it_holds_less(self) -> None:
        self.assertEqual(8, len(self.roam()))

    def test_the_count_is_clamped_to_the_space(self) -> None:
        self.assertEqual(1, len(self.roam({"count": 1})))
        self.assertEqual(8, len(self.roam({"count": 999})))

    def test_the_draw_holds_every_kind_of_file(self) -> None:
        drawn = self.roam()
        self.assertEqual(
            {self.video_id},
            {row["id"] for row in drawn if row["media_type"] == "video"},
        )

    def test_videos_only_draws_the_video(self) -> None:
        drawn = self.roam({"videos_only": "true"})
        self.assertEqual([self.video_id], [row["id"] for row in drawn])

    def test_exclude_skips_the_ids_the_page_showed(self) -> None:
        drawn = self.roam()
        shown = [row["id"] for row in drawn]
        again = self.roam({"exclude": shown})
        self.assertEqual([], again)

    def test_one_album_narrows_the_draw(self) -> None:
        drawn = self.roam({"album_id": self.other_album})
        self.assertEqual([self.other_id], [row["id"] for row in drawn])

    def test_trashed_items_are_never_drawn(self) -> None:
        response = self.client.post(
            "/api/vault/items/trash/",
            {"item_ids": [self.video_id], "trashed": True},
            content_type="application/json",
            HTTP_X_VAULT_TOKEN=self.token,
        )
        self.assertEqual(response.status_code, 200, response.content)
        drawn = self.roam()
        self.assertNotIn(self.video_id, [row["id"] for row in drawn])

    def test_each_row_carries_signed_addresses_for_the_file_and_the_still(
        self,
    ) -> None:
        for row in self.roam():
            self.assertIn("sig=", str(row["file_url"]))
            if row["has_thumb"]:
                self.assertIn("sig=", str(row["thumb_url"]))

    def test_an_empty_space_draws_nothing(self) -> None:
        empty = self.create_album(self.token, "Empty")
        drawn = self.roam({"album_id": empty})
        self.assertEqual([], drawn)

    def test_a_locked_space_is_refused(self) -> None:
        response = self.client.get("/api/vault/roam/")
        self.assertEqual(403, response.status_code)

    def test_another_account_holding_the_grant_gets_nothing(self) -> None:
        self.login(self.other)
        response = self.client.get("/api/vault/roam/", HTTP_X_VAULT_TOKEN=self.token)
        self.assertEqual(403, response.status_code)

    def test_an_album_outside_the_space_is_not_found(self) -> None:
        response = self.client.get(
            "/api/vault/roam/",
            {"album_id": self.other_album + 1000},
            HTTP_X_VAULT_TOKEN=self.token,
        )
        self.assertEqual(404, response.status_code)
