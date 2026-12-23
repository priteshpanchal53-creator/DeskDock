"""Opt-in Clipboard History and in-memory Computer Time tracker for DeskDock."""

from __future__ import annotations

import ctypes
import time
from typing import Any

user32 = ctypes.windll.user32
kernel32 = ctypes.windll.kernel32

CF_UNICODETEXT = 13


def _read_clipboard_text() -> str | None:
    if not user32.OpenClipboard(None):
        return None
    try:
        # Skip Windows private/cloud clipboard formats if marked
        for fmt_name in ("ClipboardMonitorCanIncludeInHistory", "ExcludeClipboardContentFromMonitorProcessing"):
            fmt = user32.RegisterClipboardFormatW(fmt_name)
            if fmt and user32.IsClipboardFormatAvailable(fmt):
                return None
        if not user32.IsClipboardFormatAvailable(CF_UNICODETEXT):
            return None
        handle = user32.GetClipboardData(CF_UNICODETEXT)
        if not handle:
            return None
        ptr = kernel32.GlobalLock(handle)
        if not ptr:
            return None
        try:
            text = ctypes.wstring_at(ptr)
            return text[:400] if text else None
        finally:
            kernel32.GlobalUnlock(handle)
    except Exception:
        return None
    finally:
        user32.CloseClipboard()


def _write_clipboard_text(text: str) -> bool:
    if not user32.OpenClipboard(None):
        return False
    try:
        user32.EmptyClipboard()
        data = (text + "\0").encode("utf-16-le")
        h_mem = kernel32.GlobalAlloc(0x0042, len(data))
        if not h_mem:
            return False
        ptr = kernel32.GlobalLock(h_mem)
        if not ptr:
            return False
        ctypes.memmove(ptr, data, len(data))
        kernel32.GlobalUnlock(h_mem)
        user32.SetClipboardData(CF_UNICODETEXT, h_mem)
        return True
    except Exception:
        return False
    finally:
        user32.CloseClipboard()


class ExtrasBridge:
    """Tracks opt-in clipboard history (memory-only, max 10) and app screen time."""

    def __init__(self) -> None:
        self.clipboard_enabled: bool = False
        self._clipboard_items: list[str] = []
        self._last_clip: str = ""
        self._app_seconds: dict[str, float] = {}
        self._last_tick: float = time.monotonic()

    def set_clipboard_enabled(self, enabled: bool) -> None:
        self.clipboard_enabled = bool(enabled)
        if not self.clipboard_enabled:
            self._clipboard_items = []
            self._last_clip = ""

    def copy_history_item(self, index: int) -> bool:
        if 0 <= index < len(self._clipboard_items):
            text = self._clipboard_items[index]
            self._last_clip = text
            return _write_clipboard_text(text)
        return False

    def tick(self, foreground_app: str | None) -> None:
        now = time.monotonic()
        dt = max(0.0, min(5.0, now - self._last_tick))
        self._last_tick = now

        if foreground_app:
            app_key = foreground_app.strip()[:40]
            if app_key:
                self._app_seconds[app_key] = self._app_seconds.get(app_key, 0.0) + dt

        if self.clipboard_enabled:
            text = _read_clipboard_text()
            if text and text != self._last_clip:
                self._last_clip = text
                self._clipboard_items = [text] + [c for c in self._clipboard_items if c != text][:9]

    def snapshot(self) -> dict[str, Any]:
        total_sec = sum(self._app_seconds.values())
        top_apps = sorted(
            [{"app": k, "seconds": int(v)} for k, v in self._app_seconds.items()],
            key=lambda x: x["seconds"],
            reverse=True,
        )[:5]
        return {
            "clipboard_enabled": self.clipboard_enabled,
            "clipboard_items": list(self._clipboard_items),
            "computer_time": {
                "total_sec": int(total_sec),
                "top_apps": top_apps,
            },
        }
