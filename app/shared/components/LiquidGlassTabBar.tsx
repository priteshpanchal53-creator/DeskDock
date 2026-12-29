import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

export interface LiquidGlassTabItem<T extends string = string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

export interface LiquidGlassTabBarProps<T extends string = string> {
  tabs: LiquidGlassTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  ariaLabel?: string;
}

function scrollTabIntoView(track: HTMLElement, btn: HTMLElement) {
  if (track.scrollWidth <= track.clientWidth + 1) return;
  const viewLeft = track.scrollLeft;
  const viewRight = viewLeft + track.clientWidth;
  const pad = 16;
  const btnLeft = btn.offsetLeft - pad;
  const btnRight = btn.offsetLeft + btn.offsetWidth + pad;
  if (btnLeft < viewLeft || btnRight > viewRight) {
    const target = Math.max(0, btn.offsetLeft - (track.clientWidth - btn.offsetWidth) / 2);
    track.scrollTo({ left: target, behavior: 'smooth' });
  }
}

/**
 * Liquid Glass Tab Bar (inspired by @floodesign/liquid-glass-tab-bar).
 * Pure React + CSS GPU spring lens with zero external animation dependencies:
 * - Spring-driven glass lens glides smoothly to the active tab with droplet stretch/squish
 * - Surrounding dark bar bends light into the lens rim with a crisp accent refraction fringe
 * - Active icon lifts slightly with a soft accent refraction glow
 * - Auto-scrolls horizontally when narrower viewports overflow the track
 * - Supports click, pointer-drag scrubbing, hover sheen, and arrow-key navigation
 */
