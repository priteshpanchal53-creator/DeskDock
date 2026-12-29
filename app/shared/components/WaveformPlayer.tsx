import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../icons';
import type { MediaPayload } from '../types';
import { AnimatedMusicIcon, AnimatedVolumeToggleIcon } from './AnimatedToggleIcon';
import { MorphPlayPause } from './MorphPlayPause';
import { GlassPanel } from './Primitives';

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

/** Generate a deterministic organic 44-bar waveform profile per track title so bars never jitter randomly. */
function buildWaveformBars(seedText: string, count = 44): number[] {
  let seed = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    seed ^= seedText.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i += 1) {
    seed = Math.imul(seed ^ (i + 17), 1664525) + 1013904223;
    const rand = ((seed >>> 0) % 1000) / 1000;
    const envelope = Math.sin((i / (count - 1)) * Math.PI);
    const height = 0.22 + (0.28 + rand * 0.5) * (0.45 + envelope * 0.55);
    bars.push(Math.min(1, Math.max(0.18, height)));
  }
  return bars;
}

export interface WaveformPlayerProps {
  media?: MediaPayload | null;
  onAction?: (actionId: string) => void;
  onVolumeChange?: (volumePct: number) => void;
  title?: string;
}

/**
 * Acoustic Waveform Music Player with blurred album backdrop and our existing
 * `MorphPlayPause` SVG quad morphing button (inspired by React Bits Waveform Player).
 */
