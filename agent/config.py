"""Configuration and local JSON persistence for the DeskDock PC Agent.

Stores state in `%APPDATA%\\DeskDock\\` (overridable via `DESKDOCK_DATA_DIR`).
Defaults match `app/shared/protocol.md` (port 8420, 12x12 integer grid, Inter, dark charcoal).
"""

from __future__ import annotations

import hashlib
import hmac
import ipaddress
import json
import os
import secrets
from pathlib import Path
from typing import Any

from .schemas import PublicShortcut, utc_now_iso

DEFAULT_HOST = "127.0.0.1"  # Control Panel stays strictly on localhost.
DEFAULT_PORT = 8420
DEFAULT_PHONE_PORT = 8421
DEFAULT_UPDATE_INTERVAL_MS = 50
DEV_DEVICE_ID = "dev_local_phase1"


def get_data_dir() -> Path:
    """Resolve the DeskDock app-data folder."""
    override = os.environ.get("DESKDOCK_DATA_DIR")
    if override:
        return Path(override).expanduser().resolve()
    appdata = os.environ.get("APPDATA")
    if appdata:
        return Path(appdata) / "DeskDock"
    return Path.home() / ".config" / "DeskDock"


def is_local_bind_address(host: str) -> bool:
    """Ensure the agent only binds to loopback, private LAN, or LAN-filtered 0.0.0.0."""
    if host in ("localhost", "0.0.0.0"):
        return True
    try:
        addr = ipaddress.ip_address(host)
    except ValueError:
        return False
    return addr.is_loopback or addr.is_private


