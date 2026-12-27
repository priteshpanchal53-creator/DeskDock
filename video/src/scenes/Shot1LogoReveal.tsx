import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { COLORS, FONT_FAMILY } from '../theme';

/**
 * Shot 1 (0:00-0:03, frames 0-90):
 * Solid charcoal background -> solid amber & teal shape wipe reveals the DeskDock logo,
 * with a clean pet blink inside it.
 */
export const Shot1LogoReveal: React.FC = () => {
  const frame = useCurrentFrame();

  // Confident eased wipe positions for solid amber & teal geometric shapes
  const wipeEase = Easing.bezier(0.16, 1, 0.3, 1);
  const amberX = interpolate(frame, [4, 48], [-115, 115], {
    easing: wipeEase,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const tealX = interpolate(frame, [10, 56], [115, -115], {
    easing: wipeEase,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Logo reveal as wipes cross center
  const logoScale = interpolate(frame, [20, 54], [0.86, 1], {
    easing: wipeEase,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const logoOpacity = interpolate(frame, [18, 38], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Subtle pet blink (frames 56-64)
  const blink =
    frame >= 56 && frame <= 64
      ? interpolate(frame, [56, 60, 64], [1, 0.12, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
      : 1;

  // Wordmark reveal
  const wordOpacity = interpolate(frame, [42, 62], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const wordY = interpolate(frame, [42, 62], [14, 0], {
    easing: wipeEase,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Hold cleanly, gentle fade at end into Shot 2
  const sceneOpacity = interpolate(frame, [80, 90], [1, 0.92], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bg,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
        opacity: sceneOpacity,
      }}
    >
      {/* Solid amber & teal accent wipe blocks (no gradients, no glow) */}
      <div
        style={{
          position: 'absolute',
          width: '48%',
          height: '120%',
          backgroundColor: COLORS.amber,
          transform: `translateX(${amberX}%) skewX(-14deg)`,
          opacity: frame < 52 ? 0.96 : interpolate(frame, [52, 66], [0.96, 0], { extrapolateRight: 'clamp' }),
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: '42%',
          height: '120%',
          backgroundColor: COLORS.teal,
          transform: `translateX(${tealX}%) skewX(-14deg)`,
          opacity: frame < 58 ? 0.96 : interpolate(frame, [58, 72], [0.96, 0], { extrapolateRight: 'clamp' }),
        }}
      />

      {/* Centered DeskDock Logo + Animated Blink Overlay */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 32,
          opacity: logoOpacity,
          transform: `scale(${logoScale})`,
        }}
      >
        <div
          style={{
            position: 'relative',
            width: 240,
            height: 240,
            borderRadius: 56,
            overflow: 'hidden',
            boxShadow: '0 28px 64px -16px rgba(0, 0, 0, 0.7)',
            border: '1px solid rgba(255, 255, 255, 0.22)',
          }}
        >
          <Img
            src={staticFile('logo.png')}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scaleY(${0.985 + 0.015 * blink})`,
            }}
          />
          {/* Subtle eyelid blink bar synced precisely to the two cat eyes inside the logo */}
          {blink < 0.99 && (
            <div
              style={{
                position: 'absolute',
                left: '28%',
                right: '28%',
                top: '47%',
                height: '13%',
                backgroundColor: '#2B3038',
                transform: `scaleY(${1 - blink})`,
                transformOrigin: 'center',
                borderRadius: 6,
                opacity: 0.92,
              }}
            />
          )}
        </div>

        <div
          style={{
            opacity: wordOpacity,
            transform: `translateY(${wordY}px)`,
            fontFamily: FONT_FAMILY,
            fontSize: 82,
            fontWeight: 700,
            letterSpacing: '-0.03em',
            lineHeight: 1,
          }}
        >
          <span style={{ color: COLORS.text }}>Desk</span>
          <span style={{ color: COLORS.amber }}>Dock</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
