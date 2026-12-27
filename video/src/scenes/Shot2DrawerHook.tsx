import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { Phone3D } from '../components/Phone3D';
import { AssetPlaceholder } from '../components/AssetScreen';
import { COLORS, FONT_FAMILY } from '../theme';

/**
 * Shot 2 (0:03-0:07, frames 0-120 local):
 * Hook — an old phone slides out of a minimalist drawer and settles beside a monitor silhouette.
 */
export const Shot2DrawerHook: React.FC = () => {
  const frame = useCurrentFrame();
  const ease = Easing.bezier(0.16, 1, 0.3, 1);

  const drawerSlide = interpolate(frame, [0, 38], [-220, 0], {
    easing: ease,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const drawerFade = interpolate(frame, [52, 82], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const phoneX = interpolate(frame, [16, 90], [-360, 290], {
    easing: ease,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const phoneY = interpolate(frame, [16, 62, 96], [140, -60, 75], {
    easing: ease,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const phoneRotY = interpolate(frame, [16, 90], [28, -12], {
    easing: ease,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const phoneRotZ = interpolate(frame, [16, 90], [-14, 0], {
    easing: ease,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const phoneScale = interpolate(frame, [16, 90], [0.58, 0.62], {
    easing: ease,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const monitorOpacity = interpolate(frame, [34, 72], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const monitorY = interpolate(frame, [34, 78], [40, 0], {
    easing: ease,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {/* Solid amber & teal geometric backdrop shapes */}
      <div
        style={{
          position: 'absolute',
          left: '14%',
          top: '18%',
          width: 240,
          height: 240,
          borderRadius: '50%',
          backgroundColor: COLORS.amber,
          opacity: 0.16,
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: '16%',
          bottom: '18%',
          width: 280,
          height: 280,
          borderRadius: 48,
          backgroundColor: COLORS.teal,
          opacity: 0.16,
        }}
      />

      {/* Minimalist desk drawer (slides open left, fades away as phone moves to monitor) */}
      <div
        style={{
          position: 'absolute',
          left: 160,
          bottom: 180,
          width: 520,
          height: 150,
          borderRadius: 18,
          backgroundColor: '#1E2127',
          borderTop: '2px solid rgba(255,255,255,0.22)',
          borderLeft: '2px solid rgba(255,255,255,0.16)',
          boxShadow: '0 28px 54px rgba(0,0,0,0.6)',
          transform: `translateX(${drawerSlide}px)`,
          opacity: drawerFade,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: 110,
            height: 12,
            borderRadius: 999,
            backgroundColor: 'rgba(255,255,255,0.22)',
          }}
        />
      </div>

      {/* Minimalist PC Monitor silhouette */}
      <div
        style={{
          position: 'absolute',
          left: 220,
          top: 210,
          width: 780,
          height: 440,
          opacity: monitorOpacity,
          transform: `translateY(${monitorY}px)`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            width: '100%',
            height: 390,
            borderRadius: 24,
            backgroundColor: '#1B1E24',
            border: '2px solid rgba(255,255,255,0.14)',
            boxShadow: '0 32px 64px rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: COLORS.textSubtle,
            fontFamily: FONT_FAMILY,
            fontSize: 22,
            letterSpacing: '0.16em',
            fontWeight: 600,
          }}
        >
          YOUR PC
        </div>
        <div style={{ width: 90, height: 34, backgroundColor: '#1B1E24' }} />
        <div style={{ width: 220, height: 14, borderRadius: 999, backgroundColor: '#252932' }} />
      </div>

      {/* Phone gliding out of the drawer and settling beside the monitor */}
      <Phone3D
        width={900}
        height={420}
        translateX={phoneX}
        translateY={phoneY}
        rotateY={phoneRotY}
        rotateZ={phoneRotZ}
        scale={phoneScale}
      >
        <AssetPlaceholder filename="phone-home.png" label="DeskDock Home" aspect="phone" />
      </Phone3D>
    </AbsoluteFill>
  );
};
