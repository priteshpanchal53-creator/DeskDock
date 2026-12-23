import { useEffect, useRef, useState } from 'react';
import { CustomPageGrid, GlassPanel } from '@shared/components';
import { Icon } from '@shared/icons';
import type { AiUsagePayload, LayoutConfig, PageConfig, StatsPayload, WidgetConfig } from '@shared/types';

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
  icon: string;
}

const WIDGET_LIBRARY: WidgetLibraryItem[] = [
  { type: 'media_player', label: 'Now playing', description: 'Artwork, title, progress bar, playback & volume', category: 'Media', w: 6, h: 6, icon: 'music' },
  { type: 'audio_devices', label: 'Audio & mic', description: 'Switch speakers/headphones, mic & view webcam', category: 'Media', w: 6, h: 6, icon: 'mic' },
  { type: 'trackpad', label: 'Trackpad', description: 'Touchpad cursor, tap-to-click & edge scroll', category: 'Controls', w: 6, h: 6, icon: 'mouse' },
  { type: 'keyboard', label: 'Keyboard', description: 'Type text & send keys to PC', category: 'Controls', w: 6, h: 6, icon: 'keyboard' },
  { type: 'browser_tabs', label: 'Browser tabs', description: 'Switch Chrome/Edge tabs (Prev, Next, New, #1–4)', category: 'Controls', w: 6, h: 5, icon: 'globe' },
  { type: 'discord_controls', label: 'Discord controls', description: 'Mute & deafen Discord hotkeys (Ctrl+Shift+M / D)', category: 'Controls', w: 6, h: 4, icon: 'mic' },
  { type: 'clipboard_history', label: 'Clipboard history', description: 'Opt-in last 10 copied texts; tap to copy', category: 'Controls', w: 6, h: 6, icon: 'clipboard' },
  { type: 'computer_time', label: 'Computer time', description: 'Foreground app time in this session', category: 'System', w: 6, h: 5, icon: 'activity' },
  { type: 'ai_quotas', label: 'AI quotas', description: 'Dual 5-hour & weekly circular quota rings', category: 'AI', w: 12, h: 6, icon: 'sparkles' },
  { type: 'ai_usage_row', label: 'AI usage', description: 'All connected AI tools quota overview', category: 'AI', w: 12, h: 5, icon: 'terminal' },
  { type: 'ai_permissions', label: 'AI permissions', description: 'Approve or deny local AI tool requests', category: 'AI', w: 12, h: 6, icon: 'check' },
  { type: 'ai_sessions_strip', label: 'Active sessions', description: 'Live running AI tool sessions bar', category: 'AI', w: 12, h: 2, icon: 'activity' },
  { type: 'pet', label: 'Desk pet', description: 'Animated companion mirroring PC state', category: 'Time', w: 6, h: 12, icon: 'home' },
  { type: 'clock', label: 'Clock', description: 'Large digital clock & date tile', category: 'Time', w: 5, h: 6, icon: 'home' },
  { type: 'activity_status', label: 'PC activity', description: 'Current foreground app & load headline', category: 'Time', w: 5, h: 6, icon: 'activity' },
  { type: 'cpu_usage', label: 'CPU', description: 'Processor usage % & live sparkline', category: 'System', w: 6, h: 5, icon: 'cpu' },
  { type: 'gpu_usage', label: 'GPU', description: 'Graphics usage % & VRAM bar', category: 'System', w: 6, h: 5, icon: 'gpu' },
  { type: 'ram_usage', label: 'RAM', description: 'Memory used GiB & segmented bar', category: 'System', w: 6, h: 5, icon: 'ram' },
  { type: 'storage_usage', label: 'Storage', description: 'Drive capacity & read/write speed', category: 'System', w: 6, h: 5, icon: 'storage' },
  { type: 'network_strip', label: 'Network speed', description: 'Download / upload Mbps strip', category: 'System', w: 12, h: 2, icon: 'network' },
  { type: 'processes', label: 'Top processes', description: 'Top CPU & RAM apps running on PC', category: 'System', w: 6, h: 6, icon: 'activity' },
  { type: 'shortcuts_grid', label: 'Shortcuts grid', description: 'Paginated allowlisted PC action buttons', category: 'Controls', w: 12, h: 12, icon: 'grid' },
  { type: 'notes', label: 'Quick note', description: 'Custom desk note or reminder card', category: 'Controls', w: 6, h: 6, icon: 'note' },
];

