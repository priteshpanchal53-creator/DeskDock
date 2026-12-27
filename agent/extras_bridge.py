"""Opt-in Clipboard History and in-memory Computer Time tracker for DeskDock."""

from __future__ import annotations

import ctypes
from ctypes import wintypes
import time
from typing import Any

import psutil

user32 = ctypes.windll.user32
kernel32 = ctypes.windll.kernel32

CF_UNICODETEXT = 13
GMEM_MOVEABLE = 0x0002
GMEM_ZEROINIT = 0x0040

# Explicit 64-bit-safe ctypes signatures (prevents HANDLE/LPVOID truncation to 32-bit c_int!)
user32.OpenClipboard.argtypes = [wintypes.HWND]
user32.OpenClipboard.restype = wintypes.BOOL
user32.CloseClipboard.argtypes = []
user32.CloseClipboard.restype = wintypes.BOOL
user32.EmptyClipboard.argtypes = []
user32.EmptyClipboard.restype = wintypes.BOOL
user32.IsClipboardFormatAvailable.argtypes = [wintypes.UINT]
user32.IsClipboardFormatAvailable.restype = wintypes.BOOL
user32.RegisterClipboardFormatW.argtypes = [wintypes.LPCWSTR]
user32.RegisterClipboardFormatW.restype = wintypes.UINT
user32.GetClipboardData.argtypes = [wintypes.UINT]
user32.GetClipboardData.restype = wintypes.HANDLE
user32.SetClipboardData.argtypes = [wintypes.UINT, wintypes.HANDLE]
user32.SetClipboardData.restype = wintypes.HANDLE

kernel32.GlobalAlloc.argtypes = [wintypes.UINT, ctypes.c_size_t]
kernel32.GlobalAlloc.restype = wintypes.HGLOBAL
kernel32.GlobalLock.argtypes = [wintypes.HGLOBAL]
kernel32.GlobalLock.restype = wintypes.LPVOID
kernel32.GlobalUnlock.argtypes = [wintypes.HGLOBAL]
kernel32.GlobalUnlock.restype = wintypes.BOOL
kernel32.GlobalFree.argtypes = [wintypes.HGLOBAL]
kernel32.GlobalFree.restype = wintypes.HGLOBAL


def _read_clipboard_text() -> str | None:
    if not user32.OpenClipboard(None):
        return None
    try:
        # Respect Windows private/excluded clipboard flags (e.g. password managers)
        for fmt_name in ("ExcludeClipboardContentFromMonitorProcessing",):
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
    h_mem = None
    try:
        user32.EmptyClipboard()
        data = (text + "\0").encode("utf-16-le")
        h_mem = kernel32.GlobalAlloc(GMEM_MOVEABLE | GMEM_ZEROINIT, len(data))
        if not h_mem:
            return False
        ptr = kernel32.GlobalLock(h_mem)
        if not ptr:
            kernel32.GlobalFree(h_mem)
            return False
        ctypes.memmove(ptr, data, len(data))
        kernel32.GlobalUnlock(h_mem)
        if not user32.SetClipboardData(CF_UNICODETEXT, h_mem):
            kernel32.GlobalFree(h_mem)
            return False
        h_mem = None  # ownership transferred to Windows clipboard
        return True
    except Exception:
        if h_mem:
            kernel32.GlobalFree(h_mem)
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
        self._discord_running: bool = False
        self._last_discord_check: float = 0.0

    def set_clipboard_enabled(self, enabled: bool) -> None:
        self.clipboard_enabled = bool(enabled)
        if not self.clipboard_enabled:
            self._clipboard_items = []
            self._last_clip = ""
        else:
            # Immediately capture current clipboard text when turned on
            text = _read_clipboard_text()
            if text:
                self._last_clip = text
                self._clipboard_items = [text] + [c for c in self._clipboard_items if c != text][:9]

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

        if now - self._last_discord_check >= 2.5:
            self._last_discord_check = now
            running = False
            try:
                for proc in psutil.process_iter(["name"]):
                    name = (proc.info.get("name") or "").lower()
                    if "discord" in name and name.endswith(".exe"):
                        running = True
                        break
            except Exception:
                running = False
            self._discord_running = running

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
            "discord": {
                "running": self._discord_running,
                "status": "running" if self._discord_running else "offline",
            },
        }
