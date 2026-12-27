import { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import jsQR from 'jsqr';
import { CustomPageGrid, GlassModal, SlidingTabs } from '@shared/components';
import type {
  ActivityPayload,
  AiPermissionRequest,
  AiUsagePayload,
  BootstrapResponse,
  LayoutConfig,
  MediaPayload,
  PublicShortcut,
  StatsPayload,
  WorkspaceStatePayload,
} from '@shared/types';
import { applyThemeToDocument, DeskDockWsClient, type ConnectionState } from '@shared/wsClient';
import { DEFAULT_PHONE_LAYOUT, DEFAULT_PUBLIC_SHORTCUTS, EMPTY_AI_PERMISSIONS, EMPTY_AI_USAGE } from './defaultData';
import { initNativeShell } from './native';
import {
  computeCheckCode,
  discoverLocalPcs,
  generateDeviceKey,
  loadActivePcId,
  loadSavedPcs,
  pinnedHttpRequest,
  saveActivePcId,
  saveSavedPcs,
  type SavedPcProfile,
} from './nativeTransport';
import { PhoneShell } from './PhoneShell';
import { AiScreen } from './screens/AiScreen';
import { AppsScreen } from './screens/AppsScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ShortcutsScreen } from './screens/ShortcutsScreen';
import { SystemScreen } from './screens/SystemScreen';
import './phone.css';

const DEFAULT_PHONE_PORT = '8421';

interface PairApiResponse {
  request_id: string;
  status: 'pending' | 'approved' | 'denied' | 'expired';
  pc_name: string;
  device_id?: string | null;
  token?: string | null;
}

/** Normalize user-entered PC address like `192.168.1.100` or `192.168.1.100:8766` into `https://host:port` on Android. */
function normalizeAgentUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  const defaultScheme = Capacitor.isNativePlatform() ? 'https://' : `${window.location.protocol}//`;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `${defaultScheme}${trimmed}`;
  try {
    const u = new URL(withScheme);
    if (!u.port) {
      u.port = Capacitor.isNativePlatform() ? DEFAULT_PHONE_PORT : window.location.port || '8420';
    }
    return u.origin;
  } catch {
    return withScheme;
  }
}

