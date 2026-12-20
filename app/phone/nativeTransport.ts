import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface SavedPcProfile {
  id: string;
  pcName: string;
  deviceId: string;
  deviceKey: string;
  certFingerprint: string;
  phonePort: number;
  lastUrl: string;
  altUrls: string[];
}

export interface DiscoveredPc {
  pcName: string;
  host: string;
  port: number;
}

interface DeskDockTransportNative {
  saveSecureData(opts: { key: string; value: string }): Promise<void>;
  loadSecureData(opts: { key: string }): Promise<{ value: string | null }>;
  deleteSecureData(opts: { key: string }): Promise<void>;
  pinnedRequest(opts: {
    url: string;
    method: string;
    headers?: Record<string, string>;
    body?: string;
    expectedFingerprint?: string;
    timeoutMs?: number;
  }): Promise<{ status: number; body: string; certFingerprint: string }>;
  connectWs(opts: { url: string; expectedFingerprint?: string }): Promise<void>;
  sendWs(opts: { data: string }): Promise<{ sent: boolean }>;
  disconnectWs(): Promise<void>;
  discoverPcs(opts: { timeoutMs?: number }): Promise<{ pcs: DiscoveredPc[] }>;
  addListener(eventName: 'wsOpen', cb: () => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'wsMessage', cb: (ev: { data: string }) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'wsClose', cb: (ev: { code: number; reason: string }) => void): Promise<PluginListenerHandle>;
}

export const DeskDockTransport = registerPlugin<DeskDockTransportNative>('DeskDockTransport');

const PROFILES_KEY = 'deskdock_saved_pcs_v2';
const ACTIVE_PC_KEY = 'deskdock_active_pc_v2';

export async function loadSavedPcs(): Promise<SavedPcProfile[]> {
  let raw: string | null = null;
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await DeskDockTransport.loadSecureData({ key: PROFILES_KEY });
      raw = res.value;
    } catch {
      raw = null;
    }
  } else {
    raw = localStorage.getItem(PROFILES_KEY);
  }
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as SavedPcProfile[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveSavedPcs(profiles: SavedPcProfile[]): Promise<void> {
  const serialized = JSON.stringify(profiles);
  if (Capacitor.isNativePlatform()) {
    await DeskDockTransport.saveSecureData({ key: PROFILES_KEY, value: serialized });
  } else {
    localStorage.setItem(PROFILES_KEY, serialized);
  }
}

export async function loadActivePcId(): Promise<string | null> {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await DeskDockTransport.loadSecureData({ key: ACTIVE_PC_KEY });
      return res.value;
    } catch {
      return null;
    }
  }
  return localStorage.getItem(ACTIVE_PC_KEY);
}

export async function saveActivePcId(pcId: string | null): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    if (pcId) {
      await DeskDockTransport.saveSecureData({ key: ACTIVE_PC_KEY, value: pcId });
    } else {
      await DeskDockTransport.deleteSecureData({ key: ACTIVE_PC_KEY });
    }
  } else if (pcId) {
    localStorage.setItem(ACTIVE_PC_KEY, pcId);
  } else {
    localStorage.removeItem(ACTIVE_PC_KEY);
  }
}

export function generateDeviceKey(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function computeCheckCode(nonce: string, certFingerprint: string): Promise<string> {
  if (!nonce) return '';
  try {
    const data = new TextEncoder().encode(`${nonce}:${certFingerprint.toLowerCase()}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(digest))
      .slice(0, 3)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    return `${hex.slice(0, 3)} ${hex.slice(3)}`;
  } catch {
    return '';
  }
}

export async function pinnedHttpRequest(
  url: string,
  opts: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    expectedFingerprint?: string;
    timeoutMs?: number;
  } = {},
): Promise<{ ok: boolean; status: number; body: string; certFingerprint: string }> {
  const method = opts.method ?? 'GET';
  const timeoutMs = opts.timeoutMs ?? 5000;

  if (Capacitor.isNativePlatform()) {
    const res = await DeskDockTransport.pinnedRequest({
      url,
      method,
      headers: opts.headers,
      body: opts.body,
      expectedFingerprint: opts.expectedFingerprint,
      timeoutMs,
    });
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      body: res.body,
      certFingerprint: res.certFingerprint,
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers: opts.headers,
      body: opts.body,
      signal: controller.signal,
    });
    const text = await res.text();
    return {
      ok: res.ok,
      status: res.status,
      body: text,
      certFingerprint: opts.expectedFingerprint ?? '',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function discoverLocalPcs(): Promise<DiscoveredPc[]> {
  if (!Capacitor.isNativePlatform()) return [];
  try {
    const res = await DeskDockTransport.discoverPcs({ timeoutMs: 2500 });
    return res.pcs ?? [];
  } catch {
    return [];
  }
}