export function LiquidGlassTabBar<T extends string = string>({
  tabs,
  value,
  onChange,
  className = '',
  ariaLabel = 'Primary navigation',
}: LiquidGlassTabBarProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const lensBodyRef = useRef<HTMLDivElement>(null);
  const hoverRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const initializedRef = useRef(false);
  const valueRef = useRef(value);
  const lastTrackWidthRef = useRef(0);
  const prevXRef = useRef<number | null>(null);
  const morphToggleRef = useRef(false);
  const pointerDownRef = useRef(false);
  const dragStartXRef = useRef(0);
  const draggingRef = useRef(false);
  const [isScrubbing, setIsScrubbing] = useState(false);

  valueRef.current = value;
  const tabsKey = tabs.map((t) => t.value).join('|');

  const moveLensTo = useCallback((targetValue: T, animate: boolean) => {
    const btn = btnRefs.current[targetValue];
    const lens = lensRef.current;
    const lensBody = lensBodyRef.current;
    const track = trackRef.current;
    if (!btn || !lens || !track) return;

    const targetX = btn.offsetLeft;
    const targetW = btn.offsetWidth;
    const centerX = targetX + targetW / 2;

    if (!animate || !initializedRef.current) {
      lens.style.transition = 'none';
      track.style.transition = 'none';
      lens.style.transform = `translate3d(${targetX}px, 0, 0)`;
      lens.style.width = `${targetW}px`;
      lens.style.opacity = '1';
      track.style.setProperty('--dd-lgtb-cx', `${centerX.toFixed(1)}px`);
      track.style.setProperty('--dd-lgtb-w', `${targetW.toFixed(1)}px`);
      void lens.offsetWidth;
      lens.style.transition = '';
      track.style.transition = '';
      initializedRef.current = true;
      prevXRef.current = targetX;
      lastTrackWidthRef.current = track.clientWidth;
      scrollTabIntoView(track, btn);
      return;
    }

    const prevX = prevXRef.current ?? targetX;
    const delta = targetX - prevX;
    prevXRef.current = targetX;

    // Feed lens center back to the track so the dark bar's rim bends light into the lens smoothly
    track.style.setProperty('--dd-lgtb-cx', `${centerX.toFixed(1)}px`);
    track.style.setProperty('--dd-lgtb-w', `${targetW.toFixed(1)}px`);

    lens.style.transform = `translate3d(${targetX}px, 0, 0)`;
    lens.style.width = `${targetW}px`;
    lens.style.opacity = '1';
    scrollTabIntoView(track, btn);

    if (Math.abs(delta) > 4 && lensBody) {
      // Elastic droplet stretch proportional to jump distance (capped so wide jumps stay sleek)
      const stretch = Math.min(0.22, Math.max(0.07, Math.abs(delta) / 560));
      const squish = stretch * 0.4;
      const dir = delta > 0 ? 1 : -1;
      lensBody.style.setProperty('--dd-lgtb-sx', (1 + stretch).toFixed(3));
      lensBody.style.setProperty('--dd-lgtb-sy', (1 - squish).toFixed(3));
      lensBody.style.setProperty('--dd-lgtb-origin', dir > 0 ? 'left center' : 'right center');

      // Flip animation name via data attribute so rapid switches always pulse smoothly
      morphToggleRef.current = !morphToggleRef.current;
      lensBody.dataset.morph = morphToggleRef.current ? 'a' : 'b';
    }
  }, []);

  // Only fire when value or actual tab list keys change — never on unstable inline arrays
  useLayoutEffect(() => {
    moveLensTo(value, true);
  }, [value, tabsKey, moveLensTo]);

  // Mount ResizeObserver ONCE so switching tabs never tears it down and snaps the lens mid-flight!
  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;
    lastTrackWidthRef.current = track.clientWidth;
    const ro = new ResizeObserver((entries) => {
      const nextWidth = entries[0]?.contentRect.width ?? track.clientWidth;
      if (Math.abs(nextWidth - lastTrackWidthRef.current) > 1) {
        lastTrackWidthRef.current = nextWidth;
        moveLensTo(valueRef.current, false);
      }
    });
    ro.observe(track);
    return () => ro.disconnect();
  }, [moveLensTo]);

  const updateHover = (targetValue: T | null) => {
    const hover = hoverRef.current;
    if (!hover) return;
    if (!targetValue || targetValue === value) {
      hover.style.opacity = '0';
      return;
    }
    const btn = btnRefs.current[targetValue];
    if (!btn) return;
    hover.style.transform = `translate3d(${btn.offsetLeft}px, 0, 0)`;
    hover.style.width = `${btn.offsetWidth}px`;
    hover.style.opacity = '1';
  };

  const resolveTabAtClientX = (clientX: number): T | null => {
    let best: T | null = null;
    let bestDist = Infinity;
    for (const item of tabs) {
      const btn = btnRefs.current[item.value];
      if (!btn) continue;
      const rect = btn.getBoundingClientRect();
      const mid = rect.left + rect.width / 2;
      const d = Math.abs(clientX - mid);
      if (d < bestDist) {
        bestDist = d;
        best = item.value;
      }
    }
    return best;
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    pointerDownRef.current = true;
    dragStartXRef.current = e.clientX;
    draggingRef.current = false;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointerDownRef.current) return;
    if (!draggingRef.current) {
      if (Math.abs(e.clientX - dragStartXRef.current) < 6) return;
      draggingRef.current = true;
      setIsScrubbing(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    const hit = resolveTabAtClientX(e.clientX);
    if (hit && hit !== value) onChange(hit);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const wasDragging = draggingRef.current;
    pointerDownRef.current = false;
    draggingRef.current = false;
    if (wasDragging) {
      setIsScrubbing(false);
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
  };

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const idx = tabs.findIndex((t) => t.value === value);
    if (idx < 0) return;
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      const next = tabs[nextIdx];
      onChange(next.value);
      btnRefs.current[next.value]?.focus();
    }
  };

  return (
    <div
      ref={trackRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`dd-lgtb-track ${isScrubbing ? 'is-scrubbing' : ''} ${className}`.trim()}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={() => updateHover(null)}
      onKeyDown={handleKeyDown}
    >
      {/* Faint hover ghost capsule */}
      <div ref={hoverRef} className="dd-lgtb-hover" aria-hidden="true" />

      {/* Spring-driven liquid glass lens with accent-matched refraction rim */}
      <div ref={lensRef} className="dd-lgtb-lens" aria-hidden="true">
        <div ref={lensBodyRef} className="dd-lgtb-lens-body">
          <span className="dd-lgtb-lens-arc" />
          <span className="dd-lgtb-lens-fringe" />
        </div>
      </div>

      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            ref={(el) => {
              btnRefs.current[tab.value] = el;
            }}
            type="button"
            role="tab"
            data-nav-morph-item={tab.value}
            tabIndex={active ? 0 : -1}
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            onPointerEnter={() => updateHover(tab.value)}
            className={`dd-lgtb-btn ${active ? 'is-active' : ''}`}
          >
            {tab.icon ? <span className="dd-lgtb-icon">{tab.icon}</span> : null}
            <span className="dd-lgtb-label">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
