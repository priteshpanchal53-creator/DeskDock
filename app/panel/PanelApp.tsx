import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '@shared/icons';
import type { IconName, LayoutConfig, PetStyle, ThemeConfig, WidgetConfig } from '@shared/types';
import { applyThemeToDocument } from '@shared/wsClient';
import { DEFAULT_PHONE_LAYOUT } from '@phone/defaultData';
import { AiToolsView } from './views/AiToolsView';
import { AppsView } from './views/AppsView';
import { DevicesSettingsView } from './views/DevicesSettingsView';
import { LayoutEditorView } from './views/LayoutEditorView';
import { PetsView } from './views/PetsView';
import { ShortcutsView, type AdminShortcut } from './views/ShortcutsView';
import { ThemesView } from './views/ThemesView';
import { WidgetsView } from './views/WidgetsView';
import './panel.css';

type PanelTab = 'layout' | 'widgets' | 'pets' | 'themes' | 'shortcuts' | 'ai' | 'apps' | 'devices';

const NAV_ITEMS: { id: PanelTab; label: string; icon: IconName }[] = [
  { id: 'layout', label: 'Layout Editor', icon: 'layout' },
  { id: 'widgets', label: 'Widgets', icon: 'grid' },
  { id: 'pets', label: 'Pets', icon: 'sparkles' },
  { id: 'themes', label: 'Themes', icon: 'palette' },
  { id: 'shortcuts', label: 'Shortcuts', icon: 'bolt' },
  { id: 'ai', label: 'AI Tools', icon: 'terminal' },
  { id: 'apps', label: 'Apps', icon: 'apps' },
  { id: 'devices', label: 'Devices & Settings', icon: 'phone' },
];

const DEFAULT_THEME: ThemeConfig = {
  schema_version: 1,
  preset: 'charcoal-glass',
  accent_token: 'accent-teal',
  glass_blur_px: 24,
  glass_opacity: 0.09,
  glass_border_highlight: 0.26,
  corner_radius_px: 24,
  font_family: 'Inter',
  glass_fallback: false,
};