function buildWsUrl(agentUrl: string, transport: 'usb' | 'wifi'): string {
  const base = agentUrl || window.location.origin;
  const u = new URL(base);
  const proto = u.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${u.host}/ws?transport=${transport}`;
}

export function PhoneApp() {
  const [layout, setLayout] = useState<LayoutConfig>(DEFAULT_PHONE_LAYOUT);
  const [activePageId, setActivePageId] = useState<string>(DEFAULT_PHONE_LAYOUT.pages[0].id);
  const [shortcuts, setShortcuts] = useState<PublicShortcut[]>(DEFAULT_PUBLIC_SHORTCUTS);
  const [stats, setStats] = useState<StatsPayload | null>(null);
  const [activity, setActivity] = useState<ActivityPayload | null>(null);
  const [pressedStates, setPressedStates] = useState<Record<string, boolean>>({});
  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');

  const [aiUsage, setAiUsage] = useState<AiUsagePayload>(EMPTY_AI_USAGE);
  const [aiPermissions, setAiPermissions] = useState<AiPermissionRequest[]>(EMPTY_AI_PERMISSIONS);
  const [media, setMedia] = useState<MediaPayload | null>(null);
  const [wsState, setWsState] = useState<WorkspaceStatePayload | null>(null);

  const [savedPcs, setSavedPcs] = useState<SavedPcProfile[]>([]);
  const [activePcId, setActivePcId] = useState<string | null>(null);
  const [profilesLoaded, setProfilesLoaded] = useState(false);

  const [showPairModal, setShowPairModal] = useState(false);
  const [pairModeTab, setPairModeTab] = useState<'qr' | 'manual'>('qr');
  const [agentUrlInput, setAgentUrlInput] = useState('');
  const [deviceName, setDeviceName] = useState('DeskDock Phone');
  const [pinInput, setPinInput] = useState('');
  const [pairStatus, setPairStatus] = useState<'idle' | 'submitting' | 'pending' | 'error'>('idle');
  const [pairMessage, setPairMessage] = useState('');
  const [pcNotFound, setPcNotFound] = useState(false);
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(null);
  const [pendingMeta, setPendingMeta] = useState<{
    baseUrl: string;
    altUrls: string[];
    deviceKey: string;
    certFingerprint: string;
    phonePort: number;
    pcName: string;
    connectionType: 'usb' | 'wifi';
  } | null>(null);
  const [scanningQr, setScanningQr] = useState(false);
  const [confirmPair, setConfirmPair] = useState<{
    pcName: string;
    pcUrl: string;
    alts: string[];
    pin: string;
    nonce: string;
    fp: string;
    checkCode: string;
    phonePort: number;
  } | null>(null);

  const clientRef = useRef<DeskDockWsClient | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const activePc = savedPcs.find((p) => p.id === activePcId) ?? savedPcs[0] ?? null;

  // Load encrypted saved PC profiles on startup
  useEffect(() => {
    void Promise.all([loadSavedPcs(), loadActivePcId()]).then(([pcs, activeId]) => {
      setSavedPcs(pcs);
      setActivePcId(activeId && pcs.some((p) => p.id === activeId) ? activeId : pcs[0]?.id ?? null);
      setProfilesLoaded(true);
    });
  }, []);

  // Auto-detect USB (adb reverse 127.0.0.1:8766) or mDNS PC when unpaired or opening Pair modal
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !profilesLoaded) return;
    if (!showPairModal && activePc) return;
    if (agentUrlInput.trim()) return;
    let cancelled = false;
    const probe = async () => {
      try {
        const usbRes = await pinnedHttpRequest('https://127.0.0.1:8421/health', { timeoutMs: 1200 });
        if (!cancelled && usbRes.ok) {
          setAgentUrlInput('https://127.0.0.1:8421');
          setPairMessage('USB PC detected (127.0.0.1:8421). Enter PIN or tap Ask PC.');
          return;
        }
      } catch {
        // Not connected over USB adb reverse yet; try mDNS when Pair modal is open.
      }
      if (!showPairModal || cancelled) return;
      const found = await discoverLocalPcs();
      if (!cancelled && found.length > 0) {
        const target = `https://${found[0].host}:${found[0].port || 8421}`;
        setAgentUrlInput(target);
        setPairMessage(`Found ${found[0].pcName} on Wi-Fi. Enter PIN or tap Ask PC.`);
      }
    };
    void probe();
    return () => {
      cancelled = true;
    };
  }, [profilesLoaded, activePc, showPairModal, agentUrlInput]);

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

  // Resolve USB (127.0.0.1:8766) -> saved Wi-Fi URLs -> mDNS discovery with pinned TLS check
  const resolveReachableEndpoint = useCallback(
    async (pc: SavedPcProfile): Promise<{ url: string; transport: 'usb' | 'wifi' } | null> => {
      if (!Capacitor.isNativePlatform()) {
        return { url: pc.lastUrl || window.location.origin, transport: 'wifi' };
      }

      const usbUrl = `https://127.0.0.1:${pc.phonePort || 8421}`;
      try {
        const res = await pinnedHttpRequest(`${usbUrl}/health`, {
          expectedFingerprint: pc.certFingerprint,
          timeoutMs: 1200,
        });
        if (res.ok) return { url: usbUrl, transport: 'usb' };
      } catch {
        // USB cable / adb reverse not connected; fall back to Wi-Fi.
      }

      const wifiCandidates = [pc.lastUrl, ...pc.altUrls].filter(
        (u, i, arr) => Boolean(u) && !u.includes('127.0.0.1') && arr.indexOf(u) === i,
      );
      for (const candidate of wifiCandidates) {
        try {
          const res = await pinnedHttpRequest(`${candidate}/health`, {
            expectedFingerprint: pc.certFingerprint,
            timeoutMs: 2500,
          });
          if (res.ok) return { url: candidate, transport: 'wifi' };
        } catch {
          // Try next alternate IP.
        }
      }

      // DHCP fallback: scan mDNS _deskdock._tcp. and accept only if pinned cert fingerprint matches!
      const discovered = await discoverLocalPcs();
      for (const item of discovered) {
        const url = `https://${item.host}:${item.port || pc.phonePort || 8421}`;
        try {
          const res = await pinnedHttpRequest(`${url}/health`, {
            expectedFingerprint: pc.certFingerprint,
            timeoutMs: 2500,
          });
          if (res.ok) {
            // Update saved lastUrl for next launch
            const updated = savedPcs.map((p) => (p.id === pc.id ? { ...p, lastUrl: url } : p));
            setSavedPcs(updated);
            void saveSavedPcs(updated);
            return { url, transport: 'wifi' };
          }
        } catch {
          // Mismatched fingerprint or unreachable host.
        }
      }
      return null;
    },
    [savedPcs],
  );

  // Connect to active paired PC (USB preferred, automatic Wi-Fi fallback)
  useEffect(() => {
    if (!profilesLoaded || !activePc) {
      setConnectionState('disconnected');
      return;
    }

    let cancelled = false;
    let client: DeskDockWsClient | null = null;
    let retryTimer: number | undefined;
    let backoffAttempt = 0;

    const connectToActivePc = async () => {
      if (cancelled) return;
      setConnectionState('connecting');
      setPcNotFound(false);

      const endpoint = await resolveReachableEndpoint(activePc);
      if (cancelled) return;

      if (!endpoint) {
        setConnectionState('disconnected');
        setPcNotFound(true);
        const delay = Math.min(10_000, 1500 * 2 ** Math.min(backoffAttempt, 3));
        backoffAttempt += 1;
        retryTimer = window.setTimeout(() => void connectToActivePc(), delay);
        return;
      }

      backoffAttempt = 0;
      setPcNotFound(false);

      try {
        const bootRes = await pinnedHttpRequest(`${endpoint.url}/api/bootstrap`, {
          headers: { Authorization: `Bearer ${activePc.deviceKey}` },
          expectedFingerprint: activePc.certFingerprint,
          timeoutMs: 4000,
        });
        if (bootRes.status === 401) {
          if (!cancelled) {
            setConnectionState('unauthorized');
            const remaining = savedPcs.filter((p) => p.id !== activePc.id);
            setSavedPcs(remaining);
            void saveSavedPcs(remaining);
            const nextId = remaining[0]?.id ?? null;
            setActivePcId(nextId);
            void saveActivePcId(nextId);
          }
          return;
        }
        if (bootRes.ok && !cancelled) {
          const boot = JSON.parse(bootRes.body) as BootstrapResponse;
          setLayout(boot.layout);
          setShortcuts(boot.shortcuts_public);
          applyThemeToDocument(boot.theme);
        }
      } catch {
        // WS loop will retry.
      }

      if (cancelled) return;

      client = new DeskDockWsClient(
        buildWsUrl(endpoint.url, endpoint.transport),
        activePc.deviceKey,
        {
          onStateChange: (state) => {
            if (cancelled) return;
            setConnectionState(state);
            if (state === 'connected') {
              client?.sendDeviceStatus({
                viewport: { width: window.innerWidth, height: window.innerHeight },
              });
            } else if (state === 'unauthorized') {
              const remaining = savedPcs.filter((p) => p.id !== activePc.id);
              setSavedPcs(remaining);
              void saveSavedPcs(remaining);
              const nextId = remaining[0]?.id ?? null;
              setActivePcId(nextId);
              void saveActivePcId(nextId);
            } else if (state === 'disconnected' && !cancelled && endpoint.transport === 'usb') {
              // USB cable dropped — immediately re-resolve to fall back to Wi-Fi!
              client?.disconnect();
              void connectToActivePc();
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
            if (!cancelled) setAiUsage(nextUsage);
          },
          onMedia: (nextMedia) => {
            if (!cancelled) setMedia(nextMedia);
          },
          onWorkspaceState: (nextState) => {
            if (!cancelled) setWsState(nextState);
          },
          onAiPermissionRequest: (req) => {
            if (!cancelled) setAiPermissions((prev) => [req, ...prev]);
          },
          onAiPermissionResolved: ({ request_id, decision }) => {
            if (!cancelled) {
              setAiPermissions((prev) =>
                prev.map((p) => (p.request_id === request_id ? { ...p, decision } : p)),
              );
            }
          },
        },
        activePc.certFingerprint,
      );

      clientRef.current = client;
      client.connect();
    };

    void connectToActivePc();

    return () => {
      cancelled = true;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      client?.disconnect();
      clientRef.current = null;
    };
  }, [profilesLoaded, activePc?.id, activePc?.deviceKey]);

  // Poll pending approval when phone pairs without a PIN ("Ask PC")
  useEffect(() => {
    if (pairStatus !== 'pending' || !pendingRequestId || !pendingMeta) return;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const res = await pinnedHttpRequest(
          `${pendingMeta.baseUrl}/api/pair/status/${encodeURIComponent(pendingRequestId)}`,
          { expectedFingerprint: pendingMeta.certFingerprint, timeoutMs: 3500 },
        );
        if (!res.ok || cancelled) return;
        const body = JSON.parse(res.body) as PairApiResponse;
        if (body.status === 'approved' && body.device_id) {
          const profile: SavedPcProfile = {
            id: pendingMeta.certFingerprint || body.device_id,
            pcName: body.pc_name || pendingMeta.pcName,
            deviceId: body.device_id,
            deviceKey: pendingMeta.deviceKey,
            certFingerprint: pendingMeta.certFingerprint,
            phonePort: pendingMeta.phonePort,
            lastUrl: pendingMeta.baseUrl,
            altUrls: pendingMeta.altUrls,
          };
          const nextPcs = [...savedPcs.filter((p) => p.id !== profile.id), profile];
          setSavedPcs(nextPcs);
          setActivePcId(profile.id);
          await saveSavedPcs(nextPcs);
          await saveActivePcId(profile.id);
          setPendingRequestId(null);
          setPendingMeta(null);
          setPairStatus('idle');
          setPairMessage('');
          setShowPairModal(false);
        } else if (body.status === 'denied' || body.status === 'expired') {
          setPendingRequestId(null);
          setPendingMeta(null);
          setPairStatus('error');
          setPairMessage(body.status === 'denied' ? 'Pairing request was denied on PC.' : 'Pairing request expired.');
        }
      } catch {
        // Keep polling softly.
      }
    }, 1500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pairStatus, pendingRequestId, pendingMeta, savedPcs]);

  const handleAction = useCallback((actionId: string) => {
    clientRef.current?.sendAction(actionId);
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
    async (
      rawUrl: string,
      opts: { pin?: string; nonce?: string; fp?: string; phonePort?: number; pcName?: string; altUrls?: string[] } = {},
    ) => {
      const candidates = [rawUrl, ...(opts.altUrls ?? [])]
        .map(normalizeAgentUrl)
        .filter((u, idx, arr) => Boolean(u) && arr.indexOf(u) === idx);

      if (candidates.length === 0) {
        setPairStatus('error');
        setPairMessage('Enter your PC Wi-Fi address (e.g. 192.168.1.100:8421) or 127.0.0.1:8421 for USB.');
        return;
      }

      if (opts.pin && !opts.nonce) {
        const cleaned = opts.pin.replace(/\D/g, '');
        if (cleaned.length !== 6) {
          setPairStatus('error');
          setPairMessage('Enter the 6-digit PIN shown on your PC.');
          return;
        }
      }

      const generatedKey = generateDeviceKey();
      let lastErr = '';

      for (const targetUrl of candidates) {
        setPairStatus('submitting');
        setPairMessage(`Connecting to ${targetUrl}...`);
        setAgentUrlInput(targetUrl);

        try {
          let certFp = opts.fp || '';
          let detectedPort = opts.phonePort || 8421;
          if (!certFp) {
            const hRes = await pinnedHttpRequest(`${targetUrl}/health`, { timeoutMs: 4000 });
            if (hRes.ok) {
              const hData = JSON.parse(hRes.body) as { cert_fingerprint?: string; phone_port?: number };
              certFp = hRes.certFingerprint || hData.cert_fingerprint || '';
              if (hData.phone_port) detectedPort = hData.phone_port;
            }
          }

          const isUsb = targetUrl.includes('127.0.0.1') || targetUrl.includes('localhost');
          const payload: Record<string, unknown> = {
            device_name: deviceName.trim() || 'DeskDock Phone',
            model: Capacitor.isNativePlatform() ? 'Android' : 'Browser',
            device_key: generatedKey,
            connection_type: isUsb && Capacitor.isNativePlatform() ? 'usb' : 'wifi',
          };
          if (opts.nonce) payload.qr_nonce = opts.nonce;
          else if (opts.pin) payload.pin = opts.pin.replace(/\D/g, '');

          const res = await pinnedHttpRequest(`${targetUrl}/api/pair/request`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            expectedFingerprint: certFp,
            timeoutMs: 5000,
          });

          if (res.status === 429) {
            setPairStatus('error');
            setPairMessage('Too many attempts. Wait 1 minute and try again.');
            return;
          }
          if (res.status === 403) {
            setPairStatus('error');
            setPairMessage('Invalid or expired pairing PIN/QR secret (2-min limit).');
            return;
          }
          if (!res.ok) {
            lastErr = `HTTP ${res.status} from ${targetUrl}`;
            continue;
          }

          const body = JSON.parse(res.body) as PairApiResponse;
          const finalFp = res.certFingerprint || certFp;
          if (body.status === 'approved' && body.device_id) {
            const profile: SavedPcProfile = {
              id: finalFp || body.device_id,
              pcName: body.pc_name || opts.pcName || 'DeskDock PC',
              deviceId: body.device_id,
              deviceKey: body.token || generatedKey,
              certFingerprint: finalFp,
              phonePort: detectedPort,
              lastUrl: targetUrl,
              altUrls: candidates.filter((u) => u !== targetUrl),
            };
            const nextPcs = [...savedPcs.filter((p) => p.id !== profile.id), profile];
            setSavedPcs(nextPcs);
            setActivePcId(profile.id);
            await saveSavedPcs(nextPcs);
            await saveActivePcId(profile.id);
            setPinInput('');
            setPairStatus('idle');
            setPairMessage('');
            setShowPairModal(false);
            return;
          }

          if (body.status === 'pending') {
            setPendingMeta({
              baseUrl: targetUrl,
              altUrls: candidates.filter((u) => u !== targetUrl),
              deviceKey: generatedKey,
              certFingerprint: finalFp,
              phonePort: detectedPort,
              pcName: body.pc_name || opts.pcName || 'DeskDock PC',
              connectionType: isUsb && Capacitor.isNativePlatform() ? 'usb' : 'wifi',
            });
            setPendingRequestId(body.request_id);
            setPairStatus('pending');
            setPairMessage(`Waiting for approval on ${body.pc_name}...`);
            return;
          }
        } catch (err) {
          lastErr = err instanceof Error && err.message ? err.message : 'TLS or network error';
        }
      }

      setPairStatus('error');
      setPairMessage(
        `Cannot reach ${candidates[0]} (${lastErr}). Check same Wi-Fi, DeskDockAgent running, and Firewall port ${opts.phonePort ?? 8421}.`,
      );
    },
    [deviceName, savedPcs],
  );

  const handlePairUri = useCallback(
    (rawLink: string): boolean => {
      try {
        const trimmed = rawLink.trim();
        let params: URLSearchParams | null = null;

        // Robust custom-scheme parsing (some Android WebViews fail `new URL('deskdock://pair?...')`)
        if (/^deskdock:\/\/pair(\?|$)/i.test(trimmed)) {
          const qIdx = trimmed.indexOf('?');
          params = new URLSearchParams(qIdx >= 0 ? trimmed.slice(qIdx + 1) : '');
        } else {
          const parsed = new URL(trimmed);
          const isWebBridge = (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hash);
          if (!isWebBridge) return false;
          params = new URLSearchParams(parsed.hash.slice(1));
        }

        const pcUrl = params.get('url') || '';
        const alts = (params.get('alts') || '').split(',').map((s) => s.trim()).filter(Boolean);
        const pin = params.get('pin') || '';
        const nonce = params.get('nonce') || '';
        const fp = params.get('fp') || '';
        const ccParam = params.get('cc') || '';
        let port = Number(params.get('port') || 0) || 0;
        if (!port && pcUrl) {
          try {
            port = Number(new URL(pcUrl).port) || 8421;
          } catch {
            port = 8421;
          }
        }
        const pcName = params.get('pc') || 'your PC';
        if (!pcUrl || (!pin && !nonce)) return false;

        setAgentUrlInput(pcUrl);
        if (pin) setPinInput(pin);
        setShowPairModal(true);
        setPairStatus('idle');
        setPairMessage('');

        void computeCheckCode(nonce, fp).then((computedCc) => {
          setConfirmPair({
            pcName,
            pcUrl,
            alts,
            pin,
            nonce,
            fp,
            checkCode: ccParam || computedCc || (pin.length === 6 ? `${pin.slice(0, 3)} ${pin.slice(3)}` : pin),
            phonePort: port || 8421,
          });
        });
        return true;
      } catch {
        return false;
      }
    },
    [],
  );

  const handlePairSubmit = (withPin: boolean) => {
    const rawUrl = agentUrlInput || activePc?.lastUrl || window.location.origin;
    void pairWithCredentials(rawUrl, withPin ? { pin: pinInput } : {});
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
        // Request HD video for crisp QR module resolution on Android cameras
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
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
        setPairStatus('idle');
        setPairMessage('Hold steady over the QR code on your PC screen…');

        // Use willReadFrequently for fast GPU->CPU reads with zero UI stutter
        const maxScanW = 960;
        timerId = window.setInterval(() => {
          const v = videoRef.current;
          const c = canvasRef.current;
          if (!v || !c || v.readyState < 2 || v.videoWidth === 0) return;
          const scale = Math.min(1, maxScanW / v.videoWidth);
          c.width = Math.max(1, Math.round(v.videoWidth * scale));
          c.height = Math.max(1, Math.round(v.videoHeight * scale));
          const ctx = c.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(v, 0, 0, c.width, c.height);
          const img = ctx.getImageData(0, 0, c.width, c.height);
          const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
          if (code?.data && handlePairUri(code.data)) {
            setScanningQr(false);
          }
        }, 120);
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

  const handleRemoveSavedPc = async (pcId: string) => {
    const remaining = savedPcs.filter((p) => p.id !== pcId);
    setSavedPcs(remaining);
    await saveSavedPcs(remaining);
    if (activePcId === pcId) {
      const nextId = remaining[0]?.id ?? null;
      setActivePcId(nextId);
      await saveActivePcId(nextId);
    }
  };

  const handleSwitchPc = async (pcId: string) => {
    setActivePcId(pcId);
    await saveActivePcId(pcId);
    setShowPairModal(false);
  };

  const rawPages = [...layout.pages];
  if (!rawPages.some((p) => p.id === 'page_apps')) {
    const fallbackAppsPage = DEFAULT_PHONE_LAYOUT.pages.find((p) => p.id === 'page_apps');
    if (fallbackAppsPage) rawPages.push(fallbackAppsPage);
  }
  const pages = rawPages.filter((p) => !p.hidden).sort((a, b) => a.order - b.order);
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
        return (
          <HomeScreen
            activity={activity}
            clockFormat={layout.settings.clock_format}
            petStyle={layout.settings.pet_style}
            showStateStrip={layout.settings.show_pet_state_strip ?? true}
            connected={connected}
          />
        );
      default:
        return currentPage ? (
          <CustomPageGrid
            page={currentPage}
            stats={stats}
            activity={activity}
            shortcuts={regularShortcuts}
            pressedStates={pressedStates}
            aiUsage={aiUsage}
            aiPermissions={aiPermissions}
            media={media}
            wsState={wsState}
            clockFormat={layout.settings.clock_format}
            petStyle={layout.settings.pet_style}
            connected={connected}
            onAction={handleAction}
            onVolumeChange={(v) => clientRef.current?.sendRaw('media_volume', { volume_pct: v })}
            onSendWs={(type, payload) => clientRef.current?.sendRaw(type, payload)}
            onPermissionDecision={handlePermissionDecision}
          />
        ) : (
          <HomeScreen
            activity={activity}
            clockFormat={layout.settings.clock_format}
            petStyle={layout.settings.pet_style}
            showStateStrip={layout.settings.show_pet_state_strip ?? true}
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
          setAgentUrlInput(activePc?.lastUrl || (Capacitor.isNativePlatform() ? '' : window.location.origin));
          setPairStatus(pendingRequestId ? 'pending' : 'idle');
          setShowPairModal(true);
        }}
      >
        {pcNotFound && activePc && (
          <div
            className="dd-glass-strip dd-card-header"
            style={{ padding: '8px 14px', marginBottom: 'var(--space-gutter-sm)', flexShrink: 0 }}
          >
            <span className="dd-body-md" style={{ color: 'var(--color-accent-amber)' }}>
              PC not found ({activePc.pcName}). Check Wi-Fi or plug in USB.
            </span>
            <button
              type="button"
              className="dd-glass-control dd-compact-btn"
              style={{ height: 30, padding: '0 10px' }}
              onClick={() => {
                setAgentUrlInput(activePc.lastUrl);
                setShowPairModal(true);
              }}
            >
              <span className="dd-label-sm">Manual Address</span>
            </button>
          </div>
        )}
        {renderScreen()}
      </PhoneShell>

      {showPairModal && (
        <div className="dd-modal-overlay" role="presentation" onClick={() => setShowPairModal(false)}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
            <GlassModal className="dd-connect-modal">
              <div className="dd-card-header">
                <h2 className="dd-headline-md">Pair with PC</h2>
                <span className="dd-label-sm dd-accent">
                  {connected ? 'PAIRED (TLS)' : pairStatus === 'pending' ? 'WAITING' : 'QR / PIN / USB'}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <SlidingTabs
                  tabs={[
                    { value: 'qr' as const, label: 'QR / Auto' },
                    { value: 'manual' as const, label: 'Manual PIN' },
                  ]}
                  value={pairModeTab}
                  onChange={setPairModeTab}
                />
              </div>

              {savedPcs.length > 0 && (
                <div className="dd-stack-xs">
                  <span className="dd-label-sm dd-muted">SAVED PCS ({savedPcs.length})</span>
                  <div className="dd-row-sm" style={{ flexWrap: 'wrap' }}>
                    {savedPcs.map((pc) => (
                      <div key={pc.id} className="dd-row-sm">
                        <button
                          type="button"
                          className={`dd-compact-btn ${pc.id === activePc?.id ? 'dd-glass-pill-active' : 'dd-glass-control'}`}
                          style={{ height: 32, padding: '0 10px' }}
                          onClick={() => void handleSwitchPc(pc.id)}
                        >
                          <span className="dd-label-sm">{pc.pcName}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Forget ${pc.pcName}`}
                          className="dd-glass-danger-button dd-compact-btn"
                          style={{ height: 32, padding: '0 8px' }}
                          onClick={() => void handleRemoveSavedPc(pc.id)}
                        >
                          <span className="dd-label-sm">×</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {pairModeTab === 'manual' ? (
                <>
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
                          placeholder="192.168.1.100:8421"
                          className="dd-glass-input dd-connect-input dd-tabular-nums"
                          style={{ flex: 1, minWidth: 0 }}
                        />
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
                </>
              ) : (
                <div className="dd-stack-xs">
                  <span className="dd-label-sm dd-muted">PASTE QR LINK OR AUTO-DETECTED PC</span>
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
                    placeholder="Scan QR or auto-detected address..."
                    className="dd-glass-input dd-connect-input dd-tabular-nums"
                  />
                </div>
              )}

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
                <div className="dd-stack-xs" style={{ alignItems: 'center', position: 'relative' }}>
                  <div style={{ position: 'relative', width: '100%', maxHeight: 190, overflow: 'hidden', borderRadius: 'var(--radius-control)', border: '1px solid rgba(255,255,255,0.22)' }}>
                    <video
                      ref={videoRef}
                      muted
                      playsInline
                      style={{
                        width: '100%',
                        height: 190,
                        display: 'block',
                        objectFit: 'cover',
                        backgroundColor: '#000',
                      }}
                    />
                    <div
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'grid',
                        placeItems: 'center',
                        pointerEvents: 'none',
                      }}
                    >
                      <div
                        style={{
                          width: 140,
                          height: 140,
                          borderRadius: 14,
                          border: '2px solid var(--color-accent)',
                          boxShadow: '0 0 0 999px rgba(0, 0, 0, 0.36)',
                        }}
                      />
                    </div>
                  </div>
                  <canvas ref={canvasRef} style={{ display: 'none' }} />
                </div>
              )}

              <div className="dd-row-md">
                <button
                  type="button"
                  className="dd-glass-accent-button dd-touch-btn"
                  style={pairModeTab === 'qr' ? { flex: 1 } : undefined}
                  onClick={() => setScanningQr((prev) => !prev)}
                >
                  <span className="dd-label-lg">{scanningQr ? 'Close QR' : 'Scan QR'}</span>
                </button>
                <button
                  type="button"
                  disabled={pairStatus === 'submitting' || pairStatus === 'pending'}
                  className="dd-glass-accent-button dd-touch-btn"
                  onClick={() => handlePairSubmit(false)}
                >
                  <span className="dd-label-lg">Ask PC</span>
                </button>
                {pairModeTab === 'manual' && (
                  <button
                    type="button"
                    disabled={pairStatus === 'submitting'}
                    className="dd-glass-accent-button dd-touch-btn"
                    style={{ flex: 1 }}
                    onClick={() => handlePairSubmit(true)}
                  >
                    <span className="dd-label-lg">Pair with PIN</span>
                  </button>
                )}
              </div>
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
                <span className="dd-label-sm dd-accent">TLS PINNED</span>
              </div>
              <p className="dd-body-md">
                <strong>&ldquo;{confirmPair.pcName}&rdquo;</strong> at{' '}
                <strong className="dd-tabular-nums">{confirmPair.pcUrl}</strong>
              </p>
              <p className="dd-body-md dd-muted">
                Confirm the check code matches your PC Control Panel:{' '}
                <strong className="dd-accent dd-tabular-nums">{confirmPair.checkCode}</strong>
              </p>
              <div className="dd-row-md">
                <button
                  type="button"
                  className="dd-glass-accent-button dd-touch-btn"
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
                    void pairWithCredentials(target.pcUrl, {
                      pin: target.pin,
                      nonce: target.nonce,
                      fp: target.fp,
                      phonePort: target.phonePort,
                      pcName: target.pcName,
                      altUrls: target.alts,
                    });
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
