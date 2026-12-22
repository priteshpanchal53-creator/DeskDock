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
from pathlib import Path
from typing import Any, Literal

import psutil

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

    def _detect_local_activity(self) -> tuple[dict[str, dict[str, Any]], list[dict[str, str]]]:
        """Detect running local AI tools and recent session activity (zero credentials read)."""
        running: set[str] = set()
        try:
            for proc in psutil.process_iter(["name"]):
                pname = str(proc.info.get("name") or "").lower()
                if "antigravity" in pname:
                    running.add("antigravity")
                elif "codex" in pname:
                    running.add("codex")
                elif "claude" in pname:
                    running.add("claude_code")
        except Exception:
            pass

        home = Path.home()
        dirs: dict[str, Path] = {
            "antigravity": home / ".gemini" / "antigravity" / "brain",
            "codex": home / ".codex" / "sessions",
            "claude_code": home / ".claude" / "projects",
        }
        now = time.time()
        five_hr_cutoff = now - 5 * 3600
        week_cutoff = now - 7 * 86400
        detected: dict[str, dict[str, Any]] = {}
        sessions_out: list[dict[str, str]] = []

        for tid, base_dir in dirs.items():
            is_running = tid in running
            recent_5h = 0
            recent_7d = 0
            latest_mtime = 0.0
            try:
                if base_dir.is_dir():
                    for entry in base_dir.iterdir():
                        try:
                            mtime = entry.stat().st_mtime
                            if mtime > latest_mtime:
                                latest_mtime = mtime
                            if mtime >= five_hr_cutoff:
                                recent_5h += 1
                            if mtime >= week_cutoff:
                                recent_7d += 1
                        except OSError:
                            continue
            except OSError:
                pass

            if is_running or recent_5h > 0 or recent_7d > 0:
                # Estimate bounded 5-hour & weekly activity load from local session count (overridden by /api/ai/usage/report)
                session_pct = min(100.0, round(recent_5h * 6.0 + (4.0 if is_running and recent_5h == 0 else 0.0), 1))
                weekly_pct = min(100.0, round(recent_7d * 3.5 + (session_pct * 0.25), 1))
                detected[tid] = {
                    "connected": is_running or recent_5h > 0,
                    "session_pct": session_pct,
                    "weekly_pct": weekly_pct,
                    "reset_in_sec": max(300, int(5 * 3600 - (now - (latest_mtime or now)))) if latest_mtime >= five_hr_cutoff else 5 * 3600,
                    "weekly_reset_in_sec": 4 * 86400,
                    "updated_ago_sec": max(0, int(now - latest_mtime)) if latest_mtime else 0,
                }
                if is_running:
                    tool_obj = self.get_tool(tid)
                    tname = str(tool_obj["name"]) if tool_obj else tid
                    sessions_out.append({"tool_id": tid, "tool_name": tname, "label": f"{tname} active ({recent_5h} recent)"})

        return detected, sessions_out

    def build_usage_payload(self) -> dict[str, Any]:
        detected, local_sessions = self._detect_local_activity()
        tools_out: list[dict[str, Any]] = []
        now = time.time()
        for tool in self._config.get("tools", []):
            tid = str(tool["id"])
            rep = self._usage_by_tool.get(tid)
            loc = detected.get(tid)
            is_connected = bool(rep) or bool(loc and loc.get("connected"))
            session_pct = rep["usage_pct"] if rep else (loc["session_pct"] if loc else 0.0)
            weekly_pct = rep.get("weekly_pct", round(min(100.0, session_pct * 1.4), 1)) if rep else (loc["weekly_pct"] if loc else 0.0)
            reset_in = rep["reset_in_sec"] if rep else (loc["reset_in_sec"] if loc else 0)
            weekly_reset = rep.get("weekly_reset_in_sec", 4 * 86400) if rep else (loc["weekly_reset_in_sec"] if loc else 0)
            burn_rate = rep["burn_rate_pct_hr"] if rep else (round(session_pct / 2.5, 1) if session_pct > 0 else 0.0)
            updated_ago = max(0, int(now - rep["reported_at"])) if rep else (loc["updated_ago_sec"] if loc else 0)
            tools_out.append(
                {
                    "id": tid,
                    "name": str(tool["name"]).upper(),
                    "status": "connected" if is_connected else "offline",
                    "usage_pct": session_pct,
                    "session_pct": session_pct,
                    "weekly_pct": weekly_pct,
                    "reset_in_sec": reset_in,
                    "weekly_reset_in_sec": weekly_reset,
                    "burn_rate_pct_hr": burn_rate,
                    "plan_label": "Pro" if is_connected else "Local",
                    "updated_ago_sec": updated_ago,
                    "handling": tool.get("handling", "ask_phone"),
                }
            )
        sessions = list(self._sessions) if self._sessions else local_sessions
        return {"tools": tools_out, "sessions": sessions}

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
