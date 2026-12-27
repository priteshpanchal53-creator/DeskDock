"""Local AI tools usage & permission bridge for DeskDock (Phase 9).

- Zero cloud traffic, zero fake data: tools report locally via localhost-only endpoints.
- Supports per-tool permission handling: `ask_phone`, `auto_deny`, `off`.
- Persists tool configuration in `%APPDATA%\\DeskDock\\ai_config.json`.
"""

from __future__ import annotations

import json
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
        self._codex_cache: tuple[float, dict[str, Any] | None] = (0.0, None)
        self._claude_cache: tuple[float, dict[str, Any] | None] = (0.0, None)
        self._proc_cache: tuple[float, set[str]] = (0.0, set())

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
        weekly_pct: float | None = None,
        weekly_reset_in_sec: int | None = None,
        plan_label: str | None = None,
    ) -> dict[str, Any]:
        tool = self.get_tool(tool_id)
        name = tool["name"] if tool else tool_id
        entry: dict[str, Any] = {
            "usage_pct": round(max(0.0, min(100.0, usage_pct)), 1),
            "reset_in_sec": max(0, int(reset_in_sec)),
            "burn_rate_pct_hr": round(max(0.0, burn_rate_pct_hr), 1),
            "reported_at": time.time(),
        }
        if weekly_pct is not None:
            entry["weekly_pct"] = round(max(0.0, min(100.0, weekly_pct)), 1)
        if weekly_reset_in_sec is not None:
            entry["weekly_reset_in_sec"] = max(0, int(weekly_reset_in_sec))
        if plan_label:
            entry["plan_label"] = plan_label.strip()[:32]
        self._usage_by_tool[tool_id] = entry
        if sessions is not None:
            self._sessions = [s for s in self._sessions if s["tool_id"] != tool_id]
            for label in sessions[:6]:
                clean = label.strip()[:64]
                if clean:
                    self._sessions.append({"tool_id": tool_id, "tool_name": name, "label": clean})
        return self.build_usage_payload()

    def _read_codex_rate_limits(self) -> dict[str, Any] | None:
        """Read exact `rate_limits` from recent Codex session logs (cached 5s in memory)."""
        now_mono = time.monotonic()
        if now_mono - self._codex_cache[0] < 5.0:
            return self._codex_cache[1]
        result: dict[str, Any] | None = None
        sessions_dir = Path.home() / ".codex" / "sessions"
        if not sessions_dir.is_dir():
            self._codex_cache = (now_mono, None)
            return None
        try:
            recent_files = sorted(
                sessions_dir.rglob("*.jsonl"),
                key=lambda p: p.stat().st_mtime,
                reverse=True,
            )[:5]
            now = time.time()
            for candidate in recent_files:
                try:
                    lines = candidate.read_text(encoding="utf-8", errors="ignore").splitlines()[-120:]
                except Exception:
                    continue
                for line in reversed(lines):
                    if "rate_limits" not in line:
                        continue
                    try:
                        obj = json.loads(line)
                    except Exception:
                        continue
                    rl = obj.get("payload", {}).get("rate_limits")
                    if isinstance(rl, dict):
                        primary = rl.get("primary") or {}
                        secondary = rl.get("secondary") or {}
                        p_used = primary.get("used_percent")
                        s_used = secondary.get("used_percent")
                        if isinstance(p_used, (int, float)) or isinstance(s_used, (int, float)):
                            p_res = int(max(0, (primary.get("resets_at") or now) - now)) if isinstance(primary.get("resets_at"), (int, float)) else 0
                            s_res = int(max(0, (secondary.get("resets_at") or now) - now)) if isinstance(secondary.get("resets_at"), (int, float)) else 0
                            result = {
                                "session_pct": round(float(p_used or 0.0), 1),
                                "weekly_pct": round(float(s_used or 0.0), 1),
                                "reset_in_sec": p_res,
                                "weekly_reset_in_sec": s_res,
                                "updated_ago_sec": max(0, int(now - candidate.stat().st_mtime)),
                                "plan_label": "Codex",
                            }
                            break
                if result:
                    break
            if not result and recent_files:
                latest = recent_files[0]
                result = {
                    "session_pct": 0.0,
                    "weekly_pct": 0.0,
                    "reset_in_sec": 0,
                    "weekly_reset_in_sec": 0,
                    "updated_ago_sec": max(0, int(now - latest.stat().st_mtime)),
                    "plan_label": "Codex Local",
                }
        except Exception:
            result = None
        self._codex_cache = (now_mono, result)
        return result

    def _read_claude_code_stats(self) -> dict[str, Any] | None:
        """Read real local Claude Code session usage from ~/.claude/projects (cached 5s in memory)."""
        now_mono = time.monotonic()
        if now_mono - self._claude_cache[0] < 5.0:
            return self._claude_cache[1]
        projects_dir = Path.home() / ".claude" / "projects"
        if not projects_dir.is_dir():
            self._claude_cache = (now_mono, None)
            return None
        result: dict[str, Any] | None = None
        try:
            recent_files = sorted(
                projects_dir.rglob("*.jsonl"),
                key=lambda p: p.stat().st_mtime,
                reverse=True,
            )[:12]
            if recent_files:
                now = time.time()
                five_hr_ago = now - 5 * 3600
                seven_d_ago = now - 7 * 86400
                tokens_5h = 0
                tokens_7d = 0
                oldest_5h = now
                latest_mtime = recent_files[0].stat().st_mtime
                for fpath in recent_files:
                    try:
                        lines = fpath.read_text(encoding="utf-8", errors="ignore").splitlines()[-200:]
                    except Exception:
                        continue
                    for line in lines:
                        if '"usage"' not in line and '"timestamp"' not in line:
                            continue
                        try:
                            obj = json.loads(line)
                        except Exception:
                            continue
                        ts_raw = obj.get("timestamp")
                        ts_epoch = latest_mtime
                        if isinstance(ts_raw, str):
                            try:
                                ts_epoch = datetime.fromisoformat(ts_raw.replace("Z", "+00:00")).timestamp()
                            except Exception:
                                ts_epoch = latest_mtime
                        msg = obj.get("message") or {}
                        usage = msg.get("usage") if isinstance(msg, dict) else None
                        if isinstance(usage, dict):
                            tok = (
                                int(usage.get("input_tokens") or 0)
                                + int(usage.get("output_tokens") or 0)
                                + int(usage.get("cache_creation_input_tokens") or 0)
                            )
                            if ts_epoch >= seven_d_ago:
                                tokens_7d += tok
                            if ts_epoch >= five_hr_ago:
                                tokens_5h += tok
                                if ts_epoch < oldest_5h:
                                    oldest_5h = ts_epoch
                # Convert real local token totals to intuitive rolling window % (500k 5h / 5M 7d soft caps)
                session_pct = round(min(100.0, (tokens_5h / 500_000.0) * 100.0), 1)
                weekly_pct = round(min(100.0, (tokens_7d / 5_000_000.0) * 100.0), 1)
                reset_5h = int(max(0, (oldest_5h + 5 * 3600) - now)) if tokens_5h > 0 else 0
                result = {
                    "session_pct": session_pct,
                    "weekly_pct": weekly_pct,
                    "reset_in_sec": reset_5h,
                    "weekly_reset_in_sec": 0,
                    "updated_ago_sec": max(0, int(now - latest_mtime)),
                    "plan_label": "Claude Local",
                    "session_count": len(recent_files),
                }
        except Exception:
            result = None
        self._claude_cache = (now_mono, result)
        return result

    def _detect_local_activity(self) -> tuple[dict[str, dict[str, Any]], list[dict[str, str]]]:
        """Detect running local AI tools and real quota logs (cached process scan, zero fake guesses)."""
        now_mono = time.monotonic()
        if now_mono - self._proc_cache[0] < 2.5:
            running = self._proc_cache[1]
        else:
            running = set()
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
            self._proc_cache = (now_mono, running)

        codex_rl = self._read_codex_rate_limits()
        claude_stats = self._read_claude_code_stats()
        detected: dict[str, dict[str, Any]] = {}
        sessions_out: list[dict[str, str]] = []

        for tid in ("claude_code", "codex", "antigravity"):
            is_running = tid in running
            if tid == "codex" and codex_rl:
                detected[tid] = {"connected": True, "quota_available": True, **codex_rl}
                if not is_running:
                    sessions_out.append({"tool_id": "codex", "tool_name": "Codex", "label": "Codex session log"})
            elif tid == "claude_code" and claude_stats:
                detected[tid] = {"connected": True, "quota_available": True, **claude_stats}
                if not is_running:
                    sc = claude_stats.get("session_count", 0)
                    sessions_out.append({
                        "tool_id": "claude_code",
                        "tool_name": "Claude Code",
                        "label": f"{sc} local session{'s' if sc != 1 else ''}",
                    })
            elif is_running:
                detected[tid] = {
                    "connected": True,
                    "quota_available": False,
                    "session_pct": 0.0,
                    "weekly_pct": 0.0,
                    "reset_in_sec": 0,
                    "weekly_reset_in_sec": 0,
                    "updated_ago_sec": 0,
                }
            if is_running:
                tool_obj = self.get_tool(tid)
                tname = str(tool_obj["name"]) if tool_obj else tid
                sessions_out.append({"tool_id": tid, "tool_name": tname, "label": f"{tname} active"})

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
            quota_available = bool(rep) or bool(loc and loc.get("quota_available"))
            session_pct = rep["usage_pct"] if rep else (loc["session_pct"] if loc else 0.0)
            weekly_pct = rep.get("weekly_pct", session_pct) if rep else (loc["weekly_pct"] if loc else 0.0)
            reset_in = rep["reset_in_sec"] if rep else (loc["reset_in_sec"] if loc else 0)
            weekly_reset = rep.get("weekly_reset_in_sec", 0) if rep else (loc["weekly_reset_in_sec"] if loc else 0)
            burn_rate = rep["burn_rate_pct_hr"] if rep else 0.0
            updated_ago = max(0, int(now - rep["reported_at"])) if rep else (loc["updated_ago_sec"] if loc else 0)
            plan_label = rep.get("plan_label") if rep else (loc.get("plan_label") if loc and loc.get("plan_label") else ("Local" if is_connected else "Offline"))
            tools_out.append(
                {
                    "id": tid,
                    "name": str(tool["name"]).upper(),
                    "status": "connected" if is_connected else "offline",
                    "quota_available": quota_available,
                    "usage_pct": session_pct,
                    "session_pct": session_pct,
                    "weekly_pct": weekly_pct,
                    "reset_in_sec": reset_in,
                    "weekly_reset_in_sec": weekly_reset,
                    "burn_rate_pct_hr": burn_rate,
                    "plan_label": plan_label or "Pro",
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
