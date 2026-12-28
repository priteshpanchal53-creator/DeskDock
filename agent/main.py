"""DeskDock PC Agent — Phase 1 FastAPI skeleton.

Provides:
- GET /health                   (local liveness check)
- GET /api/bootstrap            (Bearer token required; strips secret shortcut fields)
- WS  /ws?token=<device_token>  (4001 close if invalid; pushes layout, theme, mock stats/activity)

Run locally:
    python -m agent.main
"""

from __future__ import annotations

import asyncio
import contextlib
import ipaddress
import json
import logging
import os
import re
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import uvicorn
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import ValidationError

from . import __version__
from .actions import execute_shortcut
from .ai_bridge import AiBridge
from .config import AgentConfig
from .discovery import MdnsAdvertiser, detect_all_lan_ipv4s, detect_lan_ipv4
from .mock_data import MockTelemetryGenerator
from .pairing import PairingManager
from .schemas import (
    ActionPayload,
    ActionResultPayload,
    AiConfigUpdatePayload,
    AiPermissionCreatePayload,
    AiPermissionResponsePayload,
    AiUsageReportPayload,
    BootstrapResponse,
    DeviceStatusPayload,
    ErrorPayload,
    PairDecisionPayload,
    PairRequestPayload,
    PairResultResponse,
    WsEnvelope,
)
from .telemetry import SystemTelemetryCollector
from .tls import TlsIdentity, ensure_tls_identity
from .usb_bridge import UsbBridge
from .ws_manager import ConnectionManager
from .media_bridge import MediaBridge
from .extras_bridge import ExtrasBridge
from .input_bridge import (
    browser_tab_action,
    click_mouse,
    get_active_window_title,
    move_mouse,
    press_special_key,
    scroll_mouse,
    type_unicode_text,
)

logger = logging.getLogger("deskdock.agent")
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")

WS_CLOSE_UNAUTHORIZED = 4001


def _extract_bearer_token(authorization: str | None) -> str | None:
    if not authorization:
        return None
    parts = authorization.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    token = parts[1].strip()
    return token or None


LOCALHOST_HOSTS = {"127.0.0.1", "::1", "testclient"}


