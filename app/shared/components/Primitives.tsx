import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from '../icons';
import { getLoadColorVar } from '../types';

export interface SurfaceProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function GlassPanel({ children, className = '', style }: SurfaceProps) {
  return (
    <article className={`dd-glass-panel ${className}`.trim()} style={style}>
      {children}
    </article>
  );
}

export function GlassModal({ children, className = '', style }: SurfaceProps) {
  return (
    <aside role="dialog" className={`dd-glass-modal ${className}`.trim()} style={style}>
      {children}
    </aside>
  );
}

export function GlassStrip({ children, className = '', style }: SurfaceProps) {
  return (
    <div className={`dd-glass-strip ${className}`.trim()} style={style}>
      {children}
    </div>
  );
}

export function GlassPill({ children, className = '', style }: SurfaceProps) {
  return (
    <div className={`dd-glass-pill-active ${className}`.trim()} style={style}>
      {children}
    </div>
  );
}

export function GlassControl({ children, className = '', style }: SurfaceProps) {
  return (
    <div className={`dd-glass-control ${className}`.trim()} style={style}>
      {children}
    </div>
  );
}

export interface GlassSelectOption<T extends string | number = string> {
  value: T;
  label: string;
}

export interface GlassSelectProps<T extends string | number = string> {
  value: T;
  options: GlassSelectOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
  style?: CSSProperties;
}

export function GlassSelect<T extends string | number = string>({
  value,
  options,
  onChange,
  ariaLabel,
  className = '',
  style,
}: GlassSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`dd-glass-select ${className}`.trim()} style={style}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        className="dd-glass-input dd-glass-select-trigger"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="dd-truncate">{selected?.label ?? String(value)}</span>
        <span className="dd-glass-select-chevron" data-open={open}>
          <Icon name="arrow_down" size={14} />
        </span>
      </button>

      {open && (
        <div role="listbox" className="dd-glass-modal dd-glass-select-menu">
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                role="option"
                aria-selected={active}
                className={`dd-glass-select-option ${active ? 'dd-glass-pill-active' : ''}`.trim()}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                <span>{opt.label}</span>
                {active && <Icon name="check" size={14} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export interface ProgressBarProps {
  valuePct: number;
  label?: string;
  colorVar?: string;
}

export function ProgressBar({ valuePct, label, colorVar }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, valuePct));
  const fill = colorVar ?? getLoadColorVar(clamped);
  return (
    <div
      className="dd-progress-track"
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className="dd-progress-fill" style={{ width: `${clamped}%`, backgroundColor: fill }} />
    </div>
  );
}

export interface SegmentedBarProps {
  valuePct: number;
  segments?: number;
  label?: string;
  colorVar?: string;
}

export function SegmentedBar({ valuePct, segments = 12, label, colorVar }: SegmentedBarProps) {
  const clamped = Math.max(0, Math.min(100, valuePct));
  const filledCount = Math.round((clamped / 100) * segments);
  const fill = colorVar ?? getLoadColorVar(clamped);
  return (
    <div
      className="dd-segmented-bar"
      style={{ gridTemplateColumns: `repeat(${segments}, minmax(0, 1fr))` }}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      {Array.from({ length: segments }).map((_, i) => (
        <div
          key={i}
          className="dd-segment"
          style={i < filledCount ? { backgroundColor: fill } : undefined}
        />
      ))}
    </div>
  );
}

export interface SparklineBarsProps {
  values: number[];
  colorVar?: string;
  label?: string;
}

export function SparklineBars({ values, colorVar, label }: SparklineBarsProps) {
  const series = values.length > 0 ? values : [0, 0, 0, 0, 0, 0, 0, 0];
  return (
    <div className="dd-sparkline" aria-label={label ?? 'Usage history'}>
      {series.map((v, idx) => {
        const pct = Math.max(6, Math.min(100, v));
        const fill = colorVar ?? getLoadColorVar(v);
        const opacity =
          idx === series.length - 1
            ? 'var(--sparkline-bar-opacity-max)'
            : idx >= series.length - 3
              ? 'var(--sparkline-bar-opacity-high)'
              : idx >= series.length - 5
                ? 'var(--sparkline-bar-opacity-mid)'
                : 'var(--sparkline-bar-opacity-min)';
        return (
          <div
            key={idx}
            className="dd-sparkline-bar"
            style={{
              height: `${pct}%`,
              backgroundColor: fill,
              opacity,
            }}
          />
        );
      })}
    </div>
  );
}
