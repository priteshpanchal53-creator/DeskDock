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

const ACCENT_VAR_MAP: Record<ThemeConfig['accent_token'], { fg: string; on: string }> = {
  'accent-teal': { fg: 'var(--color-accent-teal)', on: 'var(--color-on-teal)' },
  'accent-amber': { fg: 'var(--color-accent-amber)', on: 'var(--color-on-amber)' },
  'on-surface': { fg: 'var(--color-on-surface)', on: 'var(--color-charcoal-bg)' },
  'warning-red': { fg: 'var(--color-warning-red)', on: 'var(--color-on-warning-red)' },
};

/** Apply a ThemeConfig live to CSS custom properties on `document.documentElement`. */
export function applyThemeToDocument(theme: ThemeConfig, target: HTMLElement = document.documentElement): void {
  target.setAttribute('data-theme-preset', theme.preset);
  target.setAttribute('data-glass-fallback', theme.glass_fallback ? 'true' : 'false');

  const accent = ACCENT_VAR_MAP[theme.accent_token] ?? ACCENT_VAR_MAP['accent-teal'];
  target.style.setProperty('--color-accent', accent.fg);
  target.style.setProperty('--color-on-accent', accent.on);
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