def default_layout() -> dict[str, Any]:
    return {
        "schema_version": 1,
        "revision": 1,
        "updated_at": utc_now_iso(),
        "grid": {
            "columns": 12,
            "rows": 12,
            "gap_px": 24,
            "snap": True,
        },
        "settings": {
            "reference_width": 2400,
            "reference_height": 1080,
            "clock_format": "12h",
            "show_rail_labels": True,
            "show_status_strip": True,
            "update_interval_ms": DEFAULT_UPDATE_INTERVAL_MS,
            "glass_fallback": False,
        },
        "pages": [
            {
                "id": "page_home",
                "title": "Home",
                "icon": "home",
                "order": 0,
                "backdrop_shapes": [
                    {"kind": "rect", "color_token": "accent-amber", "x_pct": 85, "y_pct": 16, "w_px": 160, "h_px": 160, "radius_token": "xl"},
                    {"kind": "circle", "color_token": "accent-teal", "x_pct": 85, "y_pct": 42, "w_px": 180, "h_px": 180, "radius_token": "full"},
                ],
                "widgets": [
                    {
                        "id": "w_pet_1",
                        "type": "pet",
                        "x": 0, "y": 0, "w": 7, "h": 12,
                        "style": {"accent_token": "accent-teal", "glass_opacity": None, "corner_radius_px": None, "show_header": False, "show_bevel": False, "show_sublabels": True},
                        "config": {"show_state_debug_strip": False},
                    },
                    {
                        "id": "w_clock_1",
                        "type": "clock",
                        "x": 7, "y": 0, "w": 5, "h": 6,
                        "label": "LOCAL TIME",
                        "style": {"show_header": True, "show_bevel": True, "show_sublabels": True},
                        "config": {"show_seconds": False, "show_date": True},
                    },
                    {
                        "id": "w_activity_1",
                        "type": "activity_status",
                        "x": 7, "y": 6, "w": 5, "h": 6,
                        "label": "WHAT YOUR PC IS DOING",
                        "style": {"show_header": True, "show_bevel": True, "show_sublabels": True},
                        "config": {},
                    },
                ],
            },
            {
                "id": "page_system",
                "title": "System",
                "icon": "cpu",
                "order": 1,
                "backdrop_shapes": [
                    {"kind": "circle", "color_token": "accent-teal", "x_pct": 46, "y_pct": 31, "w_px": 260, "h_px": 260, "radius_token": "full"},
                    {"kind": "rect", "color_token": "accent-amber", "x_pct": 88, "y_pct": 68, "w_px": 200, "h_px": 200, "radius_token": "xl"},
                ],
                "widgets": [
                    {"id": "w_cpu", "type": "cpu_usage", "x": 0, "y": 0, "w": 6, "h": 5, "label": "CPU", "config": {"show_clock": True, "show_sparkline": True, "history_points": 8}},
                    {"id": "w_gpu", "type": "gpu_usage", "x": 6, "y": 0, "w": 6, "h": 5, "label": "GPU", "config": {"show_vram": True}},
                    {"id": "w_ram", "type": "ram_usage", "x": 0, "y": 5, "w": 6, "h": 5, "label": "RAM", "config": {"segments": 12}},
                    {"id": "w_storage", "type": "storage_usage", "x": 6, "y": 5, "w": 6, "h": 5, "label": "STORAGE", "config": {"max_drives": 2, "show_rw_speed": True}},
                    {"id": "w_network", "type": "network_strip", "x": 0, "y": 10, "w": 12, "h": 2, "label": "NETWORK", "config": {"unit": "Mbps"}},
                ],
            },
            {
                "id": "page_shortcuts",
                "title": "Shortcuts",
                "icon": "grid",
                "order": 2,
                "backdrop_shapes": [
                    {"kind": "circle", "color_token": "accent-teal", "x_pct": 6, "y_pct": 11, "w_px": 140, "h_px": 140, "radius_token": "full"},
                    {"kind": "rect", "color_token": "accent-amber", "x_pct": 90, "y_pct": 76, "w_px": 140, "h_px": 140, "radius_token": "xl"},
                ],
                "widgets": [
                    {
                        "id": "w_shortcuts_1",
                        "type": "shortcuts_grid",
                        "x": 0, "y": 0, "w": 12, "h": 12,
                        "config": {
                            "columns": 5,
                            "rows": 2,
                            "pages": [
                                [
                                    "task_manager",
                                    "screenshot",
                                    "snipping_tool",
                                    "lock_pc",
                                    "show_desktop",
                                    "volume_mute",
                                    "play_pause",
                                    "file_explorer",
                                    "settings",
                                    "copy_link",
                                ]
                            ],
                        },
                    }
                ],
            },
            {
                "id": "page_ai",
                "title": "AI",
                "icon": "terminal",
                "order": 3,
                "backdrop_shapes": [
                    {"kind": "circle", "color_token": "accent-amber", "x_pct": 38, "y_pct": 31, "w_px": 220, "h_px": 220, "radius_token": "full"},
                    {"kind": "circle", "color_token": "accent-teal", "x_pct": 76, "y_pct": 65, "w_px": 200, "h_px": 200, "radius_token": "full"},
                ],
                "widgets": [
                    {"id": "w_ai_usage", "type": "ai_usage_row", "x": 0, "y": 0, "w": 12, "h": 4, "config": {"tool_ids": ["claude_code", "codex", "antigravity"]}},
                    {"id": "w_ai_perms", "type": "ai_permissions", "x": 0, "y": 4, "w": 12, "h": 6, "label": "PERMISSION REQUESTS", "config": {"max_visible": 3}},
                    {"id": "w_ai_sessions", "type": "ai_sessions_strip", "x": 0, "y": 10, "w": 12, "h": 2, "label": "ACTIVE SESSIONS", "config": {}},
                ],
            },
            {
                "id": "page_apps",
                "title": "Apps",
                "icon": "apps",
                "order": 4,
                "backdrop_shapes": [
                    {"kind": "circle", "color_token": "accent-teal", "x_pct": 12, "y_pct": 18, "w_px": 160, "h_px": 160, "radius_token": "full"},
                    {"kind": "rect", "color_token": "accent-amber", "x_pct": 86, "y_pct": 70, "w_px": 160, "h_px": 160, "radius_token": "xl"},
                ],
                "widgets": [],
            },
        ],
    }


def default_theme() -> dict[str, Any]:
    return {
        "schema_version": 1,
        "preset": "amber-studio",
        "accent_token": "accent-amber",
        "glass_blur_px": 24,
        "glass_opacity": 0.09,
        "glass_border_highlight": 0.26,
        "corner_radius_px": 24,
        "font_family": "Inter",
        "glass_fallback": False,
    }


def default_settings() -> dict[str, Any]:
    return {
        "schema_version": 1,
        "host": os.environ.get("DESKDOCK_HOST", DEFAULT_HOST),
        "port": int(os.environ.get("DESKDOCK_PORT", str(DEFAULT_PORT))),
        "phone_port": int(os.environ.get("DESKDOCK_PHONE_PORT", str(DEFAULT_PHONE_PORT))),
        "wifi_enabled": True,
        "usb_enabled": True,
        "update_interval_ms": DEFAULT_UPDATE_INTERVAL_MS,
        "start_with_windows": False,
        "glass_fallback": False,
    }


