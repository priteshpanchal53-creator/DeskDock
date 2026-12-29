import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent as ReactMouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { CustomPageGrid, GlassPanel, LiquidGlass, SlidingTabs, UndoToast } from '@shared/components';
import { Icon } from '@shared/icons';
import { CtxMenuList } from '../components/CtxMenuList';
import { DEFAULT_PUBLIC_SHORTCUTS } from '@phone/defaultData';
import type {
  AiUsagePayload,
  IconName,
  LayoutConfig,
  MediaPayload,
  PageConfig,
  StatsPayload,
  WidgetConfig,
  WorkspaceStatePayload,
} from '@shared/types';

export interface LayoutEditorViewProps {
  layout: LayoutConfig;
  onChangeLayout: (next: LayoutConfig) => void;
}

type WidgetCategory = 'All' | 'System' | 'AI' | 'Media' | 'Controls' | 'Time';

interface WidgetLibraryItem {
  type: WidgetConfig['type'];
  label: string;
  description: string;
  category: Exclude<WidgetCategory, 'All'>;
  w: number;
  h: number;
  icon: IconName;
}

const CATEGORY_COLOR: Record<Exclude<WidgetCategory, 'All'>, string> = {
  System: 'var(--color-accent)',
  AI: 'var(--color-accent)',
  Media: 'var(--color-accent)',
  Controls: 'var(--color-accent)',
  Time: 'var(--color-accent)',
};

const WIDGET_LIBRARY: WidgetLibraryItem[] = [
  { type: 'media_player', label: 'Now playing', description: 'Artwork, track progress & volume', category: 'Media', w: 6, h: 6, icon: 'music' },
  { type: 'audio_devices', label: 'Audio & mic', description: 'Speakers, mic mute & webcam', category: 'Media', w: 6, h: 6, icon: 'mic' },
  { type: 'trackpad', label: 'Trackpad', description: 'Cursor control & edge scroll', category: 'Controls', w: 6, h: 6, icon: 'mouse' },
  { type: 'keyboard', label: 'Keyboard', description: 'Type text & send PC keys', category: 'Controls', w: 6, h: 6, icon: 'keyboard' },
  { type: 'browser_tabs', label: 'Browser tabs', description: 'Switch Chrome & Edge tabs', category: 'Controls', w: 6, h: 5, icon: 'globe' },
  { type: 'discord_controls', label: 'Discord keys', description: 'Mute, deafen & leave hotkeys', category: 'Controls', w: 6, h: 4, icon: 'mic' },
  { type: 'discord_panel', label: 'Discord', description: 'Voice status & quick actions', category: 'Controls', w: 4, h: 5, icon: 'mic' },
  { type: 'clipboard_history', label: 'Clipboard', description: 'Last 10 copied items', category: 'Controls', w: 6, h: 6, icon: 'clipboard' },
  { type: 'computer_time', label: 'Screen time', description: 'Foreground app session time', category: 'System', w: 6, h: 5, icon: 'activity' },
  { type: 'ai_quotas', label: 'AI quotas', description: '5-hour & weekly usage rings', category: 'AI', w: 12, h: 6, icon: 'sparkles' },
  { type: 'ai_usage_row', label: 'AI usage', description: 'Connected AI tools overview', category: 'AI', w: 12, h: 5, icon: 'terminal' },
  { type: 'ai_permissions', label: 'Permissions', description: 'Approve local AI requests', category: 'AI', w: 12, h: 6, icon: 'check' },
  { type: 'ai_sessions_strip', label: 'AI sessions', description: 'Running AI sessions bar', category: 'AI', w: 12, h: 2, icon: 'activity' },
  { type: 'pet', label: 'Desk pet', description: 'Animated live companion', category: 'Time', w: 6, h: 12, icon: 'home' },
  { type: 'clock', label: 'Clock', description: 'Large digital clock & date', category: 'Time', w: 5, h: 6, icon: 'home' },
  { type: 'activity_status', label: 'PC activity', description: 'Active app & load headline', category: 'Time', w: 5, h: 6, icon: 'activity' },
  { type: 'cpu_usage', label: 'CPU', description: 'Processor % & sparkline', category: 'System', w: 6, h: 5, icon: 'cpu' },
  { type: 'gpu_usage', label: 'GPU', description: 'Graphics % & VRAM bar', category: 'System', w: 6, h: 5, icon: 'gpu' },
  { type: 'ram_usage', label: 'RAM', description: 'Memory GiB & segments', category: 'System', w: 6, h: 5, icon: 'ram' },
  { type: 'storage_usage', label: 'Storage', description: 'Drive space & R/W speeds', category: 'System', w: 6, h: 5, icon: 'storage' },
  { type: 'network_strip', label: 'Network', description: 'Live down / up Mbps strip', category: 'System', w: 12, h: 2, icon: 'network' },
  { type: 'processes', label: 'Processes', description: 'Top CPU & RAM apps', category: 'System', w: 6, h: 6, icon: 'activity' },
  { type: 'shortcuts_grid', label: 'Shortcuts', description: 'Scrollable action button grid', category: 'Controls', w: 12, h: 12, icon: 'grid' },
  { type: 'notes', label: 'Quick note', description: 'Custom desk reminder card', category: 'Controls', w: 6, h: 6, icon: 'note' },
];

const CATEGORIES: WidgetCategory[] = ['All', 'System', 'AI', 'Media', 'Controls', 'Time'];

const PAGE_ICONS: IconName[] = [
  'home', 'cpu', 'grid', 'music',
  'sparkles', 'terminal', 'apps', 'activity',
  'folder', 'monitor', 'bolt', 'settings',
  'globe', 'keyboard', 'mic', 'clipboard',
];


const PREVIEW_STATS: StatsPayload = {
  cpu: { name: 'Preview CPU', usage_pct: 28, clock_ghz: 4.1, history: [18, 24, 31, 26, 28, 34, 29, 25] },
  gpu: { name: 'Preview GPU', usage_pct: 19, vram_used_gb: 2.4, vram_total_gb: 8.0 },
  ram: { usage_pct: 46, used_gb: 14.7, total_gb: 32.0 },
  storage: [{ id: 'c', label: 'C: Drive', used_gb: 240, total_gb: 512, usage_pct: 47, read_mbps: 12, write_mbps: 4 }],
  network: { adapter_name: 'Wi-Fi', down_mbps: 42.5, up_mbps: 8.1 },
  processes: [
    { name: 'DeskDockAgent.exe', cpu_pct: 1.2, ram_mb: 68 },
    { name: 'msedge.exe', cpu_pct: 6.4, ram_mb: 420 },
  ],
};

