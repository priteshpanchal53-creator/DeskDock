import { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import jsQR from 'jsqr';
import { GlassModal } from '@shared/components';
import type {
  ActivityPayload,
  AiPermissionRequest,
  AiUsagePayload,
  BootstrapResponse,
  LayoutConfig,
  PublicShortcut,
  StatsPayload,
} from '@shared/types';
import { applyThemeToDocument, DeskDockWsClient, type ConnectionState } from '@shared/wsClient';
import { DEFAULT_PHONE_LAYOUT, DEFAULT_PUBLIC_SHORTCUTS, EMPTY_AI_PERMISSIONS, EMPTY_AI_USAGE } from './defaultData';
import { initNativeShell } from './native';
import { PhoneShell } from './PhoneShell';
import { AiScreen } from './screens/AiScreen';
import { AppsScreen } from './screens/AppsScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ShortcutsScreen } from './screens/ShortcutsScreen';
import { SystemScreen } from './screens/SystemScreen';
import './phone.css';

const TOKEN_STORAGE_KEY = 'deskdock_device_token';
const AGENT_URL_STORAGE_KEY = 'deskdock_agent_url';
const DEFAULT_PORT = '8420';

interface PairApiResponse {
  request_id: string;
  status: 'pending' | 'approved' | 'denied' | 'expired';
  pc_name: string;
  device_id?: string | null;
  token?: string | null;
}

/** Normalize user-entered PC address like `192.168.1.100` or `192.168.1.100:8420` into `http://host:port`. */
function normalizeAgentUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  try {
    const u = new URL(withScheme);
    if (!u.port && u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') {
      u.port = DEFAULT_PORT;
    } else if (!u.port && Capacitor.isNativePlatform()) {
      u.port = DEFAULT_PORT;
    }
    return u.origin;
  } catch {
    return withScheme;
  }
}

function defaultAgentUrl(): string {
  const saved = localStorage.getItem(AGENT_URL_STORAGE_KEY);
  if (saved) return saved;
  if (Capacitor.isNativePlatform()) {
    // On Android APK, `window.location.origin` is the phone WebView itself, never the PC.
    return '';
  }
  return window.location.origin;
}

