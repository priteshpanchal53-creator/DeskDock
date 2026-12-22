import { useEffect, useState } from 'react';
import type { ActivityPayload, ActivityState, PetStyle } from '../types';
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
  petStyle?: PetStyle;
  size?: number;
  showStateStrip?: boolean;
  onSelectState?: (state: ActivityState) => void;
}

const CLASSIC_PET_PATHS: Record<ActivityState, { eyes: string; mouth: string }> = {
  idle: { eyes: 'M92 112 L106 112 M134 112 L148 112', mouth: 'M114 128 L126 128' },
  typing: { eyes: 'M94 110 A4 4 0 1 1 93.9 110 M142 110 A4 4 0 1 1 141.9 110', mouth: 'M114 128 Q120 132 126 128' },
  gaming: { eyes: 'M92 114 Q100 102 108 114 M132 114 Q140 102 148 114', mouth: 'M112 128 Q120 136 128 128' },
  high_load: { eyes: 'M92 108 L106 114 M148 108 L134 114', mouth: 'M110 130 Q120 124 130 130' },
  sleeping: { eyes: 'M90 114 Q100 120 110 114 M130 114 Q140 120 150 114', mouth: 'M118 128 A3 3 0 1 1 117.9 128' },
  disconnected: { eyes: 'M92 116 Q100 110 108 116 M132 116 Q140 110 148 116', mouth: 'M110 134 Q120 124 130 134' },
};

function ClassicBotSvg({ state, size }: { state: ActivityState; size: number }) {
  const face = CLASSIC_PET_PATHS[state] ?? CLASSIC_PET_PATHS.idle;
  const eyeColor = state === 'disconnected' ? 'var(--color-warning-red)' : 'var(--color-pet-primary)';
  return (
    <svg width={size} height={size} viewBox="0 0 240 240" fill="none" role="img" aria-label={`DeskDock companion pet in ${state} state`}>
      <line x1="120" y1="38" x2="120" y2="62" stroke="var(--color-pet-body)" strokeWidth="6" strokeLinecap="round" />
      <circle cx="120" cy="30" r="10" fill="var(--color-pet-secondary)" />
      <rect x="44" y="96" width="16" height="44" rx="8" fill="var(--color-pet-secondary)" />
      <rect x="180" y="96" width="16" height="44" rx="8" fill="var(--color-pet-secondary)" />
      <rect x="56" y="62" width="128" height="122" rx="34" fill="var(--color-pet-body)" />
      <rect x="74" y="84" width="92" height="58" rx="18" fill="var(--color-pet-visor)" />
      <path d={face.eyes} stroke={eyeColor} strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d={face.mouth} stroke="var(--color-pet-secondary)" strokeWidth="5" strokeLinecap="round" fill="none" />
      <rect x="82" y="180" width="26" height="18" rx="9" fill="var(--color-pet-primary)" />
      <rect x="132" y="180" width="26" height="18" rx="9" fill="var(--color-pet-primary)" />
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
        <text x="164" y="68" fill="var(--color-pet-secondary)" fontFamily="var(--font-family-base)" fontWeight="700" fontSize="22">
          Zzz
        </text>
      )}
    </svg>
  );
}

/**
 * Desk companion renderer supporting both Pixel Cat Room and Classic Vector Bot styles.
 */
