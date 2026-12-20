"""Print live DeskDock telemetry snapshots (Phase 2 verification against Task Manager).

Run:
    .\\.venv\\Scripts\\python.exe -m agent.check_stats
"""

from __future__ import annotations

import json
import time

from .telemetry import SystemTelemetryCollector

FORBIDDEN_KEYS = ("temp", "temperature", "celsius", "rpm", "fan")


def _assert_clean(obj, path: str = "root") -> None:
    if isinstance(obj, dict):
        for k, v in obj.items():
            low = str(k).lower()
            for bad in FORBIDDEN_KEYS:
                assert bad not in low, f"Forbidden key '{k}' found at {path}"
            _assert_clean(v, f"{path}.{k}")
    elif isinstance(obj, list):
        for idx, item in enumerate(obj):
            _assert_clean(item, f"{path}[{idx}]")


def main() -> None:
    collector = SystemTelemetryCollector()
    try:
        for i in range(1, 4):
            time.sleep(1.0)
            stats, activity = collector.next_snapshot()
            stats_dict = stats.model_dump()
            act_dict = activity.model_dump()
            _assert_clean(stats_dict, "stats")
            _assert_clean(act_dict, "activity")
            print(f"\n--- Snapshot {i} ---")
            print(json.dumps({"stats": stats_dict, "activity": act_dict}, indent=2))
        print("\nPhase 2 live telemetry check PASSED (zero forbidden temp/fan/RPM keys).")
    finally:
        collector.close()


if __name__ == "__main__":
    main()