function buildWsUrl(agentUrl: string): string {
  const base = agentUrl || window.location.origin;
  const u = new URL(base);
  const proto = u.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${u.host}/ws`;
}

export function PhoneApp() {
  const [layout, setLayout] = useState<LayoutConfig>(DEFAULT_PHONE_LAYOUT);
  const [activePageId, setActivePageId] = useState<string>(DEFAULT_PHONE_LAYOUT.pages[0].id);
  const [shortcuts, setShortcuts] = useState<PublicShortcut[]>(DEFAULT_PUBLIC_SHORTCUTS);
  const [stats, setStats] = useState<StatsPayload | null>(null);
  const [activity, setActivity] = useState<ActivityPayload | null>(null);
  const [pressedStates, setPressedStates] = useState<Record<string, boolean>>({});
  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');

  // Live AI state populated over WebSocket from agent/ai_bridge.py (zero fake data)
  const [aiUsage, setAiUsage] = useState<AiUsagePayload>(EMPTY_AI_USAGE);
  const [aiPermissions, setAiPermissions] = useState<AiPermissionRequest[]>(EMPTY_AI_PERMISSIONS);

  const [token, setToken] = useState<string>(() => localStorage.getItem(TOKEN_STORAGE_KEY) ?? '');
  const [agentUrl, setAgentUrl] = useState<string>(() => defaultAgentUrl());
  const [agentUrlInput, setAgentUrlInput] = useState<string>(() => defaultAgentUrl());
  const [showPairModal, setShowPairModal] = useState(false);

  // Pairing modal state
  const [deviceName, setDeviceName] = useState('DeskDock Phone');
  const [pinInput, setPinInput] = useState('');
  const [pairStatus, setPairStatus] = useState<'idle' | 'submitting' | 'pending' | 'error'>('idle');
  const [pairMessage, setPairMessage] = useState('');
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(null);
  const [scanningQr, setScanningQr] = useState(false);
  const [confirmPair, setConfirmPair] = useState<{
    pcName: string;
    pcUrl: string;
    alts: string[];
    pin: string;
  } | null>(null);

  const clientRef = useRef<DeskDockWsClient | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Configure native Android fullscreen / landscape lock / keep-awake
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    void initNativeShell().then((fn) => {
      cleanup = fn;
    });
    return () => {
      cleanup?.();
    };
  }, []);

  // Auto-detect phone viewport size and sync live to PC agent
  useEffect(() => {
    const reportViewport = () => {
      clientRef.current?.sendDeviceStatus({
        viewport: { width: window.innerWidth, height: window.innerHeight },
      });
    };
    window.addEventListener('resize', reportViewport);
    window.addEventListener('orientationchange', reportViewport);
    return () => {
      window.removeEventListener('resize', reportViewport);
      window.removeEventListener('orientationchange', reportViewport);
    };
  }, []);

  useEffect(() => {
    if (!token) {
      setConnectionState('unauthorized');
      return;
    }
    if (Capacitor.isNativePlatform() && !agentUrl) {
      setConnectionState('unauthorized');
      setShowPairModal(true);
      return;
    }

    const baseHttp = agentUrl || window.location.origin;
    let cancelled = false;

    fetch(`${baseHttp}/api/bootstrap`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (res.status === 401 && !cancelled) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken('');
          setConnectionState('unauthorized');
          return null;
        }
        return res.ok ? (res.json() as Promise<BootstrapResponse>) : null;
      })
      .then((boot) => {
        if (cancelled || !boot) return;
        setLayout(boot.layout);
        setShortcuts(boot.shortcuts_public);
        applyThemeToDocument(boot.theme);
      })
      .catch(() => {
        // WS reconnect loop handles offline recovery silently.
      });

    const client = new DeskDockWsClient(buildWsUrl(agentUrl), token, {
      onStateChange: (state) => {
        if (cancelled) return;
        setConnectionState(state);
        if (state === 'connected') {
          client.sendDeviceStatus({
            viewport: { width: window.innerWidth, height: window.innerHeight },
          });
        } else if (state === 'unauthorized') {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken('');
        }
      },
      onLayout: (nextLayout) => {
        if (!cancelled) setLayout(nextLayout);
      },
      onTheme: (nextTheme) => {
        if (!cancelled) applyThemeToDocument(nextTheme);
      },
      onStats: (nextStats) => {
        if (!cancelled) setStats(nextStats);
      },
      onActivity: (nextActivity) => {
        if (!cancelled) setActivity(nextActivity);
      },
      onActionResult: (result) => {
        if (cancelled || typeof result.pressed_state !== 'boolean') return;
        setPressedStates((prev) => ({ ...prev, [result.action_id]: result.pressed_state as boolean }));
      },
      onAiUsage: (nextUsage) => {
        if (!cancelled) {
          setAiUsage(nextUsage);
        }
      },
      onAiPermissionRequest: (req) => {
        if (!cancelled) {
          setAiPermissions((prev) => [req, ...prev]);
        }
      },
      onAiPermissionResolved: ({ request_id, decision }) => {
        if (!cancelled) {
          setAiPermissions((prev) =>
            prev.map((p) => (p.request_id === request_id ? { ...p, decision } : p)),
          );
        }
      },
    });

    clientRef.current = client;
    client.connect();

    return () => {
      cancelled = true;
      client.disconnect();
      clientRef.current = null;
    };
  }, [token, agentUrl]);

  // Poll pending approval when phone pairs without a PIN
  useEffect(() => {
    if (pairStatus !== 'pending' || !pendingRequestId) return;
    const baseHttp = normalizeAgentUrl(agentUrlInput) || agentUrl || window.location.origin;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(`${baseHttp}/api/pair/status/${encodeURIComponent(pendingRequestId)}`);
        if (!res.ok) return;
        const body = (await res.json()) as PairApiResponse;
        if (cancelled) return;
        if (body.status === 'approved' && body.token) {
          localStorage.setItem(AGENT_URL_STORAGE_KEY, baseHttp);
          localStorage.setItem(TOKEN_STORAGE_KEY, body.token);
          setAgentUrl(baseHttp);
          setToken(body.token);
          setPendingRequestId(null);
          setPairStatus('idle');
          setPairMessage('');
          setShowPairModal(false);
        } else if (body.status === 'denied' || body.status === 'expired') {
          setPendingRequestId(null);
          setPairStatus('error');
          setPairMessage(body.status === 'denied' ? 'Pairing request was denied on PC.' : 'Pairing request expired.');
        }
      } catch {
        // Keep polling softly until timeout/cancel.
      }
    }, 1500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pairStatus, pendingRequestId, agentUrlInput, agentUrl]);

  const handleAction = useCallback((actionId: string) => {
    const sent = clientRef.current?.sendAction(actionId);
    if (!sent) {
      setPressedStates((prev) => ({ ...prev, [actionId]: !prev[actionId] }));
    }
  }, []);

  const handlePermissionDecision = useCallback(
    (requestId: string, decision: 'allow' | 'deny') => {
      clientRef.current?.sendAiPermissionResponse(requestId, decision);
      setAiPermissions((prev) =>
        prev.map((p) => (p.request_id === requestId ? { ...p, decision } : p)),
      );
    },
    [],
  );

  const pairWithCredentials = useCallback(
    async (rawUrl: string, rawPin?: string, altRawUrls: string[] = []) => {
      const candidates = [rawUrl, ...altRawUrls]
        .map(normalizeAgentUrl)
        .filter((u, idx, arr) => Boolean(u) && !(Capacitor.isNativePlatform() && u.includes('localhost')) && arr.indexOf(u) === idx);

      if (candidates.length === 0) {
        setPairStatus('error');
        setPairMessage('Enter your PC Wi-Fi address shown in the PC Control Panel (e.g. 192.168.1.100:8420).');
        return;
      }

      const payload: { device_name: string; model: string; pin?: string } = {
        device_name: deviceName.trim() || 'DeskDock Phone',
        model: Capacitor.isNativePlatform() ? 'Android' : 'Browser',
      };
      if (rawPin !== undefined) {
        const cleaned = rawPin.replace(/\D/g, '');
        if (cleaned.length !== 6) {
          setPairStatus('error');
          setPairMessage('Enter the 6-digit PIN shown on your PC.');
          return;
        }
        payload.pin = cleaned;
      }

      let lastErr = '';
      for (const targetUrl of candidates) {
        setPairStatus('submitting');
        setPairMessage(`Connecting to ${targetUrl}...`);
        setAgentUrlInput(targetUrl);

        try {
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 5000);
          let res: Response;
          try {
            res = await fetch(`${targetUrl}/api/pair/request`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
              signal: controller.signal,
            });
          } finally {
            window.clearTimeout(timer);
          }

          if (res.status === 429) {
            setPairStatus('error');
            setPairMessage('Too many attempts. Wait 1 minute and try again.');
            return;
          }
          if (res.status === 403) {
            setPairStatus('error');
            setPairMessage('Invalid or expired pairing PIN. Scan the latest QR code on your PC.');
            return;
          }
          if (!res.ok) {
            lastErr = `HTTP ${res.status} from ${targetUrl}`;
            continue;
          }

          const body = (await res.json()) as PairApiResponse;
          if (body.status === 'approved' && body.token) {
            localStorage.setItem(AGENT_URL_STORAGE_KEY, targetUrl);
            localStorage.setItem(TOKEN_STORAGE_KEY, body.token);
            setAgentUrl(targetUrl);
            setAgentUrlInput(targetUrl);
            setToken(body.token);
            setPinInput('');
            setPairStatus('idle');
            setShowPairModal(false);
            return;
          }
          if (body.status === 'pending') {
            localStorage.setItem(AGENT_URL_STORAGE_KEY, targetUrl);
            setAgentUrl(targetUrl);
            setAgentUrlInput(targetUrl);
            setPendingRequestId(body.request_id);
            setPairStatus('pending');
            setPairMessage(`Waiting for approval on ${body.pc_name}...`);
            return;
          }
        } catch (err) {
          lastErr = err instanceof Error && err.message ? err.message : 'Network error';
        }
      }

      setPairStatus('error');
      setPairMessage(
        `Cannot reach ${candidates[0]} (${lastErr}). Check same Wi-Fi, DeskDockAgent running, and Firewall port 8420.`,
      );
    },
    [deviceName],
  );

  const handlePairUri = useCallback(
    (rawLink: string): boolean => {
      try {
        const parsed = new URL(rawLink.trim());
        const isDeepLink = parsed.protocol === 'deskdock:' && parsed.hostname === 'pair';
        const isWebBridge = (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hash);
        if (!isDeepLink && !isWebBridge) return false;

        const params = isDeepLink ? parsed.searchParams : new URLSearchParams(parsed.hash.slice(1));
        const pcUrl = params.get('url') || '';
        const alts = (params.get('alts') || '').split(',').map((s) => s.trim()).filter(Boolean);
        const pin = params.get('pin') || '';
        const pcName = params.get('pc') || 'your PC';
        if (!pcUrl || !pin) return false;

        setAgentUrlInput(pcUrl);
        setPinInput(pin);
        setShowPairModal(true);
        setConfirmPair({ pcName, pcUrl, alts, pin });
        return true;
      } catch {
        return false;
      }
    },
    [],
  );

  const handlePairSubmit = (withPin: boolean) => {
    const rawUrl = agentUrlInput || agentUrl || window.location.origin;
    void pairWithCredentials(rawUrl, withPin ? pinInput : undefined);
  };

  const handleTestConnection = async () => {
    const targetUrl = normalizeAgentUrl(agentUrlInput || agentUrl || window.location.origin);
    if (!targetUrl || (Capacitor.isNativePlatform() && targetUrl.includes('localhost'))) {
      setPairStatus('error');
      setPairMessage('Enter your PC Wi-Fi address first (e.g. 192.168.1.100:8420).');
      return;
    }
    setPairStatus('submitting');
    setPairMessage(`Testing ${targetUrl}...`);
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 4000);
      let res: Response;
      try {
        res = await fetch(`${targetUrl}/health`, { signal: controller.signal });
      } finally {
        window.clearTimeout(timer);
      }
      if (res.ok) {
        const data = (await res.json()) as { version?: string };
        setPairStatus('idle');
        setPairMessage(`Reachable! DeskDock Agent v${data.version ?? '0.2.0'} ready.`);
      } else {
        setPairStatus('error');
        setPairMessage(`PC responded with HTTP ${res.status}.`);
      }
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      setPairStatus('error');
      setPairMessage(`Cannot reach ${targetUrl}${detail}. Allow port 8420 in PC Firewall & check same Wi-Fi.`);
    }
  };

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    void CapApp.getLaunchUrl().then((launch) => {
      if (launch?.url) handlePairUri(launch.url);
    });

    const listenerPromise = CapApp.addListener('appUrlOpen', (event) => {
      if (event.url) handlePairUri(event.url);
    });

    return () => {
      void listenerPromise.then((handle) => handle.remove());
    };
  }, [handlePairUri]);

  useEffect(() => {
    if (!scanningQr) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let timerId: number | undefined;

    const startCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        timerId = window.setInterval(() => {
          const v = videoRef.current;
          const c = canvasRef.current;
          if (!v || !c || v.readyState < 2 || v.videoWidth === 0) return;
          c.width = v.videoWidth;
          c.height = v.videoHeight;
          const ctx = c.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(v, 0, 0, c.width, c.height);
          const img = ctx.getImageData(0, 0, c.width, c.height);
          const code = jsQR(img.data, img.width, img.height);
          if (code?.data && handlePairUri(code.data)) {
            setScanningQr(false);
          }
        }, 180);
      } catch {
        if (!cancelled) {
          setScanningQr(false);
          setPairStatus('error');
          setPairMessage('Camera permission denied or unavailable. Enter PC address & PIN manually.');
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearInterval(timerId);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [scanningQr, handlePairUri]);

  const handleUnpairLocal = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken('');
    setPendingRequestId(null);
    setPairStatus('idle');
    setPairMessage('');
  };

  const rawPages = [...layout.pages];
  if (!rawPages.some((p) => p.id === 'page_apps')) {
    const fallbackAppsPage = DEFAULT_PHONE_LAYOUT.pages.find((p) => p.id === 'page_apps');
    if (fallbackAppsPage) rawPages.push(fallbackAppsPage);
  }
  const pages = rawPages.sort((a, b) => a.order - b.order);
  const currentPage = pages.find((p) => p.id === activePageId) ?? pages[0];
  const connected = connectionState === 'connected';
  const regularShortcuts = shortcuts.filter((s) => s.type !== 'app');
  const userApps = shortcuts.filter((s) => s.type === 'app');

  function renderScreen() {
    switch (currentPage?.id) {
      case 'page_system':
        return <SystemScreen stats={stats} />;
      case 'page_shortcuts':
        return (
          <ShortcutsScreen
            shortcuts={regularShortcuts}
            pressedStates={pressedStates}
            onAction={handleAction}
          />
        );
      case 'page_ai':
        return (
          <AiScreen
            usage={aiUsage}
            permissions={aiPermissions}
            onDecision={handlePermissionDecision}
          />
        );
      case 'page_apps':
        return (
          <AppsScreen
            apps={userApps}
            pressedStates={pressedStates}
            onAction={handleAction}
          />
        );
      case 'page_home':
      default:
        return (
          <HomeScreen
            activity={activity}
            clockFormat={layout.settings.clock_format}
            connected={connected}
          />
        );
    }
  }

  return (
    <>
      <PhoneShell
        pages={pages}
        activePageId={currentPage?.id ?? ''}
        onSelectPage={setActivePageId}
        connectionState={connectionState}
        clockFormat={layout.settings.clock_format}
        onOpenConnectionSettings={() => {
          setPairMessage('');
          setAgentUrlInput(agentUrl || (Capacitor.isNativePlatform() ? '' : window.location.origin));
          setPairStatus(pendingRequestId ? 'pending' : 'idle');
          setShowPairModal(true);
        }}
      >
        {renderScreen()}
      </PhoneShell>

      {showPairModal && (
        <div className="dd-modal-overlay" role="presentation" onClick={() => setShowPairModal(false)}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
            <GlassModal className="dd-connect-modal">
              <div className="dd-card-header">
                <h2 className="dd-headline-md">Pair with PC</h2>
                <span className="dd-label-sm dd-accent">
                  {connected ? 'PAIRED' : pairStatus === 'pending' ? 'WAITING' : 'PIN / APPROVAL'}
                </span>
              </div>

              <div className="dd-connect-grid">
                <div className="dd-stack-xs">
                  <span className="dd-label-sm dd-muted">PC ADDRESS (WIFI OR QR LINK)</span>
                  <div className="dd-row-sm">
                    <input
                      type="text"
                      value={agentUrlInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (
                          (val.trim().startsWith('deskdock://pair') || val.trim().includes('#url=')) &&
                          handlePairUri(val)
                        ) {
                          return;
                        }
                        setAgentUrlInput(val);
                      }}
                      placeholder="192.168.1.100:8420"
                      className="dd-glass-input dd-connect-input dd-tabular-nums"
                      style={{ flex: 1, minWidth: 0 }}
                    />
                    <button
                      type="button"
                      disabled={pairStatus === 'submitting'}
                      className="dd-glass-control dd-touch-btn"
                      style={{ padding: '0 12px', flexShrink: 0 }}
                      onClick={() => void handleTestConnection()}
                    >
                      <span className="dd-label-sm">Test</span>
                    </button>
                  </div>
                </div>
                <div className="dd-stack-xs">
                  <span className="dd-label-sm dd-muted">DEVICE NAME</span>
                  <input
                    type="text"
                    value={deviceName}
                    onChange={(e) => setDeviceName(e.target.value)}
                    placeholder="Android Phone"
                    className="dd-glass-input dd-connect-input"
                  />
                </div>
              </div>

              <div className="dd-stack-xs">
                <span className="dd-label-sm dd-muted">6-DIGIT PAIRING PIN</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={7}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="482 910"
                  className="dd-glass-input dd-connect-input dd-tabular-nums"
                />
              </div>

              {pairMessage && (
                <p
                  className="dd-body-md"
                  style={{
                    color: pairStatus === 'error' ? 'var(--color-warning-red)' : 'var(--color-accent)',
                  }}
                >
                  {pairMessage}
                </p>
              )}

              {scanningQr && (
                <div className="dd-stack-xs" style={{ alignItems: 'center' }}>
                  <video
                    ref={videoRef}
                    muted
                    playsInline
                    style={{
                      width: '100%',
                      maxHeight: 160,
                      borderRadius: 'var(--radius-control)',
                      objectFit: 'cover',
                      border: 'var(--border-width) solid var(--color-border-strong)',
                    }}
                  />
                  <canvas ref={canvasRef} style={{ display: 'none' }} />
                </div>
              )}

              <div className="dd-row-md">
                <button
                  type="button"
                  className="dd-glass-control dd-touch-btn"
                  onClick={() => setScanningQr((prev) => !prev)}
                >
                  <span className="dd-label-lg">{scanningQr ? 'Close QR' : 'Scan QR'}</span>
                </button>
                <button
                  type="button"
                  disabled={pairStatus === 'submitting' || pairStatus === 'pending'}
                  className="dd-glass-control dd-touch-btn"
                  onClick={() => handlePairSubmit(false)}
                >
                  <span className="dd-label-lg">Ask PC</span>
                </button>
                <button
                  type="button"
                  disabled={pairStatus === 'submitting'}
                  className="dd-glass-accent-button dd-touch-btn"
                  style={{ flex: 1 }}
                  onClick={() => handlePairSubmit(true)}
                >
                  <span className="dd-label-lg">Pair with PIN</span>
                </button>
              </div>

              {token && (
                <button
                  type="button"
                  className="dd-glass-danger-button dd-touch-btn"
                  onClick={handleUnpairLocal}
                >
                  <span className="dd-label-lg">Forget this PC token</span>
                </button>
              )}
            </GlassModal>
          </div>
        </div>
      )}

      {confirmPair && (
        <div className="dd-modal-overlay" role="presentation" onClick={() => setConfirmPair(null)}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
            <GlassModal className="dd-connect-modal" style={{ maxWidth: 460 }}>
              <div className="dd-card-header">
                <h2 className="dd-headline-md">Pair with a computer?</h2>
                <span className="dd-label-sm dd-accent">CONFIRM</span>
              </div>
              <p className="dd-body-md">
                <strong>&ldquo;{confirmPair.pcName}&rdquo;</strong> at{' '}
                <strong className="dd-tabular-nums">{confirmPair.pcUrl}</strong>
              </p>
              <p className="dd-body-md dd-muted">
                Check that the computer&apos;s pairing window shows the PIN{' '}
                <strong className="dd-accent dd-tabular-nums">
                  {confirmPair.pin.length === 6
                    ? `${confirmPair.pin.slice(0, 3)} ${confirmPair.pin.slice(3)}`
                    : confirmPair.pin}
                </strong>
                . Continue only if you started pairing on that computer.
              </p>
              <div className="dd-row-md">
                <button
                  type="button"
                  className="dd-glass-control dd-touch-btn"
                  onClick={() => setConfirmPair(null)}
                >
                  <span className="dd-label-lg">Cancel</span>
                </button>
                <button
                  type="button"
                  className="dd-glass-accent-button dd-touch-btn"
                  style={{ flex: 1 }}
                  onClick={() => {
                    const target = confirmPair;
                    setConfirmPair(null);
                    void pairWithCredentials(target.pcUrl, target.pin, target.alts);
                  }}
                >
                  <span className="dd-label-lg">Pair</span>
                </button>
              </div>
            </GlassModal>
          </div>
        </div>
      )}
    </>
  );
}