const CATEGORIES: WidgetCategory[] = ['All', 'System', 'AI', 'Media', 'Controls', 'Time'];

const PREVIEW_STATS: StatsPayload = {
  cpu: { name: 'Preview CPU', usage_pct: 28, clock_ghz: 4.1, history: [18, 24, 31, 26, 28] },
  gpu: { name: 'Preview GPU', usage_pct: 19, vram_used_gb: 2.4, vram_total_gb: 8.0 },
  ram: { usage_pct: 46, used_gb: 14.7, total_gb: 32.0 },
  storage: [{ id: 'c', label: 'C: Drive', used_gb: 240, total_gb: 512, usage_pct: 47, read_mbps: 12, write_mbps: 4 }],
  network: { adapter_name: 'Wi-Fi', down_mbps: 42.5, up_mbps: 8.1 },
  processes: [
    { name: 'DeskDockAgent.exe', cpu_pct: 1.2, ram_mb: 68 },
    { name: 'msedge.exe', cpu_pct: 6.4, ram_mb: 420 },
  ],
};

const PREVIEW_AI: AiUsagePayload = {
  tools: [
    { id: 'antigravity', name: 'ANTIGRAVITY', status: 'connected', usage_pct: 4, session_pct: 4, weekly_pct: 47, reset_in_sec: 16980, weekly_reset_in_sec: 342000, burn_rate_pct_hr: 1.6, plan_label: 'Pro', updated_ago_sec: 10, handling: 'ask_phone' },
  ],
  sessions: [{ tool_id: 'antigravity', tool_name: 'Antigravity', label: 'Antigravity active' }],
};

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

