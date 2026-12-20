# DeskDock: PROJECT.md

> Read this file fully at the start of EVERY task. Follow it over any default habit.

## 1. What we are building

DeskDock turns an old Android phone into a landscape desk companion for a Windows PC. Three parts share one protocol:

1. **PC Agent**: background tray app. Reads PC usage, runs shortcuts, hosts the web panel and the API.
2. **Web Panel**: opens in a desktop browser. Edits layouts, widgets, themes, shortcuts, devices and settings. Changes appear live on the phone.
3. **Android APK**: full-screen landscape app. Finds the PC on Wi-Fi, renders the layout, shows live stats, sends taps back.

The design and theme are original. Do NOT copy code, assets or layouts from any existing project.

## 2. Hard rules

- **Free only.** No paid APIs, no cloud, no accounts, no telemetry, no analytics.
- **Local only.** All traffic stays on the local network. No Weather/cloud widgets.
- **Usage, not temperatures.** Show usage percentages (CPU, GPU, RAM, storage, network). Never show temperatures or fan RPM anywhere. Do not use LibreHardwareMonitor.
- **Phone sends action IDs only.** Never raw commands or file paths. The agent maps IDs to actions from its own config.
- **Pairing required.** Every request after pairing is authenticated with a token. Unpaired devices are rejected.
- **Match the design.** The Stitch export in `/design` is the source of truth for look and layout, with the Phase 0 decisions below applied.
- **Real glass effect everywhere.** Every surface, panel, rail, strip, pill, chip, control, tile, input, modal, and button uses real frosted glass physics (translucent fill + backdrop blur + saturate + 4-side bevelled 1px border + top-edge specular highlight + soft drop shadow), with a weak-WebView fallback via `[data-glass-fallback="true"]`.
- **Work in phases.** Finish and test one phase before starting the next. Ask for approval after every plan.
- **No dead code or fake data in the final build.** Mock data is allowed only during early phases and must be clearly marked.

## 3. Tech stack

| Part | Tech |
|---|---|
| Agent | Python 3.11+, FastAPI, WebSockets, `psutil`, `pynvml`, `zeroconf`, `pystray`, `pyautogui`/`pynput`, `pywin32` |
| UI (phone + panel) | React + Vite + TypeScript, CSS variables from `app/shared/theme.css` |
| Android | Capacitor (WebView wrapper), keep-awake plugin |
| Packaging | PyInstaller (agent `.exe`), Android Studio / Gradle (APK) |

## 4. Folder structure

```
DeskDock/
├── design/          Stitch export (read-only reference)
├── agent/           PC agent (Python)
├── app/
│   ├── phone/       Landscape phone screens
│   ├── panel/       Web control panel
│   └── shared/      Widgets, theme tokens (theme.css), protocol.md, WS client, types
├── android/         Capacitor project (generated)
└── PROJECT.md
```

## 5. Design system

- Flat solid background, deep charcoal (`#14161A`). **Dark mode only. No gradients anywhere.**
- Solid accents only: warm amber (`#FFB547`), soft teal (`#4FD1C5`). Red (`#FF5C5C`) only for warnings and destructive/Deny actions.
- **Real glass behaviour everywhere** (defined in `app/shared/theme.css`):
  - translucent fill around 7 to 14% white (default panel 9%)
  - backdrop blur standardised to `24px` (tightens to `12px` pressed, `28px` modals, `20px` pills/chips) with saturation boost
  - 1px bevelled border brighter on top and left, fainter on bottom and right
  - faint specular highlight on the top edge
  - soft drop shadow under each surface
  - solid colour shapes sit behind panels so the blur is visible
- One geometric sans-serif font (**Inter** only). One consistent 2px line-icon set (inline SVG).
- Standardised left phone rail width: `120px`. Standardised press scale: `0.97`.
- Forbidden: purple/blue gradients, neon glow, glossy 3D blobs, emoji, sparkle icons, generic AI imagery, decorative clutter, Light mode, extra fonts, temperatures, fan RPM.
- All values live in `app/shared/theme.css` as CSS variables. **Never hard-code a colour, blur or radius inside a component.**
- Fallback for weak Android WebViews: `[data-glass-fallback="true"]` (higher-opacity panel with no backdrop blur).

## 6. Screens

