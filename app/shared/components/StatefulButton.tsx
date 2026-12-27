import { useRef, useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { animate } from 'animejs';

export interface StatefulButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void | Promise<unknown>;
  children: ReactNode;
}

/**
 * Stateful Save button (adapted from @aceternity/stateful-button using anime.js v5).
 * Smoothly expands a spinning loader while the async action runs, swaps to a
 * circular checkmark on success, holds 2s, then collapses back to idle.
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
  const iconWrapRef = useRef<HTMLSpanElement | null>(null);
  const busyRef = useRef(false);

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
      await new Promise((r) => setTimeout(r, 260));
      setPhase('success');
      if (el) {
        animate(el, {
          scale: [0.6, 1.12, 1],
          duration: 300,
          ease: 'out(3)',
        });
      }
      await new Promise((r) => setTimeout(r, 1800));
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
      className={`dd-glass-accent-button dd-compact-btn ${className}`.trim()}
      style={{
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
            <circle cx="12" cy="12" r="9" />
            <path d="M9 12l2 2l4 -4" />
          </svg>
        )}
      </span>
      <span className="dd-label-lg">{children}</span>
    </button>
  );
}
