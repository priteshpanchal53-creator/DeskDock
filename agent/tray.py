"""Windows system tray launcher for DeskDock PC Agent (Phase 10).

Starts the FastAPI agent in a background thread and displays a minimal flat-solid
DeskDock tray icon matching the design system (#14161A charcoal + #4FD1C5 teal).
"""

from __future__ import annotations

import os
import gc
import os
import socket
import sys
import threading
import webbrowser
from pathlib import Path

# PyInstaller --noconsole sets stdout/stderr to None, which breaks uvicorn's
# default logging formatter (`sys.stdout.isatty()`). Redirect safely.
if sys.stdout is None:
    sys.stdout = open(os.devnull, "w", encoding="utf-8")
if sys.stderr is None:
    sys.stderr = open(os.devnull, "w", encoding="utf-8")

import pystray
import uvicorn
from PIL import Image, ImageDraw

from .config import AgentConfig
from .main import create_app, create_phone_app
from .tls import TlsIdentity


def _make_tray_icon(size: int = 64) -> Image.Image:
    """Load the DeskDock logo icon (bundled or local), with drawn fallback."""
    candidates = [
        Path(getattr(sys, "_MEIPASS", "")) / "agent" / "deskdock_icon.png",
        Path(__file__).resolve().parent / "deskdock_icon.png",
    ]
    for path in candidates:
        if path.is_file():
            try:
                return Image.open(path).convert("RGBA").resize((size, size), Image.Resampling.LANCZOS)
            except Exception:
                pass
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    pad = 6
    draw.rounded_rectangle([pad, pad, size - pad, size - pad], radius=14, fill="#14161A", outline="#4FD1C5", width=4)
    rail_x = pad + 18
    draw.line([(rail_x, pad + 4), (rail_x, size - pad - 4)], fill="#4FD1C5", width=4)
    return img


def _pick_available_port(host: str, preferred: int) -> int:
    """Return `preferred` if bindable, otherwise the next free port in [preferred+1, preferred+10]."""
    for port in range(preferred, preferred + 11):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind((host, port))
                return port
            except OSError:
                continue
    return preferred


def _trim_working_set() -> None:
    """Release cold Python startup/import pages back to Windows without affecting hot code."""
    try:
        gc.collect()
        if os.name == "nt":
            import ctypes
            from ctypes import wintypes
            kernel32 = ctypes.windll.kernel32
            kernel32.GetCurrentProcess.restype = wintypes.HANDLE
            kernel32.SetProcessWorkingSetSize.argtypes = [
                wintypes.HANDLE,
                ctypes.c_size_t,
                ctypes.c_size_t,
            ]
            kernel32.SetProcessWorkingSetSize.restype = wintypes.BOOL
            handle = kernel32.GetCurrentProcess()
            kernel32.SetProcessWorkingSetSize(handle, ctypes.c_size_t(-1), ctypes.c_size_t(-1))
    except Exception:
        pass


def main() -> None:
    panel_app = create_app()
    phone_app = create_phone_app(panel_app)
    cfg: AgentConfig = panel_app.state.config
    tls: TlsIdentity = panel_app.state.tls_identity

    panel_host = "127.0.0.1"
    panel_port = int(cfg.settings.get("port", 8420))
    base_url = f"http://{panel_host}:{panel_port}"

    phone_host = "0.0.0.0" if cfg.settings.get("wifi_enabled", True) else "127.0.0.1"
    configured_phone_port = int(cfg.settings.get("phone_port", 8421))
    phone_port = _pick_available_port(phone_host, configured_phone_port)
    if phone_port != configured_phone_port:
        cfg.settings["phone_port"] = phone_port
        panel_app.state.pairing.port = phone_port
        panel_app.state.usb_bridge.phone_port = phone_port

    panel_server = uvicorn.Server(
        uvicorn.Config(
            panel_app,
            host=panel_host,
            port=panel_port,
            log_config=None,
            access_log=False,
        )
    )
    phone_server = uvicorn.Server(
        uvicorn.Config(
            phone_app,
            host=phone_host,
            port=phone_port,
            ssl_certfile=str(tls.cert_path),
            ssl_keyfile=str(tls.key_path),
            log_config=None,
            access_log=False,
        )
    )
    panel_thread = threading.Thread(target=panel_server.run, name="deskdock-panel-http", daemon=True)
    phone_thread = threading.Thread(target=phone_server.run, name="deskdock-phone-https", daemon=True)
    panel_thread.start()
    phone_thread.start()
    # Reclaim one-time import overhead right after launching HTTP/HTTPS servers + after warmup.
    _trim_working_set()
    _trim_timer = threading.Timer(6.0, _trim_working_set)
    _trim_timer.daemon = True
    _trim_timer.start()

    # Headless sidecar mode (used by DeskDock Studio Tauri v2 desktop app):
    # Tauri owns the native window and single system tray icon.
    if os.environ.get("DESKDOCK_NO_TRAY") == "1":
        try:
            while panel_thread.is_alive() or phone_thread.is_alive():
                panel_thread.join(timeout=0.5)
                phone_thread.join(timeout=0.5)
        except KeyboardInterrupt:
            phone_server.should_exit = True
            panel_server.should_exit = True
        return

    def open_panel(_icon, _item) -> None:
        webbrowser.open(f"{base_url}/panel")

    def open_phone(_icon, _item) -> None:
        webbrowser.open(f"{base_url}/")

    def quit_app(icon, _item) -> None:
        phone_server.should_exit = True
        panel_server.should_exit = True
        icon.stop()

    menu = pystray.Menu(
        pystray.MenuItem("Open Control Panel", open_panel, default=True),
        pystray.MenuItem("Open Phone Companion", open_phone),
        pystray.Menu.SEPARATOR,
        pystray.MenuItem("Quit DeskDock", quit_app),
    )

    tray = pystray.Icon("DeskDock", _make_tray_icon(), "DeskDock Agent", menu)
    tray.run()
    phone_thread.join(timeout=3.0)
    panel_thread.join(timeout=3.0)


if __name__ == "__main__":
    main()
