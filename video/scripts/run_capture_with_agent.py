"""Boot an isolated DeskDock agent, connect a real demo phone over WS, seed rich live data, and capture 2x Retina screenshots."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VIDEO_DIR = ROOT / "video"
sys.path.insert(0, str(ROOT))


def _post(url: str, body: dict) -> dict:
    data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _get(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=5) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main() -> None:
    tmp_dir = Path(tempfile.mkdtemp(prefix="deskdock_capture_"))
    try:
        capture_port = 18420
        base_url = f"http://127.0.0.1:{capture_port}"
        os.environ["DESKDOCK_DATA_DIR"] = str(tmp_dir)
        os.environ["DESKDOCK_PORT"] = str(capture_port)
        os.environ["DESKDOCK_PHONE_PORT"] = "18421"

        import uvicorn
        from agent.config import AgentConfig
        from agent.main import create_app

        # Pre-create clean config with paired device + Controls showcase page + pet state strip hidden for cleaner framing
        cfg = AgentConfig(data_dir=tmp_dir)
        device_id, device_key = cfg.add_paired_device("Pixel 8 Pro", "Google Pixel 8 Pro", "127.0.0.1")
        cfg.touch_device(device_id, client_ip="127.0.0.1", connection_type="wifi")

        layout = cfg.layout
        layout["settings"]["show_pet_state_strip"] = False
        # Add clean custom Controls page showcasing SMTC Media Player, Trackpad, Discord Controls & Audio/Mic!
        if not any(p.get("id") == "page_controls" for p in layout["pages"]):
            layout["pages"].append(
                {
                    "id": "page_controls",
                    "title": "Controls",
                    "icon": "music",
                    "order": 5,
                    "backdrop_shapes": [
                        {"kind": "circle", "color_token": "accent-teal", "x_pct": 18, "y_pct": 22, "w_px": 180, "h_px": 180, "radius_token": "full"},
                        {"kind": "rect", "color_token": "accent-amber", "x_pct": 84, "y_pct": 72, "w_px": 160, "h_px": 160, "radius_token": "xl"},
                    ],
                    "widgets": [
                        {
                            "id": "w_media_demo",
                            "type": "media_player",
                            "x": 0, "y": 0, "w": 6, "h": 7,
                            "label": "NOW PLAYING",
                            "style": {"show_header": True, "show_bevel": True, "show_sublabels": True},
                            "config": {},
                        },
                        {
                            "id": "w_trackpad_demo",
                            "type": "trackpad",
                            "x": 6, "y": 0, "w": 6, "h": 7,
                            "label": "TRACKPAD",
                            "style": {"show_header": True, "show_bevel": True, "show_sublabels": True},
                            "config": {},
                        },
                        {
                            "id": "w_discord_demo",
                            "type": "discord_controls",
                            "x": 0, "y": 7, "w": 6, "h": 5,
                            "label": "DISCORD CONTROLS",
                            "style": {"show_header": True, "show_bevel": True, "show_sublabels": True},
                            "config": {},
                        },
                        {
                            "id": "w_audio_demo",
                            "type": "audio_devices",
                            "x": 6, "y": 7, "w": 6, "h": 5,
                            "label": "AUDIO & MIC",
                            "style": {"show_header": True, "show_bevel": True, "show_sublabels": True},
                            "config": {},
                        },
                    ],
                }
            )
        cfg.save_layout(layout)

        # Ensure crisp pet style in temp config
        cfg.layout["settings"]["pet_style"] = "pixel_cat"
        cfg.save_layout(cfg.layout)

        # Launch FastAPI agent on isolated capture port inside daemon thread
        app = create_app(config=cfg, use_mock=False, enable_mdns=False)
        server_config = uvicorn.Config(app, host="127.0.0.1", port=capture_port, log_level="warning")
        server = uvicorn.Server(server_config)
        t = threading.Thread(target=server.run, daemon=True)
        t.start()

        # Wait until healthy
        for _ in range(50):
            try:
                if _get(f"{base_url}/health").get("status") == "ok":
                    break
            except Exception:
                time.sleep(0.15)
        else:
            raise RuntimeError(f"Agent failed to start on {base_url}")

        # Seed demo app launcher entries via real /api/shortcuts endpoint
        demo_apps = [
            {"id": "app_discord", "label": "Discord", "icon": "mic", "type": "app", "enabled": True, "toggle": False, "command": "discord:"},
            {"id": "app_spotify", "label": "Spotify", "icon": "music", "type": "app", "enabled": True, "toggle": False, "command": "spotify:"},
            {"id": "app_vscode", "label": "VS Code", "icon": "terminal", "type": "app", "enabled": True, "toggle": False, "command": "code"},
            {"id": "app_terminal", "label": "Terminal", "icon": "terminal", "type": "app", "enabled": True, "toggle": False, "command": "wt.exe"},
            {"id": "app_claude", "label": "Claude", "icon": "sparkles", "type": "app", "enabled": True, "toggle": False, "command": "claude"},
            {"id": "app_chatgpt", "label": "ChatGPT", "icon": "sparkles", "type": "app", "enabled": True, "toggle": False, "command": "chatgpt"},
            {"id": "app_antigravity", "label": "Antigravity", "icon": "bolt", "type": "app", "enabled": True, "toggle": False, "command": "antigravity"},
            {"id": "app_steam", "label": "Steam", "icon": "apps", "type": "app", "enabled": True, "toggle": False, "command": "steam:"},
            {"id": "app_chrome", "label": "Chrome", "icon": "globe", "type": "app", "enabled": True, "toggle": False, "command": "chrome.exe"},
            {"id": "app_explorer", "label": "File Explorer", "icon": "folder", "type": "app", "enabled": True, "toggle": False, "command": "explorer.exe"},
            {"id": "app_calculator", "label": "Calculator", "icon": "apps", "type": "app", "enabled": True, "toggle": False, "command": "calc.exe"},
            {"id": "app_settings", "label": "Settings", "icon": "settings", "type": "app", "enabled": True, "toggle": False, "command": "ms-settings:"},
        ]
        for a in demo_apps:
            _post(f"{base_url}/api/shortcuts", a)

        # Seed realistic live AI usage reports & 1 pending permission request via real localhost AI hook API
        _post(f"{base_url}/api/ai/usage/report", {
            "tool_id": "claude_code",
            "usage_pct": 42.0,
            "reset_in_sec": 7820,
            "burn_rate_pct_hr": 11.4,
            "weekly_pct": 31.0,
            "weekly_reset_in_sec": 302400,
            "plan_label": "PRO",
            "sessions": ["DeskDock UI polish", "Refactor pairing flow"],
        })
        _post(f"{base_url}/api/ai/usage/report", {
            "tool_id": "codex",
            "usage_pct": 68.0,
            "reset_in_sec": 4380,
            "burn_rate_pct_hr": 18.2,
            "weekly_pct": 49.0,
            "weekly_reset_in_sec": 241200,
            "plan_label": "PLUS",
            "sessions": ["Build smoke tests"],
        })
        _post(f"{base_url}/api/ai/usage/report", {
            "tool_id": "antigravity",
            "usage_pct": 24.0,
            "reset_in_sec": 12400,
            "burn_rate_pct_hr": 6.5,
            "weekly_pct": 18.0,
            "weekly_reset_in_sec": 410000,
            "plan_label": "LOCAL",
            "sessions": ["Launch video render"],
        })
        _post(f"{base_url}/api/ai/permission/request", {
            "tool_id": "claude_code",
            "kind": "command",
            "summary": "npm --prefix app run build",
        })

        env = os.environ.copy()
        env["DESKDOCK_CAPTURE_DEVICE_ID"] = device_id
        env["DESKDOCK_CAPTURE_DEVICE_KEY"] = device_key
        env["DESKDOCK_CAPTURE_URL"] = base_url

        res = subprocess.run(
            ["node", str(VIDEO_DIR / "scripts" / "capture_fresh_2x.mjs")],
            cwd=str(VIDEO_DIR),
            env=env,
            check=False,
        )
        server.should_exit = True
        t.join(timeout=5)
        if res.returncode != 0:
            raise SystemExit(res.returncode)
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
