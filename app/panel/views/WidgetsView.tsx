import { useState } from 'react';
import { GlassPanel } from '@shared/components';
import type { WidgetConfig } from '@shared/types';

export interface WidgetsViewProps {
  onAddWidget: (type: WidgetConfig['type'], label: string, w: number, h: number) => void;
}

const CATEGORIES = ['All', 'Pet', 'Usage', 'Shortcuts', 'AI Usage', 'Clock'] as const;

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
  { type: 'cpu_usage', category: 'Usage', title: 'CPU Usage', desc: 'Usage percentage, core clock GHz, and flat sparkline.', metric: 'CPU · %', w: 6, h: 5 },
  { type: 'gpu_usage', category: 'Usage', title: 'GPU Usage', desc: 'Live GPU load percentage and VRAM allocation bar.', metric: 'GPU · VRAM', w: 6, h: 5 },
  { type: 'ram_usage', category: 'Usage', title: 'RAM Usage', desc: '12-segment discrete memory usage bar in GiB.', metric: 'RAM · GB', w: 6, h: 5 },
  { type: 'storage_usage', category: 'Usage', title: 'Storage Drives', desc: 'Per-drive capacity bars and disk read/write rates.', metric: 'STORAGE', w: 6, h: 5 },
  { type: 'network_strip', category: 'Usage', title: 'Network Speed', desc: 'Active adapter down/up Mbps strip.', metric: 'Mbps', w: 12, h: 2 },
  { type: 'shortcuts_grid', category: 'Shortcuts', title: 'Shortcuts Grid', desc: 'Paginated grid of tactile glass action buttons.', metric: '5×2 GRID', w: 12, h: 12 },
  { type: 'ai_usage_row', category: 'AI Usage', title: 'AI Usage Cards', desc: 'Tracks session quota, burn rate, and reset countdown.', metric: 'QUOTA %', w: 12, h: 4 },
  { type: 'clock', category: 'Clock', title: 'Desk Clock', desc: 'High-contrast arm’s-length clock and date display.', metric: '12H / 24H', w: 5, h: 6 },
];

export function WidgetsView({ onAddWidget }: WidgetsViewProps) {
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]>('All');
  const visible = cat === 'All' ? GALLERY : GALLERY.filter((g) => g.category === cat);

  return (
    <div className="dd-stack-lg" style={{ width: '100%' }}>
      <div className="dd-card-header">
        <h1 className="dd-headline-lg">Widget Gallery</h1>
        <div className="dd-row-sm" style={{ flexWrap: 'wrap' }}>
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCat(item)}
              className={cat === item ? 'dd-glass-accent-button dd-compact-btn' : 'dd-glass-chip dd-compact-btn'}
              style={{ borderRadius: 'var(--radius-full)', height: 36 }}
            >
              <span className="dd-label-sm">{item}</span>
            </button>
          ))}
        </div>
      </div>

      <section className="dd-gallery-grid">
        {visible.map((w) => (
          <GlassPanel key={w.type} className="dd-card-compact">
            <div className="dd-glass-input dd-preview-box">
              <span className="dd-label-sm dd-muted">{w.category}</span>
              <span className="dd-headline-md dd-accent">{w.metric}</span>
            </div>
            <div className="dd-stack-xs">
              <h2 className="dd-headline-md">{w.title}</h2>
              <p className="dd-body-md dd-muted">{w.desc}</p>
            </div>
            <button
              type="button"
              className="dd-glass-control dd-compact-btn"
              onClick={() => onAddWidget(w.type, w.title, w.w, w.h)}
            >
              <span className="dd-label-sm dd-accent">Add to active page</span>
            </button>
          </GlassPanel>
        ))}
      </section>
    </div>
  );
}