export function PanelApp() {
  const [tab, setTab] = useState<PanelTab>('layout');
  const [layout, setLayout] = useState<LayoutConfig>(DEFAULT_PHONE_LAYOUT);
  const [theme, setTheme] = useState<ThemeConfig>(DEFAULT_THEME);
  const [shortcuts, setShortcuts] = useState<AdminShortcut[]>([]);
  const [connectedCount, setConnectedCount] = useState(0);
  const [saveStatus, setSaveStatus] = useState('');
  const navTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [navGlide, setNavGlide] = useState<{ top: number; height: number; ready: boolean }>({ top: 0, height: 44, ready: false });

  useLayoutEffect(() => {
    const btn = navTabRefs.current[tab];
    if (btn) {
      setNavGlide({ top: btn.offsetTop, height: btn.offsetHeight, ready: true });
    }
  }, [tab]);

  const loadInitial = useCallback(async () => {
    try {
      const [lRes, tRes, sRes, hRes] = await Promise.all([
        fetch('/api/layout'),
        fetch('/api/theme'),
        fetch('/api/shortcuts'),
        fetch('/health'),
      ]);
      if (lRes.ok) setLayout((await lRes.json()) as LayoutConfig);
      if (tRes.ok) {
        const loadedTheme = (await tRes.json()) as ThemeConfig;
        setTheme(loadedTheme);
        applyThemeToDocument(loadedTheme);
      }
      if (sRes.ok) setShortcuts(((await sRes.json()) as { shortcuts: AdminShortcut[] }).shortcuts);
      if (hRes.ok) setConnectedCount(((await hRes.json()) as { connected_clients: number }).connected_clients);
    } catch {
      // Agent offline.
    }
  }, []);

  useEffect(() => {
    void loadInitial();
    const id = window.setInterval(async () => {
      try {
        const res = await fetch('/health');
        if (res.ok) setConnectedCount(((await res.json()) as { connected_clients: number }).connected_clients);
      } catch {
        setConnectedCount(0);
      }
    }, 3000);
    return () => window.clearInterval(id);
  }, [loadInitial]);

  const handleThemeChange = (next: ThemeConfig) => {
    setTheme(next);
    applyThemeToDocument(next);
  };

  const handlePublish = async () => {
    setSaveStatus('Saving...');
    try {
      const [lRes, tRes] = await Promise.all([
        fetch('/api/layout', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(layout),
        }),
        fetch('/api/theme', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(theme),
        }),
      ]);
      if (lRes.ok && tRes.ok) {
        setSaveStatus('Published live');
      } else {
        setSaveStatus('Save failed');
      }
    } catch {
      setSaveStatus('Agent offline');
    }
    window.setTimeout(() => setSaveStatus(''), 2500);
  };

  const handleAddFromGallery = (type: WidgetConfig['type'], label: string, w: number, h: number) => {
    const firstPage = layout.pages[0];
    if (!firstPage) return;
    const widget: WidgetConfig = {
      id: `w_${type}_${Date.now().toString(36)}`,
      type,
      x: 0,
      y: 0,
      w: Math.min(12, w),
      h: Math.min(12, h),
      label: label.toUpperCase(),
      style: { show_header: true, show_bevel: true, show_sublabels: true },
      config: {},
    };
    setLayout({
      ...layout,
      pages: layout.pages.map((p, idx) => (idx === 0 ? { ...p, widgets: [...p.widgets, widget] } : p)),
    });
    setTab('layout');
  };

  const handleSaveShortcut = async (sc: AdminShortcut) => {
    const res = await fetch('/api/shortcuts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sc),
    });
    if (res.ok) {
      const refresh = await fetch('/api/shortcuts');
      if (refresh.ok) setShortcuts(((await refresh.json()) as { shortcuts: AdminShortcut[] }).shortcuts);
    }
  };

  const handleDeleteShortcut = async (id: string) => {
    const res = await fetch(`/api/shortcuts/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      setShortcuts((prev) => prev.filter((s) => s.id !== id));
    }
  };

  const publishLayoutSettings = async (patch: Partial<LayoutConfig['settings']>, label: string) => {
    const nextLayout: LayoutConfig = {
      ...layout,
      settings: {
        ...layout.settings,
        ...patch,
      },
    };
    setLayout(nextLayout);
    setSaveStatus(label);
    try {
      const res = await fetch('/api/layout', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextLayout),
      });
      setSaveStatus(res.ok ? 'Published live' : 'Save failed');
    } catch {
      setSaveStatus('Agent offline');
    }
    window.setTimeout(() => setSaveStatus(''), 2500);
  };

  const handleSelectPet = (petStyle: PetStyle) => publishLayoutSettings({ pet_style: petStyle }, 'Publishing pet...');
  const handleToggleStateStrip = (show: boolean) =>
    publishLayoutSettings({ show_pet_state_strip: show }, 'Updating pet bar...');

  return (
    <div className="dd-panel-root">
      <div
        className="dd-backdrop-shape"
        style={{ left: 680, top: 8, width: 128, height: 52, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-accent-teal)' }}
      />
      <div
        className="dd-backdrop-shape"
        style={{ left: 260, bottom: 10, width: 128, height: 48, borderRadius: 'var(--radius-xl)', backgroundColor: 'var(--color-accent-amber)' }}
      />

      <aside className="dd-panel-sidebar dd-glass-rail">
        <div className="dd-stack-lg">
          <div className="dd-panel-brand">
            <div className="dd-icon-box dd-glass-input" style={{ width: 36, height: 36, color: 'var(--color-accent)' }}>
              <Icon name="logo" size={18} />
            </div>
            <span className="dd-headline-md">DeskDock</span>
          </div>

          <nav aria-label="Control panel navigation" className="dd-panel-nav">
            {navGlide.ready && (
              <div
                className="dd-glass-pill-active dd-nav-glide"
                aria-hidden="true"
                style={{ transform: `translateY(${navGlide.top}px)`, height: `${navGlide.height}px` }}
              />
            )}
            {NAV_ITEMS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    navTabRefs.current[item.id] = el;
                  }}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setTab(item.id)}
                  className={`dd-panel-nav-btn ${active ? 'is-active' : ''}`.trim()}
                >
                  <span style={active ? { color: 'var(--color-accent)', display: 'inline-flex' } : { display: 'inline-flex' }}>
                    <Icon name={item.icon} size={18} />
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="dd-card-header" style={{ padding: '0 8px' }}>
          <span className="dd-label-sm dd-muted">v0.2.0</span>
          <span className="dd-label-sm dd-accent">PC PANEL</span>
        </div>
      </aside>

      <div className="dd-panel-main">
        <header className="dd-panel-topbar dd-glass-strip" style={{ borderRadius: 0 }}>
          <div className="dd-row-lg">
            <div className="dd-row-sm">
              <span
                className="dd-dot"
                style={{
                  backgroundColor: connectedCount > 0 ? 'var(--color-accent)' : 'var(--color-on-surface-subtle)',
                }}
              />
              <span className="dd-title-md">
                {connectedCount > 0 ? `${connectedCount} phone${connectedCount === 1 ? '' : 's'} connected` : 'No phone connected'}
              </span>
            </div>
            <div className="dd-divider-v" aria-hidden="true" />
            <a href="/" target="_blank" rel="noreferrer" className="dd-body-md dd-accent" style={{ textDecoration: 'none' }}>
              Open Phone Companion
            </a>
          </div>

          <div className="dd-row-md">
            {saveStatus && <span className="dd-label-sm dd-accent">{saveStatus}</span>}
            <button type="button" className="dd-glass-accent-button dd-compact-btn" onClick={() => void handlePublish()}>
              <span className="dd-label-lg">Save / Publish to phone</span>
            </button>
          </div>
        </header>

        <main className="dd-panel-body">
          {tab === 'layout' && <LayoutEditorView layout={layout} onChangeLayout={setLayout} />}
          {tab === 'widgets' && <WidgetsView onAddWidget={handleAddFromGallery} />}
          {tab === 'pets' && (
            <PetsView
              layout={layout}
              onSelectPet={(p) => void handleSelectPet(p)}
              onToggleStateStrip={(show) => void handleToggleStateStrip(show)}
            />
          )}
          {tab === 'themes' && <ThemesView theme={theme} onChangeTheme={handleThemeChange} />}
          {tab === 'shortcuts' && (
            <ShortcutsView
              shortcuts={shortcuts.filter((s) => s.type !== 'app')}
              onSaveShortcut={handleSaveShortcut}
              onDeleteShortcut={handleDeleteShortcut}
            />
          )}
          {tab === 'ai' && <AiToolsView />}
          {tab === 'apps' && (
            <AppsView
              apps={shortcuts.filter((s) => s.type === 'app')}
              onSaveApp={handleSaveShortcut}
              onDeleteApp={handleDeleteShortcut}
            />
          )}
          {tab === 'devices' && <DevicesSettingsView layout={layout} onImportLayout={setLayout} />}
        </main>
      </div>
    </div>
  );
}
