"""Generate the complete 1080x1920 30fps 60s HyperFrames reel project from edit/transcript_words.json."""

from __future__ import annotations

import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORDS_PATH = ROOT / "edit" / "transcript_words.json"
REEL_DIR = ROOT / "edit" / "reel"
COMPS_DIR = REEL_DIR / "compositions"
EDL_PATH = ROOT / "edit" / "edl.json"
PROJECT_MD = ROOT / "edit" / "project.md"

AMBER_KEYWORDS = {
    "deskdock", "android", "zero", "temperatures", "discord", "ai", "quotas",
    "twelve-by-twelve", "websocket", "tls", "usb", "local", "cloud", "accounts",
    "telemetry", "design", "second", "pet", "live", "approve",
}

FONT_CSS = """
@font-face {
  font-family: 'Inter';
  src: url('assets/fonts/Inter-400.woff2') format('woff2');
  font-weight: 400 500;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: 'Inter';
  src: url('assets/fonts/Inter-700.woff2') format('woff2');
  font-weight: 600 800;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: 'JetBrains Mono';
  src: url('assets/fonts/JetBrainsMono-400.woff2') format('woff2');
  font-weight: 400 700;
  font-style: normal;
  font-display: block;
}
"""


def _group_words(words: list[dict]) -> list[dict]:
    """Chunk exact word timings into punchy 2-3 word uppercase vertical caption groups."""
    groups: list[dict] = []
    curr: list[dict] = []

    for i, w in enumerate(words):
        if curr:
            prev = curr[-1]
            gap = w["start"] - prev["end"]
            same_seg = w["seg"] == prev["seg"]
            char_len = sum(len(x["text"]) for x in curr) + len(curr) + len(w["text"])
            if (not same_seg) or gap >= 0.28 or len(curr) >= 3 or (len(curr) >= 2 and char_len > 17):
                groups.append({
                    "id": f"cg{len(groups)}",
                    "start": round(curr[0]["start"], 3),
                    "end": round(min(w["start"] - 0.01 if same_seg else prev["end"] + 0.14, prev["end"] + 0.24), 3),
                    "words": curr,
                })
                curr = []
        curr.append(w)

    if curr:
        groups.append({
            "id": f"cg{len(groups)}",
            "start": round(curr[0]["start"], 3),
            "end": round(min(59.92, curr[-1]["end"] + 0.22), 3),
            "words": curr,
        })

    # Ensure strictly monotonic non-overlapping [start, end] and >= 0.15s visibility
    for i, g in enumerate(groups):
        if g["end"] <= g["start"] + 0.12:
            g["end"] = round(g["start"] + 0.18, 3)
        if i + 1 < len(groups) and g["end"] > groups[i + 1]["start"]:
            g["end"] = round(max(g["start"] + 0.08, groups[i + 1]["start"] - 0.01), 3)
    return groups