def default_shortcuts() -> dict[str, Any]:
    """Allowlist of executable shortcut actions.

    Internal fields (`keys`, `command`, `url`) NEVER leave the agent.
    """
    return {
        "schema_version": 1,
        "shortcuts": [
            {"id": "task_manager", "label": "Task Manager", "icon": "activity", "type": "hotkey", "enabled": True, "toggle": False, "keys": ["ctrl", "shift", "esc"]},
            {"id": "screenshot", "label": "Screenshot", "icon": "camera", "type": "system", "enabled": True, "toggle": False, "keys": ["win", "printscreen"]},
            {"id": "snipping_tool", "label": "Snipping Tool", "icon": "scissors", "type": "hotkey", "enabled": True, "toggle": False, "keys": ["win", "shift", "s"]},
            {"id": "lock_pc", "label": "Lock PC", "icon": "lock", "type": "system", "enabled": True, "toggle": False, "command": "lock_workstation"},
            {"id": "show_desktop", "label": "Show Desktop", "icon": "monitor", "type": "hotkey", "enabled": True, "toggle": False, "keys": ["win", "d"]},
            {"id": "volume_mute", "label": "Volume Mute", "icon": "volume_x", "type": "system", "enabled": True, "toggle": True, "command": "toggle_mute"},
            {"id": "volume_up", "label": "Volume Up", "icon": "arrow_up", "type": "system", "enabled": True, "toggle": False, "command": "volume_up"},
            {"id": "volume_down", "label": "Volume Down", "icon": "arrow_down", "type": "system", "enabled": True, "toggle": False, "command": "volume_down"},
            {"id": "play_pause", "label": "Play/Pause", "icon": "play_pause", "type": "system", "enabled": True, "toggle": False, "command": "media_play_pause"},
            {"id": "media_prev", "label": "Previous Track", "icon": "arrow_down", "type": "system", "enabled": True, "toggle": False, "command": "media_prev"},
            {"id": "media_next", "label": "Next Track", "icon": "arrow_up", "type": "system", "enabled": True, "toggle": False, "command": "media_next"},
            {"id": "discord_mute", "label": "Discord Mute", "icon": "mic", "type": "hotkey", "enabled": True, "toggle": True, "keys": ["ctrl", "shift", "m"]},
            {"id": "discord_deafen", "label": "Discord Deafen", "icon": "volume_x", "type": "hotkey", "enabled": True, "toggle": True, "keys": ["ctrl", "shift", "d"]},
            {"id": "discord_leave", "label": "Discord Leave Call", "icon": "volume_x", "type": "hotkey", "enabled": True, "toggle": False, "keys": ["ctrl", "shift", "l"]},
            {"id": "file_explorer", "label": "File Explorer", "icon": "folder", "type": "hotkey", "enabled": True, "toggle": False, "keys": ["win", "e"]},
            {"id": "settings", "label": "Settings", "icon": "settings", "type": "hotkey", "enabled": True, "toggle": False, "keys": ["win", "i"]},
            {"id": "copy_link", "label": "Copy Link", "icon": "link", "type": "hotkey", "enabled": True, "toggle": False, "keys": ["ctrl", "c"]},
        ],
    }


def default_ai_config() -> dict[str, Any]:
    return {
        "schema_version": 1,
        "tools": [
            {"id": "claude_code", "name": "Claude Code", "handling": "ask_phone"},
            {"id": "codex", "name": "Codex", "handling": "ask_phone"},
            {"id": "antigravity", "name": "Antigravity", "handling": "ask_phone"},
        ],
    }


def _hash_key(raw_key: str) -> str:
    """Return SHA-256 hex digest of a device key (never store plaintext keys)."""
    return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()


