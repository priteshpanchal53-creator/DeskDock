import { useState } from 'react';
import { GlassPanel, GlassStrip } from '@shared/components';
import { Icon } from '@shared/icons';
import type { LayoutConfig, PageConfig, WidgetConfig } from '@shared/types';

export interface LayoutEditorViewProps {
  layout: LayoutConfig;
  onChangeLayout: (next: LayoutConfig) => void;
}

const LIBRARY_GROUPS: { title: string; items: { type: WidgetConfig['type']; label: string; w: number; h: number }[] }[] = [
  {
    title: 'PET',
    items: [{ type: 'pet', label: 'Desk Pet', w: 7, h: 12 }],
  },
  {
    title: 'USAGE',
    items: [
      { type: 'cpu_usage', label: 'CPU', w: 6, h: 5 },
      { type: 'gpu_usage', label: 'GPU', w: 6, h: 5 },
      { type: 'ram_usage', label: 'RAM', w: 6, h: 5 },
      { type: 'storage_usage', label: 'Storage', w: 6, h: 5 },
      { type: 'network_strip', label: 'Network Speed', w: 12, h: 2 },
    ],
  },
  {
    title: 'CONTROLS & INFO',
    items: [
      { type: 'shortcuts_grid', label: 'Shortcuts Grid', w: 12, h: 12 },
      { type: 'ai_usage_row', label: 'AI Usage', w: 12, h: 4 },
      { type: 'ai_permissions', label: 'AI Permissions', w: 12, h: 6 },
      { type: 'ai_sessions_strip', label: 'Active Sessions', w: 12, h: 2 },
      { type: 'clock', label: 'Clock', w: 5, h: 6 },
      { type: 'activity_status', label: 'PC Activity', w: 5, h: 6 },
    ],
  },
];

