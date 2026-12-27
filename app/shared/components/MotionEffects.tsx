import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { animate, stagger } from 'animejs';

/**
 * Subtle volumetric diagonal spotlight beam (zero-cost pure CSS gradient, 0 SVG blur cost).
 */
export function SpotlightBeam({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return (
    <div
      className={`dd-spotlight-beam ${className}`.trim()}
      aria-hidden="true"
      style={style}
    />
  );
}

/**
 * Ultra-subtle slowly breathing ambient aura behind frosted glass surfaces.
 */
export function AmbientAura() {
  return (
    <div className="dd-ambient-aura" aria-hidden="true">
      <div className="dd-aura-orb dd-aura-orb-1" />
      <div className="dd-aura-orb dd-aura-orb-2" />
      <div className="dd-aura-orb dd-aura-orb-3" />
    </div>
  );
}

/**
 * Word-by-word blur-to-sharp text reveal (adapted from @aceternity/text-generate-effect with anime.js v5).
 */
export function TextReveal({
  text,
  className = '',
  style,
}: {
  text: string;
  className?: string;
  style?: CSSProperties;
}) {
  const rootRef = useRef<HTMLSpanElement | null>(null);
  const words = text.split(' ');

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const spans = el.querySelectorAll<HTMLElement>('.dd-text-word');
    if (spans.length === 0) return;
    animate(spans, {
      opacity: [0, 1],
      translateY: [6, 0],
      duration: 360,
      delay: stagger(42),
      ease: 'out(4)',
    });
  }, [text]);

  return (
    <span ref={rootRef} className={className} style={style}>
      {words.map((word, idx) => (
        <span
          key={`${word}-${idx}`}
          className="dd-text-word"
          style={{ display: 'inline-block', marginRight: idx < words.length - 1 ? '0.28em' : 0 }}
        >
          {word}
        </span>
      ))}
    </span>
  );
}

/**
 * Smooth numeric ticker (inspired by Motion Primitives) so live telemetry percentages glide cleanly.
 */
export function AnimatedCounter({
  value,
  decimals = 0,
  suffix = '',
  className = '',
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);
  const currentRef = useRef({ v: value });

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      currentRef.current.v = value;
      setDisplay(value);
      return;
    }
    const anim = animate(currentRef.current, {
      v: value,
      duration: 360,
      ease: 'out(3)',
      onUpdate: () => setDisplay(currentRef.current.v),
    });
    return () => {
      anim.pause();
    };
  }, [value]);

  return (
    <span className={`dd-tabular-nums ${className}`.trim()}>
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}

/**
 * Subtle animated edge-halo container (adapted from @aceternity/background-gradient).
 */
export function BorderGlowCard({
  children,
  active = true,
  className = '',
  style,
}: {
  children: ReactNode;
  active?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={`dd-border-glow-wrap ${active ? 'is-active' : ''} ${className}`.trim()} style={style}>
      <div className="dd-border-glow-halo" aria-hidden="true" />
      <div className="dd-border-glow-inner">{children}</div>
    </div>
  );
}

/**
 * Parallax hover wobble card (adapted from @aceternity/wobble-card).
 */
export function WobbleSurface({
  children,
  className = '',
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = outer.getBoundingClientRect();
    const x = (e.clientX - (rect.left + rect.width / 2)) / 28;
    const y = (e.clientY - (rect.top + rect.height / 2)) / 28;
    outer.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    inner.style.transform = `translate3d(${(-x * 0.45).toFixed(2)}px, ${(-y * 0.45).toFixed(2)}px, 0)`;
  };

  const onLeave = () => {
    if (outerRef.current) outerRef.current.style.transform = 'translate3d(0, 0, 0)';
    if (innerRef.current) innerRef.current.style.transform = 'translate3d(0, 0, 0)';
  };

  return (
    <div
      ref={outerRef}
      className={className}
      style={{
        transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: 'transform',
        ...style,
      }}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
    >
      <div
        ref={innerRef}
        style={{
          height: '100%',
          transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'transform',
        }}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Apple-style tactile glass toggle switch (replaces native browser checkboxes).
 */
export function ToggleSwitch({
  checked,
  onChange,
  ariaLabel,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onChange(!checked);
      }}
      className={`dd-apple-switch ${checked ? 'is-on' : ''}`}
    >
      <span className="dd-apple-switch-thumb" aria-hidden="true">
        <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className="dd-apple-switch-glyph">
          <path className="dd-switch-check" d="M2.6 6.2L5 8.6L9.4 3.6" />
          <line className="dd-switch-dash" x1="3.4" y1="6" x2="8.6" y2="6" />
        </svg>
      </span>
    </button>
  );
}
