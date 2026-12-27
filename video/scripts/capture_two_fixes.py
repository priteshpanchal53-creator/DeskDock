"""Quick re-capture of phone-controls.png (keyboard instead of empty audio devices) and phone-ai.png (live Allow/Deny request)."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VIDEO_DIR = ROOT / "video"
sys.path.insert(0, str(ROOT))


def _post(url: str, body: dict) -> dict:
    data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _get(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=5) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main() -> None:
    tmp_dir = Path(tempfile.mkdtemp(prefix="deskdock_cap2_"))
    try:
        port = 18422
        base_url = f"http://127.0.0.1:{port}"
        os.environ["DESKDOCK_DATA_DIR"] = str(tmp_dir)
        os.environ["DESKDOCK_PORT"] = str(port)
        os.environ["DESKDOCK_PHONE_PORT"] = "18423"

        import uvicorn
        from agent.config import AgentConfig
        from agent.main import create_app

        cfg = AgentConfig(data_dir=tmp_dir)
        device_id, device_key = cfg.add_paired_device("Pixel 8 Pro", "Google Pixel 8 Pro", "127.0.0.1")
        cfg.touch_device(device_id, client_ip="127.0.0.1", connection_type="wifi")
        layout = cfg.layout
        layout["settings"]["show_pet_state_strip"] = False
        layout["pages"].append({
            "id": "page_controls",
            "title": "Controls",
            "icon": "music",
            "order": 5,
            "backdrop_shapes": [],
            "widgets": [
                {"id": "w_media_demo", "type": "media_player", "x": 0, "y": 0, "w": 6, "h": 7, "label": "NOW PLAYING", "style": {"show_header": True, "show_bevel": True, "show_sublabels": True}, "config": {}},
                {"id": "w_trackpad_demo", "type": "trackpad", "x": 6, "y": 0, "w": 6, "h": 7, "label": "TRACKPAD", "style": {"show_header": True, "show_bevel": True, "show_sublabels": True}, "config": {}},
                {"id": "w_discord_demo", "type": "discord_controls", "x": 0, "y": 7, "w": 6, "h": 5, "label": "DISCORD CONTROLS", "style": {"show_header": True, "show_bevel": True, "show_sublabels": True}, "config": {}},
                {"id": "w_keyboard_demo", "type": "keyboard", "x": 6, "y": 7, "w": 6, "h": 5, "label": "KEYBOARD", "style": {"show_header": True, "show_bevel": True, "show_sublabels": True}, "config": {}},
            ],
        })
        cfg.save_layout(layout)

        app = create_app(config=cfg, use_mock=False, enable_mdns=False)
        server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning"))
        t = threading.Thread(target=server.run, daemon=True)
        t.start()

        for _ in range(50):
            try:
                if _get(f"{base_url}/health").get("status") == "ok":
                    break
            except Exception:
                time.sleep(0.15)

        # Spawn node script that connects, fires AI usage + permission AFTER WS connected, and saves phone-ai.png + phone-controls.png
        node_code = f"""