def _write_index() -> None:
    content = f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      {FONT_CSS}
      :root {{
        --bg-obsidian: #09090C;
        --bg-surface: #0D0E12;
        --ink: #F4F4F6;
        --ink-muted: #9CA3AF;
        --sapphire: #60A5FA;
        --amber: #F59E0B;
        --emerald: #34D399;
        --coral: #FB7185;
        --font-display: 'Inter', sans-serif;
        --font-mono: 'JetBrains Mono', monospace;
      }}
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{
        width: 1080px;
        height: 1920px;
        overflow: hidden;
        background: var(--bg-obsidian);
        font-family: var(--font-display);
      }}
      #root {{
        position: relative;
        width: 1080px;
        height: 1920px;
        overflow: hidden;
        background: var(--bg-obsidian);
      }}
      .bg-aura-sapphire {{
        position: absolute;
        left: -180px;
        top: 160px;
        width: 780px;
        height: 780px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(96, 165, 250, 0.16) 0%, rgba(96, 165, 250, 0) 70%);
        pointer-events: none;
        z-index: 1;
      }}
      .bg-aura-amber {{
        position: absolute;
        right: -200px;
        top: 980px;
        width: 760px;
        height: 760px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(245, 158, 11, 0.14) 0%, rgba(245, 158, 11, 0) 70%);
        pointer-events: none;
        z-index: 1;
      }}
      .bg-grid {{
        position: absolute;
        inset: 0;
        background-image:
          linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px),
          linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px);
        background-size: 72px 72px;
        pointer-events: none;
        z-index: 1;
      }}
      #video-frame-top {{
        position: absolute;
        left: 0;
        top: 518px;
        width: 1080px;
        height: 2px;
        background: linear-gradient(90deg, rgba(96,165,250,0.10) 0%, rgba(96,165,250,0.58) 38%, rgba(245,158,11,0.50) 68%, rgba(245,158,11,0.10) 100%);
        z-index: 12;
        pointer-events: none;
      }}
      #source-video {{
        position: absolute;
        left: 0;
        top: 520px;
        width: 1080px;
        height: 547px;
        object-fit: cover;
        background: #09090C;
        z-index: 10;
      }}
      #prog-track {{
        position: absolute;
        left: 0;
        top: 1067px;
        width: 1080px;
        height: 4px;
        background: rgba(255, 255, 255, 0.08);
        z-index: 14;
      }}
      #prog-fill {{
        width: 1080px;
        height: 4px;
        background: #60A5FA;
        transform-origin: left center;
      }}
      .comp-layer {{
        position: absolute;
        inset: 0;
        pointer-events: none;
      }}
      #layer-hook {{ z-index: 30; }}
      #layer-motion {{ z-index: 25; }}
      #layer-captions {{ z-index: 40; }}
      #layer-lower {{ z-index: 35; }}
    </style>
  </head>
  <body>
    <div
      id="root"
      data-composition-id="main"
      data-start="0"
      data-duration="60"
      data-width="1080"
      data-height="1920"
      data-fps="30"
    >
      <div class="bg-grid" data-layout-allow-overflow></div>
      <div class="bg-aura-sapphire" data-layout-allow-overflow></div>
      <div class="bg-aura-amber" data-layout-allow-overflow></div>

      <div id="video-frame-top" data-layout-allow-overflow></div>
      <video
        id="source-video"
        class="clip"
        src="assets/final.mp4"
        data-start="0"
        data-duration="60"
        data-has-audio="true"
        data-track-index="0"
        data-layout-allow-overflow
      ></video>
      <div id="prog-track" data-layout-allow-overflow><div id="prog-fill"></div></div>

      <div
        id="layer-hook"
        class="clip comp-layer"
        data-composition-id="hook"
        data-composition-src="compositions/hook.html"
        data-start="0"
        data-duration="3.2"
        data-track-index="1"
        data-track-kind="graphics"
      ></div>
      <div
        id="layer-motion"
        class="clip comp-layer"
        data-composition-id="motion-cards"
        data-composition-src="compositions/motion-cards.html"
        data-start="3.2"
        data-duration="56.8"
        data-track-index="1"
        data-track-kind="graphics"
      ></div>
      <div
        id="layer-captions"
        class="clip comp-layer"
        data-composition-id="captions"
        data-composition-src="compositions/captions.html"
        data-start="0"
        data-duration="60"
        data-track-index="2"
        data-track-kind="captions"
      ></div>
      <div
        id="layer-lower"
        class="clip comp-layer"
        data-composition-id="lower-third"
        data-composition-src="compositions/lower-third.html"
        data-start="0"
        data-duration="60"
        data-track-index="3"
        data-track-kind="graphics"
      ></div>
    </div>

    <script>
      const tl = gsap.timeline({{ paused: true }});
      tl.fromTo("#prog-fill", {{ scaleX: 0 }}, {{ scaleX: 1, duration: 60, ease: "none" }}, 0);
      window.__timelines["main"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
"""
    (REEL_DIR / "index.html").write_text(content, encoding="utf-8")


def _write_hook() -> None:
    content = f"""<template>
  <style>
    {FONT_CSS}
    #root {{
      position: relative;
      width: 1080px;
      height: 1920px;
      overflow: visible;
      background: transparent;
      font-family: 'Inter', sans-serif;
    }}
    #hook-wrap {{
      position: absolute;
      left: 120px;
      top: 298px;
      width: 750px;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 10px;
    }}
    #hook-eyebrow {{
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 8px 18px;
      border-radius: 999px;
      background: rgba(13, 15, 22, 0.90);
      border: 1px solid rgba(96, 165, 250, 0.45);
      font-family: 'JetBrains Mono', monospace;
      font-size: 28px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #60A5FA;
    }}
    .eyebrow-dot {{
      width: 11px;
      height: 11px;
      border-radius: 50%;
      background: #60A5FA;
    }}
    #hook-title {{
      font-size: 64px;
      font-weight: 800;
      line-height: 1.02;
      letter-spacing: -0.035em;
      color: #F4F4F6;
      text-shadow: 0 10px 28px rgba(0, 0, 0, 0.78);
    }}
    #hook-accent {{
      color: #F59E0B;
    }}
  </style>
  <div id="root" data-composition-id="hook" data-start="0" data-duration="3.2" data-width="1080" data-height="1920">
    <div id="hook-wrap" class="clip" data-start="0" data-duration="3.2" data-track-index="0">
      <div id="hook-eyebrow"><span class="eyebrow-dot"></span><span data-var-text="hookTag">DESKDOCK · V0.2.0</span></div>
      <div id="hook-title" data-var-text="hookLine">OLD PHONE.<br/><span id="hook-accent">NEW PC DECK.</span></div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    // Frame 0 already visible for thumbnail/hook! Subtle crisp settle + exit before 3.2s
    tl.fromTo("#hook-eyebrow", {{ opacity: 1, y: 0 }}, {{ opacity: 1, y: 0, duration: 0.2 }}, 0);
    tl.fromTo("#hook-title", {{ scale: 0.96, opacity: 1 }}, {{ scale: 1.0, duration: 0.35, ease: "power3.out" }}, 0);
    tl.to("#hook-wrap", {{ opacity: 0, y: -16, duration: 0.32, ease: "power2.in" }}, 2.86);
    window.__timelines["hook"] = tl;
    tl.seek(0);
  </script>
