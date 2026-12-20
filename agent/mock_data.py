"""MOCK DATA — Phase 1 only.

This module generates deterministic, usage-only telemetry and activity states
so the WebSocket protocol can be exercised before Phase 2 wires up real
`psutil` and `pynvml` collectors.

Hard rules honored:
- NO temperatures (°C) anywhere.
- NO fan speeds (RPM) anywhere.
"""

from __future__ import annotations

from collections import deque

from .schemas import (
    ActivityPayload,
    ActivityState,
    CpuStats,
    GpuStats,
    LoadLevel,
    NetworkStats,
    RamStats,
    StatsPayload,
    StorageDriveStats,
)

# MOCK_PHASE1 marker: clearly identifies fake data during early development.
IS_MOCK_DATA = True


def _load_level(peak_pct: float) -> LoadLevel:
    if peak_pct > 85.0:
        return "high"
    if peak_pct >= 60.0:
        return "warm"
    return "normal"


class MockTelemetryGenerator:
    """Cycles cleanly across idle, typing, gaming, and high_load states."""

    _SCENARIOS: list[tuple[ActivityState, str | None, int, float, float, float, float, float, str, str]] = [
        ("idle", "explorer.exe", 180, 7.5, 3.1, 4.0, 1.2, 34.0, "Desktop Idle - CPU 8%", "Standing by · Quiet"),
        ("typing", "Code.exe", 0, 24.0, 4.2, 18.5, 2.1, 56.0, "Coding in VS Code - CPU 24%", "RAM 56% · Active session"),
        ("gaming", "CyberGame.exe", 0, 48.0, 4.75, 78.0, 6.4, 67.0, "Gaming - GPU 78%", "VRAM 6.4 / 8.0 GB"),
        ("high_load", "rustc.exe", 0, 92.0, 4.95, 62.0, 4.8, 86.0, "High CPU Load - 92%", "Compiling · RAM 86%"),
    ]

    def __init__(self, history_points: int = 8) -> None:
        self._tick = 0
        self._history: deque[float] = deque([10.0, 14.0, 18.0, 12.0, 20.0, 16.0, 22.0, 15.0], maxlen=history_points)

    def next_snapshot(self) -> tuple[StatsPayload, ActivityPayload]:
        """Return one pair of `(stats, activity)` payloads (usage-only)."""
        idx = (self._tick // 10) % len(self._SCENARIOS)
        wobble = ((self._tick % 5) - 2) * 1.4
        self._tick += 1

        state, app, idle_sec, cpu_base, clk_base, gpu_base, vram_base, ram_base, headline, subline = self._SCENARIOS[idx]

        cpu_pct = round(max(1.0, min(100.0, cpu_base + wobble)), 1)
        gpu_pct = round(max(0.0, min(100.0, gpu_base + wobble * 1.2)), 1)
        ram_pct = round(max(5.0, min(99.0, ram_base + wobble * 0.4)), 1)
        ram_total = 32.0
        ram_used = round(ram_total * (ram_pct / 100.0), 1)
        vram_total = 8.0
        vram_used = round(max(0.2, min(vram_total, vram_base + wobble * 0.05)), 1)

        self._history.append(cpu_pct)

        stats = StatsPayload(
            cpu=CpuStats(
                name="MOCK CPU",
                usage_pct=cpu_pct,
                clock_ghz=round(max(0.8, clk_base + wobble * 0.05), 2),
                history=list(self._history),
            ),
            gpu=GpuStats(
                name="MOCK GPU",
                usage_pct=gpu_pct,
                vram_used_gb=vram_used,
                vram_total_gb=vram_total,
            ),
            ram=RamStats(
                usage_pct=ram_pct,
                used_gb=ram_used,
                total_gb=ram_total,
            ),
            storage=[
                StorageDriveStats(
                    id="drive_c",
                    label="C: System",
                    used_gb=612.0,
                    total_gb=1000.0,
                    usage_pct=61.2,
                    read_mbps=round(max(0.0, 240.0 + wobble * 30.0), 1),
                    write_mbps=round(max(0.0, 88.0 + wobble * 12.0), 1),
                ),
                StorageDriveStats(
                    id="drive_d",
                    label="D: Games",
                    used_gb=1640.0,
                    total_gb=2000.0,
                    usage_pct=82.0,
                    read_mbps=round(max(0.0, 410.0 + wobble * 25.0), 1),
                    write_mbps=round(max(0.0, 32.0 + wobble * 6.0), 1),
                ),
            ],
            network=NetworkStats(
                adapter_name="Ethernet (MOCK)",
                down_mbps=round(max(0.1, 118.4 + wobble * 14.0), 1),
                up_mbps=round(max(0.1, 22.6 + wobble * 3.5), 1),
            ),
        )

        peak = max(cpu_pct, gpu_pct, ram_pct)
        activity = ActivityPayload(
            state=state,
            foreground_app=app,
            idle_sec=idle_sec,
            load_level=_load_level(peak),
            headline=headline,
            subline=subline,
        )
        return stats, activity
