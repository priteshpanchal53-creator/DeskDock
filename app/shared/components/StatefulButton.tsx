import { useEffect, useRef, useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { animate } from 'animejs';

export interface StatefulButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void | Promise<unknown>;
  children: ReactNode;
}

/**
 * Stateful Save button with anime.js v5 loader, SVG checkmark stroke draw,
 * and a soft magnetic amber ring burst on save (keeps original button label).
 */
export function StatefulButton({
  className = '',
  children,
  onClick,
  disabled,
  style,
  ...rest
}: StatefulButtonProps) {
  const [phase, setPhase] = useState<'idle' | 'loading' | 'success'>('idle');
  const [rippleKey, setRippleKey] = useState(0);
  const iconWrapRef = useRef<HTMLSpanElement | null>(null);
  const checkCircleRef = useRef<SVGCircleElement | null>(null);
  const checkPathRef = useRef<SVGPathElement | null>(null);
  const busyRef = useRef(false);

  // Stroke-draw the checkmark smoothly when entering success phase.
  useEffect(() => {
    if (phase !== 'success') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const circle = checkCircleRef.current;
    const path = checkPathRef.current;
    if (circle) {
      const len = circle.getTotalLength();
      circle.style.strokeDasharray = `${len}`;
      circle.style.strokeDashoffset = `${len}`;
      animate(circle, {
        strokeDashoffset: [len, 0],
        duration: 320,
        ease: 'outCubic',
      });
    }
    if (path) {
      const len = path.getTotalLength();
      path.style.strokeDasharray = `${len}`;
      path.style.strokeDashoffset = `${len}`;
      animate(path, {
        strokeDashoffset: [len, 0],
        delay: 110,
        duration: 240,
        ease: 'outCubic',
      });
    }
  }, [phase]);

  const handleClick = async (event: MouseEvent<HTMLButtonElement>) => {
    if (busyRef.current || disabled) return;
    busyRef.current = true;
    setPhase('loading');

    const el = iconWrapRef.current;
    if (el) {
      animate(el, {
        width: [0, 20],
        opacity: [0, 1],
        scale: [0.4, 1],
        duration: 220,
        ease: 'out(3)',
      });
    }

    try {
      await Promise.resolve(onClick?.(event));
      await new Promise((r) => setTimeout(r, 240));
      setPhase('success');
      setRippleKey((k) => k + 1);
      if (el) {
        animate(el, {
          scale: [0.65, 1.14, 1],
          duration: 320,
          ease: 'out(3)',
        });
      }
      await new Promise((r) => setTimeout(r, 1700));
    } finally {
      if (el) {
        animate(el, {
          width: 0,
          opacity: 0,
          scale: 0.4,
          duration: 220,
          ease: 'in(2)',
        });
      }
      await new Promise((r) => setTimeout(r, 220));
      setPhase('idle');
      busyRef.current = false;
    }
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(e) => void handleClick(e)}
      className={`dd-glass-accent-button dd-compact-btn dd-stateful-save-btn ${phase === 'success' ? 'is-saved' : ''} ${className}`.trim()}
      style={{
        position: 'relative',
        minWidth: 112,
        borderRadius: 'var(--radius-full)',
        padding: '0 20px',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: phase === 'idle' ? 0 : 8,
        transition: 'gap 200ms cubic-bezier(0.22, 1, 0.36, 1), transform 120ms ease, filter 160ms ease',
        ...style,
      }}
      {...rest}
    >
      {rippleKey > 0 && <span key={rippleKey} className="dd-save-ripple" aria-hidden="true" />}
      <span
        ref={iconWrapRef}
        aria-hidden="true"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: phase === 'idle' ? 0 : 20,
          height: 20,
          overflow: 'hidden',
          opacity: phase === 'idle' ? 0 : 1,
          flexShrink: 0,
        }}
      >
        {phase === 'loading' && (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ animation: 'dd-spin 0.45s linear infinite' }}
          >
            <path d="M12 3a9 9 0 1 0 9 9" />
          </svg>
        )}
        {phase === 'success' && (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle ref={checkCircleRef} cx="12" cy="12" r="9" />
            <path ref={checkPathRef} d="M8.5 12.2l2.3 2.3l4.7 -4.8" />
          </svg>
        )}
      </span>
      <span className="dd-label-lg">{children}</span>
    </button>
  );
}
