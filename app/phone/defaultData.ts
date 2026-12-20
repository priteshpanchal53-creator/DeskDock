import type { AiPermissionRequest, AiUsagePayload, LayoutConfig, PublicShortcut } from '@shared/types';

export const DEFAULT_PHONE_LAYOUT: LayoutConfig = {
  schema_version: 1,
  revision: 1,
  updated_at: '',
  grid: { columns: 12, rows: 12, gap_px: 24, snap: true },
  settings: {
    reference_width: 2400,
    reference_height: 1080,
    clock_format: '12h',
    show_rail_labels: true,
    show_status_strip: true,
    update_interval_ms: 1000,
    glass_fallback: false,
  },
  pages: [
    {
      id: 'page_home',
      title: 'Home',
      icon: 'home',
      order: 0,
      backdrop_shapes: [
        { kind: 'rect', color_token: 'accent-amber', x_pct: 84, y_pct: 16, w_px: 160, h_px: 160, radius_token: 'xl' },
        { kind: 'circle', color_token: 'accent-teal', x_pct: 84, y_pct: 46, w_px: 180, h_px: 180, radius_token: 'full' },
      ],
      widgets: [],
    },
    {
      id: 'page_system',
      title: 'System',
      icon: 'cpu',
      order: 1,
      backdrop_shapes: [
        { kind: 'circle', color_token: 'accent-teal', x_pct: 46, y_pct: 31, w_px: 260, h_px: 260, radius_token: 'full' },
        { kind: 'rect', color_token: 'accent-amber', x_pct: 84, y_pct: 68, w_px: 200, h_px: 200, radius_token: 'xl' },
      ],
      widgets: [],
    },
    {
      id: 'page_shortcuts',
      title: 'Shortcuts',
      icon: 'grid',
      order: 2,
      backdrop_shapes: [
        { kind: 'circle', color_token: 'accent-teal', x_pct: 8, y_pct: 14, w_px: 140, h_px: 140, radius_token: 'full' },
        { kind: 'rect', color_token: 'accent-amber', x_pct: 88, y_pct: 74, w_px: 140, h_px: 140, radius_token: 'xl' },
      ],
      widgets: [],
    },
    {
      id: 'page_ai',
      title: 'AI',
      icon: 'terminal',
      order: 3,
      backdrop_shapes: [
        { kind: 'circle', color_token: 'accent-amber', x_pct: 38, y_pct: 31, w_px: 220, h_px: 220, radius_token: 'full' },
        { kind: 'circle', color_token: 'accent-teal', x_pct: 76, y_pct: 62, w_px: 200, h_px: 200, radius_token: 'full' },
      ],
      widgets: [],
    },
    {
      id: 'page_apps',
      title: 'Apps',
      icon: 'apps',
      order: 4,
      backdrop_shapes: [
        { kind: 'circle', color_token: 'accent-teal', x_pct: 12, y_pct: 18, w_px: 160, h_px: 160, radius_token: 'full' },
        { kind: 'rect', color_token: 'accent-amber', x_pct: 86, y_pct: 70, w_px: 160, h_px: 160, radius_token: 'xl' },
      ],
      widgets: [],
    },
  ],
};

/** Fallback public metadata when not yet connected to the PC agent (IDs only). */
export const DEFAULT_PUBLIC_SHORTCUTS: PublicShortcut[] = [
  { id: 'task_manager', label: 'Task Manager', icon: 'activity', type: 'hotkey', enabled: true, toggle: false },
  { id: 'screenshot', label: 'Screenshot', icon: 'camera', type: 'system', enabled: true, toggle: false },
  { id: 'snipping_tool', label: 'Snipping Tool', icon: 'scissors', type: 'hotkey', enabled: true, toggle: false },
  { id: 'lock_pc', label: 'Lock PC', icon: 'lock', type: 'system', enabled: true, toggle: false },
  { id: 'show_desktop', label: 'Show Desktop', icon: 'monitor', type: 'hotkey', enabled: true, toggle: false },
  { id: 'volume_mute', label: 'Volume Mute', icon: 'volume_x', type: 'system', enabled: true, toggle: true },
  { id: 'play_pause', label: 'Play/Pause', icon: 'play_pause', type: 'system', enabled: true, toggle: false },
  { id: 'file_explorer', label: 'File Explorer', icon: 'folder', type: 'hotkey', enabled: true, toggle: false },
  { id: 'settings', label: 'Settings', icon: 'settings', type: 'hotkey', enabled: true, toggle: false },
  { id: 'copy_link', label: 'Copy Link', icon: 'link', type: 'hotkey', enabled: true, toggle: false },
];

/** Empty default AI state (zero fake data — populated live by local AI hooks over WS). */
export const EMPTY_AI_USAGE: AiUsagePayload = {
  tools: [
    { id: 'claude_code', name: 'CLAUDE CODE', status: 'offline', usage_pct: 0, reset_in_sec: 0, burn_rate_pct_hr: 0, handling: 'ask_phone' },
    { id: 'codex', name: 'CODEX', status: 'offline', usage_pct: 0, reset_in_sec: 0, burn_rate_pct_hr: 0, handling: 'ask_phone' },
    { id: 'antigravity', name: 'ANTIGRAVITY', status: 'offline', usage_pct: 0, reset_in_sec: 0, burn_rate_pct_hr: 0, handling: 'ask_phone' },
  ],
  sessions: [],
};

export const EMPTY_AI_PERMISSIONS: AiPermissionRequest[] = [];
