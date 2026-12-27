"""Multi-client WebSocket connection manager for DeskDock."""

from __future__ import annotations

import asyncio
import threading
from dataclasses import dataclass, field
from typing import Any

from fastapi import WebSocket

from .schemas import make_envelope, utc_now_iso


@dataclass
class ConnectedClient:
    websocket: WebSocket
    device_id: str
    loop: asyncio.AbstractEventLoop
    connection_type: str = "wifi"
    connected_at: str = field(default_factory=utc_now_iso)
    last_status: dict[str, Any] = field(default_factory=dict)


class ConnectionManager:
    """Thread- & multi-loop-safe WebSocket connection manager for DeskDock."""

    def __init__(self) -> None:
        self._clients: list[ConnectedClient] = []
        self._lock = threading.Lock()

    async def _close_socket_safe(self, client: ConnectedClient, code: int, reason: str) -> None:
        try:
            current_loop = asyncio.get_running_loop()
            if client.loop is current_loop:
                await client.websocket.close(code=code, reason=reason)
            elif not client.loop.is_closed():
                fut = asyncio.run_coroutine_threadsafe(
                    client.websocket.close(code=code, reason=reason),
                    client.loop,
                )
                await asyncio.wrap_future(fut)
        except Exception:
            pass

    async def _send_json_safe(self, client: ConnectedClient, frame: dict[str, Any]) -> bool:
        try:
            current_loop = asyncio.get_running_loop()
            if client.loop is current_loop:
                await client.websocket.send_json(frame)
            elif not client.loop.is_closed():
                fut = asyncio.run_coroutine_threadsafe(
                    client.websocket.send_json(frame),
                    client.loop,
                )
                await asyncio.wrap_future(fut)
            else:
                return False
            return True
        except Exception:
            return False

    async def connect(self, websocket: WebSocket, device_id: str, connection_type: str = "wifi") -> ConnectedClient:
        await websocket.accept()
        loop = asyncio.get_running_loop()
        client = ConnectedClient(
            websocket=websocket,
            device_id=device_id,
            loop=loop,
            connection_type=connection_type,
        )
        stale: list[ConnectedClient] = []
        with self._lock:
            # Replace an older socket for the exact same (device_id, connection_type) to avoid ghost duplicates.
            for existing in self._clients:
                if existing.device_id == device_id and existing.connection_type == connection_type:
                    stale.append(existing)
            for old in stale:
                self._clients.remove(old)
            self._clients.append(client)

        for old in stale:
            await self._close_socket_safe(old, code=1000, reason="Replaced by newer connection")
        return client

    async def disconnect(self, client: ConnectedClient) -> None:
        with self._lock:
            if client in self._clients:
                self._clients.remove(client)

    async def count(self) -> int:
        with self._lock:
            return len(self._clients)

    async def connected_device_ids(self) -> set[str]:
        with self._lock:
            return {c.device_id for c in self._clients}

    async def connected_statuses(self) -> dict[str, dict[str, Any]]:
        with self._lock:
            return {c.device_id: dict(c.last_status) for c in self._clients}

    async def connected_transports(self) -> dict[str, str]:
        """Return active transport per device_id (preferring 'usb' if both exist)."""
        with self._lock:
            result: dict[str, str] = {}
            for c in self._clients:
                if c.device_id not in result or c.connection_type == "usb":
                    result[c.device_id] = c.connection_type
            return result

    async def send_envelope(self, client: ConnectedClient, msg_type: str, payload: Any, msg_id: str | None = None) -> None:
        frame = make_envelope(msg_type, payload, msg_id=msg_id)
        await self._send_json_safe(client, frame)

    async def send_to_device(self, device_id: str, msg_type: str, payload: Any) -> int:
        """Push a frame to all active sockets belonging to `device_id`."""
        frame = make_envelope(msg_type, payload)
        with self._lock:
            targets = [c for c in self._clients if c.device_id == device_id]
        sent = 0
        for client in targets:
            if await self._send_json_safe(client, frame):
                sent += 1
        return sent

    async def broadcast_envelope(self, msg_type: str, payload: Any) -> None:
        frame = make_envelope(msg_type, payload)
        with self._lock:
            targets = list(self._clients)

        stale: list[ConnectedClient] = []
        for client in targets:
            if not await self._send_json_safe(client, frame):
                stale.append(client)

        if stale:
            with self._lock:
                for client in stale:
                    if client in self._clients:
                        self._clients.remove(client)

    async def disconnect_device(self, device_id: str, code: int = 4001) -> int:
        """Close all active sockets belonging to a revoked device."""
        with self._lock:
            targets = [c for c in self._clients if c.device_id == device_id]
            self._clients = [c for c in self._clients if c.device_id != device_id]

        for client in targets:
            await self._close_socket_safe(client, code=code, reason="Device revoked")
        return len(targets)
