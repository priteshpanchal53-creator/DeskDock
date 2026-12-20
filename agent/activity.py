"""Live PC activity detector for DeskDock's companion pet (Phase 8).

Uses standard-library `ctypes` against Windows `user32`/`kernel32` plus `psutil`:
- No paid APIs, no cloud, no telemetry, no extra dependencies.
- Usage-only descriptions (NO temperatures, NO fan RPM).
- Fails gracefully to basic load-based states if OS APIs are unavailable.
"""

from __future__ import annotations

import ctypes
import sys
from ctypes import wintypes

import psutil

from .schemas import ActivityPayload, ActivityState, LoadLevel

SLEEP_IDLE_SECONDS = 300
ACTIVE_INPUT_SECONDS = 4

_TYPING_HINTS = (
    "code",
    "cursor",
    "windsurf",
    "devenv",
    "pycharm",
    "webstorm",
    "idea",
    "notepad",
    "obsidian",
    "terminal",
    "powershell",
    "cmd",
    "wt",
    "slack",
    "discord",
    "teams",
    "word",
    "docs",
)

_GAME_HINTS = (
    "game",
    "steam",
    "epicgames",
    "valorant",
    "cs2",
    "fortnite",
    "cyberpunk",
    "eldenring",
    "minecraft",
    "roblox",
    "overwatch",
    "gta",
)


class _LASTINPUTINFO(ctypes.Structure):
    _fields_ = [
        ("cbSize", wintypes.UINT),
        ("dwTime", wintypes.DWORD),
    ]


def get_idle_seconds() -> int:
    """Return whole seconds since the last keyboard/mouse input on Windows."""
    if sys.platform != "win32":
        return 0
    try:
        info = _LASTINPUTINFO()
        info.cbSize = ctypes.sizeof(_LASTINPUTINFO)
        if not ctypes.windll.user32.GetLastInputInfo(ctypes.byref(info)):
            return 0
        tick = ctypes.windll.kernel32.GetTickCount()
        elapsed_ms = (tick - info.dwTime) & 0xFFFFFFFF
        return max(0, int(elapsed_ms // 1000))
    except Exception:
        return 0


def get_foreground_app() -> str | None:
    """Return the executable name (e.g., `Code.exe`) of the active foreground window."""
    if sys.platform != "win32":
        return None
    try:
        hwnd = ctypes.windll.user32.GetForegroundWindow()
        if not hwnd:
            return None
        pid = wintypes.DWORD()
        ctypes.windll.user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
        if not pid.value:
            return None
        return psutil.Process(pid.value).name()
    except Exception:
        return None


def _friendly_app_label(exe_name: str | None) -> str:
    if not exe_name:
        return "Desktop"
    base = exe_name.rsplit(".", 1)[0]
    mapping = {
        "Code": "VS Code",
        "WindowsTerminal": "Terminal",
        "explorer": "File Explorer",
        "chrome": "Chrome",
        "msedge": "Edge",
        "firefox": "Firefox",
    }
    return mapping.get(base, base)


def detect_activity(
    *,
    cpu_pct: float,
    ram_pct: float,
    gpu_pct: float | None,
    load_level: LoadLevel,
) -> ActivityPayload:
    """Classify current PC activity into one of the DeskDock pet states."""
    idle_sec = get_idle_seconds()
    fg_app = get_foreground_app()
    fg_low = (fg_app or "").lower()
    friendly = _friendly_app_label(fg_app)
    gpu_val = gpu_pct if gpu_pct is not None else 0.0

    is_game_app = any(h in fg_low for h in _GAME_HINTS)
    is_typing_app = any(h in fg_low for h in _TYPING_HINTS)

    state: ActivityState
    if idle_sec >= SLEEP_IDLE_SECONDS:
        state = "sleeping"
        headline = "PC Idle - Sleeping"
        subline = f"No input for {idle_sec // 60}m · CPU {cpu_pct:.0f}%"
    elif cpu_pct > 85.0 or ram_pct > 85.0:
        state = "high_load"
        headline = f"High Load - CPU {cpu_pct:.0f}%"
        subline = f"{friendly} · RAM {ram_pct:.0f}%" + (f" · GPU {gpu_val:.0f}%" if gpu_pct is not None else "")
    elif gpu_val >= 60.0 or (is_game_app and idle_sec < SLEEP_IDLE_SECONDS):
        state = "gaming"
        headline = f"Gaming - GPU {gpu_val:.0f}%" if gpu_pct is not None else f"Gaming - {friendly}"
        subline = f"{friendly} · CPU {cpu_pct:.0f}% · RAM {ram_pct:.0f}%"
    elif idle_sec <= ACTIVE_INPUT_SECONDS and is_typing_app:
        state = "typing"
        headline = f"Working in {friendly}"
        subline = f"CPU {cpu_pct:.0f}% · RAM {ram_pct:.0f}%"
    else:
        state = "idle"
        headline = f"Standing by - CPU {cpu_pct:.0f}%"
        subline = f"{friendly} · RAM {ram_pct:.0f}%" + (f" · GPU {gpu_val:.0f}%" if gpu_pct is not None else "")

    return ActivityPayload(
        state=state,
        foreground_app=fg_app,
        idle_sec=idle_sec,
        load_level=load_level,
        headline=headline,
        subline=subline,
    )
