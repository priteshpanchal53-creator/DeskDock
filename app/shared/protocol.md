# DeskDock WebSocket Protocol & Layout Schema (Phase 0 Final)

## 1. Transport, Discovery & Auth

- **Product name**: `DeskDock`
- **Default port**: `8420` (configurable in host settings)
- **LAN bind only**: Bind to local network interface; never expose to the internet.
- **mDNS service**: `_deskdock._tcp.local`
- **App data folder**: `%APPDATA%\DeskDock\` (`layout.json`, `theme.json`, `shortcuts.json`, `devices.json`, `settings.json`, `ai_config.json`)

### HTTP Endpoints
| Method & Path | Auth | Purpose |
|---|---|---|
| `POST /api/pair/request` | None *(rate-limited)* | Phone submits `{ device_name, model, pin?, qr_nonce? }`; returns `{ request_id, status, device_id?, token? }` |
| `GET /api/pair/status/{request_id}` | None *(rate-limited)* | Poll pending PC approval |
| `GET /api/bootstrap` | Bearer token | Returns `{ layout, theme, shortcuts_public, capabilities, server_version }` |
| `GET / PUT /api/layout` | Panel (localhost) | Read/save layout JSON and broadcast live to all connected phones |
| `GET / PUT /api/theme` | Panel (localhost) | Read/save theme JSON and broadcast live to all connected phones |
| `GET / POST / PUT / DELETE /api/shortcuts` | Panel (localhost) | Manage shortcut allowlist (`shortcuts.json`); raw commands/paths never leave the agent |
| `GET / POST /api/ai/config` | Panel (localhost) | Configure AI tools & permission handling (`ask_phone`, `auto_deny`, `off`) |
| `GET /api/devices` | Panel (localhost) | List paired devices and connection status |
| `POST /api/devices/{id}/revoke` | Panel (localhost) | Revoke device token and disconnect active WS |
| `POST /api/pair/pin/regenerate` | Panel (localhost) | Regenerate pairing PIN and QR nonce |
| `GET / PUT /api/settings` | Panel (localhost) | Host settings (start with Windows, port, update interval, glass fallback) |

### WebSocket Endpoints
- **Main session**: `ws://<host>:8420/ws?token=<device_token>` (close code `4001` if missing, invalid, or revoked)
- **Pairing session** *(optional push alternative to polling)*: `ws://<host>:8420/ws/pair`

---

## 2. Message Envelope

Every WebSocket frame uses:
```json
{
  "type": "<message_type>",
  "id": "msg_uuid_or_seq",
  "ts": "2026-12-20T00:54:30.000Z",
  "payload": {}
}
```

## 3. Message Types

| Direction | `type` | Payload |
|---|---|---|
| Both | `ping` / `pong` | `{}` |
| Server → Client | `error` | `{ code, message, ref_id? }` |
| Server → Client | `stats` | Usage-only telemetry (**no temperatures, no fan RPM**): `{ cpu: { usage_pct, clock_ghz?, history: number[] }, gpu: { name?, usage_pct, vram_used_gb, vram_total_gb } \| null, ram: { usage_pct, used_gb, total_gb }, storage: [{ id, label, used_gb, total_gb, usage_pct, read_mbps, write_mbps }], network: { adapter_name, down_mbps, up_mbps } }` |
| Server → Client | `activity` | `{ state: "idle" \| "typing" \| "gaming" \| "high_load" \| "sleeping" \| "disconnected", foreground_app: string \| null, idle_sec: number, load_level: "normal" \| "warm" \| "high", headline: string, subline: string }` |
| Server → Client | `layout` | Full Layout JSON push |
| Server → Client | `theme` | Full Theme JSON push |
| Client → Server | `action` | **ID only**: `{ action_id: string, source_widget_id?: string }` |
| Server → Client | `action_result` | `{ action_id: string, ok: boolean, message?: string, pressed_state?: boolean }` |
| Client → Server | `device_status` | `{ battery_pct?: number, charging?: boolean, network_type?: string, viewport?: { width, height } }` |
| Client → Server | `pair_request` | `{ device_name, model, pin?, qr_nonce? }` *(on `/ws/pair` only)* |
| Server → Client | `pair_result` | `{ request_id, status: "pending" \| "approved" \| "denied" \| "expired" \| "rate_limited", device_id?, token?, pc_name? }` |
| Server → Client | `ai_usage` | `{ tools: [{ id, name, status: "connected" \| "offline", usage_pct, reset_in_sec, burn_rate_pct_hr, handling: "ask_phone" \| "auto_deny" \| "off" }], sessions: [{ tool_id, tool_name, label }] }` |
| Server → Client | `ai_permission_request` | `{ request_id, tool_id, tool_name, kind: "command" \| "file_write" \| "file_read" \| "other", summary, expires_at }` |
| Client → Server | `ai_permission_response` | `{ request_id, decision: "allow" \| "deny" }` |
| Server → Client | `ai_permission_resolved` | `{ request_id, decision: "allow" \| "deny" \| "expired" \| "auto_denied", resolved_by }` |

---

## 4. Layout JSON Schema (`12×12` Integer Grid)

