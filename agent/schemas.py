"""Pydantic schemas matching app/shared/protocol.md (Phase 1).

Hard rules enforced here:
- Usage-only telemetry: NO temperature fields and NO fan RPM fields.
- Client action messages carry action_id only (never raw commands or file paths).
- Public shortcut payloads omit internal executable/hotkey definitions.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field


def utc_now_iso() -> str:
    """Return an ISO-8601 UTC timestamp string."""
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def make_envelope(msg_type: str, payload: dict[str, Any] | BaseModel, msg_id: str | None = None) -> dict[str, Any]:
    """Build a standard DeskDock WebSocket envelope."""
    data = payload.model_dump() if isinstance(payload, BaseModel) else payload
    return {
        "type": msg_type,
        "id": msg_id or f"msg_{uuid4().hex[:12]}",
        "ts": utc_now_iso(),
        "payload": data,
    }


class WsEnvelope(BaseModel):
    """Inbound/outbound WebSocket frame envelope."""

    type: str
    id: str | None = None
    ts: str | None = None
    payload: dict[str, Any] = Field(default_factory=dict)


class ErrorPayload(BaseModel):
    code: str
    message: str
    ref_id: str | None = None


class CpuStats(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = None
    usage_pct: float = Field(ge=0.0, le=100.0)
    clock_ghz: float | None = Field(default=None, ge=0.0)
    history: list[float] = Field(default_factory=list)


class GpuStats(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = None
    usage_pct: float = Field(ge=0.0, le=100.0)
    vram_used_gb: float = Field(ge=0.0)
    vram_total_gb: float = Field(ge=0.0)


class RamStats(BaseModel):
    model_config = ConfigDict(extra="forbid")

    usage_pct: float = Field(ge=0.0, le=100.0)
    used_gb: float = Field(ge=0.0)
    total_gb: float = Field(ge=0.0)


class StorageDriveStats(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    label: str
    used_gb: float = Field(ge=0.0)
    total_gb: float = Field(ge=0.0)
    usage_pct: float = Field(ge=0.0, le=100.0)
    read_mbps: float = Field(ge=0.0)
    write_mbps: float = Field(ge=0.0)


class NetworkStats(BaseModel):
    model_config = ConfigDict(extra="forbid")

    adapter_name: str
    down_mbps: float = Field(ge=0.0)
    up_mbps: float = Field(ge=0.0)


class ProcessStat(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str
    cpu_pct: float = Field(ge=0.0)
    ram_mb: float = Field(ge=0.0)


class StatsPayload(BaseModel):
    """Usage-only system stats payload (strictly no temps or fan RPM)."""

    model_config = ConfigDict(extra="forbid")

    cpu: CpuStats
    gpu: GpuStats | None = None
    ram: RamStats
    storage: list[StorageDriveStats]
    network: NetworkStats
    processes: list[ProcessStat] = Field(default_factory=list)


ActivityState = Literal["idle", "typing", "gaming", "high_load", "sleeping", "disconnected"]
LoadLevel = Literal["normal", "warm", "high"]


class ActivityPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    state: ActivityState
    foreground_app: str | None = None
    idle_sec: int = Field(ge=0)
    load_level: LoadLevel
    headline: str
    subline: str


class ActionPayload(BaseModel):
    """Inbound action request from phone — ID only, no raw commands or paths."""

    model_config = ConfigDict(extra="forbid")

    action_id: str = Field(min_length=1, max_length=64)
    source_widget_id: str | None = Field(default=None, max_length=64)


class ActionResultPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action_id: str
    ok: bool
    message: str | None = None
    pressed_state: bool | None = None


class DeviceStatusPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    battery_pct: int | None = Field(default=None, ge=0, le=100)
    charging: bool | None = None
    network_type: str | None = Field(default=None, max_length=32)
    viewport: dict[str, int] | None = None


class PublicShortcut(BaseModel):
    """Safe shortcut metadata exposed to phones (strips internal command/hotkey targets)."""

    id: str
    label: str
    icon: str
    type: Literal["hotkey", "system", "open_url", "macro", "app"]
    enabled: bool = True
    toggle: bool = False


class BootstrapResponse(BaseModel):
    layout: dict[str, Any]
    theme: dict[str, Any]
    shortcuts_public: list[PublicShortcut]
    capabilities: dict[str, Any]
    server_version: str


class PairRequestPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    device_name: str = Field(min_length=1, max_length=64)
    model: str = Field(default="Android", max_length=64)
    pin: str | None = Field(default=None, max_length=12)
    qr_nonce: str | None = Field(default=None, max_length=64)
    device_key: str | None = Field(default=None, min_length=16, max_length=128)
    connection_type: Literal["wifi", "usb"] = "wifi"


class PairResultResponse(BaseModel):
    request_id: str
    status: Literal["pending", "approved", "denied", "expired"]
    pc_name: str
    device_id: str | None = None
    token: str | None = None
    check_code: str | None = None


class PairDecisionPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    decision: Literal["allow", "deny"]


class AiUsageReportPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tool_id: str = Field(min_length=1, max_length=64)
    usage_pct: float = Field(ge=0.0, le=100.0)
    weekly_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    reset_in_sec: int = Field(default=0, ge=0)
    weekly_reset_in_sec: int | None = Field(default=None, ge=0)
    burn_rate_pct_hr: float = Field(default=0.0, ge=0.0)
    plan_label: str | None = Field(default=None, max_length=32)
    sessions: list[str] | None = None


class AiPermissionCreatePayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tool_id: str = Field(min_length=1, max_length=64)
    kind: Literal["command", "file_write", "file_read", "other"] = "command"
    summary: str = Field(min_length=1, max_length=200)


class AiPermissionResponsePayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    request_id: str = Field(min_length=1, max_length=64)
    decision: Literal["allow", "deny"]


class AiConfigUpdatePayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tool_id: str = Field(min_length=1, max_length=64)
    handling: Literal["ask_phone", "auto_deny", "off"]
