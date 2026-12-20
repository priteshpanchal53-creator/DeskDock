"""Real Windows shortcut & hotkey executor for DeskDock (allowlist-only).

Security rule:
- Receives a validated shortcut dict looked up from `%APPDATA%\\DeskDock\\shortcuts.json`.
- NEVER executes strings or paths sent by the phone client.
- Uses standard-library `ctypes` (`user32.keybd_event`, `LockWorkStation`) and `webbrowser`
  — zero extra dependencies, works reliably inside PyInstaller `.exe`.
"""

from __future__ import annotations

import ctypes
import logging
import os
import shlex
import subprocess
import sys
import time
import webbrowser
from typing import Any

logger = logging.getLogger("deskdock.actions")

KEYEVENTF_EXTENDEDKEY = 0x0001
KEYEVENTF_KEYUP = 0x0002

# Windows Virtual-Key codes (https://learn.microsoft.com/windows/win32/inputdev/virtual-key-codes)
_VK_MAP: dict[str, int] = {
    "ctrl": 0x11,
    "control": 0x11,
    "shift": 0x10,
    "alt": 0x12,
    "win": 0x5B,
    "lwin": 0x5B,
    "super": 0x5B,
    "meta": 0x5B,
    "esc": 0x1B,
    "escape": 0x1B,
    "tab": 0x09,
    "enter": 0x0D,
    "return": 0x0D,
    "space": 0x20,
    "backspace": 0x08,
    "delete": 0x2E,
    "del": 0x2E,
    "home": 0x24,
    "end": 0x23,
    "pageup": 0x21,
    "pagedown": 0x22,
    "left": 0x25,
    "up": 0x26,
    "right": 0x27,
    "down": 0x28,
    "printscreen": 0x2C,
    "prtsc": 0x2C,
    "snapshot": 0x2C,
    "vol_mute": 0xAD,
    "vol_down": 0xAE,
    "vol_up": 0xAF,
    "media_next": 0xB0,
    "media_prev": 0xB1,
    "media_stop": 0xB2,
    "media_play_pause": 0xB3,
}

# Add A-Z, 0-9, and F1-F12
for _c in "abcdefghijklmnopqrstuvwxyz":
    _VK_MAP[_c] = ord(_c.upper())
for _d in "0123456789":
    _VK_MAP[_d] = ord(_d)
for _n in range(1, 13):
    _VK_MAP[f"f{_n}"] = 0x6F + _n

_EXTENDED_KEYS = {
    0x5B,  # LWIN
    0x2C,  # PRINTSCREEN
    0x2E,  # DELETE
    0x24,  # HOME
    0x23,  # END
    0x21,  # PGUP
    0x22,  # PGDN
    0x25, 0x26, 0x27, 0x28,  # ARROWS
    0xAD, 0xAE, 0xAF, 0xB0, 0xB1, 0xB2, 0xB3,  # MEDIA/VOL
}


def _send_vk(vk: int, key_up: bool = False) -> None:
    flags = 0
    if vk in _EXTENDED_KEYS:
        flags |= KEYEVENTF_EXTENDEDKEY
    if key_up:
        flags |= KEYEVENTF_KEYUP
    ctypes.windll.user32.keybd_event(vk, 0, flags, 0)


def send_hotkey(keys: list[str]) -> tuple[bool, str]:
    """Press a hotkey chord (e.g. `['win', 'd']`) on Windows."""
    if sys.platform != "win32":
        return False, "Hotkeys are supported on Windows only."
    if not keys:
        return False, "No keys configured for this shortcut."

    vks: list[int] = []
    for raw in keys:
        name = raw.strip().lower()
        vk = _VK_MAP.get(name)
        if vk is None:
            return False, f"Unknown key name: {raw}"
        vks.append(vk)

    for vk in vks:
        _send_vk(vk, key_up=False)
        time.sleep(0.02)
    time.sleep(0.04)
    for vk in reversed(vks):
        _send_vk(vk, key_up=True)
        time.sleep(0.015)

    return True, f"Sent {' + '.join(keys)}"


