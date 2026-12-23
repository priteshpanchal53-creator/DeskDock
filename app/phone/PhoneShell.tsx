import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '@shared/icons';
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
  const navRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [glide, setGlide] = useState<{ top: number; height: number; ready: boolean }>({ top: 0, height: 0, ready: false });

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

  useLayoutEffect(() => {
    const btn = activePage ? tabRefs.current[activePage.id] : null;
    if (btn) {
      setGlide({ top: btn.offsetTop, height: btn.offsetHeight, ready: true });
    }
  }, [activePage?.id, pages.length]);

  return (
    <div className="dd-phone-root">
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

      {/* Fixed 120px Left Vertical Glass Rail */}
      <aside className="dd-phone-rail dd-glass-rail">
        <div className="dd-phone-brand" aria-label="DeskDock">
          <Icon name="logo" size={32} />
        </div>

        <nav
          ref={navRef}
          role="tablist"
          aria-label="DeskDock navigation"
          aria-orientation="vertical"
          className="dd-phone-nav"
        >
          {glide.ready && (
            <div
              className="dd-glass-pill-active dd-rail-glide"
              aria-hidden="true"
              style={{ transform: `translateY(${glide.top}px)`, height: `${glide.height}px` }}
            />
          )}
          {pages.map((page) => {
            const active = page.id === activePage?.id;
            return (
              <button
                key={page.id}
                ref={(el) => {
                  tabRefs.current[page.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectPage(page.id)}
                className={`dd-phone-tab ${active ? 'is-active' : ''}`.trim()}
              >
                <span style={active ? { color: 'var(--color-accent)', display: 'inline-flex' } : { display: 'inline-flex' }}>
                  <Icon name={page.icon} size={28} />
                </span>
                <span className="dd-label-sm">{page.title}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className="dd-phone-rail-footer dd-glass-control"
          onClick={onOpenConnectionSettings}
          title="Connection token settings (temporary until Phase 5 pairing)"
          aria-label="Connection settings"
        >
          <span className="dd-dot" style={{ backgroundColor: conn.dotVar }} aria-hidden="true" />
        </button>
      </aside>

      {/* Main Workspace */}
      <main className="dd-phone-main">
        <header className="dd-phone-header">
          <h1 className="dd-headline-lg">{activePage?.title ?? 'DeskDock'}</h1>

          <div className="dd-glass-strip dd-phone-status-strip">
            <div className="dd-row-sm">
              <span className="dd-dot" style={{ backgroundColor: conn.dotVar }} aria-hidden="true" />
              <span className="dd-body-md">{conn.label}</span>
            </div>
            <div className="dd-divider-v" aria-hidden="true" />
            <span className="dd-title-md dd-tabular-nums">{clockText}</span>
          </div>
        </header>

        <section className="dd-phone-content">{children}</section>
      </main>
    </div>
  );
}
