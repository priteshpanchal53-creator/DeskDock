# DeskDock

Turn an old Android phone into a landscape desk companion for your Windows PC — **100% free, local-only, no accounts, no cloud, no telemetry.**

DeskDock pairs a lightweight Windows tray agent (with a localhost-only Web Control Panel) to one or more full-screen landscape Android phones over **Wi-Fi (HTTPS/WSS with pinned TLS)** or **USB (`adb reverse`)**.

## Features

- **Home**: Animated flat-vector desk pet that mirrors live PC activity (`idle`, `typing`, `gaming`, `high_load`, `sleeping`, `disconnected`), live clock, and status card.
- **System**: Real-time **usage-only** cards for CPU (usage %, clock GHz, sparkline), GPU (usage %, VRAM via NVML when available), RAM (segmented bar), Storage drives, and Network up/down Mbps. Colour-coded by load (`<60%` teal, `60–85%` amber, `>85%` red). **No temperatures or fan RPM.**
- **Shortcuts**: Paginated `5×2` grid of tactile glass buttons. Phones send allowlisted **action IDs only** — never raw commands or file paths.
- **AI**: Local usage/quota cards, live permission request cards (`Allow` / `Deny`), and active sessions strip via localhost hooks (`ask_phone`, `auto_deny`, or `off`).
- **Multi-phone & Dual-Transport**: Connect multiple Android phones simultaneously over **Wi-Fi** (HTTPS/WSS on port `8766` with self-signed TLS + SHA-256 cert pinning) or **USB** (`adb reverse tcp:8766 tcp:8766`). Automatically prefers USB when plugged in and falls back to Wi-Fi if unplugged — no re-pairing.
- **Built-in Web Control Panel** (`http://127.0.0.1:8420/panel`): Layout Editor (`12×12` integer snap grid, shared or per-device layouts), Widgets gallery, Themes (solid accent, blur, opacity, border highlight, radius, weak-WebView fallback, presets, import/export), Shortcuts allowlist manager, AI Tools, Devices & Pairing QR/PIN + USB bridge, and Host Settings. Changes push live to every connected phone over WebSocket.
- **Auto-sizing landscape UI**: Fluid layout fits any Android phone screen without scrolling, with keep-awake in foreground and automatic reconnect.

## Quick Start (For Users)

Download the two release files:
1. **`DeskDockAgent.exe`** (Windows PC agent + embedded Control Panel)
2. **`DeskDock.apk`** (Android companion app)

### 1. Start the PC Agent
1. Double-click `DeskDockAgent.exe`.
   - If Windows SmartScreen appears (unsigned community build), click **More info → Run anyway**.
   - If Windows Firewall prompts, allow access on **Private networks** for TCP port **`8766`** (the Phone HTTPS/WSS port; the Web Control Panel stays strictly on `127.0.0.1:8420`).
2. Right-click the teal **DeskDock** icon in your Windows system tray → **Open Control Panel** (opens `http://127.0.0.1:8420/panel`).
3. Open **Devices & Settings** to view your **LAN Address(es)**, **TLS Certificate Fingerprint**, **Pairing QR**, and **6-digit Pairing PIN**.

### 2. Install the Android App
1. Copy `DeskDock.apk` to your Android phone and tap to install (allow **Install unknown apps** when prompted), **or** plug in via USB with **USB Debugging** enabled and click **Install APK** in the Control Panel's USB card.
2. For Wi-Fi mode, make sure the phone and PC are on the **same Wi-Fi network**. For USB mode, no Wi-Fi is needed.

### 3. Pair Once (Stays Connected Automatically)
1. In the Android app, tap the status dot in the bottom-left rail (or **Pair new phone**).
2. Either:
   - **QR Code (Recommended)**: Scan the pairing QR in the PC Control Panel (`deskdock://pair?...` containing LAN IPs, port `8766`, TLS fingerprint, and a 2-minute one-time secret).
   - **Manual PIN / Ask PC**: Enter the PC address (e.g. `192.168.1.42:8766`) and the 6-digit PIN, or tap **Ask PC** and click **Allow** in the PC Control Panel.
3. Confirm the **6-character Check Code** matches on both screens.
4. The phone generates a cryptographic `device_key`, stores it in Android Keystore (`EncryptedSharedPreferences`) alongside the pinned TLS fingerprint, and reconnects automatically across app/PC restarts. You can pair multiple PCs and switch between them.

