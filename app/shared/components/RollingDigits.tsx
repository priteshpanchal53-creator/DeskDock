import type { CSSProperties } from 'react';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export interface RollingDigitsProps {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * GPU-composited rolling numeric counter (inspired by Vengeance UI stats counters).
 * Slides each digit reel vertically via CSS `translate3d` with zero JS animation loops
 * and zero extra React re-renders between telemetry updates.
 */
export function RollingDigits({
  value,
  decimals = 0,
  suffix = '',
  className = '',
  style,
}: RollingDigitsProps) {
  const safeVal = Number.isFinite(value) ? value : 0;
  const formatted = safeVal.toFixed(decimals);
  const fullText = `${formatted}${suffix}`;
  const chars = formatted.split('');

  return (
    <span
      className={`dd-rolling-digits dd-tabular-nums ${className}`.trim()}
      style={style}
      aria-label={fullText}
    >
      <span className="dd-rolling-track" aria-hidden="true">
        {chars.map((ch, idx) => {
          const digit = ch.charCodeAt(0) - 48;
          if (digit >= 0 && digit <= 9) {
            return (
              <span key={`pos-${chars.length - idx}`} className="dd-rolling-slot">
                <span
                  className="dd-rolling-reel"
                  style={{ transform: `translate3d(0, ${-digit * 10}%, 0)` }}
                >
                  {DIGITS.map((d) => (
                    <span key={d} className="dd-rolling-cell">
                      {d}
                    </span>
                  ))}
                </span>
              </span>
            );
          }
          return (
            <span key={`sep-${chars.length - idx}-${ch}`} className="dd-rolling-sep">
              {ch}
            </span>
          );
        })}
        {suffix && <span className="dd-rolling-suffix">{suffix}</span>}
      </span>
    </span>
  );
}