export function DeskPet({ state, petStyle = 'pixel_cat', size = 320, showStateStrip = false, onSelectState }: DeskPetProps) {
  const isDisconnected = state === 'disconnected';
  const isTyping = state === 'typing';
  const isGaming = state === 'gaming';
  const isHighLoad = state === 'high_load';
  const isSleeping = state === 'sleeping';

  return (
    <div className="dd-pet-stage">
      <div
        className={`dd-pet-anim-${state}`}
        style={{
          position: 'relative',
          zIndex: 'var(--z-content)',
          width: '100%',
          flex: 1,
          minHeight: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {petStyle === 'classic_bot' ? (
          <ClassicBotSvg state={state} size={size} />
        ) : (
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 88 52"
          preserveAspectRatio="xMidYMid meet"
          shapeRendering="crispEdges"
          role="img"
          aria-label={`DeskDock companion pet in ${state} state`}
          style={{
            width: '100%',
            height: '100%',
            maxWidth: '100%',
            maxHeight: '100%',
            borderRadius: 'var(--radius-md)',
            border: '2px solid #0E1117',
            opacity: isDisconnected ? 0.55 : 1,
          }}
        >
          {/* Room Wall & Floor */}
          <rect x="0" y="0" width="88" height="34" fill={isHighLoad ? '#241920' : '#182032'} />
          <rect x="0" y="7" width="88" height="1" fill={isHighLoad ? '#2D1F28' : '#1D273D'} />
          <rect x="0" y="14" width="88" height="1" fill={isHighLoad ? '#2D1F28' : '#1D273D'} />
          <rect x="0" y="21" width="88" height="1" fill={isHighLoad ? '#2D1F28' : '#1D273D'} />
          <rect x="0" y="28" width="88" height="1" fill={isHighLoad ? '#2D1F28' : '#1D273D'} />

          {/* Top accent bar */}
          <rect x="0" y="0" width="15" height="1" fill="#E55365" />
          <rect x="15" y="0" width="15" height="1" fill="#F4A950" />
          <rect x="30" y="0" width="15" height="1" fill="#4FD1C5" />
          <rect x="45" y="0" width="15" height="1" fill="#5A93E8" />
          <rect x="60" y="0" width="14" height="1" fill="#9F7AEA" />
          <rect x="74" y="0" width="14" height="1" fill="#E55365" />

          {/* Floor */}
          <rect x="0" y="34" width="88" height="18" fill="#2A2438" />
          <rect x="16" y="34" width="1" height="18" fill="#221D2E" />
          <rect x="36" y="34" width="1" height="18" fill="#221D2E" />
          <rect x="56" y="34" width="1" height="18" fill="#221D2E" />
          <rect x="76" y="34" width="1" height="18" fill="#221D2E" />

          {/* Window (top-left) */}
          <rect x="5" y="5" width="13" height="12" fill="#0E1117" />
          <rect x="6" y="6" width="5" height="5" fill="#131B2E" />
          <rect x="12" y="6" width="5" height="5" fill="#131B2E" />
          <rect x="6" y="12" width="5" height="4" fill="#131B2E" />
          <rect x="12" y="12" width="5" height="4" fill="#131B2E" />
          <rect x="8" y="7" width="2" height="2" fill="#FBE39E" />
          <rect x="14" y="8" width="1" height="1" fill="#FFFFFF" />
          <rect x="7" y="14" width="1" height="1" fill="#FFFFFF" />
          <rect x="15" y="13" width="1" height="1" fill="#FFFFFF" />

          {/* Floor Rug */}
          <rect x="27" y="45" width="42" height="3" fill="#632E4D" />
          <rect x="29" y="46" width="38" height="1" fill="#823B62" />

          {/* Potted Plant (bottom-left) */}
          <rect x="8" y="44" width="3" height="4" fill="#9E5130" />
          <rect x="9" y="39" width="1" height="5" fill="#48A868" />
          <rect x="7" y="40" width="2" height="1" fill="#48A868" />
          <rect x="10" y="41" width="2" height="1" fill="#48A868" />

          {/* Desk */}
          <rect x="22" y="32" width="50" height="2" fill="#6E4A2E" />
          <rect x="22" y="34" width="50" height="1" fill="#523620" />
          <rect x="24" y="35" width="2" height="10" fill="#4A311D" />
          <rect x="68" y="35" width="2" height="10" fill="#4A311D" />

          {/* PC Tower under desk */}
          <rect x="57" y="37" width="7" height="9" fill="#0E1117" />
          <rect x="58" y="38" width="5" height="7" fill="#182032" />
          <rect x="59" y="39" width="1" height="2" fill="#4FD1C5" />
          <rect x="59" y="42" width="1" height="2" fill="#E55365" />
          <rect x="61" y="39" width="2" height="2" fill="#5A93E8" />
          <rect x="60" y="44" width="2" height="1" fill="#9F7AEA" />

          {/* Monitor on desk (right of cat) */}
          <rect x="47" y="16" width="23" height="14" fill="#0E1117" />
          <rect x="48" y="17" width="21" height="11" fill="#121A2A" />
          <rect x="56" y="30" width="5" height="2" fill="#4A5568" />
          <rect x="52" y="31" width="13" height="1" fill="#4A5568" />

          {/* Monitor screen content by state */}
          {isTyping && (
            <>
              <rect x="50" y="19" width="9" height="1" fill="#4FD1C5" />
              <rect x="52" y="21" width="12" height="1" fill="#B794F4" />
              <rect x="52" y="23" width="7" height="1" fill="#F4A950" />
              <rect x="50" y="25" width="10" height="1" fill="#E55365" />
              <rect x="48" y="27" width="21" height="1" fill="#2F855A" />
            </>
          )}
          {isGaming && (
            <>
              <rect x="48" y="25" width="21" height="3" fill="#2F855A" />
              <rect x="50" y="19" width="6" height="1" fill="#E55365" />
              <rect x="57" y="22" width="2" height="3" fill="#F4A950" />
              <rect x="63" y="23" width="2" height="2" fill="#F56565" />
            </>
          )}
          {isHighLoad && (
            <>
              <rect x="50" y="20" width="3" height="7" fill="#E55365" />
              <rect x="54" y="21" width="3" height="6" fill="#E55365" />
              <rect x="58" y="22" width="3" height="5" fill="#F4A950" />
              <rect x="62" y="19" width="3" height="8" fill="#E55365" />
            </>
          )}
          {(state === 'idle' || isSleeping || isDisconnected) && (
            <rect x="55" y="22" width="7" height="1" fill="#4A5568" />
          )}

          {/* Coffee Mug on desk */}
          <rect x="64" y="29" width="3" height="3" fill="#E8E2D0" />
          <rect x="67" y="30" width="1" height="1" fill="#E8E2D0" />
          <rect x="65" y="27" width="1" height="1" fill="#718096" />

          {/* Pixel Cat seated on desk (x=22..48, y=9..32) */}
          <g transform="translate(20, 8)">
            {/* Sleeping mat on desk */}
            {isSleeping && <rect x="6" y="23" width="20" height="1" fill="#5A4B81" />}

            {/* Tail */}
            <rect x="24" y="17" width="2" height="4" fill="#D97E34" />
            <rect x="25" y="14" width="2" height="4" fill="#F4A950" />

            {/* Ears */}
            <rect x="7" y="7" width="4" height="4" fill="#F4A950" />
            <rect x="8" y="8" width="2" height="2" fill="#D97E34" />
            <rect x="21" y="7" width="4" height="4" fill="#F4A950" />
            <rect x="22" y="8" width="2" height="2" fill="#D97E34" />

            {/* Headphones band (typing / gaming) */}
            {(isTyping || isGaming) && (
              <>
                <rect x="7" y="6" width="18" height="2" fill="#232730" />
                <rect x="5" y="11" width="2" height="6" fill="#232730" />
                <rect x="25" y="11" width="2" height="6" fill="#232730" />
                <rect x="4" y="13" width="2" height="2" fill="#4FD1C5" />
                <rect x="26" y="13" width="2" height="2" fill="#F56565" />
              </>
            )}

            {/* Head & Body */}
            <rect x="7" y="9" width="18" height="14" fill="#F4A950" />
            <rect x="6" y="11" width="20" height="10" fill="#F4A950" />
            <rect x="14" y="9" width="1" height="2" fill="#D97E34" />
            <rect x="17" y="9" width="1" height="2" fill="#D97E34" />

            {/* Muzzle & Belly */}
            <rect x="10" y="16" width="12" height="6" fill="#FDE1B2" />
            <rect x="12" y="15" width="8" height="2" fill="#FDE1B2" />

            {/* Cheeks */}
            <rect x="7" y="16" width="2" height="2" fill="#FFA5B0" />
            <rect x="23" y="16" width="2" height="2" fill="#FFA5B0" />

            {/* Paws on desk */}
            <rect x="8" y="22" width="4" height="2" fill="#D97E34" />
            <rect x="20" y="22" width="4" height="2" fill="#D97E34" />

            {/* Eyes */}
            {isSleeping ? (
              <>
                <rect x="9" y="14" width="3" height="1" fill="#3B2416" />
                <rect x="20" y="14" width="3" height="1" fill="#3B2416" />
                <rect x="25" y="6" width="2" height="1" fill="#8088B8" />
                <rect x="26" y="7" width="1" height="1" fill="#8088B8" />
                <rect x="25" y="8" width="2" height="1" fill="#8088B8" />
                <rect x="27" y="3" width="3" height="1" fill="#9CA6DB" />
                <rect x="28" y="4" width="1" height="1" fill="#9CA6DB" />
                <rect x="27" y="5" width="3" height="1" fill="#9CA6DB" />
              </>
            ) : isHighLoad ? (
              <>
                <rect x="9" y="12" width="4" height="4" fill="#FFFFFF" />
                <rect x="10" y="13" width="2" height="2" fill="#14161A" />
                <rect x="19" y="12" width="4" height="4" fill="#FFFFFF" />
                <rect x="20" y="13" width="2" height="2" fill="#14161A" />
                <rect x="25" y="9" width="2" height="3" fill="#63B3ED" />
                <rect x="24" y="10" width="4" height="1" fill="#63B3ED" />
              </>
            ) : isDisconnected ? (
              <>
                <rect x="9" y="13" width="1" height="1" fill="#FF5C5C" />
                <rect x="11" y="13" width="1" height="1" fill="#FF5C5C" />
                <rect x="10" y="14" width="1" height="1" fill="#FF5C5C" />
                <rect x="9" y="15" width="1" height="1" fill="#FF5C5C" />
                <rect x="11" y="15" width="1" height="1" fill="#FF5C5C" />
                <rect x="20" y="13" width="1" height="1" fill="#FF5C5C" />
                <rect x="22" y="13" width="1" height="1" fill="#FF5C5C" />
                <rect x="21" y="14" width="1" height="1" fill="#FF5C5C" />
                <rect x="20" y="15" width="1" height="1" fill="#FF5C5C" />
                <rect x="22" y="15" width="1" height="1" fill="#FF5C5C" />
              </>
            ) : (
              <>
                <rect x="9" y="13" width="3" height="3" fill="#14161A" />
                <rect x="9" y="13" width="1" height="1" fill="#FFFFFF" />
                <rect x="20" y="13" width="3" height="3" fill="#14161A" />
                <rect x="20" y="13" width="1" height="1" fill="#FFFFFF" />
              </>
            )}

            {/* Teal glasses in typing state */}
            {isTyping && (
              <>
                <rect x="8" y="12" width="5" height="1" fill="#4FD1C5" />
                <rect x="8" y="16" width="5" height="1" fill="#4FD1C5" />
                <rect x="8" y="13" width="1" height="3" fill="#4FD1C5" />
                <rect x="12" y="13" width="1" height="3" fill="#4FD1C5" />
                <rect x="13" y="14" width="6" height="1" fill="#4FD1C5" />
                <rect x="19" y="12" width="5" height="1" fill="#4FD1C5" />
                <rect x="19" y="16" width="5" height="1" fill="#4FD1C5" />
                <rect x="19" y="13" width="1" height="3" fill="#4FD1C5" />
                <rect x="23" y="13" width="1" height="3" fill="#4FD1C5" />
              </>
            )}

            {/* Nose & Mouth */}
            <rect x="15" y="16" width="2" height="1" fill="#7A3E1D" />
            {isHighLoad ? (
              <rect x="14" y="18" width="4" height="2" fill="#7A3E1D" />
            ) : (
              <>
                <rect x="14" y="18" width="1" height="1" fill="#7A3E1D" />
                <rect x="15" y="19" width="2" height="1" fill="#7A3E1D" />
                <rect x="17" y="18" width="1" height="1" fill="#7A3E1D" />
              </>
            )}

            {/* Controller in gaming state */}
            {isGaming && (
              <>
                <rect x="10" y="20" width="12" height="4" fill="#3D434F" />
                <rect x="11" y="21" width="3" height="1" fill="#9CA3AF" />
                <rect x="12" y="20" width="1" height="3" fill="#9CA3AF" />
                <rect x="19" y="21" width="1" height="1" fill="#4FD1C5" />
                <rect x="20" y="22" width="1" height="1" fill="#F56565" />
              </>
            )}
          </g>
        </svg>
        )}
      </div>

      {petStyle === 'classic_bot' && <div className="dd-glass-panel dd-pet-ledge" aria-hidden="true" />}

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
