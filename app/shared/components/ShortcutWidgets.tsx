import { useEffect, useRef, type PointerEvent } from 'react';
import { animate, stagger } from 'animejs';
import { Icon } from '../icons';
import type { PublicShortcut } from '../types';
import { AnimatedLockIcon, AnimatedMicToggleIcon, AnimatedVolumeToggleIcon } from './AnimatedToggleIcon';

export interface ShortcutTileProps {
  shortcut: PublicShortcut;
  pressed?: boolean;
  onTrigger?: (actionId: string) => void;
}

function renderShortcutGlyph(shortcut: PublicShortcut, pressed: boolean) {
  switch (shortcut.id) {
    case 'volume_mute':
    case 'discord_deafen':
      return <AnimatedVolumeToggleIcon muted={pressed} size={30} />;
    case 'discord_mute':
      return <AnimatedMicToggleIcon muted={pressed} size={30} />;
    case 'lock_pc':
      return <AnimatedLockIcon locked={!pressed} size={30} />;
    default:
      return <Icon name={shortcut.icon} size={30} />;
  }
}

/** Shared tap-origin radial ripple + micro haptic pulse for phone shortcut & app tiles. */
export function triggerTileFeedback(event: PointerEvent<HTMLButtonElement>): void {
  const el = event.currentTarget;
  const r = el.getBoundingClientRect();
  const x = event.clientX - r.left;
  const y = event.clientY - r.top;
  const size = Math.max(r.width, r.height) * 1.45;
  const ripple = document.createElement('span');
  ripple.className = 'dd-tile-tap-ripple';
  ripple.setAttribute('aria-hidden', 'true');
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${x - size / 2}px`;
  ripple.style.top = `${y - size / 2}px`;
  el.appendChild(ripple);
  window.setTimeout(() => ripple.remove(), 460);
  try {
    navigator.vibrate?.(12);
  } catch {
    // Haptics unavailable on desktop browsers.
  }
}

export function ShortcutTile({ shortcut, pressed = false, onTrigger }: ShortcutTileProps) {
  return (
    <button
      type="button"
      disabled={!shortcut.enabled}
      aria-pressed={shortcut.toggle ? pressed : undefined}
      onPointerDown={(e) => {
        if (shortcut.enabled) triggerTileFeedback(e);
      }}
      onClick={() => onTrigger?.(shortcut.id)}
      className={`dd-shortcut-tile dd-tile-haptic ${pressed ? 'dd-glass-tile-pressed' : 'dd-glass-tile'}`}
    >
      <span className="dd-tile-pedestal" style={{ color: pressed ? 'var(--color-accent)' : 'var(--color-on-surface)' }}>
        {renderShortcutGlyph(shortcut, pressed)}
      </span>
      <span className="dd-headline-md" style={{ fontSize: 'clamp(10px, 2.2dvh, 18px)' }}>{shortcut.label}</span>
    </button>
  );
}

export interface ShortcutsGridProps {
  shortcuts: PublicShortcut[];
  pages?: string[][];
  columns?: number;
  rows?: number;
  pressedStates?: Record<string, boolean>;
  onAction?: (actionId: string) => void;
}

/**
 * Vertically scrollable Shortcuts Grid.
 * Shows all configured shortcuts in clean rows so users can scroll up and down effortlessly
 * while preserving horizontal page-swipe gestures on the phone shell.
 */
export function ShortcutsGrid({
  shortcuts,
  pages,
  columns = 5,
  pressedStates = {},
  onAction,
}: ShortcutsGridProps) {
  const byId = new Map(shortcuts.map((s) => [s.id, s]));

  // Respect explicit `pages` ordering if provided, then append any remaining shortcuts once (O(N), zero duplicates).
  let ordered: PublicShortcut[];
  if (pages && pages.length > 0) {
    const seen = new Set<string>();
    const fromPages: PublicShortcut[] = [];
    for (const group of pages) {
      for (const id of group) {
        if (seen.has(id)) continue;
        seen.add(id);
        const sc = byId.get(id);
        if (sc) fromPages.push(sc);
      }
    }
    const extras = shortcuts.filter((s) => !seen.has(s.id));
    ordered = [...fromPages, ...extras];
  } else {
    ordered = shortcuts;
  }

  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const tiles = grid.querySelectorAll('.dd-shortcut-tile');
    if (tiles.length === 0) return;
    animate(tiles, {
      opacity: [0, 1],
      translateY: [14, 0],
      scale: [0.94, 1],
      duration: 380,
      delay: stagger(28),
      ease: 'out(3)',
    });
  }, [ordered.length]);

  return (
    <div className="dd-shortcuts-wrap">
      <div
        ref={gridRef}
        className="dd-shortcuts-grid dd-shortcuts-scroll"
        style={{
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        }}
      >
        {ordered.map((sc) => (
          <ShortcutTile
            key={sc.id}
            shortcut={sc}
            pressed={Boolean(pressedStates[sc.id])}
            onTrigger={onAction}
          />
        ))}
      </div>
    </div>
  );
}
