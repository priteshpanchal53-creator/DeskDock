import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { COLORS, FONT_FAMILY, glassCardStyle } from '../theme';

export const GlassCaption: React.FC<{
  text: string;
  durationFrames: number;
}> = ({ text, durationFrames }) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 8], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [Math.max(10, durationFrames - 8), durationFrames], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const opacity = Math.min(fadeIn, fadeOut);
  const translateY = interpolate(frame, [0, 10], [10, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 64,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        opacity,
        transform: `translateY(${translateY}px)`,
      }}
    >
      <div
        style={{
          ...glassCardStyle,
          padding: '14px 28px',
          maxWidth: '72%',
          borderRadius: 999,
          fontFamily: FONT_FAMILY,
          fontSize: 28,
          fontWeight: 500,
          letterSpacing: '-0.01em',
          color: COLORS.text,
          textAlign: 'center',
        }}
      >
        {text}
      </div>
    </div>
  );
};
