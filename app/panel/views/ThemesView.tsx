import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BorderGlowCard,
  GlassPanel,
  OptionWheel,
  TextReveal,
  ToggleSwitch,
  WobbleSurface,
} from '@shared/components';
import { Icon } from '@shared/icons';
import type { IconName, ThemeConfig, ThemePreset } from '@shared/types';

export type NavStyle = 'sidebar' | 'navbar' | 'dock';

export interface NavItemDef {
  id: string;
  label: string;
  short: string;
  icon: IconName;
}

export interface NavPrefs {
  order: string[];
  hidden: string[];
}

export interface ThemesViewProps {
  theme: ThemeConfig;
  onChangeTheme: (next: ThemeConfig) => void;
  navStyle: NavStyle;
  onChangeNavStyle: (next: NavStyle) => void;
  navItems?: NavItemDef[];
  navPrefs?: NavPrefs;
  onChangeNavPrefs?: (next: NavPrefs) => void;
}

const PRESETS: { id: ThemePreset; label: string; desc: string; dotVar: string; patch: Partial<ThemeConfig> }[] = [
  {
    id: 'amber-studio',
    label: 'Amber Studio',
    desc: 'Default warm studio obsidian',
    dotVar: 'var(--color-accent-amber)',
    patch: { accent_token: 'accent-amber', glass_blur_px: 24, glass_opacity: 0.09, glass_border_highlight: 0.26, corner_radius_px: 24 },
  },
  {
    id: 'charcoal-glass',
    label: 'Obsidian Sapphire',
    desc: 'Balanced glass & electric blue',
    dotVar: 'var(--color-accent-teal)',
    patch: { accent_token: 'accent-teal', glass_blur_px: 24, glass_opacity: 0.09, glass_border_highlight: 0.26, corner_radius_px: 24 },
  },
  {
    id: 'emerald-lab',
    label: 'Emerald Lab',
    desc: 'Crisp mint telemetry obsidian',
    dotVar: 'var(--color-accent-emerald)',
    patch: { accent_token: 'accent-emerald', glass_blur_px: 22, glass_opacity: 0.09, glass_border_highlight: 0.26, corner_radius_px: 24 },
  },
  {
    id: 'midnight-violet',
    label: 'Midnight Violet',
    desc: 'Subtle studio violet glow',
    dotVar: 'var(--color-accent-violet)',
    patch: { accent_token: 'accent-violet', glass_blur_px: 24, glass_opacity: 0.09, glass_border_highlight: 0.26, corner_radius_px: 24 },
  },
  {
    id: 'rose-studio',
    label: 'Rose Studio',
    desc: 'Warm magenta dusk obsidian',
    dotVar: 'var(--color-accent-rose)',
    patch: { accent_token: 'accent-rose', glass_blur_px: 24, glass_opacity: 0.09, glass_border_highlight: 0.26, corner_radius_px: 24 },
  },
  {
    id: 'cyan-ice',
    label: 'Cyan Ice',
    desc: 'Glacial translucent cyan',
    dotVar: 'var(--color-accent-cyan)',
    patch: { accent_token: 'accent-cyan', glass_blur_px: 18, glass_opacity: 0.08, glass_border_highlight: 0.28, corner_radius_px: 18 },
  },
  {
    id: 'high-contrast',
    label: 'High Contrast',
    desc: 'Bright glare readability',
    dotVar: '#F4F4F6',
    patch: { accent_token: 'on-surface', glass_blur_px: 24, glass_opacity: 0.14, glass_border_highlight: 0.4, corner_radius_px: 16 },
  },
  {
    id: 'midnight-crisp',
    label: 'Midnight Crisp',
    desc: 'Low-blur sharp edges',
    dotVar: 'var(--color-accent-teal)',
    patch: { accent_token: 'accent-teal', glass_blur_px: 16, glass_opacity: 0.07, glass_border_highlight: 0.3, corner_radius_px: 12 },
  },
];