export function WaveformPlayer({ media, onAction, onVolumeChange, title }: WaveformPlayerProps) {
  const vol = media?.volume_pct ?? 50;
  const pos = media?.position_sec ?? 0;
  const dur = media?.duration_sec ?? 0;
  const progressPct = dur > 0 ? Math.min(100, Math.max(0, (pos / dur) * 100)) : 0;
  const serverPlaying = Boolean(media?.playing);
  const serverMuted = Boolean(media?.muted);
  const [optimisticPlaying, setOptimisticPlaying] = useState<boolean | null>(null);
  const [optimisticMuted, setOptimisticMuted] = useState<boolean | null>(null);
  const lastToggleAtRef = useRef(0);
  const lastMuteAtRef = useRef(0);
  const lastServerPlayingRef = useRef(serverPlaying);
  const lastServerMutedRef = useRef(serverMuted);

  useEffect(() => {
    if (serverPlaying !== lastServerPlayingRef.current) {
      lastServerPlayingRef.current = serverPlaying;
      if (Date.now() - lastToggleAtRef.current > 250) {
        setOptimisticPlaying(null);
      }
    }
  }, [serverPlaying]);

  useEffect(() => {
    if (serverMuted !== lastServerMutedRef.current) {
      lastServerMutedRef.current = serverMuted;
      if (Date.now() - lastMuteAtRef.current > 250) {
        setOptimisticMuted(null);
      }
    }
  }, [serverMuted]);

  const playing = optimisticPlaying ?? serverPlaying;
  const muted = optimisticMuted ?? serverMuted;
  const trackKey = `${media?.title || title || 'DeskDock'}::${media?.artist || ''}`;

  const handleTogglePlayPause = () => {
    const next = !playing;
    lastToggleAtRef.current = Date.now();
    setOptimisticPlaying(next);
    onAction?.('play_pause');
  };

  const handleToggleMute = () => {
    const next = !muted;
    lastMuteAtRef.current = Date.now();
    setOptimisticMuted(next);
    onAction?.('volume_mute');
  };

  const bars = useMemo(() => buildWaveformBars(trackKey, 44), [trackKey]);

  return (
    <GlassPanel
      className="dd-card-compact dd-waveform-card"
      style={{
        gap: 12,
        justifyContent: 'space-between',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Full-bleed blurred album artwork backdrop */}
      {media?.thumbnail && (
        <img
          src={media.thumbnail}
          alt=""
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: 0.32,
            filter: 'blur(28px) saturate(165%)',
            transform: 'scale(1.16)',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />
      )}

      {/* Top row: Artwork + Metadata + Live Playing Pill */}
      <div
        className="dd-row-md"
        style={{
          alignItems: 'center',
          minWidth: 0,
          flex: 1,
          gap: 'clamp(12px, 2.8vw, 22px)',
          position: 'relative',
          zIndex: 1,
        }}
      >
        {media?.thumbnail ? (
          <img
            src={media.thumbnail}
            alt={media.title}
            className={`dd-waveform-art ${playing ? 'is-playing' : 'is-paused'}`}
          />
        ) : (
          <div className={`dd-waveform-art dd-waveform-art-fallback ${playing ? 'is-playing' : 'is-paused'}`}>
            <Icon name="music" size={30} />
          </div>
        )}

        <div className="dd-stack-xs" style={{ minWidth: 0, flex: 1, gap: 5 }}>
          <div className="dd-row-xs" style={{ alignItems: 'center', gap: 8 }}>
            <span className="dd-studio-count-badge" style={{ fontSize: 10 }}>
              {media?.app || 'MEDIA'}
            </span>
            <AnimatedMusicIcon playing={playing} size={13} style={{ color: 'var(--color-accent)' }} />
          </div>
          <span
            className="dd-headline-lg"
            style={{
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              lineHeight: 1.15,
              fontSize: 'clamp(15px, 4.2dvh, 28px)',
            }}
          >
            {media?.title || title || 'Nothing playing'}
          </span>
          <span
            className="dd-body-lg dd-muted"
            style={{
              fontSize: 'clamp(11px, 2.4dvh, 17px)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {media?.artist || 'Press Play to resume'}
          </span>
        </div>
      </div>

      {/* Interactive-style Acoustic Waveform Visualizer & Timestamps */}
      <div className="dd-stack-xs" style={{ gap: 5, position: 'relative', zIndex: 1 }}>
        <div
          className={`dd-waveform-bars ${playing ? 'is-playing' : 'is-paused'}`}
          role="progressbar"
          aria-label="Track progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressPct)}
        >
          {bars.map((amp, i) => {
            const barPct = (i / Math.max(1, bars.length - 1)) * 100;
            const active = barPct <= progressPct;
            return (
              <span
                key={i}
                className={`dd-waveform-bar ${active ? 'is-played' : ''}`}
                style={{
                  height: `${Math.round(amp * 100)}%`,
                  animationDelay: `${(i % 7) * 90}ms`,
                }}
              />
            );
          })}
        </div>
        <div className="dd-row-sm" style={{ justifyContent: 'space-between', fontSize: 11.5 }}>
          <span className="dd-muted dd-tabular-nums">{formatSec(pos)}</span>
          <span className="dd-muted dd-tabular-nums">{formatSec(dur)}</span>
        </div>
      </div>

      {/* Playback Controls with MorphPlayPause + Volume Slider */}
      <div
        className="dd-row-sm"
        style={{ justifyContent: 'space-between', alignItems: 'center', gap: 12, position: 'relative', zIndex: 1 }}
      >
        <div className="dd-row-sm" style={{ alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="dd-glass-control dd-compact-btn"
            style={{ width: 40, height: 40, padding: 0, justifyContent: 'center', borderRadius: 'var(--radius-full)' }}
            aria-label="Previous track"
            onClick={() => onAction?.('media_prev')}
          >
            <Icon name="skip_back" size={18} />
          </button>
          <button
            type="button"
            className="dd-glass-accent-button dd-compact-btn dd-waveform-play-btn"
            style={{ width: 52, height: 52, borderRadius: 'var(--radius-full)', padding: 0, justifyContent: 'center' }}
            aria-label={playing ? 'Pause' : 'Play'}
            aria-pressed={playing}
            onClick={handleTogglePlayPause}
          >
            <MorphPlayPause playing={playing} size={24} />
          </button>
          <button
            type="button"
            className="dd-glass-control dd-compact-btn"
            style={{ width: 40, height: 40, padding: 0, justifyContent: 'center', borderRadius: 'var(--radius-full)' }}
            aria-label="Next track"
            onClick={() => onAction?.('media_next')}
          >
            <Icon name="skip_forward" size={18} />
          </button>
        </div>

        <div className="dd-row-xs" style={{ flex: 1, minWidth: 90, alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
          <button
            type="button"
            className="dd-glass-control dd-compact-btn"
            style={{ width: 34, height: 34, padding: 0, justifyContent: 'center', borderRadius: 'var(--radius-full)' }}
            aria-label={muted ? 'Unmute' : 'Mute'}
            aria-pressed={muted}
            onClick={handleToggleMute}
          >
            <AnimatedVolumeToggleIcon muted={muted} size={16} />
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={vol}
            data-no-page-swipe="true"
            aria-label="Master volume"
            onChange={(e) => onVolumeChange?.(Number(e.target.value))}
            style={{ flex: 1, minWidth: 50, accentColor: 'var(--color-accent)', cursor: 'pointer' }}
          />
          <span className="dd-label-sm dd-tabular-nums dd-muted" style={{ minWidth: 26, textAlign: 'right' }}>
            {vol}
          </span>
        </div>
      </div>
    </GlassPanel>
  );
}
