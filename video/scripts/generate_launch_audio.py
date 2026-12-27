"""Generate DeskDock 60s launch film voiceover (edge-tts), timing JSON, SRT, ambient score, and UI SFX."""

from __future__ import annotations

import asyncio
import json
import math
import os
import struct
import subprocess
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AUDIO_DIR = ROOT / "public" / "audio"
OUT_DIR = ROOT / "out"
TIMING_PATH = ROOT / "src" / "timingLaunch.json"
SRT_PATH = OUT_DIR / "deskdock-launch-60s.srt"
FFPROBE = ROOT / "node_modules" / "@remotion" / "compositor-win32-x64-msvc" / "ffprobe.exe"

VOICE = os.environ.get("DESKDOCK_VO_VOICE", "en-US-AndrewNeural")
RATE = os.environ.get("DESKDOCK_VO_RATE", "+6%")
SAMPLE_RATE = 44100
TOTAL_SECONDS = 60.0

LINES = [
    {"id": "intro", "start_s": 0.65, "text": "Meet DeskDock. Built for your desk."},
    {"id": "reborn", "start_s": 4.20, "text": "Turn any spare Android phone into a frosted-glass Windows companion."},
    {"id": "pet", "start_s": 10.00, "text": "A live desk pet reacts to everything — idle, typing, gaming, or high load."},
    {"id": "system", "start_s": 15.65, "text": "Monitor CPU, GPU, RAM, storage, and network live. Zero temperatures."},
    {"id": "controls", "start_s": 21.80, "text": "Trigger shortcuts, launch apps, control media, trackpad, and Discord in one tap."},
    {"id": "ai", "start_s": 27.90, "text": "Watch local AI quotas and approve tool calls right from your desk."},
    {"id": "panel", "start_s": 33.30, "text": "Build every screen in the browser Control Panel on a twelve-by-twelve grid."},
    {"id": "themes", "start_s": 39.60, "text": "Tune glass blur, opacity, and accents — synced live over WebSocket."},
    {"id": "connect", "start_s": 46.00, "text": "Pair over Wi-Fi with pinned TLS or USB. Multiple phones, completely local."},
    {"id": "privacy", "start_s": 52.60, "text": "No cloud. No accounts. No telemetry."},
    {"id": "outro", "start_s": 56.25, "text": "DeskDock. Your desk, your design."},
]


def _fmt_srt(seconds: float) -> str:
    ms = int(round(max(0.0, seconds) * 1000))
    hh = ms // 3_600_000
    mm = (ms % 3_600_000) // 60_000
    ss = (ms % 60_000) // 1000
    rem = ms % 1000
    return f"{hh:02d}:{mm:02d}:{ss:02d},{rem:03d}"


