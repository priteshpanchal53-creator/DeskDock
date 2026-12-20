"""Local AI tools usage & permission bridge for DeskDock (Phase 9).

- Zero cloud traffic, zero fake data: tools report locally via localhost-only endpoints.
- Supports per-tool permission handling: `ask_phone`, `auto_deny`, `off`.
- Persists tool configuration in `%APPDATA%\\DeskDock\\ai_config.json`.
"""

from __future__ import annotations

import secrets
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Literal

HandlingMode = Literal["ask_phone", "auto_deny", "off"]
DecisionType = Literal["allow", "deny", "expired", "auto_denied"]
REQUEST_TTL_SECONDS = 120

DEFAULT_AI_TOOLS: list[dict[str, Any]] = [
    {"id": "claude_code", "name": "Claude Code", "handling": "ask_phone"},
    {"id": "codex", "name": "Codex", "handling": "ask_phone"},
    {"id": "antigravity", "name": "Antigravity", "handling": "ask_phone"},
]


def _iso_from_epoch(epoch: float) -> str:
    return datetime.fromtimestamp(epoch, tz=timezone.utc).isoformat().replace("+00:00", "Z")


@dataclass
class PendingAiPermission:
    request_id: str
    tool_id: str
    tool_name: str
    kind: Literal["command", "file_write", "file_read", "other"]
    summary: str
    created_at: float
    expires_at: float
    decision: DecisionType | None = None
    resolved_by: str | None = None

    def to_payload(self) -> dict[str, Any]:
        out: dict[str, Any] = {
            "request_id": self.request_id,
            "tool_id": self.tool_id,
            "tool_name": self.tool_name,
            "kind": self.kind,
            "summary": self.summary,
            "expires_at": _iso_from_epoch(self.expires_at),
        }
        if self.decision:
            out["decision"] = self.decision
        return out


class AiBridge:
    """Tracks live AI tool usage reports, active sessions, and permission approvals."""

    def __init__(self, initial_config: dict[str, Any]) -> None:
        self._config = initial_config
        self._usage_by_tool: dict[str, dict[str, Any]] = {}
        self._sessions: list[dict[str, str]] = []
        self._permissions: dict[str, PendingAiPermission] = {}

    def get_config(self) -> dict[str, Any]:
        return self._config

    def set_tool_handling(self, tool_id: str, handling: HandlingMode) -> dict[str, Any] | None:
        for tool in self._config.get("tools", []):
            if tool.get("id") == tool_id:
                tool["handling"] = handling
                return tool
        return None

    def get_tool(self, tool_id: str) -> dict[str, Any] | None:
        for tool in self._config.get("tools", []):
            if tool.get("id") == tool_id:
                return tool
        return None

    def update_usage(
        self,
        tool_id: str,
        usage_pct: float,
        reset_in_sec: int,
        burn_rate_pct_hr: float,
        sessions: list[str] | None = None,
    ) -> dict[str, Any]:
        tool = self.get_tool(tool_id)
        name = tool["name"] if tool else tool_id
        self._usage_by_tool[tool_id] = {
            "usage_pct": round(max(0.0, min(100.0, usage_pct)), 1),
            "reset_in_sec": max(0, int(reset_in_sec)),
            "burn_rate_pct_hr": round(max(0.0, burn_rate_pct_hr), 1),
            "reported_at": time.time(),
        }
        if sessions is not None:
            self._sessions = [s for s in self._sessions if s["tool_id"] != tool_id]
            for label in sessions[:6]:
                clean = label.strip()[:64]
                if clean:
                    self._sessions.append({"tool_id": tool_id, "tool_name": name, "label": clean})
        return self.build_usage_payload()

    def build_usage_payload(self) -> dict[str, Any]:
        tools_out: list[dict[str, Any]] = []
        for tool in self._config.get("tools", []):
            tid = str(tool["id"])
            rep = self._usage_by_tool.get(tid)
            tools_out.append(
                {
                    "id": tid,
                    "name": str(tool["name"]).upper(),
                    "status": "connected" if rep else "offline",
                    "usage_pct": rep["usage_pct"] if rep else 0,
                    "reset_in_sec": rep["reset_in_sec"] if rep else 0,
                    "burn_rate_pct_hr": rep["burn_rate_pct_hr"] if rep else 0,
                    "handling": tool.get("handling", "ask_phone"),
                }
            )
        return {"tools": tools_out, "sessions": list(self._sessions)}

    def _prune(self) -> list[PendingAiPermission]:
        now = time.time()
        expired: list[PendingAiPermission] = []
        for req in list(self._permissions.values()):
            if req.decision is None and now >= req.expires_at:
                req.decision = "expired"
                req.resolved_by = "timeout"
                expired.append(req)
            elif req.decision is not None and now >= req.expires_at + 300:
                self._permissions.pop(req.request_id, None)
        return expired

    def create_permission_request(
        self,
        tool_id: str,
        kind: Literal["command", "file_write", "file_read", "other"],
        summary: str,
    ) -> tuple[PendingAiPermission, bool]:
        """Create a permission request. Returns `(req, should_broadcast_to_phone)`."""
        self._prune()
        tool = self.get_tool(tool_id)
        tool_name = str(tool["name"]).upper() if tool else tool_id.upper()
        handling: HandlingMode = tool.get("handling", "ask_phone") if tool else "ask_phone"
        now = time.time()
        req = PendingAiPermission(
            request_id=f"perm_{secrets.token_hex(6)}",
            tool_id=tool_id,
            tool_name=tool_name,
            kind=kind,
            summary=summary.strip()[:200],
            created_at=now,
            expires_at=now + REQUEST_TTL_SECONDS,
        )
        if handling == "auto_deny":
            req.decision = "auto_denied"
            req.resolved_by = "policy_auto_deny"
            self._permissions[req.request_id] = req
            return req, False
        if handling == "off":
            req.decision = "deny"
            req.resolved_by = "policy_off"
            self._permissions[req.request_id] = req
            return req, False

        self._permissions[req.request_id] = req
        return req, True

    def resolve_permission(
        self,
        request_id: str,
        decision: Literal["allow", "deny"],
        resolved_by: str,
    ) -> PendingAiPermission | None:
        self._prune()
        req = self._permissions.get(request_id)
        if req is None or req.decision is not None:
            return None
        req.decision = decision
        req.resolved_by = resolved_by
        return req

    def get_permission(self, request_id: str) -> PendingAiPermission | None:
        self._prune()
        return self._permissions.get(request_id)

    def list_permissions(self) -> list[dict[str, Any]]:
        self._prune()
        ordered = sorted(self._permissions.values(), key=lambda r: r.created_at, reverse=True)
        return [r.to_payload() for r in ordered[:10]]
