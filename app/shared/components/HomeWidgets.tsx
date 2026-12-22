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

export interface DeskPetProps {
  state: ActivityState;
  size?: number;
  showStateStrip?: boolean;
  onSelectState?: (state: ActivityState) => void;
}

/**
 * Pixel-art orange cat desk companion with 6 live PC activity states.
 */
export function DeskPet({ state, size = 320, showStateStrip = false, onSelectState }: DeskPetProps) {
  const isDisconnected = state === 'disconnected';
  const isTyping = state === 'typing';
  const isGaming = state === 'gaming';
  const isHighLoad = state === 'high_load';
  const isSleeping = state === 'sleeping';

  return (
    <div className="dd-pet-stage">
      <div className={`dd-pet-anim-${state}`} style={{ position: 'relative', zIndex: 'var(--z-content)' }}>
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          shapeRendering="crispEdges"
          role="img"
          aria-label={`DeskDock companion pet in ${state} state`}
          style={{ opacity: isDisconnected ? 0.5 : 1 }}
        >
          {/* Sleeping mat */}
          {isSleeping && <rect x="6" y="25" width="20" height="2" fill="#5A4B81" />}

          {/* Tail (right side) */}
          <rect x="24" y="18" width="2" height="4" fill="#D97E34" />
          <rect x="25" y="15" width="2" height="4" fill="#F4A950" />

          {/* Ears */}
          <rect x="7" y="8" width="4" height="4" fill="#F4A950" />
          <rect x="8" y="9" width="2" height="2" fill="#D97E34" />
          <rect x="21" y="8" width="4" height="4" fill="#F4A950" />
          <rect x="22" y="9" width="2" height="2" fill="#D97E34" />

          {/* Headphones band (typing / gaming) */}
          {(isTyping || isGaming) && (
            <>
              <rect x="7" y="7" width="18" height="2" fill="#232730" />
              <rect x="5" y="12" width="2" height="6" fill="#232730" />
              <rect x="25" y="12" width="2" height="6" fill="#232730" />
              <rect x="4" y="14" width="2" height="2" fill="#4FD1C5" />
              <rect x="26" y="14" width="2" height="2" fill="#F56565" />
            </>
          )}

          {/* Main Head & Chubby Body */}
          <rect x="7" y="10" width="18" height="14" fill="#F4A950" />
          <rect x="6" y="12" width="20" height="10" fill="#F4A950" />
          {/* Forehead stripes */}
          <rect x="14" y="10" width="1" height="2" fill="#D97E34" />
          <rect x="17" y="10" width="1" height="2" fill="#D97E34" />

          {/* Cream Muzzle & Belly */}
          <rect x="10" y="17" width="12" height="6" fill="#FDE1B2" />
          <rect x="12" y="16" width="8" height="2" fill="#FDE1B2" />

          {/* Rosy Cheeks */}
          <rect x="7" y="17" width="2" height="2" fill="#FFA5B0" />
          <rect x="23" y="17" width="2" height="2" fill="#FFA5B0" />

          {/* Paws */}
          <rect x="8" y="23" width="4" height="2" fill="#D97E34" />
          <rect x="20" y="23" width="4" height="2" fill="#D97E34" />

          {/* Eyes by state */}
          {isSleeping ? (
            <>
              <rect x="9" y="15" width="3" height="1" fill="#3B2416" />
              <rect x="20" y="15" width="3" height="1" fill="#3B2416" />
              {/* Zzz */}
              <rect x="25" y="7" width="2" height="1" fill="#8088B8" />
              <rect x="26" y="8" width="1" height="1" fill="#8088B8" />
              <rect x="25" y="9" width="2" height="1" fill="#8088B8" />
              <rect x="27" y="4" width="3" height="1" fill="#9CA6DB" />
              <rect x="28" y="5" width="1" height="1" fill="#9CA6DB" />
              <rect x="27" y="6" width="3" height="1" fill="#9CA6DB" />
            </>
          ) : isHighLoad ? (
            <>
              {/* Wide startled eyes */}
              <rect x="9" y="13" width="4" height="4" fill="#FFFFFF" />
              <rect x="10" y="14" width="2" height="2" fill="#14161A" />
              <rect x="19" y="13" width="4" height="4" fill="#FFFFFF" />
              <rect x="20" y="14" width="2" height="2" fill="#14161A" />
              {/* Sweat drop */}
              <rect x="25" y="10" width="2" height="3" fill="#63B3ED" />
              <rect x="24" y="11" width="4" height="1" fill="#63B3ED" />
            </>
          ) : isDisconnected ? (
            <>
              <rect x="9" y="14" width="1" height="1" fill="#FF5C5C" />
              <rect x="11" y="14" width="1" height="1" fill="#FF5C5C" />
              <rect x="10" y="15" width="1" height="1" fill="#FF5C5C" />
              <rect x="9" y="16" width="1" height="1" fill="#FF5C5C" />
              <rect x="11" y="16" width="1" height="1" fill="#FF5C5C" />
              <rect x="20" y="14" width="1" height="1" fill="#FF5C5C" />
              <rect x="22" y="14" width="1" height="1" fill="#FF5C5C" />
              <rect x="21" y="15" width="1" height="1" fill="#FF5C5C" />
              <rect x="20" y="16" width="1" height="1" fill="#FF5C5C" />
              <rect x="22" y="16" width="1" height="1" fill="#FF5C5C" />
            </>
          ) : (
            <>
              {/* Normal / Typing / Gaming bright pixel eyes */}
              <rect x="9" y="14" width="3" height="3" fill="#14161A" />
              <rect x="9" y="14" width="1" height="1" fill="#FFFFFF" />
              <rect x="20" y="14" width="3" height="3" fill="#14161A" />
              <rect x="20" y="14" width="1" height="1" fill="#FFFFFF" />
            </>
          )}

          {/* Teal pixel glasses in typing (coding) state */}
          {isTyping && (
            <>
              <rect x="8" y="13" width="5" height="1" fill="#4FD1C5" />
              <rect x="8" y="17" width="5" height="1" fill="#4FD1C5" />
              <rect x="8" y="14" width="1" height="3" fill="#4FD1C5" />
              <rect x="12" y="14" width="1" height="3" fill="#4FD1C5" />
              <rect x="13" y="15" width="6" height="1" fill="#4FD1C5" />
              <rect x="19" y="13" width="5" height="1" fill="#4FD1C5" />
              <rect x="19" y="17" width="5" height="1" fill="#4FD1C5" />
              <rect x="19" y="14" width="1" height="3" fill="#4FD1C5" />
              <rect x="23" y="14" width="1" height="3" fill="#4FD1C5" />
            </>
          )}

          {/* Nose & Mouth */}
          <rect x="15" y="17" width="2" height="1" fill="#7A3E1D" />
          {isHighLoad ? (
            <rect x="14" y="19" width="4" height="2" fill="#7A3E1D" />
          ) : (
            <>
              <rect x="14" y="19" width="1" height="1" fill="#7A3E1D" />
              <rect x="15" y="20" width="2" height="1" fill="#7A3E1D" />
              <rect x="17" y="19" width="1" height="1" fill="#7A3E1D" />
            </>
          )}

          {/* Gaming pixel controller */}
          {isGaming && (
            <>
              <rect x="10" y="21" width="12" height="4" fill="#3D434F" />
              <rect x="11" y="22" width="3" height="1" fill="#9CA3AF" />
              <rect x="12" y="21" width="1" height="3" fill="#9CA3AF" />
              <rect x="19" y="22" width="1" height="1" fill="#4FD1C5" />
              <rect x="20" y="23" width="1" height="1" fill="#F56565" />
            </>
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
