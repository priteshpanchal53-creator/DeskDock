import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { Phone3D } from '../components/Phone3D';
import { AssetPlaceholder } from '../components/AssetScreen';
import { COLORS, FONT_FAMILY, glassCardStyle } from '../theme';

/**
 * Shot 6 (0:21-0:25, frames 0-120 local):
 * USB & Wi-Fi pulse lines connect to 3 paired phones in a balanced arc.
 * Headline line: "Free. Local. Private."
 */
export const Shot6MultiConnect: React.FC = () => {
  const frame = useCurrentFrame();
  const ease = Easing.bezier(0.16, 1, 0.3, 1);

  const rise = interpolate(frame, [0, 36], [60, 0], { easing: ease, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const opacity = interpolate(frame, [0, 22], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const lineOpacity = interpolate(frame, [26, 48], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          width: 420,
          height: 420,
          borderRadius: '50%',
          backgroundColor: COLORS.teal,
          opacity: 0.14,
          top: '18%',
        }}
      />

      {/* Minimal connection pulse lines behind the 3 phones */}
      <svg
        width="1200"
        height="340"
        viewBox="0 0 1200 340"
        style={{ position: 'absolute', top: 180, opacity: lineOpacity }}
      >
        <path d="M 600 40 L 230 220" stroke={COLORS.teal} strokeWidth="3" strokeDasharray="10 10" fill="none" />
        <path d="M 600 40 L 600 220" stroke={COLORS.amber} strokeWidth="3" strokeDasharray="10 10" fill="none" />
        <path d="M 600 40 L 970 220" stroke={COLORS.teal} strokeWidth="3" strokeDasharray="10 10" fill="none" />
        <circle cx="600" cy="40" r="14" fill={COLORS.teal} />
      </svg>

      {/* Top PC Hub pill */}
      <div
        style={{
          ...glassCardStyle,
          position: 'absolute',
          top: 120,
          padding: '12px 26px',
          borderRadius: 999,
          fontFamily: FONT_FAMILY,
          fontSize: 20,
          fontWeight: 600,
          color: COLORS.text,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          opacity,
        }}
      >
        <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: COLORS.teal }} />
        <span>WI-FI · USB · 3 PHONES PAIRED</span>
      </div>

      {/* 3 paired phones */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 28,
          marginTop: 70,
          opacity,
          transform: `translateY(${rise}px)`,
        }}
      >
        <Phone3D width={500} height={240} rotateY={14} scale={0.96} accent={COLORS.teal}>
          <AssetPlaceholder filename="phone-system.png" label="Wi-Fi · Phone 1" aspect="phone" />
        </Phone3D>
        <Phone3D width={520} height={250} scale={1.03} accent={COLORS.amber}>
          <AssetPlaceholder filename="phone-home.png" label="USB · Phone 2" aspect="phone" />
        </Phone3D>
        <Phone3D width={500} height={240} rotateY={-14} scale={0.96} accent={COLORS.teal}>
          <AssetPlaceholder filename="phone-ai.png" label="Wi-Fi · Phone 3" aspect="phone" />
        </Phone3D>
      </div>

      {/* Bottom tagline */}
      <div
        style={{
          position: 'absolute',
          bottom: 138,
          fontFamily: FONT_FAMILY,
          fontSize: 52,
          fontWeight: 700,
          letterSpacing: '-0.02em',
          color: COLORS.text,
          opacity: lineOpacity,
        }}
      >
        Free. <span style={{ color: COLORS.teal }}>Local.</span> <span style={{ color: COLORS.amber }}>Private.</span>
      </div>
    </AbsoluteFill>
  );
};
