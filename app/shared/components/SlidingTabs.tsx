import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';

export interface SlidingTabItem<T extends string = string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

export interface SlidingTabsProps<T extends string = string> {
  tabs: SlidingTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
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
 * Pure-GPU Sliding Pill Tabs (zero main-thread JS RAF / zero extra re-renders).
 * Transition lives in CSS class `.dd-sliding-tabs-pill` so clearing inline
 * `style.transition = ''` after initial mount always restores smooth gliding.
 */
export function SlidingTabs<T extends string = string>({
  tabs,
  value,
  onChange,
  className = '',
}: SlidingTabsProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const initializedRef = useRef(false);
  const valueRef = useRef(value);
  const lastTrackWidthRef = useRef(0);

  valueRef.current = value;
  const tabsKey = tabs.map((t) => t.value).join('|');

  const movePillTo = useCallback((targetValue: T, animate: boolean) => {
    const btn = btnRefs.current[targetValue];
    const pill = pillRef.current;
    const track = trackRef.current;
    if (!btn || !pill || !track) return;

    const targetX = btn.offsetLeft;
    const targetW = btn.offsetWidth;

    if (!animate || !initializedRef.current) {
      pill.style.transition = 'none';
      pill.style.transform = `translate3d(${targetX}px, 0, 0)`;
      pill.style.width = `${targetW}px`;
      pill.style.opacity = '1';
      // Flush layout once, then clear inline override so `.dd-sliding-tabs-pill` CSS transition applies
      void pill.offsetWidth;
      pill.style.transition = '';
      initializedRef.current = true;
      lastTrackWidthRef.current = track.clientWidth;
      scrollTabIntoView(track, btn);
    } else {
      pill.style.transform = `translate3d(${targetX}px, 0, 0)`;
      pill.style.width = `${targetW}px`;
      pill.style.opacity = '1';
      scrollTabIntoView(track, btn);
    }
  }, []);

  // Only re-run when active tab or actual tab keys change — avoids churn from inline arrays
  useLayoutEffect(() => {
    movePillTo(value, true);
  }, [value, tabsKey, movePillTo]);

  // Mount ResizeObserver ONCE and only snap if container width actually changed
  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;
    lastTrackWidthRef.current = track.clientWidth;
    const ro = new ResizeObserver((entries) => {
      const nextWidth = entries[0]?.contentRect.width ?? track.clientWidth;
      if (Math.abs(nextWidth - lastTrackWidthRef.current) > 1) {
        lastTrackWidthRef.current = nextWidth;
        movePillTo(valueRef.current, false);
      }
    });
    ro.observe(track);
    return () => ro.disconnect();
  }, [movePillTo]);

  return (
    <div
      ref={trackRef}
      role="tablist"
      className={`dd-sliding-tabs-track ${className}`.trim()}
    >
      <div
        ref={pillRef}
        aria-hidden="true"
        className="dd-sliding-tabs-pill"
      />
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
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={`dd-sliding-tabs-btn ${active ? 'is-active' : ''}`}
          >
            {tab.icon ? <span style={{ display: 'inline-flex' }}>{tab.icon}</span> : null}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