```json
{
  "schema_version": 1,
  "revision": 1,
  "updated_at": "2026-12-20T00:54:30.000Z",
  "grid": {
    "columns": 12,
    "rows": 12,
    "gap_px": 24,
    "snap": true
  },
  "settings": {
    "reference_width": 2400,
    "reference_height": 1080,
    "clock_format": "12h",
    "show_rail_labels": true,
    "show_status_strip": true,
    "update_interval_ms": 1000,
    "glass_fallback": false
  },
  "pages": [
    {
      "id": "page_home",
      "title": "Home",
      "icon": "home",
      "order": 0,
      "backdrop_shapes": [
        { "kind": "rect", "color_token": "accent-amber", "x_pct": 85, "y_pct": 16, "w_px": 160, "h_px": 160, "radius_token": "xl" },
        { "kind": "circle", "color_token": "accent-teal", "x_pct": 85, "y_pct": 42, "w_px": 180, "h_px": 180, "radius_token": "full" }
      ],
      "widgets": [
        {
          "id": "w_pet_1",
          "type": "pet",
          "x": 0, "y": 0, "w": 7, "h": 12,
          "style": { "accent_token": "accent-teal", "glass_opacity": null, "corner_radius_px": null, "show_header": false, "show_bevel": false, "show_sublabels": true },
          "config": { "show_state_debug_strip": false }
        },
        {
          "id": "w_clock_1",
          "type": "clock",
          "x": 7, "y": 0, "w": 5, "h": 6,
          "label": "LOCAL TIME",
          "style": { "show_header": true, "show_bevel": true, "show_sublabels": true },
          "config": { "show_seconds": false, "show_date": true }
        },
        {
          "id": "w_activity_1",
          "type": "activity_status",
          "x": 7, "y": 6, "w": 5, "h": 6,
          "label": "WHAT YOUR PC IS DOING",
          "style": { "show_header": true, "show_bevel": true, "show_sublabels": true },
          "config": {}
        }
      ]
    },
    {
      "id": "page_system",
      "title": "System",
      "icon": "cpu",
      "order": 1,
      "backdrop_shapes": [
        { "kind": "circle", "color_token": "accent-teal", "x_pct": 46, "y_pct": 31, "w_px": 260, "h_px": 260, "radius_token": "full" },
        { "kind": "rect", "color_token": "accent-amber", "x_pct": 88, "y_pct": 68, "w_px": 200, "h_px": 200, "radius_token": "xl" }
      ],
      "widgets": [
        { "id": "w_cpu", "type": "cpu_usage", "x": 0, "y": 0, "w": 6, "h": 5, "label": "CPU", "config": { "show_clock": true, "show_sparkline": true, "history_points": 8 } },
        { "id": "w_gpu", "type": "gpu_usage", "x": 6, "y": 0, "w": 6, "h": 5, "label": "GPU", "config": { "show_vram": true } },
        { "id": "w_ram", "type": "ram_usage", "x": 0, "y": 5, "w": 6, "h": 5, "label": "RAM", "config": { "segments": 12 } },
        { "id": "w_storage", "type": "storage_usage", "x": 6, "y": 5, "w": 6, "h": 5, "label": "STORAGE", "config": { "max_drives": 2, "show_rw_speed": true } },
        { "id": "w_network", "type": "network_strip", "x": 0, "y": 10, "w": 12, "h": 2, "label": "NETWORK", "config": { "unit": "Mbps" } }
      ]
    },
    {
      "id": "page_shortcuts",
      "title": "Shortcuts",
      "icon": "grid",
      "order": 2,
      "backdrop_shapes": [
        { "kind": "circle", "color_token": "accent-teal", "x_pct": 6, "y_pct": 11, "w_px": 140, "h_px": 140, "radius_token": "full" },
        { "kind": "rect", "color_token": "accent-amber", "x_pct": 90, "y_pct": 76, "w_px": 140, "h_px": 140, "radius_token": "xl" }
      ],
      "widgets": [
        {
          "id": "w_shortcuts_1",
          "type": "shortcuts_grid",
          "x": 0, "y": 0, "w": 12, "h": 12,
          "config": {
            "columns": 5,
            "rows": 2,
            "pages": [
              ["task_manager", "screenshot", "snipping_tool", "lock_pc", "show_desktop", "volume_mute", "play_pause", "file_explorer", "settings", "copy_link"]
            ]
          }
        }
      ]
    },
    {
      "id": "page_ai",
      "title": "AI",
      "icon": "terminal",
      "order": 3,
      "backdrop_shapes": [
        { "kind": "circle", "color_token": "accent-amber", "x_pct": 38, "y_pct": 31, "w_px": 220, "h_px": 220, "radius_token": "full" },
        { "kind": "circle", "color_token": "accent-teal", "x_pct": 76, "y_pct": 65, "w_px": 200, "h_px": 200, "radius_token": "full" }
      ],
      "widgets": [
        { "id": "w_ai_usage", "type": "ai_usage_row", "x": 0, "y": 0, "w": 12, "h": 4, "config": { "tool_ids": ["claude_code", "codex", "antigravity"] } },
        { "id": "w_ai_perms", "type": "ai_permissions", "x": 0, "y": 4, "w": 12, "h": 6, "label": "PERMISSION REQUESTS", "config": { "max_visible": 3 } },
        { "id": "w_ai_sessions", "type": "ai_sessions_strip", "x": 0, "y": 10, "w": 12, "h": 2, "label": "ACTIVE SESSIONS", "config": {} }
      ]
    }
  ]
}
```

## 5. Theme JSON Schema

```json
{
  "schema_version": 1,
  "preset": "charcoal-glass",
  "accent_token": "accent-teal",
  "glass_blur_px": 24,
  "glass_opacity": 0.09,
  "glass_border_highlight": 0.26,
  "corner_radius_px": 24,
  "font_family": "Inter",
  "glass_fallback": false
}
```
*(Dark charcoal background only; `Inter` only; no Light mode.)*
