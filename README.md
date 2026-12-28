# DeskDock v2

Turn your old Android phone into a landscape desk companion for your Windows PC.  
**100% free. Local-only. No cloud, no accounts, no telemetry.** Lowkey just clean desk vibes.

## Features
- **Standalone Windows App (Tauri v2 + Rust)** — opens full screen, lightweight on RAM, no browser tabs needed.
- **All-in-One Installer** — `DeskDock-Studio-Setup.exe` bundles both **DeskDock Studio** and the PC agent in one download.
- **Custom Layout Editor** — `12×12` snap grid, live **Phone View** tab, drag-and-drop **Pages**, right-click menu to **Rename**, **Change Icon**, **Clear**, or **Delete**, plus a 4-second **Undo** toast.
- **Shortcuts & PC Apps** — one-tap allowlisted actions and desktop app launchers with drag-and-drop reordering and Undo on delete.
- **Themes & Navigation** — **Amber Studio** & **Liquid Glass** modes, curved preset wheel, and customizable **Left Dock / Sidebar / Top Navbar** order (with smooth `anime.js` transitions).
- **Live PC Stats & Desk Pet** — CPU, GPU, RAM, storage, and network usage at a glance, plus an animated desk pet that reacts to your PC load.
- **Auto AI Quotas** — reads local **Claude Code** & **Codex** session logs automatically (zero manual setup).
- **Multi-Phone Pairing** — connect multiple Android phones over **Wi-Fi** (pinned TLS on port `8421`) or **USB** (`adb reverse`). Pair via **QR Code**, **PIN**, or **Ask PC**.
- **Opt-in Updates** — check and install GitHub Releases straight from **Devices & Settings** (off by default).

## Quick Start
1. Download **`DeskDock-Studio-Setup.exe`** and **`DeskDock.apk`** from [Releases](https://github.com/priteshpanchal53-creator/DeskDock/releases).
2. Run **`DeskDock-Studio-Setup.exe`**.  
   *(If Windows SmartScreen pops up → click **More info → Run anyway**.)*
3. Install **`DeskDock.apk`** on your Android phone.
4. In **DeskDock Studio → Devices & Settings**, click **Allow Port 8421** (for Wi-Fi).
5. Open the app on your phone and pair via **QR Code**, **PIN**, or **Ask PC** (right-click any paired device to **Rename**, **Revoke**, or **Delete**).

## Security
- Localhost-only Control Panel (`127.0.0.1:8420`).
- Separate HTTPS/WSS phone server (`8421`) with pinned ECDSA TLS certs and SHA-256 hashed device keys.
- One-time 2-minute pairing codes, rate limiting, and instant revoke.
- Shortcuts run allowlisted action IDs only — no raw commands over the network.

## What You Need to Build From Source
- **Python 3.11+**, **Node.js 20+**, **Rust / Cargo + MSVC Build Tools**, and **Java JDK 21 + Android SDK** (for the APK).

```powershell
# Setup
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r agent/requirements.txt
npm --prefix app install
npm --prefix desktop install

# Build full Windows stack (frontend + agent + Tauri app + installer)
.\desktop\build_desktop.ps1

# Build Android APK
.\agent\build_apk.ps1
```

## Project Structure
```text
DeskDock/
├── agent/      PC agent (FastAPI, WebSocket, telemetry, pairing, AI quotas, updater)
├── app/        React UI (phone/, panel/, shared/)
├── desktop/    Tauri v2 + Rust desktop shell
├── installer/  Custom Amber Studio Windows installer
├── android/    Capacitor Android project
└── .github/    Automated Windows release workflow
```
