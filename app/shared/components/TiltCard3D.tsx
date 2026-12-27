import { useCallback, useRef, type CSSProperties, type MouseEvent, type ReactNode } from 'react';

export interface TiltCard3DProps {
  children: ReactNode;
  maxTilt?: number;
  spotlightSize?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * 3D perspective tilt card with cursor-tracking spotlight sheen
 * (inspired by Motion Primitives & React Bits Spotlight/Tilt cards).
 */
export function TiltCard3D({
  children,
  maxTilt = 6,
  spotlightSize = 260,
  className = '',
  style,
}: TiltCard3DProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const spotRef = useRef<HTMLDivElement>(null);

  const handleMove = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      const card = cardRef.current;
      const spot = spotRef.current;
      if (!card || !spot) return;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

      const rect = card.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const rx = ((py / rect.height) - 0.5) * -2 * maxTilt;
      const ry = ((px / rect.width) - 0.5) * 2 * maxTilt;

      card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translate3d(0, -2px, 0)`;
      spot.style.background = `radial-gradient(${spotlightSize}px circle at ${px.toFixed(0)}px ${py.toFixed(0)}px, rgba(var(--color-teal-rgb), 0.16), transparent 68%)`;
    },
    [maxTilt, spotlightSize],
  );

  const handleLeave = useCallback(() => {
    const card = cardRef.current;
    if (card) {
      card.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)';
    }
  }, []);

  return (
    <div
      ref={cardRef}
      className={`dd-tilt-card ${className}`.trim()}
      style={{ display: 'flex', flexDirection: 'column', borderRadius: 'var(--radius-panel)', ...style }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <div ref={spotRef} className="dd-tilt-card-spotlight" aria-hidden="true" />
      {children}
    </div>
  );
}