export function LayoutEditorView({ layout, onChangeLayout }: LayoutEditorViewProps) {
  const pages = [...layout.pages].sort((a, b) => a.order - b.order);
  const [activePageId, setActivePageId] = useState(pages[0]?.id ?? 'page_home');
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showGrid, setShowGrid] = useState(true);

  const page = pages.find((p) => p.id === activePageId) ?? pages[0];
  const selected = page?.widgets.find((w) => w.id === selectedWidgetId) ?? null;

  const updatePage = (updater: (p: PageConfig) => PageConfig) => {
    if (!page) return;
    onChangeLayout({
      ...layout,
      pages: layout.pages.map((p) => (p.id === page.id ? updater(p) : p)),
    });
  };

  const addWidget = (type: WidgetConfig['type'], label: string, w: number, h: number) => {
    const id = `w_${type}_${Date.now().toString(36)}`;
    const nextWidget: WidgetConfig = {
      id,
      type,
      x: 0,
      y: 0,
      w: Math.min(12, w),
      h: Math.min(12, h),
      label: label.toUpperCase(),
      style: { show_header: true, show_bevel: true, show_sublabels: true },
      config: {},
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
    if (!selected) return;
    const copyId = `${selected.id}_copy_${Date.now().toString(36)}`;
    updatePage((p) => ({ ...p, widgets: [...p.widgets, { ...selected, id: copyId }] }));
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
  };

  const query = search.trim().toLowerCase();

  return (
    <div className="dd-editor-wrap">
      {/* Left Widget Library */}
      <GlassPanel className="dd-editor-library">
        <h2 className="dd-label-lg dd-muted">WIDGET LIBRARY</h2>
        <div style={{ position: 'relative' }}>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search widgets..."
            aria-label="Search widgets"
            className="dd-glass-input dd-field-input"
            style={{ paddingLeft: 36 }}
          />
          <span
            style={{
              position: 'absolute',
              left: 10,
              top: 11,
              color: 'var(--color-on-surface-muted)',
              pointerEvents: 'none',
            }}
          >
            <Icon name="search" size={16} />
          </span>
        </div>

        <div className="dd-stack-md">
          {LIBRARY_GROUPS.map((group) => {
            const visible = group.items.filter((i) => !query || i.label.toLowerCase().includes(query));
            if (visible.length === 0) return null;
            return (
              <div key={group.title} className="dd-stack-sm">
                <span className="dd-label-sm dd-muted">{group.title}</span>
                {visible.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => addWidget(item.type, item.label, item.w, item.h)}
                    className="dd-glass-control dd-compact-btn"
                    style={{ width: '100%', justifyContent: 'space-between' }}
                  >
                    <span className="dd-body-md">{item.label}</span>
                    <Icon name="plus" size={16} />
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </GlassPanel>

      {/* Centre Canvas + Phone Frame */}
      <div className="dd-editor-centre">
        <div className="dd-row-sm" role="tablist" aria-label="Phone pages">
          <div className="dd-glass-control dd-row-sm" style={{ padding: 6 }}>
            {pages.map((p) => {
              const active = p.id === page?.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActivePageId(p.id);
                    setSelectedWidgetId(null);
                  }}
                  className={active ? 'dd-glass-accent-button dd-compact-btn' : 'dd-compact-btn'}
                  style={
                    active
                      ? { height: 34 }
                      : { height: 34, background: 'transparent', border: 'none', color: 'var(--color-on-surface-muted)' }
                  }
                >
                  <span className="dd-label-sm">{p.title}</span>
                </button>
              );
            })}
          </div>
          <button type="button" className="dd-glass-control dd-compact-btn" onClick={addPage}>
            <Icon name="plus" size={16} />
            <span className="dd-label-sm">Add page</span>
          </button>
        </div>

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
              {pages.slice(0, 4).map((p) => (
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

            <div className="dd-editor-grid">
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
                  <button
                    key={w.id}
                    type="button"
                    data-selected={isSelected ? 'true' : 'false'}
                    onClick={() => setSelectedWidgetId(w.id)}
                    className="dd-glass-panel dd-editor-widget-tile"
                    style={{
                      gridColumn: `${w.x + 1} / span ${Math.max(1, Math.min(12 - w.x, w.w))}`,
                      gridRow: `${w.y + 1} / span ${Math.max(1, Math.min(12 - w.y, w.h))}`,
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <span className="dd-label-sm dd-muted" style={{ fontSize: 'var(--text-micro-size)' }}>
                      {w.label || w.type}
                    </span>
                    <span className="dd-tabular-nums dd-muted">
                      {w.w}×{w.h}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <GlassStrip className="dd-toolbar-bar">
          <button
            type="button"
            disabled={!selected}
            className="dd-glass-control dd-compact-btn"
            onClick={duplicateSelected}
          >
            <Icon name="copy" size={16} />
            <span className="dd-label-sm">Duplicate</span>
          </button>
          <button
            type="button"
            disabled={!selected}
            className="dd-glass-danger-button dd-compact-btn"
            onClick={deleteSelected}
          >
            <Icon name="trash" size={16} />
            <span className="dd-label-sm">Delete</span>
          </button>
          <div className="dd-divider-v" aria-hidden="true" />
          <button
            type="button"
            className={showGrid ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
            onClick={() => setShowGrid((g) => !g)}
          >
            <span className="dd-label-sm">Grid: {showGrid ? 'On' : 'Off'}</span>
          </button>
          <a href="/" target="_blank" rel="noreferrer" className="dd-glass-control dd-compact-btn" style={{ textDecoration: 'none', color: 'var(--color-on-surface)' }}>
            <span className="dd-label-sm">Open Phone View</span>
          </a>
        </GlassStrip>
      </div>

      {/* Right Widget Settings Inspector */}
      <GlassPanel className="dd-editor-inspector">
        <div className="dd-card-header">
          <h2 className="dd-label-lg dd-muted">WIDGET SETTINGS</h2>
          <span className="dd-label-sm dd-accent">{selected ? selected.type : 'NONE'}</span>
        </div>

        {!selected ? (
          <p className="dd-body-md dd-muted">Select a widget inside the 12×12 phone canvas to edit its position, size, and label.</p>
        ) : (
          <div className="dd-stack-md">
            <label className="dd-stack-xs">
              <span className="dd-label-sm dd-muted">LABEL</span>
              <input
                type="text"
                value={selected.label ?? ''}
                onChange={(e) => updateSelected({ label: e.target.value })}
                className="dd-glass-input dd-field-input"
              />
            </label>

            <div className="dd-grid-2">
              <label className="dd-stack-xs">
                <span className="dd-label-sm dd-muted">POS X (0–11)</span>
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
                <span className="dd-label-sm dd-muted">POS Y (0–11)</span>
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
                <span className="dd-label-sm dd-muted">WIDTH (1–12)</span>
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
                <span className="dd-label-sm dd-muted">HEIGHT (1–12)</span>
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
        )}
      </GlassPanel>
    </div>
  );
}
