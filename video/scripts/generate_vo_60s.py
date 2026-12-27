"""Generate DeskDock 60-second cinematic intro voiceover, timing JSON, and SRT captions."""

from __future__ import annotations

import asyncio
import json
import os
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AUDIO_DIR = ROOT / "public" / "audio"
OUT_DIR = ROOT / "out"
TIMING_PATH = ROOT / "src" / "timing60.json"
SRT_PATH = OUT_DIR / "deskdock-intro-60s.srt"

VOICE = os.environ.get("DESKDOCK_VO_VOICE", "en-US-AndrewNeural")
RATE = os.environ.get("DESKDOCK_VO_RATE", "+0%")

LINES = [
    {"id": "hook1", "start_s": 3.4, "text": "That old Android phone sitting in your drawer?"},
    {"id": "hook2", "start_s": 6.8, "text": "Don't let it collect dust. Give it a second life."},
    {"id": "intro", "start_s": 10.6, "text": "Meet DeskDock. A frosted-glass desk companion built for Windows."},
    {"id": "home", "start_s": 15.8, "text": "Keep a little pixel pet on your desk that reacts to everything you do."},
    {"id": "system", "start_s": 21.4, "text": "Monitor CPU, GPU, RAM, storage, and network speeds in real time."},
    {"id": "shortcuts", "start_s": 27.6, "text": "Trigger shortcuts, launch your favorite apps, and control Discord with one tap."},
    {"id": "panel", "start_s": 34.4, "text": "Open the Control Panel right in your browser. Drag widgets, switch pets, and customize every pixel."},
    {"id": "themes", "start_s": 41.6, "text": "Pick a glass theme, tune the blur, and watch changes sync live on your phone."},
    {"id": "connect", "start_s": 47.4, "text": "Connect over Wi-Fi or USB. Pair multiple phones at once with zero cloud."},
    {"id": "privacy", "start_s": 52.8, "text": "No accounts. No subscriptions. No telemetry."},
    {"id": "end", "start_s": 56.2, "text": "DeskDock. Your desk, your design."},
]


def _fmt_srt(seconds: float) -> str:
    ms = int(round(max(0.0, seconds) * 1000))
    hh = ms // 3_600_000
    mm = (ms % 3_600_000) // 60_000
    ss = (ms % 60_000) // 1000
    rem = ms % 1000
    return f"{hh:02d}:{mm:02d}:{ss:02d},{rem:03d}"


def _probe_duration(path: Path) -> float:
    ffprobe = shutil.which("ffprobe")
    if ffprobe:
        res = subprocess.run(
            [ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
            capture_output=True,
            text=True,
            check=False,
        )
        try:
            return float(res.stdout.strip())
        except ValueError:
            pass
    size_bytes = path.stat().st_size if path.exists() else 0
    return max(1.0, size_bytes / 6000.0)


async def _synth_all() -> None:
    import edge_tts

    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    segments = []
    cursor_s = 0.0
    for i, item in enumerate(LINES):
        out_mp3 = AUDIO_DIR / f"vo60-{i:02d}-{item['id']}.mp3"
        comm = edge_tts.Communicate(item["text"], VOICE, rate=RATE)
        await comm.save(str(out_mp3))
        dur = round(_probe_duration(out_mp3), 3)
        start_s = round(max(item["start_s"], cursor_s + (0.22 if segments else 0.0)), 3)
        end_s = round(start_s + dur, 3)
        cursor_s = end_s
        segments.append({
            "id": item["id"],
            "text": item["text"],
            "file": f"audio/{out_mp3.name}",
            "start_s": start_s,
            "duration_s": dur,
            "end_s": end_s,
        })
        print(f"[{item['id']}] {start_s:.2f}s -> {end_s:.2f}s ({dur:.2f}s): {item['text']}")

    TIMING_PATH.write_text(
        json.dumps({"fps": 30, "duration_s": 60, "duration_frames": 1800, "voice": VOICE, "segments": segments}, indent=2) + "\n",
        encoding="utf-8",
    )

    srt_lines = []
    for idx, seg in enumerate(segments, start=1):
        srt_lines.append(f"{idx}\n{_fmt_srt(seg['start_s'])} --> {_fmt_srt(seg['end_s'])}\n{seg['text']}\n")
    SRT_PATH.write_text("\n".join(srt_lines), encoding="utf-8")
    print(f"Wrote {TIMING_PATH} and {SRT_PATH}")


if __name__ == "__main__":
    asyncio.run(_synth_all())
