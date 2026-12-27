import { useEffect, useRef } from 'react';
import { animate } from 'animejs';

export interface MorphPlayPauseProps {
  /** When true, media is playing so the icon shows the morphing PAUSE bars. */
  playing: boolean;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

// Identical 8-coordinate quad geometry adapted from @aceternity/svg-path-morphing:
// [x0, y0, x1, y1, x2, y2, x3, y3]
const PAUSE_LEFT = [5, 5, 9, 5, 9, 19, 5, 19] as const;
const PAUSE_RIGHT = [15, 5, 19, 5, 19, 19, 15, 19] as const;

const PLAY_LEFT = [7, 5, 13, 8.5, 13, 15.5, 7, 19] as const;
const PLAY_RIGHT = [13, 8.5, 19, 12, 19, 12, 13, 15.5] as const;

function quadToPath(q: readonly number[]): string {
  return `M${q[0].toFixed(2)} ${q[1].toFixed(2)}L${q[2].toFixed(2)} ${q[3].toFixed(2)}L${q[4].toFixed(2)} ${q[5].toFixed(2)}L${q[6].toFixed(2)} ${q[7].toFixed(2)}Z`;
}

/**
 * Play ↔ Pause SVG path morphing glyph (adapted from @aceternity/svg-path-morphing with anime.js v5).
 * Morphs two matching 4-point quads directly via numeric coordinate interpolation for rock-solid 60fps.
 */
export function MorphPlayPause({
  playing,
  size = 24,
  strokeWidth = 1.6,
  className,
}: MorphPlayPauseProps) {
  const leftRef = useRef<SVGPathElement | null>(null);
  const rightRef = useRef<SVGPathElement | null>(null);
  const stateRef = useRef({ t: playing ? 1 : 0 });
  const mountedRef = useRef(false);

  useEffect(() => {
    const targetT = playing ? 1 : 0;
    const updatePaths = (t: number) => {
      const l = PAUSE_LEFT.map((p, i) => PLAY_LEFT[i] + (p - PLAY_LEFT[i]) * t);
      const r = PAUSE_RIGHT.map((p, i) => PLAY_RIGHT[i] + (p - PLAY_RIGHT[i]) * t);
      leftRef.current?.setAttribute('d', quadToPath(l));
      rightRef.current?.setAttribute('d', quadToPath(r));
    };

    if (!mountedRef.current) {
      mountedRef.current = true;
      stateRef.current.t = targetT;
      updatePaths(targetT);
      return;
    }

    const anim = animate(stateRef.current, {
      t: targetT,
      duration: 280,
      ease: 'out(4)',
      onUpdate: () => updatePaths(stateRef.current.t),
      onComplete: () => updatePaths(targetT),
    });

    return () => {
      anim.pause();
    };
  }, [playing]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <path ref={leftRef} d={quadToPath(playing ? PAUSE_LEFT : PLAY_LEFT)} />
      <path ref={rightRef} d={quadToPath(playing ? PAUSE_RIGHT : PLAY_RIGHT)} />
    </svg>
  );
}
