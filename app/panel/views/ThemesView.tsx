import { useRef } from 'react';
import { GlassPanel } from '@shared/components';
import type { AccentToken, ThemeConfig, ThemePreset } from '@shared/types';

export interface ThemesViewProps {
  theme: ThemeConfig;
  onChangeTheme: (next: ThemeConfig) => void;
}

const ACCENTS: { token: AccentToken; label: string; colorVar: string }[] = [
  { token: 'accent-teal', label: 'Soft Teal', colorVar: 'var(--color-accent-teal)' },
  { token: 'accent-amber', label: 'Warm Amber', colorVar: 'var(--color-accent-amber)' },
  { token: 'warning-red', label: 'Warning Red', colorVar: 'var(--color-warning-red)' },
  { token: 'on-surface', label: 'Pure White', colorVar: 'var(--color-on-surface)' },
];

const PRESETS: { id: ThemePreset; label: string; dotVar: string; patch: Partial<ThemeConfig> }[] = [
  { id: 'charcoal-glass', label: 'Charcoal Glass', dotVar: 'var(--color-accent-teal)', patch: { accent_token: 'accent-teal', glass_blur_px: 24, glass_opacity: 0.09, glass_border_highlight: 0.26, corner_radius_px: 24 } },
  { id: 'amber-studio', label: 'Amber Studio', dotVar: 'var(--color-accent-amber)', patch: { accent_token: 'accent-amber', glass_blur_px: 24, glass_opacity: 0.09, glass_border_highlight: 0.26, corner_radius_px: 24 } },
  { id: 'high-contrast', label: 'High Contrast', dotVar: 'var(--color-on-surface)', patch: { accent_token: 'on-surface', glass_blur_px: 24, glass_opacity: 0.14, glass_border_highlight: 0.4, corner_radius_px: 16 } },
  { id: 'midnight-crisp', label: 'Midnight Crisp', dotVar: 'var(--color-accent-teal)', patch: { accent_token: 'accent-teal', glass_blur_px: 16, glass_opacity: 0.07, glass_border_highlight: 0.3, corner_radius_px: 12 } },
];

