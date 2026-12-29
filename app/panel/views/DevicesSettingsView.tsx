import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  BorderGlowCard,
  GlassPanel,
  GlassSelect,
  TextReveal,
  ToggleSwitch,
} from '@shared/components';
import { Icon } from '@shared/icons';
import { CtxMenuList } from '../components/CtxMenuList';
import type { LayoutConfig } from '@shared/types';

export interface PairedDevice {
  id: string;
  name: string;
  model: string;
  last_ip?: string | null;
  connection_type?: 'wifi' | 'usb';
  paired_at?: string;
  last_seen?: string;
  layout_id?: string | null;
  revoked: boolean;
  connected: boolean;
  dev_only?: boolean;
  viewport?: { width: number; height: number } | null;
}

export interface NamedLayoutItem {
  id: string;
  name: string;
  layout: LayoutConfig;
}

export interface PendingRequest {
  request_id: string;
  device_name: string;
  model: string;
  client_ip: string;
}

export interface PairInfo {
  pc_name: string;
  pin: string;
  pin_formatted: string;
  qr_nonce: string;
  check_code?: string;
  expires_at: string;
  phone_port?: number;
  wifi_enabled?: boolean;
  usb_enabled?: boolean;
  cert_fingerprint?: string;
  cert_fingerprint_formatted?: string;
  lan_url?: string;
  lan_urls?: string[];
}

export interface UsbDeviceInfo {
  serial: string;
  adb_state: string;
  status: 'detected' | 'authorized' | 'connected';
  model: string;
  reverse_active: boolean;
  hint: string;
}

export interface UsbStatus {
  usb_enabled: boolean;
  adb_available: boolean;
  adb_path?: string | null;
  phone_port: number;
  devices: UsbDeviceInfo[];
  hint: string;
}

export interface HostSettings {
  host: string;
  port: number;
  phone_port?: number;
  wifi_enabled?: boolean;
  usb_enabled?: boolean;
  update_interval_ms: number;
  start_with_windows: boolean;
  glass_fallback: boolean;
}

export interface DevicesSettingsViewProps {
  layout?: LayoutConfig;
  onImportLayout?: (next: LayoutConfig) => void;
  onStartTour?: () => void;
}

function formatRelativeTime(iso?: string): string {
  if (!iso) return '—';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 15) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return new Date(ts).toLocaleDateString();
}

