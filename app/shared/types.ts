/**
 * DeskDock Shared TypeScript Types (mirrors app/shared/protocol.md & agent/schemas.py).
 * Hard rule: Usage-only telemetry — NO temperature or fan RPM fields.
 */

export type LoadLevel = 'normal' | 'warm' | 'high';

export type PetStyle = 'pixel_cat' | 'classic_bot';

export type ActivityState =
  | 'idle'
  | 'typing'
  | 'gaming'
  | 'high_load'
  | 'sleeping'
  | 'disconnected';

export type ThemePreset =
  | 'charcoal-glass'
  | 'amber-studio'
  | 'emerald-lab'
  | 'midnight-violet'
  | 'rose-studio'
  | 'cyan-ice'
  | 'high-contrast'
  | 'midnight-crisp';

export type AccentToken =
  | 'accent-teal'
  | 'accent-amber'
  | 'accent-emerald'
  | 'accent-cyan'
  | 'accent-violet'
  | 'accent-rose'
  | 'accent-lime'
  | 'accent-orange'
  | 'on-surface'
  | 'warning-red';

export type ShortcutType = 'hotkey' | 'system' | 'open_url' | 'macro' | 'app';

export type IconName =
  | 'logo'
  | 'home'
  | 'cpu'
  | 'gpu'
  | 'ram'
  | 'storage'
  | 'network'
  | 'grid'
  | 'terminal'
  | 'activity'
  | 'camera'
  | 'scissors'
  | 'lock'
  | 'monitor'
  | 'volume_x'
  | 'play_pause'
  | 'folder'
  | 'settings'
  | 'link'
  | 'file'
  | 'check'
  | 'arrow_up'
  | 'arrow_down'
  | 'wifi'
  | 'phone'
  | 'phone_off'
  | 'x'
  | 'palette'
  | 'bolt'
  | 'layout'
  | 'search'
  | 'plus'
  | 'undo'
  | 'redo'
  | 'copy'
  | 'trash'
  | 'apps'
  | 'music'
  | 'chevron_up'
  | 'chevron_down'
  | 'skip_back'
  | 'skip_forward'
  | 'volume_2'
  | 'note'
  | 'sparkles'
  | 'mouse'
  | 'keyboard'
  | 'mic'
  | 'globe'
  | 'clipboard';

export interface WsEnvelope<T = unknown> {
  type: string;
  id?: string;
  ts?: string;
  payload: T;
}

export interface ErrorPayload {
  code: string;
  message: string;
  ref_id?: string;
}

export interface CpuStats {
  name?: string | null;
  usage_pct: number;
  clock_ghz?: number | null;
  history: number[];
}

export interface GpuStats {
  name?: string | null;
  usage_pct: number;
  vram_used_gb: number;
  vram_total_gb: number;
}

export interface RamStats {
  usage_pct: number;
  used_gb: number;
  total_gb: number;
}

export interface StorageDriveStats {
  id: string;
  label: string;
  used_gb: number;
  total_gb: number;
  usage_pct: number;
  read_mbps: number;
  write_mbps: number;
}

export interface NetworkStats {
  adapter_name: string;
  down_mbps: number;
  up_mbps: number;
}

export interface ProcessStat {
  name: string;
  cpu_pct: number;
  ram_mb: number;
}

export interface StatsPayload {
  cpu: CpuStats;
  gpu: GpuStats | null;
  ram: RamStats;
  storage: StorageDriveStats[];
  network: NetworkStats;
  processes?: ProcessStat[];
}

export interface ActivityPayload {
  state: ActivityState;
  foreground_app: string | null;
  idle_sec: number;
  load_level: LoadLevel;
  headline: string;
  subline: string;
}

export interface PublicShortcut {
  id: string;
  label: string;
  icon: IconName | string;
  type: ShortcutType;
  enabled: boolean;
  toggle: boolean;
}

export interface ActionPayload {
  action_id: string;
  source_widget_id?: string;
}

export interface ActionResultPayload {
  action_id: string;
  ok: boolean;
  message?: string;
  pressed_state?: boolean;
}

export interface DeviceStatusPayload {
  battery_pct?: number;
  charging?: boolean;
  network_type?: string;
  viewport?: { width: number; height: number };
}

export type AiHandlingMode = 'ask_phone' | 'auto_deny' | 'off';

export interface AiToolUsage {
  id: string;
  name: string;
  status: 'connected' | 'offline';
  quota_available?: boolean;
  usage_pct: number;
  session_pct?: number;
  weekly_pct?: number;
  reset_in_sec: number;
  weekly_reset_in_sec?: number;
  burn_rate_pct_hr: number;
  plan_label?: string;
  updated_ago_sec?: number;
  handling: AiHandlingMode;
}