/** Dark charcoal only, Inter only — enforces Phase 0 design rules. */
export function ThemesView({ theme, onChangeTheme }: ThemesViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(theme, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'deskdock-theme.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<ThemeConfig>;
      onChangeTheme({ ...theme, ...parsed, font_family: 'Inter' });
    } catch {
      // Ignore invalid JSON file cleanly.
    }
  };

  return (
    <div className="dd-themes-grid">
      <div className="dd-themes-top">
        <GlassPanel className="dd-themes-controls">
          <h1 className="dd-headline-lg">Themes</h1>

          <div className="dd-stack-xs">
            <span className="dd-label-sm dd-muted">ACCENT COLOUR (SOLID)</span>
            <div className="dd-row-md">
              {ACCENTS.map((acc) => (
                <button
                  key={acc.token}
                  type="button"
                  aria-label={acc.label}
                  data-active={theme.accent_token === acc.token ? 'true' : 'false'}
                  className="dd-swatch-btn"
                  style={{ backgroundColor: acc.colorVar }}
                  onClick={() => onChangeTheme({ ...theme, accent_token: acc.token })}
                />
              ))}
            </div>
          </div>

          <label className="dd-stack-xs">
            <div className="dd-card-header">
              <span className="dd-label-sm dd-muted">GLASS BLUR</span>
              <span className="dd-label-sm dd-tabular-nums">{theme.glass_blur_px}px</span>
            </div>
            <input
              type="range"
              min={10}
              max={32}
              value={theme.glass_blur_px}
              onChange={(e) => onChangeTheme({ ...theme, glass_blur_px: Number(e.target.value) })}
              className="dd-range"
            />
          </label>

          <label className="dd-stack-xs">
            <div className="dd-card-header">
              <span className="dd-label-sm dd-muted">GLASS OPACITY</span>
              <span className="dd-label-sm dd-tabular-nums">{Math.round(theme.glass_opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={4}
              max={20}
              value={Math.round(theme.glass_opacity * 100)}
              onChange={(e) => onChangeTheme({ ...theme, glass_opacity: Number(e.target.value) / 100 })}
              className="dd-range"
            />
          </label>

          <label className="dd-stack-xs">
            <div className="dd-card-header">
              <span className="dd-label-sm dd-muted">BORDER HIGHLIGHT</span>
              <span className="dd-label-sm dd-tabular-nums">{Math.round(theme.glass_border_highlight * 100)}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={45}
              value={Math.round(theme.glass_border_highlight * 100)}
              onChange={(e) => onChangeTheme({ ...theme, glass_border_highlight: Number(e.target.value) / 100 })}
              className="dd-range"
            />
          </label>

          <label className="dd-stack-xs">
            <div className="dd-card-header">
              <span className="dd-label-sm dd-muted">CORNER RADIUS</span>
              <span className="dd-label-sm dd-tabular-nums">{theme.corner_radius_px}px</span>
            </div>
            <input
              type="range"
              min={8}
              max={28}
              value={theme.corner_radius_px}
              onChange={(e) => onChangeTheme({ ...theme, corner_radius_px: Number(e.target.value) })}
              className="dd-range"
            />
          </label>

          <label className="dd-glass-control dd-card-header" style={{ padding: '10px 14px' }}>
            <span className="dd-body-md">Weak WebView fallback (no blur)</span>
            <input
              type="checkbox"
              checked={theme.glass_fallback}
              onChange={(e) => onChangeTheme({ ...theme, glass_fallback: e.target.checked })}
              className="dd-checkbox"
            />
          </label>
        </GlassPanel>

        <GlassPanel className="dd-card" style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <span className="dd-label-lg dd-muted">LIVE PHONE PREVIEW</span>
          <div className="dd-phone-frame">
            <div className="dd-phone-screen">
              <div
                className="dd-backdrop-shape"
                style={{ right: 16, top: 12, width: 96, height: 52, borderRadius: 'var(--radius-xl)', backgroundColor: 'var(--color-accent-amber)' }}
              />
              <div
                className="dd-backdrop-shape"
                style={{ left: 58, bottom: 12, width: 96, height: 52, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-accent-teal)' }}
              />
              <div className="dd-phone-mini-rail dd-glass-rail">
                <div className="dd-glass-pill-active" style={{ width: 28, height: 28 }} />
                <div className="dd-glass-control" style={{ width: 28, height: 28 }} />
                <div className="dd-glass-control" style={{ width: 28, height: 28 }} />
              </div>
              <div style={{ flex: 1, padding: 20, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, alignItems: 'center', zIndex: 'var(--z-content)' }}>
                <GlassPanel className="dd-card-compact" style={{ height: 164 }}>
                  <span className="dd-label-sm dd-muted">CPU USAGE</span>
                  <span className="dd-display-md">42%</span>
                  <span className="dd-body-md dd-accent">Clock: 4.85 GHz</span>
                </GlassPanel>
                <GlassPanel className="dd-card-compact" style={{ height: 164 }}>
                  <span className="dd-label-sm dd-muted">GPU USAGE</span>
                  <span className="dd-display-md">78%</span>
                  <span className="dd-body-md" style={{ color: 'var(--color-accent-amber)' }}>VRAM 6.4 / 8.0 GB</span>
                </GlassPanel>
              </div>
            </div>
          </div>
          <span className="dd-label-sm dd-muted">Dark Charcoal · Inter · Real Glass</span>
        </GlassPanel>
      </div>

      <GlassPanel className="dd-strip-bar">
        <div className="dd-row-md">
          <span className="dd-label-sm dd-muted">PRESETS</span>
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChangeTheme({ ...theme, preset: p.id, ...p.patch })}
              className={theme.preset === p.id ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
            >
              <span className="dd-dot" style={{ backgroundColor: p.dotVar }} />
              <span className="dd-label-sm">{p.label}</span>
            </button>
          ))}
        </div>

        <div className="dd-row-sm">
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => void importJson(e.target.files?.[0])}
          />
          <button type="button" className="dd-glass-control dd-compact-btn" onClick={() => fileRef.current?.click()}>
            <span className="dd-label-sm">Import theme</span>
          </button>
          <button type="button" className="dd-glass-control dd-compact-btn" onClick={exportJson}>
            <span className="dd-label-sm">Export theme</span>
          </button>
        </div>
      </GlassPanel>
    </div>
  );
}
