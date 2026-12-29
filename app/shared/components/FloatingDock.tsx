import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../icons';

export interface FloatingDockItem<T extends string = string> {
  id: T;
  label: string;
  icon: ReactNode;
}

export interface FloatingDockProps<T extends string = string> {
  items: FloatingDockItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  footerAction?: {
    label: string;
    icon: ReactNode;
    href?: string;
    active?: boolean;
    onClick?: () => void;
  };
  ariaLabel?: string;
}

const BASE_SIZE = 42;
const MAX_SIZE = 64;
const RANGE = 135;

/**
 * Vertical left-side macOS / Aceternity Floating Dock with smooth cosine spring magnification.
 * RAF loop runs strictly while pointer hovers or icons settle, then idles to zero CPU usage.
 */
export function FloatingDock<T extends string = string>({
  items,
  activeId,
  onSelect,
  footerAction,
  ariaLabel = 'Primary navigation',
}: FloatingDockProps<T>) {
  const btnRefs = useRef<(HTMLButtonElement | HTMLAnchorElement | null)[]>([]);
  const targetsRef = useRef<number[]>([]);
  const currentsRef = useRef<number[]>([]);
  const mouseYRef = useRef<number>(Infinity);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  const totalCount = items.length + (footerAction ? 1 : 0);

  useEffect(() => {
    targetsRef.current = Array(totalCount).fill(BASE_SIZE);
    currentsRef.current = Array(totalCount).fill(BASE_SIZE);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [totalCount]);

  // Frame-rate-independent damping — identical silky spring at 60Hz, 120Hz, 144Hz, and 240Hz
  const tick = (now: number) => {
    const dt = lastFrameRef.current > 0 ? Math.min(0.05, (now - lastFrameRef.current) / 1000) : 1 / 120;
    lastFrameRef.current = now;
    const alpha = 1 - Math.exp(-17 * dt);

    let moving = false;
    const my = mouseYRef.current;

    for (let i = 0; i < btnRefs.current.length; i += 1) {
      const el = btnRefs.current[i];
      if (!el) continue;

      if (my === Infinity) {
        targetsRef.current[i] = BASE_SIZE;
      } else {
        const rect = el.getBoundingClientRect();
        const dist = Math.abs(my - (rect.top + rect.height / 2));
        const factor = Math.max(0, 1 - dist / RANGE);
        const eased = 0.5 - 0.5 * Math.cos(factor * Math.PI);
        targetsRef.current[i] = BASE_SIZE + (MAX_SIZE - BASE_SIZE) * eased;
      }

      const cur = currentsRef.current[i] ?? BASE_SIZE;
      const tgt = targetsRef.current[i] ?? BASE_SIZE;
      const next = cur + (tgt - cur) * alpha;
      const settled = Math.abs(next - tgt) < 0.06;
      currentsRef.current[i] = settled ? tgt : next;
      if (!settled) moving = true;

      const size = currentsRef.current[i];
      el.style.width = `${size.toFixed(2)}px`;
      el.style.height = `${size.toFixed(2)}px`;
    }

    if (moving) {
      rafRef.current = window.requestAnimationFrame(tick);
    } else {
      rafRef.current = null;
      lastFrameRef.current = 0;
    }
  };

  const scheduleTick = () => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (rafRef.current === null) {
      lastFrameRef.current = 0;
      rafRef.current = window.requestAnimationFrame(tick);
    }
  };

  return (
    <>
      <nav
        aria-label={ariaLabel}
        data-tour="nav"
        className="dd-left-dock"
        onMouseMove={(e) => {
          mouseYRef.current = e.clientY;
          scheduleTick();
        }}
        onMouseLeave={() => {
          mouseYRef.current = Infinity;
          scheduleTick();
        }}
      >
        {items.map((item, idx) => {
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              ref={(el) => {
                btnRefs.current[idx] = el;
              }}
              type="button"
              data-nav-morph-item={item.id}
              aria-current={active ? 'page' : undefined}
              aria-label={item.label}
              onClick={() => onSelect(item.id)}
              className={`dd-left-dock-item ${active ? 'is-active' : ''}`.trim()}
            >
              <span className="dd-left-dock-indicator" aria-hidden="true" />
              <span className="dd-left-dock-icon">{item.icon}</span>
              <span className="dd-left-dock-tip" aria-hidden="true">
                {item.label}
              </span>
            </button>
          );
        })}

        {footerAction ? (
          <>
            <span className="dd-left-dock-divider" aria-hidden="true" />
            {footerAction.href ? (
              <a
                ref={(el) => {
                  btnRefs.current[items.length] = el;
                }}
                href={footerAction.href}
                target="_blank"
                rel="noreferrer"
                aria-label={footerAction.label}
                className="dd-left-dock-item"
              >
                <span className="dd-left-dock-icon">{footerAction.icon}</span>
                <span className="dd-left-dock-tip" aria-hidden="true">
                  {footerAction.label}
                </span>
              </a>
            ) : (
              <button
                ref={(el) => {
                  btnRefs.current[items.length] = el;
                }}
                type="button"
                data-tour="phone-view"
                data-nav-morph-item="phone-view"
                aria-current={footerAction.active ? 'page' : undefined}
                aria-label={footerAction.label}
                onClick={footerAction.onClick}
                className={`dd-left-dock-item ${footerAction.active ? 'is-active' : ''}`.trim()}
              >
                <span className="dd-left-dock-indicator" aria-hidden="true" />
                <span className="dd-left-dock-icon">{footerAction.icon}</span>
                <span className="dd-left-dock-tip" aria-hidden="true">
                  {footerAction.label}
                </span>
              </button>
            )}
          </>
        ) : null}
      </nav>

      {/* Responsive mobile collapse trigger */}
      <div className="dd-dock-mobile-wrap">
        {mobileOpen ? (
          <div className="dd-dock-mobile-menu">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`dd-studio-subtle-btn ${item.id === activeId ? 'dd-glass-accent-button' : ''}`.trim()}
                style={{ height: 36, justifyContent: 'flex-start', padding: '0 12px' }}
                onClick={() => {
                  onSelect(item.id);
                  setMobileOpen(false);
                }}
              >
                <span style={{ display: 'inline-flex' }}>{item.icon}</span>
                <span className="dd-label-sm">{item.label}</span>
              </button>
            ))}
          </div>
        ) : null}
        <button
          type="button"
          className="dd-dock-mobile-fab"
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          <Icon name={mobileOpen ? 'close' : 'grid'} size={20} />
        </button>
      </div>
    </>
  );
}