## Security & Privacy

- **Isolated Dual-Server Architecture**:
  - **Control Panel (`http://127.0.0.1:8420`)**: Localhost-only on your PC. Serves admin routes (`/api/layout`, `/api/layouts`, `/api/theme`, `/api/shortcuts`, `/api/devices`, `/api/pair/info`, `/api/settings`, `/api/usb/*`, `/api/ai/*`).
  - **Phone Server (`https://0.0.0.0:8766`)**: Dedicated HTTPS + WSS server with a persistent ECDSA P-256 self-signed certificate. Exposes only phone routes (`/health`, `/api/pair/*`, `/api/bootstrap`, `/ws`). No plain HTTP for phone traffic.
- **Certificate Pinning & Key Hashing**: The phone pins the agent's SHA-256 certificate fingerprint on pairing and rejects any mismatched certificate. The phone generates its own `device_key`; the agent stores only its SHA-256 `key_hash` in `%APPDATA%\DeskDock\devices.json`.
- **One-Time Pairing Secrets & Rate Limiting**: Pairing QR nonces and PINs expire after **2 minutes** and burn immediately after one use. Failed/excessive pairing attempts are rate-limited (`5` attempts / minute / IP → HTTP `429`).
- **Instant Revocation**: Revoking a device in the Control Panel strips its `key_hash` and closes its active WebSocket immediately (close code `4001`).
- **Allowlisted Actions Only**: Phones only ever send `action_id` strings validated against `%APPDATA%\DeskDock\shortcuts.json`.
- **Local Storage**: Config files live locally at `%APPDATA%\DeskDock\` (`certs/`, `layout.json`, `layouts.json`, `theme.json`, `settings.json`, `shortcuts.json`, `devices.json`, `ai_config.json`).

## Test Checklist

- [ ] **Multi-phone simultaneous**: Pair 3 phones at once (2 over Wi-Fi + 1 over USB `adb reverse`); verify all 3 appear connected in **Devices & Settings** and receive live stats/layout updates.
- [ ] **Per-device layout**: Assign a custom layout to one phone in **Devices & Settings** and confirm only that phone switches layout while others keep the shared layout.
- [ ] **Revoke**: Click **Revoke** on a connected phone; verify its WebSocket drops immediately and `/api/bootstrap` returns `401`.
- [ ] **Agent restart**: Restart `DeskDockAgent.exe`; verify the TLS certificate fingerprint stays identical and paired phones reconnect automatically without re-pairing.
- [ ] **IP change / mDNS fallback**: Change the PC's Wi-Fi IP; verify the phone tries saved addresses + `_deskdock._tcp.local.` mDNS discovery or shows a clear **PC not found** state with manual address entry.
- [ ] **USB unplug / replug**: Unplug the USB cable on a paired phone and confirm automatic fallback to Wi-Fi; replug and confirm `adb reverse` restores USB transport.
- [ ] **Wrong / expired / replayed pairing secret**: Verify replaying a used QR nonce or entering a wrong PIN returns `403`, and >5 rapid attempts trigger `429`.

## Troubleshooting

- **"PC not found" or connection timeout over Wi-Fi**:
  - Ensure `DeskDockAgent.exe` is running and **Wi-Fi Mode** is enabled in **Devices & Settings**.
  - Allow TCP port **`8766`** (Private networks) in Windows Defender Firewall.
  - Verify your PC and phone are on the same Wi-Fi subnet (disable AP/Client isolation on guest Wi-Fi).
  - If your PC's IP changed (DHCP), check the current LAN IP(s) in **Devices & Settings** and update or re-scan if mDNS is blocked by your router.
- **USB mode not connecting**:
  - Use a data-capable USB cable (not charge-only).
  - Enable **Developer options → USB debugging** on Android, and tap **Allow** on the **"Allow USB debugging?"** prompt.
  - Check **Devices & Settings → USB (adb)** status; click **Refresh USB** once authorized.
- **Check Code mismatch**:
  - Cancel pairing immediately, click **Regenerate PIN/QR** in the PC Control Panel, and scan the fresh QR code.
- **Certificate / Unauthorized (`401`) error after re-pairing or revoking**:
  - Remove the saved PC profile on the phone (long-press or delete in the PC switcher) and pair again.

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
