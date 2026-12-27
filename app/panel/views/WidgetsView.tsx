import { useState, type MouseEvent } from 'react';
import { ExpandableCardModal, GlassPanel, SlidingTabs, TextReveal, TiltCard3D, type ExpandableCardItem } from '@shared/components';
import type { WidgetConfig } from '@shared/types';

export interface WidgetsViewProps {
  onAddWidget: (type: WidgetConfig['type'], label: string, w: number, h: number) => void;
  searchQuery?: string;
}

const CATEGORIES = ['All', 'Pet', 'Usage', 'Media', 'Controls', 'AI Usage', 'Clock'] as const;
const CATEGORY_TABS = CATEGORIES.map((c) => ({ value: c, label: c }));

const GALLERY: {
  type: WidgetConfig['type'];
  category: (typeof CATEGORIES)[number];
  title: string;
  desc: string;
  metric: string;
  w: number;
  h: number;
}[] = [
  { type: 'pet', category: 'Pet', title: 'Desk Pet', desc: 'Animated companion mirroring live PC load and activity.', metric: 'IDLE / GAMING', w: 7, h: 12 },
  { type: 'media_player', category: 'Media', title: 'Now Playing', desc: 'Live artwork, track title, progress bar, and master volume slider.', metric: 'SMTC · VOL', w: 6, h: 6 },
  { type: 'trackpad', category: 'Controls', title: 'Trackpad', desc: 'Touchpad cursor control, tap-to-click, right click, and edge scroll.', metric: 'MOUSE · SCROLL', w: 6, h: 6 },
  { type: 'keyboard', category: 'Controls', title: 'Keyboard', desc: 'Send typed text and navigation/control keys to the focused window.', metric: 'TEXT · KEYS', w: 6, h: 6 },
  { type: 'audio_devices', category: 'Media', title: 'Audio & Mic', desc: 'Switch speakers/headphones, microphone input, mute mic, and view webcam.', metric: 'OUT · IN · CAM', w: 6, h: 6 },
  { type: 'browser_tabs', category: 'Controls', title: 'Browser Tabs', desc: 'Switch Chrome/Edge tabs (Prev, Next, New, Close, #1–4).', metric: 'CTRL+TAB', w: 6, h: 5 },
  { type: 'discord_controls', category: 'Controls', title: 'Discord Controls', desc: 'Mute, deafen, and leave Discord hotkeys (Ctrl+Shift+M / D / L).', metric: 'MUTE · LEAVE', w: 6, h: 4 },
  { type: 'discord_panel', category: 'Controls', title: 'Discord', desc: 'Voice channel status, mute / deafen / leave, and Discord desktop state.', metric: 'VOICE · STATUS', w: 4, h: 5 },
  { type: 'clipboard_history', category: 'Controls', title: 'Clipboard History', desc: 'Opt-in last 10 copied texts in memory; tap to copy back.', metric: 'LAST 10', w: 6, h: 6 },
  { type: 'computer_time', category: 'Usage', title: 'Computer Time', desc: 'Tracks today’s foreground app usage time in this session.', metric: 'APP TIME', w: 6, h: 5 },
  { type: 'processes', category: 'Usage', title: 'Top Processes', desc: 'Live top CPU and RAM processes running on your PC.', metric: 'CPU · MB', w: 6, h: 6 },
  { type: 'cpu_usage', category: 'Usage', title: 'CPU Usage', desc: 'Usage percentage, core clock GHz, and flat sparkline.', metric: 'CPU · %', w: 6, h: 5 },
  { type: 'gpu_usage', category: 'Usage', title: 'GPU Usage', desc: 'Live GPU load percentage and VRAM allocation bar.', metric: 'GPU · VRAM', w: 6, h: 5 },
  { type: 'ram_usage', category: 'Usage', title: 'RAM Usage', desc: '12-segment discrete memory usage bar in GiB.', metric: 'RAM · GB', w: 6, h: 5 },
  { type: 'storage_usage', category: 'Usage', title: 'Storage Drives', desc: 'Per-drive capacity bars and disk read/write rates.', metric: 'STORAGE', w: 6, h: 5 },
  { type: 'network_strip', category: 'Usage', title: 'Network Speed', desc: 'Active adapter down/up Mbps strip.', metric: 'Mbps', w: 12, h: 2 },
  { type: 'shortcuts_grid', category: 'Controls', title: 'Shortcuts Grid', desc: 'Paginated grid of tactile glass action buttons.', metric: '5×2 GRID', w: 12, h: 12 },
  { type: 'ai_quotas', category: 'AI Usage', title: 'AI Quotas', desc: 'Dual 5-hour & weekly circular quota rings per AI tool.', metric: '5H · WK', w: 12, h: 6 },
  { type: 'ai_usage_row', category: 'AI Usage', title: 'AI Usage Cards', desc: 'Tracks session quota, burn rate, and reset countdown.', metric: 'QUOTA %', w: 12, h: 4 },
  { type: 'clock', category: 'Clock', title: 'Desk Clock', desc: 'High-contrast arm’s-length clock and date display.', metric: '12H / 24H', w: 5, h: 6 },
  { type: 'notes', category: 'Controls', title: 'Quick Note', desc: 'Custom desk note or reminder card.', metric: 'NOTE', w: 6, h: 5 },
];

