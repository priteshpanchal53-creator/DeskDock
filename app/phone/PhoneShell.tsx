import { useEffect, useState, type ReactNode } from 'react';
import type { BackdropShape, PageConfig } from '@shared/types';
import type { ConnectionState } from '@shared/wsClient';

export interface PhoneShellProps {
  pages: PageConfig[];
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  connectionState: ConnectionState;
  clockFormat?: '12h' | '24h';
  onOpenConnectionSettings?: () => void;
  children: ReactNode;
}

const RADIUS_VAR: Record<BackdropShape['radius_token'], string> = {
  sm: 'var(--radius-sm)',
  md: 'var(--radius-md)',
  lg: 'var(--radius-lg)',
  xl: 'var(--radius-xl)',
  full: 'var(--radius-full)',
};

const COLOR_VAR: Record<BackdropShape['color_token'], string> = {
  'accent-teal': 'var(--color-accent-teal)',
  'accent-amber': 'var(--color-accent-amber)',
};

function connectionMeta(state: ConnectionState): { label: string; dotVar: string } {
  switch (state) {
    case 'connected':
      return { label: 'Connected to PC', dotVar: 'var(--color-accent-teal)' };
    case 'connecting':
      return { label: 'Connecting to PC', dotVar: 'var(--color-accent-amber)' };
    case 'unauthorized':
      return { label: 'Pairing required', dotVar: 'var(--color-warning-red)' };
    default:
      return { label: 'Disconnected', dotVar: 'var(--color-warning-red)' };
  }
}

export function PhoneShell({
  pages,
  activePageId,
  onSelectPage,
  connectionState,
  clockFormat = '12h',
  onOpenConnectionSettings,
  children,
}: PhoneShellProps) {
  const [clockText, setClockText] = useState('');

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setClockText(
        now.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: clockFormat === '12h',
        }),
      );
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [clockFormat]);

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];
  const conn = connectionMeta(connectionState);

  return (
    <div className="dd-phone-root dd-phone-no-sidebar">
      {/* Solid colour backdrop shapes behind glass panels so frosted blur refracts cleanly */}
      {activePage?.backdrop_shapes.map((shape, idx) => (
        <div
          key={`${activePage.id}_bg_${idx}`}
          className="dd-backdrop-shape"
          aria-hidden="true"
          style={{
            left: `${shape.x_pct}%`,
            top: `${shape.y_pct}%`,
            width: `${shape.w_px}px`,
            height: `${shape.h_px}px`,
            backgroundColor: COLOR_VAR[shape.color_token],
            borderRadius: RADIUS_VAR[shape.radius_token],
          }}
        />
      ))}

      {/* Full-Width Main Workspace (Sidebar removed, bottom dot-pill pager) */}
      <main className="dd-phone-main">
        <header className="dd-phone-header">
          <h1 className="dd-headline-lg">{activePage?.title ?? 'DeskDock'}</h1>

          <button
            type="button"
            className="dd-glass-strip dd-phone-status-strip dd-phone-status-btn"
            onClick={onOpenConnectionSettings}
            aria-label="Open pairing and PC connection settings"
            title="Tap to pair or switch PC"
          >
            <div className="dd-row-sm">
              <span className="dd-dot" style={{ backgroundColor: conn.dotVar }} aria-hidden="true" />
              <span className="dd-body-md">{conn.label}</span>
            </div>
            <div className="dd-divider-v" aria-hidden="true" />
            <span className="dd-title-md dd-tabular-nums">{clockText}</span>
          </button>
        </header>

        <section key={activePage?.id} className="dd-phone-content dd-page-switch-anim">
          {children}
        </section>

        {/* Bottom Dot-Pill Pagination Bar (PhoneBox-style) */}
        <nav className="dd-pager-bar" role="tablist" aria-label="DeskDock pages">
          {pages.map((page) => {
            const active = page.id === activePage?.id;
            return (
              <button
                key={page.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={page.title}
                title={page.title}
                onClick={() => onSelectPage(page.id)}
                className={`dd-pager-dot ${active ? 'is-active' : ''}`.trim()}
              />
            );
          })}
        </nav>
      </main>
    </div>
  );
}