const PREVIEW_MEDIA: MediaPayload = {
  app: 'SPOTIFY',
  title: 'Midnight Telemetry',
  artist: 'DeskDock Studio',
  playing: true,
  position_sec: 94,
  duration_sec: 238,
  volume_pct: 64,
  muted: false,
  thumbnail: null,
};

const PREVIEW_AI: AiUsagePayload = {
  tools: [
    { id: 'antigravity', name: 'ANTIGRAVITY', status: 'connected', usage_pct: 18, session_pct: 18, weekly_pct: 42, reset_in_sec: 14400, weekly_reset_in_sec: 342000, burn_rate_pct_hr: 2.1, plan_label: 'Pro', updated_ago_sec: 5, handling: 'ask_phone' },
  ],
  sessions: [{ tool_id: 'antigravity', tool_name: 'Antigravity', label: 'DeskDock active' }],
};

const PREVIEW_WS_STATE: WorkspaceStatePayload = {
  outputs: [{ id: 'out_1', name: 'Studio Headphones', is_default: true }],
  inputs: [{ id: 'in_1', name: 'USB Condenser Mic', is_default: true }],
  webcams: [{ id: 'cam_1', name: 'HD Webcam' }],
  clipboard_enabled: true,
  clipboard_items: ['https://deskdock.local', 'npm run build'],
  computer_time: {
    total_sec: 11600,
    top_apps: [
      { app: 'VS Code', seconds: 8420 },
      { app: 'Chrome', seconds: 3180 },
    ],
  },
  discord: { running: true, status: 'running' },
  active_window: 'DeskDock Studio — Control Panel',
};

const VIRTUAL_PHONE_W = 1600;
const VIRTUAL_PHONE_H = 720;

