import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { animate } from 'animejs';
import { Icon } from '@shared/icons';
import type { IconName } from '@shared/types';
import './ui-tour.css';

export interface TourStep {
  id: string;
  title: string;
  description: string;
  badge: string;
  icon: IconName;
  target?: string;
  tab?: 'layout' | 'widgets' | 'pets' | 'themes' | 'shortcuts' | 'ai' | 'apps' | 'devices' | 'phone-view';
  pad?: number;
  radius?: number;
  hero?: boolean;
}

export interface UiTourProps {
  open: boolean;
  onClose: (completed: boolean) => void;
  onNavigateTab: (tab: NonNullable<TourStep['tab']>) => void;
}

export const TOUR_STORAGE_KEY = 'deskdock_studio_tour_done_v1';

const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    badge: 'Quick Tour',
    icon: 'sparkles',
    title: 'Welcome to DeskDock Studio',
    description:
      'Take a quick walkthrough of your desktop companion panel — customize your phone layout, tune glass physics, and pair devices in seconds.',
    hero: true,
    tab: 'layout',
  },
  {
    id: 'nav',
    badge: 'Navigation',
    icon: 'layout',
    title: 'Move effortlessly between views',
    description:
      'Switch across Layout Editor, Widgets, Pets, Themes, Shortcuts, AI Tools, Apps, and Devices & Settings with smooth gliding transitions.',
    target: '[data-tour="nav"]',
    pad: 8,
    radius: 22,
  },
  {
    id: 'layout',
    badge: 'Layout Editor',
    icon: 'grid',
    title: 'Design every phone screen',
    description:
      'Create pages, drag and resize widgets on the 12×12 canvas, and flip to Live Preview to inspect your companion layout before saving.',
    target: '[data-tour="workspace"]',
    tab: 'layout',
    pad: 6,
    radius: 20,
  },
  {
    id: 'themes',
    badge: 'Themes',
    icon: 'palette',
    title: 'Switch glass styles & navigation',
    description:
      'Toggle between Obsidian Glass and Liquid Glass, tune accent colors and Smart OLED burn-in protection, or switch between Left Dock, Sidebar, and Top Navbar.',
    target: '[data-tour="workspace"]',
    tab: 'themes',
    pad: 6,
    radius: 20,
  },
  {
    id: 'search',
    badge: 'Search & Jump',
    icon: 'bolt',
    title: 'Find anything instantly',
    description:
      'Filter widgets, apps, and shortcuts right from the top bar — or use the center Jump pill to switch tabs and theme presets on the fly.',
    target: '[data-tour="search"]',
    pad: 4,
    radius: 999,
  },
  {
    id: 'phone-view',
    badge: 'Phone View',
    icon: 'phone',
    title: 'Interactive Phone View built in',
    description:
      'Open the real Phone Companion directly inside DeskDock Studio with Phone Frame and Full View modes — no external browser popups required.',
    target: '[data-tour="phone-view"]',
    tab: 'phone-view',
    pad: 8,
    radius: 16,
  },
  {
    id: 'qr-pair',
    badge: 'Pair Phone',
    icon: 'phone',
    title: 'Connect via QR code in seconds',
    description:
      'Open DeskDock on your phone, tap the top-right status badge, and scan this QR code to connect over Wi-Fi — or enter the single 6-digit PIN below. Click Allow Port if Windows Firewall blocks it.',
    target: '[data-tour="qr-pair"]',
    tab: 'devices',
    pad: 8,
    radius: 22,
  },
  {
    id: 'save',
    badge: 'Ready',
    icon: 'check',
    title: 'Save & publish live',
    description:
      'Hit Save anytime to push layout, theme, and shortcut updates live to every connected phone.',
    target: '[data-tour="save"]',
    pad: 4,
    radius: 999,
  },
];

interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function measureTarget(selector?: string, pad = 8, radius = 16): RectBox | null {
  if (!selector) return null;
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    if (r.width > 4 && r.height > 4) {
      const left = Math.max(8, r.left - pad);
      const top = Math.max(8, r.top - pad);
      const width = Math.min(window.innerWidth - left - 8, r.width + pad * 2);
      const height = Math.min(window.innerHeight - top - 8, r.height + pad * 2);
      return { left, top, width, height, radius };
    }
  }
  return null;
}

