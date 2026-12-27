import React from 'react';
import { Img, staticFile } from 'remotion';

/**
 * Renders a real captured screenshot from /video/public/assets/<filename>
 * with crisp cover framing inside our 3D phone & browser mockups.
 */
export const RealScreen: React.FC<{
  filename: string;
  objectPosition?: string;
  blurPrivacy?: boolean;
}> = ({ filename, objectPosition = 'center center', blurPrivacy = false }) => {
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', backgroundColor: '#14161A' }}>
      <Img
        src={staticFile(`assets/${filename}`)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition,
        }}
      />
      {/* Optional privacy blur shield over QR / LAN IP when showcasing Devices & Settings */}
      {blurPrivacy && (
        <div
          style={{
            position: 'absolute',
            right: '3%',
            top: '18%',
            width: '30%',
            height: '58%',
            borderRadius: 16,
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            backgroundColor: 'rgba(20, 22, 26, 0.35)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#F0F0F6',
            fontSize: 16,
            fontWeight: 600,
            letterSpacing: '0.06em',
          }}
        >
          QR · TLS PINNED
        </div>
      )}
    </div>
  );
};
