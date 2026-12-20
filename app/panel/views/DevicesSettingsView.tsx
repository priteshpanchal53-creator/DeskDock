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
  revoked: boolean;
  connected: boolean;
  dev_only?: boolean;
  viewport?: { width: number; height: number } | null;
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
  expires_at: string;
  lan_url?: string;
  lan_urls?: string[];
}

export interface HostSettings {
  host: string;
  port: number;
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
const DEFAULT_GITHUB_REPO = 'priteshpanchal53-creator/DeskDock';
const APK_DOWNLOAD_URL = 'https://github.com/priteshpanchal53-creator/DeskDock/releases/latest/download/DeskDock.apk';

export function DevicesSettingsView({ layout, onImportLayout }: DevicesSettingsViewProps) {
  const [devices, setDevices] = useState<PairedDevice[]>([]);
  const [pending, setPending] = useState<PendingRequest[]>([]);
  const [pairInfo, setPairInfo] = useState<PairInfo | null>(null);
  const [settings, setSettings] = useState<HostSettings | null>(null);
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
    });
    if (alts.length > 0) hashParams.set('alts', alts.join(','));
    const slug = (repoSlug.trim() || DEFAULT_GITHUB_REPO).split('/');
    const owner = slug[0] || 'priteshpanchal53-creator';
    const repo = slug[1] || 'DeskDock';
    const uri = `https://${owner}.github.io/${repo}/pair.html#${hashParams.toString()}`;
    setPairUri(uri);
    void QRCode.toDataURL(uri, {
      width: 172,
      margin: 1,
      color: { dark: '#14161A', light: '#F2F4F7' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [pairInfo?.lan_url, pairInfo?.lan_urls, pairInfo?.pin, pairInfo?.pc_name, repoSlug]);

  const loadAll = useCallback(async () => {
    try {
      const [devRes, pendRes, infoRes, setRes] = await Promise.all([
        fetch('/api/devices'),
        fetch('/api/pair/pending'),
        fetch('/api/pair/info'),
        fetch('/api/settings'),
      ]);
      if (devRes.ok) setDevices(((await devRes.json()) as { devices: PairedDevice[] }).devices);
      if (pendRes.ok) setPending(((await pendRes.json()) as { pending: PendingRequest[] }).pending);
      if (infoRes.ok) setPairInfo((await infoRes.json()) as PairInfo);
      if (setRes.ok) setSettings((await setRes.json()) as HostSettings);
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
    await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    });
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
      if (tag && tag !== CURRENT_VERSION) {
        setUpdateState('available');
      } else {
        setUpdateState('latest');
      }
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

  return (
    <div className="dd-devices-grid">
      <div className="dd-col-7">
        {/* Pending Approval Queue */}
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
              <p className="dd-body-md dd-muted">No paired devices yet. Use the PIN on the right to pair a phone.</p>
            ) : (
              devices.map((dev) => (
                <div key={dev.id} className="dd-shortcut-row">
                  <div className="dd-row-md">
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
                    <div className="dd-stack-xs">
                      <span className="dd-title-md">
                        {dev.name} ({dev.model})
                      </span>
                      <span className="dd-body-md dd-muted">
                        {dev.revoked
                          ? 'Revoked'
                          : dev.connected
                            ? `${dev.last_ip || 'Local'} · Connected${dev.viewport ? ` · ${dev.viewport.width}×${dev.viewport.height}` : ''}`
                            : dev.last_ip || 'Offline'}
                      </span>
                    </div>
                  </div>
                  <div className="dd-row-sm">
                    {!dev.revoked && (
                      <button
                        type="button"
                        className="dd-glass-danger-button dd-compact-btn"
                        onClick={() => void handleRevoke(dev.id)}
                      >
                        <span className="dd-label-sm">Revoke</span>
                      </button>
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
          {firewallNote && <p className="dd-body-md dd-accent">{firewallNote}</p>}
        </GlassPanel>

        {/* Host Settings */}
        <GlassPanel className="dd-card-compact">
          <h2 className="dd-headline-md">Host Settings</h2>
          <div className="dd-grid-2">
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
              <span className="dd-body-md">Port number</span>
              <span className="dd-title-md dd-tabular-nums">{settings?.port ?? 8420}</span>
            </div>

            <div className="dd-glass-control dd-card-header" style={{ padding: '12px 14px' }}>
              <span className="dd-body-md">Windows Firewall</span>
              <button
                type="button"
                className="dd-glass-accent-button dd-compact-btn"
                style={{ height: 32, padding: '0 12px' }}
                onClick={() => void handleAllowFirewall()}
              >
                <span className="dd-label-sm">Allow Port {settings?.port ?? 8420}</span>
              </button>
            </div>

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

      {/* Right: Live Pairing PIN Card */}
      <GlassModal className="dd-col-5">
        <div className="dd-card-header" style={{ width: '100%' }}>
          <h2 className="dd-headline-md">Pair New Device</h2>
          <span className="dd-label-sm dd-accent">LIVE</span>
        </div>

        <div className="dd-qr-box" aria-label="DeskDock pairing QR code">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              width={172}
              height={172}
              alt="Scan with phone camera or Google Lens to pair DeskDock"
              style={{ display: 'block', borderRadius: 8 }}
            />
          ) : (
            <span className="dd-label-sm dd-muted">Generating QR...</span>
          )}
        </div>

        <div className="dd-stack-xs">
          <span className="dd-label-sm dd-muted">PC ADDRESS ({pairInfo?.pc_name ?? 'PC'})</span>
          <span className="dd-title-md dd-tabular-nums">{pairInfo?.lan_url ?? 'http://127.0.0.1:8420'}</span>
          <span className="dd-label-sm dd-muted" style={{ marginTop: 8 }}>PAIRING PIN</span>
          <span className="dd-display-lg dd-accent">{pairInfo?.pin_formatted ?? '— —'}</span>
          <p className="dd-body-md dd-muted">
            Scan this QR code with your phone camera or Google Lens to open DeskDock and connect automatically, or enter the PC address and PIN manually.
          </p>
        </div>

        <div className="dd-row-sm" style={{ width: '100%' }}>
          <button
            type="button"
            className="dd-glass-control dd-compact-btn"
            style={{ flex: 1 }}
            onClick={() => void handleRegenPin()}
          >
            <span className="dd-label-lg">Regenerate PIN</span>
          </button>
          <button
            type="button"
            disabled={!pairUri}
            className="dd-glass-accent-button dd-compact-btn"
            style={{ flex: 1 }}
            onClick={() => setShowQrPopup(true)}
          >
            <span className="dd-label-lg">2-Step QR Popup</span>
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
                <span className="dd-label-sm dd-accent">PIN {pairInfo?.pin_formatted ?? '— —'}</span>
              </div>
              <p className="dd-body-md dd-muted">
                No USB cable, developer options, or ADB needed. Both the phone and this PC must be on the same Wi-Fi network.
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
                  <span className="dd-title-md">2. Scan this with the phone&apos;s camera</span>
                  <div className="dd-qr-box">
                    {qrDataUrl ? (
                      <img src={qrDataUrl} width={172} height={172} alt="Pair DeskDock QR" style={{ display: 'block', borderRadius: 8 }} />
                    ) : (
                      <span className="dd-label-sm dd-muted">Loading...</span>
                    )}
                  </div>
                  <span className="dd-body-md dd-muted">
                    Open the link it shows and tap <strong>Open in DeskDock</strong>, or tap <strong>Scan QR</strong> inside the app. Confirm PIN{' '}
                    <strong className="dd-accent">{pairInfo?.pin_formatted ?? '— —'}</strong>.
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
