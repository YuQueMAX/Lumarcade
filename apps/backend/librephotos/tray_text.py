"""The notification-area icon's words, in the language of this Windows install.

The tray is built before any web page exists, so it cannot read the site's
language setting; it follows the Windows display language instead. A machine
whose UI language starts with ``zh`` gets Chinese, everything else English,
and ``LIBREPHOTOS_TRAY_LANGUAGE=zh|en`` settles it by hand (the tests use it).
"""

from __future__ import annotations

import sys

from librephotos.env import env_str

CHINESE = "zh"


def tray_language() -> str:
    """``"zh"`` or ``"en"``: the override, else the Windows display language."""
    override = (env_str("LIBREPHOTOS_TRAY_LANGUAGE") or "").strip().lower()
    if override:
        return CHINESE if override.startswith("zh") else "en"
    if sys.platform != "win32":
        return "en"
    try:
        import ctypes

        # LANGID: the low ten bits are the primary language id; 0x04 is Chinese.
        langid = ctypes.windll.kernel32.GetUserDefaultUILanguage()
    except AttributeError, OSError:
        return "en"
    return CHINESE if (int(langid) & 0x3FF) == 0x04 else "en"


def tr(english: str, chinese: str) -> str:
    return chinese if tray_language() == CHINESE else english


# The menu items and statuses the tray shows, both spellings.
MENU = {
    "Open Lumarcade": "打开 Lumarcade",
    "Check for updates": "检查更新",
    "Open data folder": "打开数据文件夹",
    "Open logs": "打开日志",
    "Quit Lumarcade": "退出 Lumarcade",
    # 1.6.0.20 LAN sharing
    "LAN address: ": "局域网地址：",
    "Copy LAN address": "复制局域网地址",
    "Open on this phone/device": "在本机/其他设备打开",
    "Firewall help": "防火墙帮助",
    "Start Lumarcade when Windows starts": "开机自启 Lumarcade",
    "Stop starting Lumarcade when Windows starts": "取消开机自启 Lumarcade",
    # 1.6.0.29: the one-click database backup
    "Back up database": "备份数据库",
    "Database backed up": "数据库已备份",
    "Backup failed": "备份失败",
    # 1.6.0.31: the copy to another disk
    "Backed up, but not copied off the disk": "已备份，但没能复制到另一位置",
}

_STATUS_PREFIXES = (
    ("Starting services...", "正在启动各项服务…"),
    ("Starting...", "正在启动…"),
    ("Setting up the database", "正在初始化数据库"),
    ("Updating the database", "正在更新数据库"),
    ("Waiting for Lumarcade to finish starting...", "等待 Lumarcade 启动完成…"),
    ("Running at ", "运行中："),
)


def menu_text(english: str) -> str:
    return tr(english, MENU.get(english, english))


def status_text(text: str) -> str:
    """A status the tray shows, in the tray's language; unknown text is kept."""
    if tray_language() != CHINESE:
        return text
    for english, chinese in _STATUS_PREFIXES:
        if text.startswith(english):
            return chinese + text[len(english) :]
    return text