def create_app(
    config: AgentConfig | None = None,
    use_mock: bool | None = None,
    enable_mdns: bool | None = None,
) -> FastAPI:
    cfg = config or AgentConfig()
    tls_identity = ensure_tls_identity(cfg.data_dir)
    manager = ConnectionManager()
    mock_mode = (os.environ.get("DESKDOCK_MOCK") == "1") if use_mock is None else use_mock
    mdns_enabled = (os.environ.get("DESKDOCK_DISABLE_MDNS") != "1") if enable_mdns is None else enable_mdns
    collector = MockTelemetryGenerator() if mock_mode else SystemTelemetryCollector()
    phone_port = int(cfg.settings.get("phone_port", 8421))
    pairing = PairingManager(port=phone_port)
    advertiser = MdnsAdvertiser(port=phone_port, enabled=mdns_enabled and bool(cfg.settings.get("wifi_enabled", True)))
    usb_bridge = UsbBridge(phone_port=phone_port, enabled=bool(cfg.settings.get("usb_enabled", True)))
    ai_bridge = AiBridge(cfg.ai_config)
    media_bridge = MediaBridge()
    extras_bridge = ExtrasBridge()
    toggle_states: dict[str, bool] = {}

    async def broadcaster_loop() -> None:
        last_ai_push = 0.0
        last_ai_json = ""
        last_media_push = 0.0
        last_media_json = ""
        last_ws_state_push = 0.0
        last_ws_state_json = ""
        while True:
            interval_sec = max(0.05, float(cfg.settings.get("update_interval_ms", 50)) / 1000.0)
            await asyncio.sleep(interval_sec)
            try:
                if await manager.count() == 0:
                    continue
                stats, activity = collector.next_snapshot()
                extras_bridge.tick(activity.foreground_app)
                await manager.broadcast_envelope("stats", stats)
                await manager.broadcast_envelope("activity", activity)
                now_mono = time.monotonic()
                if now_mono - last_media_push >= 1.0:
                    last_media_push = now_mono
                    media_payload = (
                        {
                            "app": "PREVIEW",
                            "title": "Nothing playing",
                            "artist": "Press Play to resume",
                            "playing": False,
                            "position_sec": 0,
                            "duration_sec": 0,
                            "volume_pct": 50,
                            "muted": False,
                            "thumbnail": None,
                        }
                        if mock_mode
                        else await media_bridge.read_media_snapshot()
                    )
                    m_ser = json.dumps(media_payload, sort_keys=True)
                    if m_ser != last_media_json:
                        last_media_json = m_ser
                        await manager.broadcast_envelope("media", media_payload)
                if now_mono - last_ws_state_push >= 2.0:
                    last_ws_state_push = now_mono
                    ws_state = {
                        **(
                            {"outputs": [], "inputs": [], "webcams": []}
                            if mock_mode
                            else media_bridge.list_devices()
                        ),
                        **extras_bridge.snapshot(),
                        "active_window": "" if mock_mode else get_active_window_title(),
                    }
                    w_ser = json.dumps(ws_state, sort_keys=True)
                    if w_ser != last_ws_state_json:
                        last_ws_state_json = w_ser
                        await manager.broadcast_envelope("workspace_state", ws_state)
                if now_mono - last_ai_push >= 2.5:
                    last_ai_push = now_mono
                    ai_payload = ai_bridge.build_usage_payload()
                    serialized = json.dumps(ai_payload, sort_keys=True)
                    if serialized != last_ai_json:
                        last_ai_json = serialized
                        await manager.broadcast_envelope("ai_usage", ai_payload)
            except Exception as exc:
                logger.warning("Broadcaster tick error: %s", exc)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        dev_hint = cfg.get_dev_token_hint()
        logger.info("DeskDock Agent v%s starting (mock_data=%s)", __version__, mock_mode)
        logger.info("Data dir: %s", cfg.data_dir)
        logger.info("Bind host: %s:%s", cfg.settings["host"], cfg.settings["port"])
        if mdns_enabled:
            threading.Thread(target=advertiser.start, name="deskdock-mdns-start", daemon=True).start()
        else:
            advertiser.start()
        if not mock_mode:
            usb_bridge.start()
        if dev_hint:
            logger.info("Dev token loaded; PIN pairing also active (_deskdock._tcp.local.).")
        task = asyncio.create_task(broadcaster_loop(), name="deskdock-telemetry-broadcaster")
        try:
            yield
        finally:
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task
            usb_bridge.stop()
            threading.Thread(target=advertiser.stop, name="deskdock-mdns-stop", daemon=True).start()
            close_fn = getattr(collector, "close", None)
            if callable(close_fn):
                close_fn()

    app = FastAPI(
        title="DeskDock PC Agent",
        version=__version__,
        lifespan=lifespan,
    )
    # Allow Capacitor Android WebView & local LAN origins to call pairing/bootstrap endpoints.
    # Access is already restricted to loopback/private LAN IPs by `lan_only_guard`.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def lan_only_guard(request: Request, call_next):
        client_host = request.client.host if request.client else ""
        if client_host not in LOCALHOST_HOSTS:
            try:
                addr = ipaddress.ip_address(client_host)
                allowed = addr.is_loopback or addr.is_private
            except ValueError:
                allowed = False
            if not allowed:
                return JSONResponse(status_code=403, content={"detail": "DeskDock accepts local network connections only."})
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        # SAMEORIGIN lets DeskDock Studio's built-in Phone View tab embed http://127.0.0.1:8420/
        # while still blocking cross-origin framing from external sites.
        response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        if request.headers.get("access-control-request-private-network") == "true":
            response.headers["Access-Control-Allow-Private-Network"] = "true"
        return response

    app.state.config = cfg
    app.state.ws_manager = manager
    app.state.manager = manager
    app.state.pairing = pairing
    app.state.advertiser = advertiser
    app.state.collector = collector
    app.state.ai_bridge = ai_bridge
    app.state.toggle_states = toggle_states
    app.state.tls_identity = tls_identity
    app.state.usb_bridge = usb_bridge

    def require_device(authorization: str | None = Header(default=None)) -> str:
        token = _extract_bearer_token(authorization)
        device_id = cfg.authenticate_token(token)
        if not device_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing or invalid device token.",
            )
        return device_id

    def require_localhost(request: Request) -> None:
        client_host = request.client.host if request.client else ""
        if client_host not in LOCALHOST_HOSTS:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Control panel endpoint is accessible from localhost only.",
            )
        origin = request.headers.get("origin")
        if origin:
            from urllib.parse import urlparse

            parsed_host = (urlparse(origin).hostname or "").lower()
            if parsed_host not in ("127.0.0.1", "localhost", "::1"):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Cross-origin access to local control panel is forbidden.",
                )

    def _lan_ip() -> str | None:
        return advertiser.advertised_ip or detect_lan_ipv4()

    @app.get("/health")
    async def health() -> dict[str, Any]:
        lan_ip = _lan_ip()
        p_port = int(cfg.settings.get("phone_port", 8421))
        return {
            "status": "ok",
            "service": "DeskDock",
            "version": __version__,
            "mock_data": mock_mode,
            "connected_clients": await manager.count(),
            "mdns_service": "_deskdock._tcp.local." if advertiser.advertised_ip else None,
            "wifi_enabled": bool(cfg.settings.get("wifi_enabled", True)),
            "usb_enabled": bool(cfg.settings.get("usb_enabled", True)),
            "phone_port": p_port,
            "cert_fingerprint": tls_identity.fingerprint_sha256,
            "lan_url": f"https://{lan_ip}:{p_port}" if lan_ip else None,
            "https_url": f"https://{lan_ip}:{p_port}" if lan_ip else None,
        }

    @app.get("/api/bootstrap", response_model=BootstrapResponse)
    async def bootstrap(device_id: str = Depends(require_device)) -> BootstrapResponse:
        cfg.touch_device(device_id)
        return BootstrapResponse(
            layout=cfg.get_device_layout(device_id),
            theme=cfg.theme,
            shortcuts_public=cfg.public_shortcuts(),
            capabilities={
                "mock_data": mock_mode,
                "usage_only": True,
                "temperatures": False,
                "fan_rpm": False,
                "pairing_enabled": True,
                "mdns_enabled": bool(advertiser.advertised_ip),
                "real_actions_enabled": False,
            },
            server_version=__version__,
        )

    # ------------------------------------------------------------------
    # Public (rate-limited) pairing endpoints
    # ------------------------------------------------------------------
    @app.post("/api/pair/request", response_model=PairResultResponse)
    async def pair_request(payload: PairRequestPayload, request: Request) -> PairResultResponse:
        client_ip = request.client.host if request.client else "unknown"
        if not pairing.check_rate_limit(client_ip):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many pairing attempts. Please wait a minute and try again.",
            )

        # If phone supplied a PIN or QR nonce, validate strictly (wrong code -> 403).
        if payload.pin or payload.qr_nonce:
            if not pairing.verify_pin_or_nonce(payload.pin, payload.qr_nonce, consume=True):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Invalid or expired pairing PIN/QR code.",
                )
            device_id, token = cfg.add_paired_device(
                payload.device_name,
                payload.model,
                client_ip,
                connection_type=payload.connection_type,
                device_key=payload.device_key,
            )
            req = pairing.create_pending_request(payload.device_name, payload.model, client_ip)
            pairing.resolve_request(req.request_id, "allow", device_id=device_id, token=token)
            pairing.consume_status_response(req.request_id)  # mark token delivered
            logger.info("Paired device via PIN/QR: %s (%s)", device_id, payload.device_name)
            return PairResultResponse(
                request_id=req.request_id,
                status="approved",
                pc_name=pairing.pc_name,
                device_id=device_id,
                token=None if payload.device_key else token,
            )

        # No PIN/QR: queue pending request for manual PC approval.
        req = pairing.create_pending_request(
            payload.device_name,
            payload.model,
            client_ip,
            device_key=payload.device_key,
            connection_type=payload.connection_type,
        )
        logger.info("Pending pairing request created: %s from %s", req.request_id, client_ip)
        return PairResultResponse(
            request_id=req.request_id,
            status="pending",
            pc_name=pairing.pc_name,
        )

    @app.get("/api/pair/status/{request_id}", response_model=PairResultResponse)
    async def pair_status(request_id: str) -> PairResultResponse:
        resp = pairing.consume_status_response(request_id)
        if resp is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pairing request not found.")
        return PairResultResponse(**resp)

    # ------------------------------------------------------------------
    # Localhost-only Control Panel device & pairing management routes
    # ------------------------------------------------------------------
    @app.get("/api/pair/info", dependencies=[Depends(require_localhost)])
    async def pair_info() -> dict[str, Any]:
        lan_ip = _lan_ip()
        p_port = int(cfg.settings.get("phone_port", 8421))
        info = pairing.get_pairing_info(advertised_ip=lan_ip, cert_fingerprint=tls_identity.fingerprint_sha256)
        info["phone_port"] = p_port
        info["wifi_enabled"] = bool(cfg.settings.get("wifi_enabled", True))
        info["usb_enabled"] = bool(cfg.settings.get("usb_enabled", True))
        info["cert_fingerprint"] = tls_identity.fingerprint_sha256
        info["cert_fingerprint_formatted"] = tls_identity.fingerprint_formatted
        info["lan_url"] = f"https://{lan_ip}:{p_port}" if lan_ip else f"https://127.0.0.1:{p_port}"
        info["lan_urls"] = [f"https://{ip}:{p_port}" for ip in detect_all_lan_ipv4s()]
        return info

    @app.post("/api/pair/pin/regenerate", dependencies=[Depends(require_localhost)])
    async def pair_pin_regenerate() -> dict[str, Any]:
        pairing.regenerate_pin()
        lan_ip = _lan_ip()
        p_port = int(cfg.settings.get("phone_port", 8421))
        info = pairing.get_pairing_info(advertised_ip=lan_ip, cert_fingerprint=tls_identity.fingerprint_sha256)
        info["phone_port"] = p_port
        info["wifi_enabled"] = bool(cfg.settings.get("wifi_enabled", True))
        info["usb_enabled"] = bool(cfg.settings.get("usb_enabled", True))
        info["cert_fingerprint"] = tls_identity.fingerprint_sha256
        info["cert_fingerprint_formatted"] = tls_identity.fingerprint_formatted
        info["lan_url"] = f"https://{lan_ip}:{p_port}" if lan_ip else f"https://127.0.0.1:{p_port}"
        info["lan_urls"] = [f"https://{ip}:{p_port}" for ip in detect_all_lan_ipv4s()]
        return info

    @app.get("/api/pair/pending", dependencies=[Depends(require_localhost)])
    async def pair_pending() -> dict[str, Any]:
        return {"pending": pairing.list_pending()}

    @app.post("/api/pair/{request_id}/decision", dependencies=[Depends(require_localhost)])
    async def pair_decision(request_id: str, payload: PairDecisionPayload) -> dict[str, Any]:
        req = pairing.get_request(request_id)
        if req is None or req.status != "pending":
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pending pairing request not found.")
        if payload.decision == "allow":
            device_id, token = cfg.add_paired_device(
                req.device_name,
                req.model,
                req.client_ip,
                connection_type=req.connection_type,
                device_key=req.device_key,
            )
            pairing.resolve_request(
                request_id,
                "allow",
                device_id=device_id,
                token=None if req.device_key else token,
            )
            logger.info("Approved pending pairing request %s -> device %s", request_id, device_id)
            return {"request_id": request_id, "status": "approved", "device_id": device_id}
        pairing.resolve_request(request_id, "deny")
        logger.info("Denied pending pairing request %s", request_id)
        return {"request_id": request_id, "status": "denied"}

    @app.get("/api/devices", dependencies=[Depends(require_localhost)])
    async def list_devices() -> dict[str, Any]:
        connected_ids = await manager.connected_device_ids()
        statuses = await manager.connected_statuses()
        transports = await manager.connected_transports()
        return {"devices": cfg.list_devices(connected_ids=connected_ids, statuses=statuses, transports=transports)}

    @app.patch("/api/devices/{device_id}", dependencies=[Depends(require_localhost)])
    async def update_device(device_id: str, body: dict[str, Any]) -> dict[str, Any]:
        updated = False
        if "name" in body and isinstance(body["name"], str):
            updated = cfg.rename_device(device_id, body["name"]) or updated
        if "layout_id" in body:
            lid = body["layout_id"]
            if lid is not None and not isinstance(lid, str):
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid layout_id.")
            if not cfg.assign_device_layout(device_id, lid):
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device or layout not found.")
            updated = True
            await manager.send_to_device(device_id, "layout", cfg.get_device_layout(device_id))
        if not updated:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found or no changes.")
        return {"device_id": device_id, "updated": True}

    @app.post("/api/devices/{device_id}/revoke", dependencies=[Depends(require_localhost)])
    async def revoke_device(device_id: str) -> dict[str, Any]:
        found = cfg.revoke_device(device_id)
        if not found:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found.")
        closed = await manager.disconnect_device(device_id, code=WS_CLOSE_UNAUTHORIZED)
        logger.info("Revoked device %s (disconnected %d active sockets)", device_id, closed)
        return {"device_id": device_id, "revoked": True, "disconnected_sockets": closed}

    @app.delete("/api/devices/{device_id}", dependencies=[Depends(require_localhost)])
    async def delete_device(device_id: str) -> dict[str, Any]:
        closed = await manager.disconnect_device(device_id, code=WS_CLOSE_UNAUTHORIZED)
        found = cfg.delete_device(device_id)
        if not found:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found.")
        logger.info("Deleted device %s (disconnected %d active sockets)", device_id, closed)
        return {"device_id": device_id, "deleted": True, "disconnected_sockets": closed}

    @app.post("/api/system/firewall-rule", dependencies=[Depends(require_localhost)])
    async def ensure_firewall_rule() -> dict[str, Any]:
        if sys.platform != "win32":
            return {"ok": False, "message": "Windows Firewall rule is only applicable on Windows."}
        import ctypes

        port = int(cfg.settings.get("phone_port", 8421))
        ps_cmd = (
            f"if (-not (Get-NetFirewallRule -DisplayName 'DeskDock Agent {port}' -ErrorAction SilentlyContinue)) {{ "
            f"New-NetFirewallRule -DisplayName 'DeskDock Agent {port}' -Direction Inbound -Protocol TCP -LocalPort {port} -Action Allow -Profile Any | Out-Null }}"
        )
        rc = ctypes.windll.shell32.ShellExecuteW(
            None,
            "runas",
            "powershell.exe",
            f"-NoProfile -ExecutionPolicy Bypass -Command \"{ps_cmd}\"",
            None,
            0,
        )
        if rc <= 32:
            return {"ok": False, "message": "Windows UAC prompt was cancelled or blocked."}
        return {"ok": True, "message": f"Requested Windows Firewall rule for TCP port {port}."}

    @app.get("/api/usb/status", dependencies=[Depends(require_localhost)])
    async def usb_status() -> dict[str, Any]:
        return usb_bridge.get_status()

    @app.post("/api/usb/refresh", dependencies=[Depends(require_localhost)])
    async def usb_refresh() -> dict[str, Any]:
        usb_bridge.scan_once()
        return usb_bridge.get_status()

    @app.post("/api/usb/devices/{serial}/install", dependencies=[Depends(require_localhost)])
    async def usb_install_apk(serial: str) -> dict[str, Any]:
        ok, msg = usb_bridge.install_apk(serial)
        if not ok:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
        return {"ok": True, "serial": serial, "message": msg}

    @app.post("/api/usb/devices/{serial}/launch", dependencies=[Depends(require_localhost)])
    async def usb_launch_app(serial: str) -> dict[str, Any]:
        ok, msg = usb_bridge.launch_app(serial)
        if not ok:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
        return {"ok": True, "serial": serial, "message": msg}

    # ------------------------------------------------------------------
    # Localhost-only opt-in GitHub Releases update checker & installer
    # ------------------------------------------------------------------
    GITHUB_REPO = "priteshpanchal53-creator/DeskDock"
    GITHUB_RELEASES_API = f"https://api.github.com/repos/{GITHUB_REPO}/releases/latest"
    ALLOWED_DOWNLOAD_PREFIX = f"https://github.com/{GITHUB_REPO}/releases/download/"

    def _parse_semver(tag: str) -> tuple[int, ...]:
        nums = re.findall(r"\d+", tag or "")
        return tuple(int(n) for n in nums[:4]) if nums else (0,)

    @app.get("/api/updates/check", dependencies=[Depends(require_localhost)])
    async def check_updates() -> dict[str, Any]:
        def _fetch() -> dict[str, Any]:
            req = urllib.request.Request(
                GITHUB_RELEASES_API,
                headers={"Accept": "application/vnd.github+json", "User-Agent": f"DeskDock/{__version__}"},
            )
            try:
                with urllib.request.urlopen(req, timeout=6.0) as resp:
                    data = json.loads(resp.read().decode("utf-8", errors="replace"))
            except urllib.error.HTTPError as exc:
                if exc.code == 404:
                    return {
                        "ok": True,
                        "current_version": __version__,
                        "latest_version": __version__,
                        "update_available": False,
                        "release_url": f"https://github.com/{GITHUB_REPO}/releases",
                        "message": "No published release yet.",
                    }
                return {"ok": False, "current_version": __version__, "error": f"GitHub returned HTTP {exc.code}."}
            except Exception:
                return {"ok": False, "current_version": __version__, "error": "Could not reach GitHub Releases."}

            tag = str(data.get("tag_name") or "").strip()
            latest_ver = tag.lstrip("vV") or __version__
            assets = data.get("assets") or []
            installer_url = None
            apk_url = None
            for asset in assets:
                name = str(asset.get("name") or "").lower()
                dl = str(asset.get("browser_download_url") or "")
                if not dl.startswith(ALLOWED_DOWNLOAD_PREFIX):
                    continue
                if name.endswith(".exe") and "setup" in name:
                    installer_url = dl
                elif name.endswith(".apk"):
                    apk_url = dl

            return {
                "ok": True,
                "current_version": __version__,
                "latest_version": latest_ver,
                "update_available": _parse_semver(latest_ver) > _parse_semver(__version__),
                "release_url": str(data.get("html_url") or f"https://github.com/{GITHUB_REPO}/releases"),
                "installer_url": installer_url,
                "apk_url": apk_url,
                "published_at": data.get("published_at"),
                "notes": str(data.get("body") or "")[:600],
            }

        return await asyncio.to_thread(_fetch)

    @app.post("/api/updates/install", dependencies=[Depends(require_localhost)])
    async def install_update(body: dict[str, Any]) -> dict[str, Any]:
        installer_url = str(body.get("installer_url") or "").strip()
        if not installer_url.startswith(ALLOWED_DOWNLOAD_PREFIX) or not installer_url.lower().endswith(".exe"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Only verified DeskDock GitHub Release installers are allowed.",
            )

        def _download_and_launch() -> dict[str, Any]:
            dest = Path(tempfile.gettempdir()) / "DeskDock-Studio-Setup-Update.exe"
            req = urllib.request.Request(installer_url, headers={"User-Agent": f"DeskDock/{__version__}"})
            with urllib.request.urlopen(req, timeout=60.0) as resp, dest.open("wb") as out:
                while True:
                    chunk = resp.read(65536)
                    if not chunk:
                        break
                    out.write(chunk)
            if os.name == "nt":
                subprocess.Popen([str(dest)], close_fds=True)
            return {"ok": True, "installer_path": str(dest), "message": "Update installer launched."}

        try:
            return await asyncio.to_thread(_download_and_launch)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Update download failed: {exc}",
            ) from exc

    @app.get("/api/layout", dependencies=[Depends(require_localhost)])
    async def get_layout() -> dict[str, Any]:
        return cfg.layout

    @app.put("/api/layout", dependencies=[Depends(require_localhost)])
    async def put_layout(layout: dict[str, Any]) -> dict[str, Any]:
        if "pages" not in layout or "grid" not in layout:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Layout must contain 'grid' and 'pages'.")
        saved = cfg.save_layout(layout)
        # Batch push concurrently across all connected devices instead of serial N+1 awaits.
        cids = await manager.connected_device_ids()
        if cids:
            await asyncio.gather(*(manager.send_to_device(cid, "layout", cfg.get_device_layout(cid)) for cid in cids))
        return saved

    @app.get("/api/layouts", dependencies=[Depends(require_localhost)])
    async def list_named_layouts() -> dict[str, Any]:
        return {"layouts": list(cfg.layouts_doc.get("layouts", {}).values())}

    @app.put("/api/layouts/{layout_id}", dependencies=[Depends(require_localhost)])
    async def put_named_layout(layout_id: str, body: dict[str, Any]) -> dict[str, Any]:
        layout_obj = body.get("layout")
        name = str(body.get("name", layout_id))
        if not isinstance(layout_obj, dict) or "pages" not in layout_obj or "grid" not in layout_obj:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Layout must contain 'grid' and 'pages'.")
        saved = cfg.save_named_layout(layout_id, name, layout_obj)
        targets = [str(dev["id"]) for dev in cfg.devices_doc.get("devices", []) if dev.get("layout_id") == layout_id]
        if targets:
            await asyncio.gather(*(manager.send_to_device(cid, "layout", saved["layout"]) for cid in targets))
        return saved

    @app.delete("/api/layouts/{layout_id}", dependencies=[Depends(require_localhost)])
    async def delete_named_layout(layout_id: str) -> dict[str, Any]:
        if not cfg.delete_named_layout(layout_id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Named layout not found.")
        cids = await manager.connected_device_ids()
        if cids:
            await asyncio.gather(*(manager.send_to_device(cid, "layout", cfg.get_device_layout(cid)) for cid in cids))
        return {"layout_id": layout_id, "deleted": True}

    @app.get("/api/theme", dependencies=[Depends(require_localhost)])
    async def get_theme() -> dict[str, Any]:
        return cfg.theme

    @app.put("/api/theme", dependencies=[Depends(require_localhost)])
    async def put_theme(theme: dict[str, Any]) -> dict[str, Any]:
        saved = cfg.save_theme(theme)
        await manager.broadcast_envelope("theme", saved)
        return saved

    @app.get("/api/shortcuts", dependencies=[Depends(require_localhost)])
    async def get_shortcuts() -> dict[str, Any]:
        return {"shortcuts": cfg.shortcuts_doc.get("shortcuts", [])}

    @app.post("/api/shortcuts", dependencies=[Depends(require_localhost)])
    async def create_shortcut(shortcut: dict[str, Any]) -> dict[str, Any]:
        if not shortcut.get("id") or not shortcut.get("label"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Shortcut requires 'id' and 'label'.")
        shortcut.setdefault("icon", "bolt")
        shortcut.setdefault("type", "hotkey")
        shortcut.setdefault("enabled", True)
        shortcut.setdefault("toggle", False)
        return cfg.upsert_shortcut(shortcut)

    @app.delete("/api/shortcuts/{shortcut_id}", dependencies=[Depends(require_localhost)])
    async def remove_shortcut(shortcut_id: str) -> dict[str, Any]:
        if not cfg.delete_shortcut(shortcut_id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shortcut not found.")
        return {"id": shortcut_id, "deleted": True}

    @app.get("/api/settings", dependencies=[Depends(require_localhost)])
    async def get_settings() -> dict[str, Any]:
        return cfg.settings

    @app.put("/api/settings", dependencies=[Depends(require_localhost)])
    async def put_settings(settings: dict[str, Any]) -> dict[str, Any]:
        prev_wifi = bool(cfg.settings.get("wifi_enabled", True))
        prev_phone_port = int(cfg.settings.get("phone_port", 8421))
        saved = cfg.save_settings(settings)
        usb_bridge.enabled = bool(saved.get("usb_enabled", True))
        usb_bridge.phone_port = int(saved.get("phone_port", 8421))
        restart_required = (
            bool(saved.get("wifi_enabled", True)) != prev_wifi
            or int(saved.get("phone_port", 8421)) != prev_phone_port
        )
        return {**saved, "restart_required": restart_required}

    # ------------------------------------------------------------------
    # Localhost-only AI tools usage & permission bridge (Phase 9)
    # ------------------------------------------------------------------
    @app.get("/api/ai/status", dependencies=[Depends(require_localhost)])
    async def ai_status() -> dict[str, Any]:
        return {
            "usage": ai_bridge.build_usage_payload(),
            "permissions": ai_bridge.list_permissions(),
        }

    @app.get("/api/ai/config", dependencies=[Depends(require_localhost)])
    async def ai_config_get() -> dict[str, Any]:
        return ai_bridge.get_config()

    @app.put("/api/ai/config", dependencies=[Depends(require_localhost)])
    async def ai_config_put(payload: AiConfigUpdatePayload) -> dict[str, Any]:
        updated = ai_bridge.set_tool_handling(payload.tool_id, payload.handling)
        if updated is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="AI tool not found.")
        cfg.save_ai_config(ai_bridge.get_config())
        usage = ai_bridge.build_usage_payload()
        await manager.broadcast_envelope("ai_usage", usage)
        return usage

    @app.post("/api/ai/usage/report", dependencies=[Depends(require_localhost)])
    async def ai_usage_report(payload: AiUsageReportPayload) -> dict[str, Any]:
        usage = ai_bridge.update_usage(
            tool_id=payload.tool_id,
            usage_pct=payload.usage_pct,
            reset_in_sec=payload.reset_in_sec,
            burn_rate_pct_hr=payload.burn_rate_pct_hr,
            sessions=payload.sessions,
            weekly_pct=payload.weekly_pct,
            weekly_reset_in_sec=payload.weekly_reset_in_sec,
            plan_label=payload.plan_label,
        )
        await manager.broadcast_envelope("ai_usage", usage)
        return usage

    @app.post("/api/ai/permission/request", dependencies=[Depends(require_localhost)])
    async def ai_permission_request(payload: AiPermissionCreatePayload) -> dict[str, Any]:
        req, broadcast = ai_bridge.create_permission_request(
            tool_id=payload.tool_id,
            kind=payload.kind,
            summary=payload.summary,
        )
        data = req.to_payload()
        if broadcast:
            await manager.broadcast_envelope("ai_permission_request", data)
        return data

    @app.get("/api/ai/permission/{request_id}", dependencies=[Depends(require_localhost)])
    async def ai_permission_status(request_id: str) -> dict[str, Any]:
        req = ai_bridge.get_permission(request_id)
        if req is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Permission request not found.")
        return req.to_payload()

    @app.websocket("/ws")
    async def websocket_endpoint(
        websocket: WebSocket,
        token: str | None = Query(default=None),
        transport: str = Query(default="wifi"),
    ) -> None:
        device_id = cfg.authenticate_token(token)
        if not device_id:
            await websocket.close(code=WS_CLOSE_UNAUTHORIZED, reason="Unauthorized")
            return

        conn_type = "usb" if transport == "usb" else "wifi"
        client_ip = websocket.client.host if websocket.client else None
        cfg.touch_device(device_id, client_ip=client_ip, connection_type=conn_type)
        client = await manager.connect(websocket, device_id, connection_type=conn_type)
        logger.info("Client connected: %s via %s (total=%d)", device_id, conn_type, await manager.count())
        try:
            # Push initial configuration + one immediate snapshot so UI populates right away.
            await manager.send_envelope(client, "layout", cfg.get_device_layout(device_id))
            await manager.send_envelope(client, "theme", cfg.theme)
            try:
                stats, activity = collector.next_snapshot()
                ai_payload = ai_bridge.build_usage_payload()
                await manager.send_envelope(client, "stats", stats)
                await manager.send_envelope(client, "activity", activity)
                await manager.send_envelope(client, "ai_usage", ai_payload)
            except Exception as exc:
                logger.warning("Initial telemetry/ai_usage push failed: %s", exc)
            if not mock_mode:
                try:
                    await manager.send_envelope(client, "media", await media_bridge.read_media_snapshot())
                except Exception as exc:
                    logger.warning("Initial media push failed: %s", exc)
                try:
                    devs = await asyncio.to_thread(media_bridge.list_devices)
                    await manager.send_envelope(
                        client,
                        "workspace_state",
                        {
                            **devs,
                            **extras_bridge.snapshot(),
                            "active_window": get_active_window_title(),
                        },
                    )
                except Exception as exc:
                    logger.warning("Initial workspace_state push failed: %s", exc)

            while True:
                raw = await websocket.receive_json()
                try:
                    envelope = WsEnvelope.model_validate(raw)
                except ValidationError:
                    await manager.send_envelope(
                        client,
                        "error",
                        ErrorPayload(code="invalid_envelope", message="Malformed WebSocket message envelope."),
                    )
                    continue

                if envelope.type == "ping":
                    await manager.send_envelope(client, "pong", {}, msg_id=envelope.id)
                elif envelope.type == "device_status":
                    try:
                        status_payload = DeviceStatusPayload.model_validate(envelope.payload)
                    except ValidationError:
                        await manager.send_envelope(
                            client,
                            "error",
                            ErrorPayload(code="invalid_payload", message="Invalid device_status payload.", ref_id=envelope.id),
                        )
                        continue
                    client.last_status = status_payload.model_dump(exclude_none=True)
                elif envelope.type == "action":
                    try:
                        action = ActionPayload.model_validate(envelope.payload)
                    except ValidationError:
                        await manager.send_envelope(
                            client,
                            "error",
                            ErrorPayload(code="invalid_action", message="Action must contain action_id only.", ref_id=envelope.id),
                        )
                        continue

                    shortcut = cfg.lookup_shortcut(action.action_id)
                    if shortcut is None:
                        await manager.send_envelope(
                            client,
                            "action_result",
                            ActionResultPayload(
                                action_id=action.action_id,
                                ok=False,
                                message="Unknown or disabled action_id.",
                            ),
                            msg_id=envelope.id,
                        )
                        continue

                    # Execute allowlisted shortcut on PC (ID-only from phone; never raw strings).
                    dry_run = os.environ.get("DESKDOCK_DRY_RUN_ACTIONS") == "1"
                    ok, action_msg = await asyncio.to_thread(execute_shortcut, shortcut, dry_run=dry_run)

                    pressed_state: bool | None = None
                    if ok and shortcut.get("toggle"):
                        next_state = not toggle_states.get(action.action_id, False)
                        toggle_states[action.action_id] = next_state
                        pressed_state = next_state

                    await manager.send_envelope(
                        client,
                        "action_result",
                        ActionResultPayload(
                            action_id=action.action_id,
                            ok=ok,
                            message=action_msg,
                            pressed_state=pressed_state,
                        ),
                        msg_id=envelope.id,
                    )
                elif envelope.type == "media_volume":
                    if isinstance(envelope.payload, dict) and "volume_pct" in envelope.payload:
                        media_bridge.set_master_volume(int(envelope.payload["volume_pct"]))
                        await manager.broadcast_envelope("media", await media_bridge.read_media_snapshot())
                elif envelope.type == "trackpad_move":
                    if isinstance(envelope.payload, dict):
                        move_mouse(float(envelope.payload.get("dx", 0)), float(envelope.payload.get("dy", 0)))
                elif envelope.type == "trackpad_click":
                    if isinstance(envelope.payload, dict):
                        click_mouse(str(envelope.payload.get("button", "left")))
                elif envelope.type == "trackpad_scroll":
                    if isinstance(envelope.payload, dict):
                        scroll_mouse(float(envelope.payload.get("dy", 0)))
                elif envelope.type == "keyboard_text":
                    if isinstance(envelope.payload, dict) and isinstance(envelope.payload.get("text"), str):
                        type_unicode_text(envelope.payload["text"])
                elif envelope.type == "keyboard_key":
                    if isinstance(envelope.payload, dict) and isinstance(envelope.payload.get("key"), str):
                        press_special_key(envelope.payload["key"])
                elif envelope.type == "browser_tab":
                    if isinstance(envelope.payload, dict) and isinstance(envelope.payload.get("op"), str):
                        browser_tab_action(envelope.payload["op"])
                elif envelope.type == "audio_select":
                    if isinstance(envelope.payload, dict) and isinstance(envelope.payload.get("device_id"), str):
                        media_bridge.select_audio_device(envelope.payload["device_id"])
                        await manager.broadcast_envelope(
                            "workspace_state",
                            {
                                **media_bridge.list_devices(force=True),
                                **extras_bridge.snapshot(),
                                "active_window": get_active_window_title(),
                            },
                        )
                elif envelope.type == "audio_mute_mic":
                    if isinstance(envelope.payload, dict):
                        media_bridge.set_mic_mute(bool(envelope.payload.get("muted", False)))
                elif envelope.type == "clipboard_toggle":
                    if isinstance(envelope.payload, dict):
                        extras_bridge.set_clipboard_enabled(bool(envelope.payload.get("enabled", False)))
                        await manager.broadcast_envelope(
                            "workspace_state",
                            {
                                **media_bridge.list_devices(),
                                **extras_bridge.snapshot(),
                                "active_window": get_active_window_title(),
                            },
                        )
                elif envelope.type == "clipboard_copy":
                    if isinstance(envelope.payload, dict):
                        extras_bridge.copy_history_item(int(envelope.payload.get("index", -1)))
                elif envelope.type == "ai_permission_response":
                    try:
                        resp_payload = AiPermissionResponsePayload.model_validate(envelope.payload)
                    except ValidationError:
                        await manager.send_envelope(
                            client,
                            "error",
                            ErrorPayload(code="invalid_payload", message="Invalid ai_permission_response payload.", ref_id=envelope.id),
                        )
                        continue
                    resolved = ai_bridge.resolve_permission(
                        resp_payload.request_id,
                        resp_payload.decision,
                        resolved_by=device_id,
                    )
                    if resolved is None:
                        await manager.send_envelope(
                            client,
                            "error",
                            ErrorPayload(code="not_pending", message="Permission request not found or already resolved.", ref_id=envelope.id),
                        )
                        continue
                    await manager.broadcast_envelope(
                        "ai_permission_resolved",
                        {
                            "request_id": resolved.request_id,
                            "decision": resolved.decision,
                            "resolved_by": resolved.resolved_by,
                        },
                    )
                else:
                    await manager.send_envelope(
                        client,
                        "error",
                        ErrorPayload(
                            code="unsupported_type",
                            message=f"Unsupported message type: {envelope.type}",
                            ref_id=envelope.id,
                        ),
                    )
        except WebSocketDisconnect:
            pass
        finally:
            await manager.disconnect(client)
            logger.info("Client disconnected: %s (total=%d)", device_id, await manager.count())

    # ------------------------------------------------------------------
    # Static hosting for built UI (serves PC Web Panel at /panel & Phone at /)
    # ------------------------------------------------------------------
    def _resolve_dist_dir() -> Path | None:
        candidates = []
        if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
            candidates.append(Path(sys._MEIPASS) / "app_dist")
        candidates.append(Path(__file__).resolve().parent.parent / "app" / "dist")
        for c in candidates:
            if (c / "index.html").is_file():
                return c
        return None

    dist_dir = _resolve_dist_dir()
    if dist_dir is not None:
        assets_dir = dist_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")
        index_html = dist_dir / "index.html"

        @app.get("/", include_in_schema=False)
        async def serve_root() -> FileResponse:
            return FileResponse(index_html)

        @app.get("/panel", include_in_schema=False)
        @app.get("/panel/{_rest:path}", include_in_schema=False)
        async def serve_panel(_rest: str = "") -> FileResponse:
            return FileResponse(index_html)

        pair_html = dist_dir / "pair.html"
        if pair_html.is_file():
            @app.get("/pair", include_in_schema=False)
            async def serve_pair_bridge() -> FileResponse:
                return FileResponse(pair_html)

        favicon_png = dist_dir / "favicon.png"
        if favicon_png.is_file():
            @app.get("/favicon.png", include_in_schema=False)
            async def serve_favicon() -> FileResponse:
                return FileResponse(favicon_png, media_type="image/png")

    app.state.dist_dir = dist_dir
    return app


def create_phone_app(panel_app: FastAPI) -> FastAPI:
    """Create the dedicated HTTPS/WSS phone-facing FastAPI app (no admin/panel routes)."""
    cfg: AgentConfig = panel_app.state.config
    manager: ConnectionManager = panel_app.state.manager
    pairing: PairingManager = panel_app.state.pairing
    ai_bridge: AiBridge = panel_app.state.ai_bridge
    tls_identity: TlsIdentity = panel_app.state.tls_identity
    advertiser: MdnsAdvertiser = panel_app.state.advertiser
    dist_dir: Path | None = getattr(panel_app.state, "dist_dir", None)

    phone_app = FastAPI(title="DeskDock Phone HTTPS API", version=__version__)
    phone_app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @phone_app.middleware("http")
    async def phone_lan_guard(request: Request, call_next):
        client_host = request.client.host if request.client else ""
        if client_host not in LOCALHOST_HOSTS:
            try:
                addr = ipaddress.ip_address(client_host)
                allowed = addr.is_loopback or addr.is_private
            except ValueError:
                allowed = False
            if not allowed:
                return JSONResponse(status_code=403, content={"detail": "DeskDock accepts local network connections only."})
        response = await call_next(request)
        if request.headers.get("access-control-request-private-network") == "true":
            response.headers["Access-Control-Allow-Private-Network"] = "true"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response

    async def require_phone_device(authorization: str | None = Header(default=None)) -> str:
        token = _extract_bearer_token(authorization)
        device_id = cfg.authenticate_token(token)
        if not device_id:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or missing device key.")
        return device_id

    @phone_app.get("/health")
    async def phone_health() -> dict[str, Any]:
        p_port = int(cfg.settings.get("phone_port", 8421))
        lan_ip = advertiser.advertised_ip or detect_lan_ipv4()
        return {
            "status": "ok",
            "service": "DeskDock",
            "version": __version__,
            "tls": True,
            "phone_port": p_port,
            "cert_fingerprint": tls_identity.fingerprint_sha256,
            "https_url": f"https://{lan_ip}:{p_port}" if lan_ip else None,
        }

    @phone_app.post("/api/pair/request", response_model=PairResultResponse)
    async def phone_pair_request(payload: PairRequestPayload, request: Request) -> PairResultResponse:
        client_ip = request.client.host if request.client else "unknown"
        if not pairing.check_rate_limit(client_ip):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many pairing attempts. Please wait a minute and try again.",
            )
        if payload.pin or payload.qr_nonce:
            if not pairing.verify_pin_or_nonce(payload.pin, payload.qr_nonce, consume=True):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Invalid or expired pairing PIN/QR code.",
                )
            device_id, token = cfg.add_paired_device(
                payload.device_name,
                payload.model,
                client_ip,
                connection_type=payload.connection_type,
                device_key=payload.device_key,
            )
            req = pairing.create_pending_request(payload.device_name, payload.model, client_ip)
            pairing.resolve_request(req.request_id, "allow", device_id=device_id, token=token)
            pairing.consume_status_response(req.request_id)
            return PairResultResponse(
                request_id=req.request_id,
                status="approved",
                pc_name=pairing.pc_name,
                device_id=device_id,
                token=None if payload.device_key else token,
            )
        req = pairing.create_pending_request(
            payload.device_name,
            payload.model,
            client_ip,
            device_key=payload.device_key,
            connection_type=payload.connection_type,
        )
        return PairResultResponse(request_id=req.request_id, status="pending", pc_name=pairing.pc_name)

    @phone_app.get("/api/pair/status/{request_id}", response_model=PairResultResponse)
    async def phone_pair_status(request_id: str) -> PairResultResponse:
        resp = pairing.consume_status_response(request_id)
        if resp is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pairing request not found.")
        return PairResultResponse(**resp)

    @phone_app.get("/api/bootstrap", response_model=BootstrapResponse)
    async def phone_bootstrap(device_id: str = Depends(require_phone_device)) -> BootstrapResponse:
        cfg.touch_device(device_id)
        return BootstrapResponse(
            layout=cfg.get_device_layout(device_id),
            theme=cfg.theme,
            shortcuts_public=cfg.public_shortcuts(),
            capabilities={
                "usage_only": True,
                "temperatures": False,
                "fan_rpm": False,
                "pairing_enabled": True,
                "tls_pinned": True,
                "usb_enabled": bool(cfg.settings.get("usb_enabled", True)),
            },
            server_version=__version__,
        )

    for route in panel_app.routes:
        if getattr(route, "path", None) == "/ws":
            phone_app.router.routes.append(route)
            break

    if dist_dir is not None and (dist_dir / "pair.html").is_file():
        pair_html = dist_dir / "pair.html"

        @phone_app.get("/pair", include_in_schema=False)
        async def phone_pair_bridge() -> FileResponse:
            return FileResponse(pair_html)

    return phone_app


def main() -> None:
    app = create_app()
    cfg: AgentConfig = app.state.config
    uvicorn.run(
        app,
        host=str(cfg.settings["host"]),
        port=int(cfg.settings["port"]),
        log_level="info",
    )


if __name__ == "__main__":
    main()
