import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  BorderGlowCard,
  GlassPanel,
  GlassSelect,
  TextReveal,
  ToggleSwitch,
} from '@shared/components';
import { Icon } from '@shared/icons';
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
  const [namedLayouts, setNamedLayouts] = useState<NamedLayoutItem[]>([]);
  const [pending, setPending] = useState<PendingRequest[]>([]);
  const [pairInfo, setPairInfo] = useState<PairInfo | null>(null);
  const [usbStatus, setUsbStatus] = useState<UsbStatus | null>(null);
  const [settings, setSettings] = useState<HostSettings | null>(null);
  const [restartNotice, setRestartNotice] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [usbActionNote, setUsbActionNote] = useState('');

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [firewallNote, setFirewallNote] = useState('');
  const [pinSecondsLeft, setPinSecondsLeft] = useState<number | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [devRes, pendRes, infoRes, setRes, usbRes, layoutsRes] = await Promise.all([
        fetch('/api/devices'),
        fetch('/api/pair/pending'),
        fetch('/api/pair/info'),
        fetch('/api/settings'),
        fetch('/api/usb/status'),
        fetch('/api/layouts'),
      ]);
      if (devRes.ok) setDevices(((await devRes.json()) as { devices: PairedDevice[] }).devices);
      if (pendRes.ok) setPending(((await pendRes.json()) as { pending: PendingRequest[] }).pending);
      if (infoRes.ok) setPairInfo((await infoRes.json()) as PairInfo);
      if (setRes.ok) setSettings((await setRes.json()) as HostSettings);
      if (usbRes.ok) setUsbStatus((await usbRes.json()) as UsbStatus);
      if (layoutsRes.ok) setNamedLayouts(((await layoutsRes.json()) as { layouts: NamedLayoutItem[] }).layouts);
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

  const handleRenameDevice = async (id: string) => {
    const clean = editingName.trim();
    if (!clean) {
      setEditingId(null);
      return;
    }
    await fetch(`/api/devices/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: clean }),
    });
    setEditingId(null);
    void loadAll();
  };

  const handleAssignLayout = async (deviceId: string, layoutId: string | null) => {
    await fetch(`/api/devices/${encodeURIComponent(deviceId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ layout_id: layoutId }),
    });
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

  const handleUsbInstall = async (serial: string) => {
    setUsbActionNote('Installing DeskDock.apk over USB...');
    const res = await fetch(`/api/usb/devices/${encodeURIComponent(serial)}/install`, { method: 'POST' });
    const body = (await res.json()) as { message?: string; detail?: string };
    setUsbActionNote(body.message || body.detail || 'Done');
    window.setTimeout(() => setUsbActionNote(''), 5000);
  };

  const handleUsbLaunch = async (serial: string) => {
    const res = await fetch(`/api/usb/devices/${encodeURIComponent(serial)}/launch`, { method: 'POST' });
    const body = (await res.json()) as { message?: string; detail?: string };
    setUsbActionNote(body.message || body.detail || 'Launched');
    window.setTimeout(() => setUsbActionNote(''), 4000);
  };

  const phonePort = settings?.phone_port ?? pairInfo?.phone_port ?? 8421;
  const layoutOptions = [
    { value: '', label: 'Shared default' },
    ...namedLayouts.map((nl) => ({ value: nl.id, label: nl.name })),
  ];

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
              <p className="dd-body-md dd-muted">Manage paired phones, USB debugging, and connection modes.</p>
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
              <span className="dd-studio-count-badge dd-tabular-nums">
                {devices.filter((d) => !d.revoked).length} ACTIVE
              </span>
            </div>
          </div>

          {devices.length === 0 ? (
            <div className="dd-studio-empty-inspector">
              <Icon name="phone" size={22} />
              <span className="dd-body-md dd-muted">No paired phones yet. Scan the QR code on the right inside DeskDock.</span>
            </div>
          ) : (
            <div className="dd-settings-group">
              {devices.map((dev) => (
                <div key={dev.id} className="dd-settings-row" style={{ flexWrap: 'wrap', gap: 12 }}>
                  <div className="dd-row-md" style={{ minWidth: 200, flex: 1 }}>
                    <span
                      className={`dd-dot ${dev.connected && !dev.revoked ? 'dd-live-dot' : ''}`}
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
                    <div className="dd-stack-xs" style={{ minWidth: 0 }}>
                      {editingId === dev.id ? (
                        <div className="dd-row-sm">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void handleRenameDevice(dev.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            className="dd-glass-input"
                            style={{ height: 32, padding: '0 10px', width: 170 }}
                          />
                          <button
                            type="button"
                            className="dd-glass-accent-button dd-compact-btn"
                            style={{ height: 32, padding: '0 12px', borderRadius: 9 }}
                            onClick={() => void handleRenameDevice(dev.id)}
                          >
                            <span className="dd-label-sm">Save</span>
                          </button>
                        </div>
                      ) : (
                        <div className="dd-row-sm">
                          <span style={{ fontSize: 14, fontWeight: 600 }}>
                            {dev.name} <span style={{ color: 'var(--color-on-surface-muted)', fontWeight: 400 }}>({dev.model})</span>
                          </span>
                          <span className="dd-studio-count-badge" style={{ fontSize: 9.5 }}>
                            {(dev.connection_type || 'wifi').toUpperCase()}
                          </span>
                        </div>
                      )}
                      <span style={{ fontSize: 12, color: 'var(--color-on-surface-muted)' }} className="dd-tabular-nums">
                        {dev.revoked
                          ? 'Revoked'
                          : dev.connected
                            ? `${dev.last_ip || 'USB'} · Connected`
                            : `Last seen ${formatRelativeTime(dev.last_seen)}${dev.last_ip ? ` · ${dev.last_ip}` : ''}`}
                      </span>
                    </div>
                  </div>

                  <div className="dd-row-xs" style={{ flexWrap: 'wrap' }}>
                    {!dev.revoked && (
                      <>
                        <GlassSelect
                          ariaLabel={`Layout for ${dev.name}`}
                          value={dev.layout_id || ''}
                          onChange={(val) => void handleAssignLayout(dev.id, val ? String(val) : null)}
                          options={layoutOptions}
                        />
                        <button
                          type="button"
                          className="dd-studio-subtle-btn"
                          style={{ height: 34, padding: '0 11px' }}
                          onClick={() => {
                            setEditingId(dev.id);
                            setEditingName(dev.name);
                          }}
                        >
                          <span className="dd-label-sm">Rename</span>
                        </button>
                        <button
                          type="button"
                          className="dd-glass-danger-button dd-compact-btn"
                          style={{ height: 34, padding: '0 11px', borderRadius: 9 }}
                          onClick={() => void handleRevoke(dev.id)}
                        >
                          <span className="dd-label-sm">Revoke</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      aria-label={`Delete ${dev.name}`}
                      className="dd-studio-icon-btn is-danger"
                      style={{ height: 34, width: 34 }}
                      onClick={() => void handleDeleteDevice(dev.id)}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassPanel>

        {/* USB Mode */}
        <GlassPanel style={{ padding: '24px 26px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="dd-card-header">
            <div className="dd-row-sm">
              <h2 className="dd-headline-md" style={{ fontSize: 18 }}>USB Mode (ADB Reverse)</h2>
              <span
                className="dd-studio-count-badge"
                style={{
                  color: usbStatus?.adb_available ? 'var(--color-load-normal)' : 'var(--color-on-surface-muted)',
                  borderColor: usbStatus?.adb_available ? 'rgba(52, 211, 153, 0.42)' : 'rgba(255,255,255,0.14)',
                  background: usbStatus?.adb_available ? 'rgba(52, 211, 153, 0.12)' : 'rgba(255,255,255,0.05)',
                }}
              >
                {usbStatus?.adb_available ? 'ADB READY' : 'ADB NOT FOUND'}
              </span>
            </div>
            <button type="button" className="dd-studio-subtle-btn" style={{ height: 32, padding: '0 12px' }} onClick={() => void handleUsbRefresh()}>
              <span className="dd-label-sm">Refresh</span>
            </button>
          </div>

          {usbStatus?.devices && usbStatus.devices.length > 0 ? (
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
                      <button type="button" className="dd-studio-subtle-btn" style={{ height: 32, padding: '0 11px' }} onClick={() => void handleUsbInstall(u.serial)}>
                        <span className="dd-label-sm">Install APK</span>
                      </button>
                      <button type="button" className="dd-glass-accent-button dd-compact-btn" style={{ height: 32, padding: '0 12px', borderRadius: 9 }} onClick={() => void handleUsbLaunch(u.serial)}>
                        <span className="dd-label-sm">Launch</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="dd-body-md dd-muted" style={{ fontSize: 13 }}>
              {usbStatus?.hint ?? 'Connect a phone with USB Debugging enabled to pair over cable.'}
            </p>
          )}
          {usbActionNote && <p className="dd-body-md dd-accent" style={{ fontSize: 12.5 }}>{usbActionNote}</p>}
        </GlassPanel>

        {/* Core Host Settings */}
        <GlassPanel style={{ padding: '24px 26px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
          <h2 className="dd-headline-md" style={{ fontSize: 18 }}>Connection &amp; Host</h2>

          {restartNotice && (
            <p className="dd-body-md" style={{ color: 'var(--color-accent-amber)', fontSize: 12.5 }}>
              Restart DeskDock Studio to apply Wi-Fi or port changes.
            </p>
          )}

          <div className="dd-settings-group" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div className="dd-settings-row">
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>Wi-Fi Mode (HTTPS TLS)</div>
                <div style={{ fontSize: 11.5, color: 'var(--color-on-surface-muted)' }}>Serve pinned HTTPS API on port {phonePort}</div>
              </div>
              <ToggleSwitch
                checked={settings?.wifi_enabled ?? true}
                ariaLabel="Toggle Wi-Fi Mode"
                onChange={(next) => void handleSaveSetting({ wifi_enabled: next })}
              />
            </div>

            <div className="dd-settings-row">
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>USB Mode (ADB Reverse)</div>
                <div style={{ fontSize: 11.5, color: 'var(--color-on-surface-muted)' }}>Prefer wired cable when plugged in</div>
              </div>
              <ToggleSwitch
                checked={settings?.usb_enabled ?? true}
                ariaLabel="Toggle USB Mode"
                onChange={(next) => void handleSaveSetting({ usb_enabled: next })}
              />
            </div>

            <div className="dd-settings-row">
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>Start with Windows</div>
                <div style={{ fontSize: 11.5, color: 'var(--color-on-surface-muted)' }}>Launch automatically at sign-in</div>
              </div>
              <ToggleSwitch
                checked={settings?.start_with_windows ?? false}
                ariaLabel="Toggle Start with Windows"
                onChange={(next) => void handleSaveSetting({ start_with_windows: next })}
              />
            </div>

            <div className="dd-settings-row">
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>Telemetry Refresh Rate</div>
                <div style={{ fontSize: 11.5, color: 'var(--color-on-surface-muted)' }}>How frequently live stats stream to phones</div>
              </div>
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
    </div>
  );
}