import {{ spawn }} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = {json.dumps(str(VIDEO_DIR))};
function findChrome(dir) {{
  for (const e of fs.readdirSync(dir, {{ withFileTypes: true }})) {{
    const f = path.join(dir, e.name);
    if (e.isDirectory()) {{ const h = findChrome(f); if (h) return h; }}
    else if (e.name.toLowerCase() === 'chrome-headless-shell.exe') return f;
  }}
  return null;
}}
const chrome = spawn(findChrome(path.join(ROOT, 'node_modules', '.remotion')), ['--headless=new','--disable-gpu','--no-sandbox','--remote-debugging-port=9336','about:blank'], {{ stdio: 'ignore' }});
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function waitTargets() {{
  for (let i=0;i<60;i++) {{ try {{ const r = await fetch('http://127.0.0.1:9336/json/list'); if (r.ok) return r.json(); }} catch {{}} await sleep(200); }}
  throw new Error('no cdp');
}}
class CDP {{
  constructor(u) {{
    this.ws = new WebSocket(u); this.id = 0; this.m = new Map();
    this.ready = new Promise((res,rej)=>{{this.ws.addEventListener('open',res,{{once:true}});this.ws.addEventListener('error',rej,{{once:true}});}});
    this.ws.addEventListener('message',(ev)=>{{const msg=JSON.parse(String(ev.data));if(msg.id&&this.m.has(msg.id)){{const{{res,rej}}=this.m.get(msg.id);this.m.delete(msg.id);msg.error?rej(new Error(JSON.stringify(msg.error))):res(msg.result);}}}});
  }}
  async send(method,params={{}}) {{ await this.ready; const id=++this.id; return new Promise((res,rej)=>{{this.m.set(id,{{res,rej}});this.ws.send(JSON.stringify({{id,method,params}}));}}); }}
  async eval(e) {{ return (await this.send('Runtime.evaluate',{{expression:e,returnByValue:true,awaitPromise:true}})).result?.value; }}
  close() {{ this.ws.close(); }}
}}
async function cap(cdp, name) {{
  await sleep(400);
  const {{ data }} = await cdp.send('Page.captureScreenshot', {{ format: 'png' }});
  const buf = Buffer.from(data, 'base64');
  fs.writeFileSync(path.join(ROOT, 'assets', name), buf);
  fs.writeFileSync(path.join(ROOT, 'public', 'assets', name), buf);
  console.log('Captured', name, Math.round(buf.length/1024), 'KB');
}}
try {{
  const tgt = (await waitTargets())[0];
  const cdp = new CDP(tgt.webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {{ width: 1200, height: 540, deviceScaleFactor: 2, mobile: true }});
  const profile = [{{ id:'demo', pcName:'WORKSTATION', deviceId:{json.dumps(device_id)}, deviceKey:{json.dumps(device_key)}, certFingerprint:'', phonePort:18423, lastUrl:{json.dumps(base_url)}, altUrls:[{json.dumps(base_url)}] }}];
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {{ source: `localStorage.setItem('deskdock_saved_pcs_v2', ${{JSON.stringify(JSON.stringify(profile))}}); localStorage.setItem('deskdock_active_pc_v2', 'demo');` }});
  await cdp.send('Page.navigate', {{ url: {json.dumps(base_url + '/')} }});
  for (let i=0;i<60;i++) {{ if (await cdp.eval(`(document.body.innerText||'').includes('Connected to PC')`)) break; await sleep(250); }}
  await sleep(900);
  // NOW push AI usage + live permission request while phone WS is connected!
  for (const body of [
    {{ tool_id:'claude_code', usage_pct:42, reset_in_sec:7820, burn_rate_pct_hr:11.4, weekly_pct:31, weekly_reset_in_sec:302400, plan_label:'PRO', sessions:['DeskDock UI polish','Refactor pairing flow'] }},
    {{ tool_id:'codex', usage_pct:68, reset_in_sec:4380, burn_rate_pct_hr:18.2, weekly_pct:49, weekly_reset_in_sec:241200, plan_label:'PLUS', sessions:['Build smoke tests'] }},
    {{ tool_id:'antigravity', usage_pct:24, reset_in_sec:12400, burn_rate_pct_hr:6.5, weekly_pct:18, weekly_reset_in_sec:410000, plan_label:'LOCAL', sessions:['Launch video render'] }},
  ]) {{
    await fetch({json.dumps(base_url + '/api/ai/usage/report')}, {{ method:'POST', headers:{{'Content-Type':'application/json'}}, body: JSON.stringify(body) }});
  }}
  await fetch({json.dumps(base_url + '/api/ai/permission/request')}, {{ method:'POST', headers:{{'Content-Type':'application/json'}}, body: JSON.stringify({{ tool_id:'claude_code', kind:'command', summary:'npm --prefix app run build' }}) }});
  await sleep(1000);
  await cdp.eval(`[...document.querySelectorAll('.dd-pager-dot')].find(d=>(d.getAttribute('aria-label')||'').toLowerCase().includes('ai'))?.click()`);
  await sleep(1000);
  await cap(cdp, 'phone-ai.png');
  await cdp.eval(`[...document.querySelectorAll('.dd-pager-dot')].find(d=>(d.getAttribute('aria-label')||'').toLowerCase().includes('control'))?.click()`);
  await sleep(1000);
  await cap(cdp, 'phone-controls.png');
  cdp.close();
}} finally {{ chrome.kill(); }}
"""
        res = subprocess.run(["node", "--input-type=module", "-e", node_code], cwd=str(VIDEO_DIR), check=False)
        server.should_exit = True
        t.join(timeout=5)
        if res.returncode != 0:
            raise SystemExit(res.returncode)
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
