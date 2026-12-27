import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { Browser3D } from '../components/Browser3D';
import { Phone3D } from '../components/Phone3D';
import { AssetPlaceholder } from '../components/AssetScreen';
import { COLORS, FONT_FAMILY } from '../theme';

/**
 * Shot 5 (0:16-0:21, frames 0-150 local):
 * 3D browser window (Layout Editor -> Themes) flies in beside the phone;
 * amber <-> teal accent updates live on both screens simultaneously.
 */
export const Shot5WebPanelSync: React.FC = () => {
  const frame = useCurrentFrame();
  const ease = Easing.bezier(0.16, 1, 0.3, 1);

  const isThemeSwap = frame >= 82;
  const accent = isThemeSwap ? COLORS.amber : COLORS.teal;

  const browserX = interpolate(frame, [0, 44], [-520, -250], {
    easing: ease,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const browserOpacity = interpolate(frame, [0, 26], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const phoneX = interpolate(frame, [0, 44], [520, 420], {
    easing: ease,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Animated drag cursor indicator inside the browser layout editor
  const dragX = interpolate(frame, [38, 72], [28, 62], { easing: ease, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const dragY = interpolate(frame, [38, 72], [44, 58], { easing: ease, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          left: '10%',
          bottom: '16%',
          width: 300,
          height: 300,
          borderRadius: '50%',
          backgroundColor: accent,
          opacity: 0.18,
        }}
      />

      <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ position: 'absolute', opacity: browserOpacity }}>
          <Browser3D width={820} height={500} translateX={browserX} rotateY={10} rotateX={3}>
            <div style={{ position: 'relative', width: '100%', height: '100%' }}>
              <AssetPlaceholder
                filename={isThemeSwap ? 'panel-themes.png' : 'panel-layout.png'}
                label={isThemeSwap ? 'Control Panel — Themes' : 'Control Panel — Layout Editor'}
                aspect="panel"
              />
              {!isThemeSwap && frame >= 36 && frame <= 78 && (
                <div
                  style={{
                    position: 'absolute',
                    left: `${dragX}%`,
                    top: `${dragY}%`,
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    border: `3px solid ${COLORS.teal}`,
                    backgroundColor: 'rgba(79, 209, 197, 0.28)',
                    transform: 'translate(-50%, -50%)',
                  }}
                />
              )}
            </div>
          </Browser3D>
        </div>

        <div style={{ position: 'absolute' }}>
          <Phone3D width={740} height={350} translateX={phoneX} translateY={24} rotateY={-12} rotateX={4} accent={accent}>
            <div style={{ position: 'relative', width: '100%', height: '100%' }}>
              <AssetPlaceholder filename="phone-home.png" label="Live Phone Sync" aspect="phone" />
              <div
                style={{
                  position: 'absolute',
                  left: 24,
                  bottom: 22,
                  padding: '6px 14px',
                  borderRadius: 999,
                  backgroundColor: accent,
                  color: '#14161A',
                  fontFamily: FONT_FAMILY,
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {isThemeSwap ? 'THEME: AMBER' : 'LIVE SYNC'}
              </div>
            </div>
          </Phone3D>
        </div>
      </div>
    </AbsoluteFill>
  );
};
