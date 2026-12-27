import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { Phone3D } from '../components/Phone3D';
import { AssetPlaceholder } from '../components/AssetScreen';
import { COLORS, FONT_FAMILY, glassCardStyle } from '../theme';

/**
 * Shot 3 (0:07-0:12, frames 0-150 local):
 * Hero shot — 3D landscape phone rotates in, Home screen & pet activity (Typing -> Gaming) react live.
 */
export const Shot3HeroHome: React.FC = () => {
  const frame = useCurrentFrame();
  const ease = Easing.bezier(0.16, 1, 0.3, 1);

  const rotateY = interpolate(frame, [0, 75, 150], [-20, -4, 4], {
    easing: ease,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const rotateX = interpolate(frame, [0, 150], [10, 2], {
    easing: ease,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scale = interpolate(frame, [0, 150], [0.88, 1.06], {
    easing: ease,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const isGaming = frame >= 78;
  const badgeOpacity = interpolate(frame, [26, 44], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {/* Solid colour backdrop shapes behind glass */}
      <div
        style={{
          position: 'absolute',
          left: '22%',
          top: '20%',
          width: 300,
          height: 300,
          borderRadius: '50%',
          backgroundColor: isGaming ? COLORS.amber : COLORS.teal,
          opacity: 0.22,
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: '20%',
          bottom: '22%',
          width: 260,
          height: 260,
          borderRadius: 48,
          backgroundColor: isGaming ? COLORS.teal : COLORS.amber,
          opacity: 0.18,
        }}
      />

      <Phone3D width={1040} height={480} rotateX={rotateX} rotateY={rotateY} scale={scale} accent={isGaming ? COLORS.amber : COLORS.teal}>
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
          <AssetPlaceholder filename="phone-home.png" label="Home — Desk Pet & Clock" aspect="phone" />

          {/* Subtle live activity indicator pill reacting Typing -> Gaming */}
          <div
            style={{
              ...glassCardStyle,
              position: 'absolute',
              right: 28,
              top: 26,
              padding: '10px 18px',
              borderRadius: 999,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              opacity: badgeOpacity,
              fontFamily: FONT_FAMILY,
              fontSize: 16,
              fontWeight: 600,
              color: COLORS.text,
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                backgroundColor: isGaming ? COLORS.amber : COLORS.teal,
              }}
            />
            <span>{isGaming ? 'GAMING · LIVE' : 'TYPING · LIVE'}</span>
          </div>
        </div>
      </Phone3D>
    </AbsoluteFill>
  );
};