export function DevicesSettingsView({ onStartTour }: DevicesSettingsViewProps) {
  const [devices, setDevices] = useState<PairedDevice[]>([]);
  const prevConnectedIdsRef = useRef<Set<string>>(new Set());
  const [justConnectedId, setJustConnectedId] = useState<string | null>(null);

  useEffect(() => {
    const nextOnline = new Set(devices.filter((d) => d.connected && !d.revoked).map((d) => d.id));
    for (const id of nextOnline) {
      if (!prevConnectedIdsRef.current.has(id)) {
        setJustConnectedId(id);
        const t = window.setTimeout(() => setJustConnectedId((cur) => (cur === id ? null : cur)), 900);
        prevConnectedIdsRef.current = nextOnline;
        return () => window.clearTimeout(t);
      }
    }
    prevConnectedIdsRef.current = nextOnline;
  }, [devices]);
  const [pending, setPending] = useState<PendingRequest[]>([]);
  const [pairInfo, setPairInfo] = useState<PairInfo | null>(null);
  const [usbStatus, setUsbStatus] = useState<UsbStatus | null>(null);
  const [settings, setSettings] = useState<HostSettings | null>(null);
  const [restartNotice, setRestartNotice] = useState(false);

  const [devMenu, setDevMenu] = useState<{
    deviceId: string;
    x: number;
    y: number;
    view: 'actions' | 'rename';
  } | null>(null);
  const [devRenameDraft, setDevRenameDraft] = useState('');
  const devMenuRef = useRef<HTMLDivElement | null>(null);
  const devRenameInputRef = useRef<HTMLInputElement | null>(null);
  const [usbActionNote, setUsbActionNote] = useState('');

  useEffect(() => {
    if (!devMenu) return;
    const close = () => setDevMenu(null);
    const onPointerDown = (e: PointerEvent) => {
      if (devMenuRef.current && devMenuRef.current.contains(e.target as Node)) return;
      close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [devMenu]);

  useEffect(() => {
    if (devMenu?.view === 'rename') {
      window.requestAnimationFrame(() => {
        devRenameInputRef.current?.focus();
        devRenameInputRef.current?.select();
      });
    }
  }, [devMenu?.view]);

  const openDeviceContextMenu = (e: ReactMouseEvent, dev: PairedDevice) => {
    e.preventDefault();
    e.stopPropagation();
    const menuW = 224;
    const menuH = 190;
    const x = Math.min(Math.max(8, e.clientX), window.innerWidth - menuW - 10);
    const y = Math.min(Math.max(8, e.clientY), window.innerHeight - menuH - 10);
    setDevRenameDraft(dev.name);
    setDevMenu({ deviceId: dev.id, x, y, view: 'actions' });
  };

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [firewallNote, setFirewallNote] = useState('');
  const [pinSecondsLeft, setPinSecondsLeft] = useState<number | null>(null);

  // Opt-in GitHub Releases update checker (OFF by default to stay 100% local-only)
  const [autoCheckUpdates, setAutoCheckUpdates] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('deskdock_auto_check_updates_v1') === '1';
    } catch {
      return false;
    }
  });
  const [updateChecking, setUpdateChecking] = useState(false);
  const [updateInstalling, setUpdateInstalling] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<{
    ok: boolean;
    current_version: string;
    latest_version?: string;
    update_available?: boolean;
    release_url?: string;
    installer_url?: string | null;
    message?: string;
    error?: string;
  } | null>(null);

  const handleCheckUpdates = useCallback(async () => {
    setUpdateChecking(true);
    try {
      const res = await fetch('/api/updates/check');
      if (res.ok) {
        setUpdateInfo((await res.json()) as typeof updateInfo);
      } else {
        setUpdateInfo({ ok: false, current_version: '0.2.0', error: 'Agent offline.' });
      }
    } catch {
      setUpdateInfo({ ok: false, current_version: '0.2.0', error: 'Could not reach agent.' });
    } finally {
      setUpdateChecking(false);
    }
  }, []);

  const handleInstallUpdate = async () => {
    if (!updateInfo?.installer_url) return;
    setUpdateInstalling(true);
    try {
      const res = await fetch('/api/updates/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ installer_url: updateInfo.installer_url }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { detail?: string };
        setUpdateInfo((prev) => (prev ? { ...prev, error: body.detail || 'Download failed.' } : prev));
      } else {
        setUpdateInfo((prev) => (prev ? { ...prev, message: 'Installer launched — follow prompts to finish.' } : prev));
      }
    } catch {
      setUpdateInfo((prev) => (prev ? { ...prev, error: 'Download failed.' } : prev));
    } finally {
      setUpdateInstalling(false);
    }
  };

  useEffect(() => {
    if (autoCheckUpdates) {
      void handleCheckUpdates();
    }
  }, [autoCheckUpdates, handleCheckUpdates]);

  const loadAll = useCallback(async () => {
    try {
      const [devRes, pendRes, infoRes, setRes, usbRes] = await Promise.all([
        fetch('/api/devices'),
        fetch('/api/pair/pending'),
        fetch('/api/pair/info'),
        fetch('/api/settings'),
        fetch('/api/usb/status'),
      ]);
      if (devRes.ok) setDevices(((await devRes.json()) as { devices: PairedDevice[] }).devices);
      if (pendRes.ok) setPending(((await pendRes.json()) as { pending: PendingRequest[] }).pending);
      if (infoRes.ok) setPairInfo((await infoRes.json()) as PairInfo);
      if (setRes.ok) setSettings((await setRes.json()) as HostSettings);
      if (usbRes.ok) setUsbStatus((await usbRes.json()) as UsbStatus);
    } catch {
      // Agent offline; retry on next poll.
    }
  }, []);

  useEffect(() => {
    void loadAll();
    const id = window.setInterval(() => void loadAll(), 3000);
    return () => window.clearInterval(id);
  }, [loadAll]);

  // Compact high-contrast QR (pure #000 on #FFF, full 4-module quiet zone) for instant scanning
  useEffect(() => {
    const lanUrl = pairInfo?.lan_url;
    const pin = pairInfo?.pin;
    if (!lanUrl || !pin) {
      setQrDataUrl('');
      return;
    }
    const alts = (pairInfo?.lan_urls ?? [])
      .filter((u) => u && u !== lanUrl)
      .slice(0, 2);
    const params = new URLSearchParams({
      url: lanUrl,
      pin,
      pc: (pairInfo?.pc_name || 'PC').slice(0, 24),
    });
    if (pairInfo?.qr_nonce) params.set('nonce', pairInfo.qr_nonce);
    if (pairInfo?.cert_fingerprint) params.set('fp', pairInfo.cert_fingerprint);
    if (alts.length > 0) params.set('alts', alts.join(','));

    const uri = `deskdock://pair?${params.toString()}`;
    void QRCode.toDataURL(uri, {
      width: 248,
      margin: 4,
      errorCorrectionLevel: 'L',
      color: { dark: '#000000', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [
    pairInfo?.lan_url,
    pairInfo?.lan_urls,
    pairInfo?.pin,
    pairInfo?.pc_name,
    pairInfo?.qr_nonce,
    pairInfo?.cert_fingerprint,
  ]);

  // Live expiry countdown; automatically pulls a fresh QR right when it expires
  useEffect(() => {
    if (!pairInfo?.expires_at) {
      setPinSecondsLeft(null);
      return;
    }
    const expiresMs = Date.parse(pairInfo.expires_at);
    if (Number.isNaN(expiresMs)) {
      setPinSecondsLeft(null);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((expiresMs - Date.now()) / 1000));
      setPinSecondsLeft(left);
      if (left === 0) void loadAll();
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [pairInfo?.expires_at, loadAll]);

  const handleRevoke = async (id: string) => {
    await fetch(`/api/devices/${encodeURIComponent(id)}/revoke`, { method: 'POST' });
    void loadAll();
  };

  const handleDeleteDevice = async (id: string) => {
    await fetch(`/api/devices/${encodeURIComponent(id)}`, { method: 'DELETE' });
    void loadAll();
  };

  const handleRenameDevice = async (id: string, nextName: string) => {
    const clean = nextName.trim();
    if (!clean) {
      setDevMenu(null);
      return;
    }
    await fetch(`/api/devices/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: clean }),
    });
    setDevMenu(null);
    void loadAll();
  };

  const handleAllowFirewall = async () => {
    setFirewallNote('Opening Windows permission prompt...');
    try {
      const res = await fetch('/api/system/firewall-rule', { method: 'POST' });
      if (res.ok) {
        const body = (await res.json()) as { ok: boolean; message: string };
        setFirewallNote(body.message);
      } else {
        setFirewallNote('Failed to add firewall rule.');
      }
    } catch {
      setFirewallNote('Agent offline.');
    }
    window.setTimeout(() => setFirewallNote(''), 4500);
  };

  const handleDecision = async (reqId: string, decision: 'allow' | 'deny') => {
    await fetch(`/api/pair/${encodeURIComponent(reqId)}/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision }),
    });
    void loadAll();
  };

  const handleRegenPin = async () => {
    const res = await fetch('/api/pair/pin/regenerate', { method: 'POST' });
    if (res.ok) setPairInfo((await res.json()) as PairInfo);
  };

  const handleSaveSetting = async (patch: Partial<HostSettings>) => {
    if (!settings) return;
    const next = { ...settings, ...patch };
    setSettings(next);
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    });
    if (res.ok) {
      const saved = (await res.json()) as HostSettings & { restart_required?: boolean };
      if (saved.restart_required) setRestartNotice(true);
      void loadAll();
    }
  };

  const handleUsbRefresh = async () => {
    const res = await fetch('/api/usb/refresh', { method: 'POST' });
    if (res.ok) setUsbStatus((await res.json()) as UsbStatus);
  };

  const handleUsbLaunch = async (serial: string) => {
    const res = await fetch(`/api/usb/devices/${encodeURIComponent(serial)}/launch`, { method: 'POST' });
    const body = (await res.json()) as { message?: string; detail?: string };
    setUsbActionNote(body.message || body.detail || 'Launched');
    window.setTimeout(() => setUsbActionNote(''), 4000);
  };

  const phonePort = settings?.phone_port ?? pairInfo?.phone_port ?? 8421;

  return (
    <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 388px', gap: 22, alignItems: 'stretch', width: '100%', minHeight: 0 }}>
      {/* LEFT: Clean Devices, USB, and Core Connection Settings */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0, height: '100%' }}>
        {/* Pending Approval Queue ("Ask PC") */}
        {pending.length > 0 && (
          <BorderGlowCard active>
            <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="dd-card-header">
                <h2 className="dd-headline-md" style={{ fontSize: 18 }}>Pending Pairing Requests</h2>
                <span className="dd-studio-count-badge" style={{ color: 'var(--color-accent-amber)', borderColor: 'rgba(var(--color-amber-rgb), 0.45)', background: 'rgba(var(--color-amber-rgb), 0.14)' }}>
                  {pending.length} WAITING
                </span>
              </div>
              <div className="dd-settings-group">
                {pending.map((req) => (
                  <div key={req.request_id} className="dd-settings-row">
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>{req.device_name} ({req.model})</div>
                      <div style={{ fontSize: 12, color: 'var(--color-on-surface-muted)' }} className="dd-tabular-nums">{req.client_ip}</div>
                    </div>
                    <div className="dd-row-sm">
                      <button
                        type="button"
                        className="dd-glass-danger-button dd-compact-btn"
                        style={{ height: 34, padding: '0 14px', borderRadius: 10 }}
                        onClick={() => void handleDecision(req.request_id, 'deny')}
                      >
                        <span className="dd-label-sm">Deny</span>
                      </button>
                      <button
                        type="button"
                        className="dd-glass-accent-button dd-compact-btn"
                        style={{ height: 34, padding: '0 14px', borderRadius: 10 }}
                        onClick={() => void handleDecision(req.request_id, 'allow')}
                      >
                        <span className="dd-label-sm">Allow</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </BorderGlowCard>
        )}

        {/* Paired Devices */}
        <GlassPanel style={{ padding: '24px 26px', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="dd-card-header">
            <div className="dd-stack-xs">
              <h1 className="dd-headline-lg">
                <TextReveal text="Devices & Settings" />
              </h1>
            </div>
            <div className="dd-row-sm">
              {onStartTour && (
                <button
                  type="button"
                  className="dd-studio-subtle-btn"
                  style={{ height: 32, padding: '0 12px', borderRadius: 10 }}
                  onClick={onStartTour}
                >
                  <span className="dd-label-sm">UI Tour</span>
                </button>
              )}
            </div>
          </div>

          {devices.length === 0 ? (
            <div className="dd-studio-empty-inspector">
              <Icon name="phone" size={22} />
              <span className="dd-body-md dd-muted">No paired phones yet. Scan the QR code on the right inside DeskDock.</span>
            </div>
          ) : (
            <div className="dd-settings-group">
              {devices.map((dev) => {
                const isLive = dev.connected && !dev.revoked;
                const isJustConnected = dev.id === justConnectedId;
                return (
                <div
                  key={dev.id}
                  className={`dd-settings-row ${isLive ? 'dd-device-row-live' : ''} ${isJustConnected ? 'is-just-connected' : ''}`.trim()}
                  style={{ flexWrap: 'wrap', gap: 12, cursor: 'context-menu', position: 'relative' }}
                  onContextMenu={(e) => openDeviceContextMenu(e, dev)}
                  title="Right-click for Rename, Revoke, or Delete"
                >
                  <div className="dd-row-md" style={{ minWidth: 200, flex: 1 }}>
                    <span className={`dd-heartbeat-wrap ${isLive ? 'is-live' : ''}`} aria-hidden="true">
                      <span
                        className={`dd-dot ${isLive ? 'dd-live-dot' : ''}`}
                        style={{
                          width: 9,
                          height: 9,
                          backgroundColor: dev.revoked
                            ? 'var(--color-warning-red)'
                            : dev.connected
                              ? 'var(--color-accent)'
                              : 'var(--color-on-surface-subtle)',
                        }}
                      />
                    </span>
                    <div className="dd-stack-xs" style={{ minWidth: 0 }}>
                      <div className="dd-row-sm">
                        <span style={{ fontSize: 14, fontWeight: 600 }}>
                          {dev.name} <span style={{ color: 'var(--color-on-surface-muted)', fontWeight: 400 }}>({dev.model})</span>
                        </span>
                        <span className="dd-studio-count-badge" style={{ fontSize: 9.5 }}>
                          {(dev.connection_type || 'wifi').toUpperCase()}
                        </span>
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--color-on-surface-muted)' }} className="dd-tabular-nums">
                        {dev.revoked
                          ? 'Revoked'
                          : dev.connected
                            ? `${dev.last_ip || 'USB'} · Connected`
                            : `Last seen ${formatRelativeTime(dev.last_seen)}${dev.last_ip ? ` · ${dev.last_ip}` : ''}`}
                      </span>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </GlassPanel>

        {/* USB Mode — compact single status line when no USB cable/phone is plugged in */}
        {usbStatus?.devices && usbStatus.devices.length > 0 ? (
          <GlassPanel style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="dd-card-header">
              <div className="dd-row-sm">
                <h2 className="dd-headline-md" style={{ fontSize: 17 }}>USB Mode (ADB Reverse)</h2>
                <span
                  className="dd-studio-count-badge"
                  style={{
                    color: 'var(--color-load-normal)',
                    borderColor: 'rgba(52, 211, 153, 0.42)',
                    background: 'rgba(52, 211, 153, 0.12)',
                  }}
                >
                  {usbStatus.devices.length} CONNECTED
                </span>
              </div>
              <button type="button" className="dd-studio-subtle-btn" style={{ height: 30, padding: '0 12px', borderRadius: 9 }} onClick={() => void handleUsbRefresh()}>
                <span className="dd-label-sm">Refresh</span>
              </button>
            </div>
            <div className="dd-settings-group">
              {usbStatus.devices.map((u) => (
                <div key={u.serial} className="dd-settings-row">
                  <div className="dd-row-md">
                    <span
                      className={`dd-dot ${u.status === 'connected' ? 'dd-live-dot' : ''}`}
                      style={{
                        width: 9,
                        height: 9,
                        backgroundColor:
                          u.status === 'connected'
                            ? 'var(--color-accent)'
                            : u.status === 'authorized'
                              ? 'var(--color-accent-amber)'
                              : 'var(--color-warning-red)',
                      }}
                    />
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                        {u.model} <span style={{ color: 'var(--color-on-surface-muted)', fontWeight: 400 }}>({u.serial})</span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--color-on-surface-muted)' }}>
                        {u.status.toUpperCase()} — {u.hint}
                      </div>
                    </div>
                  </div>
                  {u.adb_state === 'device' && (
                    <div className="dd-row-xs">
                      <button type="button" className="dd-glass-accent-button dd-compact-btn" style={{ height: 32, padding: '0 12px', borderRadius: 9 }} onClick={() => void handleUsbLaunch(u.serial)}>
                        <span className="dd-label-sm">Launch</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {usbActionNote && <p className="dd-body-md dd-accent" style={{ fontSize: 12.5 }}>{usbActionNote}</p>}
          </GlassPanel>
        ) : (
          <GlassPanel style={{ padding: '12px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div className="dd-row-sm" style={{ alignItems: 'center' }}>
              <span
                className="dd-dot"
                style={{
                  width: 7,
                  height: 7,
                  backgroundColor: usbStatus?.adb_available ? 'var(--color-load-normal)' : 'var(--color-on-surface-subtle)',
                }}
              />
              <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-on-surface-muted)' }}>
                USB: {usbStatus?.adb_available ? 'Standby' : 'ADB not found'}
              </span>
            </div>
            <button type="button" className="dd-studio-subtle-btn" style={{ height: 28, padding: '0 11px', borderRadius: 8 }} onClick={() => void handleUsbRefresh()}>
              <span className="dd-label-sm">Refresh</span>
            </button>
          </GlassPanel>
        )}

        {/* Core Host Settings */}
        <GlassPanel style={{ padding: '24px 26px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h2 className="dd-headline-md" style={{ fontSize: 18 }}>Connection &amp; Host</h2>

          {restartNotice && (
            <p className="dd-body-md" style={{ color: 'var(--color-accent-amber)', fontSize: 12.5 }}>
              Restart DeskDock Studio to apply Wi-Fi or port changes.
            </p>
          )}

          <div className="dd-settings-group">
            <div className="dd-settings-row">
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>Wi-Fi Mode</div>
              <ToggleSwitch
                checked={settings?.wifi_enabled ?? true}
                ariaLabel="Toggle Wi-Fi Mode"
                onChange={(next) => void handleSaveSetting({ wifi_enabled: next })}
              />
            </div>

            <div className="dd-settings-row">
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>USB Mode</div>
              <ToggleSwitch
                checked={settings?.usb_enabled ?? true}
                ariaLabel="Toggle USB Mode"
                onChange={(next) => void handleSaveSetting({ usb_enabled: next })}
              />
            </div>

            <div className="dd-settings-row">
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>Start with Windows</div>
              <ToggleSwitch
                checked={settings?.start_with_windows ?? false}
                ariaLabel="Toggle Start with Windows"
                onChange={(next) => void handleSaveSetting({ start_with_windows: next })}
              />
            </div>

            <div className="dd-settings-row">
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>Refresh Rate</div>
              <GlassSelect
                ariaLabel="Update interval"
                value={settings?.update_interval_ms ?? 50}
                onChange={(val) => void handleSaveSetting({ update_interval_ms: Number(val) })}
                options={[
                  { value: 50, label: '50 ms (Ultra Smooth)' },
                  { value: 100, label: '100 ms (Instant)' },
                  { value: 250, label: '250 ms' },
                  { value: 500, label: '500 ms' },
                  { value: 1000, label: '1 sec' },
                ]}
              />
            </div>
          </div>
        </GlassPanel>

        {/* Opt-in Updates (GitHub Releases — manual or opt-in toggle) */}
        <GlassPanel style={{ padding: '18px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="dd-card-header">
            <div className="dd-row-sm" style={{ alignItems: 'center' }}>
              <h2 className="dd-headline-md" style={{ fontSize: 16 }}>Updates</h2>
              <span className="dd-studio-count-badge dd-tabular-nums">
                v{updateInfo?.current_version ?? '0.2.0'}
              </span>
            </div>
            <button
              type="button"
              disabled={updateChecking}
              className="dd-studio-subtle-btn"
              style={{ height: 30, padding: '0 12px', borderRadius: 9 }}
              onClick={() => void handleCheckUpdates()}
            >
              <span className="dd-label-sm">{updateChecking ? 'Checking...' : 'Check for Updates'}</span>
            </button>
          </div>

          <div className="dd-settings-group">
            <div className="dd-settings-row">
              <div style={{ fontSize: 13, fontWeight: 500 }}>Auto-check on startup</div>
              <ToggleSwitch
                checked={autoCheckUpdates}
                ariaLabel="Auto-check for updates on startup"
                onChange={(next) => {
                  setAutoCheckUpdates(next);
                  try {
                    window.localStorage.setItem('deskdock_auto_check_updates_v1', next ? '1' : '0');
                  } catch {
                    // ignore storage errors
                  }
                }}
              />
            </div>
          </div>

          {updateInfo && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: 12.5,
                  color: updateInfo.error
                    ? 'var(--color-warning-red)'
                    : updateInfo.update_available
                      ? 'var(--color-accent)'
                      : 'var(--color-on-surface-muted)',
                }}
              >
                {updateInfo.error
                  ? updateInfo.error
                  : updateInfo.update_available
                    ? `DeskDock v${updateInfo.latest_version} available`
                    : updateInfo.message || 'Up to date'}
              </span>
              {updateInfo.update_available && (
                <div className="dd-row-xs">
                  {updateInfo.installer_url && (
                    <button
                      type="button"
                      disabled={updateInstalling}
                      className="dd-glass-accent-button dd-compact-btn"
                      style={{ height: 30, padding: '0 12px', borderRadius: 9 }}
                      onClick={() => void handleInstallUpdate()}
                    >
                      <span className="dd-label-sm">{updateInstalling ? 'Downloading...' : 'Install Update'}</span>
                    </button>
                  )}
                  {updateInfo.release_url && (
                    <a
                      href={updateInfo.release_url}
                      target="_blank"
                      rel="noreferrer"
                      className="dd-studio-subtle-btn"
                      style={{ height: 30, padding: '0 12px', borderRadius: 9, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
                    >
                      <span className="dd-label-sm">Release Notes</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          )}
        </GlassPanel>
      </div>

      {/* RIGHT: Clean Rock-Steady Non-Magnetic QR Pairing Card + Quick Steps */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minHeight: 0, height: '100%' }}>
        <div data-tour="qr-pair">
          <BorderGlowCard active>
            <div style={{ padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, textAlign: 'center' }}>
            <div className="dd-card-header" style={{ width: '100%' }}>
              <h2 className="dd-headline-md" style={{ fontSize: 19 }}>Pair New Phone</h2>
              <span className="dd-studio-count-badge dd-tabular-nums">
                {pinSecondsLeft !== null
                  ? `${Math.floor(pinSecondsLeft / 60)}:${String(pinSecondsLeft % 60).padStart(2, '0')}`
                  : 'HTTPS'}
              </span>
            </div>

            <div
              className="dd-qr-box"
              aria-label="DeskDock pairing QR code"
              style={{
                padding: 8,
                borderRadius: 16,
                backgroundColor: '#FFFFFF',
                boxShadow: '0 14px 32px -12px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255,255,255,0.28)',
              }}
            >
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  width={248}
                  height={248}
                  alt="Scan inside DeskDock app to pair"
                  style={{ display: 'block', imageRendering: 'pixelated' }}
                />
              ) : (
                <div style={{ width: 248, height: 248, display: 'grid', placeItems: 'center' }}>
                  <span className="dd-label-sm dd-muted">Generating QR...</span>
                </div>
              )}
            </div>

            <p style={{ fontSize: 12, color: 'var(--color-on-surface-muted)', margin: 0, lineHeight: 1.45 }}>
              Open <strong style={{ color: 'var(--color-on-surface)' }}>DeskDock</strong> on your phone → tap top-right status → <strong style={{ color: 'var(--color-on-surface)' }}>Scan QR</strong>
            </p>

            <div className="dd-settings-group" style={{ width: '100%', textAlign: 'left' }}>
              <div className="dd-settings-row" style={{ padding: '12px 16px' }}>
                <span className="dd-label-sm dd-muted" style={{ fontSize: 10.5 }}>PAIRING PIN</span>
                <span className="dd-headline-md dd-accent dd-tabular-nums" style={{ fontSize: 20, letterSpacing: '0.08em' }}>
                  {pairInfo?.pin_formatted ?? '— —'}
                </span>
              </div>
            </div>

            <div className="dd-row-sm" style={{ width: '100%' }}>
              <button
                type="button"
                className="dd-studio-subtle-btn"
                style={{ flex: 1, height: 38, borderRadius: 11 }}
                onClick={() => void handleRegenPin()}
              >
                <span className="dd-label-sm">New Code</span>
              </button>
              <button
                type="button"
                className="dd-glass-accent-button dd-compact-btn"
                style={{ flex: 1, height: 38, borderRadius: 11 }}
                onClick={() => void handleAllowFirewall()}
              >
                <span className="dd-label-sm">Allow Port {phonePort}</span>
              </button>
            </div>

            {firewallNote && (
              <p className="dd-body-md dd-accent" style={{ fontSize: 12, margin: 0 }}>
                {firewallNote}
              </p>
            )}
          </div>
        </BorderGlowCard>
        </div>

        <GlassPanel style={{ padding: '22px 24px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          <span className="dd-label-sm dd-muted">HOW TO CONNECT</span>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly', gap: 14 }}>
            {[
              { n: '1', t: 'Open DeskDock on Android', s: 'Keep phone and PC on the same network' },
              { n: '2', t: 'Tap status pill → Scan QR', s: 'Instant encrypted pairing with TLS pinning' },
              { n: '3', t: 'Or plug in a USB cable', s: 'Auto-connects with zero Wi-Fi needed' },
            ].map((step) => (
              <div key={step.n} className="dd-row-sm" style={{ alignItems: 'center', gap: 12 }}>
                <span
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 999,
                    background: 'rgba(var(--color-teal-rgb), 0.14)',
                    border: '1px solid rgba(var(--color-teal-rgb), 0.36)',
                    color: 'var(--color-accent)',
                    fontSize: 12,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {step.n}
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-on-surface)' }}>{step.t}</span>
                  <span style={{ fontSize: 11.5, color: 'var(--color-on-surface-muted)' }}>{step.s}</span>
                </div>
              </div>
            ))}
          </div>
        </GlassPanel>
      </div>

      {devMenu && (() => {
        const target = devices.find((d) => d.id === devMenu.deviceId);
        if (!target) return null;
        return createPortal(
          <div
            ref={devMenuRef}
            role="menu"
            aria-label={`Options for ${target.name}`}
            className="dd-ctx-menu"
            style={{ left: devMenu.x, top: devMenu.y }}
            onContextMenu={(e) => e.preventDefault()}
          >
            <div className="dd-ctx-header">
              <span className="dd-ctx-header-icon">
                <Icon name="phone" size={12} />
              </span>
              <span className="dd-ctx-header-title">{target.name}</span>
            </div>

            {devMenu.view === 'actions' && (
              <CtxMenuList>
                {!target.revoked && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      className="dd-ctx-item"
                      onClick={() => {
                        setDevRenameDraft(target.name);
                        setDevMenu((prev) => (prev ? { ...prev, view: 'rename' } : null));
                      }}
                    >
                      <span className="dd-ctx-item-icon"><Icon name="note" size={14} /></span>
                      <span>Rename device</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="dd-ctx-item is-danger"
                      onClick={() => {
                        void handleRevoke(target.id);
                        setDevMenu(null);
                      }}
                    >
                      <span className="dd-ctx-item-icon"><Icon name="phone_off" size={14} /></span>
                      <span>Revoke access</span>
                    </button>
                    <div className="dd-ctx-sep" />
                  </>
                )}
                <button
                  type="button"
                  role="menuitem"
                  className="dd-ctx-item is-danger"
                  onClick={() => {
                    void handleDeleteDevice(target.id);
                    setDevMenu(null);
                  }}
                >
                  <span className="dd-ctx-item-icon"><Icon name="trash" size={14} /></span>
                  <span>Delete device</span>
                </button>
              </CtxMenuList>
            )}

            {devMenu.view === 'rename' && (
              <form
                className="dd-ctx-rename-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleRenameDevice(target.id, devRenameDraft);
                }}
              >
                <div className="dd-ctx-subhead">
                  <span>Rename</span>
                  <button
                    type="button"
                    className="dd-ctx-back-btn"
                    onClick={() => setDevMenu((prev) => (prev ? { ...prev, view: 'actions' } : null))}
                  >
                    Back
                  </button>
                </div>
                <input
                  ref={devRenameInputRef}
                  type="text"
                  className="dd-ctx-rename-input"
                  value={devRenameDraft}
                  maxLength={40}
                  aria-label="New device name"
                  onChange={(e) => setDevRenameDraft(e.target.value)}
                />
                <div className="dd-ctx-rename-actions">
                  <button
                    type="button"
                    className="dd-ctx-rename-btn"
                    onClick={() => setDevMenu(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="dd-ctx-rename-btn is-primary">
                    Save
                  </button>
                </div>
              </form>
            )}
          </div>,
          document.body,
        );
      })()}
    </div>
  );
}