/** Themes tab anchored around the curved React Bits OptionWheel hero showcase. */
export function ThemesView({
  theme,
  onChangeTheme,
  navStyle,
  onChangeNavStyle,
  navItems = [],
  navPrefs,
  onChangeNavPrefs,
}: ThemesViewProps) {
  const navTileRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevNavRectsRef = useRef<Map<string, { left: number; top: number }>>(new Map());
  const navDragRef = useRef<{
    active: boolean;
    pointerId: number;
    id: string;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    anchorX: number;
    anchorY: number;
  } | null>(null);
  const navPrefsRef = useRef(navPrefs);
  navPrefsRef.current = navPrefs;
  const navItemsRef = useRef(navItems);
  navItemsRef.current = navItems;
  const onChangeNavPrefsRef = useRef(onChangeNavPrefs);
  onChangeNavPrefsRef.current = onChangeNavPrefs;

  const [draggingNavId, setDraggingNavId] = useState<string | null>(null);
  const [dragNavOffset, setDragNavOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const snapshotNavRects = (skipId?: string) => {
    const map = new Map<string, { left: number; top: number }>();
    navTileRefs.current.forEach((el, id) => {
      if (id === skipId) return;
      const r = el.getBoundingClientRect();
      map.set(id, { left: r.left, top: r.top });
    });
    prevNavRectsRef.current = map;
  };

  useLayoutEffect(() => {
    const prev = prevNavRectsRef.current;
    if (prev.size === 0) return;
    navTileRefs.current.forEach((el, id) => {
      if (id === draggingNavId) return;
      const old = prev.get(id);
      if (!old) return;
      const r = el.getBoundingClientRect();
      const dx = old.left - r.left;
      const dy = old.top - r.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate(
        [
          { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)` },
          { transform: 'translate3d(0, 0, 0)' },
        ],
        { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    });
    const ds = navDragRef.current;
    if (ds && ds.active) {
      const draggedEl = navTileRefs.current.get(ds.id);
      if (draggedEl) {
        const curRect = draggedEl.getBoundingClientRect();
        const natLeft = curRect.left - (ds.lastX - ds.anchorX);
        const natTop = curRect.top - (ds.lastY - ds.anchorY);
        ds.anchorX -= ds.anchorX - natLeft;
        ds.anchorY -= ds.anchorY - natTop;
        setDragNavOffset({ x: ds.lastX - ds.anchorX, y: ds.lastY - ds.anchorY });
      }
    }
    prevNavRectsRef.current = new Map();
  }, [navPrefs?.order, draggingNavId]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const ds = navDragRef.current;
      if (!ds || e.pointerId !== ds.pointerId) return;
      if (!ds.active) {
        if (Math.hypot(e.clientX - ds.startX, e.clientY - ds.startY) < 5) return;
        ds.active = true;
        setDraggingNavId(ds.id);
      }
      ds.lastX = e.clientX;
      ds.lastY = e.clientY;
      setDragNavOffset({ x: e.clientX - ds.anchorX, y: e.clientY - ds.anchorY });

      const prefs = navPrefsRef.current;
      const items = navItemsRef.current;
      const save = onChangeNavPrefsRef.current;
      if (!prefs || !save || items.length === 0) return;

      const order = prefs.order.length > 0 ? prefs.order : items.map((i) => i.id);
      const pos = new Map(order.map((id, idx) => [id, idx]));
      const sortedIds = [...items]
        .sort((a, b) => (pos.get(a.id) ?? 999) - (pos.get(b.id) ?? 999))
        .map((i) => i.id);
      const curIdx = sortedIds.indexOf(ds.id);
      if (curIdx < 0) return;

      for (let i = 0; i < sortedIds.length; i += 1) {
        if (i === curIdx) continue;
        const el = navTileRefs.current.get(sortedIds[i]);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom
        ) {
          snapshotNavRects(ds.id);
          const [moved] = sortedIds.splice(curIdx, 1);
          sortedIds.splice(i, 0, moved);
          save({ ...prefs, order: sortedIds });
          break;
        }
      }
    };

    const onUp = (e: PointerEvent) => {
      const ds = navDragRef.current;
      if (!ds || e.pointerId !== ds.pointerId) return;
      navDragRef.current = null;
      setDraggingNavId(null);
      setDragNavOffset({ x: 0, y: 0 });
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);
  const activePresetIdx = Math.max(
    0,
    PRESETS.findIndex((p) => p.id === theme.preset),
  );
  const activePreset = PRESETS[activePresetIdx] ?? PRESETS[0];

  const isLiquid = theme.ui_style === 'liquid-glass';
  const [previewPulse, setPreviewPulse] = useState(0);
  const themeSigRef = useRef<string | null>(null);
  const themeSig = `${theme.preset}|${theme.ui_style}|${theme.glass_blur_px}|${theme.glass_opacity}|${theme.corner_radius_px}|${theme.glass_border_highlight}`;

  useEffect(() => {
    if (themeSigRef.current === null) {
      themeSigRef.current = themeSig;
      return;
    }
    if (themeSigRef.current !== themeSig) {
      themeSigRef.current = themeSig;
      setPreviewPulse((n) => n + 1);
    }
  }, [themeSig]);

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 18, width: '100%' }}>
      <div className="dd-card-header" style={{ flexWrap: 'wrap', gap: 10, flexShrink: 0 }}>
        <div className="dd-stack-xs">
          <h1 className="dd-headline-lg">
            <TextReveal text="Themes & Appearance" />
          </h1>
          <p className="dd-body-md dd-muted">
            Spin the preset wheel to transform your studio and paired phone in real time.
          </p>
        </div>
        <span className="dd-studio-count-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: 999,
              backgroundColor: activePreset.dotVar,
              boxShadow: `0 0 10px ${activePreset.dotVar}`,
            }}
          />
          {activePreset.label.toUpperCase()}
        </span>
      </div>

      {/* HERO SHOWCASE: Curated Presets OptionWheel + Live Phone Preview */}
      <BorderGlowCard active style={{ flex: '1 1 360px', minHeight: 350 }}>
        <div
          style={{
            height: '100%',
            minHeight: 350,
            display: 'grid',
            gridTemplateColumns: 'minmax(320px, 0.94fr) minmax(0, 1.06fr)',
            overflow: 'hidden',
            background:
              'radial-gradient(ellipse 58% 72% at 24% 50%, rgba(var(--color-teal-rgb), 0.16), transparent 68%), radial-gradient(ellipse 52% 65% at 76% 52%, rgba(var(--color-teal-rgb), 0.12), transparent 70%)',
          }}
        >
          {/* Left: Hero OptionWheel */}
          <div
            style={{
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              borderRight: '1px solid rgba(255,255,255,0.08)',
              minWidth: 0,
            }}
          >
            <div style={{ padding: '20px 26px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 2 }}>
              <span className="dd-label-sm dd-muted" style={{ letterSpacing: '0.12em' }}>CURATED PRESETS</span>
              <span className="dd-label-sm dd-muted" style={{ fontSize: 10.5, opacity: 0.72 }}>
                Scroll · Drag · ↑ ↓
              </span>
            </div>

            <div style={{ position: 'relative', flex: 1, minHeight: 256 }}>
              {/* Subtle center indicator rail behind active item */}
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: 20,
                  right: 20,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  height: 54,
                  borderRadius: 14,
                  background: 'linear-gradient(90deg, rgba(var(--color-teal-rgb), 0.14) 0%, rgba(var(--color-teal-rgb), 0.04) 75%, transparent 100%)',
                  borderLeft: '2.5px solid var(--color-accent)',
                  pointerEvents: 'none',
                }}
              />
              <OptionWheel
                items={PRESETS.map((p) => p.label)}
                defaultSelected={activePresetIdx}
                onChange={(idx) => {
                  const chosen = PRESETS[idx];
                  if (chosen && chosen.id !== theme.preset) {
                    onChangeTheme({ ...theme, preset: chosen.id, ...chosen.patch });
                  }
                }}
                textColor="rgba(163, 171, 184, 0.52)"
                activeColor="var(--color-accent)"
                side="left"
                fontSize={2.05}
                spacing={1.58}
                curve={0.85}
                tilt={7}
                blur={1.7}
                fade={0.28}
                minOpacity={0.14}
                smoothing={150}
                inset={38}
                loop={true}
              />
            </div>

            <div
              style={{
                padding: '12px 26px 20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                zIndex: 2,
              }}
            >
              <div className="dd-row-sm" style={{ alignItems: 'center', minWidth: 0 }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 999,
                    backgroundColor: activePreset.dotVar,
                    boxShadow: `0 0 12px ${activePreset.dotVar}`,
                    flexShrink: 0,
                  }}
                />
                <span style={{ fontSize: 13, color: 'var(--color-on-surface-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {activePreset.desc}
                </span>
              </div>
              <span className="dd-label-sm dd-tabular-nums dd-muted" style={{ fontSize: 10.5, flexShrink: 0 }}>
                {String(activePresetIdx + 1).padStart(2, '0')} / {String(PRESETS.length).padStart(2, '0')}
              </span>
            </div>
          </div>

          {/* Right: Live Phone Preview */}
          <div
            style={{
              padding: '24px 32px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 16,
              minWidth: 0,
            }}
          >
            <span className="dd-label-sm dd-muted" style={{ letterSpacing: '0.12em' }}>LIVE PHONE PREVIEW</span>

            <WobbleSurface style={{ width: '100%', maxWidth: 520 }}>
              <div className="dd-studio-bezel" style={{ margin: '0 auto' }}>
                <div className="dd-studio-screen dd-ambient-canvas" style={{ padding: 14, gap: 10, position: 'relative', overflow: 'hidden' }}>
                  {previewPulse > 0 && <span key={previewPulse} className="dd-preview-sync-ring" aria-hidden="true" />}
                  <div className="dd-studio-phone-top">
                    <span className="dd-studio-phone-title">System</span>
                    <div className="dd-studio-phone-pill">
                      <span style={{ width: 6, height: 6, borderRadius: 999, background: 'var(--color-accent)' }} />
                      <span>Connected</span>
                    </div>
                  </div>

                  <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'stretch' }}>
                    <GlassPanel className="dd-card-compact" style={{ padding: 14, gap: 6 }}>
                      <span className="dd-label-sm dd-muted">CPU</span>
                      <span className="dd-display-md">34%</span>
                      <span style={{ fontSize: 11.5, color: 'var(--color-accent)' }}>4.75 GHz · Normal</span>
                    </GlassPanel>
                    <GlassPanel className="dd-card-compact" style={{ padding: 14, gap: 6 }}>
                      <span className="dd-label-sm dd-muted">GPU</span>
                      <span className="dd-display-md">68%</span>
                      <span style={{ fontSize: 11.5, color: 'var(--color-accent-amber)' }}>VRAM 5.4 / 8 GB</span>
                    </GlassPanel>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <div className="dd-studio-phone-dock" style={{ borderRadius: 999, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.16)' }}>
                      <span className="dd-studio-phone-dot" />
                      <span className="dd-studio-phone-dot is-active" />
                      <span className="dd-studio-phone-dot" />
                      <span className="dd-studio-phone-dot" />
                    </div>
                  </div>
                </div>
              </div>
            </WobbleSurface>

            <span className="dd-label-sm dd-muted" style={{ fontSize: 11, opacity: 0.8 }}>
              {isLiquid ? 'Liquid Glass' : 'Obsidian Glass'} · {theme.glass_blur_px}px blur · {theme.corner_radius_px}px radius
            </span>
          </div>
        </div>
      </BorderGlowCard>

      {/* BOTTOM TIER: 3 Symmetric Glass Control Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 18,
          alignItems: 'stretch',
          flexShrink: 0,
        }}
      >
        {/* Card 1: Navigation & Glass Material */}
        <GlassPanel style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="dd-stack-xs">
            <div className="dd-card-header">
              <span className="dd-label-sm dd-muted">NAVIGATION</span>
              <span className="dd-label-sm dd-accent" style={{ fontSize: 10 }}>
                {navStyle === 'dock' ? 'LEFT DOCK' : navStyle === 'sidebar' ? 'SIDEBAR' : 'NAVBAR'}
              </span>
            </div>
            <div className="dd-row-xs">
              <button
                type="button"
                className={`dd-nav-preview-card ${navStyle === 'dock' ? 'is-active' : ''}`}
                onClick={() => onChangeNavStyle('dock')}
              >
                <div className="dd-nav-wireframe" aria-hidden="true">
                  <div style={{ width: 7, height: '82%', alignSelf: 'center', borderRadius: 999, background: navStyle === 'dock' ? 'var(--color-accent)' : 'rgba(255,255,255,0.22)' }} />
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ height: 7, borderRadius: 3, background: 'rgba(255,255,255,0.12)' }} />
                    <div style={{ flex: 1, borderRadius: 4, background: 'rgba(255,255,255,0.08)' }} />
                  </div>
                </div>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-on-surface)', whiteSpace: 'nowrap' }}>Left Dock</span>
              </button>

              <button
                type="button"
                className={`dd-nav-preview-card ${navStyle === 'sidebar' ? 'is-active' : ''}`}
                onClick={() => onChangeNavStyle('sidebar')}
              >
                <div className="dd-nav-wireframe" aria-hidden="true">
                  <div style={{ width: 15, height: '100%', borderRadius: 4, background: navStyle === 'sidebar' ? 'var(--color-accent)' : 'rgba(255,255,255,0.22)' }} />
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ height: 7, borderRadius: 3, background: 'rgba(255,255,255,0.12)' }} />
                    <div style={{ flex: 1, borderRadius: 4, background: 'rgba(255,255,255,0.08)' }} />
                  </div>
                </div>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-on-surface)', whiteSpace: 'nowrap' }}>Sidebar</span>
              </button>

              <button
                type="button"
                className={`dd-nav-preview-card ${navStyle === 'navbar' ? 'is-active' : ''}`}
                onClick={() => onChangeNavStyle('navbar')}
              >
                <div className="dd-nav-wireframe is-top" aria-hidden="true">
                  <div style={{ height: 9, width: '100%', borderRadius: 4, background: navStyle === 'navbar' ? 'var(--color-accent)' : 'rgba(255,255,255,0.22)' }} />
                  <div style={{ flex: 1, width: '100%', borderRadius: 4, background: 'rgba(255,255,255,0.08)' }} />
                </div>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-on-surface)', whiteSpace: 'nowrap' }}>Top Nav</span>
              </button>
            </div>
          </div>

          <div className="dd-stack-xs">
            <div className="dd-card-header">
              <span className="dd-label-sm dd-muted">GLASS MATERIAL</span>
              <span className="dd-label-sm dd-accent" style={{ fontSize: 10 }}>
                {isLiquid ? 'LIQUID' : 'OBSIDIAN'}
              </span>
            </div>
            <div className="dd-row-xs">
              <button
                type="button"
                className={`dd-nav-preview-card ${!isLiquid ? 'is-active' : ''}`}
                onClick={() => {
                  if (!isLiquid) return;
                  onChangeTheme({ ...theme, ui_style: 'obsidian' });
                }}
              >
                <div className="dd-nav-wireframe" aria-hidden="true" style={{ background: 'rgba(13, 15, 20, 0.92)', borderColor: 'rgba(255,255,255,0.12)' }}>
                  <div style={{ flex: 1, borderRadius: 6, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.10)' }} />
                </div>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-on-surface)', whiteSpace: 'nowrap' }}>Obsidian</span>
              </button>

              <button
                type="button"
                className={`dd-nav-preview-card ${isLiquid ? 'is-active' : ''}`}
                onClick={() => {
                  if (isLiquid) return;
                  onChangeTheme({ ...theme, ui_style: 'liquid-glass' });
                }}
              >
                <div
                  className="dd-nav-wireframe"
                  aria-hidden="true"
                  style={{
                    background: 'linear-gradient(135deg, rgba(16,20,28,0.65), rgba(var(--color-teal-rgb), 0.18))',
                    borderTop: '1px solid rgba(255,255,255,0.34)',
                    borderBottom: '1px solid rgba(var(--color-teal-rgb), 0.55)',
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.3), inset 0 -2px 6px rgba(var(--color-teal-rgb), 0.25)',
                  }}
                >
                  <div
                    style={{
                      flex: 1,
                      borderRadius: 6,
                      background: 'radial-gradient(circle at 22% 18%, rgba(255,255,255,0.18), transparent 55%), radial-gradient(circle at 85% 92%, rgba(var(--color-teal-rgb), 0.34), transparent 60%)',
                      border: '1px solid rgba(255,255,255,0.22)',
                    }}
                  />
                </div>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-on-surface)', whiteSpace: 'nowrap' }}>Liquid Glass</span>
              </button>
            </div>
          </div>
        </GlassPanel>

        {/* Card 2: Glass Optics */}
        <GlassPanel style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <span className="dd-label-sm dd-muted">OPTICS &amp; GEOMETRY</span>
          <div className="dd-settings-group" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            {[
              {
                label: 'Glass Blur',
                valueText: `${theme.glass_blur_px}px`,
                min: 10,
                max: 32,
                val: theme.glass_blur_px,
                onChange: (n: number) => onChangeTheme({ ...theme, glass_blur_px: n }),
              },
              {
                label: 'Glass Opacity',
                valueText: `${Math.round(theme.glass_opacity * 100)}%`,
                min: 4,
                max: 20,
                val: Math.round(theme.glass_opacity * 100),
                onChange: (n: number) => onChangeTheme({ ...theme, glass_opacity: n / 100 }),
              },
              {
                label: 'Border Highlight',
                valueText: `${Math.round(theme.glass_border_highlight * 100)}%`,
                min: 10,
                max: 45,
                val: Math.round(theme.glass_border_highlight * 100),
                onChange: (n: number) => onChangeTheme({ ...theme, glass_border_highlight: n / 100 }),
              },
              {
                label: 'Corner Radius',
                valueText: `${theme.corner_radius_px}px`,
                min: 8,
                max: 28,
                val: theme.corner_radius_px,
                onChange: (n: number) => onChangeTheme({ ...theme, corner_radius_px: n }),
              },
            ].map((s) => (
              <label key={s.label} className="dd-settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: '10px 12px' }}>
                <div className="dd-card-header">
                  <span style={{ fontSize: 12, fontWeight: 600 }}>{s.label}</span>
                  <span className="dd-label-sm dd-accent dd-tabular-nums">{s.valueText}</span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  value={s.val}
                  onChange={(e) => s.onChange(Number(e.target.value))}
                  className="dd-range"
                />
              </label>
            ))}
          </div>
        </GlassPanel>

        {/* Card 3: Display Protection */}
        <GlassPanel style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <span className="dd-label-sm dd-muted">DISPLAY PROTECTION</span>
          <div className="dd-settings-group" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div className="dd-settings-row">
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>Low-Blur Fallback</div>
                <div style={{ fontSize: 11.5, color: 'var(--color-on-surface-muted)' }}>Higher contrast on older WebViews</div>
              </div>
              <ToggleSwitch
                checked={theme.glass_fallback}
                ariaLabel="Toggle low-blur WebView fallback"
                onChange={(next) => onChangeTheme({ ...theme, glass_fallback: next })}
              />
            </div>

            <div className="dd-settings-row">
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>OLED Burn-In Protection</div>
                <div style={{ fontSize: 11.5, color: 'var(--color-on-surface-muted)' }}>1–2px micro-orbit + idle night dim</div>
              </div>
              <ToggleSwitch
                checked={theme.oled_protection !== false}
                ariaLabel="Toggle OLED burn-in protection"
                onChange={(next) => onChangeTheme({ ...theme, oled_protection: next })}
              />
            </div>

            {theme.oled_protection !== false && (
              <div className="dd-settings-row" style={{ gap: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--color-on-surface-muted)', whiteSpace: 'nowrap' }}>
                  Auto-dim idle
                </span>
                <div className="dd-row-xs">
                  {[
                    { min: 0, label: 'Off' },
                    { min: 2, label: '2m' },
                    { min: 5, label: '5m' },
                    { min: 10, label: '10m' },
                  ].map((opt) => {
                    const active = (theme.oled_dim_minutes ?? 5) === opt.min;
                    return (
                      <button
                        key={opt.min}
                        type="button"
                        onClick={() => onChangeTheme({ ...theme, oled_dim_minutes: opt.min })}
                        className={active ? 'dd-glass-accent-button dd-compact-btn' : 'dd-studio-subtle-btn'}
                        style={{
                          height: 28,
                          padding: '0 10px',
                          borderRadius: 8,
                          fontSize: 11.5,
                          fontWeight: 600,
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </GlassPanel>
      </div>

      {/* Navigation & Dock Customizer (applies to Dock, Sidebar & Top Navbar) */}
      {navItems.length > 0 && navPrefs && onChangeNavPrefs && (
        <GlassPanel style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14, flexShrink: 0 }}>
          <div className="dd-card-header">
            <div className="dd-stack-xs" style={{ gap: 2 }}>
              <span className="dd-label-sm dd-muted">Navigation Order</span>
              <span style={{ fontSize: 12, color: 'var(--color-on-surface-subtle)' }}>
                Drag to reorder across Dock, Sidebar, and Navbar
              </span>
            </div>
            <button
              type="button"
              className="dd-studio-subtle-btn"
              style={{ height: 30, padding: '0 12px', borderRadius: 9, fontSize: 11.5, fontWeight: 600 }}
              onClick={() => onChangeNavPrefs({ order: navItems.map((i) => i.id), hidden: [] })}
            >
              Reset order
            </button>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
              gap: 10,
            }}
          >
            {(() => {
              const order = navPrefs.order.length > 0 ? navPrefs.order : navItems.map((i) => i.id);
              const pos = new Map(order.map((id, idx) => [id, idx]));
              const sorted = [...navItems].sort((a, b) => (pos.get(a.id) ?? 999) - (pos.get(b.id) ?? 999));
              const toggleHidden = (id: string) => {
                if (id === 'themes') return;
                const isHidden = navPrefs.hidden.includes(id);
                const nextHidden = isHidden
                  ? navPrefs.hidden.filter((h) => h !== id)
                  : [...navPrefs.hidden, id];
                onChangeNavPrefs({ ...navPrefs, hidden: nextHidden });
              };
              return sorted.map((item, idx) => {
                const isHidden = navPrefs.hidden.includes(item.id);
                const locked = item.id === 'themes';
                const isDragging = draggingNavId === item.id;
                return (
                  <div
                    key={item.id}
                    ref={(el) => {
                      if (el) navTileRefs.current.set(item.id, el);
                      else navTileRefs.current.delete(item.id);
                    }}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      if ((e.target as HTMLElement).closest('button')) return;
                      navDragRef.current = {
                        active: false,
                        pointerId: e.pointerId,
                        id: item.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        lastX: e.clientX,
                        lastY: e.clientY,
                        anchorX: e.clientX,
                        anchorY: e.clientY,
                      };
                    }}
                    className={`dd-dnd-item ${isDragging ? 'is-dragging' : ''}`.trim()}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 11,
                      border: '1px solid rgba(255,255,255,0.09)',
                      background: isHidden ? 'rgba(255,255,255,0.015)' : 'rgba(255,255,255,0.035)',
                      opacity: isHidden ? 0.55 : 1,
                      touchAction: 'none',
                      ...(isDragging
                        ? {
                            transform: `translate3d(${dragNavOffset.x.toFixed(1)}px, ${dragNavOffset.y.toFixed(1)}px, 0) scale(1.03)`,
                            transition: 'background-color 140ms ease, border-color 140ms ease, box-shadow 140ms ease',
                          }
                        : {}),
                    }}
                  >
                    <div className="dd-row-xs" style={{ alignItems: 'center', minWidth: 0 }}>
                      <span className="dd-dnd-grip" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                      <span
                        className="dd-tabular-nums"
                        style={{
                          fontSize: 10,
                          fontWeight: 600,
                          color: 'var(--color-on-surface-subtle)',
                          minWidth: 12,
                        }}
                      >
                        {idx + 1}
                      </span>
                      <span style={{ color: isHidden ? 'var(--color-on-surface-subtle)' : 'var(--color-accent)', display: 'inline-flex', flexShrink: 0 }}>
                        <Icon name={item.icon} size={14} />
                      </span>
                      <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--color-on-surface)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {item.short}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                      <button
                        type="button"
                        disabled={locked}
                        aria-label={isHidden ? `Show ${item.short}` : `Hide ${item.short}`}
                        title={locked ? 'Themes stays visible' : isHidden ? 'Show tab' : 'Hide tab'}
                        className="dd-studio-mini-btn"
                        style={{
                          width: 'auto',
                          padding: '0 6px',
                          fontSize: 10,
                          fontWeight: 600,
                          color: isHidden ? 'var(--color-on-surface-subtle)' : 'var(--color-accent)',
                        }}
                        onClick={() => toggleHidden(item.id)}
                      >
                        {locked ? 'Pin' : isHidden ? 'Off' : 'On'}
                      </button>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </GlassPanel>
      )}
    </div>
  );
}
