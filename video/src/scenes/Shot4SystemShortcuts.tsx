import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { Phone3D } from '../components/Phone3D';
import { AssetPlaceholder } from '../components/AssetScreen';
import { COLORS, FONT_FAMILY, glassCardStyle } from '../theme';

/**
 * Shot 4 (0:12-0:16, frames 0-120 local):
 * Camera glides from System (CPU/GPU/RAM/Storage) to Shortcuts with tap ripples.
 */
export const Shot4SystemShortcuts: React.FC = () => {
  const frame = useCurrentFrame();
  const ease = Easing.bezier(0.16, 1, 0.3, 1);

  const isShortcuts = frame >= 60;
  const glideX = interpolate(frame, [0, 56, 68, 120], [40, -18, 22, 0], {
    easing: ease,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const rotY = interpolate(frame, [0, 60, 120], [10, -10, -2], {
    easing: ease,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const tap1Scale =
    frame >= 74 && frame <= 92
      ? interpolate(frame, [74, 92], [0.4, 2.2], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
      : 0;
  const tap1Opacity =
    frame >= 74 && frame <= 92
      ? interpolate(frame, [74, 92], [0.85, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
      : 0;

  const tap2Scale =
    frame >= 96 && frame <= 114
      ? interpolate(frame, [96, 114], [0.4, 2.2], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
      : 0;
  const tap2Opacity =
    frame >= 96 && frame <= 114
      ? interpolate(frame, [96, 114], [0.85, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
      : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          right: '18%',
          top: '22%',
          width: 280,
          height: 280,
          borderRadius: '50%',
          backgroundColor: isShortcuts ? COLORS.amber : COLORS.teal,
          opacity: 0.2,
        }}
      />

      <Phone3D width={1040} height={480} translateX={glideX} rotateY={rotY} rotateX={4}>
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
          <AssetPlaceholder
            filename={isShortcuts ? 'phone-shortcuts.png' : 'phone-system.png'}
            label={isShortcuts ? 'Shortcuts — One-Tap Grid' : 'System — CPU · GPU · RAM · Storage'}
            aspect="phone"
          />

          {/* Compact live metric bar cue (System) */}
          {!isShortcuts && (
            <div
              style={{
                ...glassCardStyle,
                position: 'absolute',
                left: 36,
                right: 36,
                bottom: 28,
                padding: '14px 22px',
                display: 'flex',
                justifyContent: 'space-around',
                fontFamily: FONT_FAMILY,
                color: COLORS.text,
              }}
            >
              {[
                { label: 'CPU', val: '38%', color: COLORS.teal },
                { label: 'GPU', val: '62%', color: COLORS.amber },
                { label: 'RAM', val: '49%', color: COLORS.teal },
                { label: 'SSD', val: '71%', color: COLORS.amber },
              ].map((m) => (
                <div key={m.label} style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <span style={{ fontSize: 13, color: COLORS.textMuted, fontWeight: 600 }}>{m.label}</span>
                  <span style={{ fontSize: 24, color: m.color, fontWeight: 700 }}>{m.val}</span>
                </div>
              ))}
            </div>
          )}

          {/* Tap ripple cues for Task Manager & Screenshot */}
          {tap1Opacity > 0 && (
            <div
              style={{
                position: 'absolute',
                left: '26%',
                top: '38%',
                width: 68,
                height: 68,
                borderRadius: '50%',
                border: `3px solid ${COLORS.teal}`,
                opacity: tap1Opacity,
                transform: `translate(-50%, -50%) scale(${tap1Scale})`,
              }}
            />
          )}
          {tap2Opacity > 0 && (
            <div
              style={{
                position: 'absolute',
                left: '66%',
                top: '38%',
                width: 68,
                height: 68,
                borderRadius: '50%',
                border: `3px solid ${COLORS.amber}`,
                opacity: tap2Opacity,
                transform: `translate(-50%, -50%) scale(${tap2Scale})`,
              }}
            />
          )}
        </div>
      </Phone3D>
    </AbsoluteFill>
  );
};
