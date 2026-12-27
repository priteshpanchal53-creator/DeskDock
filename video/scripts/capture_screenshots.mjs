import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC_ASSETS = path.join(ROOT, 'public', 'assets');
const OUT_ASSETS = path.join(ROOT, 'assets');
fs.mkdirSync(PUBLIC_ASSETS, { recursive: true });
fs.mkdirSync(OUT_ASSETS, { recursive: true });

// Locate Remotion's cached chrome-headless-shell.exe
function findChrome(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const hit = findChrome(full);
      if (hit) return hit;
    } else if (entry.name.toLowerCase() === 'chrome-headless-shell.exe') {
      return full;
    }
  }
  return null;
}

const chromePath = findChrome(path.join(ROOT, 'node_modules', '.remotion'));
if (!chromePath) {
  throw new Error('Could not find cached chrome-headless-shell.exe under video/node_modules/.remotion');
}

const PORT = 9333;
const chrome = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  `--remote-debugging-port=${PORT}`,
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForDebugger() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      if (res.ok) return res.json();
    } catch {}
    await sleep(250);
  }
  throw new Error('Timed out waiting for Chrome DevTools port');
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((res, rej) => {
      this.ws.addEventListener('open', res, { once: true });
      this.ws.addEventListener('error', rej, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    this.ws.close();
  }
}

async function capture(cdp, name) {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  const buf = Buffer.from(data, 'base64');
  fs.writeFileSync(path.join(OUT_ASSETS, name), buf);
  fs.writeFileSync(path.join(PUBLIC_ASSETS, name), buf);
  console.log(`Captured ${name} (${Math.round(buf.length / 1024)} KB)`);
}

async function clickNavByText(cdp, text) {
  await cdp.send('Runtime.evaluate', {
    expression: `(() => {
      const els = [...document.querySelectorAll('button, [role="tab"]')];
      const match = els.find(e => (e.textContent || '').trim().toLowerCase() === ${JSON.stringify(text.toLowerCase())});
      if (match) { match.click(); return true; }
      return false;
    })()`,
  });
  await sleep(650);
}

try {
  const targets = await waitForDebugger();
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  const cdp = new CDP(pageTarget.webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  // 1. Web Control Panel screenshots (1440x900)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8420/panel' });
  await sleep(3200);
  await clickNavByText(cdp, 'Layout Editor');
  await sleep(800);
  await capture(cdp, 'panel-layout.png');
  await clickNavByText(cdp, 'Widgets');
  await capture(cdp, 'panel-widgets.png');
  await clickNavByText(cdp, 'Pets');
  await capture(cdp, 'panel-pets.png');
  await clickNavByText(cdp, 'Themes');
  await capture(cdp, 'panel-themes.png');
  await clickNavByText(cdp, 'Apps');
  await capture(cdp, 'panel-apps.png');
  await clickNavByText(cdp, 'Devices & Settings');
  await capture(cdp, 'panel-devices.png');

  // 2. Phone App screenshots (landscape 1200x540 — matches real 20:9 phone ratio)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 540, deviceScaleFactor: 1, mobile: true });
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8420/?mode=panel' });
  await sleep(1400);

  // Capture the real live phone preview pages via the app's own URL
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8420/' });
  await sleep(1800);
  // Close any pairing modal if shown, then step through dot-pager tabs
  await capture(cdp, 'phone-home.png');

  const dotCount = await cdp.send('Runtime.evaluate', {
    returnByValue: true,
    expression: `document.querySelectorAll('.dd-pager-dot').length`,
  });
  const count = dotCount.result?.value || 0;
  console.log(`Detected ${count} phone pager dots`);

  const clickDotByLabel = async (label, file) => {
    const res = await cdp.send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(() => {
        const dots = [...document.querySelectorAll('.dd-pager-dot')];
        const d = dots.find(el => (el.getAttribute('aria-label') || el.getAttribute('title') || '').toLowerCase().includes(${JSON.stringify(label.toLowerCase())}));
        if (d) { d.click(); return true; }
        return false;
      })()`,
    });
    if (res.result?.value) {
      await sleep(750);
      await capture(cdp, file);
    } else {
      console.log(`Dot not found for ${label}`);
    }
  };

  await clickDotByLabel('system', 'phone-system.png');
  await clickDotByLabel('shortcut', 'phone-shortcuts.png');
  await clickDotByLabel('ai', 'phone-ai.png');
  await clickDotByLabel('app', 'phone-apps.png');

  cdp.close();
  console.log('Done capturing screenshots!');
} finally {
  chrome.kill();
}
