"""Multi-client WebSocket connection manager for DeskDock."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from typing import Any

from fastapi import WebSocket

from .schemas import make_envelope, utc_now_iso


@dataclass
class ConnectedClient:
    websocket: WebSocket
    device_id: str
    connected_at: str = field(default_factory=utc_now_iso)
    last_status: dict[str, Any] = field(default_factory=dict)


class ConnectionManager:
    """Tracks authenticated phone/panel WebSocket clients and broadcasts frames."""

    def __init__(self) -> None:
        self._clients: list[ConnectedClient] = []
        self._lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket, device_id: str) -> ConnectedClient:
        await websocket.accept()
        client = ConnectedClient(websocket=websocket, device_id=device_id)
        async with self._lock:
            self._clients.append(client)
        return client

    async def disconnect(self, client: ConnectedClient) -> None:
        async with self._lock:
            if client in self._clients:
                self._clients.remove(client)

    async def count(self) -> int:
        async with self._lock:
            return len(self._clients)

    async def connected_device_ids(self) -> set[str]:
        async with self._lock:
            return {c.device_id for c in self._clients}

    async def connected_statuses(self) -> dict[str, dict[str, Any]]:
        async with self._lock:
            return {c.device_id: dict(c.last_status) for c in self._clients}

    async def send_envelope(self, client: ConnectedClient, msg_type: str, payload: Any, msg_id: str | None = None) -> None:
        await client.websocket.send_json(make_envelope(msg_type, payload, msg_id=msg_id))

    async def broadcast_envelope(self, msg_type: str, payload: Any) -> None:
        frame = make_envelope(msg_type, payload)
        async with self._lock:
            targets = list(self._clients)

        stale: list[ConnectedClient] = []
        for client in targets:
            try:
                await client.websocket.send_json(frame)
            except Exception:
                stale.append(client)

        if stale:
            async with self._lock:
                for client in stale:
                    if client in self._clients:
                        self._clients.remove(client)

    async def disconnect_device(self, device_id: str, code: int = 4001) -> int:
        """Close all active sockets belonging to a revoked device."""
        async with self._lock:
            targets = [c for c in self._clients if c.device_id == device_id]
            self._clients = [c for c in self._clients if c.device_id != device_id]

        for client in targets:
            try:
                await client.websocket.close(code=code, reason="Device revoked")
            except Exception:
                pass
        return len(targets)
