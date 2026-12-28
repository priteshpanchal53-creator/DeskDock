import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { animate, stagger } from 'animejs';
import {
  AmbientAura,
  FloatingDock,
  GlassSurface,
  GooeySearch,
  LiquidGlassTabBar,
  NotchMenu,
  SlidingTabs,
  SpotlightBeam,
  StatefulButton,
  type NotchItem,
} from '@shared/components';
import { Icon } from '@shared/icons';
import type { IconName, LayoutConfig, PetStyle, ThemeConfig, ThemePreset, WidgetConfig } from '@shared/types';
import { applyThemeToDocument } from '@shared/wsClient';
import { DEFAULT_PHONE_LAYOUT } from '@phone/defaultData';
import { AiToolsView } from './views/AiToolsView';
import { AppsView } from './views/AppsView';
import { DevicesSettingsView } from './views/DevicesSettingsView';
import { LayoutEditorView } from './views/LayoutEditorView';
import { PetsView } from './views/PetsView';
import { ShortcutsView, type AdminShortcut } from './views/ShortcutsView';
import { ThemesView, type NavPrefs, type NavStyle } from './views/ThemesView';
import { WidgetsView } from './views/WidgetsView';
import { PhoneViewTab } from './views/PhoneViewTab';
import { IntroMorphSplash } from './IntroMorphSplash';
import { TOUR_STORAGE_KEY, UiTour } from './components/UiTour';
import './panel.css';

type PanelTab = 'layout' | 'widgets' | 'pets' | 'themes' | 'shortcuts' | 'ai' | 'apps' | 'devices' | 'phone-view';

const NAV_STYLE_KEY = 'deskdock_nav_style_v2';
const NAV_PREFS_KEY = 'deskdock_nav_prefs_v1';

const NAV_ITEMS: { id: PanelTab; label: string; short: string; icon: IconName }[] = [
  { id: 'layout', label: 'Layout Editor', short: 'Layout', icon: 'layout' },
  { id: 'widgets', label: 'Widgets', short: 'Widgets', icon: 'grid' },
  { id: 'pets', label: 'Pets', short: 'Pets', icon: 'sparkles' },
  { id: 'themes', label: 'Themes', short: 'Themes', icon: 'palette' },
  { id: 'shortcuts', label: 'Shortcuts', short: 'Shortcuts', icon: 'bolt' },
  { id: 'ai', label: 'AI Tools', short: 'AI', icon: 'terminal' },
  { id: 'apps', label: 'Apps', short: 'Apps', icon: 'apps' },
  { id: 'devices', label: 'Devices & Settings', short: 'Devices', icon: 'phone' },
];

const DEFAULT_THEME: ThemeConfig = {
  schema_version: 1,
  preset: 'amber-studio',
  accent_token: 'accent-amber',
  glass_blur_px: 24,
  glass_opacity: 0.09,
  glass_border_highlight: 0.26,
  corner_radius_px: 24,
  font_family: 'Inter',
  glass_fallback: false,
};

const QUICK_THEME_PRESETS: Record<ThemePreset, Partial<ThemeConfig>> = {
  'amber-studio': { accent_token: 'accent-amber', glass_blur_px: 24, glass_opacity: 0.09, glass_border_highlight: 0.26, corner_radius_px: 24 },
  'charcoal-glass': { accent_token: 'accent-teal', glass_blur_px: 24, glass_opacity: 0.09, glass_border_highlight: 0.26, corner_radius_px: 24 },
  'emerald-lab': { accent_token: 'accent-emerald', glass_blur_px: 22, glass_opacity: 0.09, glass_border_highlight: 0.26, corner_radius_px: 24 },
  'midnight-violet': { accent_token: 'accent-violet', glass_blur_px: 24, glass_opacity: 0.09, glass_border_highlight: 0.26, corner_radius_px: 24 },
  'rose-studio': { accent_token: 'accent-rose', glass_blur_px: 24, glass_opacity: 0.09, glass_border_highlight: 0.26, corner_radius_px: 24 },
  'cyan-ice': { accent_token: 'accent-cyan', glass_blur_px: 18, glass_opacity: 0.08, glass_border_highlight: 0.28, corner_radius_px: 18 },
  'high-contrast': { accent_token: 'on-surface', glass_blur_px: 24, glass_opacity: 0.14, glass_border_highlight: 0.4, corner_radius_px: 16 },
  'midnight-crisp': { accent_token: 'accent-teal', glass_blur_px: 16, glass_opacity: 0.07, glass_border_highlight: 0.3, corner_radius_px: 12 },
};

