import { useEffect, useState } from 'react';
import type { ActivityPayload, ActivityState } from '../types';
import { GlassPanel } from './Primitives';

const PET_STATES: { key: ActivityState; label: string; dotVar: string }[] = [
  { key: 'idle', label: 'Idle', dotVar: 'var(--color-on-surface-muted)' },
  { key: 'typing', label: 'Typing', dotVar: 'var(--color-accent-teal)' },
  { key: 'gaming', label: 'Gaming', dotVar: 'var(--color-accent-teal)' },
  { key: 'high_load', label: 'High CPU', dotVar: 'var(--color-accent-amber)' },
  { key: 'sleeping', label: 'Sleeping', dotVar: 'var(--color-on-surface-subtle)' },
  { key: 'disconnected', label: 'Disconnected', dotVar: 'var(--color-warning-red)' },
];

const PET_BADGES: Record<ActivityState, string> = {
  idle: 'STANDING BY',
  typing: 'TYPING',
  gaming: 'GAMING',
  high_load: 'HIGH LOAD',
  sleeping: 'ZZZ',
  disconnected: 'OFFLINE',
};

const PET_PATHS: Record<ActivityState, { eyes: string; mouth: string }> = {
  idle: {
    eyes: 'M92 112 L106 112 M134 112 L148 112',
    mouth: 'M114 128 L126 128',
  },
  typing: {
    eyes: 'M94 110 A4 4 0 1 1 93.9 110 M142 110 A4 4 0 1 1 141.9 110',
    mouth: 'M114 128 Q120 132 126 128',
  },
  gaming: {
    eyes: 'M92 114 Q100 102 108 114 M132 114 Q140 102 148 114',
    mouth: 'M112 128 Q120 136 128 128',
  },
  high_load: {
    eyes: 'M92 108 L106 114 M148 108 L134 114',
    mouth: 'M110 130 Q120 124 130 130',
  },
  sleeping: {
    eyes: 'M90 114 Q100 120 110 114 M130 114 Q140 120 150 114',
    mouth: 'M118 128 A3 3 0 1 1 117.9 128',
  },
  disconnected: {
    eyes: 'M92 116 Q100 110 108 116 M132 116 Q140 110 148 116',
    mouth: 'M110 134 Q120 124 130 134',
  },
};

export interface DeskPetProps {
  state: ActivityState;
  size?: number;
  showStateStrip?: boolean;
  onSelectState?: (state: ActivityState) => void;
}

/**
 * Flat 3-colour vector companion pet matching the Stitch export.
 * Uses CSS variables from `theme.css` only (no hard-coded hex values).
 */
