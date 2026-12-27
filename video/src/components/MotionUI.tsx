import React from 'react';
import { Easing, interpolate, useCurrentFrame } from 'remotion';
import { COLORS, FONT_MONO, FONT_SANS, glassPillStyle } from '../launchTheme';

export const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

/** Smooth scene opacity envelope with crisp entry & exit */
export const SceneEnvelope: React.FC<{
  duration: number;
  fadeInFrames?: number;
  fadeOutFrames?: number;
  children: React.ReactNode;
}> = ({ duration, fadeInFrames = 10, fadeOutFrames = 10, children }) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, fadeInFrames], [0, 1], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(frame, [Math.max(fadeInFrames, duration - fadeOutFrames), duration], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return <div style={{ position: 'absolute', inset: 0, opacity: Math.min(fadeIn, fadeOut) }}>{children}</div>;
};

/** Subtle top eyebrow pill badge aligned in safe top-left margin */
export const EyebrowBadge: React.FC<{
  text: string;
  accent?: string;
  delay?: number;
}> = ({ text, accent = COLORS.sapphire, delay = 6 }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [delay, delay + 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const y = interpolate(frame, [delay, delay + 18], [-12, 0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <div
      style={{
        ...glassPillStyle,
        position: 'absolute',
        top: 46,
        left: 60,
        padding: '10px 20px',
        borderRadius: 999,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        fontFamily: FONT_MONO,
        fontSize: 13,
        fontWeight: 700,
        letterSpacing: '0.14em',
        color: COLORS.text,
        textTransform: 'uppercase',
        opacity,
        transform: `translateY(${y}px)`,
        zIndex: 30,
        borderBottom: `1px solid ${accent}55`,
      }}
    >
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          backgroundColor: accent,
          boxShadow: `0 0 10px ${accent}`,
        }}
      />
      <span>{text}</span>
    </div>
  );
};

/** Split-weight kinetic headline placed cleanly in safe upper band */
export const SplitHeadline: React.FC<{
  mutedLead?: string;
  bright: string;
  accentText?: string;
  accentColor?: string;
  top?: number;
  size?: number;
  align?: 'center' | 'left';
  delay?: number;
}> = ({
  mutedLead,
  bright,
  accentText,
  accentColor = COLORS.sapphire,
  top = 56,
  size = 48,
  align = 'center',
  delay = 4,
}) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [delay, delay + 16], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const y = interpolate(frame, [delay, delay + 22], [18, 0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <div
      style={{
        position: 'absolute',
        top,
        left: align === 'center' ? 80 : 60,
        right: align === 'center' ? 80 : 80,
        textAlign: align,
        fontFamily: FONT_SANS,
        fontSize: size,
        fontWeight: 700,
        letterSpacing: '-0.032em',
        lineHeight: 1.08,
        opacity,
        transform: `translateY(${y}px)`,
        zIndex: 25,
        textShadow: '0 8px 28px rgba(0, 0, 0, 0.75)',
        pointerEvents: 'none',
      }}
    >
      {mutedLead && <span style={{ color: 'rgba(244, 244, 246, 0.48)', fontWeight: 500 }}>{mutedLead}</span>}
      <span style={{ color: COLORS.text }}>{bright}</span>
      {accentText && <span style={{ color: accentColor }}>{accentText}</span>}
    </div>
  );
};

/** Bottom frosted glass caption pill calibrated to exact VO duration */
export const LaunchCaption: React.FC<{
  text: string;
  durationFrames: number;
}> = ({ text, durationFrames }) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 7], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [Math.max(8, durationFrames - 7), durationFrames], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const y = interpolate(frame, [0, 10], [8, 0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 42,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        opacity: Math.min(fadeIn, fadeOut),
        transform: `translateY(${y}px)`,
        zIndex: 60,
      }}
    >
      <div
        style={{
          ...glassPillStyle,
          padding: '11px 26px',
          maxWidth: '76%',
          borderRadius: 999,
          fontFamily: FONT_SANS,
          fontSize: 22,
          fontWeight: 500,
          letterSpacing: '-0.012em',
          color: COLORS.text,
          textAlign: 'center',
          lineHeight: 1.3,
        }}
      >
        {text}
      </div>
    </div>
  );
};