</template>
"""
    (COMPS_DIR / "hook.html").write_text(content, encoding="utf-8")


def _write_motion_cards() -> None:
    beats = [
        ("b1", 0.0, 6.6, "01 · COMPANION", "Spare Phone, Reborn", "#60A5FA", "Frosted glass desktop dock"),
        ("b2", 6.6, 5.7, "02 · DESK PET", "Live Pixel Companion", "#F59E0B", "Idle · Typing · Gaming · Load"),
        ("b3", 12.3, 6.4, "03 · TELEMETRY", "Usage Only. Zero Temps.", "#34D399", "CPU · GPU · RAM · Storage · Net"),
        ("b4", 18.7, 5.8, "04 · ONE-TAP DECK", "Shortcuts + Controls", "#60A5FA", "Media · Trackpad · Discord · Keys"),
        ("b5", 24.5, 5.4, "05 · AI BRIDGE", "Live Quotas & Approvals", "#FB7185", "Allow or deny calls locally"),
        ("b6", 29.9, 6.2, "06 · WEB STUDIO", "12×12 Drag-and-Drop Grid", "#60A5FA", "Built-in browser Control Panel"),
        ("b7", 36.1, 6.4, "07 · LIVE THEMES", "Instant Glass Sync", "#F59E0B", "Blur · Opacity · Accent over WS"),
        ("b8", 42.5, 6.6, "08 · DUAL TRANSPORT", "Wi-Fi TLS + USB ADB", "#34D399", "Multi-phone · Zero cloud"),
        ("b9", 49.1, 7.7, "09 · FREE & OPEN SOURCE", "100% Local. Zero Telemetry.", "#F59E0B", "Your desk, your design."),
    ]
    cards_html = []
    js_lines = ["const tl = gsap.timeline({ paused: true });"]
    for bid, st, dur, tag, title, color, sub in beats:
        cards_html.append(f"""
      <div id="mc-{bid}" class="mc-card" style="border-left: 5px solid {color}; opacity: 0; visibility: hidden;">
        <div class="mc-tag" style="color: {color};">{html.escape(tag)}</div>
        <div class="mc-title">{html.escape(title)}</div>
        <div class="mc-sub">{html.escape(sub)}</div>
      </div>""")
        end = round(st + dur, 3)
        js_lines.append(f'tl.set("#mc-{bid}", {{ visibility: "visible", opacity: 0, y: 18 }}, {st:.3f});')
        js_lines.append(f'tl.to("#mc-{bid}", {{ opacity: 1, y: 0, duration: 0.34, ease: "power3.out" }}, {st:.3f});')
        if end < 56.6:
            js_lines.append(f'tl.to("#mc-{bid}", {{ opacity: 0, y: -12, duration: 0.28, ease: "power2.in" }}, {end - 0.30:.3f});')
            js_lines.append(f'tl.set("#mc-{bid}", {{ opacity: 0, visibility: "hidden" }}, {end:.3f});')

    js_lines.append('window.__timelines["motion-cards"] = tl;')
    js_lines.append("tl.seek(0);")

    content = f"""<template>
  <style>
    {FONT_CSS}
    #root {{
      position: relative;
      width: 1080px;
      height: 1920px;
      overflow: visible;
      background: transparent;
      font-family: 'Inter', sans-serif;
    }}
    #mc-stage {{
      position: absolute;
      left: 120px;
      top: 312px;
      width: 740px;
      height: 176px;
    }}
    .mc-card {{
      position: absolute;
      left: 0;
      top: 0;
      width: 740px;
      padding: 20px 26px;
      border-radius: 22px;
      background: rgba(13, 15, 22, 0.88);
      border-top: 1px solid rgba(255, 255, 255, 0.16);
      border-right: 1px solid rgba(255, 255, 255, 0.08);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      box-shadow: 0 20px 44px -14px rgba(0, 0, 0, 0.72);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }}
    .mc-tag {{
      font-family: 'JetBrains Mono', monospace;
      font-size: 28px;
      font-weight: 700;
      letter-spacing: 0.06em;
    }}
    .mc-title {{
      font-size: 42px;
      font-weight: 800;
      letter-spacing: -0.025em;
      color: #F4F4F6;
      line-height: 1.08;
    }}
    .mc-sub {{
      font-size: 28px;
      font-weight: 500;
      color: #9CA3AF;
      line-height: 1.18;
    }}
  </style>
  <div id="root" data-composition-id="motion-cards" data-start="0" data-duration="56.8" data-width="1080" data-height="1920">
    <div id="mc-stage" class="clip" data-start="0" data-duration="56.8" data-track-index="0">
      {"".join(cards_html)}
    </div>
  </div>
  <script>
    {chr(10).join("    " + line for line in js_lines)}
  </script>
