import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { animate } from 'animejs';

export interface ExpandableCardItem {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  hero?: ReactNode;
  content: ReactNode;
  ctaLabel?: string;
  onCta?: () => void;
  dangerLabel?: string;
  onDanger?: () => void;
  originRect?: DOMRect | null;
}

export interface ExpandableCardModalProps {
  item: ExpandableCardItem | null;
  onClose: () => void;
}

/**
 * Expandable Card modal (adapted from @aceternity/expandable-card-demo-standard with anime.js v5).
 * Morphs cleanly out of the clicked card's screen rectangle into a centered frosted glass sheet,
 * with Escape and outside-click dismissal.
 */
export function ExpandableCardModal({ item, onClose }: ExpandableCardModalProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  useEffect(() => {
    if (!item) return;
    const overlay = overlayRef.current;
    const card = cardRef.current;
    const body = contentRef.current;
    if (!card || !overlay) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    animate(overlay, {
      opacity: [0, 1],
      duration: 240,
      ease: 'out(3)',
    });

    const rect = item.originRect;
    if (rect && rect.width > 0 && rect.height > 0) {
      const target = card.getBoundingClientRect();
      const dx = rect.left + rect.width / 2 - (target.left + target.width / 2);
      const dy = rect.top + rect.height / 2 - (target.top + target.height / 2);
      const sx = Math.max(0.35, Math.min(1, rect.width / Math.max(1, target.width)));
      const sy = Math.max(0.35, Math.min(1, rect.height / Math.max(1, target.height)));

      animate(card, {
        translateX: [dx, 0],
        translateY: [dy, 0],
        scaleX: [sx, 1],
        scaleY: [sy, 1],
        opacity: [0.65, 1],
        duration: 380,
        ease: 'out(4)',
      });
    } else {
      animate(card, {
        scale: [0.88, 1],
        translateY: [18, 0],
        opacity: [0, 1],
        duration: 340,
        ease: 'out(4)',
      });
    }

    if (body) {
      animate(body, {
        opacity: [0, 1],
        translateY: [10, 0],
        duration: 300,
        delay: 90,
        ease: 'out(3)',
      });
    }
  }, [item]);

  if (!item) return null;

  return createPortal(
    <div
      ref={overlayRef}
      role="presentation"
      onClick={onClose}
      className="dd-expand-overlay"
    >
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
        onClick={(e) => e.stopPropagation()}
        className="dd-expand-card dd-glass-modal"
      >
        <button
          type="button"
          aria-label="Close details"
          onClick={onClose}
          className="dd-expand-close"
        >
          ×
        </button>

        {item.hero && <div className="dd-expand-hero">{item.hero}</div>}

        <div className="dd-expand-header">
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="dd-row-xs" style={{ alignItems: 'center', marginBottom: 4, flexWrap: 'wrap' }}>
              <h2 className="dd-headline-md" style={{ fontSize: 20 }}>
                {item.title}
              </h2>
              {item.badge && <span className="dd-studio-count-badge">{item.badge}</span>}
            </div>
            {item.subtitle && (
              <p className="dd-body-md dd-muted" style={{ fontSize: 13.5, margin: 0 }}>
                {item.subtitle}
              </p>
            )}
          </div>

          <div className="dd-row-xs" style={{ flexShrink: 0 }}>
            {item.dangerLabel && item.onDanger && (
              <button
                type="button"
                className="dd-glass-danger-button dd-compact-btn"
                style={{ height: 38, borderRadius: 999, padding: '0 16px' }}
                onClick={() => {
                  item.onDanger?.();
                  onClose();
                }}
              >
                <span className="dd-label-sm">{item.dangerLabel}</span>
              </button>
            )}
            {item.ctaLabel && item.onCta && (
              <button
                type="button"
                className="dd-glass-accent-button dd-compact-btn"
                style={{ height: 38, borderRadius: 999, padding: '0 18px' }}
                onClick={() => {
                  item.onCta?.();
                  onClose();
                }}
              >
                <span className="dd-label-sm">{item.ctaLabel}</span>
              </button>
            )}
          </div>
        </div>

        <div ref={contentRef} className="dd-expand-body">
          {item.content}
        </div>
      </div>
    </div>,
    document.body,
  );
}