/** Vector pointer cursor with crisp tap ripple */
export const VectorPointer: React.FC<{
  x: number;
  y: number;
  clickFrame: number;
  accent?: string;
}> = ({ x, y, clickFrame, accent = COLORS.sapphire }) => {
  const frame = useCurrentFrame();
  const isClicking = frame >= clickFrame && frame <= clickFrame + 16;
  const pressScale =
    frame >= clickFrame && frame <= clickFrame + 7
      ? interpolate(frame, [clickFrame, clickFrame + 3, clickFrame + 7], [1, 0.82, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 1;
  const rippleScale = isClicking
    ? interpolate(frame, [clickFrame, clickFrame + 16], [0.25, 2.4], {
        easing: EASE_OUT,
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 0;
  const rippleOp = isClicking
    ? interpolate(frame, [clickFrame, clickFrame + 16], [0.92, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 0;

  return (
    <div style={{ position: 'absolute', left: x, top: y, pointerEvents: 'none', zIndex: 45 }}>
      {rippleOp > 0 && (
        <div
          style={{
            position: 'absolute',
            left: -26,
            top: -26,
            width: 52,
            height: 52,
            borderRadius: '50%',
            border: `3px solid ${accent}`,
            backgroundColor: `${accent}26`,
            opacity: rippleOp,
            transform: `scale(${rippleScale})`,
          }}
        />
      )}
      <svg
        width="34"
        height="40"
        viewBox="0 0 24 28"
        style={{
          transform: `scale(${pressScale})`,
          transformOrigin: 'top left',
          filter: 'drop-shadow(0 8px 18px rgba(0,0,0,0.75))',
        }}
      >
        <path
          d="M2 2 L2 23 L7.5 18 L11.5 26 L15 24.4 L11 16.5 L19 16.5 Z"
          fill="#FFFFFF"
          stroke="#09090C"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

/** Subtle bottom-edge playback progress hairline across the 60s launch film */
export const ProgressHairline: React.FC<{ totalFrames: number; accent?: string }> = ({
  totalFrames,
  accent = COLORS.sapphire,
}) => {
  const frame = useCurrentFrame();
  const pct = Math.min(100, Math.max(0, (frame / Math.max(1, totalFrames - 1)) * 100));
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 3,
        backgroundColor: 'rgba(255,255,255,0.06)',
        zIndex: 80,
      }}
    >
      <div
        style={{
          width: `${pct}%`,
          height: '100%',
          backgroundColor: accent,
          boxShadow: `0 0 12px ${accent}99`,
        }}
      />
    </div>
  );
};

/** Floating telemetry callout chip for crisp motion graphics depth */
export const MetricChip: React.FC<{
  label: string;
  value: string;
  color: string;
  style: React.CSSProperties;
  delay?: number;
}> = ({ label, value, color, style, delay = 14 }) => {
  const frame = useCurrentFrame();
  const op = interpolate(frame, [delay, delay + 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const y = interpolate(frame, [delay, delay + 18], [14, 0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        ...glassPillStyle,
        position: 'absolute',
        padding: '10px 18px',
        borderRadius: 16,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        opacity: op,
        transform: `translateY(${y}px)`,
        zIndex: 28,
        ...style,
      }}
    >
      <span style={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: color, boxShadow: `0 0 10px ${color}` }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <span style={{ fontFamily: FONT_MONO, fontSize: 10, letterSpacing: '0.12em', color: COLORS.textMuted, fontWeight: 700 }}>
          {label}
        </span>
        <span style={{ fontFamily: FONT_SANS, fontSize: 16, color: COLORS.text, fontWeight: 700 }}>{value}</span>
      </div>
    </div>
  );
};