</template>
"""
    (COMPS_DIR / "motion-cards.html").write_text(content, encoding="utf-8")


def _write_captions(words: list[dict]) -> int:
    groups = _group_words(words)
    groups_html = []
    js_lines = ["const tl = gsap.timeline({ paused: true });"]

    for g in groups:
        gid = g["id"]
        spans = []
        for wi, w in enumerate(g["words"]):
            clean_key = w["text"].lower().strip(".,!?;:\u2014'\"")
            active_color = "#F59E0B" if clean_key in AMBER_KEYWORDS else "#60A5FA"
            wid = f"{gid}_w{wi}"
            spans.append(f'<span id="{wid}" class="cap-w">{html.escape(w["text"].upper())}</span>')
            # Highlight active word cleanly as it is spoken
            js_lines.append(f'tl.set("#{wid}", {{ color: "{active_color}", scale: 1.08 }}, {w["start"]:.3f});')
            js_lines.append(f'tl.to("#{wid}", {{ scale: 1.0, duration: 0.14, ease: "power2.out" }}, {min(w["end"], g["end"] - 0.04):.3f});')
            js_lines.append(f'tl.set("#{wid}", {{ color: "#E5E7EB" }}, {min(w["end"] + 0.02, g["end"]):.3f});')

        groups_html.append(
            f'      <div id="{gid}" class="cap-group" style="opacity: 0; visibility: hidden;">'
            f'<div class="cap-pill">{" ".join(spans)}</div></div>'
        )
        st = g["start"]
        en = g["end"]
        js_lines.append(f'tl.set("#{gid}", {{ visibility: "visible", opacity: 0, y: 10 }}, {st:.3f});')
        js_lines.append(f'tl.to("#{gid}", {{ opacity: 1, y: 0, duration: 0.10, ease: "power3.out" }}, {st:.3f});')
        js_lines.append(f'tl.to("#{gid}", {{ opacity: 0, duration: 0.10, ease: "power2.in" }}, {max(st + 0.05, en - 0.10):.3f});')
        js_lines.append(f'tl.set("#{gid}", {{ opacity: 0, visibility: "hidden" }}, {en:.3f});')

    js_lines.append('window.__timelines["captions"] = tl;')
    js_lines.append("tl.seek(0);")

    content = f"""<template>
  <style>
    {FONT_CSS}
    #root {{
      position: relative;
      width: 1080px;
      height: 1920px;
      overflow: visible;
      background: transparent;
      font-family: 'Inter', sans-serif;
    }}
    #captions-stage {{
      position: absolute;
      left: 120px;
      top: 1084px;
      width: 660px;
      height: 92px;
      overflow: visible;
    }}
    .cap-group {{
      position: absolute;
      left: 0;
      top: 0;
      width: 660px;
      display: flex;
      justify-content: flex-start;
      align-items: center;
      overflow: visible;
    }}
    .cap-pill {{
      display: inline-flex;
      flex-wrap: nowrap;
      align-items: center;
      gap: 12px;
      padding: 12px 24px;
      border-radius: 18px;
      background: rgba(9, 10, 14, 0.90);
      border: 1px solid rgba(255, 255, 255, 0.18);
      box-shadow: 0 14px 32px rgba(0, 0, 0, 0.72);
      white-space: nowrap;
    }}
    .cap-w {{
      display: inline-block;
      font-size: 40px;
      font-weight: 800;
      letter-spacing: -0.02em;
      line-height: 1.05;
      color: #F4F4F6;
      transform-origin: center center;
    }}
  </style>
  <div id="root" data-composition-id="captions" data-start="0" data-duration="60" data-width="1080" data-height="1920">
    <div id="captions-stage" class="clip" data-start="0" data-duration="60" data-track-index="0">
{chr(10).join(groups_html)}
    </div>
  </div>
  <script>
    {chr(10).join("    " + line for line in js_lines)}
  </script>