export function LayoutEditorView({ layout, onChangeLayout }: LayoutEditorViewProps) {
  const pages = [...layout.pages].sort((a, b) => a.order - b.order);
  const [activePageId, setActivePageId] = useState(pages[0]?.id ?? 'page_home');
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<WidgetCategory>('All');
  const [showGrid, setShowGrid] = useState(true);
  const [canvasMode, setCanvasMode] = useState<'layout' | 'preview'>('layout');
  const [inspectorTab, setInspectorTab] = useState<'settings' | 'appearance'>('settings');

  const gridRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<{
    mode: 'move' | 'resize';
    widgetId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const page = pages.find((p) => p.id === activePageId) ?? pages[0];
  const selected = page?.widgets.find((w) => w.id === selectedWidgetId) ?? null;
  const selectedMeta = selected ? WIDGET_LIBRARY.find((m) => m.type === selected.type) : null;

  const updatePage = (updater: (p: PageConfig) => PageConfig) => {
    if (!page) return;
    onChangeLayout({
      ...layout,
      pages: layout.pages.map((p) => (p.id === page.id ? updater(p) : p)),
    });
  };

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

      onChangeLayout({
        ...layout,
        pages: layout.pages.map((p) => {
          if (p.id !== page.id) return p;
          return {
            ...p,
            widgets: p.widgets.map((w) => {
              if (w.id !== drag.widgetId) return w;
              if (drag.mode === 'move') {
                const nx = Math.max(0, Math.min(12 - w.w, drag.origX + dx));
                const ny = Math.max(0, Math.min(12 - w.h, drag.origY + dy));
                return { ...w, x: nx, y: ny };
              }
              const nw = Math.max(2, Math.min(12 - w.x, drag.origW + dx));
              const nh = Math.max(2, Math.min(12 - w.y, drag.origH + dy));
              return { ...w, w: nw, h: nh };
            }),
          };
        }),
      });
    };

    const onPointerUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [layout, onChangeLayout, page]);

  const addWidget = (item: WidgetLibraryItem) => {
    if (!page) return;
    const id = `w_${item.type}_${Date.now().toString(36)}`;
    const w = Math.min(12, item.w);
    const h = Math.min(12, item.h);
    const pos = findFirstFreeSlot(page.widgets, w, h);
    const nextWidget: WidgetConfig = {
      id,
      type: item.type,
      x: pos.x,
      y: pos.y,
      w,
      h,
      label: item.label.toUpperCase(),
      style: { show_header: true, show_bevel: true, show_sublabels: true },
      config: item.type === 'notes' ? { text: 'Type your desk note here...' } : {},
    };
    updatePage((p) => ({ ...p, widgets: [...p.widgets, nextWidget] }));
    setSelectedWidgetId(id);
  };

  const updateSelected = (patch: Partial<WidgetConfig>) => {
    if (!selected) return;
    updatePage((p) => ({
      ...p,
      widgets: p.widgets.map((w) => (w.id === selected.id ? { ...w, ...patch } : w)),
    }));
  };

  const deleteSelected = () => {
    if (!selected) return;
    updatePage((p) => ({ ...p, widgets: p.widgets.filter((w) => w.id !== selected.id) }));
    setSelectedWidgetId(null);
  };

  const duplicateSelected = () => {
    if (!selected || !page) return;
    const copyId = `${selected.id}_copy_${Date.now().toString(36)}`;
    const pos = findFirstFreeSlot(page.widgets, selected.w, selected.h);
    updatePage((p) => ({ ...p, widgets: [...p.widgets, { ...selected, id: copyId, x: pos.x, y: pos.y }] }));
    setSelectedWidgetId(copyId);
  };

  const addPage = () => {
    const id = `page_${Date.now().toString(36)}`;
    const nextPage: PageConfig = {
      id,
      title: `Page ${pages.length + 1}`,
      icon: 'grid',
      order: pages.length,
      backdrop_shapes: [
        { kind: 'circle', color_token: 'accent-teal', x_pct: 78, y_pct: 36, w_px: 180, h_px: 180, radius_token: 'full' },
      ],
      widgets: [],
    };
    onChangeLayout({ ...layout, pages: [...layout.pages, nextPage] });
    setActivePageId(id);
    setSelectedWidgetId(null);
  };

  const deletePage = (targetId: string) => {
    if (pages.length <= 1) return;
    const remaining = pages.filter((p) => p.id !== targetId).map((p, idx) => ({ ...p, order: idx }));
    onChangeLayout({ ...layout, pages: remaining });
    if (activePageId === targetId) {
      setActivePageId(remaining[0]?.id ?? '');
      setSelectedWidgetId(null);
    }
  };

  const movePageOrder = (targetId: string, dir: -1 | 1) => {
    const idx = pages.findIndex((p) => p.id === targetId);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= pages.length) return;
    const copy = [...pages];
    [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
    onChangeLayout({
      ...layout,
      pages: copy.map((p, i) => ({ ...p, order: i })),
    });
  };

  const makeHomePage = (targetId: string) => {
    const target = pages.find((p) => p.id === targetId);
    if (!target) return;
    const others = pages.filter((p) => p.id !== targetId);
    onChangeLayout({
      ...layout,
      pages: [target, ...others].map((p, i) => ({ ...p, order: i })),
    });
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

  const importLayout = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as LayoutConfig;
      if (parsed && Array.isArray(parsed.pages) && parsed.pages.length > 0 && parsed.grid) {
        onChangeLayout(parsed);
        setActivePageId(parsed.pages[0].id);
        setSelectedWidgetId(null);
      }
    } catch {
      // Ignore invalid JSON file.
    }
  };

  const query = search.trim().toLowerCase();
  const filteredWidgets = WIDGET_LIBRARY.filter((item) => {
    if (category !== 'All' && item.category !== category) return false;
    if (query && !item.label.toLowerCase().includes(query) && !item.description.toLowerCase().includes(query)) {
      return false;
    }
    return true;
  });

  return (
    <div className="dd-editor-wrap">
      {/* Left Pages Sidebar (PhoneBox-style) */}
      <GlassPanel className="dd-editor-pages-sidebar">
        <div className="dd-card-header">
          <h2 className="dd-label-lg dd-muted">PAGES</h2>
          <span className="dd-label-sm dd-muted">{pages.length}</span>
        </div>

        <div className="dd-stack-xs" style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          {pages.map((p, idx) => {
            const active = p.id === page?.id;
            return (
              <div
                key={p.id}
                data-active={active ? 'true' : 'false'}
                className="dd-editor-page-item"
                onClick={() => {
                  setActivePageId(p.id);
                  setSelectedWidgetId(null);
                }}
              >
                <div className="dd-row-sm" style={{ alignItems: 'center', minWidth: 0, flex: 1 }}>
                  <Icon name={p.icon} size={14} />
                  <span className="dd-body-md" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.title}
                  </span>
                </div>
                <div className="dd-row-xs" style={{ alignItems: 'center' }} onClick={(e) => e.stopPropagation()}>
                  <span className="dd-label-sm dd-muted" style={{ fontSize: 10 }}>
                    {p.widgets.length}
                  </span>
                  <button
                    type="button"
                    className="dd-compact-btn"
                    style={{ padding: '2px 4px', height: 22, background: 'transparent', border: 'none', color: 'var(--color-on-surface-muted)' }}
                    aria-label={`Move ${p.title} up`}
                    disabled={idx === 0}
                    onClick={() => movePageOrder(p.id, -1)}
                  >
                    <Icon name="chevron_up" size={12} />
                  </button>
                  <button
                    type="button"
                    className="dd-compact-btn"
                    style={{ padding: '2px 4px', height: 22, background: 'transparent', border: 'none', color: 'var(--color-on-surface-muted)' }}
                    aria-label={`Move ${p.title} down`}
                    disabled={idx === pages.length - 1}
                    onClick={() => movePageOrder(p.id, 1)}
                  >
                    <Icon name="chevron_down" size={12} />
                  </button>
                  {pages.length > 1 && (
                    <button
                      type="button"
                      className="dd-compact-btn"
                      style={{ padding: '2px 4px', height: 22, background: 'transparent', border: 'none', color: 'var(--color-warning-red)' }}
                      aria-label={`Delete ${p.title}`}
                      onClick={() => deletePage(p.id)}
                    >
                      <Icon name="trash" size={12} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <button type="button" className="dd-glass-control dd-compact-btn" style={{ width: '100%', justifyContent: 'center' }} onClick={addPage}>
          <Icon name="plus" size={15} />
          <span className="dd-label-sm">New page</span>
        </button>

        <div className="dd-row-sm">
          <button type="button" className="dd-glass-control dd-compact-btn" style={{ flex: 1, justifyContent: 'center' }} onClick={() => fileInputRef.current?.click()}>
            <span className="dd-label-sm">Import</span>
          </button>
          <button type="button" className="dd-glass-control dd-compact-btn" style={{ flex: 1, justifyContent: 'center' }} onClick={exportLayout}>
            <span className="dd-label-sm">Export</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importLayout(f);
              e.target.value = '';
            }}
          />
        </div>
      </GlassPanel>

      {/* Main Editor Column: Top Bar + Phone Canvas + Bottom Two Cards */}
      <div className="dd-editor-main">
        {/* Top Page Controls Bar */}
        <GlassPanel style={{ padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div className="dd-row-sm" style={{ alignItems: 'center' }}>
            <Icon name={page?.icon ?? 'grid'} size={16} />
            <input
              type="text"
              value={page?.title ?? ''}
              aria-label="Page title"
              onChange={(e) => updatePage((p) => ({ ...p, title: e.target.value }))}
              className="dd-glass-input dd-field-input"
              style={{ width: 150, height: 32, padding: '4px 10px' }}
            />
            <button
              type="button"
              className={!page?.hidden ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
              style={{ height: 32 }}
              onClick={() => updatePage((p) => ({ ...p, hidden: !p.hidden }))}
            >
              <span className="dd-label-sm">{page?.hidden ? 'Hidden' : 'Shown'}</span>
            </button>
            <button
              type="button"
              className="dd-glass-control dd-compact-btn"
              style={{ height: 32 }}
              disabled={page?.order === 0}
              onClick={() => page && makeHomePage(page.id)}
            >
              <span className="dd-label-sm">{page?.order === 0 ? 'Home page' : 'Make home page'}</span>
            </button>
            {pages.length > 1 && page && (
              <button
                type="button"
                className="dd-glass-danger-button dd-compact-btn"
                style={{ height: 32 }}
                onClick={() => deletePage(page.id)}
              >
                <Icon name="trash" size={14} />
                <span className="dd-label-sm">Delete page</span>
              </button>
            )}
          </div>

          <div className="dd-row-sm" style={{ alignItems: 'center' }}>
            <button
              type="button"
              className={canvasMode === 'layout' ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
              style={{ height: 32 }}
              onClick={() => setCanvasMode('layout')}
            >
              <span className="dd-label-sm">Layout</span>
            </button>
            <button
              type="button"
              className={canvasMode === 'preview' ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
              style={{ height: 32 }}
              onClick={() => setCanvasMode('preview')}
            >
              <span className="dd-label-sm">Live preview</span>
            </button>
            <button
              type="button"
              className={showGrid ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
              style={{ height: 32 }}
              onClick={() => setShowGrid((g) => !g)}
            >
              <span className="dd-label-sm">Grid</span>
            </button>
          </div>
        </GlassPanel>

        {/* Centre Landscape Phone Frame */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div className="dd-phone-frame">
            <div className="dd-phone-screen">
              <div
                className="dd-backdrop-shape"
                style={{ right: 20, top: 12, width: 88, height: 48, borderRadius: 'var(--radius-xl)', backgroundColor: 'var(--color-accent-amber)' }}
              />
              <div
                className="dd-backdrop-shape"
                style={{ left: 60, bottom: 10, width: 88, height: 52, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-accent-teal)' }}
              />

              <div className="dd-phone-mini-rail dd-glass-rail">
                {pages.filter((p) => !p.hidden).slice(0, 5).map((p) => (
                  <span
                    key={p.id}
                    className={p.id === page?.id ? 'dd-glass-pill-active' : ''}
                    style={{
                      width: 26,
                      height: 26,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: p.id === page?.id ? 'var(--color-accent)' : 'var(--color-on-surface-muted)',
                    }}
                  >
                    <Icon name={p.icon} size={13} />
                  </span>
                ))}
              </div>

              {canvasMode === 'preview' && page ? (
                <div style={{ flex: 1, padding: 10, zIndex: 'var(--z-content)', minWidth: 0, minHeight: 0 }}>
                  <CustomPageGrid
                    page={page}
                    stats={PREVIEW_STATS}
                    activity={{ state: 'idle', foreground_app: 'DeskDock', idle_sec: 0, load_level: 'normal', headline: 'Preview mode', subline: 'Live widgets' }}
                    shortcuts={[]}
                    pressedStates={{}}
                    aiUsage={PREVIEW_AI}
                    aiPermissions={[]}
                    clockFormat={layout.settings.clock_format}
                    connected={true}
                  />
                </div>
              ) : (
                <div ref={gridRef} className="dd-editor-grid">
                  {showGrid && (
                    <div className="dd-editor-grid-bg" aria-hidden="true">
                      {Array.from({ length: 144 }).map((_, i) => (
                        <div key={i} className="dd-editor-grid-cell" />
                      ))}
                    </div>
                  )}

                  {page?.widgets.map((w) => {
                    const isSelected = w.id === selectedWidgetId;
                    return (
                      <div
                        key={w.id}
                        role="button"
                        tabIndex={0}
                        data-selected={isSelected ? 'true' : 'false'}
                        onClick={() => setSelectedWidgetId(w.id)}
                        onPointerDown={(e) => {
                          if ((e.target as HTMLElement).dataset.resizeHandle === 'true') return;
                          setSelectedWidgetId(w.id);
                          dragRef.current = {
                            mode: 'move',
                            widgetId: w.id,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            origX: w.x,
                            origY: w.y,
                            origW: w.w,
                            origH: w.h,
                          };
                        }}
                        className="dd-glass-panel dd-editor-widget-tile"
                        style={{
                          gridColumn: `${w.x + 1} / span ${Math.max(1, Math.min(12 - w.x, w.w))}`,
                          gridRow: `${w.y + 1} / span ${Math.max(1, Math.min(12 - w.y, w.h))}`,
                          borderRadius: 'var(--radius-sm)',
                          cursor: 'grab',
                          userSelect: 'none',
                        }}
                      >
                        <span className="dd-label-sm dd-muted" style={{ fontSize: 'var(--text-micro-size)' }}>
                          {w.label || w.type}
                        </span>
                        <span className="dd-tabular-nums dd-muted">
                          {w.w}×{w.h}
                        </span>
                        <div
                          data-resize-handle="true"
                          className="dd-editor-resize-handle"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setSelectedWidgetId(w.id);
                            dragRef.current = {
                              mode: 'resize',
                              widgetId: w.id,
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              origX: w.x,
                              origY: w.y,
                              origW: w.w,
                              origH: w.h,
                            };
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <p className="dd-body-md dd-muted" style={{ textAlign: 'center', fontSize: 12, margin: 0 }}>
          Drag a widget to move it, drag its bottom-right corner to resize, or click a widget to edit its options below.
        </p>

        {/* Bottom Two Cards (Selected Widget + Add a Widget) */}
        <div className="dd-editor-bottom-cards">
          {/* Bottom-Left: Selected Widget Inspector */}
          <GlassPanel className="dd-editor-bottom-card">
            <div className="dd-card-header">
              <div>
                <h3 className="dd-label-lg" style={{ color: 'var(--color-on-surface)' }}>
                  {selected ? selectedMeta?.label || selected.type : 'Widget'}
                </h3>
                <p className="dd-body-md dd-muted" style={{ fontSize: 12, margin: 0 }}>
                  {selected ? selectedMeta?.description || 'Edit widget layout & appearance' : 'Click any widget on the grid above'}
                </p>
              </div>
              {selected && (
                <div className="dd-row-xs">
                  <button type="button" className="dd-glass-control dd-compact-btn" style={{ height: 30 }} onClick={duplicateSelected}>
                    <span className="dd-label-sm">Duplicate</span>
                  </button>
                  <button type="button" className="dd-glass-danger-button dd-compact-btn" style={{ height: 30 }} onClick={deleteSelected}>
                    <span className="dd-label-sm">Remove</span>
                  </button>
                </div>
              )}
            </div>

            {selected && (
              <>
                <div className="dd-row-sm">
                  <button
                    type="button"
                    className={inspectorTab === 'settings' ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
                    style={{ height: 28 }}
                    onClick={() => setInspectorTab('settings')}
                  >
                    <span className="dd-label-sm">Settings</span>
                  </button>
                  <button
                    type="button"
                    className={inspectorTab === 'appearance' ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
                    style={{ height: 28 }}
                    onClick={() => setInspectorTab('appearance')}
                  >
                    <span className="dd-label-sm">Appearance</span>
                  </button>
                </div>

                {inspectorTab === 'settings' ? (
                  <div className="dd-stack-sm">
                    <label className="dd-stack-xs">
                      <span className="dd-label-sm dd-muted">LABEL</span>
                      <input
                        type="text"
                        value={selected.label ?? ''}
                        onChange={(e) => updateSelected({ label: e.target.value })}
                        className="dd-glass-input dd-field-input"
                      />
                    </label>
                    {selected.type === 'notes' && (
                      <label className="dd-stack-xs">
                        <span className="dd-label-sm dd-muted">NOTE TEXT</span>
                        <input
                          type="text"
                          value={typeof selected.config?.text === 'string' ? selected.config.text : ''}
                          onChange={(e) => updateSelected({ config: { ...selected.config, text: e.target.value } })}
                          className="dd-glass-input dd-field-input"
                        />
                      </label>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
                      <label className="dd-stack-xs">
                        <span className="dd-label-sm dd-muted">Column</span>
                        <input
                          type="number"
                          min={0}
                          max={11}
                          value={selected.x}
                          onChange={(e) => updateSelected({ x: Math.max(0, Math.min(11, Number(e.target.value) || 0)) })}
                          className="dd-glass-input dd-field-input dd-tabular-nums"
                        />
                      </label>
                      <label className="dd-stack-xs">
                        <span className="dd-label-sm dd-muted">Row</span>
                        <input
                          type="number"
                          min={0}
                          max={11}
                          value={selected.y}
                          onChange={(e) => updateSelected({ y: Math.max(0, Math.min(11, Number(e.target.value) || 0)) })}
                          className="dd-glass-input dd-field-input dd-tabular-nums"
                        />
                      </label>
                      <label className="dd-stack-xs">
                        <span className="dd-label-sm dd-muted">Width</span>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          value={selected.w}
                          onChange={(e) => updateSelected({ w: Math.max(1, Math.min(12, Number(e.target.value) || 1)) })}
                          className="dd-glass-input dd-field-input dd-tabular-nums"
                        />
                      </label>
                      <label className="dd-stack-xs">
                        <span className="dd-label-sm dd-muted">Height</span>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          value={selected.h}
                          onChange={(e) => updateSelected({ h: Math.max(1, Math.min(12, Number(e.target.value) || 1)) })}
                          className="dd-glass-input dd-field-input dd-tabular-nums"
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="dd-row-sm" style={{ flexWrap: 'wrap' }}>
                    {(['show_header', 'show_bevel', 'show_sublabels'] as const).map((flag) => {
                      const active = selected.style?.[flag] ?? true;
                      return (
                        <button
                          key={flag}
                          type="button"
                          className={active ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
                          onClick={() => updateSelected({ style: { ...selected.style, [flag]: !active } })}
                        >
                          <span className="dd-label-sm">{flag.replace('show_', 'Show ')}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </GlassPanel>

          {/* Bottom-Right: Add a Widget */}
          <GlassPanel className="dd-editor-bottom-card">
            <div className="dd-card-header">
              <div>
                <h3 className="dd-label-lg" style={{ color: 'var(--color-on-surface)' }}>
                  Add a widget
                </h3>
                <p className="dd-body-md dd-muted" style={{ fontSize: 12, margin: 0 }}>
                  Click a widget to place it in the first free slot.
                </p>
              </div>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${WIDGET_LIBRARY.length} widgets...`}
                aria-label="Search widgets"
                className="dd-glass-input dd-field-input"
                style={{ width: 165, height: 30, padding: '4px 10px' }}
              />
            </div>

            <div className="dd-row-xs" style={{ flexWrap: 'wrap' }}>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={category === cat ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
                  style={{ height: 26, padding: '0 10px' }}
                  onClick={() => setCategory(cat)}
                >
                  <span className="dd-label-sm">{cat}</span>
                </button>
              ))}
            </div>

            <div className="dd-editor-widget-grid">
              {filteredWidgets.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => addWidget(item)}
                  className="dd-glass-control dd-compact-btn"
                  style={{ justifyContent: 'space-between', padding: '8px 10px', height: 'auto' }}
                >
                  <div className="dd-row-sm" style={{ alignItems: 'center', minWidth: 0 }}>
                    <Icon name={item.icon} size={15} />
                    <span className="dd-body-md" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.label}
                    </span>
                  </div>
                  <Icon name="plus" size={14} />
                </button>
              ))}
            </div>
          </GlassPanel>
        </div>
      </div>
    </div>
  );
}
