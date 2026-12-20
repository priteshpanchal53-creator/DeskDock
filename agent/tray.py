"""Windows system tray launcher for DeskDock PC Agent (Phase 10).

Starts the FastAPI agent in a background thread and displays a minimal flat-solid
DeskDock tray icon matching the design system (#14161A charcoal + #4FD1C5 teal).
"""

from __future__ import annotations

import os
import sys
import threading
import webbrowser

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
from .main import create_app


def _make_tray_icon(size: int = 64) -> Image.Image:
    """Draw the flat DeskDock rounded-rect-with-rail mark (no gradients)."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    pad = 6
    draw.rounded_rectangle([pad, pad, size - pad, size - pad], radius=14, fill="#14161A", outline="#4FD1C5", width=4)
    rail_x = pad + 18
    draw.line([(rail_x, pad + 4), (rail_x, size - pad - 4)], fill="#4FD1C5", width=4)
    return img


def main() -> None:
    app = create_app()
    cfg: AgentConfig = app.state.config
    host = str(cfg.settings["host"])
    port = int(cfg.settings["port"])
    open_host = "127.0.0.1" if host == "0.0.0.0" else host
    base_url = f"http://{open_host}:{port}"

    server = uvicorn.Server(
        uvicorn.Config(
            app,
            host=host,
            port=port,
            log_config=None,
            access_log=False,
        )
    )
    server_thread = threading.Thread(target=server.run, name="deskdock-uvicorn", daemon=True)
    server_thread.start()

    def open_panel(_icon, _item) -> None:
        webbrowser.open(f"{base_url}/panel")

    def open_phone(_icon, _item) -> None:
        webbrowser.open(f"{base_url}/")

    def quit_app(icon, _item) -> None:
        server.should_exit = True
        icon.stop()

    menu = pystray.Menu(
        pystray.MenuItem("Open Control Panel", open_panel, default=True),
        pystray.MenuItem("Open Phone Companion", open_phone),
        pystray.Menu.SEPARATOR,
        pystray.MenuItem("Quit DeskDock", quit_app),
    )

    tray = pystray.Icon("DeskDock", _make_tray_icon(), "DeskDock Agent", menu)
    tray.run()
    server_thread.join(timeout=3.0)


if __name__ == "__main__":
    main()