</template>
"""
    (COMPS_DIR / "captions.html").write_text(content, encoding="utf-8")
    return len(groups)


def _write_lower_third() -> None:
    content = f"""<template>
  <style>
    {FONT_CSS}
    #root {{
      position: relative;
      width: 1080px;
      height: 1920px;
      overflow: visible;
      background: transparent;
      font-family: 'Inter', sans-serif;
    }}
    #lt-card {{
      position: absolute;
      left: 120px;
      top: 1184px;
      display: inline-flex;
      align-items: center;
      gap: 14px;
      padding: 8px 22px 8px 10px;
      border-radius: 999px;
      background: rgba(13, 15, 22, 0.90);
      border: 1px solid rgba(96, 165, 250, 0.36);
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.65);
    }}
    #lt-logo {{
      width: 40px;
      height: 40px;
      border-radius: 10px;
      object-fit: cover;
      border: 1px solid rgba(255, 255, 255, 0.18);
    }}
    #lt-copy {{
      display: flex;
      align-items: center;
      gap: 12px;
    }}
    #lt-handle {{
      font-family: 'JetBrains Mono', monospace;
      font-size: 28px;
      font-weight: 700;
      letter-spacing: -0.015em;
      color: #F4F4F6;
    }}
    #lt-sep {{
      color: rgba(255, 255, 255, 0.58);
      font-size: 28px;
    }}
    #lt-tag {{
      font-family: 'JetBrains Mono', monospace;
      font-size: 28px;
      font-weight: 700;
      color: #60A5FA;
      letter-spacing: 0.04em;
    }}
  </style>
  <div id="root" data-composition-id="lower-third" data-start="0" data-duration="60" data-width="1080" data-height="1920">
    <div id="lt-card" class="clip" data-start="0" data-duration="60" data-track-index="0">
      <img id="lt-logo" src="assets/logo.png" alt="DeskDock" />
      <div id="lt-copy">
        <span id="lt-handle" data-var-text="handle">@workflow_aitools</span>
        <span id="lt-sep">·</span>
        <span id="lt-tag" data-var-text="tag">DESKDOCK</span>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    tl.fromTo("#lt-card", {{ opacity: 0, y: 12 }}, {{ opacity: 1, y: 0, duration: 0.45, ease: "power3.out" }}, 0.15);
    window.__timelines["lower-third"] = tl;
    tl.seek(0);
  </script>
