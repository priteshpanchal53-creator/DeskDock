import React, { type ReactNode } from 'react';
import { COLORS, FONT_FAMILY } from '../theme';

export interface Browser3DProps {
  width?: number;
  height?: number;
  rotateX?: number;
  rotateY?: number;
  translateX?: number;
  translateY?: number;
  scale?: number;
  url?: string;
  children: ReactNode;
}

/**
 * Floating 3D desktop browser window mockup for the DeskDock Control Panel.
 */
export const Browser3D: React.FC<Browser3DProps> = ({
  width = 880,
  height = 540,
  rotateX = 0,
  rotateY = 0,
  translateX = 0,
  translateY = 0,
  scale = 1,
  url = '127.0.0.1:8420/panel',
  children,
}) => {
  return (
    <div style={{ perspective: 1600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div
        style={{
          width,
          height,
          borderRadius: 22,
          overflow: 'hidden',
          backgroundColor: '#191C22',
          borderTop: '1px solid rgba(255, 255, 255, 0.28)',
          borderLeft: '1px solid rgba(255, 255, 255, 0.20)',
          borderRight: '1px solid rgba(255, 255, 255, 0.08)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.07)',
          boxShadow: '0 44px 88px -20px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgba(255, 255, 255, 0.22)',
          display: 'flex',
          flexDirection: 'column',
          transform: `translate3d(${translateX}px, ${translateY}px, 0) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(${scale})`,
        }}
      >
        {/* Minimal chrome titlebar */}
        <div
          style={{
            height: 44,
            padding: '0 18px',
            backgroundColor: '#121418',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', gap: 8 }}>
            <span style={{ width: 11, height: 11, borderRadius: '50%', backgroundColor: '#FF5C5C', opacity: 0.85 }} />
            <span style={{ width: 11, height: 11, borderRadius: '50%', backgroundColor: '#FFB547', opacity: 0.85 }} />
            <span style={{ width: 11, height: 11, borderRadius: '50%', backgroundColor: '#4FD1C5', opacity: 0.85 }} />
          </div>
          <div
            style={{
              flex: 1,
              height: 26,
              borderRadius: 999,
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              display: 'flex',
              alignItems: 'center',
              padding: '0 14px',
              fontFamily: FONT_FAMILY,
              fontSize: 13,
              color: COLORS.textMuted,
            }}
          >
            {url}
          </div>
        </div>

        {/* Viewport */}
        <div style={{ flex: 1, minHeight: 0, position: 'relative', backgroundColor: COLORS.bg }}>{children}</div>
      </div>
    </div>
  );
};