def _run_system_command(cmd: str) -> tuple[bool, str]:
    key = cmd.strip().lower()
    if key == "lock_workstation":
        ok = bool(ctypes.windll.user32.LockWorkStation())
        return (True, "PC locked.") if ok else (False, "LockWorkStation failed.")
    if key == "toggle_mute":
        return send_hotkey(["vol_mute"])
    if key == "media_play_pause":
        return send_hotkey(["media_play_pause"])
    if key == "media_next":
        return send_hotkey(["media_next"])
    if key == "media_prev":
        return send_hotkey(["media_prev"])
    if key == "volume_up":
        return send_hotkey(["vol_up"])
    if key == "volume_down":
        return send_hotkey(["vol_down"])
    if key == "show_desktop":
        return send_hotkey(["win", "d"])
    if key == "task_manager":
        subprocess.Popen(["taskmgr.exe"], shell=False)
        return True, "Opened Task Manager."
    if key == "screenshot":
        return send_hotkey(["win", "printscreen"])
    if key == "snipping_tool":
        return send_hotkey(["win", "shift", "s"])
    if key == "file_explorer":
        subprocess.Popen(["explorer.exe"], shell=False)
        return True, "Opened File Explorer."
    if key == "settings":
        os.startfile("ms-settings:")  # type: ignore[attr-defined]
        return True, "Opened Windows Settings."
    return False, f"Unknown system command: {cmd}"


def execute_shortcut(shortcut: dict[str, Any], *, dry_run: bool = False) -> tuple[bool, str]:
    """Execute one allowlisted shortcut entry from `shortcuts.json`."""
    sc_id = str(shortcut.get("id", ""))
    sc_type = str(shortcut.get("type", "hotkey"))
    label = str(shortcut.get("label", sc_id))

    if dry_run:
        return True, f"Dry-run validated: {label}"

    try:
        if sc_type == "hotkey":
            keys = shortcut.get("keys")
            if isinstance(keys, list) and keys:
                return send_hotkey([str(k) for k in keys])
            return False, f"No keys defined for {label}."

        if sc_type == "system":
            cmd = shortcut.get("command")
            if isinstance(cmd, str) and cmd.strip():
                return _run_system_command(cmd)
            keys = shortcut.get("keys")
            if isinstance(keys, list) and keys:
                return send_hotkey([str(k) for k in keys])
            return _run_system_command(sc_id)

        if sc_type == "open_url":
            url = str(shortcut.get("url", "")).strip()
            if not (url.startswith("http://") or url.startswith("https://")):
                return False, "Only http:// or https:// URLs are allowed."
            webbrowser.open(url)
            return True, f"Opened {url}"

        if sc_type == "macro":
            cmd = str(shortcut.get("command", "")).strip()
            if not cmd:
                return False, "Empty macro command."
            args = shlex.split(cmd, posix=False)
            subprocess.Popen(args, shell=False)
            return True, f"Started macro: {label}"

        if sc_type == "app":
            cmd = str(shortcut.get("command", "")).strip()
            if not cmd:
                return False, f"No app path or command configured for {label}."
            # Support Windows URI schemes (e.g. spotify:, calculator:) or .lnk shortcuts via os.startfile
            if (":" in cmd and not (len(cmd) > 1 and cmd[1] == ":")) or cmd.lower().endswith(".lnk"):
                os.startfile(cmd)  # type: ignore[attr-defined]
            else:
                args = shlex.split(cmd, posix=False)
                subprocess.Popen(args, shell=False)
            return True, f"Launched {label}"

        return False, f"Unsupported shortcut type: {sc_type}"
    except Exception as exc:
        logger.warning("Failed to execute shortcut '%s': %s", sc_id, exc)
        return False, str(exc)