function computeCardPosition(box: RectBox | null, isHero: boolean): { left: number; top: number; transform: string } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardW = Math.min(isHero ? 410 : 360, vw - 32);
  const estH = isHero ? 268 : 226;

  if (!box) {
    return {
      left: Math.round(vw / 2),
      top: Math.round(vh / 2),
      transform: 'translate(-50%, -50%)',
    };
  }

  // If the highlighted target covers most of the screen (workspace canvas), float cleanly in bottom-right
  if (box.width > vw * 0.58 && box.height > vh * 0.58) {
    return {
      left: Math.round(clamp(vw - cardW - 34, 16, vw - cardW - 16)),
      top: Math.round(clamp(vh - estH - 34, 16, vh - estH - 16)),
      transform: 'translate(0, 0)',
    };
  }

  const gap = 18;
  const spaceRight = vw - (box.left + box.width);
  const spaceLeft = box.left;
  const spaceBottom = vh - (box.top + box.height);
  const spaceTop = box.top;

  // Prefer right -> left -> bottom -> top based on available room
  if (spaceRight >= cardW + gap + 12) {
    return {
      left: Math.round(box.left + box.width + gap),
      top: Math.round(clamp(box.top + box.height / 2 - estH / 2, 18, vh - estH - 18)),
      transform: 'translate(0, 0)',
    };
  }
  if (spaceLeft >= cardW + gap + 12) {
    return {
      left: Math.round(box.left - cardW - gap),
      top: Math.round(clamp(box.top + box.height / 2 - estH / 2, 18, vh - estH - 18)),
      transform: 'translate(0, 0)',
    };
  }
  if (spaceBottom >= estH + gap + 12) {
    return {
      left: Math.round(clamp(box.left + box.width / 2 - cardW / 2, 16, vw - cardW - 16)),
      top: Math.round(box.top + box.height + gap),
      transform: 'translate(0, 0)',
    };
  }
  if (spaceTop >= estH + gap + 12) {
    return {
      left: Math.round(clamp(box.left + box.width / 2 - cardW / 2, 16, vw - cardW - 16)),
      top: Math.round(box.top - estH - gap),
      transform: 'translate(0, 0)',
    };
  }

  return {
    left: Math.round(vw / 2),
    top: Math.round(vh / 2),
    transform: 'translate(-50%, -50%)',
  };
}

