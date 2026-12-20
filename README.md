# DeskDock

Turn an old Android phone into a landscape desk companion for your Windows PC — **100% free, local-only, no accounts, no cloud, no telemetry.**

DeskDock pairs a lightweight Windows tray agent (with a built-in desktop Web Control Panel) to a full-screen landscape Android app over your local Wi-Fi.

## Features

- **Home**: Animated flat-vector desk pet that mirrors live PC activity (`idle`, `typing`, `gaming`, `high_load`, `sleeping`, `disconnected`), live clock, and status card.
- **System**: Real-time **usage-only** cards for CPU (usage %, clock GHz, sparkline), GPU (usage %, VRAM via NVML when available), RAM (segmented bar), Storage drives, and Network up/down Mbps. Colour-coded by load (`<60%` teal, `60–85%` amber, `>85%` red). **No temperatures or fan RPM.**
- **Shortcuts**: Paginated `5×2` grid of tactile glass buttons. Phones send allowlisted **action IDs only** — never raw commands or file paths.
- **AI**: Local usage/quota cards, live permission request cards (`Allow` / `Deny`), and active sessions strip via localhost hooks (`ask_phone`, `auto_deny`, or `off`).
- **Built-in Web Control Panel** (`http://127.0.0.1:8420/panel`): Layout Editor (`12×12` integer snap grid), Widgets gallery, Themes (solid accent, blur, opacity, border highlight, radius, weak-WebView fallback, presets, import/export), Shortcuts allowlist manager, AI Tools, Devices & Pairing PIN/QR, and Host Settings. Changes push live to every connected phone over WebSocket.
- **Auto-sizing landscape UI**: Fluid layout fits any Android phone screen without scrolling, with keep-awake in foreground and automatic reconnect.

## Quick Start (For Users)

Download the two release files:
1. **`DeskDockAgent.exe`** (Windows PC agent + embedded Control Panel)
2. **`DeskDock.apk`** (Android companion app)

### 1. Start the PC Agent
1. Double-click `DeskDockAgent.exe`.
   - If Windows SmartScreen appears (unsigned community build), click **More info → Run anyway**.
   - If Windows Firewall prompts, allow access on **Private networks** (TCP port `8420`).
2. Right-click the teal **DeskDock** icon in your Windows system tray → **Open Control Panel** (opens `http://127.0.0.1:8420/panel`).
3. Open **Devices & Settings** to view your **PC Address** (e.g. `http://192.168.x.x:8420`) and **6-digit Pairing PIN**.

### 2. Install the Android App
1. Copy `DeskDock.apk` to your Android phone and tap to install (allow **Install unknown apps** when prompted).
2. Make sure the phone and PC are on the **same Wi-Fi network**.

### 3. Pair Once (Stays Connected Automatically)
1. In the Android app, tap the status dot in the bottom-left rail.
2. Enter the **PC Address** shown in the PC Control Panel.
3. Either:
   - **No PIN**: tap **Ask PC**, then click **Allow** in the PC Control Panel, **or**
   - **PIN**: enter the 6-digit PIN and tap **Pair with PIN**.
4. The phone saves the pairing token locally and reconnects automatically whenever the app opens.

## Security & Privacy

- All traffic stays on your local private network (`lan_only_guard` rejects non-LAN IPs with HTTP `403`).
- Control Panel admin routes (`/api/layout`, `/api/theme`, `/api/shortcuts`, `/api/devices`, `/api/pair/info`, `/api/settings`, `/api/ai/*`) are restricted to **localhost** on the PC.
- Every WebSocket and bootstrap request after pairing requires a valid per-device token (unauthorized connections close with code `4001`).
- Pairing requests are rate-limited (`5` attempts / minute / IP → HTTP `429`).
- Phones only ever send `action_id` strings validated against `%APPDATA%\DeskDock\shortcuts.json`.
- Config files live locally at `%APPDATA%\DeskDock\` (`layout.json`, `theme.json`, `settings.json`, `shortcuts.json`, `devices.json`, `ai_config.json`).

## Build From Source

Requirements (all free): **Python 3.11+**, **Node.js 20+**, **Java JDK 21 + Android SDK / Android Studio**.

```powershell
# 1. Python virtual environment & agent dependencies
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r agent/requirements.txt

# 2. Frontend dependencies
npm --prefix app install

# 3. Verify backend + frontend
.\.venv\Scripts\python.exe -m agent.smoke_test
npm --prefix app run build

# 4. Run locally in dev mode
.\.venv\Scripts\python.exe -m agent.main
# Control Panel: http://127.0.0.1:8420/panel
# Phone Preview: http://127.0.0.1:8420/
```

### Package Installable Builds

```powershell
# Build Windows standalone tray executable -> dist\DeskDockAgent.exe
.\agent\build_exe.ps1

# Build Android debug APK -> android\app\build\outputs\apk\debug\DeskDock.apk (and dist\DeskDock.apk)
.\agent\build_apk.ps1
```

*(Or open `android/` in Android Studio and click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.)*

## Local AI Hook Endpoints (Optional)

Tools running on the same PC can report live quota and request phone approvals over localhost:
- `POST http://127.0.0.1:8420/api/ai/usage/report` — `{ tool_id, usage_pct, reset_in_sec, burn_rate_pct_hr, sessions }`
- `POST http://127.0.0.1:8420/api/ai/permission/request` — `{ tool_id, kind, summary }`
- `GET  http://127.0.0.1:8420/api/ai/permission/{request_id}` — poll decision (`allow`, `deny`, `auto_denied`, `expired`)

## Design System

All visual tokens live in `app/shared/theme.css` (dark charcoal `#14161A`, flat solid soft teal `#4FD1C5` and warm amber `#FFB547`, warning red `#FF5C5C`, **Inter**, 2px inline SVG icons, frosted glass with bevelled 1px borders and specular highlights, zero CSS gradients). Weak Android WebViews can switch on the solid high-opacity fallback in **Themes**.

## Project Layout

```text
DeskDock/
├── agent/      PC agent (FastAPI, WebSocket, telemetry, mDNS, pairing, AI bridge, tray)
├── app/
│   ├── phone/  Landscape Android companion UI
│   ├── panel/  Desktop Web Control Panel (/panel)
│   └── shared/ Shared glass widgets, theme.css, protocol.md, WS client, types
├── android/    Capacitor Android project
├── design/     Read-only UI design export
└── PROJECT.md  Architecture & hard rules
```
