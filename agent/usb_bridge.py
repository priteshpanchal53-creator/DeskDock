"""USB `adb reverse` watcher & helper for DeskDock (Stage 2D).

Locates `adb` (Android platform-tools), watches connected Android phones,
sets up `adb reverse tcp:<phone_port> tcp:<phone_port>` so phones reach
the HTTPS/WSS server over the USB cable, and supports APK install/launch.
"""

from __future__ import annotations

import logging
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path
from typing import Any

logger = logging.getLogger("deskdock.usb")

ANDROID_PACKAGE = "com.deskdock.companion"
ANDROID_ACTIVITY = "com.deskdock.companion/.MainActivity"


def _subprocess_flags() -> int:
    if sys.platform == "win32":
        return getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000)
    return 0


def find_adb_executable() -> str | None:
    """Locate `adb` from bundled folder, PATH, or standard Android SDK paths."""
    candidates: list[Path] = []
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        candidates.append(Path(sys._MEIPASS) / "platform-tools" / "adb.exe")
    repo_root = Path(__file__).resolve().parent.parent
    candidates.append(repo_root / "platform-tools" / "adb.exe")

    which_adb = shutil.which("adb")
    if which_adb:
        candidates.append(Path(which_adb))

    local_app = os.environ.get("LOCALAPPDATA")
    if local_app:
        candidates.append(Path(local_app) / "Android" / "Sdk" / "platform-tools" / "adb.exe")
    candidates.append(Path("C:/platform-tools/adb.exe"))

    for c in candidates:
        if c.is_file():
            return str(c)
    return None


def find_apk_path() -> Path | None:
    """Locate built `DeskDock.apk` for one-click USB installation."""
    repo_root = Path(__file__).resolve().parent.parent
    candidates = [
        repo_root / "dist" / "DeskDock.apk",
        repo_root / "android" / "app" / "build" / "outputs" / "apk" / "debug" / "DeskDock.apk",
    ]
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        candidates.insert(0, Path(sys._MEIPASS) / "DeskDock.apk")
    for c in candidates:
        if c.is_file():
            return c
    return None


def parse_adb_devices(output: str) -> list[dict[str, Any]]:
    """Parse `adb devices -l` stdout into structured device entries."""
    devices: list[dict[str, Any]] = []
    for raw_line in output.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("List of devices") or line.startswith("*"):
            continue
        parts = line.split()
        if len(parts) < 2:
            continue
        serial = parts[0]
        adb_state = parts[1]
        model_match = re.search(r"model:([^\s]+)", line)
        model = model_match.group(1).replace("_", " ") if model_match else "Android Phone"

        if adb_state == "device":
            status = "authorized"
            hint = "USB debugging authorized."
        elif adb_state == "unauthorized":
            status = "detected"
            hint = "Tap 'Allow USB debugging' on your phone screen."
        else:
            status = "detected"
            hint = f"USB state is '{adb_state}' — check your data cable and USB debugging."

        devices.append(
            {
                "serial": serial,
                "adb_state": adb_state,
                "status": status,
                "model": model,
                "reverse_active": False,
                "hint": hint,
            }
        )
    return devices


class UsbBridge:
    """Background watcher that sets up `adb reverse` for authorized Android devices."""

    def __init__(self, phone_port: int = 8421, enabled: bool = True) -> None:
        self.phone_port = phone_port
        self.enabled = enabled
        self.adb_path: str | None = find_adb_executable()
        self._devices: list[dict[str, Any]] = []
        self._reversed_serials: set[str] = set()
        self._lock = threading.Lock()
        self._stop_event = threading.Event()
        self._thread: threading.Thread | None = None

    def _run_adb(self, args: list[str], timeout: float = 8.0) -> tuple[int, str]:
        if not self.adb_path:
            self.adb_path = find_adb_executable()
        if not self.adb_path:
            return 127, "adb not found"
        try:
            proc = subprocess.run(
                [self.adb_path, *args],
                capture_output=True,
                text=True,
                timeout=timeout,
                creationflags=_subprocess_flags(),
            )
            return proc.returncode, (proc.stdout + "\n" + proc.stderr).strip()
        except Exception as exc:
            return 1, str(exc)

    def scan_once(self) -> list[dict[str, Any]]:
        if not self.enabled:
            with self._lock:
                self._devices = []
                self._reversed_serials.clear()
            return []

        if not self.adb_path:
            self.adb_path = find_adb_executable()
        if not self.adb_path:
            with self._lock:
                self._devices = []
            return []

        rc, out = self._run_adb(["devices", "-l"], timeout=5.0)
        if rc != 0:
            return self.get_status()["devices"]

        parsed = parse_adb_devices(out)
        active_authorized: set[str] = set()
        for dev in parsed:
            if dev["adb_state"] == "device":
                serial = dev["serial"]
                active_authorized.add(serial)
                rev_rc, _ = self._run_adb(
                    ["-s", serial, "reverse", f"tcp:{self.phone_port}", f"tcp:{self.phone_port}"],
                    timeout=5.0,
                )
                if rev_rc == 0:
                    dev["reverse_active"] = True
                    dev["status"] = "connected"
                    dev["hint"] = f"USB tunnel active (localhost:{self.phone_port} -> PC)."
                    if serial not in self._reversed_serials:
                        logger.info("USB adb reverse active for %s (%s) on port %d", dev["model"], serial, self.phone_port)
                        self._reversed_serials.add(serial)
                else:
                    dev["hint"] = "Authorized, but adb reverse failed — reconnect USB cable."

        with self._lock:
            self._reversed_serials &= active_authorized
            self._devices = parsed
        return parsed

    def _watch_loop(self) -> None:
        while not self._stop_event.is_set():
            if self.enabled:
                self.scan_once()
            self._stop_event.wait(3.0)

    def start(self) -> None:
        if self._thread is not None and self._thread.is_alive():
            return
        self._stop_event.clear()
        self._thread = threading.Thread(target=self._watch_loop, name="deskdock-usb-watcher", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop_event.set()
        if self._thread is not None:
            self._thread.join(timeout=2.0)

    def install_apk(self, serial: str) -> tuple[bool, str]:
        apk = find_apk_path()
        if apk is None:
            return False, "DeskDock.apk not found in dist/."
        rc, out = self._run_adb(["-s", serial, "install", "-r", str(apk)], timeout=45.0)
        if rc == 0:
            return True, f"Installed {apk.name} on {serial}."
        return False, out or "adb install failed."

    def launch_app(self, serial: str) -> tuple[bool, str]:
        rc, out = self._run_adb(["-s", serial, "shell", "am", "start", "-n", ANDROID_ACTIVITY], timeout=8.0)
        if rc == 0:
            return True, f"Launched DeskDock on {serial}."
        return False, out or "Failed to launch DeskDock."

    def get_status(self) -> dict[str, Any]:
        with self._lock:
            devices_copy = [dict(d) for d in self._devices]
        if not self.enabled:
            hint = "USB mode is disabled in Settings."
        elif not self.adb_path:
            hint = "Android platform-tools (adb) not found. Install Android Studio or add adb to PATH."
        elif not devices_copy:
            hint = "No USB phone detected. Connect with a data cable and enable USB Debugging."
        elif any(d["status"] == "connected" for d in devices_copy):
            hint = f"USB tunnel active on port {self.phone_port} (TLS + device key)."
        else:
            hint = devices_copy[0]["hint"]

        return {
            "usb_enabled": self.enabled,
            "adb_available": bool(self.adb_path),
            "adb_path": self.adb_path,
            "phone_port": self.phone_port,
            "devices": devices_copy,
            "hint": hint,
        }
