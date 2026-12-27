# DeskDock Vertical Reel — edit/project.md

## Session 1 — 2026-12-25

**Strategy:** User requested turning `video/out/deskdock-launch-60s.mp4` into a 1080×1920@30fps vertical reel with bold word-by-word captions, a 3s hook title, simple motion graphics on key points, and `@workflow_aitools` lower third, previewed before rendering `reel.mp4`. After reviewing the plan, user confirmed **"go and make it 1 minute long"** — keeping all 11 beats (60.0s full duration).
**Decisions:**
- Cropped bottom 108px (`1920×972`) into `edit/final.mp4` (`-g 30`, H.264 + AAC 48kHz) to cleanly eliminate the old landscape captions while preserving 100% of the 3D phones, monitors, and S4 Emerald/Amber/Coral chips.
- Extracted 108 exact millisecond `WordBoundary` timings via `edge-tts` into `edit/transcript_words.json`.
- Built editable HyperFrames 9:16 project at `edit/reel/` with local bundled Inter & JetBrains Mono fonts, Frame-0 hook (`OLD PHONE. NEW PC DECK.`), 9 key-point motion cards, word-by-word uppercase captions, and `@workflow_aitools` lower third strictly inside TikTok/Reels/Shorts safe area (`x: 120–780px`, `y: 288–1248px`).
**Outstanding:** Preview open for user approval before rendering `edit/reel.mp4`.