def _probe_duration(path: Path) -> float:
    if FFPROBE.exists():
        res = subprocess.run(
            [str(FFPROBE), "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
            capture_output=True,
            text=True,
            check=False,
        )
        try:
            return float(res.stdout.strip())
        except ValueError:
            pass
    raise RuntimeError(f"Could not probe exact duration of {path}")


def _write_stereo_wav(path: Path, left: list[float], right: list[float]) -> None:
    n = min(len(left), len(right))
    peak = 1e-6
    for i in range(n):
        peak = max(peak, abs(left[i]), abs(right[i]))
    gain = 0.88 / peak if peak > 0.88 else 1.0
    frames = bytearray(n * 4)
    for i in range(n):
        l_val = max(-1.0, min(1.0, left[i] * gain))
        r_val = max(-1.0, min(1.0, right[i] * gain))
        struct.pack_into("<hh", frames, i * 4, int(l_val * 32767), int(r_val * 32767))
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(frames)


def _generate_ambient_score(segments: list[dict], out_wav: Path) -> None:
    """Create a warm, minimalist obsidian-glass electronic music bed (no external copyrighted audio)."""
    n_samples = int(TOTAL_SECONDS * SAMPLE_RATE)
    left = [0.0] * n_samples
    right = [0.0] * n_samples

    # Smooth Am9 -> Fmaj7 -> Cmaj9 -> G6 progression (4.0s per chord across 60s)
    chords = [
        [110.00, 164.81, 220.00, 261.63, 329.63],  # Am
        [87.31,  130.81, 174.61, 220.00, 261.63],  # Fmaj7
        [130.81, 196.00, 246.94, 293.66, 392.00],  # Cmaj9
        [98.00,  146.83, 196.00, 246.94, 329.63],  # G6
    ]
    # Soft crystalline pluck notes (120 BPM eighth-note shimmer in stereo)
    pluck_scale = [440.0, 523.25, 659.25, 587.33, 493.88, 659.25, 783.99, 659.25]

    # Build gentle ducking envelope around VO speech segments
    duck = [1.0] * n_samples
    for seg in segments:
        s0 = max(0, int((seg["start_s"] - 0.14) * SAMPLE_RATE))
        s1 = min(n_samples, int((seg["end_s"] + 0.18) * SAMPLE_RATE))
        fade = int(0.18 * SAMPLE_RATE)
        for i in range(s0, s1):
            t_in = min(1.0, (i - s0) / max(1, fade))
            t_out = min(1.0, (s1 - i) / max(1, fade))
            d = 1.0 - 0.56 * min(t_in, t_out)
            if d < duck[i]:
                duck[i] = d

    two_pi = 2.0 * math.pi
    bpm = 112.0
    beat_s = 60.0 / bpm

    # Subtle pad synthesis + breathing filter envelope
    for i in range(n_samples):
        t = i / SAMPLE_RATE
        # Master envelope: clean fade-in & cinematic swell before tail fade-out
        env_in = min(1.0, t / 1.4)
        env_out = min(1.0, (TOTAL_SECONDS - t) / 2.2) if t > TOTAL_SECONDS - 2.2 else 1.0
        # Dramatic hush during "No cloud. No accounts. No telemetry." (52.4-55.9)
        if 52.3 <= t <= 56.0:
            breaker = 0.25 + 0.75 * min(1.0, abs(t - 54.15) / 1.85)
        else:
            breaker = 1.0
        master = env_in * env_out * breaker * duck[i]

        bar_pos = t / 4.0
        c_idx = int(bar_pos) % len(chords)
        c_next = (c_idx + 1) % len(chords)
        xfade = max(0.0, (bar_pos - int(bar_pos) - 0.80) / 0.20)
        xfade_s = xfade * xfade * (3.0 - 2.0 * xfade)

        pad_l = 0.0
        pad_r = 0.0
        chord_a = chords[c_idx]
        chord_b = chords[c_next]
        # Warm sub bass (root note)
        sub_f = chord_a[0] * (1.0 - xfade_s) + chord_b[0] * xfade_s
        sub = 0.20 * math.sin(two_pi * (sub_f * 0.5) * t) + 0.12 * math.sin(two_pi * sub_f * t)
        pad_l += sub
        pad_r += sub

        # Slightly detuned stereo warm triangle-ish harmonics
        for k in range(1, 5):
            fa = chord_a[k]
            fb = chord_b[k]
            f = fa * (1.0 - xfade_s) + fb * xfade_s
            det = 0.0022 * (k - 2.0)
            amp = 0.055 / (0.65 + 0.22 * k)
            pad_l += amp * (math.sin(two_pi * (f * (1.0 - det)) * t) + 0.16 * math.sin(two_pi * 2.0 * f * t))
            pad_r += amp * (math.sin(two_pi * (f * (1.0 + det)) * t) + 0.16 * math.sin(two_pi * 2.0 * f * t + 0.35))

        # Subtle modern kick-pulse heartbeat from 4.0s to 53.3s (soft muted sub thump)
        pulse = 0.0
        if 4.0 <= t < 53.3:
            b_t = t % beat_s
            if b_t < 0.18:
                p_env = math.exp(-b_t * 22.0)
                p_freq = 48.0 + 68.0 * math.exp(-b_t * 36.0)
                pulse = 0.16 * p_env * math.sin(two_pi * p_freq * b_t)

        # Gentle glass shimmer arpeggio starting at 10.0s, lifting through feature scenes
        arp_l = 0.0
        arp_r = 0.0
        if 10.0 <= t < 53.2 or t >= 56.5:
            step_s = beat_s * 0.5
            s_idx = int(t / step_s)
            local_t = t - s_idx * step_s
            if local_t < 0.26:
                note = pluck_scale[(s_idx + c_idx) % len(pluck_scale)]
                if t >= 33.5 and t < 53.2 and s_idx % 2 == 1:
                    note *= 1.5
                p_env = (1.0 - math.exp(-local_t * 140.0)) * math.exp(-local_t * 10.5)
                val = 0.048 * p_env * math.sin(two_pi * note * local_t)
                pan = 0.30 if s_idx % 2 == 0 else 0.70
                arp_l += val * (1.0 - pan * 0.55)
                arp_r += val * (0.45 + pan * 0.55)

        left[i] = (pad_l + pulse + arp_l) * master * 0.58
        right[i] = (pad_r + pulse + arp_r) * master * 0.58

    _write_stereo_wav(out_wav, left, right)
    print(f"Wrote ambient score: {out_wav} ({TOTAL_SECONDS:.1f}s)")


def _generate_sfx(audio_dir: Path) -> None:
    two_pi = 2.0 * math.pi

    # 1. Soft obsidian glass chime (logo ignition & outro)
    dur = 1.4
    n = int(dur * SAMPLE_RATE)
    cl, cr = [0.0] * n, [0.0] * n
    for i in range(n):
        t = i / SAMPLE_RATE
        env = (1.0 - math.exp(-t * 90.0)) * math.exp(-t * 3.1)
        s = (
            0.35 * math.sin(two_pi * 523.25 * t)
            + 0.22 * math.sin(two_pi * 783.99 * t)
            + 0.14 * math.sin(two_pi * 1046.50 * t)
            + 0.08 * math.sin(two_pi * 1567.98 * t)
        ) * env
        cl[i] = s * 0.92
        cr[i] = s * (0.85 + 0.12 * math.sin(two_pi * 2.5 * t))
    _write_stereo_wav(audio_dir / "sfx-chime.wav", cl, cr)

    # 2. Subtle airy transition whoosh
    dur_w = 0.55
    nw = int(dur_w * SAMPLE_RATE)
    wl, wr = [0.0] * nw, [0.0] * nw
    prev = 0.0
    seed = 1337
    for i in range(nw):
        t = i / SAMPLE_RATE
        seed = (1103515245 * seed + 12345) & 0x7FFFFFFF
        noise = (seed / 0x7FFFFFFF) * 2.0 - 1.0
        # Low-pass smoothed filtered swoosh
        alpha = 0.04 + 0.14 * math.sin(math.pi * (t / dur_w))
        prev = prev + alpha * (noise - prev)
        env = math.sin(math.pi * (t / dur_w)) ** 1.8
        wl[i] = prev * env * 0.55
        wr[i] = prev * env * 0.55 * (0.65 + 0.35 * (t / dur_w))
    _write_stereo_wav(audio_dir / "sfx-whoosh.wav", wl, wr)

    # 3. Tactile glass tap/click
    dur_t = 0.12
    nt = int(dur_t * SAMPLE_RATE)
    tl, tr = [0.0] * nt, [0.0] * nt
    for i in range(nt):
        t = i / SAMPLE_RATE
        env = math.exp(-t * 58.0)
        freq = 920.0 - 520.0 * (t / dur_t)
        s = 0.55 * env * math.sin(two_pi * freq * t)
        tl[i] = s
        tr[i] = s
    _write_stereo_wav(audio_dir / "sfx-tap.wav", tl, tr)

    print("Wrote UI SFX: sfx-chime.wav, sfx-whoosh.wav, sfx-tap.wav")


async def _synth_all() -> None:
    import edge_tts

    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    segments = []
    cursor_s = 0.0
    for i, item in enumerate(LINES):
        out_mp3 = AUDIO_DIR / f"launch-{i:02d}-{item['id']}.mp3"
        comm = edge_tts.Communicate(item["text"], VOICE, rate=RATE)
        await comm.save(str(out_mp3))
        dur = round(_probe_duration(out_mp3), 3)
        start_s = round(max(item["start_s"], cursor_s + (0.28 if segments else 0.0)), 3)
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

    if cursor_s > 59.65:
        raise RuntimeError(f"Voiceover ran past 59.65s ({cursor_s:.2f}s)! Tighten script.")

    TIMING_PATH.write_text(
        json.dumps(
            {
                "fps": 30,
                "duration_s": 60,
                "duration_frames": 1800,
                "voice": VOICE,
                "rate": RATE,
                "segments": segments,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )

    srt_lines = []
    for idx, seg in enumerate(segments, start=1):
        srt_lines.append(f"{idx}\n{_fmt_srt(seg['start_s'])} --> {_fmt_srt(seg['end_s'])}\n{seg['text']}\n")
    SRT_PATH.write_text("\n".join(srt_lines), encoding="utf-8")

    _generate_ambient_score(segments, AUDIO_DIR / "launch-score.wav")
    _generate_sfx(AUDIO_DIR)
    print(f"All launch audio complete! Total VO ends at {cursor_s:.2f}s")


if __name__ == "__main__":
    asyncio.run(_synth_all())
