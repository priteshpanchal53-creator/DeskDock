"""Real PC telemetry collector for DeskDock (Phase 2).

Uses `psutil` and `pynvml` (`nvidia-ml-py`) to report live usage percentages.
Hard rules strictly enforced:
- Usage, NOT temperatures: NEVER queries or emits temperatures (°C) or fan RPM.
- Does NOT use LibreHardwareMonitor.
- Gracefully returns `gpu=None` if no NVIDIA GPU or NVML driver is available.
- Memory and storage use GiB (bytes / 1024**3) to match Windows Task Manager / Explorer.
"""

from __future__ import annotations

import logging
import platform
import time
from collections import deque
from typing import Any

import psutil

from .activity import detect_activity
from .schemas import (
    ActivityPayload,
    CpuStats,
    GpuStats,
    LoadLevel,
    NetworkStats,
    ProcessStat,
    RamStats,
    StatsPayload,
    StorageDriveStats,
)

logger = logging.getLogger("deskdock.telemetry")

_GIB = float(1024 ** 3)
_MIB = float(1024 ** 2)
_MEGABIT = 1_000_000.0


def _read_cpu_name() -> str:
    """Read a friendly CPU model string on Windows (fallback to platform.processor)."""
    try:
        import winreg  # type: ignore[import-not-found]

        with winreg.OpenKey(
            winreg.HKEY_LOCAL_MACHINE,
            r"HARDWARE\DESCRIPTION\System\CentralProcessor\0",
        ) as key:
            value, _ = winreg.QueryValueEx(key, "ProcessorNameString")
            cleaned = " ".join(str(value).split())
            if cleaned:
                return cleaned
    except Exception:
        pass
    return platform.processor() or "CPU"


def _load_level(peak_pct: float) -> LoadLevel:
    if peak_pct > 85.0:
        return "high"
    if peak_pct >= 60.0:
        return "warm"
    return "normal"


class _NvmlReader:
    """Minimal NVML wrapper that reads GPU usage % and VRAM ONLY (never temp/fan)."""

    def __init__(self) -> None:
        self._nvml: Any = None
        self._handle: Any = None
        self._name: str = "NVIDIA GPU"
        self._available = False

        try:
            import pynvml  # type: ignore[import-untyped]

            pynvml.nvmlInit()
            handle = pynvml.nvmlDeviceGetHandleByIndex(0)
            raw_name = pynvml.nvmlDeviceGetName(handle)
            self._name = raw_name.decode("utf-8", errors="ignore") if isinstance(raw_name, bytes) else str(raw_name)
            self._nvml = pynvml
            self._handle = handle
            self._available = True
            logger.info("NVML initialized for GPU: %s (usage/VRAM only)", self._name)
        except Exception as exc:
            logger.info("NVML unavailable (%s); GPU stats will report null.", exc)

    def read(self) -> GpuStats | None:
        if not self._available or self._nvml is None or self._handle is None:
            return None
        try:
            util = self._nvml.nvmlDeviceGetUtilizationRates(self._handle)
            mem = self._nvml.nvmlDeviceGetMemoryInfo(self._handle)
            return GpuStats(
                name=self._name,
                usage_pct=round(max(0.0, min(100.0, float(util.gpu))), 1),
                vram_used_gb=round(float(mem.used) / _GIB, 2),
                vram_total_gb=round(float(mem.total) / _GIB, 2),
            )
        except Exception as exc:
            logger.debug("NVML read failed: %s", exc)
            return None

    def close(self) -> None:
        if self._available and self._nvml is not None:
            try:
                self._nvml.nvmlShutdown()
            except Exception:
                pass
            self._available = False


