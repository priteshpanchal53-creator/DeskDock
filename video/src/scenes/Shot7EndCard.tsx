import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { COLORS, FONT_FAMILY, glassCardStyle } from '../theme';

/**
 * Shot 7 (0:25-0:30, frames 0-150 local):
 * End card — logo, "Your desk, your design.", and GitHub repo URL.
 */
export const Shot7EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const ease = Easing.bezier(0.16, 1, 0.3, 1);

  const logoScale = interpolate(frame, [0, 34], [0.88, 1], { easing: ease, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const logoOpacity = interpolate(frame, [0, 22], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const textOpacity = interpolate(frame, [16, 38], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const textY = interpolate(frame, [16, 38], [16, 0], { easing: ease, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {/* Subtle balanced solid accent shapes */}
      <div
        style={{
          position: 'absolute',
          left: '26%',
          top: '24%',
          width: 210,
          height: 210,
          borderRadius: '50%',
          backgroundColor: COLORS.teal,
          opacity: 0.14,
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: '26%',
          bottom: '22%',
          width: 210,
          height: 210,
          borderRadius: 42,
          backgroundColor: COLORS.amber,
          opacity: 0.14,
        }}
      />

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28 }}>
        <div
          style={{
            width: 196,
            height: 196,
            borderRadius: 48,
            overflow: 'hidden',
            border: '1px solid rgba(255, 255, 255, 0.24)',
            boxShadow: '0 28px 64px -16px rgba(0, 0, 0, 0.72)',
            opacity: logoOpacity,
            transform: `scale(${logoScale})`,
          }}
        >
          <Img src={staticFile('logo.png')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>

        <div
          style={{
            opacity: textOpacity,
            transform: `translateY(${textY}px)`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 16,
            fontFamily: FONT_FAMILY,
          }}
        >
          <div style={{ fontSize: 68, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1 }}>
            <span style={{ color: COLORS.text }}>Desk</span>
            <span style={{ color: COLORS.amber }}>Dock</span>
          </div>

          <div style={{ fontSize: 34, fontWeight: 500, color: COLORS.text }}>
            Your desk, your design.
          </div>

          <div
            style={{
              ...glassCardStyle,
              marginTop: 10,
              padding: '12px 26px',
              borderRadius: 999,
              fontSize: 20,
              color: COLORS.textMuted,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <span style={{ color: COLORS.teal, fontWeight: 600 }}>Free &amp; open source on GitHub</span>
            <span>·</span>
            <span style={{ color: COLORS.text }}>github.com/priteshpanchal53-creator/DeskDock</span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
