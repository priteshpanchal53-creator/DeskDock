import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC_ASSETS = path.join(ROOT, 'public', 'assets');
const OUT_ASSETS = path.join(ROOT, 'assets');
fs.mkdirSync(PUBLIC_ASSETS, { recursive: true });
fs.mkdirSync(OUT_ASSETS, { recursive: true });

const DEVICE_ID = process.env.DESKDOCK_CAPTURE_DEVICE_ID || '';
const DEVICE_KEY = process.env.DESKDOCK_CAPTURE_DEVICE_KEY || '';
const BASE_URL = process.env.DESKDOCK_CAPTURE_URL || 'http://127.0.0.1:8420';
if (!DEVICE_ID || !DEVICE_KEY) {
  throw new Error('Missing DESKDOCK_CAPTURE_DEVICE_ID / DESKDOCK_CAPTURE_DEVICE_KEY');
}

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

const PORT = 9335;
const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    `--remote-debugging-port=${PORT}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForTargets() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      if (res.ok) return res.json();
    } catch {}
    await sleep(200);
  }
  throw new Error('Timed out waiting for Chrome DevTools port');
}

async function createTarget(url = 'about:blank') {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  if (!res.ok) {
    const resGet = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`);
    if (!resGet.ok) throw new Error(`Failed creating CDP target: ${resGet.status}`);
    return resGet.json();
  }
  return res.json();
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
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return r.result?.value;
  }
  close() {
    this.ws.close();
  }
}

async function capture(cdp, name) {
  await sleep(300);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  const buf = Buffer.from(data, 'base64');
  fs.writeFileSync(path.join(OUT_ASSETS, name), buf);
  fs.writeFileSync(path.join(PUBLIC_ASSETS, name), buf);
  console.log(`Captured ${name} (${Math.round(buf.length / 1024)} KB)`);
}

async function waitForExpr(cdp, expr, label, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const v = await cdp.eval(expr);
    if (v) return v;
    await sleep(250);
  }
  throw new Error(`Timed out waiting for: ${label}`);
}

async function clickNavByText(cdp, text) {
  const ok = await cdp.eval(`(() => {
    const els = [...document.querySelectorAll('button, [role="tab"]')];
    const match = els.find(e => (e.textContent || '').trim().toLowerCase() === ${JSON.stringify(text.toLowerCase())});
    if (match) { match.click(); return true; }
    return false;
  })()`);
  if (!ok) console.warn(`Nav button not found: ${text}`);
  await sleep(850);
}

