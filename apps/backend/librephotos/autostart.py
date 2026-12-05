"""Windows "run at logon" for the standalone build (1.6.0.20, LAN sharing).

A per-user registry run key (HKCU\\...\\Run), no admin and no service: the
machine is a personal desktop, not a server, so starting when the user logs on
is the right model. The command re-launches the binary with the same data
folder and (if it was bound to the LAN) --host 0.0.0.0, so the phone can
always reach it after a reboot. Windows-only; elsewhere the functions are
no-ops so tests and source runs stay green.

The registry module is imported at run time, not at the top of the file: mypy
checks this tree with ``platform = "linux"`` (what CI reports), where typeshed
marks ``winreg`` unavailable, so a direct import is untyped there. Nothing but
a Windows start reaches it.
"""

from __future__ import annotations

import importlib
import sys
import types

RUN_KEY = r"Software\Microsoft\Windows\CurrentVersion\Run"
VALUE_NAME = "Lumarcade"
LEGACY_VALUE_NAME = "LibrePhotos"


def _winreg() -> types.ModuleType:  # pragma: no cover - thin platform shim
    """The Windows registry module, looked up on a Windows start only."""
    return importlib.import_module("winreg")


def build_command(executable: str, data_dir: str | None, lan: bool) -> str:
    """The registry command string: relaunch with the data dir and LAN flag."""
    parts = [f'"{executable}"']
    if data_dir:
        parts.append(f'--data-dir "{data_dir}"')
    if lan:
        parts.extend(["run", "--host", "0.0.0.0"])
    else:
        parts.append("run")
    return " ".join(parts)


def enable(executable: str, data_dir: str | None = None, lan: bool = False) -> None:
    if sys.platform != "win32":
        return
    winreg = _winreg()
    key = winreg.OpenKey(
        winreg.HKEY_CURRENT_USER,
        RUN_KEY,
        0,
        winreg.KEY_SET_VALUE | winreg.KEY_QUERY_VALUE,
    )
    try:
        _delete(winreg, key, LEGACY_VALUE_NAME)
        winreg.SetValueEx(
            key, VALUE_NAME, 0, winreg.REG_SZ, build_command(executable, data_dir, lan)
        )
    finally:
        winreg.CloseKey(key)


def _delete(winreg: types.ModuleType, key: object, name: str) -> None:
    try:
        winreg.DeleteValue(key, name)
    except FileNotFoundError, OSError:
        pass


def disable() -> None:
    if sys.platform != "win32":
        return
    winreg = _winreg()
    try:
        key = winreg.OpenKey(
            winreg.HKEY_CURRENT_USER,
            RUN_KEY,
            0,
            winreg.KEY_SET_VALUE | winreg.KEY_QUERY_VALUE,
        )
    except FileNotFoundError:
        return
    try:
        _delete(winreg, key, VALUE_NAME)
        _delete(winreg, key, LEGACY_VALUE_NAME)
    finally:
        winreg.CloseKey(key)


def is_enabled() -> bool:
    if sys.platform != "win32":
        return False
    winreg = _winreg()
    try:
        key = winreg.OpenKey(
            winreg.HKEY_CURRENT_USER,
            RUN_KEY,
            0,
            winreg.KEY_SET_VALUE | winreg.KEY_QUERY_VALUE,
        )
    except FileNotFoundError, OSError:
        return False
    try:
        winreg.QueryValueEx(key, VALUE_NAME)
    except FileNotFoundError, OSError:
        try:
            winreg.QueryValueEx(key, LEGACY_VALUE_NAME)
        except FileNotFoundError, OSError:
            return False
    finally:
        winreg.CloseKey(key)
    return True
