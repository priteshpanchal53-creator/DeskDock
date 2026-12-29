import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type TouchEvent, type WheelEvent } from 'react';
import type { PageConfig } from '@shared/types';
import type { ConnectionState } from '@shared/wsClient';
import { AmbientAura, LiquidGlass, SpotlightBeam } from '@shared/components';

export interface PhoneShellProps {
  pages: PageConfig[];
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  connectionState: ConnectionState;
  clockFormat?: '12h' | '24h';
  onOpenConnectionSettings?: () => void;
  children: ReactNode;
}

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

const OLED_SHIFT_ORBIT: readonly [number, number][] = [
  [0, 0],
  [1, 0],
  [2, 1],
  [1, 2],
  [0, 2],
  [-1, 1],
  [-2, 0],
  [-1, -1],
];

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
  const [dragOffset, setDragOffset] = useState(0);
  const [morphDir, setMorphDir] = useState<'next' | 'prev' | null>(null);
  const [oledEnabled, setOledEnabled] = useState(true);
  const [oledDimMin, setOledDimMin] = useState(5);
  const [oledShift, setOledShift] = useState<[number, number]>([0, 0]);
  const [isOledDimmed, setIsOledDimmed] = useState(false);
  const contentRef = useRef<HTMLElement | null>(null);
  const pagerRef = useRef<HTMLElement | null>(null);
  const dotRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const pagerDragRef = useRef<{ active: boolean; lastId: string | null }>({ active: false, lastId: null });
  const swipeStartRef = useRef<{ x: number; y: number; active: boolean; locked: boolean }>({
    x: 0,
    y: 0,
    active: false,
    locked: false,
  });

  // Sync OLED burn-in protection flags live from theme attributes
  useEffect(() => {
    const sync = () => {
      const root = document.documentElement;
      const enabledAttr = root.getAttribute('data-oled-protection');
      const dimAttr = root.getAttribute('data-oled-dim-min');
      setOledEnabled(enabledAttr !== 'false');
      const parsed = dimAttr !== null ? Number(dimAttr) : 5;
      setOledDimMin(Number.isFinite(parsed) && parsed >= 0 ? parsed : 5);
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-oled-protection', 'data-oled-dim-min'],
    });
    return () => mo.disconnect();
  }, []);

  // Gentle 1–2px micro-orbit every 60s to prevent static OLED subpixel burn-in
  useEffect(() => {
    if (!oledEnabled) {
      setOledShift([0, 0]);
      return;
    }
    let idx = 0;
    const id = window.setInterval(() => {
      idx = (idx + 1) % OLED_SHIFT_ORBIT.length;
      setOledShift(OLED_SHIFT_ORBIT[idx]);
    }, 60_000);
    return () => window.clearInterval(id);
  }, [oledEnabled]);

  // Smart idle night dimming (pure black scrim, wakes instantly on any interaction)
  useEffect(() => {
    if (!oledEnabled || oledDimMin <= 0) {
      setIsOledDimmed(false);
      return;
    }
    let timer = 0;
    const schedule = () => {
      window.clearTimeout(timer);
      setIsOledDimmed(false);
      timer = window.setTimeout(() => {
        setIsOledDimmed(true);
      }, oledDimMin * 60_000);
    };
    schedule();
    const opts: AddEventListenerOptions = { passive: true, capture: true };
    window.addEventListener('pointerdown', schedule, opts);
    window.addEventListener('touchstart', schedule, opts);
    window.addEventListener('keydown', schedule, opts);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', schedule, opts);
      window.removeEventListener('touchstart', schedule, opts);
      window.removeEventListener('keydown', schedule, opts);
    };
  }, [oledEnabled, oledDimMin]);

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
  const activeIdx = Math.max(0, pages.findIndex((p) => p.id === activePage?.id));
  const conn = connectionMeta(connectionState);

  useEffect(() => {
    const btn = activePage?.id ? dotRefs.current[activePage.id] : null;
    btn?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [activePage?.id]);

  const selectByOffset = (delta: number) => {
    if (pages.length <= 1) return;
    const nextIdx = (activeIdx + delta + pages.length) % pages.length;
    const next = pages[nextIdx];
    if (next && next.id !== activePage?.id) {
      setMorphDir(delta > 0 ? 'next' : 'prev');
      onSelectPage(next.id);
    }
  };

  const selectDotAtClientX = (clientX: number, clientY: number) => {
    const el = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
    const pageId = el?.closest<HTMLButtonElement>('[data-pager-id]')?.dataset.pagerId;
    if (pageId && pageId !== pagerDragRef.current.lastId) {
      const targetIdx = pages.findIndex((p) => p.id === pageId);
      const curIdx = pages.findIndex((p) => p.id === pagerDragRef.current.lastId);
      if (targetIdx >= 0 && curIdx >= 0 && targetIdx !== curIdx) {
        setMorphDir(targetIdx > curIdx ? 'next' : 'prev');
      }
      pagerDragRef.current.lastId = pageId;
      onSelectPage(pageId);
    }
  };

  const handlePagerPointerDown = (e: PointerEvent<HTMLElement>) => {
    pagerDragRef.current = { active: true, lastId: activePage?.id ?? null };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    selectDotAtClientX(e.clientX, e.clientY);
  };

  const handlePagerPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (!pagerDragRef.current.active) return;
    selectDotAtClientX(e.clientX, e.clientY);
  };

  const handlePagerPointerUp = (e: PointerEvent<HTMLElement>) => {
    pagerDragRef.current.active = false;
    pagerDragRef.current.lastId = null;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handlePagerWheel = (e: WheelEvent<HTMLElement>) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 4) return;
    if (pagerRef.current) {
      pagerRef.current.scrollLeft += delta;
    }
    selectByOffset(delta > 0 ? 1 : -1);
  };

  const handlePagerKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (pages.length <= 1) return;
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (activeIdx + 1) % pages.length;
    else if (e.key === 'ArrowLeft') nextIdx = (activeIdx - 1 + pages.length) % pages.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = pages.length - 1;
    if (nextIdx < 0) return;
    e.preventDefault();
    const next = pages[nextIdx];
    if (next) {
      setMorphDir(nextIdx > activeIdx ? 'next' : 'prev');
      onSelectPage(next.id);
      dotRefs.current[next.id]?.focus();
    }
  };

  const shouldIgnoreSwipeTarget = (target: EventTarget | null): boolean => {
    const el = target as HTMLElement | null;
    if (!el) return false;
    return Boolean(
      el.closest('input, textarea, select, [data-no-page-swipe="true"], .dd-pager-bar'),
    );
  };

  const beginSwipe = (x: number, y: number, target: EventTarget | null) => {
    if (shouldIgnoreSwipeTarget(target)) {
      swipeStartRef.current = { x: 0, y: 0, active: false, locked: false };
      return;
    }
    swipeStartRef.current = { x, y, active: true, locked: false };
  };

  const moveSwipe = (x: number, y: number) => {
    const s = swipeStartRef.current;
    if (!s.active) return;
    const dx = x - s.x;
    const dy = y - s.y;
    if (!s.locked) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.15) {
        s.active = false;
        setDragOffset(0);
        return;
      }
      s.locked = true;
    }
    setDragOffset(Math.max(-140, Math.min(140, dx * 0.45)));
  };

  const endSwipe = (x: number, y: number) => {
    const s = swipeStartRef.current;
    if (!s.active) {
      setDragOffset(0);
      return;
    }
    const dx = x - s.x;
    const dy = y - s.y;
    swipeStartRef.current = { x: 0, y: 0, active: false, locked: false };
    setDragOffset(0);
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      // Natural carousel physics:
      // drag right (dx > 0) => page moves right, previous page enters from left (-1)
      // drag left (dx < 0)  => page moves left, next page enters from right (+1)
      selectByOffset(dx > 0 ? -1 : 1);
    }
  };

  const handleRootTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    beginSwipe(t.clientX, t.clientY, e.target);
  };

  const handleRootTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    moveSwipe(t.clientX, t.clientY);
  };

  const handleRootTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.changedTouches[0];
    if (!t) return;
    endSwipe(t.clientX, t.clientY);
  };

  const handleContentPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    beginSwipe(e.clientX, e.clientY, e.target);
  };

  const handleContentPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    moveSwipe(e.clientX, e.clientY);
  };

  const handleContentPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    endSwipe(e.clientX, e.clientY);
  };

  const dragScale = dragOffset === 0 ? 1 : Math.max(0.955, 1 - Math.abs(dragOffset) / 1600);
  const dragOpacity = dragOffset === 0 ? 1 : Math.max(0.72, 1 - Math.abs(dragOffset) / 420);
  const animClass = morphDir === 'next' ? 'dd-page-morph-next' : morphDir === 'prev' ? 'dd-page-morph-prev' : 'dd-page-switch-anim';

  return (
    <div
      className="dd-phone-root dd-phone-no-sidebar dd-ambient-canvas"
      onTouchStart={handleRootTouchStart}
      onTouchMove={handleRootTouchMove}
      onTouchEnd={handleRootTouchEnd}
      onTouchCancel={() => {
        swipeStartRef.current = { x: 0, y: 0, active: false, locked: false };
        setDragOffset(0);
      }}
      onPointerDown={handleContentPointerDown}
      onPointerMove={handleContentPointerMove}
      onPointerUp={handleContentPointerUp}
      onPointerCancel={() => {
        swipeStartRef.current = { x: 0, y: 0, active: false, locked: false };
        setDragOffset(0);
      }}
    >
      {/* Subtle obsidian aurora & spotlight beam (no colored background dots) */}
      <AmbientAura />
      <SpotlightBeam style={{ height: 340, opacity: 0.72 }} />

      {/* Full-Width Main Workspace (Sidebar removed, bottom dot-pill pager) */}
      <main
        className="dd-phone-main"
        style={{
          transform: `translate3d(${oledShift[0]}px, ${oledShift[1]}px, 0)`,
          transition: 'transform 2.4s ease-in-out',
        }}
      >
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
              <span className="dd-body-md" aria-live="polite">{conn.label}</span>
            </div>
            <div className="dd-divider-v" aria-hidden="true" />
            <span className="dd-title-md dd-tabular-nums">{clockText}</span>
          </button>
        </header>

        <section
          ref={contentRef}
          key={activePage?.id}
          id={activePage ? `dd-panel-${activePage.id}` : undefined}
          role="tabpanel"
          aria-labelledby={activePage ? `dd-tab-${activePage.id}` : undefined}
          className={`dd-phone-content ${animClass}`}
          style={
            dragOffset !== 0
              ? {
                  transform: `translate3d(${dragOffset}px, 0, 0) scale(${dragScale})`,
                  opacity: dragOpacity,
                  transition: 'none',
                }
              : undefined
          }
        >
          {children}
        </section>

        {/* Scrollable & Swipeable Optical Liquid-Glass Bottom Dock / Pager */}
        <LiquidGlass
          radius={999}
          bevelDepth={11}
          scale={30}
          aberration={3}
          tint={0.08}
          style={{
            margin: '0 auto 2px',
            maxWidth: 'calc(100% - 16px)',
            flexShrink: 0,
            zIndex: 20,
            ...(dragOffset !== 0
              ? {
                  transform: `translate3d(${dragOffset * 0.22}px, 0, 0)`,
                  transition: 'none',
                }
              : {
                  transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
                }),
          }}
        >
          <nav
            ref={pagerRef}
            className="dd-pager-bar"
            role="tablist"
            aria-label="DeskDock pages"
            style={{
              background: 'transparent',
              border: 'none',
              boxShadow: 'none',
              backdropFilter: 'none',
              WebkitBackdropFilter: 'none',
              margin: 0,
              maxWidth: '100%',
            }}
            onPointerDown={handlePagerPointerDown}
            onPointerMove={handlePagerPointerMove}
            onPointerUp={handlePagerPointerUp}
            onPointerCancel={handlePagerPointerUp}
            onWheel={handlePagerWheel}
            onKeyDown={handlePagerKeyDown}
          >
            {pages.map((page) => {
              const active = page.id === activePage?.id;
              return (
                <button
                  key={page.id}
                  id={`dd-tab-${page.id}`}
                  ref={(el) => {
                    dotRefs.current[page.id] = el;
                  }}
                  data-pager-id={page.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`dd-panel-${page.id}`}
                  tabIndex={active ? 0 : -1}
                  aria-label={page.title}
                  title={page.title}
                  onClick={() => {
                    const targetIdx = pages.findIndex((p) => p.id === page.id);
                    if (targetIdx !== activeIdx && targetIdx >= 0) {
                      setMorphDir(targetIdx > activeIdx ? 'next' : 'prev');
                    }
                    onSelectPage(page.id);
                  }}
                  className={`dd-pager-dot ${active ? 'is-active' : ''}`.trim()}
                />
              );
            })}
          </nav>
        </LiquidGlass>
      </main>

      {/* Smart OLED idle dimming overlay (non-blocking, wakes cleanly on any touch) */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 9999,
          backgroundColor: '#000000',
          opacity: isOledDimmed ? 0.52 : 0,
          transition: isOledDimmed ? 'opacity 1.6s ease' : 'opacity 250ms ease-out',
        }}
      />
    </div>
  );
}
