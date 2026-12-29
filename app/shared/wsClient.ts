import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { DeskDockTransport } from '../phone/nativeTransport';
import type {
  ActionResultPayload,
  ActivityPayload,
  AiPermissionRequest,
  AiUsagePayload,
  DeviceStatusPayload,
  ErrorPayload,
  LayoutConfig,
  MediaPayload,
  StatsPayload,
  ThemeConfig,
  WorkspaceStatePayload,
  WsEnvelope,
} from './types';

export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'unauthorized';

export interface DeskDockWsHandlers {
  onStateChange?: (state: ConnectionState) => void;
  onLayout?: (layout: LayoutConfig) => void;
  onTheme?: (theme: ThemeConfig) => void;
  onStats?: (stats: StatsPayload) => void;
  onActivity?: (activity: ActivityPayload) => void;
  onActionResult?: (result: ActionResultPayload) => void;
  onAiUsage?: (usage: AiUsagePayload) => void;
  onMedia?: (media: MediaPayload) => void;
  onWorkspaceState?: (wsState: WorkspaceStatePayload) => void;
  onAiPermissionRequest?: (req: AiPermissionRequest) => void;
  onAiPermissionResolved?: (payload: { request_id: string; decision: 'allow' | 'deny' | 'expired' | 'auto_denied' }) => void;
  onError?: (err: ErrorPayload) => void;
}

const ACCENT_VAR_MAP: Record<ThemeConfig['accent_token'], { fg: string; on: string; rgb: string }> = {
  'accent-amber': { fg: 'var(--color-accent-amber)', on: 'var(--color-on-amber)', rgb: '245, 158, 11' },
  'accent-teal': { fg: 'var(--color-accent-teal)', on: 'var(--color-on-teal)', rgb: '96, 165, 250' },
  'accent-emerald': { fg: 'var(--color-accent-emerald)', on: 'var(--color-on-emerald)', rgb: '52, 211, 153' },
  'accent-cyan': { fg: 'var(--color-accent-cyan)', on: 'var(--color-on-cyan)', rgb: '34, 211, 238' },
  'accent-violet': { fg: 'var(--color-accent-violet)', on: 'var(--color-on-violet)', rgb: '167, 139, 250' },
  'accent-rose': { fg: 'var(--color-accent-rose)', on: 'var(--color-on-rose)', rgb: '244, 114, 182' },
  'accent-lime': { fg: 'var(--color-accent-lime)', on: 'var(--color-on-lime)', rgb: '163, 230, 53' },
  'accent-orange': { fg: 'var(--color-accent-orange)', on: 'var(--color-on-orange)', rgb: '251, 146, 60' },
  'on-surface': { fg: 'var(--color-on-surface)', on: 'var(--color-charcoal-bg)', rgb: '244, 244, 246' },
  'warning-red': { fg: 'var(--color-warning-red)', on: 'var(--color-on-warning-red)', rgb: '251, 113, 133' },
};

const LIQUID_FILTER_ID = 'dd-dark-liquid-refract';
let liquidFilterMounted = false;

/**
 * Inject ONE shared Snell's-law squircle displacement filter for the optional dark
 * Liquid Glass mode (`data-ui-style="liquid-glass"`). Runs once on demand — zero per-card canvas cost.
 */
/**
 * Mount the optical SVG displacement filter used by Liquid Glass mode.
 * Returns `true` if newly injected (callers snapshotting the viewport can wait
 * a frame so the data URL map is decoded before capture).
 */