**Phone (landscape only, 2400x1080 reference):**
1. **Home**: small pet that mirrors PC activity (idle, typing, gaming, high load, sleeping, disconnected), clock, one-line status.
2. **System**: CPU, GPU, RAM, Storage cards. Large usage percentage, progress ring or bar, short history sparkline. Colour by load: teal under 60%, amber 60 to 85%, red above 85%. Network up/down strip. (No temperatures or fan RPM.)
3. **Shortcuts**: grid of large glass buttons (Task Manager, Screenshot, Snipping Tool, Lock PC, Show Desktop, Mute, Play/Pause, File Explorer, Settings, Copy Link, and more). Pressed state visible.
4. **AI**: usage and quota cards for AI tools, permission request cards with Allow / Deny, active sessions strip.

**Web panel (desktop landscape, 1440x900 reference):**
Layout Editor (drag, resize, `12×12` integer snap grid, live phone preview), Widgets gallery (no Weather), Themes (dark charcoal only, Inter only, solid accent, blur, opacity, border highlight, radius, presets, import/export), Shortcuts manager, AI Tools, Devices (pairing, revoke), Settings.

## 7. Architecture

- Default port: `8420`. mDNS service: `_deskdock._tcp.local`.
- App data folder: `%APPDATA%\DeskDock\`.
- The agent keeps a **layout JSON** (`12×12` integer grid) and a **theme JSON**.
- Full protocol & schemas live in `app/shared/protocol.md`.
- The phone fetches bootstrap/layout/theme on connect, then receives live data over WebSocket.
- Saving in the web panel updates the JSON and **pushes it live** to every connected phone.
- The phone and panel use the **same widget components** from `app/shared/`.

## 8. Behaviour requirements

- App connects automatically on launch to a paired PC. No manual IP entry in the normal flow.
- Screen stays on while the app is in the foreground and is released when minimised.
- Immersive fullscreen, locked to landscape.
- Auto-reconnect with visible connection status. Never crash on disconnect.
- Agent runs in the tray, optional start with Windows, handles multiple paired phones.

## 9. Phases

- [x] **0.** Read `/design`, extract tokens into `app/shared/theme.css`, lock protocol & `12×12` layout schema, rename to `DeskDock`.
- [x] **1.** Agent skeleton: FastAPI, WebSocket, mock stats (port `8420`). Smoke test passed.
- [x] **2.** Real stats via `psutil` and `pynvml` (usage only, no temps/fan RPM). Live telemetry & WS smoke test passed.
- [x] **3.** Shared widget components built from `/design` with real glass everywhere.
- [x] **4.** Phone screens running in a browser at landscape size (`tsc --noEmit && vite build` passed via `@rollup/wasm-node`).
- [x] **5.** Pairing and mDNS discovery (`_deskdock._tcp.local`). PIN/approval/rate-limit/revocation tests passed.
- [x] **6.** Capacitor APK project (`android/`): keep-awake, fullscreen, landscape lock, local-network HTTP/WS allowed, synced.
- [x] **7.** Web panel (`app/panel/` at `/panel`): layout editor, widgets, themes, shortcuts, AI tools, devices & pairing PIN, live WS push.
- [x] **8.** Pet states and animations (`agent/activity.py` via Windows `ctypes` + distinct CSS state animations).
- [x] **9.** AI tab: usage first, permission buttons last, live local bridge (`agent/ai_bridge.py`, zero fake data).
- [x] **10.** Packaging: tray icon (`agent/tray.py`), `dist/DeskDockAgent.exe` (PyInstaller), and `android/app/build/outputs/apk/debug/app-debug.apk` (Gradle).

## 10. Security checklist

- Bind the agent to the local network only. Never expose it to the internet.
- Reject any request without a valid token (except rate-limited pairing).
- Validate every action ID against the config allowlist.
- Do not execute strings sent by clients.
- Rate-limit pairing attempts.
- Add-ons and user macros run with the user's rights, so show a clear warning before running them.

## 11. Working agreements for the AI agent

- Start every task by restating which phase you are in.
- Propose a plan and **wait for approval** before writing code for a new phase.
- Keep changes small. Run and test before reporting done.
- Commit to Git after each working phase with a clear message.
- If something in `/design` is ambiguous, ask instead of guessing.
- Update this file when architecture decisions change.

## 12. Phase 0 Decisions Log (2026-12-20)

- Renamed product from `DeskDeck` to `DeskDock` (matching folder name).
- Extracted Stitch export zip into `design/` (read-only reference).
- Removed all temperature (`°C`) and fan RPM displays from design scope.
- Omitted `Weather` widget, `Light` mode, and alternate font choices (`Inter` only, dark charcoal only).
- Switched layout grid from `12×6` to integer `12×12`.
- Standardised rail width to `120px`, glass blur to `24px`, and press scale to `0.97`.
- Applied real frosted glass effect classes across all surface types in `app/shared/theme.css`.
- Default port: `8420`; mDNS: `_deskdock._tcp.local`.