export function DeskPet({ state, size = 320, showStateStrip = false, onSelectState }: DeskPetProps) {
  const face = PET_PATHS[state] ?? PET_PATHS.idle;
  const eyeColor = state === 'disconnected' ? 'var(--color-warning-red)' : 'var(--color-pet-primary)';

  return (
    <div className="dd-pet-stage">
      <div className={`dd-pet-anim-${state}`} style={{ position: 'relative', zIndex: 'var(--z-content)' }}>
        <svg
          width={size}
          height={size}
          viewBox="0 0 240 240"
          fill="none"
          role="img"
          aria-label={`DeskDock companion pet in ${state} state`}
        >
          {/* Antenna */}
          <line x1="120" y1="38" x2="120" y2="62" stroke="var(--color-pet-body)" strokeWidth="6" strokeLinecap="round" />
          <circle cx="120" cy="30" r="10" fill="var(--color-pet-secondary)" />
          {/* Ears */}
          <rect x="44" y="96" width="16" height="44" rx="8" fill="var(--color-pet-secondary)" />
          <rect x="180" y="96" width="16" height="44" rx="8" fill="var(--color-pet-secondary)" />
          {/* Head / Body */}
          <rect x="56" y="62" width="128" height="122" rx="34" fill="var(--color-pet-body)" />
          {/* Visor */}
          <rect x="74" y="84" width="92" height="58" rx="18" fill="var(--color-pet-visor)" />
          {/* Eyes & Mouth */}
          <path d={face.eyes} stroke={eyeColor} strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d={face.mouth} stroke="var(--color-pet-secondary)" strokeWidth="5" strokeLinecap="round" fill="none" />
          {/* Feet */}
          <rect x="82" y="180" width="26" height="18" rx="9" fill="var(--color-pet-primary)" />
          <rect x="132" y="180" width="26" height="18" rx="9" fill="var(--color-pet-primary)" />
          {/* State Props */}
          {state === 'gaming' && (
            <g>
              <rect x="84" y="148" width="72" height="32" rx="14" fill="var(--color-pet-prop)" stroke="var(--color-pet-primary)" strokeWidth="4" />
              <line x1="98" y1="164" x2="108" y2="164" stroke="var(--color-pet-body)" strokeWidth="3" strokeLinecap="round" />
              <line x1="103" y1="159" x2="103" y2="169" stroke="var(--color-pet-body)" strokeWidth="3" strokeLinecap="round" />
              <circle cx="136" cy="161" r="3.5" fill="var(--color-pet-secondary)" />
              <circle cx="144" cy="167" r="3.5" fill="var(--color-pet-primary)" />
            </g>
          )}
          {state === 'typing' && (
            <g>
              <rect x="78" y="156" width="84" height="22" rx="6" fill="var(--color-pet-prop)" stroke="var(--color-pet-primary)" strokeWidth="3" />
              <line x1="88" y1="167" x2="152" y2="167" stroke="var(--color-pet-body)" strokeWidth="3" strokeDasharray="6 4" />
            </g>
          )}
          {state === 'high_load' && (
            <path d="M158 90 Q166 102 158 108 Q150 102 158 90 Z" fill="var(--color-pet-secondary)" />
          )}
          {state === 'sleeping' && (
            <text
              x="164"
              y="68"
              fill="var(--color-pet-secondary)"
              fontFamily="var(--font-family-base)"
              fontWeight="700"
              fontSize="22"
            >
              Zzz
            </text>
          )}
        </svg>
      </div>

      <div className="dd-glass-panel dd-pet-ledge" aria-hidden="true" />

      {showStateStrip && (
        <div className="dd-pet-state-strip">
          {PET_STATES.map((item) => {
            const active = state === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectState?.(item.key)}
                className={`dd-chip-btn ${active ? 'dd-glass-pill-active' : 'dd-glass-chip'}`}
              >
                <span className="dd-dot" style={{ backgroundColor: item.dotVar }} aria-hidden="true" />
                <span className="dd-label-lg">{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export interface ClockWidgetProps {
  label?: string;
  clockFormat?: '12h' | '24h';
  showSeconds?: boolean;
  showDate?: boolean;
}

export function ClockWidget({
  label = 'LOCAL TIME',
  clockFormat = '12h',
  showSeconds = false,
  showDate = true,
}: ClockWidgetProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hours24 = now.getHours();
  const suffix = clockFormat === '12h' ? (hours24 >= 12 ? 'PM' : 'AM') : '';
  const hours = clockFormat === '12h' ? hours24 % 12 || 12 : hours24;
  const hh = String(hours).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const timeText = showSeconds ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
  const dateText = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <GlassPanel className="dd-card">
      <header className="dd-card-header">
        <h2 className="dd-label-lg dd-muted">{label}</h2>
      </header>
      <div className="dd-row-md">
        <span className="dd-display-xl">{timeText}</span>
        {suffix && <span className="dd-headline-lg dd-muted">{suffix}</span>}
      </div>
      {showDate && <p className="dd-headline-md dd-muted">{dateText}</p>}
    </GlassPanel>
  );
}

export interface ActivityStatusWidgetProps {
  label?: string;
  activity: ActivityPayload | null;
}

export function ActivityStatusWidget({
  label = 'WHAT YOUR PC IS DOING',
  activity,
}: ActivityStatusWidgetProps) {
  const state: ActivityState = activity?.state ?? 'disconnected';
  const badgeColor =
    state === 'disconnected'
      ? 'var(--color-warning-red)'
      : activity?.load_level === 'high'
        ? 'var(--color-load-high)'
        : activity?.load_level === 'warm'
          ? 'var(--color-load-warm)'
          : 'var(--color-accent)';

  return (
    <GlassPanel className="dd-card">
      <header className="dd-card-header">
        <h2 className="dd-label-lg dd-muted">{label}</h2>
        <span className="dd-label-sm" style={{ color: badgeColor }}>
          {PET_BADGES[state]}
        </span>
      </header>
      <p className="dd-headline-lg">{activity?.headline ?? 'Waiting for PC link'}</p>
      <p className="dd-body-lg dd-muted">{activity?.subline ?? 'Attempting automatic reconnect'}</p>
    </GlassPanel>
  );
}