export function ensureDarkLiquidGlassFilter(): boolean {
  if (liquidFilterMounted || typeof document === 'undefined') return false;
  if (document.getElementById(LIQUID_FILTER_ID)) {
    liquidFilterMounted = true;
    return false;
  }
  try {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    const img = ctx.createImageData(size, size);
    const half = size / 2;
    const r = 26;
    const bevel = 18;
    for (let y = 0; y < size; y += 1) {
      const py = y - half + 0.5;
      for (let x = 0; x < size; x += 1) {
        const px = x - half + 0.5;
        const qx = Math.abs(px) - half + r;
        const qy = Math.abs(py) - half + r;
        const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
        const inside = Math.min(Math.max(qx, qy), 0);
        const dist = inside + outside - r;
        const i = (y * size + x) << 2;
        if (dist >= 0 || dist < -bevel) {
          img.data[i] = 128;
          img.data[i + 1] = 128;
          img.data[i + 2] = 128;
          img.data[i + 3] = 255;
          continue;
        }
        // Smooth optical edge curve toward outer rim
        const t = 1 - -dist / bevel;
        const mag = Math.sin(t * Math.PI * 0.5) * t;
        const gx = qx > 0 ? Math.sign(px) * qx : (Math.abs(px) > Math.abs(py) ? Math.sign(px) : 0);
        const gy = qy > 0 ? Math.sign(py) * qy : (Math.abs(py) >= Math.abs(px) ? Math.sign(py) : 0);
        const len = Math.hypot(gx, gy) || 1;
        const dx = (gx / len) * mag;
        const dy = (gy / len) * mag;
        img.data[i] = Math.max(0, Math.min(255, Math.round(128 + dx * 112)));
        img.data[i + 1] = Math.max(0, Math.min(255, Math.round(128 + dy * 112)));
        img.data[i + 2] = 128;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const dataUrl = canvas.toDataURL('image/png');
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;width:0;height:0;overflow:hidden;pointer-events:none;z-index:-1;';
    host.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute;width:0;height:0"><filter id="${LIQUID_FILTER_ID}" color-interpolation-filters="sRGB" x="-6%" y="-6%" width="112%" height="112%"><feImage href="${dataUrl}" x="0" y="0" width="100%" height="100%" result="map" preserveAspectRatio="none"/><feDisplacementMap in="SourceGraphic" in2="map" scale="26" xChannelSelector="R" yChannelSelector="G" result="dispR"/><feColorMatrix in="dispR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="red"/><feDisplacementMap in="SourceGraphic" in2="map" scale="20" xChannelSelector="R" yChannelSelector="G" result="dispG"/><feColorMatrix in="dispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="green"/><feDisplacementMap in="SourceGraphic" in2="map" scale="14" xChannelSelector="R" yChannelSelector="G" result="dispB"/><feColorMatrix in="dispB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="blue"/><feBlend in="red" in2="green" mode="screen" result="rg"/><feBlend in="rg" in2="blue" mode="screen" result="rgb"/><feGaussianBlur in="rgb" stdDeviation="0.45"/></filter></svg>`;
    document.body.appendChild(host);
    liquidFilterMounted = true;
    return true;
  } catch {
    // Graceful fallback to CSS frosted refraction.
    return false;
  }
}

/** Apply a ThemeConfig live to CSS custom properties on `document.documentElement`. */
export function applyThemeToDocument(theme: ThemeConfig, target: HTMLElement = document.documentElement): void {
  const uiStyle = theme.ui_style === 'liquid-glass' ? 'liquid-glass' : 'obsidian';
  target.setAttribute('data-theme-preset', theme.preset);
  target.setAttribute('data-glass-fallback', theme.glass_fallback ? 'true' : 'false');
  target.setAttribute('data-ui-style', uiStyle);
  target.setAttribute('data-oled-protection', theme.oled_protection === false ? 'false' : 'true');
  target.setAttribute('data-oled-dim-min', String(theme.oled_dim_minutes ?? 5));

  const accent = ACCENT_VAR_MAP[theme.accent_token] ?? ACCENT_VAR_MAP['accent-amber'];
  target.style.setProperty('--color-accent', accent.fg);
  target.style.setProperty('--color-on-accent', accent.on);
  target.style.setProperty('--color-teal-rgb', accent.rgb);
  target.style.setProperty('--glass-blur', `${theme.glass_blur_px}px`);
  target.style.setProperty('--glass-opacity', `${theme.glass_opacity}`);
  target.style.setProperty('--glass-border-highlight', `${theme.glass_border_highlight}`);
  target.style.setProperty('--radius-panel', `${theme.corner_radius_px}px`);
}

let msgCounter = 0;

function nextMsgId(): string {
  msgCounter += 1;
  return `cli_${Date.now()}_${msgCounter}`;
}

/**
 * Reconnecting WebSocket client for DeskDock phones and live previews.
 * Sends `action_id` only — never raw commands or paths.
 */
export class DeskDockWsClient {
  private ws: WebSocket | null = null;
  private nativeListeners: PluginListenerHandle[] = [];
  private url: string;
  private token: string;
  private expectedFingerprint: string;
  private handlers: DeskDockWsHandlers;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private attempt = 0;
  private closedManually = false;

  constructor(url: string, token: string, handlers: DeskDockWsHandlers, expectedFingerprint = '') {
    this.url = url;
    this.token = token;
    this.expectedFingerprint = expectedFingerprint;
    this.handlers = handlers;
  }

  connect(): void {
    this.closedManually = false;
    this.clearTimers();
    this.handlers.onStateChange?.('connecting');

    const sep = this.url.includes('?') ? '&' : '?';
    const wsUrl = `${this.url}${sep}token=${encodeURIComponent(this.token)}`;

    if (Capacitor.isNativePlatform() && this.expectedFingerprint) {
      void this.connectNative(wsUrl);
      return;
    }

    const socket = new WebSocket(wsUrl);
    this.ws = socket;

    socket.onopen = () => {
      this.attempt = 0;
      this.handlers.onStateChange?.('connected');
      this.pingTimer = window.setInterval(() => {
        this.send('ping', {});
      }, 15_000);
    };

    socket.onmessage = (event) => {
      try {
        const frame = JSON.parse(String(event.data)) as WsEnvelope;
        this.dispatch(frame);
      } catch {
        this.handlers.onError?.({ code: 'invalid_json', message: 'Failed to parse server frame.' });
      }
    };

    socket.onclose = (event) => {
      this.clearTimers();
      this.ws = null;
      if (event.code === 4001) {
        this.handlers.onStateChange?.('unauthorized');
        return;
      }
      this.handlers.onStateChange?.('disconnected');
      if (!this.closedManually) {
        const delay = Math.min(10_000, 1000 * 2 ** Math.min(this.attempt, 3));
        this.attempt += 1;
        this.reconnectTimer = window.setTimeout(() => this.connect(), delay);
      }
    };

    socket.onerror = () => {
      // onclose handles state transition and reconnect backoff.
    };
  }

  private async connectNative(wsUrl: string): Promise<void> {
    await this.clearNativeListeners();
    try {
      const openH = await DeskDockTransport.addListener('wsOpen', () => {
        this.attempt = 0;
        this.handlers.onStateChange?.('connected');
        this.pingTimer = window.setInterval(() => {
          this.send('ping', {});
        }, 15_000);
      });
      const msgH = await DeskDockTransport.addListener('wsMessage', (ev: { data: string }) => {
        try {
          const frame = JSON.parse(ev.data) as WsEnvelope;
          this.dispatch(frame);
        } catch {
          this.handlers.onError?.({ code: 'invalid_json', message: 'Failed to parse server frame.' });
        }
      });
      const closeH = await DeskDockTransport.addListener('wsClose', (ev: { code: number; reason?: string }) => {
        this.clearTimers();
        if (ev.code === 4001) {
          this.handlers.onStateChange?.('unauthorized');
          return;
        }
        this.handlers.onStateChange?.('disconnected');
        if (!this.closedManually) {
          const delay = Math.min(10_000, 1000 * 2 ** Math.min(this.attempt, 3));
          this.attempt += 1;
          this.reconnectTimer = window.setTimeout(() => this.connect(), delay);
        }
      });
      this.nativeListeners = [openH, msgH, closeH];
      await DeskDockTransport.connectWs({ url: wsUrl, expectedFingerprint: this.expectedFingerprint });
    } catch {
      this.handlers.onStateChange?.('disconnected');
      if (!this.closedManually) {
        const delay = Math.min(10_000, 1000 * 2 ** Math.min(this.attempt, 3));
        this.attempt += 1;
        this.reconnectTimer = window.setTimeout(() => this.connect(), delay);
      }
    }
  }

  private async clearNativeListeners(): Promise<void> {
    for (const h of this.nativeListeners) {
      await h.remove();
    }
    this.nativeListeners = [];
  }

  disconnect(): void {
    this.closedManually = true;
    this.clearTimers();
    if (Capacitor.isNativePlatform() && this.expectedFingerprint) {
      void this.clearNativeListeners();
      void DeskDockTransport.disconnectWs();
    }
    this.ws?.close();
    this.ws = null;
    this.handlers.onStateChange?.('disconnected');
  }

  sendAction(actionId: string, sourceWidgetId?: string): boolean {
    const payload: { action_id: string; source_widget_id?: string } = { action_id: actionId };
    if (sourceWidgetId) payload.source_widget_id = sourceWidgetId;
    return this.send('action', payload);
  }

  sendDeviceStatus(status: DeviceStatusPayload): boolean {
    return this.send('device_status', status);
  }

  sendAiPermissionResponse(requestId: string, decision: 'allow' | 'deny'): boolean {
    return this.send('ai_permission_response', { request_id: requestId, decision });
  }

  sendRaw(type: string, payload: unknown): boolean {
    return this.send(type, payload);
  }

  private send(type: string, payload: unknown): boolean {
    const frame: WsEnvelope = {
      type,
      id: nextMsgId(),
      ts: new Date().toISOString(),
      payload,
    };
    const serialized = JSON.stringify(frame);
    if (Capacitor.isNativePlatform() && this.expectedFingerprint) {
      void DeskDockTransport.sendWs({ data: serialized });
      return true;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(serialized);
    return true;
  }

  private dispatch(frame: WsEnvelope): void {
    switch (frame.type) {
      case 'layout':
        this.handlers.onLayout?.(frame.payload as LayoutConfig);
        break;
      case 'theme':
        this.handlers.onTheme?.(frame.payload as ThemeConfig);
        break;
      case 'stats':
        this.handlers.onStats?.(frame.payload as StatsPayload);
        break;
      case 'activity':
        this.handlers.onActivity?.(frame.payload as ActivityPayload);
        break;
      case 'action_result':
        this.handlers.onActionResult?.(frame.payload as ActionResultPayload);
        break;
      case 'ai_usage':
        this.handlers.onAiUsage?.(frame.payload as AiUsagePayload);
        break;
      case 'media':
        this.handlers.onMedia?.(frame.payload as MediaPayload);
        break;
      case 'workspace_state':
        this.handlers.onWorkspaceState?.(frame.payload as WorkspaceStatePayload);
        break;
      case 'ai_permission_request':
        this.handlers.onAiPermissionRequest?.(frame.payload as AiPermissionRequest);
        break;
      case 'ai_permission_resolved':
        this.handlers.onAiPermissionResolved?.(
          frame.payload as { request_id: string; decision: 'allow' | 'deny' | 'expired' | 'auto_denied' },
        );
        break;
      case 'error':
        this.handlers.onError?.(frame.payload as ErrorPayload);
        break;
      case 'pong':
      default:
        break;
    }
  }

  private clearTimers(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }
}