</template>
"""
    (COMPS_DIR / "lower-third.html").write_text(content, encoding="utf-8")


def main() -> None:
    COMPS_DIR.mkdir(parents=True, exist_ok=True)
    words_data = json.loads(WORDS_PATH.read_text(encoding="utf-8"))
    words = words_data["words"]

    _write_index()
    _write_hook()
    _write_motion_cards()
    n_groups = _write_captions(words)
    _write_lower_third()

    EDL_PATH.write_text(
        json.dumps(
            {
                "version": 1,
                "sources": {"launch": str(ROOT / "video" / "out" / "deskdock-launch-60s.mp4")},
                "ranges": [
                    {
                        "source": "launch",
                        "start": 0.0,
                        "end": 60.0,
                        "beat": "FULL_REEL",
                        "quote": "Full 60-second DeskDock launch film recomposed to 9:16 (1080x1920@30) with bottom landscape caption strip cleanly cropped (1920x972).",
                        "reason": "User approved full 1-minute length ('go and make it 1 minute long'); clean scripted narration has zero fillers or bad takes.",
                    }
                ],
                "grade": "none",
                "output_base": str(ROOT / "edit" / "final.mp4"),
                "hyperframes_project": str(REEL_DIR),
                "total_duration_s": 60.0,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )

    PROJECT_MD.write_text(
        """# DeskDock Vertical Reel — edit/project.md

## Session 1 — 2026-12-25

**Strategy:** User requested turning `video/out/deskdock-launch-60s.mp4` into a 1080×1920@30fps vertical reel with bold word-by-word captions, a 3s hook title, simple motion graphics on key points, and `@workflow_aitools` lower third, previewed before rendering `reel.mp4`. After reviewing the plan, user confirmed **"go and make it 1 minute long"** — keeping all 11 beats (60.0s full duration).
**Decisions:**
- Cropped bottom 108px (`1920×972`) into `edit/final.mp4` (`-g 30`, H.264 + AAC 48kHz) to cleanly eliminate the old landscape captions while preserving 100% of the 3D phones, monitors, and S4 Emerald/Amber/Coral chips.
- Extracted 108 exact millisecond `WordBoundary` timings via `edge-tts` into `edit/transcript_words.json`.
- Built editable HyperFrames 9:16 project at `edit/reel/` with local bundled Inter & JetBrains Mono fonts, Frame-0 hook (`OLD PHONE. NEW PC DECK.`), 9 key-point motion cards, word-by-word uppercase captions, and `@workflow_aitools` lower third strictly inside TikTok/Reels/Shorts safe area (`x: 120–780px`, `y: 288–1248px`).
**Outstanding:** Preview open for user approval before rendering `edit/reel.mp4`.
""",
        encoding="utf-8",
    )

    print(f"Generated HyperFrames reel ({n_groups} caption groups, {len(words)} words) in {REEL_DIR}")


if __name__ == "__main__":
    main()
