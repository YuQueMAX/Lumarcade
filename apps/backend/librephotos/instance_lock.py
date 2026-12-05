"""One running standalone Lumarcade per data folder (#2316).

A second double-click used to start a second full instance while the first
was still migrating: it truncated the first one's console.log, ran migrate on
the same SQLite file, started duplicate sidecars and a second job cluster, and
on its way out stopped the first one's sidecars. The health check on the web
server port only answers once the first instance is fully up, minutes later
after an update, so it could not prevent any of that.

The lock is an OS file lock on ``<data folder>/librephotos.lock``, held for
the life of the process. The OS drops it when the process ends, however it
ends, so a crash leaves nothing stale behind. The file also says where the
holder serves, so a second start can open the browser there even when it was
given another ``--port``.
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import sys
import tempfile
import time
from typing import IO

logger = logging.getLogger(__name__)

LOCK_NAME = "librephotos.lock"
# Windows file locks are mandatory: a locked byte cannot be read by anyone
# else. The lock covers one byte far past the content, so the URL stays
# readable for the second start.
_LOCKED_OFFSET = 1 << 20
# Windows refuses the open while another process still holds the file, or a
# scanner is looking at it, and says so as ERROR_ACCESS_DENIED ("[Errno 13]
# Permission denied"). A start that was never going to work pays three short
# waits; one that raced a shutdown or a virus scan goes on.
LOCK_ATTEMPTS = 3
LOCK_RETRY_SECONDS = 0.25


class InstanceLockError(RuntimeError):
    """The lock file could not be opened, though nothing of ours holds it.

    The message box gets a sentence naming the file instead of a traceback:
    the usual causes are a Lumarcade that has not finished exiting and a
    security tool scanning the data folder.
    """

    def __init__(self, path: str) -> None:
        super().__init__(f"cannot open the instance lock file {path}")
        self.path = path


def lock_failure_message(path: str) -> str:
    return (
        "Lumarcade could not open its instance lock file:\n"
        f"{path}\n\n"
        "Another Lumarcade may still be running, or a security tool is "
        "scanning that file.\n"
        "End any leftover librephotos.exe and try again."
    )


def lock_failure_message_zh(path: str) -> str:
    return (
        "无法打开 Lumarcade 的实例锁文件：\n"
        f"{path}\n\n"
        "可能还有一个 Lumarcade 在运行，或安全软件正在扫描该文件。\n"
        "请结束残留的 librephotos.exe 后重试。"
    )


def _open_lock_file(path: str) -> IO[bytes]:
    """The lock file, opened for the process's life; see LOCK_ATTEMPTS."""
    last: PermissionError | None = None
    for attempt in range(LOCK_ATTEMPTS):
        try:
            return open(path, "a+b")  # noqa: SIM115 - held for the process's life
        except PermissionError as error:
            last = error
            if attempt + 1 < LOCK_ATTEMPTS:
                time.sleep(LOCK_RETRY_SECONDS * (attempt + 1))
    raise InstanceLockError(path) from last


def lock_path(data_dir: str) -> str:
    return os.path.join(data_dir, LOCK_NAME)


def try_lock(handle: IO[bytes]) -> bool:
    """Take an exclusive OS lock on ``handle`` without waiting; False when
    another handle holds it, in this process or another."""
    if sys.platform == "win32":
        import msvcrt

        handle.seek(_LOCKED_OFFSET)
        try:
            msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
        except OSError:
            return False
        return True
    import fcntl

    try:
        fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        return False
    return True


class InstanceLock:
    """The held lock; released when the process ends, or by ``release``."""

    def __init__(self, handle: IO[bytes] | None) -> None:
        self._handle = handle

    def release(self) -> None:
        # Closing the handle drops the lock on every platform. None when the
        # process runs without single-instance protection at all.
        if self._handle is not None:
            self._handle.close()


def _fallback_lock_path(data_dir: str) -> str:
    """A lock in the temporary folder for a data folder that refuses its own."""
    digest = hashlib.sha256(os.path.abspath(data_dir).encode("utf-8")).hexdigest()[:16]
    return os.path.join(tempfile.gettempdir(), f"librephotos-{digest}.lock")


def _acquire_fallback(data_dir: str, url: str) -> InstanceLock | None:
    try:
        handle = _open_lock_file(_fallback_lock_path(data_dir))
    except InstanceLockError:
        # Nothing writable anywhere: starting unprotected beats not starting at
        # all, and the server's port check still catches a second instance once
        # the first one answers.
        logger.warning("No instance lock file is writable; starting without one")
        return InstanceLock(None)
    return _hold(handle, url) or InstanceLock(None)


def _hold(handle: IO[bytes], url: str) -> InstanceLock | None:
    if not try_lock(handle):
        handle.close()
        return None
    handle.seek(0)
    handle.truncate()
    handle.write(json.dumps({"url": url, "pid": os.getpid()}).encode("utf-8"))
    handle.flush()
    return InstanceLock(handle)


def acquire(data_dir: str, url: str) -> InstanceLock | None:
    """Take the data folder's lock and record ``url`` in it, or return None
    when another process holds it. Writes nothing in that case.

    A data folder whose lock cannot be opened (a security tool holding it, a
    folder without write access) gets its lock in the temporary folder
    instead, and starts without one if that fails too: never being able to
    start is the worse outcome."""
    os.makedirs(data_dir, exist_ok=True)
    # "a+b": opening must not truncate what the holder wrote.
    try:
        handle = _open_lock_file(lock_path(data_dir))
    except InstanceLockError:
        logger.warning(
            "Cannot open the lock in %s; using the temporary folder", data_dir
        )
        return _acquire_fallback(data_dir, url)
    return _hold(handle, url)


def holder_url(data_dir: str) -> str | None:
    """Where the instance holding the lock serves, as it wrote it; None when
    the file is missing or unreadable."""
    try:
        with open(lock_path(data_dir), "rb") as handle:
            content = handle.read(4096)
    except OSError:
        return None
    try:
        record = json.loads(content.decode("utf-8"))
    except ValueError:
        return None
    url = record.get("url") if isinstance(record, dict) else None
    return url if isinstance(url, str) and url else None
