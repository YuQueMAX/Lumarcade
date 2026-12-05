"""The Windows "run at logon" value of the standalone build (librephotos/autostart.py).

The registry is faked: a dict of values under one key, so every change to the
one value name is checked on every platform.
"""

import sys
import types
import unittest
from contextlib import ExitStack
from unittest.mock import patch

from django.test import SimpleTestCase

from librephotos import autostart

HKEY_CURRENT_USER = 0x80000001
KEY_SET_VALUE = 0x0002
KEY_QUERY_VALUE = 0x0001
REG_SZ = 1


def fake_registry(values: dict[str, str]) -> types.SimpleNamespace:
    """The calls autostart makes, over ``values`` as one registry key."""

    def open_key(hive: int, path: str, reserved: int = 0, access: int = 0):
        if hive != HKEY_CURRENT_USER or path != autostart.RUN_KEY:
            raise FileNotFoundError(path)
        return values

    def close_key(key: dict[str, str]) -> None:
        pass

    def set_value(key: dict[str, str], name, reserved, kind, value) -> None:
        key[name] = value

    def query_value(key: dict[str, str], name):
        if name not in key:
            raise FileNotFoundError(name)
        return key[name], REG_SZ

    def delete_value(key: dict[str, str], name) -> None:
        if name not in key:
            raise FileNotFoundError(name)
        del key[name]

    return types.SimpleNamespace(
        HKEY_CURRENT_USER=HKEY_CURRENT_USER,
        KEY_SET_VALUE=KEY_SET_VALUE,
        KEY_QUERY_VALUE=KEY_QUERY_VALUE,
        REG_SZ=REG_SZ,
        OpenKey=open_key,
        CloseKey=close_key,
        SetValueEx=set_value,
        QueryValueEx=query_value,
        DeleteValue=delete_value,
    )


class AutostartTest(SimpleTestCase):
    def setUp(self) -> None:
        self.values: dict[str, str] = {}

    def as_windows(self):
        stack = ExitStack()
        stack.enter_context(patch.object(sys, "platform", "win32"))
        stack.enter_context(
            patch.object(autostart, "_winreg", lambda: fake_registry(self.values))
        )
        return stack

    def test_enabling_writes_the_new_value_and_drops_the_old_one(self):
        self.values[autostart.LEGACY_VALUE_NAME] = "old command"
        with self.as_windows():
            autostart.enable(r"C:\Lumarcade\librephotos.exe", r"D:\librephotos\data")

        self.assertIn(autostart.VALUE_NAME, self.values)
        self.assertNotIn(autostart.LEGACY_VALUE_NAME, self.values)
        self.assertIn("--data-dir", self.values[autostart.VALUE_NAME])

    def test_disabling_removes_both_values(self):
        self.values[autostart.VALUE_NAME] = "command"
        self.values[autostart.LEGACY_VALUE_NAME] = "old command"
        with self.as_windows():
            autostart.disable()

        self.assertEqual(self.values, {})

    def test_disabling_without_the_key_is_no_error(self):
        with self.as_windows():
            autostart.disable()

        self.assertEqual(self.values, {})

    def test_a_value_set_by_the_build_before_the_rename_shows_as_on(self):
        self.values[autostart.LEGACY_VALUE_NAME] = "old command"
        with self.as_windows():
            self.assertTrue(autostart.is_enabled())

    def test_the_new_value_shows_as_on(self):
        self.values[autostart.VALUE_NAME] = "command"
        with self.as_windows():
            self.assertTrue(autostart.is_enabled())

    def test_no_value_is_off(self):
        with self.as_windows():
            self.assertFalse(autostart.is_enabled())

    @unittest.skipUnless(sys.platform != "win32", "the platform itself is Windows")
    def test_another_platform_has_no_registry(self):
        self.assertFalse(autostart.is_enabled())
        autostart.disable()
        autostart.enable("x", None)
