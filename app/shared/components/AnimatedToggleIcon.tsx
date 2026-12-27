import type { CSSProperties } from 'react';

interface BaseIconProps {
  size?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * Animated toggle icon collection (inspired by @skiper-ui/skiper42).
 * Built in pure SVG + CSS compositor transitions (zero Framer Motion / zero JS loops)
 * so every toggle icon stays locked at 60fps across desktop and Android WebViews.
 */

export function AnimatedLockIcon({
  locked = true,
  size = 20,
  className = '',
  style,
}: BaseIconProps & { locked?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`dd-anim-icon dd-anim-lock ${locked ? 'is-active' : ''} ${className}`.trim()}
      style={style}
      aria-hidden="true"
    >
      <path
        className="dd-lock-shackle"
        d="M7 11V7a5 5 0 0 1 10 0v4"
      />
      <rect x="4" y="11" width="16" height="10" rx="2.5" />
      <circle cx="12" cy="16" r="1.25" fill="currentColor" stroke="none" className="dd-lock-dot" />
    </svg>
  );
}

export function AnimatedMicToggleIcon({
  muted = false,
  size = 18,
  className = '',
  style,
}: BaseIconProps & { muted?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`dd-anim-icon dd-anim-mic ${muted ? 'is-muted' : ''} ${className}`.trim()}
      style={style}
      aria-hidden="true"
    >
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
      <line x1="12" y1="17.5" x2="12" y2="21" />
      <line x1="8.5" y1="21" x2="15.5" y2="21" />
      <line className="dd-icon-slash" x1="4" y1="4" x2="20" y2="20" />
    </svg>
  );
}

export function AnimatedVolumeToggleIcon({
  muted = false,
  size = 18,
  className = '',
  style,
}: BaseIconProps & { muted?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`dd-anim-icon dd-anim-volume ${muted ? 'is-muted' : ''} ${className}`.trim()}
      style={style}
      aria-hidden="true"
    >
      <polygon points="11 5 6 9 2.5 9 2.5 15 6 15 11 19 11 5" />
      <path className="dd-vol-wave-1" d="M15.2 9.2a4 4 0 0 1 0 5.6" />
      <path className="dd-vol-wave-2" d="M18.3 6.3a8.2 8.2 0 0 1 0 11.4" />
      <path className="dd-vol-mute-x" d="M16 9.5l5 5M21 9.5l-5 5" />
    </svg>
  );
}

export function AnimatedMusicIcon({
  playing = false,
  size = 14,
  className = '',
  style,
}: BaseIconProps & { playing?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="currentColor"
      className={`dd-anim-icon dd-anim-music ${playing ? 'is-playing' : ''} ${className}`.trim()}
      style={style}
      aria-hidden="true"
    >
      <rect className="dd-music-bar dd-music-bar-1" x="1.5" y="3" width="3" height="10" rx="1.5" />
      <rect className="dd-music-bar dd-music-bar-2" x="6.5" y="2" width="3" height="12" rx="1.5" />
      <rect className="dd-music-bar dd-music-bar-3" x="11.5" y="4" width="3" height="9" rx="1.5" />
    </svg>
  );
}

export function AnimatedSidebarIcon({
  open = true,
  size = 18,
  className = '',
  style,
}: BaseIconProps & { open?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`dd-anim-icon dd-anim-sidebar ${open ? 'is-open' : ''} ${className}`.trim()}
      style={style}
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <line className="dd-sidebar-divider" x1="9" y1="4.5" x2="9" y2="19.5" />
      <rect className="dd-sidebar-fill" x="4.5" y="5.5" width="4" height="13" rx="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function AnimatedSpinnerIcon({
  size = 16,
  className = '',
  style,
}: BaseIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      className={`dd-anim-spinner ${className}`.trim()}
      style={style}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" opacity={0.22} />
      <path d="M12 3a9 9 0 0 1 9 9" />
    </svg>
  );
}