function mkWidget(type: WidgetConfig['type'], label: string, x: number, y: number, w: number, h: number): WidgetConfig {
  return {
    id: `w_${type}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    type,
    x,
    y,
    w,
    h,
    label,
    style: { show_header: true, show_bevel: true, show_sublabels: true },
    config: type === 'notes' ? { text: 'Type your desk note here...' } : {},
  };
}

function rectsOverlap(a: WidgetConfig, b: WidgetConfig): boolean {
  return !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
}

function findFirstFreeSlot(widgets: WidgetConfig[], w: number, h: number): { x: number; y: number } {
  const occupied = (cx: number, cy: number, cw: number, ch: number) =>
    widgets.some((other) => !(cx + cw <= other.x || other.x + other.w <= cx || cy + ch <= other.y || other.y + other.h <= cy));

  for (let y = 0; y <= 12 - h; y += 1) {
    for (let x = 0; x <= 12 - w; x += 1) {
      if (!occupied(x, y, w, h)) return { x, y };
    }
  }
  return { x: 0, y: 0 };
}

function autoPackWidgets(widgets: WidgetConfig[]): WidgetConfig[] {
  const sorted = [...widgets].sort((a, b) => b.w * b.h - a.w * a.h);
  const placed: WidgetConfig[] = [];
  for (const w of sorted) {
    const clampedW = Math.max(1, Math.min(12, w.w));
    const clampedH = Math.max(1, Math.min(12, w.h));
    const pos = findFirstFreeSlot(placed, clampedW, clampedH);
    placed.push({ ...w, x: pos.x, y: pos.y, w: clampedW, h: clampedH });
  }
  return placed;
}

function getWidgetMeta(type: WidgetConfig['type']): WidgetLibraryItem | undefined {
  return WIDGET_LIBRARY.find((m) => m.type === type);
}

function computeOverlapIds(widgets: WidgetConfig[]): Set<string> {
  const ids = new Set<string>();
  for (let i = 0; i < widgets.length; i += 1) {
    for (let j = i + 1; j < widgets.length; j += 1) {
      if (rectsOverlap(widgets[i], widgets[j])) {
        ids.add(widgets[i].id);
        ids.add(widgets[j].id);
      }
    }
  }
  return ids;
}

function computeFilledCells(widgets: WidgetConfig[]): number {
  const seen = new Set<number>();
  for (const w of widgets) {
    for (let cy = w.y; cy < Math.min(12, w.y + w.h); cy += 1) {
      for (let cx = w.x; cx < Math.min(12, w.x + w.w); cx += 1) {
        seen.add(cy * 12 + cx);
      }
    }
  }
  return seen.size;
}


export function LayoutEditorView({ layout, onChangeLayout }: LayoutEditorViewProps) {
  const pages = useMemo(() => [...layout.pages].sort((a, b) => a.order - b.order), [layout.pages]);
  const [activePageId, setActivePageId] = useState(pages[0]?.id ?? 'page_home');
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<WidgetCategory>('All');
  const [canvasMode, setCanvasMode] = useState<'layout' | 'preview'>('layout');
  const [dropPreview, setDropPreview] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [undoToast, setUndoToast] = useState<{ message: string; snapshot: LayoutConfig; restorePageId: string } | null>(null);

  // Custom styled right-click context menu for pages in the left rail
  const [pageMenu, setPageMenu] = useState<{
    pageId: string;
    x: number;
    y: number;
    view: 'actions' | 'rename' | 'icons';
  } | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const pageMenuRef = useRef<HTMLDivElement | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!pageMenu) return;
    const close = () => setPageMenu(null);
    const onPointerDown = (e: PointerEvent) => {
      if (pageMenuRef.current && pageMenuRef.current.contains(e.target as Node)) return;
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
  }, [pageMenu]);

  useEffect(() => {
    if (pageMenu?.view === 'rename') {
      window.requestAnimationFrame(() => {
        renameInputRef.current?.focus();
        renameInputRef.current?.select();
      });
    }
  }, [pageMenu?.view]);

  const openPageContextMenu = (e: ReactMouseEvent, targetPage: PageConfig) => {
    e.preventDefault();
    e.stopPropagation();
    const menuW = 224;
    const menuH = 210;
    const x = Math.min(Math.max(8, e.clientX), window.innerWidth - menuW - 10);
    const y = Math.min(Math.max(8, e.clientY), window.innerHeight - menuH - 10);
    setRenameDraft(targetPage.title);
    setPageMenu({ pageId: targetPage.id, x, y, view: 'actions' });
  };

  const commitPageRename = () => {
    if (!pageMenu) return;
    const trimmed = renameDraft.trim();
    if (trimmed) {
      commitLayout({
        ...layout,
        pages: layout.pages.map((p) => (p.id === pageMenu.pageId ? { ...p, title: trimmed } : p)),
      });
    }
    setPageMenu(null);
  };

  const setPageIcon = (targetId: string, icon: IconName) => {
    commitLayout({
      ...layout,
      pages: layout.pages.map((p) => (p.id === targetId ? { ...p, icon } : p)),
    });
    setPageMenu(null);
  };

  // Undo / redo history stack
  const [past, setPast] = useState<LayoutConfig[]>([]);
  const [future, setFuture] = useState<LayoutConfig[]>([]);
  const latestLayoutRef = useRef(layout);
  latestLayoutRef.current = layout;

  const gridRef = useRef<HTMLDivElement | null>(null);
  const previewHostRef = useRef<HTMLDivElement | null>(null);
  const pagesListRef = useRef<HTMLDivElement | null>(null);
  const [previewScale, setPreviewScale] = useState(0.42);
  const dragRef = useRef<{
    mode: 'move' | 'resize';
    widgetId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    snapshot: LayoutConfig;
    moved: boolean;
  } | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [snappedWidgetId, setSnappedWidgetId] = useState<string | null>(null);
  const snapTimerRef = useRef<number | null>(null);

  const triggerWidgetSnap = useCallback((id: string) => {
    if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
    setSnappedWidgetId(id);
    snapTimerRef.current = window.setTimeout(() => {
      setSnappedWidgetId(null);
      snapTimerRef.current = null;
    }, 460);
  }, []);

  useEffect(() => {
    return () => {
      if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
    };
  }, []);
  const draggedLibraryRef = useRef<WidgetLibraryItem | null>(null);

  const page = pages.find((p) => p.id === activePageId) ?? pages[0];
  const selected = page?.widgets.find((w) => w.id === selectedWidgetId) ?? null;
  const selectedMeta = selected ? getWidgetMeta(selected.type) : undefined;
  const overlapIds = useMemo(() => computeOverlapIds(page?.widgets ?? []), [page?.widgets]);
  const filledCells = useMemo(() => computeFilledCells(page?.widgets ?? []), [page?.widgets]);

  const commitLayout = useCallback(
    (next: LayoutConfig) => {
      setPast((prev) => [...prev.slice(-29), latestLayoutRef.current]);
      setFuture([]);
      onChangeLayout(next);
    },
    [onChangeLayout],
  );

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast(past.slice(0, -1));
    setFuture((f) => [latestLayoutRef.current, ...f.slice(0, 29)]);
    onChangeLayout(previous);
  }, [onChangeLayout, past]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const [next, ...rest] = future;
    setFuture(rest);
    setPast((p) => [...p.slice(-29), latestLayoutRef.current]);
    onChangeLayout(next);
  }, [future, onChangeLayout]);

  const updatePage = useCallback(
    (updater: (p: PageConfig) => PageConfig, recordHistory = true) => {
      if (!page) return;
      const next: LayoutConfig = {
        ...latestLayoutRef.current,
        pages: latestLayoutRef.current.pages.map((p) => (p.id === page.id ? updater(p) : p)),
      };
      if (recordHistory) commitLayout(next);
      else onChangeLayout(next);
    },
    [commitLayout, onChangeLayout, page],
  );

  const updateSelected = useCallback(
    (patch: Partial<WidgetConfig>) => {
      if (!selected) return;
      updatePage((p) => ({
        ...p,
        widgets: p.widgets.map((w) => {
          if (w.id !== selected.id) return w;
          const merged = { ...w, ...patch };
          merged.x = Math.max(0, Math.min(11, merged.x));
          merged.y = Math.max(0, Math.min(11, merged.y));
          merged.w = Math.max(1, Math.min(12 - merged.x, merged.w));
          merged.h = Math.max(1, Math.min(12 - merged.y, merged.h));
          return merged;
        }),
      }));
    },
    [selected, updatePage],
  );

  const deleteSelected = useCallback(() => {
    if (!selected) return;
    updatePage((p) => ({ ...p, widgets: p.widgets.filter((w) => w.id !== selected.id) }));
    setSelectedWidgetId(null);
  }, [selected, updatePage]);

  const duplicateSelected = useCallback(() => {
    if (!selected || !page) return;
    const copyId = `${selected.id}_copy_${Date.now().toString(36)}`;
    const pos = findFirstFreeSlot(page.widgets, selected.w, selected.h);
    updatePage((p) => ({
      ...p,
      widgets: [...p.widgets, { ...selected, id: copyId, x: pos.x, y: pos.y }],
    }));
    setSelectedWidgetId(copyId);
  }, [page, selected, updatePage]);

  // Measure preview host so the virtual 1440x648 phone scales 1:1 with zero clipping
  useEffect(() => {
    const el = previewHostRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setPreviewScale(w / VIRTUAL_PHONE_W);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [canvasMode]);

  // Keyboard shortcuts: Ctrl+Z / Ctrl+Shift+Z, Arrow nudge, Shift+Arrow resize, Delete
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (typing) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if (!selected) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelected();
        return;
      }
      if (e.key === 'Escape') {
        setSelectedWidgetId(null);
        return;
      }
      const arrowDelta: Record<string, [number, number]> = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      };
      const delta = arrowDelta[e.key];
      if (delta) {
        e.preventDefault();
        if (e.shiftKey) {
          updateSelected({ w: selected.w + delta[0], h: selected.h + delta[1] });
        } else {
          updateSelected({ x: selected.x + delta[0], y: selected.y + delta[1] });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteSelected, handleRedo, handleUndo, selected, updateSelected]);

  // Smooth grid drag & resize with single undo snapshot on drop
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      const gridEl = gridRef.current;
      if (!drag || !gridEl || !page) return;
      const rect = gridEl.getBoundingClientRect();
      const cellW = rect.width / 12;
      const cellH = rect.height / 12;
      if (cellW <= 0 || cellH <= 0) return;

      const dx = Math.round((e.clientX - drag.startClientX) / cellW);
      const dy = Math.round((e.clientY - drag.startClientY) / cellH);
      if (dx === 0 && dy === 0 && !drag.moved) return;
      drag.moved = true;

      onChangeLayout({
        ...latestLayoutRef.current,
        pages: latestLayoutRef.current.pages.map((p) => {
          if (p.id !== page.id) return p;
          return {
            ...p,
            widgets: p.widgets.map((w) => {
              if (w.id !== drag.widgetId) return w;
              if (drag.mode === 'move') {
                return {
                  ...w,
                  x: Math.max(0, Math.min(12 - w.w, drag.origX + dx)),
                  y: Math.max(0, Math.min(12 - w.h, drag.origY + dy)),
                };
              }
              return {
                ...w,
                w: Math.max(1, Math.min(12 - w.x, drag.origW + dx)),
                h: Math.max(1, Math.min(12 - w.y, drag.origH + dy)),
              };
            }),
          };
        }),
      });
    };

    const onPointerUp = () => {
      const drag = dragRef.current;
      if (drag?.moved) {
        setPast((prev) => [...prev.slice(-29), drag.snapshot]);
        setFuture([]);
        triggerWidgetSnap(drag.widgetId);
      }
      dragRef.current = null;
      setActiveDragId(null);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [onChangeLayout, page]);

  const selectWidget = (id: string | null) => {
    setSelectedWidgetId(id);
  };

  const addWidget = (item: WidgetLibraryItem, posOverride?: { x: number; y: number }) => {
    if (!page) return;
    const w = Math.min(12, item.w);
    const h = Math.min(12, item.h);
    const pos = posOverride
      ? { x: Math.max(0, Math.min(12 - w, posOverride.x)), y: Math.max(0, Math.min(12 - h, posOverride.y)) }
      : findFirstFreeSlot(page.widgets, w, h);
    const nextWidget = mkWidget(item.type, item.label.toUpperCase(), pos.x, pos.y, w, h);
    updatePage((p) => ({ ...p, widgets: [...p.widgets, nextWidget] }));
    setSelectedWidgetId(nextWidget.id);
    triggerWidgetSnap(nextWidget.id);
    setCanvasMode('layout');
  };

  const handleCanvasDragOver = (e: DragEvent<HTMLDivElement>) => {
    const item = draggedLibraryRef.current;
    const gridEl = gridRef.current;
    if (!item || !gridEl) return;
    e.preventDefault();
    const rect = gridEl.getBoundingClientRect();
    const w = Math.min(12, item.w);
    const h = Math.min(12, item.h);
    const cellX = Math.floor(((e.clientX - rect.left) / rect.width) * 12 - w / 2);
    const cellY = Math.floor(((e.clientY - rect.top) / rect.height) * 12 - h / 2);
    setDropPreview({
      x: Math.max(0, Math.min(12 - w, cellX)),
      y: Math.max(0, Math.min(12 - h, cellY)),
      w,
      h,
    });
  };

  const handleCanvasDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const item = draggedLibraryRef.current;
    if (item && dropPreview) {
      addWidget(item, { x: dropPreview.x, y: dropPreview.y });
    }
    draggedLibraryRef.current = null;
    setDropPreview(null);
  };

  const addPage = () => {
    const id = `page_${Date.now().toString(36)}`;
    const nextPage: PageConfig = {
      id,
      title: `Page ${pages.length + 1}`,
      icon: 'grid',
      order: pages.length,
      backdrop_shapes: [],
      widgets: [],
    };
    commitLayout({ ...layout, pages: [...layout.pages, nextPage] });
    setActivePageId(id);
    setSelectedWidgetId(null);
  };

  const deletePage = (targetId: string) => {
    if (pages.length <= 1) return;
    const removed = pages.find((p) => p.id === targetId);
    const snapshot = latestLayoutRef.current;
    const remaining = pages.filter((p) => p.id !== targetId).map((p, idx) => ({ ...p, order: idx }));
    commitLayout({ ...layout, pages: remaining });
    if (activePageId === targetId) {
      setActivePageId(remaining[0]?.id ?? '');
      setSelectedWidgetId(null);
    }
    setUndoToast({
      message: `Deleted "${removed?.title ?? 'page'}"`,
      snapshot,
      restorePageId: targetId,
    });
  };

  const clearPageById = (targetId: string) => {
    const target = pages.find((p) => p.id === targetId);
    if (!target || target.widgets.length === 0) return;
    const snapshot = latestLayoutRef.current;
    commitLayout({
      ...layout,
      pages: layout.pages.map((p) => (p.id === targetId ? { ...p, widgets: [] } : p)),
    });
    if (activePageId === targetId) {
      setSelectedWidgetId(null);
    }
    setUndoToast({
      message: `Cleared "${target.title}"`,
      snapshot,
      restorePageId: targetId,
    });
  };

  const pageRowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevPageTopsRef = useRef<Map<string, number>>(new Map());
  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  const pageDragRef = useRef<{
    active: boolean;
    pointerId: number;
    id: string;
    startY: number;
    lastY: number;
    anchorY: number;
  } | null>(null);
  const justDraggedPageRef = useRef(false);
  const [draggingPageId, setDraggingPageId] = useState<string | null>(null);
  const [droppedPageId, setDroppedPageId] = useState<string | null>(null);
  const [dragPageOffsetY, setDragPageOffsetY] = useState(0);

  const snapshotPageTops = (skipId?: string) => {
    const map = new Map<string, number>();
    pagesRef.current.forEach((pg) => {
      if (pg.id === skipId) return;
      const el = pageRowRefs.current.get(pg.id);
      if (el) map.set(pg.id, el.getBoundingClientRect().top);
    });
    prevPageTopsRef.current = map;
  };

  useLayoutEffect(() => {
    const prev = prevPageTopsRef.current;
    if (prev.size === 0) return;
    pages.forEach((pg) => {
      if (pg.id === draggingPageId) return;
      const el = pageRowRefs.current.get(pg.id);
      const oldTop = prev.get(pg.id);
      if (!el || oldTop === undefined) return;
      const deltaY = oldTop - el.getBoundingClientRect().top;
      if (Math.abs(deltaY) < 1) return;
      el.animate(
        [
          { transform: `translate3d(0, ${deltaY.toFixed(1)}px, 0)` },
          { transform: 'translate3d(0, 0, 0)' },
        ],
        { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    });
    const ds = pageDragRef.current;
    if (ds && ds.active) {
      const draggedEl = pageRowRefs.current.get(ds.id);
      if (draggedEl) {
        const curRect = draggedEl.getBoundingClientRect();
        const naturalTop = curRect.top - (ds.lastY - ds.anchorY);
        const shift = ds.anchorY - naturalTop;
        ds.anchorY -= shift;
        setDragPageOffsetY(ds.lastY - ds.anchorY);
      }
    }
    prevPageTopsRef.current = new Map();
  }, [pages, draggingPageId]);

  const reorderPages = useCallback((fromIdx: number, toIdx: number, skipId?: string) => {
    const curPages = pagesRef.current;
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= curPages.length || toIdx >= curPages.length || fromIdx === toIdx) return;
    snapshotPageTops(skipId);
    const copy = [...curPages];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    const curLayout = latestLayoutRef.current;
    commitLayout({ ...curLayout, pages: copy.map((p, i) => ({ ...p, order: i })) });
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const ds = pageDragRef.current;
      if (!ds || e.pointerId !== ds.pointerId) return;
      if (!ds.active) {
        if (Math.abs(e.clientY - ds.startY) < 5) return;
        ds.active = true;
        justDraggedPageRef.current = true;
        setDraggingPageId(ds.id);
      }
      ds.lastY = e.clientY;
      setDragPageOffsetY(e.clientY - ds.anchorY);

      const curPages = pagesRef.current;
      const curIdx = curPages.findIndex((p) => p.id === ds.id);
      if (curIdx < 0) return;

      for (let i = 0; i < curPages.length; i += 1) {
        if (i === curIdx) continue;
        const el = pageRowRefs.current.get(curPages[i].id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const mid = r.top + r.height / 2;
        if (i < curIdx && e.clientY < mid) {
          reorderPages(curIdx, i, ds.id);
          break;
        }
        if (i > curIdx && e.clientY > mid) {
          reorderPages(curIdx, i, ds.id);
          break;
        }
      }
    };

    const onUp = (e: PointerEvent) => {
      const ds = pageDragRef.current;
      if (!ds || e.pointerId !== ds.pointerId) return;
      const wasActive = ds.active;
      const droppedId = ds.id;
      pageDragRef.current = null;
      setDraggingPageId(null);
      setDragPageOffsetY(0);
      if (wasActive) {
        setDroppedPageId(droppedId);
        window.setTimeout(() => setDroppedPageId((cur) => (cur === droppedId ? null : cur)), 240);
        window.setTimeout(() => {
          justDraggedPageRef.current = false;
        }, 120);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [reorderPages]);

  const handleAutoPack = () => {
    if (!page || page.widgets.length === 0) return;
    updatePage((p) => ({ ...p, widgets: autoPackWidgets(p.widgets) }));
  };

  const query = search.trim().toLowerCase();
  const filteredWidgets = WIDGET_LIBRARY.filter((item) => {
    if (category !== 'All' && item.category !== category) return false;
    if (query && !`${item.label} ${item.description} ${item.category}`.toLowerCase().includes(query)) {
      return false;
    }
    return true;
  });

  const visiblePages = pages.filter((p) => !p.hidden);
  const previewClock = new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: layout.settings.clock_format !== '24h',
  });

  return (
    <div className="dd-studio-shell">
      {/* 1. LEFT: Clean single-line Pages rail */}
      <GlassPanel className="dd-studio-pages">
        <div className="dd-card-header" style={{ paddingBottom: 2 }}>
          <div className="dd-row-xs" style={{ alignItems: 'center' }}>
            <span className="dd-label-lg" style={{ color: 'var(--color-on-surface)', letterSpacing: '0.08em' }}>
              PAGES
            </span>
          </div>
        </div>

        <div ref={pagesListRef} className="dd-studio-pages-list">
          {pages.map((p) => {
            const active = p.id === page?.id;
            const isDragging = draggingPageId === p.id;
            const isDropped = droppedPageId === p.id;
            return (
              <div
                key={p.id}
                ref={(el) => {
                  if (el) pageRowRefs.current.set(p.id, el);
                  else pageRowRefs.current.delete(p.id);
                }}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  if ((e.target as HTMLElement).closest('button')) return;
                  pageDragRef.current = {
                    active: false,
                    pointerId: e.pointerId,
                    id: p.id,
                    startY: e.clientY,
                    lastY: e.clientY,
                    anchorY: e.clientY,
                  };
                }}
                data-active={active ? 'true' : 'false'}
                className={`dd-studio-page-row dd-dnd-item ${isDragging ? 'is-dragging' : ''} ${isDropped ? 'is-dropped' : ''}`.trim()}
                style={
                  isDragging
                    ? {
                        transform: `translate3d(0, ${dragPageOffsetY.toFixed(1)}px, 0) scale(1.02)`,
                        transition: 'background-color 140ms ease, border-color 140ms ease, box-shadow 140ms ease',
                        touchAction: 'none',
                      }
                    : { touchAction: 'none' }
                }
                onClick={() => {
                  if (justDraggedPageRef.current) return;
                  setActivePageId(p.id);
                  setSelectedWidgetId(null);
                }}
                onContextMenu={(e) => openPageContextMenu(e, p)}
              >
                <span className="dd-dnd-grip" aria-hidden="true" style={{ marginLeft: -2 }}>
                  <span />
                  <span />
                  <span />
                </span>
                <div className="dd-studio-page-indicator" aria-hidden="true" />
                <span
                  className="dd-studio-page-icon"
                  style={{ color: active ? 'var(--color-accent)' : 'var(--color-on-surface-subtle)' }}
                >
                  <Icon name={(p.icon as IconName) || 'grid'} size={13} />
                </span>
                <span
                  className="dd-studio-page-title"
                  style={{
                    fontWeight: active ? 600 : 500,
                    color: active ? 'var(--color-on-surface)' : 'var(--color-on-surface-muted)',
                  }}
                >
                  {p.title}
                </span>
                <span className="dd-studio-page-count dd-tabular-nums">
                  {p.hidden ? 'Off' : p.widgets.length}
                </span>
              </div>
            );
          })}
        </div>

        <div className="dd-stack-xs" style={{ paddingTop: 8, borderTop: '1px solid var(--color-divider-subtle)' }}>
          <button
            type="button"
            className="dd-glass-accent-button dd-compact-btn"
            style={{ width: '100%', height: 34, borderRadius: 'var(--radius-md)' }}
            onClick={addPage}
          >
            <Icon name="plus" size={13} />
            <span className="dd-label-sm">New Page</span>
          </button>
        </div>
      </GlassPanel>

      {/* 2. CENTER: Floating Toolbar + Full 20:9 Hardware Phone Studio Canvas + Floating Dock */}
      <div className="dd-studio-center">
        {/* Top Studio Toolbar */}
        <GlassPanel className="dd-studio-toolbar">
          <div style={{ width: 68, flexShrink: 0 }} aria-hidden="true" />

          <SlidingTabs
            tabs={[
              { value: 'layout' as const, label: 'Canvas', icon: <Icon name="layout" size={13} /> },
              { value: 'preview' as const, label: 'Live Preview', icon: <Icon name="monitor" size={13} /> },
            ]}
            value={canvasMode}
            onChange={setCanvasMode}
          />

          <div className="dd-row-xs" style={{ alignItems: 'center' }}>
            <button
              type="button"
              className="dd-studio-icon-btn"
              disabled={past.length === 0}
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
              onClick={handleUndo}
            >
              <Icon name="undo" size={14} />
            </button>
            <button
              type="button"
              className="dd-studio-icon-btn"
              disabled={future.length === 0}
              aria-label="Redo"
              title="Redo (Ctrl+Shift+Z)"
              onClick={handleRedo}
            >
              <Icon name="redo" size={14} />
            </button>
          </div>
        </GlassPanel>

        {/* Center Hardware Canvas Stage */}
        <div className="dd-studio-stage-wrap">
          <div key={`${activePageId}_${canvasMode}`} className="dd-studio-bezel dd-stage-enter">
            {canvasMode === 'preview' && page ? (
              <div
                ref={previewHostRef}
                className="dd-studio-preview-host"
                onClick={() => setSelectedWidgetId(null)}
              >
                <div
                  className="dd-virtual-phone dd-ambient-canvas"
                  style={{
                    width: VIRTUAL_PHONE_W,
                    height: VIRTUAL_PHONE_H,
                    transform: `scale(${previewScale})`,
                    transformOrigin: 'top left',
                  }}
                >
                  <div className="dd-vp-header">
                    <span className="dd-vp-title">{page.title}</span>
                    <div className="dd-glass-strip dd-vp-status">
                      <span className="dd-dot dd-live-dot" style={{ width: 9, height: 9, backgroundColor: 'var(--color-accent)' }} />
                      <span>Connected to PC</span>
                      <span className="dd-divider-v" style={{ height: 18 }} />
                      <span className="dd-tabular-nums" style={{ fontWeight: 600 }}>{previewClock}</span>
                    </div>
                  </div>

                  <div className="dd-vp-body">
                    <CustomPageGrid
                      page={page}
                      stats={PREVIEW_STATS}
                      activity={{
                        state: 'typing',
                        foreground_app: 'DeskDock Studio',
                        idle_sec: 0,
                        load_level: 'normal',
                        headline: 'Designing layout',
                        subline: 'Preview mode active',
                      }}
                      shortcuts={DEFAULT_PUBLIC_SHORTCUTS}
                      pressedStates={{}}
                      aiUsage={PREVIEW_AI}
                      aiPermissions={[]}
                      media={PREVIEW_MEDIA}
                      wsState={PREVIEW_WS_STATE}
                      clockFormat={layout.settings.clock_format}
                      petStyle={layout.settings.pet_style}
                      connected={true}
                    />
                  </div>

                  <div className="dd-vp-dock-wrap">
                    <div className="dd-vp-dock">
                      {visiblePages.map((p) => {
                        const active = p.id === page.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            aria-label={`Switch to ${p.title}`}
                            title={p.title}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActivePageId(p.id);
                              setSelectedWidgetId(null);
                            }}
                            className={`dd-vp-dot ${active ? 'is-active' : ''}`}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="dd-studio-screen dd-ambient-canvas" onClick={() => selectWidget(null)}>
                <div className="dd-studio-phone-top">
                  <span className="dd-studio-phone-title">{page?.title ?? 'Home'}</span>
                  <div className="dd-studio-phone-pill">
                    <span className="dd-dot dd-live-dot" style={{ width: 6, height: 6, background: 'var(--color-accent)' }} />
                    <span>Connected to PC</span>
                    <span style={{ opacity: 0.35 }}>|</span>
                    <span className="dd-tabular-nums" style={{ fontWeight: 600 }}>{previewClock}</span>
                  </div>
                </div>

                <div
                  ref={gridRef}
                  className="dd-studio-grid"
                  onDragOver={handleCanvasDragOver}
                  onDragLeave={() => setDropPreview(null)}
                  onDrop={handleCanvasDrop}
                >
                  {dropPreview && (
                    <div
                      className="dd-studio-drop-preview"
                      style={{
                        gridColumn: `${dropPreview.x + 1} / span ${dropPreview.w}`,
                        gridRow: `${dropPreview.y + 1} / span ${dropPreview.h}`,
                      }}
                    />
                  )}

                  {page && page.widgets.length === 0 && !dropPreview && (
                    <div className="dd-studio-empty-canvas">
                      <Icon name="layout" size={26} />
                      <span className="dd-title-md">Empty canvas</span>
                      <span style={{ fontSize: 12, color: 'var(--color-on-surface-muted)' }}>
                        Click or drag any widget from the right panel, or apply a preset.
                      </span>
                    </div>
                  )}

                  {page?.widgets.map((w) => {
                    const isSelected = w.id === selectedWidgetId;
                    const isDragging = w.id === activeDragId;
                    const isOverlap = overlapIds.has(w.id);
                    const meta = getWidgetMeta(w.type);
                    const catColor = meta ? CATEGORY_COLOR[meta.category] : '#60A5FA';

                    return (
                      <div
                        key={w.id}
                        role="button"
                        tabIndex={0}
                        data-selected={isSelected ? 'true' : 'false'}
                        data-dragging={isDragging ? 'true' : 'false'}
                        data-overlap={isOverlap ? 'true' : 'false'}
                        data-just-snapped={w.id === snappedWidgetId ? 'true' : 'false'}
                        onClick={(e) => {
                          e.stopPropagation();
                          selectWidget(w.id);
                        }}
                        onPointerDown={(e) => {
                          if ((e.target as HTMLElement).dataset.resizeHandle === 'true') return;
                          if ((e.target as HTMLElement).closest('button')) return;
                          e.stopPropagation();
                          selectWidget(w.id);
                          setActiveDragId(w.id);
                          dragRef.current = {
                            mode: 'move',
                            widgetId: w.id,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            origX: w.x,
                            origY: w.y,
                            origW: w.w,
                            origH: w.h,
                            snapshot: latestLayoutRef.current,
                            moved: false,
                          };
                        }}
                        className="dd-studio-tile"
                        style={{
                          gridColumn: `${w.x + 1} / span ${Math.max(1, Math.min(12 - w.x, w.w))}`,
                          gridRow: `${w.y + 1} / span ${Math.max(1, Math.min(12 - w.y, w.h))}`,
                        }}
                      >
                        <div className="dd-studio-tile-head">
                          <span
                            className="dd-studio-cat-dot"
                            style={{ backgroundColor: isOverlap ? 'var(--color-warning-red)' : catColor }}
                          />
                          <Icon name={meta?.icon ?? 'grid'} size={13} />
                          <span className="dd-studio-tile-label">{w.label || meta?.label || w.type}</span>
                        </div>

                        <div className="dd-studio-tile-meta">
                          <span className="dd-studio-size-chip dd-tabular-nums">
                            {w.w}×{w.h}
                          </span>
                          {(isSelected || isDragging) && (
                            <span className="dd-studio-coord-chip dd-tabular-nums">
                              {w.x},{w.y}
                            </span>
                          )}
                          {isOverlap && <span className="dd-studio-overlap-chip">Overlap</span>}
                        </div>

                        {isSelected && (
                          <div className="dd-studio-tile-actions" onPointerDown={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              aria-label="Duplicate widget"
                              title="Duplicate"
                              onClick={duplicateSelected}
                            >
                              <Icon name="copy" size={11} />
                            </button>
                            <button
                              type="button"
                              className="is-danger"
                              aria-label="Delete widget"
                              title="Remove"
                              onClick={deleteSelected}
                            >
                              <Icon name="trash" size={11} />
                            </button>
                          </div>
                        )}

                        <div
                          data-resize-handle="true"
                          className="dd-studio-resize-handle"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            selectWidget(w.id);
                            setActiveDragId(w.id);
                            dragRef.current = {
                              mode: 'resize',
                              widgetId: w.id,
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              origX: w.x,
                              origY: w.y,
                              origW: w.w,
                              origH: w.h,
                              snapshot: latestLayoutRef.current,
                              moved: false,
                            };
                          }}
                        />
                      </div>
                    );
                  })}
              </div>

              {/* Authentic Liquid Glass Bottom Dot-Pill Dock */}
              <div style={{ display: 'flex', justifyContent: 'center', flexShrink: 0 }}>
                <LiquidGlass radius={999} bevelDepth={8} scale={20} aberration={2} tint={0.07}>
                  <div className="dd-studio-phone-dock">
                    {visiblePages.map((p) => {
                      const active = p.id === page?.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          aria-label={`Switch to ${p.title}`}
                          title={p.title}
                          onClick={(e) => {
                            e.stopPropagation();
                            setActivePageId(p.id);
                            setSelectedWidgetId(null);
                          }}
                          className={`dd-studio-phone-dot ${active ? 'is-active' : ''}`}
                        />
                      );
                    })}
                  </div>
                </LiquidGlass>
              </div>
            </div>
            )}
          </div>
        </div>

        {/* Bottom Floating Studio Status Dock (inspired by Aceternity Floating Dock) */}
        <div className="dd-studio-bottom-dock">
          <div className="dd-row-sm" style={{ alignItems: 'center' }}>
            <span className="dd-label-sm dd-muted dd-tabular-nums">
              {page?.widgets.length ?? 0} widgets
            </span>
            <span style={{ opacity: 0.25 }}>·</span>
            <span className="dd-label-sm dd-muted dd-tabular-nums">
              {Math.round((filledCells / 144) * 100)}% canvas filled
            </span>
            {overlapIds.size > 0 && (
              <>
                <span style={{ opacity: 0.25 }}>·</span>
                <span className="dd-label-sm" style={{ color: 'var(--color-warning-red)' }}>
                  {overlapIds.size} overlapping
                </span>
              </>
            )}
            {selected && (
              <>
                <span style={{ opacity: 0.25 }}>·</span>
                <span className="dd-label-sm dd-accent dd-tabular-nums">
                  {selectedMeta?.label || selected.type} ({selected.x},{selected.y} · {selected.w}×{selected.h})
                </span>
              </>
            )}
          </div>

          <div className="dd-row-xs" style={{ alignItems: 'center' }}>
            <button
              type="button"
              className="dd-studio-chip-btn"
              disabled={!page || page.widgets.length === 0}
              onClick={handleAutoPack}
            >
              <Icon name="sparkles" size={12} />
              <span className="dd-label-sm">Auto-pack</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. RIGHT: Clean Widgets Library Drawer */}
      <GlassPanel className="dd-studio-drawer">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', padding: '2px 4px', flexShrink: 0 }}>
          <span className="dd-label-lg" style={{ color: 'var(--color-on-surface)', letterSpacing: '0.06em' }}>
            Widgets
          </span>
        </div>

        <div className="dd-studio-drawer-scroll">
            <div className="dd-glass-input dd-studio-search-box">
              <Icon name="search" size={14} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${WIDGET_LIBRARY.length} widgets...`}
                aria-label="Search widgets"
              />
              {search && (
                <button type="button" aria-label="Clear search" onClick={() => setSearch('')}>
                  ×
                </button>
              )}
            </div>

            <div className="dd-studio-cat-strip">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`dd-studio-cat-pill ${category === cat ? 'is-active' : ''}`}
                  onClick={() => setCategory(cat)}
                >
                  <span>{cat}</span>
                </button>
              ))}
            </div>

            <div className="dd-studio-library-list">
              {filteredWidgets.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  draggable
                  title={item.description}
                  onDragStart={() => {
                    draggedLibraryRef.current = item;
                  }}
                  onDragEnd={() => {
                    draggedLibraryRef.current = null;
                    setDropPreview(null);
                  }}
                  onClick={() => addWidget(item)}
                  className="dd-studio-lib-row"
                >
                  <span
                    className="dd-studio-lib-icon"
                    style={{
                      color: 'var(--color-accent)',
                      backgroundColor: 'rgba(var(--color-teal-rgb), 0.12)',
                      borderColor: 'rgba(var(--color-teal-rgb), 0.26)',
                    }}
                  >
                    <Icon name={item.icon} size={13} />
                  </span>
                  <span className="dd-studio-lib-title">{item.label}</span>
                  <span className="dd-studio-size-chip dd-tabular-nums">
                    {item.w}×{item.h}
                  </span>
                </button>
              ))}
            </div>
          </div>
      </GlassPanel>

      {pageMenu && (() => {
        const targetPage = pages.find((p) => p.id === pageMenu.pageId);
        if (!targetPage) return null;
        return createPortal(
          <div
            ref={pageMenuRef}
            role="menu"
            aria-label={`Options for ${targetPage.title}`}
            className="dd-ctx-menu"
            style={{ left: pageMenu.x, top: pageMenu.y }}
            onContextMenu={(e) => e.preventDefault()}
          >
            <div className="dd-ctx-header">
              <span className="dd-ctx-header-icon">
                <Icon name={(targetPage.icon as IconName) || 'grid'} size={12} />
              </span>
              <span className="dd-ctx-header-title">{targetPage.title}</span>
            </div>

            {pageMenu.view === 'actions' && (
              <CtxMenuList>
                <button
                  type="button"
                  role="menuitem"
                  className="dd-ctx-item"
                  onClick={() => {
                    setRenameDraft(targetPage.title);
                    setPageMenu((prev) => (prev ? { ...prev, view: 'rename' } : null));
                  }}
                >
                  <span className="dd-ctx-item-icon"><Icon name="note" size={14} /></span>
                  <span>Rename page</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="dd-ctx-item"
                  onClick={() => setPageMenu((prev) => (prev ? { ...prev, view: 'icons' } : null))}
                >
                  <span className="dd-ctx-item-icon"><Icon name="palette" size={14} /></span>
                  <span>Change icon</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={targetPage.widgets.length === 0}
                  className="dd-ctx-item"
                  onClick={() => {
                    clearPageById(targetPage.id);
                    setPageMenu(null);
                  }}
                >
                  <span className="dd-ctx-item-icon"><Icon name="x" size={14} /></span>
                  <span>Clear page</span>
                </button>
                <div className="dd-ctx-sep" />
                <button
                  type="button"
                  role="menuitem"
                  disabled={pages.length <= 1}
                  className="dd-ctx-item is-danger"
                  onClick={() => {
                    deletePage(targetPage.id);
                    setPageMenu(null);
                  }}
                >
                  <span className="dd-ctx-item-icon"><Icon name="trash" size={14} /></span>
                  <span>Delete page</span>
                </button>
              </CtxMenuList>
            )}

            {pageMenu.view === 'rename' && (
              <form
                className="dd-ctx-rename-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  commitPageRename();
                }}
              >
                <div className="dd-ctx-subhead">
                  <span>Rename</span>
                  <button
                    type="button"
                    className="dd-ctx-back-btn"
                    onClick={() => setPageMenu((prev) => (prev ? { ...prev, view: 'actions' } : null))}
                  >
                    Back
                  </button>
                </div>
                <input
                  ref={renameInputRef}
                  type="text"
                  className="dd-ctx-rename-input"
                  value={renameDraft}
                  maxLength={32}
                  aria-label="New page name"
                  onChange={(e) => setRenameDraft(e.target.value)}
                />
                <div className="dd-ctx-rename-actions">
                  <button
                    type="button"
                    className="dd-ctx-rename-btn"
                    onClick={() => setPageMenu(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="dd-ctx-rename-btn is-primary">
                    Save
                  </button>
                </div>
              </form>
            )}

            {pageMenu.view === 'icons' && (
              <>
                <div className="dd-ctx-subhead">
                  <span>Pick icon</span>
                  <button
                    type="button"
                    className="dd-ctx-back-btn"
                    onClick={() => setPageMenu((prev) => (prev ? { ...prev, view: 'actions' } : null))}
                  >
                    Back
                  </button>
                </div>
                <div className="dd-ctx-icon-grid">
                  {PAGE_ICONS.map((iconName) => {
                    const isCurrent = (targetPage.icon || 'grid') === iconName;
                    return (
                      <button
                        key={iconName}
                        type="button"
                        className={`dd-ctx-icon-cell ${isCurrent ? 'is-active' : ''}`}
                        aria-label={`Set icon to ${iconName}`}
                        onClick={() => setPageIcon(targetPage.id, iconName)}
                      >
                        <Icon name={iconName} size={15} />
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>,
          document.body,
        );
      })()}
      <UndoToast
        message={undoToast?.message ?? null}
        onUndo={() => {
          if (!undoToast) return;
          commitLayout(undoToast.snapshot);
          setActivePageId(undoToast.restorePageId);
          setUndoToast(null);
        }}
        onDismiss={() => setUndoToast(null)}
      />
    </div>
  );
}