export function UiTour({ open, onClose, onNavigateTab }: UiTourProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<RectBox | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const step = TOUR_STEPS[stepIdx];

  const refreshRect = useCallback(() => {
    if (!open || !step) return;
    if (!step.target) {
      setRect(null);
      return;
    }
    const found = measureTarget(step.target, step.pad ?? 8, step.radius ?? 16);
    if (found) {
      setRect(found);
      return;
    }
    // Fallback to workspace if the current nav mode hides a specific sub-button (e.g. phone-view in Navbar)
    setRect(measureTarget('[data-tour="workspace"]', 6, 20));
  }, [open, step]);

  // Reset to step 0 when opened
  useEffect(() => {
    if (open) setStepIdx(0);
  }, [open]);

  // Auto-switch tab for the active step and re-measure target once painted
  useEffect(() => {
    if (!open || !step) return;
    if (step.tab) {
      onNavigateTab(step.tab);
    }
    const raf1 = window.requestAnimationFrame(() => {
      const raf2 = window.requestAnimationFrame(refreshRect);
      return () => window.cancelAnimationFrame(raf2);
    });
    const timer = window.setTimeout(refreshRect, 240);
    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(timer);
    };
  }, [open, step, onNavigateTab, refreshRect]);

  // Track window resize cleanly
  useLayoutEffect(() => {
    if (!open) return;
    const onResize = () => refreshRect();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [open, refreshRect]);

  // Subtle anime.js copy transition inside the glass card on step changes
  useEffect(() => {
    if (!open || !contentRef.current) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    try {
      animate(contentRef.current, {
        opacity: [0, 1],
        translateY: [7, 0],
        duration: 280,
        ease: 'outExpo',
      });
    } catch {
      // Safe fallback
    }
  }, [open, stepIdx]);

  const finishTour = useCallback(
    (completed: boolean) => {
      try {
        window.localStorage.setItem(TOUR_STORAGE_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      if (completed) {
        onNavigateTab('layout');
      }
      onClose(completed);
    },
    [onClose, onNavigateTab],
  );

  // Keyboard controls: Esc to close, Arrow keys / Enter to step
  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        finishTour(false);
      } else if (ev.key === 'ArrowRight' || ev.key === 'Enter') {
        ev.preventDefault();
        if (stepIdx >= TOUR_STEPS.length - 1) finishTour(true);
        else setStepIdx((i) => i + 1);
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, stepIdx, finishTour]);

  const cardPos = useMemo(() => computeCardPosition(rect, Boolean(step?.hero)), [rect, step?.hero]);

  if (!open || !step) return null;

  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  return (
    <div className="dd-tour-layer" role="dialog" aria-modal="true" aria-label={`DeskDock Studio tour: ${step.title}`}>
      <svg className="dd-tour-mask-svg" aria-hidden="true" onClick={() => finishTour(false)}>
        <defs>
          <mask id="dd-tour-spotlight-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {rect && (
              <rect
                className="dd-tour-cutout"
                x={rect.left}
                y={rect.top}
                width={rect.width}
                height={rect.height}
                rx={rect.radius}
                ry={rect.radius}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(5, 7, 11, 0.72)"
          mask="url(#dd-tour-spotlight-mask)"
        />
      </svg>

      {rect && (
        <div
          className="dd-tour-ring"
          aria-hidden="true"
          style={{
            width: rect.width,
            height: rect.height,
            borderRadius: rect.radius,
            transform: `translate3d(${rect.left}px, ${rect.top}px, 0)`,
          }}
        />
      )}

      <div
        className={`dd-tour-card ${step.hero ? 'dd-tour-card-hero' : ''}`}
        style={{
          left: cardPos.left,
          top: cardPos.top,
          transform: cardPos.transform,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div ref={contentRef}>
          <div className="dd-tour-head">
            <span className="dd-tour-badge">
              <Icon name={step.icon} size={12} />
              {step.badge}
            </span>
            <span className="dd-tour-count">
              {stepIdx + 1} / {TOUR_STEPS.length}
            </span>
          </div>

          {step.hero && (
            <div className="dd-tour-hero-icon">
              <img src="/favicon.png" alt="DeskDock Studio" />
            </div>
          )}

          <h2 className="dd-tour-title">{step.title}</h2>
          <p className="dd-tour-body">{step.description}</p>
        </div>

        <div className="dd-tour-footer">
          <div className="dd-tour-dots" aria-label="Tour progress">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Go to step ${idx + 1}: ${s.badge}`}
                className={`dd-tour-dot ${idx === stepIdx ? 'is-active' : idx < stepIdx ? 'is-done' : ''}`}
                onClick={() => setStepIdx(idx)}
              />
            ))}
          </div>

          <div className="dd-tour-actions">
            {isFirst ? (
              <button type="button" className="dd-tour-btn dd-tour-btn-ghost" onClick={() => finishTour(false)}>
                Skip
              </button>
            ) : (
              <button
                type="button"
                className="dd-tour-btn dd-tour-btn-secondary"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              >
                Back
              </button>
            )}

            <button
              type="button"
              className="dd-tour-btn dd-tour-btn-primary"
              onClick={() => (isLast ? finishTour(true) : setStepIdx((i) => i + 1))}
            >
              {isFirst ? 'Start Tour' : isLast ? 'Done' : 'Next'}
            </button>
          </div>
        </div>

        <div className="dd-tour-kbd-hint">Use ← → keys or Esc to close</div>
      </div>
    </div>
  );
}
