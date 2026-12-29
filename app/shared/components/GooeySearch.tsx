import { useCallback, useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { animate } from 'animejs';

export interface GooeySearchProps {
  placeholder?: string;
  value: string;
  onValueChange: (value: string) => void;
  collapsedWidth?: number;
  expandedWidth?: number;
  gooeyBlur?: number;
  className?: string;
}

/**
 * Gooey expanding search bar (adapted from @aceternity/gooey-input with anime.js v5).
 * Runs the SVG gooey metaball filter strictly on the morphing background surfaces
 * so the input text and search glyph stay razor-sharp at every DPI.
 */
export function GooeySearch({
  placeholder = 'Search widgets, apps...',
  value,
  onValueChange,
  collapsedWidth = 104,
  expandedWidth = 220,
  gooeyBlur = 5,
  className = '',
}: GooeySearchProps) {
  const reactId = useId().replace(/:/g, '');
  const filterId = `dd-gooey-${reactId}`;
  const pillBgRef = useRef<HTMLDivElement>(null);
  const bubbleBgRef = useRef<HTMLDivElement>(null);
  const bubbleIconRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState(Boolean(value));

  useEffect(() => {
    const pill = pillBgRef.current;
    const bubble = bubbleBgRef.current;
    const bubbleIcon = bubbleIconRef.current;
    if (!pill || !bubble || !bubbleIcon) return;

    if (expanded) {
      animate(pill, {
        width: expandedWidth,
        duration: 380,
        ease: 'out(4)',
      });
      animate(bubble, {
        translateX: -46,
        scale: [0.3, 1],
        opacity: [0, 1],
        duration: 400,
        ease: 'out(4)',
      });
      animate(bubbleIcon, {
        translateX: -46,
        scale: [0.4, 1],
        opacity: [0, 1],
        duration: 400,
        ease: 'out(4)',
      });
      window.setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      animate(pill, {
        width: collapsedWidth,
        duration: 320,
        ease: 'out(3)',
      });
      animate(bubble, {
        translateX: 0,
        scale: 0.3,
        opacity: 0,
        duration: 280,
        ease: 'in(2)',
      });
      animate(bubbleIcon, {
        translateX: 0,
        scale: 0.4,
        opacity: 0,
        duration: 280,
        ease: 'in(2)',
      });
    }
  }, [expanded, collapsedWidth, expandedWidth]);

  const handleOpen = useCallback(() => {
    if (!expanded) setExpanded(true);
    else inputRef.current?.focus();
  }, [expanded]);

  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      onValueChange(e.target.value);
    },
    [onValueChange],
  );

  const handleBlur = useCallback(() => {
    if (!value.trim()) setExpanded(false);
  }, [value]);

  const handleClear = useCallback(() => {
    onValueChange('');
    setExpanded(false);
  }, [onValueChange]);

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        height: 36,
        minWidth: expanded ? expandedWidth + 46 : collapsedWidth,
        transition: 'min-width 360ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <svg aria-hidden="true" style={{ position: 'absolute', width: 0, height: 0, pointerEvents: 'none' }}>
        <defs>
          <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation={gooeyBlur} result="blur" />
            <feColorMatrix
              in="blur"
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -10"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      {/* Filtered metaball surface layer */}
      <div
        style={{
          position: 'relative',
          height: 36,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'relative',
            height: 36,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            filter: `url(#${filterId})`,
          }}
        >
          <div
            ref={bubbleBgRef}
            style={{
              position: 'absolute',
              left: 0,
              width: 36,
              height: 36,
              borderRadius: 999,
              backgroundColor: 'rgba(28, 32, 42, 0.96)',
              border: '1px solid rgba(var(--color-teal-rgb), 0.38)',
              opacity: 0,
              transform: 'scale(0.3)',
              pointerEvents: 'none',
            }}
          />
          <div
            ref={pillBgRef}
            style={{
              width: collapsedWidth,
              height: 36,
              borderRadius: 999,
              backgroundColor: expanded ? '#181B24' : 'rgba(255, 255, 255, 0.065)',
              border: expanded ? '1px solid rgba(255, 255, 255, 0.16)' : '1px solid rgba(255, 255, 255, 0.14)',
              boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.10)',
              transition: 'background-color 220ms ease, border-color 220ms ease',
            }}
          />
        </div>

        {/* Crisp icon pinned to exact same coordinate frame as the detached bubble */}
        <span
          ref={bubbleIconRef}
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: 36,
            height: 36,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-accent)',
            opacity: 0,
            transform: 'scale(0.4)',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </span>
      </div>

      {/* Crisp interactive trigger / input overlay */}
      <div
        onClick={handleOpen}
        style={{
          position: 'absolute',
          right: 0,
          top: 0,
          height: 36,
          width: expanded ? expandedWidth : collapsedWidth,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: expanded ? 'flex-start' : 'center',
          gap: 7,
          padding: '0 13px',
          cursor: expanded ? 'text' : 'pointer',
          transition: 'width 360ms cubic-bezier(0.22, 1, 0.36, 1)',
          zIndex: 3,
        }}
      >
        {!expanded && (
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--color-on-surface-muted)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ flexShrink: 0 }}
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        )}
        {!expanded ? (
          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--color-on-surface)',
              whiteSpace: 'nowrap',
              letterSpacing: '0.015em',
            }}
          >
            Search
          </span>
        ) : (
          <>
            <input
              ref={inputRef}
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              value={value}
              onChange={handleChange}
              onBlur={handleBlur}
              onKeyDown={(e) => {
                if (e.key === 'Escape') handleClear();
              }}
              placeholder={placeholder}
              aria-label={placeholder}
              style={{
                width: '100%',
                minWidth: 0,
                height: '100%',
                border: 'none',
                outline: 'none',
                background: 'transparent',
                color: 'var(--color-on-surface)',
                fontSize: 12.5,
                fontWeight: 500,
              }}
            />
            {value && (
              <button
                type="button"
                aria-label="Clear search"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleClear}
                style={{
                  border: 'none',
                  background: 'rgba(255, 255, 255, 0.12)',
                  color: 'var(--color-on-surface)',
                  width: 18,
                  height: 18,
                  borderRadius: 999,
                  fontSize: 11,
                  lineHeight: 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                  padding: 0,
                }}
              >
                ×
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