def _atomic_write_json(path: Path, data: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(path.suffix + ".tmp")
    tmp_path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    tmp_path.replace(path)


def _load_or_init(path: Path, factory) -> dict[str, Any]:
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8-sig"))
    data = factory()
    _atomic_write_json(path, data)
    return data


class AgentConfig:
    """In-memory config backed by JSON files in `%APPDATA%\\DeskDock\\`."""

    def __init__(self, data_dir: Path | None = None) -> None:
        self.data_dir = data_dir or get_data_dir()
        self.data_dir.mkdir(parents=True, exist_ok=True)

        self.layout: dict[str, Any] = _load_or_init(self.data_dir / "layout.json", default_layout)
        self.layouts_doc: dict[str, Any] = _load_or_init(
            self.data_dir / "layouts.json",
            lambda: {"schema_version": 1, "layouts": {}},
        )
        self.theme: dict[str, Any] = _load_or_init(self.data_dir / "theme.json", default_theme)
        self.settings: dict[str, Any] = _load_or_init(self.data_dir / "settings.json", default_settings)
        if int(self.settings.get("phone_port", DEFAULT_PHONE_PORT)) == 8766:
            self.settings["phone_port"] = DEFAULT_PHONE_PORT
            _atomic_write_json(self.data_dir / "settings.json", self.settings)
        self.shortcuts_doc: dict[str, Any] = _load_or_init(self.data_dir / "shortcuts.json", default_shortcuts)
        # Ensure newly added built-in shortcuts (e.g. Discord & media keys) exist in legacy shortcuts.json
        existing_ids = {str(s.get("id")) for s in self.shortcuts_doc.get("shortcuts", []) if isinstance(s, dict)}
        added_defaults = False
        for default_sc in default_shortcuts().get("shortcuts", []):
            if str(default_sc.get("id")) not in existing_ids:
                self.shortcuts_doc.setdefault("shortcuts", []).append(default_sc)
                added_defaults = True
        if added_defaults:
            _atomic_write_json(self.data_dir / "shortcuts.json", self.shortcuts_doc)
        self.devices_doc: dict[str, Any] = _load_or_init(self.data_dir / "devices.json", self._default_devices)
        self.ai_config: dict[str, Any] = _load_or_init(self.data_dir / "ai_config.json", default_ai_config)

        if not is_local_bind_address(self.settings["host"]):
            raise ValueError(
                f"Refusing to bind DeskDock agent to non-local host '{self.settings['host']}'. "
                "Use 127.0.0.1 or a private LAN IP."
            )

        # Optional env override for Phase 1 local testing (replaced by pairing in Phase 5).
        self._env_dev_token: str | None = os.environ.get("DESKDOCK_DEV_TOKEN") or None

    @staticmethod
    def _default_devices() -> dict[str, Any]:
        # Phase 1 only: seed one clearly marked local dev device token until Phase 5 pairing lands.
        return {
            "schema_version": 1,
            "devices": [
                {
                    "id": DEV_DEVICE_ID,
                    "name": "Local Dev Client (Phase 1)",
                    "model": "Browser/Test",
                    "token": secrets.token_urlsafe(32),
                    "created_at": utc_now_iso(),
                    "revoked": False,
                    "dev_only": True,
                }
            ],
        }

    def get_dev_token_hint(self) -> str | None:
        """Return the active Phase 1 dev token if present (for local developer convenience)."""
        if self._env_dev_token:
            return self._env_dev_token
        for dev in self.devices_doc.get("devices", []):
            if dev.get("dev_only") and not dev.get("revoked"):
                return dev.get("token")
        return None

    def authenticate_token(self, token: str | None) -> str | None:
        """Validate a bearer/WS device key using constant-time hash comparison.

        Returns the matching device_id, or None if missing/invalid/revoked.
        """
        if not token:
            return None
        if self._env_dev_token and hmac.compare_digest(token, self._env_dev_token):
            return DEV_DEVICE_ID
        candidate_hash = _hash_key(token)
        for dev in self.devices_doc.get("devices", []):
            if dev.get("revoked"):
                continue
            stored_hash = dev.get("key_hash")
            if isinstance(stored_hash, str) and hmac.compare_digest(candidate_hash, stored_hash):
                return str(dev["id"])
            # Legacy plaintext fallback for Phase 1 dev entry or pre-Stage-2A devices.json
            legacy = dev.get("token")
            if isinstance(legacy, str) and hmac.compare_digest(token, legacy):
                return str(dev["id"])
        return None

    def lookup_shortcut(self, action_id: str) -> dict[str, Any] | None:
        """Look up an enabled shortcut entry by ID from the local allowlist."""
        for item in self.shortcuts_doc.get("shortcuts", []):
            if item.get("id") == action_id and item.get("enabled", True):
                return item
        return None

    def save_devices(self) -> None:
        _atomic_write_json(self.data_dir / "devices.json", self.devices_doc)

    def add_paired_device(
        self,
        name: str,
        model: str,
        client_ip: str | None = None,
        connection_type: str = "wifi",
        device_key: str | None = None,
    ) -> tuple[str, str]:
        """Create and persist a newly paired device, returning `(device_id, key)`.

        Only the SHA-256 hash of the key is persisted to `devices.json`.
        """
        device_id = f"dev_{secrets.token_hex(6)}"
        raw_key = device_key.strip() if isinstance(device_key, str) and device_key.strip() else secrets.token_urlsafe(32)
        now_iso = utc_now_iso()
        entry = {
            "id": device_id,
            "name": name.strip()[:64] or "DeskDock Phone",
            "model": model.strip()[:64] or "Android",
            "last_ip": client_ip,
            "connection_type": connection_type if connection_type in ("wifi", "usb") else "wifi",
            "key_hash": _hash_key(raw_key),
            "paired_at": now_iso,
            "created_at": now_iso,
            "last_seen": now_iso,
            "layout_id": None,
            "theme_id": None,
            "revoked": False,
            "dev_only": False,
        }
        self.devices_doc.setdefault("devices", []).append(entry)
        self.save_devices()
        return device_id, raw_key

    def touch_device(self, device_id: str, client_ip: str | None = None, connection_type: str | None = None) -> None:
        """Update `last_seen` (and optional IP/transport) for an authenticated device."""
        for dev in self.devices_doc.get("devices", []):
            if dev.get("id") == device_id:
                dev["last_seen"] = utc_now_iso()
                if client_ip:
                    dev["last_ip"] = client_ip
                if connection_type in ("wifi", "usb"):
                    dev["connection_type"] = connection_type
                self.save_devices()
                return

    def rename_device(self, device_id: str, new_name: str) -> bool:
        """Rename a paired device and persist."""
        cleaned = new_name.strip()[:64]
        if not cleaned:
            return False
        for dev in self.devices_doc.get("devices", []):
            if dev.get("id") == device_id:
                dev["name"] = cleaned
                self.save_devices()
                return True
        return False

    def assign_device_layout(self, device_id: str, layout_id: str | None) -> bool:
        """Assign a named layout to a device (`None` resets to shared default layout)."""
        if layout_id is not None and layout_id not in self.layouts_doc.get("layouts", {}):
            return False
        for dev in self.devices_doc.get("devices", []):
            if dev.get("id") == device_id:
                dev["layout_id"] = layout_id
                self.save_devices()
                return True
        return False

    def get_device_layout(self, device_id: str) -> dict[str, Any]:
        """Return the assigned custom layout for `device_id`, or the shared default layout."""
        for dev in self.devices_doc.get("devices", []):
            if dev.get("id") == device_id:
                lid = dev.get("layout_id")
                if isinstance(lid, str):
                    custom = self.layouts_doc.get("layouts", {}).get(lid)
                    if isinstance(custom, dict) and isinstance(custom.get("layout"), dict):
                        return custom["layout"]
                break
        return self.layout

    def save_named_layout(self, layout_id: str, name: str, layout: dict[str, Any]) -> dict[str, Any]:
        """Create or update a named per-device layout."""
        updated = dict(layout)
        updated["revision"] = int(updated.get("revision", 0)) + 1
        updated["updated_at"] = utc_now_iso()
        self.layouts_doc.setdefault("layouts", {})[layout_id] = {
            "id": layout_id,
            "name": name.strip()[:64] or layout_id,
            "layout": updated,
        }
        _atomic_write_json(self.data_dir / "layouts.json", self.layouts_doc)
        return self.layouts_doc["layouts"][layout_id]

    def delete_named_layout(self, layout_id: str) -> bool:
        layouts = self.layouts_doc.get("layouts", {})
        if layout_id not in layouts:
            return False
        del layouts[layout_id]
        _atomic_write_json(self.data_dir / "layouts.json", self.layouts_doc)
        for dev in self.devices_doc.get("devices", []):
            if dev.get("layout_id") == layout_id:
                dev["layout_id"] = None
        self.save_devices()
        return True

    def revoke_device(self, device_id: str) -> bool:
        """Mark a device revoked, remove its key hash/token, and persist."""
        for dev in self.devices_doc.get("devices", []):
            if dev.get("id") == device_id:
                dev["revoked"] = True
                dev["revoked_at"] = utc_now_iso()
                dev.pop("key_hash", None)
                dev.pop("token", None)
                self.save_devices()
                return True
        return False

    def delete_device(self, device_id: str) -> bool:
        """Permanently remove a device record from devices.json. Returns True if found."""
        devices = self.devices_doc.get("devices", [])
        filtered = [dev for dev in devices if dev.get("id") != device_id]
        if len(filtered) == len(devices):
            return False
        self.devices_doc["devices"] = filtered
        self.save_devices()
        return True

    def list_devices(
        self,
        connected_ids: set[str] | None = None,
        statuses: dict[str, dict[str, Any]] | None = None,
        transports: dict[str, str] | None = None,
    ) -> list[dict[str, Any]]:
        """Return safe device metadata (NEVER exposes stored key hashes/tokens)."""
        active = connected_ids or set()
        status_map = statuses or {}
        transport_map = transports or {}
        result: list[dict[str, Any]] = []
        for dev in self.devices_doc.get("devices", []):
            dev_id = str(dev.get("id"))
            st = status_map.get(dev_id, {})
            result.append(
                {
                    "id": dev_id,
                    "name": dev.get("name"),
                    "model": dev.get("model"),
                    "last_ip": dev.get("last_ip"),
                    "connection_type": transport_map.get(dev_id, dev.get("connection_type", "wifi")),
                    "paired_at": dev.get("paired_at") or dev.get("created_at"),
                    "created_at": dev.get("created_at"),
                    "last_seen": dev.get("last_seen"),
                    "layout_id": dev.get("layout_id"),
                    "theme_id": dev.get("theme_id"),
                    "revoked": bool(dev.get("revoked", False)),
                    "dev_only": bool(dev.get("dev_only", False)),
                    "connected": dev_id in active,
                    "viewport": st.get("viewport"),
                }
            )
        return result

    def public_shortcuts(self) -> list[PublicShortcut]:
        """Return safe shortcut metadata only (never commands, hotkeys, or URLs)."""
        return [
            PublicShortcut(
                id=item["id"],
                label=item["label"],
                icon=item["icon"],
                type=item["type"],
                enabled=bool(item.get("enabled", True)),
                toggle=bool(item.get("toggle", False)),
            )
            for item in self.shortcuts_doc.get("shortcuts", [])
        ]

    def save_layout(self, layout: dict[str, Any]) -> dict[str, Any]:
        updated = dict(layout)
        updated["revision"] = int(self.layout.get("revision", 0)) + 1
        updated["updated_at"] = utc_now_iso()
        self.layout = updated
        _atomic_write_json(self.data_dir / "layout.json", self.layout)
        return self.layout

    def save_theme(self, theme: dict[str, Any]) -> dict[str, Any]:
        updated = dict(theme)
        # Enforce Phase 0 hard rules: Inter only, dark charcoal only
        updated["font_family"] = "Inter"
        self.theme = updated
        _atomic_write_json(self.data_dir / "theme.json", self.theme)
        return self.theme

    def save_settings(self, settings: dict[str, Any]) -> dict[str, Any]:
        merged = dict(self.settings)
        for key in ("port", "phone_port", "wifi_enabled", "usb_enabled", "update_interval_ms", "start_with_windows", "glass_fallback"):
            if key in settings:
                merged[key] = settings[key]
        if "host" in settings and is_local_bind_address(str(settings["host"])):
            merged["host"] = str(settings["host"])
        self.settings = merged
        _atomic_write_json(self.data_dir / "settings.json", self.settings)
        return self.settings

    def save_shortcuts(self) -> None:
        _atomic_write_json(self.data_dir / "shortcuts.json", self.shortcuts_doc)

    def upsert_shortcut(self, entry: dict[str, Any]) -> dict[str, Any]:
        items = self.shortcuts_doc.setdefault("shortcuts", [])
        for idx, existing in enumerate(items):
            if existing.get("id") == entry["id"]:
                items[idx] = entry
                self.save_shortcuts()
                return entry
        items.append(entry)
        self.save_shortcuts()
        return entry

    def delete_shortcut(self, shortcut_id: str) -> bool:
        items = self.shortcuts_doc.get("shortcuts", [])
        filtered = [i for i in items if i.get("id") != shortcut_id]
        if len(filtered) == len(items):
            return False
        self.shortcuts_doc["shortcuts"] = filtered
        self.save_shortcuts()
        return True

    def save_ai_config(self, ai_config: dict[str, Any]) -> None:
        self.ai_config = ai_config
        _atomic_write_json(self.data_dir / "ai_config.json", self.ai_config)