export interface AiSession {
  tool_id: string;
  tool_name: string;
  label: string;
}

export interface AiUsagePayload {
  tools: AiToolUsage[];
  sessions: AiSession[];
}

export interface MediaPayload {
  app: string;
  title: string;
  artist: string;
  playing: boolean;
  position_sec: number;
  duration_sec: number;
  volume_pct: number;
  muted: boolean;
  thumbnail: string | null;
}

export interface AudioDeviceInfo {
  id: string;
  name: string;
  is_default: boolean;
}

export interface WorkspaceStatePayload {
  outputs: AudioDeviceInfo[];
  inputs: AudioDeviceInfo[];
  webcams: { id: string; name: string }[];
  clipboard_enabled: boolean;
  clipboard_items: string[];
  computer_time: {
    total_sec: number;
    top_apps: { app: string; seconds: number }[];
  };
  discord?: {
    running: boolean;
    status: 'running' | 'offline';
  };
  active_window: string;
}

export interface AiPermissionRequest {
  request_id: string;
  tool_id: string;
  tool_name: string;
  kind: 'command' | 'file_write' | 'file_read' | 'other';
  summary: string;
  expires_at: string;
  decision?: 'allow' | 'deny' | 'expired' | 'auto_denied';
}

export interface BackdropShape {
  kind: 'circle' | 'rect';
  color_token: 'accent-teal' | 'accent-amber';
  x_pct: number;
  y_pct: number;
  w_px: number;
  h_px: number;
  radius_token: 'sm' | 'md' | 'lg' | 'xl' | 'full';
}

export interface WidgetStyle {
  accent_token?: AccentToken;
  glass_opacity?: number | null;
  corner_radius_px?: number | null;
  show_header?: boolean;
  show_bevel?: boolean;
  show_sublabels?: boolean;
}

export interface WidgetConfig {
  id: string;
  type:
    | 'pet'
    | 'clock'
    | 'activity_status'
    | 'cpu_usage'
    | 'gpu_usage'
    | 'ram_usage'
    | 'storage_usage'
    | 'network_strip'
    | 'shortcuts_grid'
    | 'ai_usage_row'
    | 'ai_permissions'
    | 'ai_sessions_strip'
    | 'media_player'
    | 'ai_quotas'
    | 'processes'
    | 'notes'
    | 'trackpad'
    | 'keyboard'
    | 'audio_devices'
    | 'browser_tabs'
    | 'clipboard_history'
    | 'computer_time'
    | 'discord_controls'
    | 'discord_panel';
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  style?: WidgetStyle;
  config?: Record<string, unknown>;
}

export interface PageConfig {
  id: string;
  title: string;
  icon: IconName | string;
  order: number;
  hidden?: boolean;
  backdrop_shapes: BackdropShape[];
  widgets: WidgetConfig[];
}

export interface LayoutConfig {
  schema_version: number;
  revision: number;
  updated_at: string;
  grid: {
    columns: number;
    rows: number;
    gap_px: number;
    snap: boolean;
  };
  settings: {
    reference_width: number;
    reference_height: number;
    clock_format: '12h' | '24h';
    show_rail_labels: boolean;
    show_status_strip: boolean;
    update_interval_ms: number;
    glass_fallback: boolean;
    pet_style?: PetStyle;
    show_pet_state_strip?: boolean;
  };
  pages: PageConfig[];
}

export interface ThemeConfig {
  schema_version: number;
  preset: ThemePreset;
  accent_token: AccentToken;
  glass_blur_px: number;
  glass_opacity: number;
  glass_border_highlight: number;
  corner_radius_px: number;
  font_family: 'Inter';
  glass_fallback: boolean;
  ui_style?: 'obsidian' | 'liquid-glass';
  oled_protection?: boolean;
  oled_dim_minutes?: number;
}

export interface BootstrapResponse {
  layout: LayoutConfig;
  theme: ThemeConfig;
  shortcuts_public: PublicShortcut[];
  capabilities: Record<string, boolean>;
  server_version: string;
}

export function getLoadLevel(pct: number): LoadLevel {
  if (pct > 85) return 'high';
  if (pct >= 60) return 'warm';
  return 'normal';
}

export function getLoadColorVar(pct: number): string {
  const level = getLoadLevel(pct);
  if (level === 'high') return 'var(--color-load-high)';
  if (level === 'warm') return 'var(--color-load-warm)';
  return 'var(--color-load-normal)';
}

export function formatResetCountdown(seconds: number): string {
  if (seconds <= 0) return 'Resetting';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `Resets in ${h}h ${m}m`;
  return `Resets in ${Math.max(1, m)}m`;
}
