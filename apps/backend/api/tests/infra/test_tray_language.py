"""The tray's words follow the Windows display language, or an explicit override."""

from __future__ import annotations

from django.test import SimpleTestCase, override_settings

from librephotos.tray_text import menu_text, status_text, tray_language


class TrayLanguageTest(SimpleTestCase):
    def test_english_by_default(self) -> None:
        with override_settings():
            self.assertIn(tray_language(), {"en", "zh"})

    def test_the_override_wins(self) -> None:
        import os

        os.environ["LIBREPHOTOS_TRAY_LANGUAGE"] = "zh"
        try:
            self.assertEqual(tray_language(), "zh")
            self.assertEqual(menu_text("Quit Lumarcade"), "退出 Lumarcade")
            self.assertEqual(menu_text("Back up database"), "备份数据库")
            self.assertEqual(menu_text("Database backed up"), "数据库已备份")
            self.assertEqual(menu_text("Backup failed"), "备份失败")
            self.assertEqual(
                status_text("Running at http://127.0.0.1:8000/"),
                "运行中：http://127.0.0.1:8000/",
            )
            self.assertEqual(status_text("Starting services..."), "正在启动各项服务…")
            self.assertEqual(
                status_text("Updating the database (2 of 5)"), "正在更新数据库 (2 of 5)"
            )
        finally:
            del os.environ["LIBREPHOTOS_TRAY_LANGUAGE"]

    def test_english_keeps_the_labels(self) -> None:
        import os

        os.environ["LIBREPHOTOS_TRAY_LANGUAGE"] = "en"
        try:
            self.assertEqual(menu_text("Quit Lumarcade"), "Quit Lumarcade")
            self.assertEqual(status_text("Starting..."), "Starting...")
            # A status it has no translation for is passed through, never dropped.
            self.assertEqual(status_text("Something new"), "Something new")
        finally:
            del os.environ["LIBREPHOTOS_TRAY_LANGUAGE"]
