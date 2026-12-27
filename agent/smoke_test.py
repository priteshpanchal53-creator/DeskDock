"""Phase 1 smoke test for the DeskDock PC Agent skeleton.

Run after installing dependencies:
    python -m agent.smoke_test
"""

from __future__ import annotations

import tempfile
from pathlib import Path

from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from .config import AgentConfig
from .main import WS_CLOSE_UNAUTHORIZED, create_app

FORBIDDEN_KEYS = ("temp", "temperature", "celsius", "rpm", "fan")


def _assert_no_forbidden_keys(obj, path: str = "root") -> None:
    if isinstance(obj, dict):
        for k, v in obj.items():
            low = str(k).lower()
            for bad in FORBIDDEN_KEYS:
                assert bad not in low, f"Forbidden key '{k}' found at {path}"
            _assert_no_forbidden_keys(v, f"{path}.{k}")
    elif isinstance(obj, list):
        for idx, item in enumerate(obj):
            _assert_no_forbidden_keys(item, f"{path}[{idx}]")


def run() -> None:
    import os
    os.environ["DESKDOCK_DRY_RUN_ACTIONS"] = "1"
    from .actions import _VK_MAP, execute_shortcut

    with tempfile.TemporaryDirectory() as tmp:
        cfg = AgentConfig(data_dir=Path(tmp))
        # Ensure every default shortcut has valid keys/command mapping.
        for sc in cfg.shortcuts_doc["shortcuts"]:
            if sc["type"] == "hotkey":
                for k in sc.get("keys", []):
                    assert k.lower() in _VK_MAP, f"Unmapped hotkey '{k}' in {sc['id']}"
            ok, _ = execute_shortcut(sc, dry_run=True)
            assert ok, f"Dry-run failed for {sc['id']}"
        token = cfg.get_dev_token_hint()
        assert token, "Expected seeded Phase 1 dev token"

        app = create_app(config=cfg, use_mock=False, enable_mdns=False)
        with TestClient(app) as client:
            # 1. Health endpoint
            r = client.get("/health")
            assert r.status_code == 200
            body = r.json()
            assert body["service"] == "DeskDock"
            assert body["mock_data"] is False

            # 2. Bootstrap rejects missing/invalid token
            assert client.get("/api/bootstrap").status_code == 401
            assert client.get("/api/bootstrap", headers={"Authorization": "Bearer wrong"}).status_code == 401

            # 3. Bootstrap succeeds with valid token and strips secret shortcut fields
            r = client.get("/api/bootstrap", headers={"Authorization": f"Bearer {token}"})
            assert r.status_code == 200
            boot = r.json()
            assert boot["layout"]["grid"]["columns"] == 12
            assert boot["layout"]["grid"]["rows"] == 12
            assert boot["theme"]["font_family"] == "Inter"
            for sc in boot["shortcuts_public"]:
                assert "keys" not in sc and "command" not in sc and "url" not in sc

            # 4. WebSocket rejects missing/invalid token with close code 4001
            try:
                with client.websocket_connect("/ws?token=invalid"):
                    raise AssertionError("Expected unauthorized WebSocket rejection")
            except WebSocketDisconnect as exc:
                assert exc.code == WS_CLOSE_UNAUTHORIZED, f"Expected 4001, got {exc.code}"

            # 5. Authenticated WebSocket receives layout, theme, stats (usage-only), activity
            def _recv_until(ws, target_type: str, max_skip: int = 8) -> dict:
                for _ in range(max_skip):
                    msg = ws.receive_json()
                    if msg["type"] == target_type:
                        return msg
                raise AssertionError(f"Did not receive message type '{target_type}'")

            with client.websocket_connect(f"/ws?token={token}") as ws:
                frames = [ws.receive_json() for _ in range(5)]
                types = [f["type"] for f in frames]
                assert types == ["layout", "theme", "stats", "activity", "ai_usage"], f"Unexpected initial frames: {types}"
                _assert_no_forbidden_keys(frames[2]["payload"], "stats")
                _assert_no_forbidden_keys(frames[3]["payload"], "activity")

                # ping -> pong
                ws.send_json({"type": "ping", "id": "p1", "payload": {}})
                pong = _recv_until(ws, "pong")
                assert pong["id"] == "p1"

                # valid action_id
                ws.send_json({"type": "action", "id": "a1", "payload": {"action_id": "volume_mute"}})
                res_ok = _recv_until(ws, "action_result")
                assert res_ok["payload"]["ok"] is True
                assert res_ok["payload"]["pressed_state"] is True

                # unknown action_id rejected
                ws.send_json({"type": "action", "id": "a2", "payload": {"action_id": "rm_rf_root"}})
                res_bad = _recv_until(ws, "action_result")
                assert res_bad["payload"]["ok"] is False

                # raw command field rejected by extra="forbid"
                ws.send_json({"type": "action", "id": "a3", "payload": {"action_id": "lock_pc", "command": "calc.exe"}})
                res_err = _recv_until(ws, "error")
                assert res_err["payload"]["code"] == "invalid_action"

            # 6. Phase 5: PIN pairing, pending approval, revocation, and rate limiting
            # Cross-origin browser CSRF guard on localhost admin routes
            assert client.get("/api/pair/info", headers={"Origin": "https://evil.example"}).status_code == 403
            pair_info = client.get("/api/pair/info")
            assert pair_info.status_code == 200
            assert pair_info.headers.get("x-content-type-options") == "nosniff"
            assert pair_info.headers.get("x-frame-options") == "SAMEORIGIN"
            pin = pair_info.json()["pin"]
            assert len(pin) == 6

            # Wrong PIN -> 403 (attempt 1)
            bad_pin = "000000" if pin != "000000" else "999999"
            assert client.post("/api/pair/request", json={"device_name": "Bad", "model": "Test", "pin": bad_pin}).status_code == 403

            # Valid PIN -> approved with token (attempt 2)
            r_pin = client.post("/api/pair/request", json={"device_name": "Pixel 7", "model": "Android", "pin": pin})
            assert r_pin.status_code == 200
            pin_body = r_pin.json()
            assert pin_body["status"] == "approved" and pin_body["token"]
            paired_id = pin_body["device_id"]
            paired_token = pin_body["token"]

            # Issued token works on bootstrap
            assert client.get("/api/bootstrap", headers={"Authorization": f"Bearer {paired_token}"}).status_code == 200

            # Devices list never leaks stored tokens
            devs = client.get("/api/devices").json()["devices"]
            for d in devs:
                assert "token" not in d

            # Revoke paired device -> token immediately rejected
            assert client.post(f"/api/devices/{paired_id}/revoke").status_code == 200
            assert client.get("/api/bootstrap", headers={"Authorization": f"Bearer {paired_token}"}).status_code == 401

            # Pending approval flow without PIN (attempt 3 -> approve -> token delivered once)
            r_pend = client.post("/api/pair/request", json={"device_name": "Spare S10", "model": "Android"})
            assert r_pend.status_code == 200 and r_pend.json()["status"] == "pending"
            req_id = r_pend.json()["request_id"]
            assert any(p["request_id"] == req_id for p in client.get("/api/pair/pending").json()["pending"])
            assert client.post(f"/api/pair/{req_id}/decision", json={"decision": "allow"}).status_code == 200
            poll1 = client.get(f"/api/pair/status/{req_id}").json()
            assert poll1["status"] == "approved" and poll1["token"]
            poll2 = client.get(f"/api/pair/status/{req_id}").json()
            assert poll2["token"] is None  # delivered at most once

            # Attempts 4 & 5 succeed, 6th triggers HTTP 429 rate limit
            assert client.post("/api/pair/request", json={"device_name": "P4", "model": "Android"}).status_code == 200
            assert client.post("/api/pair/request", json={"device_name": "P5", "model": "Android"}).status_code == 200
            assert client.post("/api/pair/request", json={"device_name": "P6", "model": "Android"}).status_code == 429

            # 7. Phase 7: Control Panel PUT /api/layout & PUT /api/theme push live to connected WS clients
            with client.websocket_connect(f"/ws?token={token}") as ws:
                for _ in range(4):
                    ws.receive_json()  # initial layout, theme, stats, activity
                new_theme = dict(client.get("/api/theme").json())
                new_theme["preset"] = "amber-studio"
                new_theme["accent_token"] = "accent-amber"
                assert client.put("/api/theme", json=new_theme).status_code == 200
                pushed_theme = _recv_until(ws, "theme")
                assert pushed_theme["payload"]["preset"] == "amber-studio"

                new_layout = dict(client.get("/api/layout").json())
                assert client.put("/api/layout", json=new_layout).status_code == 200
                pushed_layout = _recv_until(ws, "layout")
                assert pushed_layout["payload"]["revision"] >= 2

            # Shortcuts CRUD
            assert client.post("/api/shortcuts", json={"id": "custom_test", "label": "Test Action", "type": "hotkey", "keys": ["ctrl", "k"]}).status_code == 200
            assert any(s["id"] == "custom_test" for s in client.get("/api/shortcuts").json()["shortcuts"])
            assert client.delete("/api/shortcuts/custom_test").status_code == 200

            # 8. Phase 9: AI usage report + ask_phone Allow/Deny sync + auto_deny policy
            with client.websocket_connect(f"/ws?token={token}") as ws:
                # Skip initial layout, theme, stats, activity, ai_usage
                _recv_until(ws, "ai_usage")

                # Report live usage
                r_use = client.post(
                    "/api/ai/usage/report",
                    json={"tool_id": "claude_code", "usage_pct": 64, "reset_in_sec": 3600, "burn_rate_pct_hr": 12, "sessions": ["api-refactor"]},
                )
                assert r_use.status_code == 200
                pushed_ai = _recv_until(ws, "ai_usage")
                cc = next(t for t in pushed_ai["payload"]["tools"] if t["id"] == "claude_code")
                assert cc["usage_pct"] == 64 and cc["status"] == "connected"

                # Ask phone permission -> allow via WS -> synced back
                r_perm = client.post(
                    "/api/ai/permission/request",
                    json={"tool_id": "claude_code", "kind": "command", "summary": "Run command: npm test"},
                )
                assert r_perm.status_code == 200
                perm_id = r_perm.json()["request_id"]
                pushed_perm = _recv_until(ws, "ai_permission_request")
                assert pushed_perm["payload"]["request_id"] == perm_id

                ws.send_json({"type": "ai_permission_response", "id": "ai1", "payload": {"request_id": perm_id, "decision": "allow"}})
                resolved = _recv_until(ws, "ai_permission_resolved")
                assert resolved["payload"]["request_id"] == perm_id and resolved["payload"]["decision"] == "allow"
                assert client.get(f"/api/ai/permission/{perm_id}").json()["decision"] == "allow"

                # auto_deny policy resolves immediately without broadcasting to phone
                assert client.put("/api/ai/config", json={"tool_id": "codex", "handling": "auto_deny"}).status_code == 200
                r_auto = client.post(
                    "/api/ai/permission/request",
                    json={"tool_id": "codex", "kind": "file_write", "summary": "Write secret.env"},
                )
                assert r_auto.status_code == 200 and r_auto.json()["decision"] == "auto_denied"

        print("Phase 1-9 smoke test PASSED")


if __name__ == "__main__":
    run()
