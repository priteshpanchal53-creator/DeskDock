# DeskDock 30-Second Intro Video

Built with **Remotion (React)**, **@remotion/three / Three.js**, and **edge-tts** (free voiceover fallback — no paid APIs or cloud rendering).

## Quick Commands

```powershell
# 1. Generate/regenerate voiceover, timing.json, and .srt captions
..\.venv\Scripts\python.exe scripts\generate_vo.py

# 2. Preview interactively in Remotion Studio
npm run dev

# 3. Render 1920x1080 H.264 MP4 (30 fps)
npm run render

# 4. Render 1080x1920 vertical version (social)
npm run render:vertical
```

## Swapping Your Real Screenshots

Drop your real screenshots into `video/assets/` (exact filenames):
- `phone-home.png`
- `phone-system.png`
- `phone-shortcuts.png`
- `phone-ai.png`
- `panel-layout.png`
- `panel-themes.png`
- `panel-devices.png`

Any missing screenshot automatically displays a clearly labelled frosted-glass placeholder.

## Adding Background Music & SFX (Optional)

Drop your royalty-free audio files into `video/public/audio/`:
- `music.mp3` — automatically ducked under the voiceover
- `sfx-tap.wav` — optional UI tap
- `sfx-whoosh.wav` — optional transition whoosh

## Editing the Voiceover

Edit the `LINES` list in `scripts/generate_vo.py`, then re-run:

```powershell
..\.venv\Scripts\python.exe scripts\generate_vo.py
```

This updates `src/timing.json`, `public/audio/vo-*.mp3`, and `out/deskdock-intro.srt`.
