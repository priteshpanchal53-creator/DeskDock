"""Device pairing manager with rotating PIN/QR nonce, approval queue, and rate limiting.

Security rules honored:
- Pairing requests are rate-limited per client IP (default 5 attempts / 60s -> HTTP 429).
- Tokens are cryptographically random (`secrets.token_urlsafe(32)`) and never logged.
- Issued tokens are returned once via pairing response / first approved status poll.
- PINs and QR nonces use constant-time comparisons (`hmac.compare_digest`).
"""

from __future__ import annotations

import hashlib
import hmac
import secrets
import socket
import time
from collections import defaultdict, deque
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Literal

PairingStatus = Literal["pending", "approved", "denied", "expired"]

PIN_TTL_SECONDS = 120  # 2-minute one-time pairing secret & PIN
REQUEST_TTL_SECONDS = 120
RATE_LIMIT_WINDOW_SECONDS = 60.0
RATE_LIMIT_MAX_ATTEMPTS = 5


def _iso_from_epoch(epoch: float) -> str:
    return datetime.fromtimestamp(epoch, tz=timezone.utc).isoformat().replace("+00:00", "Z")


def _generate_pin() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


@dataclass
class PendingPairRequest:
    request_id: str
    device_name: str
    model: str
    client_ip: str
    created_at: float
    expires_at: float
    status: PairingStatus = "pending"
    device_id: str | None = None
    issued_token: str | None = None
    token_delivered: bool = False
    device_key: str | None = None
    connection_type: str = "wifi"

    def public_summary(self) -> dict[str, Any]:
        return {
            "request_id": self.request_id,
            "device_name": self.device_name,
            "model": self.model,
            "client_ip": self.client_ip,
            "created_at": _iso_from_epoch(self.created_at),
            "expires_at": _iso_from_epoch(self.expires_at),
            "status": self.status,
        }


class PairingManager:
    """In-memory pairing state with rotating PIN, QR nonce, and IP rate limiter."""

    def __init__(self, port: int, pc_name: str | None = None) -> None:
        self.port = port
        self.pc_name = pc_name or socket.gethostname()
        self._pin: str = ""
        self._qr_nonce: str = ""
        self._pin_expires_at: float = 0.0
        self._requests: dict[str, PendingPairRequest] = {}
        self._attempts_by_ip: dict[str, deque[float]] = defaultdict(deque)
        self.regenerate_pin()

    def regenerate_pin(self) -> dict[str, Any]:
        now = time.time()
        self._pin = _generate_pin()
        self._qr_nonce = secrets.token_urlsafe(18)
        self._pin_expires_at = now + PIN_TTL_SECONDS
        return self.get_pairing_info(advertised_ip=None)

    def _ensure_fresh_pin(self) -> None:
        if time.time() >= self._pin_expires_at:
            self.regenerate_pin()

    def _prune_requests(self) -> None:
        now = time.time()
        for req in list(self._requests.values()):
            if req.status == "pending" and now >= req.expires_at:
                req.status = "expired"
            elif req.status != "pending" and now >= req.expires_at + 300:
                self._requests.pop(req.request_id, None)

    def check_rate_limit(self, client_ip: str) -> bool:
        """Return True if the request is allowed, False if rate-limited."""
        now = time.monotonic()
        bucket = self._attempts_by_ip[client_ip]
        while bucket and now - bucket[0] > RATE_LIMIT_WINDOW_SECONDS:
            bucket.popleft()
        if len(bucket) >= RATE_LIMIT_MAX_ATTEMPTS:
            return False
        bucket.append(now)
        return True

    def compute_check_code(self, cert_fingerprint: str = "") -> str:
        """Compute short mutual check code from pairing secret + TLS cert fingerprint."""
        digest = hashlib.sha256(f"{self._qr_nonce}:{cert_fingerprint.lower()}".encode("utf-8")).hexdigest()[:6].upper()
        return f"{digest[:3]} {digest[3:]}"

    def get_pairing_info(self, advertised_ip: str | None, cert_fingerprint: str = "") -> dict[str, Any]:
        """Localhost-only pairing info for the Control Panel QR/PIN modal."""
        self._ensure_fresh_pin()
        check_code = self.compute_check_code(cert_fingerprint)
        qr_payload = {
            "service": "DeskDock",
            "pc_name": self.pc_name,
            "host": advertised_ip,
            "port": self.port,
            "qr_nonce": self._qr_nonce,
            "pin": self._pin,
            "fp": cert_fingerprint,
            "check_code": check_code,
        }
        return {
            "pc_name": self.pc_name,
            "pin": self._pin,
            "pin_formatted": f"{self._pin[:3]} {self._pin[3:]}",
            "qr_nonce": self._qr_nonce,
            "check_code": check_code,
            "expires_at": _iso_from_epoch(self._pin_expires_at),
            "qr_payload": qr_payload,
        }

    def verify_pin_or_nonce(self, pin: str | None, qr_nonce: str | None, *, consume: bool = True) -> bool:
        self._ensure_fresh_pin()
        matched = False
        if qr_nonce and hmac.compare_digest(qr_nonce.strip(), self._qr_nonce):
            matched = True
        elif pin:
            normalized = "".join(ch for ch in pin if ch.isdigit())
            if len(normalized) == 6 and hmac.compare_digest(normalized, self._pin):
                matched = True
        if matched and consume:
            # One-time secret: rotate immediately after successful pairing.
            self.regenerate_pin()
        return matched

    def create_pending_request(
        self,
        device_name: str,
        model: str,
        client_ip: str,
        *,
        device_key: str | None = None,
        connection_type: str = "wifi",
    ) -> PendingPairRequest:
        self._prune_requests()
        now = time.time()
        req = PendingPairRequest(
            request_id=f"pair_{secrets.token_hex(8)}",
            device_name=device_name.strip()[:64] or "DeskDock Phone",
            model=model.strip()[:64] or "Android",
            client_ip=client_ip,
            created_at=now,
            expires_at=now + REQUEST_TTL_SECONDS,
            device_key=device_key,
            connection_type=connection_type or "wifi",
        )
        self._requests[req.request_id] = req
        return req

    def list_pending(self) -> list[dict[str, Any]]:
        self._prune_requests()
        return [r.public_summary() for r in self._requests.values() if r.status == "pending"]

    def get_request(self, request_id: str) -> PendingPairRequest | None:
        self._prune_requests()
        return self._requests.get(request_id)

    def resolve_request(self, request_id: str, decision: Literal["allow", "deny"], device_id: str | None = None, token: str | None = None) -> PendingPairRequest | None:
        req = self.get_request(request_id)
        if req is None or req.status != "pending":
            return None
        if decision == "allow":
            req.status = "approved"
            req.device_id = device_id
            req.issued_token = token
        else:
            req.status = "denied"
        return req

    def consume_status_response(self, request_id: str) -> dict[str, Any] | None:
        """Build client-facing poll response; returns the token at most once."""
        req = self.get_request(request_id)
        if req is None:
            return None
        resp: dict[str, Any] = {
            "request_id": req.request_id,
            "status": req.status,
            "pc_name": self.pc_name,
        }
        if req.status == "approved":
            resp["device_id"] = req.device_id
            if req.issued_token and not req.token_delivered:
                resp["token"] = req.issued_token
                req.token_delivered = True
                req.issued_token = None
        return resp
