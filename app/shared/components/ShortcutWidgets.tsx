import { useState } from 'react';
import { Icon } from '../icons';
import type { PublicShortcut } from '../types';

export interface ShortcutTileProps {
  shortcut: PublicShortcut;
  pressed?: boolean;
  onTrigger?: (actionId: string) => void;
}

export function ShortcutTile({ shortcut, pressed = false, onTrigger }: ShortcutTileProps) {
  return (
    <button
      type="button"
      disabled={!shortcut.enabled}
      aria-pressed={shortcut.toggle ? pressed : undefined}
      onClick={() => onTrigger?.(shortcut.id)}
      className={`dd-shortcut-tile ${pressed ? 'dd-glass-tile-pressed' : 'dd-glass-tile'}`}
    >
      <Icon name={shortcut.icon} size={48} />
      <span className="dd-headline-md">{shortcut.label}</span>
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

export function ShortcutsGrid({
  shortcuts,
  pages,
  columns = 5,
  rows = 2,
  pressedStates = {},
  onAction,
}: ShortcutsGridProps) {
  const [pageIdx, setPageIdx] = useState(0);
  const byId = new Map(shortcuts.map((s) => [s.id, s]));

  const pageSize = columns * rows;
  const resolvedPages: PublicShortcut[][] =
    pages && pages.length > 0
      ? pages.map((ids) => ids.map((id) => byId.get(id)).filter((s): s is PublicShortcut => Boolean(s)))
      : Array.from({ length: Math.max(1, Math.ceil(shortcuts.length / pageSize)) }).map((_, i) =>
          shortcuts.slice(i * pageSize, (i + 1) * pageSize),
        );

  const safePageIdx = Math.min(pageIdx, resolvedPages.length - 1);
  const visible = resolvedPages[safePageIdx] ?? [];

  return (
    <div className="dd-shortcuts-wrap">
      <div
        className="dd-shortcuts-grid"
        style={{
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        }}
      >
        {visible.map((sc) => (
          <ShortcutTile
            key={sc.id}
            shortcut={sc}
            pressed={Boolean(pressedStates[sc.id])}
            onTrigger={onAction}
          />
        ))}
      </div>

      {resolvedPages.length > 1 && (
        <div className="dd-pagination" role="tablist" aria-label="Shortcut pages">
          {resolvedPages.map((_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === safePageIdx}
              aria-label={`Page ${i + 1} of ${resolvedPages.length}`}
              className="dd-page-dot"
              onClick={() => setPageIdx(i)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