export function WidgetsView({ onAddWidget, searchQuery = '' }: WidgetsViewProps) {
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]>('All');
  const [expanded, setExpanded] = useState<ExpandableCardItem | null>(null);
  const q = searchQuery.trim().toLowerCase();
  const visible = GALLERY.filter((g) => {
    const catOk = cat === 'All' || g.category === cat;
    const qOk = !q || `${g.title} ${g.desc} ${g.metric} ${g.category}`.toLowerCase().includes(q);
    return catOk && qOk;
  });

  const openWidgetDetails = (w: (typeof GALLERY)[number], e: MouseEvent<HTMLElement>) => {
    const originRect = e.currentTarget.getBoundingClientRect();
    setExpanded({
      id: w.type,
      title: w.title,
      subtitle: `${w.category} widget · Default size ${w.w}×${w.h}`,
      badge: w.metric,
      originRect,
      hero: (
        <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="dd-stack-xs">
            <span className="dd-label-sm dd-muted">{w.category}</span>
            <span className="dd-display-md dd-accent">{w.metric}</span>
          </div>
          <span className="dd-studio-count-badge dd-tabular-nums" style={{ fontSize: 13, padding: '6px 12px' }}>
            {w.w} × {w.h} grid
          </span>
        </div>
      ),
      content: (
        <>
          <p style={{ margin: 0, color: 'var(--color-on-surface)', fontSize: 14.5 }}>{w.desc}</p>
          <p style={{ margin: 0 }}>
            Drops cleanly onto your active page in the Layout Editor where you can drag to reposition,
            resize down to 2×2 or up to full-screen 12×12, toggle header/bevel styles, and preview live.
          </p>
        </>
      ),
      ctaLabel: 'Add to Active Page',
      onCta: () => onAddWidget(w.type, w.title, w.w, w.h),
    });
  };

  return (
    <div className="dd-stack-lg" style={{ width: '100%' }}>
      <div className="dd-card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
        <h1 className="dd-headline-lg">
          <TextReveal text="Widget Gallery" />
        </h1>
        <SlidingTabs
          tabs={CATEGORY_TABS}
          value={cat}
          onChange={setCat}
        />
      </div>

      {visible.length === 0 ? (
        <GlassPanel className="dd-card-compact dd-empty-state">
          <p className="dd-body-md dd-muted" style={{ margin: 0 }}>
            No widgets matching &ldquo;{searchQuery}&rdquo; in {cat}
          </p>
          {cat !== 'All' && (
            <button
              type="button"
              className="dd-studio-subtle-btn dd-empty-state-action"
              onClick={() => setCat('All')}
            >
              Show all categories
            </button>
          )}
        </GlassPanel>
      ) : (
        <section className="dd-gallery-grid">
          {visible.map((w) => (
            <TiltCard3D key={w.type} maxTilt={5}>
              <div
                role="button"
                tabIndex={0}
                style={{ height: '100%', cursor: 'pointer', display: 'flex', flexDirection: 'column' }}
                onClick={(e) => openWidgetDetails(w, e)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setExpanded({
                      id: w.type,
                      title: w.title,
                      subtitle: `${w.category} widget · Default size ${w.w}×${w.h}`,
                      badge: w.metric,
                      hero: (
                        <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div className="dd-stack-xs">
                            <span className="dd-label-sm dd-muted">{w.category}</span>
                            <span className="dd-display-md dd-accent">{w.metric}</span>
                          </div>
                          <span className="dd-studio-count-badge dd-tabular-nums" style={{ fontSize: 13, padding: '6px 12px' }}>
                            {w.w} × {w.h} grid
                          </span>
                        </div>
                      ),
                      content: <p style={{ margin: 0, color: 'var(--color-on-surface)', fontSize: 14.5 }}>{w.desc}</p>,
                      ctaLabel: 'Add to Active Page',
                      onCta: () => onAddWidget(w.type, w.title, w.w, w.h),
                    });
                  }
                }}
              >
                <GlassPanel className="dd-card-compact" style={{ height: '100%', justifyContent: 'space-between', gap: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span className="dd-label-sm dd-muted" style={{ letterSpacing: '0.06em' }}>
                      {w.category}
                    </span>
                    <span className="dd-studio-count-badge dd-tabular-nums" style={{ fontSize: 10.5 }}>
                      {w.w}×{w.h}
                    </span>
                  </div>
                  <div className="dd-stack-xs" style={{ flex: 1 }}>
                    <h2 className="dd-headline-md" style={{ fontSize: 17 }}>{w.title}</h2>
                    <p className="dd-body-md dd-muted" style={{ fontSize: 12.5, lineHeight: 1.45 }}>{w.desc}</p>
                  </div>
                  <button
                    type="button"
                    className="dd-glass-control dd-compact-btn"
                    style={{ width: '100%', height: 34, borderRadius: 10 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddWidget(w.type, w.title, w.w, w.h);
                    }}
                  >
                    <span className="dd-label-sm" style={{ fontWeight: 600 }}>Add to page</span>
                  </button>
                </GlassPanel>
              </div>
            </TiltCard3D>
          ))}
        </section>
      )}
      <ExpandableCardModal item={expanded} onClose={() => setExpanded(null)} />
    </div>
  );
}
