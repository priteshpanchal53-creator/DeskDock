import { Icon } from '../icons';
import type { StatsPayload } from '../types';
import { GlassPanel } from './Primitives';

export interface MediaPlayerWidgetProps {
  onAction?: (actionId: string) => void;
  title?: string;
}

/**
 * Now Playing / Media & Volume control widget (glass card).
 * Sends allowlisted action IDs only (`media_prev`, `play_pause`, `media_next`, `volume_mute`, `volume_down`, `volume_up`).
 */
export function MediaPlayerWidget({ onAction, title }: MediaPlayerWidgetProps) {
  return (
    <GlassPanel className="dd-card-compact" style={{ gap: 10, justifyContent: 'space-between' }}>
      <div className="dd-row-md" style={{ alignItems: 'center' }}>
        <div
          className="dd-glass-input"
          style={{
            width: 52,
            height: 52,
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-accent)',
            flexShrink: 0,
          }}
        >
          <Icon name="music" size={24} />
        </div>
        <div className="dd-stack-xs" style={{ minWidth: 0 }}>
          <span className="dd-label-sm" style={{ color: 'var(--color-accent)' }}>
            MEDIA
          </span>
          <span className="dd-headline-md" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {title || 'PC Media Controls'}
          </span>
          <span className="dd-body-md dd-muted" style={{ fontSize: 12 }}>
            Tap Play/Pause or skip track
          </span>
        </div>
      </div>

      <div className="dd-row-sm" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <div className="dd-row-sm" style={{ alignItems: 'center' }}>
          <button
            type="button"
            className="dd-glass-control dd-compact-btn"
            aria-label="Previous track"
            onClick={() => onAction?.('media_prev')}
          >
            <Icon name="skip_back" size={18} />
          </button>
          <button
            type="button"
            className="dd-glass-accent-button dd-compact-btn"
            style={{ width: 46, height: 42, borderRadius: 'var(--radius-full)', padding: 0, justifyContent: 'center' }}
            aria-label="Play or pause"
            onClick={() => onAction?.('play_pause')}
          >
            <Icon name="play_pause" size={20} />
          </button>
          <button
            type="button"
            className="dd-glass-control dd-compact-btn"
            aria-label="Next track"
            onClick={() => onAction?.('media_next')}
          >
            <Icon name="skip_forward" size={18} />
          </button>
        </div>

        <div className="dd-row-sm" style={{ alignItems: 'center' }}>
          <button
            type="button"
            className="dd-glass-control dd-compact-btn"
            aria-label="Mute"
            onClick={() => onAction?.('volume_mute')}
          >
            <Icon name="volume_x" size={16} />
          </button>
          <button
            type="button"
            className="dd-glass-control dd-compact-btn"
            aria-label="Volume down"
            onClick={() => onAction?.('volume_down')}
          >
            <span className="dd-label-sm">-</span>
          </button>
          <button
            type="button"
            className="dd-glass-control dd-compact-btn"
            aria-label="Volume up"
            onClick={() => onAction?.('volume_up')}
          >
            <span className="dd-label-sm">+</span>
          </button>
        </div>
      </div>
    </GlassPanel>
  );
}

/**
 * Top Processes widget (read-only CPU & RAM list from live telemetry).
 */
export function ProcessesWidget({ stats }: { stats: StatsPayload | null }) {
  const procs = stats?.processes ?? [];
  return (
    <GlassPanel className="dd-card-compact" style={{ gap: 8 }}>
      <header className="dd-card-header">
        <span className="dd-label-lg dd-muted">TOP PROCESSES</span>
        <Icon name="activity" size={16} />
      </header>
      {procs.length === 0 ? (
        <p className="dd-body-md dd-muted">Waiting for process telemetry...</p>
      ) : (
        <div className="dd-stack-xs">
          {procs.map((p, idx) => (
            <div
              key={`${p.name}_${idx}`}
              className="dd-row-sm"
              style={{ justifyContent: 'space-between', alignItems: 'center' }}
            >
              <span className="dd-body-md" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '56%' }}>
                {p.name}
              </span>
              <span className="dd-label-sm dd-tabular-nums dd-muted">
                {p.cpu_pct.toFixed(0)}% · {Math.round(p.ram_mb)} MB
              </span>
            </div>
          ))}
        </div>
      )}
    </GlassPanel>
  );
}

/**
 * Quick Note / Scratchpad widget configured in the Page Editor.
 */
export function NotesWidget({ label, text }: { label?: string; text?: string }) {
  return (
    <GlassPanel className="dd-card-compact" style={{ gap: 8 }}>
      <header className="dd-card-header">
        <span className="dd-label-lg dd-muted">{label || 'NOTE'}</span>
        <Icon name="note" size={16} />
      </header>
      <p className="dd-body-md" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
        {text || 'Edit this note in the PC Control Panel → Layout Editor.'}
      </p>
    </GlassPanel>
  );
}