export function PanelApp() {
  const [tab, setTab] = useState<PanelTab>('layout');
  const [navStyle, setNavStyle] = useState<NavStyle>(() => {
    const saved = localStorage.getItem(NAV_STYLE_KEY);
    if (saved === 'sidebar' || saved === 'navbar' || saved === 'dock') return saved;
    return 'dock';
  });
  const [navPrefs, setNavPrefs] = useState<NavPrefs>(() => {
    try {
      const raw = localStorage.getItem(NAV_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<NavPrefs>;
        return {
          order: Array.isArray(parsed.order) ? parsed.order : [],
          hidden: Array.isArray(parsed.hidden) ? parsed.hidden.filter((h) => h !== 'themes') : [],
        };
      }
    } catch {
      // ignore storage errors
    }
    return { order: NAV_ITEMS.map((i) => i.id), hidden: [] };
  });

  const handleChangeNavPrefs = useCallback((next: NavPrefs) => {
    const safe: NavPrefs = {
      order: next.order,
      hidden: next.hidden.filter((h) => h !== 'themes'),
    };
    setNavPrefs(safe);
    try {
      localStorage.setItem(NAV_PREFS_KEY, JSON.stringify(safe));
    } catch {
      // ignore storage errors
    }
  }, []);

  const activeNavItems = (() => {
    const pos = new Map(navPrefs.order.map((id, idx) => [id, idx]));
    return [...NAV_ITEMS]
      .sort((a, b) => (pos.get(a.id) ?? 999) - (pos.get(b.id) ?? 999))
      .filter((item) => item.id === 'themes' || !navPrefs.hidden.includes(item.id));
  })();

  const activeNavbarTabs = activeNavItems.map((item) => ({
    value: item.id,
    label: item.short,
    icon: <Icon name={item.icon} size={13} />,
  }));

  // Suppress native WebView2 browser context menu globally except on editable fields
  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el) return;
      const tag = el.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable) return;
      e.preventDefault();
    };
    window.addEventListener('contextmenu', onContextMenu);
    return () => window.removeEventListener('contextmenu', onContextMenu);
  }, []);
  const [layout, setLayout] = useState<LayoutConfig>(DEFAULT_PHONE_LAYOUT);
  const [theme, setTheme] = useState<ThemeConfig>(DEFAULT_THEME);
  const [shortcuts, setShortcuts] = useState<AdminShortcut[]>([]);
  const [connectedCount, setConnectedCount] = useState(0);
  const [saveStatus, setSaveStatus] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [logoPulse, setLogoPulse] = useState(0);
  const [tourOpen, setTourOpen] = useState(false);
  const navTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Support ?tour=1 for launching the guided tour directly
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('tour') === '1') {
      params.delete('tour');
      const qs = params.toString();
      window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
      setTourOpen(true);
    }
  }, []);

  const handleIntroComplete = useCallback(() => {
    try {
      if (window.localStorage.getItem(TOUR_STORAGE_KEY) !== '1') {
        setTourOpen(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);
  const navGlideRef = useRef<HTMLDivElement | null>(null);
  const navGlideReadyRef = useRef(false);
  const prevNavStyleRef = useRef<NavStyle>(navStyle);

  const handleToggleSidebar = () => {
    setSidebarOpen((prev) => !prev);
    setLogoPulse((n) => n + 1);
  };

  const handleNavStyleChange = (next: NavStyle) => {
    if (next === navStyle) return;
    setNavStyle(next);
    localStorage.setItem(NAV_STYLE_KEY, next);
  };

  // Subtle anime.js v5 choreography when switching between Left Dock, Sidebar, and Top Navbar
  useLayoutEffect(() => {
    if (prevNavStyleRef.current === navStyle) return;
    prevNavStyleRef.current = navStyle;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const clearInline = (els: Element[]) => {
      for (const node of els) {
        const el = node as HTMLElement;
        el.style.translate = '';
        el.style.scale = '';
        el.style.opacity = '';
      }
    };

    const activeAnims: ReturnType<typeof animate>[] = [];
    const mainBody = document.querySelector<HTMLElement>('.dd-panel-body');

    if (navStyle === 'dock') {
      const dock = document.querySelector<HTMLElement>('.dd-left-dock');
      const items = Array.from(document.querySelectorAll('.dd-left-dock-item'));
      if (dock) {
        activeAnims.push(
          animate(dock, {
            translate: ['-22px 0px', '0px 0px'],
            opacity: [0, 1],
            duration: 420,
            ease: 'outExpo',
            onComplete: () => clearInline([dock]),
          }),
        );
      }
      if (items.length > 0) {
        activeAnims.push(
          animate(items, {
            scale: [0.84, 1],
            opacity: [0, 1],
            delay: stagger(24, { start: 40 }),
            duration: 360,
            ease: 'outCubic',
            onComplete: () => clearInline(items),
          }),
        );
      }
    } else if (navStyle === 'sidebar') {
      const sidebar = document.querySelector<HTMLElement>('.dd-panel-sidebar');
      const logoBtn = document.querySelector<HTMLElement>('.dd-logo-origin-btn');
      const rows = Array.from(document.querySelectorAll('.dd-panel-nav-btn'));
      const shellEls = [sidebar, logoBtn].filter((el): el is HTMLElement => Boolean(el));
      if (shellEls.length > 0) {
        activeAnims.push(
          animate(shellEls, {
            translate: ['-24px 0px', '0px 0px'],
            opacity: [0, 1],
            duration: 420,
            ease: 'outExpo',
            onComplete: () => clearInline(shellEls),
          }),
        );
      }
      if (rows.length > 0) {
        activeAnims.push(
          animate(rows, {
            translate: ['-10px 0px', '0px 0px'],
            opacity: [0, 1],
            delay: stagger(22, { start: 50 }),
            duration: 340,
            ease: 'outCubic',
            onComplete: () => clearInline(rows),
          }),
        );
      }
    } else if (navStyle === 'navbar') {
      const navWrap = document.querySelector<HTMLElement>('.dd-panel-main > div:first-child');
      if (navWrap) {
        activeAnims.push(
          animate(navWrap, {
            translate: ['0px -16px', '0px 0px'],
            scale: [0.985, 1],
            opacity: [0, 1],
            duration: 420,
            ease: 'outExpo',
            onComplete: () => clearInline([navWrap]),
          }),
        );
      }
    }

    if (mainBody) {
      activeAnims.push(
        animate(mainBody, {
          translate: ['0px 6px', '0px 0px'],
          opacity: [0.76, 1],
          duration: 360,
          ease: 'outCubic',
          onComplete: () => clearInline([mainBody]),
        }),
      );
    }

    return () => {
      activeAnims.forEach((a) => a.pause());
    };
  }, [navStyle]);

  // Direct DOM transform update — zero extra React re-render, pure GPU compositor slide
  useLayoutEffect(() => {
    if (navStyle !== 'sidebar') {
      navGlideReadyRef.current = false;
      return;
    }
    const btn = navTabRefs.current[tab];
    const pill = navGlideRef.current;
    if (!btn || !pill) return;

    const top = btn.offsetTop;
    const height = btn.offsetHeight;
    if (!navGlideReadyRef.current) {
      pill.style.transition = 'none';
      pill.style.transform = `translate3d(0, ${top}px, 0)`;
      pill.style.height = `${height}px`;
      pill.style.opacity = '1';
      void pill.offsetHeight;
      pill.style.transition = '';
      navGlideReadyRef.current = true;
    } else {
      pill.style.transform = `translate3d(0, ${top}px, 0)`;
      pill.style.height = `${height}px`;
      pill.style.opacity = '1';
    }
  }, [tab, navStyle, sidebarOpen]);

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
    setSaveStatus('');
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
      if (!(lRes.ok && tRes.ok)) {
        setSaveStatus('Save failed');
        window.setTimeout(() => setSaveStatus(''), 2500);
      }
    } catch {
      setSaveStatus('Agent offline');
      window.setTimeout(() => setSaveStatus(''), 2500);
    }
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
      setShortcuts((prev) => {
        const idx = prev.findIndex((item) => item.id === sc.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = sc;
          return next;
        }
        return [...prev, sc];
      });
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

  const presetNotchItem: NotchItem = {
    id: 'preset',
    label: 'Theme',
    icon: <Icon name="palette" size={13} />,
    value: theme.preset,
    options: [
      { id: 'amber-studio', label: 'Amber Studio' },
      { id: 'charcoal-glass', label: 'Obsidian Sapphire' },
      { id: 'emerald-lab', label: 'Emerald Lab' },
      { id: 'midnight-violet', label: 'Midnight Violet' },
      { id: 'rose-studio', label: 'Rose Studio' },
      { id: 'cyan-ice', label: 'Cyan Ice' },
      { id: 'high-contrast', label: 'High Contrast' },
      { id: 'midnight-crisp', label: 'Midnight Crisp' },
    ],
    onChange: (id) => {
      const preset = id as ThemePreset;
      handleThemeChange({ ...theme, preset, ...QUICK_THEME_PRESETS[preset] });
    },
  };

  const sidebarNotchItems: NotchItem[] = [presetNotchItem];

  const handleSearchChange = (next: string) => {
    setSearchQuery(next);
    if (next.trim() && tab !== 'widgets' && tab !== 'shortcuts' && tab !== 'apps') {
      setTab('widgets');
    }
  };

  const brandLockup = (
    <div className="dd-panel-brand-inner">
      <img
        src="/favicon.png"
        alt="DeskDock"
        width={34}
        height={34}
        data-intro-logo-target="true"
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          objectFit: 'cover',
          border: '1px solid rgba(255, 255, 255, 0.22)',
          boxShadow: '0 6px 18px -6px rgba(var(--color-teal-rgb), 0.45)',
          flexShrink: 0,
        }}
      />
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.08 }}>
        <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.02em' }}>DeskDock</span>
        <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--color-accent)', letterSpacing: '0.1em' }}>
          STUDIO
        </span>
      </div>
    </div>
  );

  return (
    <div
      className={`dd-panel-root dd-ambient-canvas ${
        navStyle === 'navbar'
          ? 'is-navbar-mode'
          : navStyle === 'dock'
            ? 'is-dock-mode'
            : 'is-sidebar-mode'
      } ${navStyle === 'sidebar' && !sidebarOpen ? 'is-sidebar-collapsed' : ''}`}
    >
      <AmbientAura />
      <SpotlightBeam />
      <IntroMorphSplash onComplete={handleIntroComplete} />
      <UiTour
        open={tourOpen}
        onClose={() => setTourOpen(false)}
        onNavigateTab={(next) => setTab(next)}
      />

      {navStyle === 'dock' && (
        <FloatingDock
          items={activeNavItems.map((item) => ({
            id: item.id,
            label: item.label,
            icon: <Icon name={item.icon} size={18} />,
          }))}
          activeId={tab}
          onSelect={setTab}
          footerAction={{
            label: 'Phone View',
            active: tab === 'phone-view',
            onClick: () => setTab('phone-view'),
            icon: <Icon name="phone" size={17} />,
          }}
        />
      )}

      {navStyle === 'sidebar' && (
        <>
          {/* Persistent interactive DeskDock logo button — single GPU origin anchor */}
          <button
            type="button"
            className={`dd-logo-origin-btn ${sidebarOpen ? 'is-open' : 'is-collapsed'}`}
            aria-expanded={sidebarOpen}
            aria-label={sidebarOpen ? 'Hide navigation sidebar' : 'Show navigation sidebar'}
            title={sidebarOpen ? 'Click to hide sidebar' : 'Click to show sidebar'}
            onClick={handleToggleSidebar}
          >
            {logoPulse > 0 && <span key={logoPulse} className="dd-logo-ripple" aria-hidden="true" />}
            <img
              src="/favicon.png"
              alt="DeskDock"
              width={36}
              height={36}
              data-intro-logo-target="true"
              className="dd-logo-origin-img"
            />
            <span className="dd-logo-origin-text">
              <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--color-on-surface)' }}>
                DeskDock
              </span>
              <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--color-accent)', letterSpacing: '0.1em' }}>
                STUDIO
              </span>
            </span>
          </button>

          <aside
            aria-hidden={!sidebarOpen}
            data-tour="nav"
            className={`dd-panel-sidebar dd-glass-rail dd-sidebar-origin-shell ${sidebarOpen ? 'is-open' : 'is-collapsed'}`}
          >
            <div className="dd-stack-lg" style={{ paddingTop: 58 }}>
              <nav aria-label="Control panel navigation" className="dd-panel-nav">
                <div
                  ref={navGlideRef}
                  className="dd-nav-glide"
                  aria-hidden="true"
                  style={{ opacity: 0 }}
                />
                {activeNavItems.map((item, idx) => {
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        navTabRefs.current[item.id] = el;
                      }}
                      type="button"
                      tabIndex={sidebarOpen ? 0 : -1}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setTab(item.id)}
                      style={{ '--nav-i': idx } as CSSProperties}
                      className={`dd-panel-nav-btn dd-nav-origin-item ${active ? 'is-active' : ''}`.trim()}
                    >
                      <span
                        style={
                          active
                            ? { color: 'var(--color-accent)', display: 'inline-flex' }
                            : { display: 'inline-flex' }
                        }
                      >
                        <Icon name={item.icon} size={17} />
                      </span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="dd-panel-sidebar-footer">
              <div className="dd-row-xs" style={{ alignItems: 'center' }}>
                <span
                  className={`dd-dot ${connectedCount > 0 ? 'dd-live-dot' : ''}`}
                  style={{
                    width: 7,
                    height: 7,
                    backgroundColor: connectedCount > 0 ? 'var(--color-accent)' : 'var(--color-on-surface-subtle)',
                  }}
                />
                <span className="dd-label-sm dd-muted" style={{ fontSize: 10 }}>
                  {connectedCount > 0 ? `${connectedCount} live` : 'Standby'}
                </span>
              </div>
              <span className="dd-label-sm dd-accent" style={{ fontSize: 10 }}>
                v0.2.0
              </span>
            </div>
          </aside>
        </>
      )}

      <div className="dd-panel-main">
        {navStyle === 'navbar' ? (
          <div style={{ flexShrink: 0, padding: '8px 16px 0', zIndex: 35 }}>
            <GlassSurface
              width="100%"
              height={56}
              borderRadius={20}
              tint="#0b0d14"
              tintOpacity={0.68}
              frost={10}
              refraction={0.9}
              depth={16}
              zoom={1}
              dispersion={0.22}
              saturation={1.45}
              brightness={0.96}
              shine={0.78}
              shadow={0.42}
              elasticity={0.35}
              interactive={false}
              followPointer={false}
              adaptive={false}
              intro={false}
              showFps={false}
              style={{ display: 'flex', alignItems: 'center' }}
            >
              <header
                className="dd-panel-topbar"
                style={{
                  width: '100%',
                  height: '100%',
                  minHeight: 0,
                  padding: '0 14px',
                  background: 'transparent',
                  border: 'none',
                  boxShadow: 'none',
                  gap: 14,
                }}
              >
                <div className="dd-row-md" style={{ flexShrink: 0 }}>
                  {brandLockup}
                  <div className="dd-divider-v" aria-hidden="true" />
                  <button
                    type="button"
                    title="Open Phone View tab"
                    aria-label="Open Phone View"
                    onClick={() => setTab('phone-view')}
                    className={`dd-dot ${connectedCount > 0 ? 'dd-live-dot' : ''}`}
                    style={{
                      width: 8,
                      height: 8,
                      padding: 0,
                      border: 'none',
                      cursor: 'pointer',
                      backgroundColor: connectedCount > 0 ? 'var(--color-accent)' : 'var(--color-on-surface-subtle)',
                    }}
                  />
                </div>

                <div data-tour="nav" style={{ display: 'flex', minWidth: 0, flex: 1 }}>
                  {theme.ui_style === 'liquid-glass' ? (
                    <LiquidGlassTabBar
                      ariaLabel="Control panel navigation"
                      tabs={activeNavbarTabs}
                      value={tab}
                      onChange={setTab}
                    />
                  ) : (
                    <SlidingTabs
                      tabs={activeNavbarTabs}
                      value={tab}
                      onChange={setTab}
                    />
                  )}
                </div>

                <div className="dd-row-sm" style={{ flexShrink: 0 }}>
                  <div data-tour="search" style={{ display: 'inline-flex' }}>
                    <GooeySearch
                      placeholder="Search..."
                      collapsedWidth={92}
                      expandedWidth={185}
                      value={searchQuery}
                      onValueChange={handleSearchChange}
                    />
                  </div>
                  {saveStatus && (
                    <span role="status" aria-live="polite" className="dd-label-sm dd-accent" style={{ whiteSpace: 'nowrap' }}>
                      {saveStatus}
                    </span>
                  )}
                  <div data-tour="save" style={{ display: 'inline-flex' }}>
                    <StatefulButton onClick={handlePublish}>Save</StatefulButton>
                  </div>
                </div>
              </header>
            </GlassSurface>
          </div>
        ) : (
          <div className="dd-topbar-glass">
            <header
              className="dd-panel-topbar"
              style={{ background: 'transparent', border: 'none', boxShadow: 'none', gap: 14 }}
            >
              <div className="dd-row-md" style={{ minWidth: 0, flexShrink: 1 }}>
                {navStyle === 'dock' && brandLockup}
                <div className="dd-status-badge" role="status" aria-live="polite">
                  <span
                    className={`dd-dot ${connectedCount > 0 ? 'dd-live-dot' : ''}`}
                    aria-hidden="true"
                    style={{
                      width: 8,
                      height: 8,
                      backgroundColor: connectedCount > 0 ? 'var(--color-accent)' : 'var(--color-on-surface-subtle)',
                    }}
                  />
                  <span style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' }}>
                    {connectedCount > 0
                      ? `${connectedCount} phone${connectedCount === 1 ? '' : 's'} connected`
                      : 'No phone connected'}
                  </span>
                </div>
                {navStyle === 'sidebar' && (
                  <button
                    type="button"
                    data-tour="phone-view"
                    onClick={() => setTab('phone-view')}
                    className={`dd-ghost-link ${tab === 'phone-view' ? 'is-active' : ''}`.trim()}
                    style={{
                      border: tab === 'phone-view' ? '1px solid rgba(var(--color-teal-rgb), 0.45)' : '1px solid transparent',
                      background: tab === 'phone-view' ? 'rgba(var(--color-teal-rgb), 0.16)' : 'transparent',
                      cursor: 'pointer',
                      font: 'inherit',
                    }}
                  >
                    Phone View
                  </button>
                )}
              </div>

              <NotchMenu items={sidebarNotchItems} />

              <div className="dd-row-sm" style={{ flexShrink: 0 }}>
                <div data-tour="search" style={{ display: 'inline-flex' }}>
                  <GooeySearch
                    placeholder="Search widgets, apps..."
                    value={searchQuery}
                    onValueChange={handleSearchChange}
                  />
                </div>
                {saveStatus && (
                  <span role="status" aria-live="polite" className="dd-label-sm dd-accent" style={{ whiteSpace: 'nowrap' }}>
                    {saveStatus}
                  </span>
                )}
                <div data-tour="save" style={{ display: 'inline-flex' }}>
                  <StatefulButton onClick={handlePublish}>Save</StatefulButton>
                </div>
              </div>
            </header>
          </div>
        )}

        <main className="dd-panel-body" data-tour="workspace">
          <div key={tab} className="dd-tab-view-enter">
            {tab === 'layout' && <LayoutEditorView layout={layout} onChangeLayout={setLayout} />}
            {tab === 'widgets' && <WidgetsView onAddWidget={handleAddFromGallery} searchQuery={searchQuery} />}
            {tab === 'pets' && (
              <PetsView
                layout={layout}
                onSelectPet={(p) => void handleSelectPet(p)}
                onToggleStateStrip={(show) => void handleToggleStateStrip(show)}
              />
            )}
            {tab === 'themes' && (
              <ThemesView
                theme={theme}
                onChangeTheme={handleThemeChange}
                navStyle={navStyle}
                onChangeNavStyle={handleNavStyleChange}
                navItems={NAV_ITEMS}
                navPrefs={navPrefs}
                onChangeNavPrefs={handleChangeNavPrefs}
              />
            )}
            {tab === 'shortcuts' && (
              <ShortcutsView
                shortcuts={shortcuts.filter((s) => s.type !== 'app')}
                onSaveShortcut={handleSaveShortcut}
                onDeleteShortcut={handleDeleteShortcut}
                searchQuery={searchQuery}
              />
            )}
            {tab === 'ai' && <AiToolsView />}
            {tab === 'apps' && (
              <AppsView
                apps={shortcuts.filter((s) => s.type === 'app')}
                onSaveApp={handleSaveShortcut}
                onDeleteApp={handleDeleteShortcut}
                searchQuery={searchQuery}
              />
            )}
            {tab === 'devices' && (
              <DevicesSettingsView
                layout={layout}
                onImportLayout={setLayout}
                onStartTour={() => setTourOpen(true)}
              />
            )}
            {tab === 'phone-view' && <PhoneViewTab />}
          </div>
        </main>
      </div>
    </div>
  );
}
