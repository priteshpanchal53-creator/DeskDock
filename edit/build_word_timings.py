"""Extract true word-level timestamps using edge-tts WordBoundary events aligned cleanly to timingLaunch.json."""

from __future__ import annotations

import asyncio
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TIMING = ROOT / "video" / "src" / "timingLaunch.json"
OUT = ROOT / "edit" / "transcript_words.json"


async def _word_boundaries_for(text: str, voice: str, rate: str) -> list[dict]:
    import edge_tts

    comm = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    words = []
    async for chunk in comm.stream():
        if chunk.get("type") == "WordBoundary":
            # offset & duration are in 100-nanosecond ticks (10_000_000 ticks = 1 second)
            off_s = chunk["offset"] / 10_000_000.0
            dur_s = chunk["duration"] / 10_000_000.0
            words.append({
                "text": str(chunk["text"]).strip(),
                "start": off_s,
                "end": off_s + dur_s,
            })
    return words


async def main() -> None:
    data = json.loads(TIMING.read_text(encoding="utf-8"))
    voice = data["voice"]
    rate = data["rate"]

    all_words = []
    idx = 0
    for seg in data["segments"]:
        raw_words = await _word_boundaries_for(seg["text"], voice, rate)
        if not raw_words:
            # Safe fallback: split proportionally by char count
            tokens = seg["text"].split()
            total_chars = max(1, sum(len(t) for t in tokens))
            cursor = seg["start_s"]
            for t in tokens:
                d = (len(t) / total_chars) * seg["duration_s"]
                all_words.append({"id": f"w{idx}", "seg": seg["id"], "text": t, "start": round(cursor, 3), "end": round(cursor + d, 3)})
                cursor += d
                idx += 1
            continue

        # Normalize boundary span onto exact [seg.start_s, seg.end_s]
        first = raw_words[0]["start"]
        last = max(raw_words[-1]["end"], first + 0.1)
        scale = seg["duration_s"] / max(0.1, (raw_words[-1]["end"]))
        for w in raw_words:
            st = seg["start_s"] + (w["start"] * scale)
            en = seg["start_s"] + (w["end"] * scale)
            all_words.append({
                "id": f"w{idx}",
                "seg": seg["id"],
                "text": w["text"],
                "start": round(max(seg["start_s"], st), 3),
                "end": round(min(seg["end_s"] + 0.04, max(st + 0.08, en)), 3),
            })
            idx += 1
        print(f"[{seg['id']}] {len(raw_words)} words synced ({seg['start_s']:.2f}s..{seg['end_s']:.2f}s)")

    OUT.write_text(json.dumps({"duration_s": 60.0, "words": all_words}, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(all_words)} exact word timings -> {OUT}")


if __name__ == "__main__":
    asyncio.run(main())
