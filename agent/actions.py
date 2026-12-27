"""Real Windows shortcut & hotkey executor for DeskDock (allowlist-only).

Security rule:
- Receives a validated shortcut dict looked up from `%APPDATA%\\DeskDock\\shortcuts.json`.
- NEVER executes strings or paths sent by the phone client.
- Uses standard-library `ctypes` (`user32.keybd_event`, `LockWorkStation`) and `webbrowser`
  — zero extra dependencies, works reliably inside PyInstaller `.exe`.
"""

from __future__ import annotations

import ctypes
import json
import logging
import os
import shlex
import shutil
import subprocess
import sys
import time
import webbrowser
from pathlib import Path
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


_START_APPS_CACHE: dict[str, str] | None = None

_DESKTOP_APP_ALIASES: dict[str, tuple[str, ...]] = {
    "claude": ("claude",),
    "claude:": ("claude",),
    "https://claude.ai": ("claude",),
    "https://claude.ai/": ("claude",),
    "chatgpt": ("chatgpt", "openai"),
    "chatgpt:": ("chatgpt", "openai"),
    "https://chatgpt.com": ("chatgpt", "openai"),
    "https://chatgpt.com/": ("chatgpt", "openai"),
    "https://chat.openai.com": ("chatgpt", "openai"),
    "antigravity": ("antigravity",),
    "antigravity:": ("antigravity",),
}


def _load_start_apps() -> dict[str, str]:
    """Lazily query Windows Start Menu AppIDs once and cache them for the session."""
    global _START_APPS_CACHE
    if _START_APPS_CACHE is not None:
        return _START_APPS_CACHE
    mapping: dict[str, str] = {}
    if sys.platform == "win32":
        try:
            flags = getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000)
            proc = subprocess.run(
                [
                    "powershell",
                    "-NoProfile",
                    "-NonInteractive",
                    "-Command",
                    "Get-StartApps | Select-Object Name, AppID | ConvertTo-Json -Compress",
                ],
                capture_output=True,
                text=True,
                timeout=8,
                creationflags=flags,
            )
            if proc.returncode == 0 and proc.stdout.strip():
                raw = json.loads(proc.stdout)
                entries = [raw] if isinstance(raw, dict) else (raw if isinstance(raw, list) else [])
                for entry in entries:
                    name = str(entry.get("Name", "")).strip().lower()
                    app_id = str(entry.get("AppID", "")).strip()
                    if name and app_id:
                        mapping[name] = app_id
        except Exception as exc:
            logger.debug("Get-StartApps lookup failed: %s", exc)
    _START_APPS_CACHE = mapping
    return mapping


def _resolve_windows_app_path(exe_name: str) -> str | None:
    """Look up a Windows executable in HKCU/HKLM App Paths registry (fixes chrome.exe, msedge.exe, etc.)."""
    if sys.platform != "win32":
        return None
    try:
        import winreg  # type: ignore[import-not-found]
    except ImportError:
        return None

    clean = exe_name.strip().strip('"')
    if not clean:
        return None
    candidates = [clean] if clean.lower().endswith(".exe") else [clean, f"{clean}.exe"]
    for name in candidates:
        subkey = rf"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\{name}"
        for hive in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
            try:
                with winreg.OpenKey(hive, subkey) as key:
                    val, _ = winreg.QueryValueEx(key, "")
                    path = str(val).strip().strip('"')
                    if path and os.path.isfile(path):
                        return path
            except OSError:
                continue
    return None


def _launch_desktop_app(cmd: str, label: str) -> tuple[bool, str] | None:
    """Resolve desktop app aliases (Claude, ChatGPT, Antigravity) to native PC apps."""
    key = cmd.strip().lower()
    hints = _DESKTOP_APP_ALIASES.get(key)
    if not hints:
        # Also catch apps configured by label even if command is blank or web URL
        label_key = label.strip().lower()
        if label_key in _DESKTOP_APP_ALIASES and (
            not key or key.startswith("http://") or key.startswith("https://")
        ):
            hints = _DESKTOP_APP_ALIASES[label_key]
    if not hints:
        return None

    # 1. Direct local installer path check for Antigravity
    if "antigravity" in hints:
        local_app = os.environ.get("LOCALAPPDATA", "")
        candidates = [
            Path(local_app) / "Programs" / "antigravity" / "Antigravity.exe",
            Path(local_app) / "Programs" / "Antigravity" / "Antigravity.exe",
        ]
        for exe in candidates:
            if exe.is_file():
                subprocess.Popen([str(exe)], shell=False, cwd=str(exe.parent))
                return True, f"Launched {label}"

    # 2. Windows Start Menu AppID (MSIX / Store / Squirrel / Electron)
    start_apps = _load_start_apps()
    for hint in hints:
        if hint in start_apps:
            os.startfile(f"shell:AppsFolder\\{start_apps[hint]}")  # type: ignore[attr-defined]
            return True, f"Launched {label}"
    for hint in hints:
        for name, app_id in start_apps.items():
            if hint in name and not app_id.lower().startswith("http"):
                os.startfile(f"shell:AppsFolder\\{app_id}")  # type: ignore[attr-defined]
                return True, f"Launched {label}"

    return False, f"{label} desktop app was not found on this PC."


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
            resolved_desktop = _launch_desktop_app(cmd, label)
            if resolved_desktop is not None:
                return resolved_desktop
            if not cmd:
                return False, f"No app path or command configured for {label}."
            # Support Windows URI schemes (e.g. spotify:, discord:, shell:AppsFolder\...) or .lnk shortcuts
            if (":" in cmd and not (len(cmd) > 1 and cmd[1] == ":")) or cmd.lower().endswith(".lnk"):
                os.startfile(cmd)  # type: ignore[attr-defined]
            else:
                args = shlex.split(cmd, posix=False)
                if args and not os.path.isabs(args[0]):
                    resolved = shutil.which(args[0]) or _resolve_windows_app_path(args[0])
                    if resolved:
                        args[0] = resolved
                        subprocess.Popen(args, shell=False, cwd=os.path.dirname(resolved) or None)
                        return True, f"Launched {label}"
                subprocess.Popen(args, shell=False)
            return True, f"Launched {label}"

        return False, f"Unsupported shortcut type: {sc_type}"
    except Exception as exc:
        logger.warning("Failed to execute shortcut '%s': %s", sc_id, exc)
        return False, str(exc)