class SystemTelemetryCollector:
    """Collects live usage-only PC telemetry matching DeskDock schemas."""

    def __init__(self, history_points: int = 8) -> None:
        self._cpu_name = _read_cpu_name()
        self._history: deque[float] = deque([0.0] * history_points, maxlen=history_points)
        self._nvml = _NvmlReader()

        # Prime cpu_percent so the next non-blocking call reports a real interval.
        psutil.cpu_percent(interval=None)
        self._last_ts = time.monotonic()
        self._last_net_total = self._read_net_counters()
        self._last_disk_total = self._read_disk_io()

    @staticmethod
    def _read_net_counters() -> tuple[str, int, int]:
        """Return `(adapter_name, bytes_recv, bytes_sent)` for the active NIC."""
        try:
            pernic = psutil.net_io_counters(pernic=True) or {}
            stats = psutil.net_if_stats() or {}
            best_name = ""
            best_total = -1
            best_recv = 0
            best_sent = 0
            for name, counters in pernic.items():
                low = name.lower()
                if "loopback" in low:
                    continue
                if name in stats and not stats[name].isup:
                    continue
                total = counters.bytes_recv + counters.bytes_sent
                if total > best_total:
                    best_total = total
                    best_name = name
                    best_recv = counters.bytes_recv
                    best_sent = counters.bytes_sent
            if best_name:
                return best_name, best_recv, best_sent
        except Exception:
            pass

        try:
            agg = psutil.net_io_counters(pernic=False)
            if agg is not None:
                return "Network", agg.bytes_recv, agg.bytes_sent
        except Exception:
            pass
        return "Network", 0, 0

    @staticmethod
    def _read_disk_io() -> tuple[int, int] | None:
        """Return aggregate `(read_bytes, write_bytes)` if available on this host."""
        try:
            counters = psutil.disk_io_counters(perdisk=False)
            if counters is None:
                return None
            return int(counters.read_bytes), int(counters.write_bytes)
        except Exception:
            return None

    def next_snapshot(self) -> tuple[StatsPayload, ActivityPayload]:
        """Sample live system usage and build `(StatsPayload, ActivityPayload)`."""
        now = time.monotonic()
        elapsed = max(0.05, now - self._last_ts)
        self._last_ts = now

        # CPU
        cpu_pct = round(max(0.0, min(100.0, float(psutil.cpu_percent(interval=None)))), 1)
        self._history.append(cpu_pct)
        clock_ghz: float | None = None
        try:
            freq = psutil.cpu_freq()
            if freq and freq.current > 0:
                clock_ghz = round(float(freq.current) / 1000.0, 2)
        except Exception:
            clock_ghz = None

        cpu = CpuStats(
            name=self._cpu_name,
            usage_pct=cpu_pct,
            clock_ghz=clock_ghz,
            history=list(self._history),
        )

        # GPU (NVIDIA via NVML if available; None otherwise)
        gpu = self._nvml.read()

        # RAM (GiB to match Windows Task Manager)
        mem = psutil.virtual_memory()
        ram = RamStats(
            usage_pct=round(max(0.0, min(100.0, float(mem.percent))), 1),
            used_gb=round(float(mem.used) / _GIB, 1),
            total_gb=round(float(mem.total) / _GIB, 1),
        )

        # Disk I/O deltas (aggregate MB/s; assigned to primary drive only when 1 drive exists)
        disk_total = self._read_disk_io()
        total_read_mbps = 0.0
        total_write_mbps = 0.0
        if disk_total is not None and self._last_disk_total is not None:
            total_read_mbps = round(max(0.0, (disk_total[0] - self._last_disk_total[0]) / _MIB / elapsed), 1)
            total_write_mbps = round(max(0.0, (disk_total[1] - self._last_disk_total[1]) / _MIB / elapsed), 1)
        self._last_disk_total = disk_total

        storage: list[StorageDriveStats] = []
        try:
            parts = psutil.disk_partitions(all=False)
        except Exception:
            parts = []

        valid_parts = [
            p for p in parts
            if p.fstype and "cdrom" not in (p.opts or "").lower()
        ]
        for idx, part in enumerate(valid_parts):
            try:
                usage = psutil.disk_usage(part.mountpoint)
            except Exception:
                continue
            letter = part.mountpoint.rstrip("\\/").replace(":", "") or f"disk{idx}"
            label = f"{letter}: Drive" if len(letter) == 1 else part.mountpoint
            show_rw = len(valid_parts) == 1 or idx == 0
            storage.append(
                StorageDriveStats(
                    id=f"drive_{letter.lower()}",
                    label=label,
                    used_gb=round(float(usage.used) / _GIB, 1),
                    total_gb=round(float(usage.total) / _GIB, 1),
                    usage_pct=round(max(0.0, min(100.0, float(usage.percent))), 1),
                    read_mbps=total_read_mbps if show_rw else 0.0,
                    write_mbps=total_write_mbps if show_rw else 0.0,
                )
            )

        # Network deltas (Mbps)
        adapter_name, recv_bytes, sent_bytes = self._read_net_counters()
        prev_adapter, prev_recv, prev_sent = self._last_net_total
        if adapter_name == prev_adapter:
            down_mbps = round(max(0.0, ((recv_bytes - prev_recv) * 8.0) / _MEGABIT / elapsed), 2)
            up_mbps = round(max(0.0, ((sent_bytes - prev_sent) * 8.0) / _MEGABIT / elapsed), 2)
        else:
            down_mbps = 0.0
            up_mbps = 0.0
        self._last_net_total = (adapter_name, recv_bytes, sent_bytes)

        network = NetworkStats(
            adapter_name=adapter_name,
            down_mbps=down_mbps,
            up_mbps=up_mbps,
        )

        # Sample top 4 processes by RAM/CPU every ~2.5s so 100ms ticks stay lightweight
        if not hasattr(self, "_cached_processes") or (now - getattr(self, "_last_proc_sample", 0.0)) >= 2.5:
            procs: list[ProcessStat] = []
            try:
                for p in psutil.process_iter(["name", "cpu_percent", "memory_info"]):
                    info = p.info
                    pname = str(info.get("name") or "")
                    if not pname or pname.lower() in ("system idle process", "system"):
                        continue
                    mem_info = info.get("memory_info")
                    ram_mb = round(float(mem_info.rss) / _MIB, 0) if mem_info else 0.0
                    cpu_p = round(float(info.get("cpu_percent") or 0.0), 1)
                    procs.append(ProcessStat(name=pname[:28], cpu_pct=cpu_p, ram_mb=ram_mb))
                procs.sort(key=lambda x: (x.cpu_pct, x.ram_mb), reverse=True)
                self._cached_processes = procs[:4]
            except Exception:
                self._cached_processes = []
            self._last_proc_sample = now

        stats = StatsPayload(
            cpu=cpu,
            gpu=gpu,
            ram=ram,
            storage=storage,
            network=network,
            processes=getattr(self, "_cached_processes", []),
        )

        # Rich live activity classification (idle / typing / gaming / high_load / sleeping)
        peak = max(cpu_pct, ram.usage_pct, gpu.usage_pct if gpu else 0.0)
        load_level = _load_level(peak)
        activity = detect_activity(
            cpu_pct=cpu_pct,
            ram_pct=ram.usage_pct,
            gpu_pct=gpu.usage_pct if gpu else None,
            load_level=load_level,
        )
        return stats, activity

    def close(self) -> None:
        self._nvml.close()