try {
  const targets = await waitForTargets();
  const phoneTarget = targets.find((t) => t.type === 'page') || targets[0];
  const phoneCdp = new CDP(phoneTarget.webSocketDebuggerUrl);
  await phoneCdp.send('Page.enable');
  await phoneCdp.send('Runtime.enable');

  // 1. Mobile Companion App — 1200x540 @ 2x => 2400x1080 exact DeskDock reference!
  await phoneCdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1200,
    height: 540,
    deviceScaleFactor: 2,
    mobile: true,
  });

  // Pre-seed connected PC profile in localStorage before loading app
  const profile = [
    {
      id: 'demo_studio_pc',
      pcName: 'WORKSTATION',
      deviceId: DEVICE_ID,
      deviceKey: DEVICE_KEY,
      certFingerprint: '',
      phonePort: 8421,
      lastUrl: BASE_URL,
      altUrls: [BASE_URL],
    },
  ];
  await phoneCdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      try {
        localStorage.setItem('deskdock_saved_pcs_v2', ${JSON.stringify(JSON.stringify(profile))});
        localStorage.setItem('deskdock_active_pc_v2', 'demo_studio_pc');
      } catch (e) {}
    `,
  });

  await phoneCdp.send('Page.navigate', { url: `${BASE_URL}/` });
  await waitForExpr(
    phoneCdp,
    `(document.body.innerText || '').includes('Connected to PC')`,
    'phone Connected to PC status',
    20000,
  );
  // Wait for live stats & animations to settle
  await sleep(2400);

  // Check home page title + status text
  const homeStatus = await phoneCdp.eval(`document.querySelector('.dd-phone-status-strip')?.innerText?.replace(/\\s+/g, ' ')`);
  console.log('Phone status:', homeStatus);
  await capture(phoneCdp, 'phone-home.png');

  const dotLabels = await phoneCdp.eval(`[...document.querySelectorAll('.dd-pager-dot')].map(d => d.getAttribute('aria-label') || d.getAttribute('title') || '')`);
  console.log('Phone pager pages:', dotLabels);

  const clickPhonePage = async (needle, filename, waitMs = 1100) => {
    const ok = await phoneCdp.eval(`(() => {
      const dots = [...document.querySelectorAll('.dd-pager-dot')];
      const match = dots.find(d => ((d.getAttribute('aria-label') || d.getAttribute('title') || '').toLowerCase()).includes(${JSON.stringify(needle.toLowerCase())}));
      if (match) { match.click(); return true; }
      return false;
    })()`);
    if (!ok) {
      console.warn(`Phone dot not found for "${needle}"`);
      return;
    }
    await sleep(waitMs);
    await capture(phoneCdp, filename);
  };

  await clickPhonePage('system', 'phone-system.png', 1800);
  await clickPhonePage('shortcut', 'phone-shortcuts.png', 1100);
  await clickPhonePage('ai', 'phone-ai.png', 1200);
  await clickPhonePage('app', 'phone-apps.png', 1200);
  await clickPhonePage('control', 'phone-controls.png', 1300);

  // Return phone to Home so WS stays alive cleanly while capturing Control Panel
  await phoneCdp.eval(`document.querySelector('.dd-pager-dot')?.click()`);

  // 2. Web Control Panel — keep phone target alive in background so Panel shows "1 phone connected"!
  const panelTarget = await createTarget('about:blank');
  const panelCdp = new CDP(panelTarget.webSocketDebuggerUrl);
  await panelCdp.send('Page.enable');
  await panelCdp.send('Runtime.enable');
  await panelCdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 2,
    mobile: false,
  });

  await panelCdp.send('Page.navigate', { url: `${BASE_URL}/panel` });
  await waitForExpr(
    panelCdp,
    `(document.body.innerText || '').toLowerCase().includes('phone connected')`,
    'panel live connected phone badge',
    20000,
  );
  await sleep(1600);

  const panelBadge = await panelCdp.eval(`document.querySelector('.dd-status-badge')?.innerText?.replace(/\\s+/g, ' ')`);
  console.log('Panel status badge:', panelBadge);

  await clickNavByText(panelCdp, 'Layout Editor');
  await sleep(900);
  await capture(panelCdp, 'panel-layout.png');

  // Also capture Live Preview mode inside Layout Editor
  const liveBtnClicked = await panelCdp.eval(`(() => {
    const els = [...document.querySelectorAll('button')];
    const m = els.find(e => (e.textContent || '').trim().toLowerCase() === 'live preview');
    if (m) { m.click(); return true; }
    return false;
  })()`);
  if (liveBtnClicked) {
    await sleep(1200);
    await capture(panelCdp, 'panel-layout-live.png');
  }

  await clickNavByText(panelCdp, 'Widgets');
  await sleep(800);
  await capture(panelCdp, 'panel-widgets.png');

  await clickNavByText(panelCdp, 'Pets');
  await sleep(900);
  await capture(panelCdp, 'panel-pets.png');

  await clickNavByText(panelCdp, 'Themes');
  await sleep(900);
  await capture(panelCdp, 'panel-themes.png');

  // Capture Amber Studio preset for live theme-swap animation!
  await panelCdp.eval(`(() => {
    const cards = [...document.querySelectorAll('button, div')];
    const m = cards.find(e => (e.textContent || '').trim().startsWith('Amber Studio') && e.tagName === 'BUTTON');
    if (m) { m.click(); return true; }
    const m2 = [...document.querySelectorAll('h3, h4, span, div')].find(e => (e.textContent || '').trim() === 'Amber Studio');
    if (m2) { m2.click(); return true; }
    return false;
  })()`);
  await sleep(800);
  await capture(panelCdp, 'panel-themes-amber.png');

  // Restore Obsidian Sapphire preset
  await panelCdp.eval(`(() => {
    const m = [...document.querySelectorAll('button')].find(e => (e.textContent || '').trim().startsWith('Obsidian Sapphire'));
    if (m) { m.click(); return true; }
    const m2 = [...document.querySelectorAll('h3, h4, span, div')].find(e => (e.textContent || '').trim() === 'Obsidian Sapphire');
    if (m2) { m2.click(); return true; }
    return false;
  })()`);
  await sleep(600);

  await clickNavByText(panelCdp, 'Shortcuts');
  await sleep(800);
  await capture(panelCdp, 'panel-shortcuts.png');

  await clickNavByText(panelCdp, 'AI Tools');
  await sleep(800);
  await capture(panelCdp, 'panel-ai.png');

  await clickNavByText(panelCdp, 'Apps');
  await sleep(900);
  await capture(panelCdp, 'panel-apps.png');

  await clickNavByText(panelCdp, 'Devices & Settings');
  await sleep(1100);
  await capture(panelCdp, 'panel-devices.png');

  panelCdp.close();
  phoneCdp.close();
  console.log('Fresh 2x live capture complete!');
} finally {
  chrome.kill();
}
