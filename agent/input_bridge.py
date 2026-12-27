"""Safe Windows mouse (Trackpad), keyboard, and browser-tab input controller via ctypes SendInput."""

from __future__ import annotations

import ctypes
from ctypes import wintypes

from .actions import send_hotkey

user32 = ctypes.windll.user32

INPUT_MOUSE = 0
INPUT_KEYBOARD = 1

MOUSEEVENTF_MOVE = 0x0001
MOUSEEVENTF_LEFTDOWN = 0x0002
MOUSEEVENTF_LEFTUP = 0x0004
MOUSEEVENTF_RIGHTDOWN = 0x0008
MOUSEEVENTF_RIGHTUP = 0x0010
MOUSEEVENTF_WHEEL = 0x0800

KEYEVENTF_KEYUP = 0x0002
KEYEVENTF_UNICODE = 0x0004

ULONG_PTR = ctypes.c_size_t


class MOUSEINPUT(ctypes.Structure):
    _fields_ = [
        ("dx", wintypes.LONG),
        ("dy", wintypes.LONG),
        ("mouseData", wintypes.DWORD),
        ("dwFlags", wintypes.DWORD),
        ("time", wintypes.DWORD),
        ("dwExtraInfo", ULONG_PTR),
    ]


class KEYBDINPUT(ctypes.Structure):
    _fields_ = [
        ("wVk", wintypes.WORD),
        ("wScan", wintypes.WORD),
        ("dwFlags", wintypes.DWORD),
        ("time", wintypes.DWORD),
        ("dwExtraInfo", ULONG_PTR),
    ]


class _INPUT_UNION(ctypes.Union):
    _fields_ = [("mi", MOUSEINPUT), ("ki", KEYBDINPUT)]


class INPUT(ctypes.Structure):
    _anonymous_ = ("u",)
    _fields_ = [("type", wintypes.DWORD), ("u", _INPUT_UNION)]


def _send_mouse(flags: int, dx: int = 0, dy: int = 0, data: int = 0) -> None:
    inp = INPUT(type=INPUT_MOUSE, mi=MOUSEINPUT(dx=dx, dy=dy, mouseData=data, dwFlags=flags, time=0, dwExtraInfo=0))
    user32.SendInput(1, ctypes.byref(inp), ctypes.sizeof(INPUT))


def move_mouse(dx: float, dy: float) -> None:
    ix = max(-180, min(180, int(round(dx))))
    iy = max(-180, min(180, int(round(dy))))
    if ix != 0 or iy != 0:
        _send_mouse(MOUSEEVENTF_MOVE, dx=ix, dy=iy)


def click_mouse(button: str = "left") -> None:
    if button == "right":
        _send_mouse(MOUSEEVENTF_RIGHTDOWN)
        _send_mouse(MOUSEEVENTF_RIGHTUP)
    else:
        _send_mouse(MOUSEEVENTF_LEFTDOWN)
        _send_mouse(MOUSEEVENTF_LEFTUP)


def scroll_mouse(dy: float) -> None:
    amount = max(-600, min(600, int(round(dy))))
    if amount != 0:
        _send_mouse(MOUSEEVENTF_WHEEL, data=amount)


def type_unicode_text(text: str) -> None:
    """Type safe unicode text into the focused PC window (no command execution)."""
    clean = text[:200]
    for ch in clean:
        if ch == "\n":
            send_hotkey(["enter"])
            continue
        code = ord(ch)
        down = INPUT(type=INPUT_KEYBOARD, ki=KEYBDINPUT(wVk=0, wScan=code, dwFlags=KEYEVENTF_UNICODE, time=0, dwExtraInfo=0))
        up = INPUT(
            type=INPUT_KEYBOARD,
            ki=KEYBDINPUT(wVk=0, wScan=code, dwFlags=KEYEVENTF_UNICODE | KEYEVENTF_KEYUP, time=0, dwExtraInfo=0),
        )
        user32.SendInput(1, ctypes.byref(down), ctypes.sizeof(INPUT))
        user32.SendInput(1, ctypes.byref(up), ctypes.sizeof(INPUT))


_ALLOWED_KEYS = {
    "enter": ["enter"],
    "backspace": ["backspace"],
    "delete": ["delete"],
    "tab": ["tab"],
    "esc": ["esc"],
    "space": ["space"],
    "home": ["home"],
    "end": ["end"],
    "pageup": ["pageup"],
    "pagedown": ["pagedown"],
    "left": ["left"],
    "right": ["right"],
    "up": ["up"],
    "down": ["down"],
    "win": ["win"],
    "copy": ["ctrl", "c"],
    "paste": ["ctrl", "v"],
    "cut": ["ctrl", "x"],
    "undo": ["ctrl", "z"],
    "redo": ["ctrl", "y"],
    "select_all": ["ctrl", "a"],
    "alt_tab": ["alt", "tab"],
    "task_view": ["win", "tab"],
}


def press_special_key(key: str) -> bool:
    seq = _ALLOWED_KEYS.get(key.lower())
    if not seq:
        return False
    ok, _ = send_hotkey(seq)
    return ok


def browser_tab_action(op: str) -> tuple[bool, str]:
    mapping: dict[str, list[str]] = {
        "next_tab": ["ctrl", "tab"],
        "prev_tab": ["ctrl", "shift", "tab"],
        "new_tab": ["ctrl", "t"],
        "close_tab": ["ctrl", "w"],
        "reopen_tab": ["ctrl", "shift", "t"],
    }
    for n in range(1, 9):
        mapping[f"tab_{n}"] = ["ctrl", str(n)]
    seq = mapping.get(op)
    if not seq:
        return False, "Unknown browser tab action."
    return send_hotkey(seq)


def get_active_window_title() -> str:
    try:
        hwnd = user32.GetForegroundWindow()
        if not hwnd:
            return ""
        buf = ctypes.create_unicode_buffer(256)
        user32.GetWindowTextW(hwnd, buf, 256)
        return str(buf.value or "").strip()
    except Exception:
        return ""
