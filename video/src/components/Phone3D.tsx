import React, { type CSSProperties, type ReactNode } from 'react';
import { COLORS } from '../theme';

export interface Phone3DProps {
  width?: number;
  height?: number;
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  translateX?: number;
  translateY?: number;
  scale?: number;
  accent?: string;
  children: ReactNode;
  style?: CSSProperties;
}

/**
 * Crisp 3D landscape phone mockup with rounded bezel, subtle edge highlights,
 * camera pill cutout, and realistic soft drop shadow — zero WebGL driver risk.
 */
export const Phone3D: React.FC<Phone3DProps> = ({
  width = 960,
  height = 450,
  rotateX = 0,
  rotateY = 0,
  rotateZ = 0,
  translateX = 0,
  translateY = 0,
  scale = 1,
  accent = COLORS.teal,
  children,
  style,
}) => {
  return (
    <div
      style={{
        perspective: 1600,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...style,
      }}
    >
      <div
        style={{
          position: 'relative',
          width,
          height,
          borderRadius: 46,
          padding: 16,
          backgroundColor: '#1E2128',
          borderTop: '2px solid rgba(255, 255, 255, 0.30)',
          borderLeft: '2px solid rgba(255, 255, 255, 0.22)',
          borderRight: '2px solid rgba(255, 255, 255, 0.08)',
          borderBottom: '3px solid rgba(0, 0, 0, 0.65)',
          boxShadow: [
            `inset 0 1px 0 rgba(255, 255, 255, 0.26)`,
            `inset 0 -1px 0 ${accent}33`,
            `0 48px 96px -24px rgba(0, 0, 0, 0.78)`,
            `0 18px 38px -12px rgba(0, 0, 0, 0.55)`,
          ].join(', '),
          transform: `translate3d(${translateX}px, ${translateY}px, 0) rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg) scale(${scale})`,
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Subtle side metallic reflection strip */}
        <div
          style={{
            position: 'absolute',
            top: 56,
            right: -3,
            width: 3,
            height: 68,
            borderRadius: 2,
            backgroundColor: 'rgba(255, 255, 255, 0.25)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 144,
            right: -3,
            width: 3,
            height: 44,
            borderRadius: 2,
            backgroundColor: 'rgba(255, 255, 255, 0.20)',
          }}
        />

        {/* Inner landscape display */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            borderRadius: 32,
            overflow: 'hidden',
            backgroundColor: COLORS.bg,
            border: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          {children}

          {/* Subtle camera punch-hole */}
          <div
            style={{
              position: 'absolute',
              left: 18,
              top: '50%',
              transform: 'translateY(-50%)',
              width: 10,
              height: 10,
              borderRadius: '50%',
              backgroundColor: '#0A0B0D',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              pointerEvents: 'none',
            }}
          />
        </div>
      </div>
    </div>
  );
};
