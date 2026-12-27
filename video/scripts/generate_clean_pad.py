"""Generate an ultra-clean, noise-free, velvety warm ambient harmonic pad (60.0s stereo WAV).
Zero white noise, zero whooshes, zero clicks, zero plucks, zero kick thumps.
"""

from __future__ import annotations

import json
import math
import struct
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TIMING = ROOT / "src" / "timingLaunch.json"
OUT = ROOT / "public" / "audio" / "clean-pad.wav"
SAMPLE_RATE = 44100
TOTAL_SECONDS = 60.0


def main() -> None:
    segs = json.loads(TIMING.read_text(encoding="utf-8"))["segments"]
    n = int(TOTAL_SECONDS * SAMPLE_RATE)

    # Smooth low-ducking curve so pure voiceover stays front and center
    duck = [1.0] * n
    fade = int(0.40 * SAMPLE_RATE)
    for seg in segs:
        s0 = max(0, int((seg["start_s"] - 0.25) * SAMPLE_RATE))
        s1 = min(n, int((seg["end_s"] + 0.30) * SAMPLE_RATE))
        for i in range(s0, s1):
            t_in = min(1.0, (i - s0) / max(1, fade))
            t_out = min(1.0, (s1 - i) / max(1, fade))
            d = 1.0 - 0.45 * min(t_in, t_out)
            if d < duck[i]:
                duck[i] = d

    # Pure warm sine-only chords (Am9 -> Fmaj7 -> Cmaj9 -> G6), 7.5s per chord = ultra calm slow swell
    chords = [
        [110.00, 164.81, 220.00, 261.63],  # A2 E3 A3 C4
        [87.31,  130.81, 174.61, 220.00],  # F2 C3 F3 A3
        [130.81, 196.00, 246.94, 293.66],  # C3 G3 B3 D4
        [98.00,  146.83, 196.00, 246.94],  # G2 D3 G3 B3
    ]
    chord_len = 7.5
    two_pi = 2.0 * math.pi
    frames = bytearray(n * 4)

    for i in range(n):
        t = i / SAMPLE_RATE
        # Very gentle fade in (2.0s) and fade out (2.8s)
        env_in = 0.5 - 0.5 * math.cos(math.pi * min(1.0, t / 2.0))
        env_out = 0.5 - 0.5 * math.cos(math.pi * min(1.0, max(0.0, (TOTAL_SECONDS - t) / 2.8)))
        # Subtle quiet breath on Privacy breaker (52.4-56.0s)
        if 52.3 <= t <= 56.1:
            u = min(1.0, abs(t - 54.2) / 1.9)
            breath = 0.4 + 0.6 * (0.5 - 0.5 * math.cos(math.pi * u))
        else:
            breath = 1.0

        pos = t / chord_len
        idx_a = int(pos) % len(chords)
        idx_b = (idx_a + 1) % len(chords)
        frac = pos - int(pos)
        # Smooth 3.0s crossfade between chords (no harmonic clicks)
        xf = max(0.0, (frac - 0.60) / 0.40)
        xf_s = xf * xf * (3.0 - 2.0 * xf)

        ca = chords[idx_a]
        cb = chords[idx_b]
        sig_l = 0.0
        sig_r = 0.0
        for k in range(4):
            fa = ca[k]
            fb = cb[k]
            # Equal-power crossfade between pure sine pitches (zero pitch-glide warble!)
            w = 0.28 if k == 0 else (0.18 / k)
            wa = math.cos(xf_s * math.pi * 0.5) * w
            wb = math.sin(xf_s * math.pi * 0.5) * w
            sig_l += wa * math.sin(two_pi * fa * t) + wb * math.sin(two_pi * fb * t)
            # Gentle stereo phase width only (no frequency detune beat!)
            ph = 0.18 * (k + 1)
            sig_r += wa * math.sin(two_pi * fa * t + ph) + wb * math.sin(two_pi * fb * t + ph)

        # Ultra-gentle bed level (~ -24 dBFS max) so crystal-clear voiceover dominates cleanly
        g = env_in * env_out * breath * duck[i] * 0.20
        lv = max(-1.0, min(1.0, sig_l * g))
        rv = max(-1.0, min(1.0, sig_r * g))
        struct.pack_into("<hh", frames, i * 4, int(lv * 32767), int(rv * 32767))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(frames)
    print(f"Wrote pure noise-free pad: {OUT} ({TOTAL_SECONDS:.1f}s)")


if __name__ == "__main__":
    main()
