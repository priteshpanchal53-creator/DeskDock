import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { GlassModal, GlassPanel, GlassSelect } from '@shared/components';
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
  layout: LayoutConfig;
  onImportLayout: (next: LayoutConfig) => void;
}

const CURRENT_VERSION = 'v0.2.0';
const REPO_STORAGE_KEY = 'deskdock_github_repo';
const APK_DOWNLOAD_URL = 'https://github.com/priteshpanchal53-creator/DeskDock/releases/latest/download/DeskDock.apk';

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

export function DevicesSettingsView({ layout, onImportLayout }: DevicesSettingsViewProps) {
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

  const [repoSlug, setRepoSlug] = useState(() => localStorage.getItem(REPO_STORAGE_KEY) || '');
  const [updateState, setUpdateState] = useState<'idle' | 'checking' | 'latest' | 'available' | 'error'>('idle');
  const [latestTag, setLatestTag] = useState('');
  const [releaseUrl, setReleaseUrl] = useState('');
  const [updateNote, setUpdateNote] = useState('');

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [installQrDataUrl, setInstallQrDataUrl] = useState('');
  const [pairUri, setPairUri] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [showQrPopup, setShowQrPopup] = useState(false);
  const [firewallNote, setFirewallNote] = useState('');

  useEffect(() => {
    void QRCode.toDataURL(APK_DOWNLOAD_URL, {
      width: 172,
      margin: 1,
      color: { dark: '#14161A', light: '#F2F4F7' },
    })
      .then(setInstallQrDataUrl)
      .catch(() => setInstallQrDataUrl(''));
  }, []);

  useEffect(() => {
    const lanUrl = pairInfo?.lan_url;
    const pin = pairInfo?.pin;
    if (!lanUrl || !pin) {
      setQrDataUrl('');
      setPairUri('');
      return;
    }
    const alts = (pairInfo?.lan_urls ?? []).filter((u) => u && u !== lanUrl);
    const hashParams = new URLSearchParams({
      url: lanUrl,
      pin,
      pc: pairInfo?.pc_name || 'PC',
      port: String(pairInfo?.phone_port ?? 8421),
    });
    if (pairInfo?.qr_nonce) hashParams.set('nonce', pairInfo.qr_nonce);
    if (pairInfo?.cert_fingerprint) hashParams.set('fp', pairInfo.cert_fingerprint);
    if (pairInfo?.check_code) hashParams.set('cc', pairInfo.check_code);
    if (alts.length > 0) hashParams.set('alts', alts.join(','));

    const uri = `deskdock://pair?${hashParams.toString()}`;
    setPairUri(uri);
    void QRCode.toDataURL(uri, {
      width: 172,
      margin: 1,
      color: { dark: '#14161A', light: '#F2F4F7' },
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
    pairInfo?.check_code,
    pairInfo?.phone_port,
  ]);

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

  const handleSaveSnapshotLayout = async (device: PairedDevice) => {
    const lid = `dev_${device.id}`;
    await fetch(`/api/layouts/${encodeURIComponent(lid)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: `${device.name} Layout`, layout }),
    });
    await handleAssignLayout(device.id, lid);
  };

  const handleAllowFirewall = async () => {
    setFirewallNote('Opening Windows UAC prompt...');
    try {
      const res = await fetch('/api/system/firewall-rule', { method: 'POST' });
      if (res.ok) {
        const body = (await res.json()) as { ok: boolean; message: string };
        setFirewallNote(body.message);
      } else {
        setFirewallNote('Failed to request firewall rule.');
      }
    } catch {
      setFirewallNote('Agent offline.');
    }
    window.setTimeout(() => setFirewallNote(''), 4000);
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

  const checkForUpdates = async () => {
    const clean = repoSlug.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
    if (!/^[^/\s]+\/[^/\s]+$/.test(clean)) {
      setUpdateState('error');
      setUpdateNote('Enter your GitHub repo as owner/repo (e.g. yourname/DeskDock).');
      return;
    }
    localStorage.setItem(REPO_STORAGE_KEY, clean);
    setRepoSlug(clean);
    setUpdateState('checking');
    setUpdateNote('');
    try {
      const res = await fetch(`https://api.github.com/repos/${clean}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!res.ok) {
        setUpdateState('error');
        setUpdateNote(res.status === 404 ? 'No published GitHub releases found yet.' : `GitHub returned HTTP ${res.status}.`);
        return;
      }
      const data = (await res.json()) as { tag_name?: string; html_url?: string };
      const tag = (data.tag_name || '').trim();
      setLatestTag(tag);
      setReleaseUrl(data.html_url || `https://github.com/${clean}/releases`);
      setUpdateState(tag && tag !== CURRENT_VERSION ? 'available' : 'latest');
    } catch {
      setUpdateState('error');
      setUpdateNote('Could not reach GitHub. Check your internet connection.');
    }
  };

  const exportLayout = () => {
    const blob = new Blob([JSON.stringify(layout, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'deskdock-layout.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const phonePort = settings?.phone_port ?? pairInfo?.phone_port ?? 8421;
  const layoutOptions = [
    { value: '', label: 'Shared default' },
    ...namedLayouts.map((nl) => ({ value: nl.id, label: nl.name })),
  ];

  return (
    <div className="dd-devices-grid">
      <div className="dd-col-7">
        {/* Pending Approval Queue ("Ask PC") */}
        {pending.length > 0 && (
          <GlassPanel className="dd-card-compact">
            <div className="dd-card-header">
              <h2 className="dd-headline-md">Pending Pairing Requests</h2>
              <span className="dd-label-sm" style={{ color: 'var(--color-accent-amber)' }}>
                {pending.length} WAITING
              </span>
            </div>
            {pending.map((req) => (
              <div key={req.request_id} className="dd-shortcut-row">
                <div className="dd-stack-xs">
                  <span className="dd-title-md">{req.device_name} ({req.model})</span>
                  <span className="dd-body-md dd-muted">{req.client_ip}</span>
                </div>
                <div className="dd-row-sm">
                  <button
                    type="button"
                    className="dd-glass-danger-button dd-compact-btn"
                    onClick={() => void handleDecision(req.request_id, 'deny')}
                  >
                    <span className="dd-label-sm">Deny</span>
                  </button>
                  <button
                    type="button"
                    className="dd-glass-accent-button dd-compact-btn"
                    onClick={() => void handleDecision(req.request_id, 'allow')}
                  >
                    <span className="dd-label-sm">Allow</span>
                  </button>
                </div>
              </div>
            ))}
          </GlassPanel>
        )}

        {/* Paired Devices */}
        <GlassPanel className="dd-card-compact">
          <div className="dd-card-header">
            <h1 className="dd-headline-lg">Paired Devices</h1>
            <span className="dd-label-sm dd-muted">{devices.filter((d) => !d.revoked).length} ACTIVE</span>
          </div>

          <div>
            {devices.length === 0 ? (
              <p className="dd-body-md dd-muted">No paired devices yet. Click Pair New Phone or scan the QR on the right.</p>
            ) : (
              devices.map((dev) => (
                <div key={dev.id} className="dd-shortcut-row" style={{ flexWrap: 'wrap', gap: 10 }}>
                  <div className="dd-row-md" style={{ minWidth: 200, flex: 1 }}>
                    <span
                      className="dd-dot"
                      style={{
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
                            style={{ height: 30, padding: '0 8px', width: 160 }}
                          />
                          <button
                            type="button"
                            className="dd-glass-accent-button dd-compact-btn"
                            style={{ height: 30, padding: '0 10px' }}
                            onClick={() => void handleRenameDevice(dev.id)}
                          >
                            <span className="dd-label-sm">Save</span>
                          </button>
                        </div>
                      ) : (
                        <div className="dd-row-sm">
                          <span className="dd-title-md">
                            {dev.name} ({dev.model})
                          </span>
                          <span className="dd-glass-control dd-badge-pill dd-label-sm dd-accent">
                            {(dev.connection_type || 'wifi').toUpperCase()}
                          </span>
                        </div>
                      )}
                      <span className="dd-body-md dd-muted">
                        {dev.revoked
                          ? 'Revoked'
                          : dev.connected
                            ? `${dev.last_ip || 'USB'} · Connected${dev.viewport ? ` · ${dev.viewport.width}×${dev.viewport.height}` : ''}`
                            : `Last seen ${formatRelativeTime(dev.last_seen)}${dev.last_ip ? ` · ${dev.last_ip}` : ''}`}
                      </span>
                    </div>
                  </div>

                  <div className="dd-row-sm" style={{ flexWrap: 'wrap' }}>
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
                          title="Save current editor layout exclusively for this phone"
                          className="dd-glass-control dd-compact-btn"
                          style={{ height: 34, padding: '0 10px' }}
                          onClick={() => void handleSaveSnapshotLayout(dev)}
                        >
                          <span className="dd-label-sm">Custom</span>
                        </button>
                        <button
                          type="button"
                          className="dd-glass-control dd-compact-btn"
                          style={{ height: 34, padding: '0 10px' }}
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
                          onClick={() => void handleRevoke(dev.id)}
                        >
                          <span className="dd-label-sm">Revoke</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      aria-label={`Delete ${dev.name}`}
                      className="dd-glass-danger-button dd-compact-btn"
                      style={{ padding: '0 10px' }}
                      onClick={() => void handleDeleteDevice(dev.id)}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </GlassPanel>

        {/* USB Mode (adb reverse) */}
        <GlassPanel className="dd-card-compact">
          <div className="dd-card-header">
            <h2 className="dd-headline-md">USB Mode (ADB Reverse)</h2>
            <div className="dd-row-sm">
              <span className="dd-label-sm dd-muted">
                {usbStatus?.adb_available ? 'ADB READY' : 'ADB NOT FOUND'}
              </span>
              <button
                type="button"
                className="dd-glass-control dd-compact-btn"
                style={{ height: 30, padding: '0 10px' }}
                onClick={() => void handleUsbRefresh()}
              >
                <span className="dd-label-sm">Refresh</span>
              </button>
            </div>
          </div>

          <p className="dd-body-md dd-muted">{usbStatus?.hint ?? 'Checking USB status...'}</p>

          {usbStatus?.devices && usbStatus.devices.length > 0 && (
            <div>
              {usbStatus.devices.map((u) => (
                <div key={u.serial} className="dd-shortcut-row">
                  <div className="dd-row-md">
                    <span
                      className="dd-dot"
                      style={{
                        backgroundColor:
                          u.status === 'connected'
                            ? 'var(--color-accent)'
                            : u.status === 'authorized'
                              ? 'var(--color-accent-amber)'
                              : 'var(--color-warning-red)',
                      }}
                    />
                    <div className="dd-stack-xs">
                      <span className="dd-title-md">
                        {u.model} ({u.serial})
                      </span>
                      <span className="dd-body-md dd-muted">
                        {u.status.toUpperCase()} — {u.hint}
                      </span>
                    </div>
                  </div>
                  {u.adb_state === 'device' && (
                    <div className="dd-row-sm">
                      <button
                        type="button"
                        className="dd-glass-control dd-compact-btn"
                        style={{ height: 32, padding: '0 10px' }}
                        onClick={() => void handleUsbInstall(u.serial)}
                      >
                        <span className="dd-label-sm">Install APK</span>
                      </button>
                      <button
                        type="button"
                        className="dd-glass-accent-button dd-compact-btn"
                        style={{ height: 32, padding: '0 10px' }}
                        onClick={() => void handleUsbLaunch(u.serial)}
                      >
                        <span className="dd-label-sm">Launch</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {usbActionNote && <p className="dd-body-md dd-accent">{usbActionNote}</p>}
        </GlassPanel>

        {/* Host & Connection Settings */}
        <GlassPanel className="dd-card-compact">
          <div className="dd-card-header">
            <h2 className="dd-headline-md">Connection &amp; Host Settings</h2>
            <span className="dd-label-sm dd-muted">PANEL 127.0.0.1:{settings?.port ?? 8420}</span>
          </div>

          {restartNotice && (
            <p className="dd-body-md" style={{ color: 'var(--color-accent-amber)' }}>
              Restart DeskDockAgent to apply Wi-Fi or port changes.
            </p>
          )}

          <div className="dd-grid-2">
            <label className="dd-glass-control dd-card-header" style={{ padding: '12px 14px' }}>
              <span className="dd-body-md">Wi-Fi Mode (HTTPS)</span>
              <input
                type="checkbox"
                checked={settings?.wifi_enabled ?? true}
                onChange={(e) => void handleSaveSetting({ wifi_enabled: e.target.checked })}
                className="dd-checkbox"
              />
            </label>

            <label className="dd-glass-control dd-card-header" style={{ padding: '12px 14px' }}>
              <span className="dd-body-md">USB Mode (ADB)</span>
              <input
                type="checkbox"
                checked={settings?.usb_enabled ?? true}
                onChange={(e) => void handleSaveSetting({ usb_enabled: e.target.checked })}
                className="dd-checkbox"
              />
            </label>

            <div className="dd-glass-control dd-card-header" style={{ padding: '12px 14px' }}>
              <span className="dd-body-md">Phone HTTPS Port</span>
              <span className="dd-title-md dd-tabular-nums">{phonePort}</span>
            </div>

            <div className="dd-glass-control dd-card-header" style={{ padding: '12px 14px' }}>
              <span className="dd-body-md">Windows Firewall</span>
              <button
                type="button"
                className="dd-glass-accent-button dd-compact-btn"
                style={{ height: 32, padding: '0 12px' }}
                onClick={() => void handleAllowFirewall()}
              >
                <span className="dd-label-sm">Allow Port {phonePort}</span>
              </button>
            </div>

            <label className="dd-glass-control dd-card-header" style={{ padding: '12px 14px' }}>
              <span className="dd-body-md">Start with Windows</span>
              <input
                type="checkbox"
                checked={settings?.start_with_windows ?? false}
                onChange={(e) => void handleSaveSetting({ start_with_windows: e.target.checked })}
                className="dd-checkbox"
              />
            </label>

            <div className="dd-glass-control dd-card-header" style={{ padding: '12px 14px' }}>
              <span className="dd-body-md">Update interval</span>
              <GlassSelect
                ariaLabel="Update interval"
                value={settings?.update_interval_ms ?? 250}
                onChange={(val) => void handleSaveSetting({ update_interval_ms: Number(val) })}
                options={[
                  { value: 100, label: '100 ms (Instant)' },
                  { value: 250, label: '250 ms' },
                  { value: 500, label: '500 ms' },
                  { value: 1000, label: '1 sec' },
                ]}
              />
            </div>

            <div className="dd-glass-control dd-card-header" style={{ padding: '12px 14px' }}>
              <span className="dd-body-md">Layout backup</span>
              <div className="dd-row-sm">
                <label className="dd-glass-control dd-compact-btn" style={{ height: 32, padding: '0 10px', cursor: 'pointer' }}>
                  <span className="dd-label-sm">Import</span>
                  <input
                    type="file"
                    accept="application/json"
                    hidden
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        onImportLayout(JSON.parse(await f.text()) as LayoutConfig);
                      } catch {
                        // Ignore malformed JSON.
                      }
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="dd-glass-control dd-compact-btn"
                  style={{ height: 32, padding: '0 10px' }}
                  onClick={exportLayout}
                >
                  <span className="dd-label-sm dd-accent">Export</span>
                </button>
              </div>
            </div>
          </div>

          <p className="dd-body-md dd-muted">
            Firewall hint: set your PC&apos;s Wi-Fi profile to <strong>Private</strong> and allow inbound TCP port{' '}
            <strong className="dd-tabular-nums">{phonePort}</strong>.
          </p>
          {firewallNote && <p className="dd-body-md dd-accent">{firewallNote}</p>}
        </GlassPanel>

        {/* App Updates */}
        <GlassPanel className="dd-card-compact">
          <div className="dd-card-header">
            <h2 className="dd-headline-md">App Updates</h2>
            <span className="dd-label-sm dd-accent">{CURRENT_VERSION}</span>
          </div>

          <div className="dd-row-md" style={{ flexWrap: 'wrap' }}>
            <input
              type="text"
              value={repoSlug}
              onChange={(e) => setRepoSlug(e.target.value)}
              placeholder="owner/DeskDock (GitHub repo)"
              className="dd-glass-input dd-compact-input"
              style={{ flex: 1, minWidth: 200 }}
            />
            <button
              type="button"
              disabled={updateState === 'checking'}
              className="dd-glass-accent-button dd-compact-btn"
              onClick={() => void checkForUpdates()}
            >
              <span className="dd-label-sm">{updateState === 'checking' ? 'Checking...' : 'Check for Updates'}</span>
            </button>
            <button
              type="button"
              className="dd-glass-control dd-compact-btn"
              onClick={() => window.location.reload()}
            >
              <span className="dd-label-sm">Reload Panel</span>
            </button>
          </div>

          {updateState === 'latest' && (
            <p className="dd-body-md dd-accent">You are on the latest version ({CURRENT_VERSION}).</p>
          )}
          {updateState === 'available' && (
            <div className="dd-row-md">
              <span className="dd-body-md dd-accent">New release available: {latestTag}</span>
              <a href={releaseUrl} target="_blank" rel="noreferrer" className="dd-label-sm dd-accent">
                Download from GitHub Releases
              </a>
            </div>
          )}
          {updateState === 'error' && (
            <p className="dd-body-md" style={{ color: 'var(--color-warning-red)' }}>{updateNote}</p>
          )}
        </GlassPanel>
      </div>

      {/* Right: Pair New Phone Card (QR, PIN, Check Code, TLS Fingerprint, LAN IPs) */}
      <GlassModal className="dd-col-5">
        <div className="dd-card-header" style={{ width: '100%' }}>
          <h2 className="dd-headline-md">Pair New Phone</h2>
          <span className="dd-label-sm dd-accent">HTTPS TLS</span>
        </div>

        <div className="dd-qr-box" aria-label="DeskDock pairing QR code">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              width={172}
              height={172}
              alt="Scan with phone camera or DeskDock app to pair"
              style={{ display: 'block', borderRadius: 8 }}
            />
          ) : (
            <span className="dd-label-sm dd-muted">Generating QR...</span>
          )}
        </div>

        <div className="dd-stack-xs" style={{ width: '100%' }}>
          <span className="dd-label-sm dd-muted">CHECK CODE (2-MIN ONE-TIME)</span>
          <span className="dd-headline-lg dd-accent dd-tabular-nums">{pairInfo?.check_code ?? '— —'}</span>

          <span className="dd-label-sm dd-muted" style={{ marginTop: 6 }}>MANUAL FALLBACK PIN</span>
          <span className="dd-display-lg dd-accent">{pairInfo?.pin_formatted ?? '— —'}</span>

          <span className="dd-label-sm dd-muted" style={{ marginTop: 6 }}>LAN ADDRESSES ({pairInfo?.pc_name ?? 'PC'})</span>
          {(pairInfo?.lan_urls && pairInfo.lan_urls.length > 0 ? pairInfo.lan_urls : [pairInfo?.lan_url ?? `https://127.0.0.1:${phonePort}`]).map((u) => (
            <span key={u} className="dd-body-md dd-tabular-nums">{u}</span>
          ))}

          {pairInfo?.cert_fingerprint && (
            <>
              <span className="dd-label-sm dd-muted" style={{ marginTop: 6 }}>TLS CERT SHA-256</span>
              <span className="dd-label-sm dd-tabular-nums dd-muted" style={{ wordBreak: 'break-all' }}>
                {pairInfo.cert_fingerprint.slice(0, 24)}…
              </span>
            </>
          )}
        </div>

        <div className="dd-row-sm" style={{ width: '100%' }}>
          <button
            type="button"
            className="dd-glass-control dd-compact-btn"
            style={{ flex: 1 }}
            onClick={() => void handleRegenPin()}
          >
            <span className="dd-label-lg">New Secret</span>
          </button>
          <button
            type="button"
            disabled={!pairUri}
            className="dd-glass-accent-button dd-compact-btn"
            style={{ flex: 1 }}
            onClick={() => setShowQrPopup(true)}
          >
            <span className="dd-label-lg">Pair Modal</span>
          </button>
        </div>

        <button
          type="button"
          disabled={!pairUri}
          className="dd-glass-control dd-compact-btn"
          style={{ width: '100%' }}
          onClick={() => {
            if (!pairUri) return;
            void navigator.clipboard.writeText(pairUri);
            setCopiedLink(true);
            window.setTimeout(() => setCopiedLink(false), 2000);
          }}
        >
          <span className="dd-label-lg">{copiedLink ? 'Pairing Link Copied!' : 'Copy Pairing Link'}</span>
        </button>
      </GlassModal>

      {showQrPopup && (
        <div
          role="presentation"
          onClick={() => setShowQrPopup(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(10, 12, 16, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            zIndex: 'var(--z-modal)',
          }}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 680 }}>
            <GlassModal className="dd-card" style={{ gap: 'var(--space-gutter-lg)' }}>
              <div className="dd-card-header">
                <h2 className="dd-headline-md">Pair a phone with {pairInfo?.pc_name ?? 'your PC'}</h2>
                <span className="dd-label-sm dd-accent">CHECK CODE {pairInfo?.check_code ?? '—'}</span>
              </div>
              <p className="dd-body-md dd-muted">
                All phone traffic uses pinned HTTPS on port {phonePort}. Works over Wi-Fi or USB (adb reverse).
              </p>

              <div className="dd-grid-2" style={{ alignItems: 'start', textAlign: 'center' }}>
                <div className="dd-stack-sm" style={{ alignItems: 'center' }}>
                  <span className="dd-title-md">1. Install the app (skip if installed)</span>
                  <div className="dd-qr-box">
                    {installQrDataUrl ? (
                      <img src={installQrDataUrl} width={172} height={172} alt="Install DeskDock APK QR" style={{ display: 'block', borderRadius: 8 }} />
                    ) : (
                      <span className="dd-label-sm dd-muted">Loading...</span>
                    )}
                  </div>
                  <span className="dd-body-md dd-muted">Downloads DeskDock.apk from GitHub Releases.</span>
                </div>

                <div className="dd-stack-sm" style={{ alignItems: 'center' }}>
                  <span className="dd-title-md">2. Scan with phone camera or DeskDock</span>
                  <div className="dd-qr-box">
                    {qrDataUrl ? (
                      <img src={qrDataUrl} width={172} height={172} alt="Pair DeskDock QR" style={{ display: 'block', borderRadius: 8 }} />
                    ) : (
                      <span className="dd-label-sm dd-muted">Loading...</span>
                    )}
                  </div>
                  <span className="dd-body-md dd-muted">
                    Confirm check code <strong className="dd-accent">{pairInfo?.check_code ?? '—'}</strong> (PIN fallback:{' '}
                    <strong>{pairInfo?.pin_formatted ?? '—'}</strong>). Secret works once for 2 minutes.
                  </span>
                </div>
              </div>

              <div className="dd-card-header">
                <button
                  type="button"
                  disabled={!pairUri}
                  className="dd-glass-control dd-compact-btn"
                  onClick={() => {
                    if (!pairUri) return;
                    void navigator.clipboard.writeText(pairUri);
                    setCopiedLink(true);
                    window.setTimeout(() => setCopiedLink(false), 2000);
                  }}
                >
                  <span className="dd-label-sm">{copiedLink ? 'Copied!' : 'Copy the pairing link'}</span>
                </button>
                <button
                  type="button"
                  className="dd-glass-accent-button dd-compact-btn"
                  onClick={() => setShowQrPopup(false)}
                >
                  <span className="dd-label-sm">Done</span>
                </button>
              </div>
            </GlassModal>
          </div>
        </div>
      )}
    </div>
  );
}
