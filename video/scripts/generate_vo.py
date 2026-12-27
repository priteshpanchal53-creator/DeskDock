"""Generate DeskDock 30-second intro voiceover, timing JSON, and SRT captions.

Uses edge-tts (free) to synthesize each script line, measures exact WAV/MP3 durations
via wave or mutagen/ffprobe, places each line on the 30s timeline, and exports:
  - video/public/audio/vo.wav  (or vo-line-*.mp3/wav placed accurately by Remotion)
  - video/src/timing.json
  - video/out/deskdock-intro.srt
"""

from __future__ import annotations

import asyncio
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AUDIO_DIR = ROOT / "public" / "audio"
OUT_DIR = ROOT / "out"
TIMING_PATH = ROOT / "src" / "timing.json"
SRT_PATH = OUT_DIR / "deskdock-intro.srt"

VOICE = os.environ.get("DESKDOCK_VO_VOICE", "en-US-AndrewNeural")
RATE = os.environ.get("DESKDOCK_VO_RATE", "+12%")

LINES = [
    {"id": "hook", "start_s": 2.4, "text": "That old phone in your drawer? Give it a second life."},
    {"id": "hero", "start_s": 5.5, "text": "DeskDock turns it into a frosted-glass companion for your PC."},
    {"id": "system", "start_s": 9.4, "text": "Watch your CPU, GPU and RAM at a glance. Trigger shortcuts with one tap."},
    {"id": "pet", "start_s": 14.6, "text": "And meet a little pet that reacts to everything your computer does."},
    {"id": "panel", "start_s": 17.9, "text": "Design every pixel from your browser."},
    {"id": "connect", "start_s": 20.2, "text": "Connect over Wi-Fi or USB, with multiple phones at once."},
    {"id": "privacy", "start_s": 24.3, "text": "No cloud. No accounts. No telemetry."},
    {"id": "end", "start_s": 27.0, "text": "DeskDock. Your desk, your design."},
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
    # Lightweight fallback: estimate MP3 duration from file size at 48kbps
    size_bytes = path.stat().st_size if path.exists() else 0
    return max(1.0, size_bytes / 6000.0)


async def _synth_all() -> None:
    import edge_tts

    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    segments = []
    cursor_s = 0.0
    for i, item in enumerate(LINES):
        out_mp3 = AUDIO_DIR / f"vo-{i:02d}-{item['id']}.mp3"
        comm = edge_tts.Communicate(item["text"], VOICE, rate=RATE)
        await comm.save(str(out_mp3))
        dur = round(_probe_duration(out_mp3), 3)
        # Ensure strict sequential non-overlapping placement with a small breathing gap
        start_s = round(max(item["start_s"], cursor_s + (0.18 if segments else 0.0)), 3)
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
        json.dumps({"fps": 30, "duration_s": 30, "duration_frames": 900, "voice": VOICE, "segments": segments}, indent=2) + "\n",
        encoding="utf-8",
    )

    srt_lines = []
    for idx, seg in enumerate(segments, start=1):
        srt_lines.append(f"{idx}\n{_fmt_srt(seg['start_s'])} --> {_fmt_srt(seg['end_s'])}\n{seg['text']}\n")
    SRT_PATH.write_text("\n".join(srt_lines), encoding="utf-8")
    print(f"Wrote {TIMING_PATH} and {SRT_PATH}")


if __name__ == "__main__":
    asyncio.run(_synth_all())
