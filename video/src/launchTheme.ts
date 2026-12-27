import type { CSSProperties } from 'react';

/**
 * DeskDock v0.2.0 "Obsidian & Sapphire" launch film palette
 * Matches app/shared/theme.css tokens (2026-12-25).
 */
export const COLORS = {
  bg: '#09090C',
  surface: '#0D0E12',
  elevated: '#15171E',
  text: '#F4F4F6',
  textMuted: '#9CA3AF',
  textSubtle: '#7A8291',
  sapphire: '#60A5FA',
  amber: '#F59E0B',
  emerald: '#34D399',
  coral: '#FB7185',
} as const;

export const FONT_SANS = '"DeskDockInter", Inter, system-ui, -apple-system, sans-serif';
export const FONT_MONO = '"DeskDockMono", ui-monospace, SFMono-Regular, Menlo, monospace';

export const glassPillStyle: CSSProperties = {
  backgroundColor: 'rgba(13, 15, 20, 0.84)',
  backdropFilter: 'blur(20px) saturate(140%)',
  WebkitBackdropFilter: 'blur(20px) saturate(140%)',
  borderTop: '1px solid rgba(255, 255, 255, 0.20)',
  borderLeft: '1px solid rgba(255, 255, 255, 0.14)',
  borderRight: '1px solid rgba(255, 255, 255, 0.08)',
  borderBottom: '1px solid rgba(96, 165, 250, 0.24)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 18px 40px -12px rgba(0, 0, 0, 0.72)',
};

export const FONT_FACE_CSS = `
@font-face {
  font-family: 'DeskDockInter';
  src: url('__INTER_400__') format('woff2');
  font-weight: 400 500;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: 'DeskDockInter';
  src: url('__INTER_700__') format('woff2');
  font-weight: 600 800;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: 'DeskDockMono';
  src: url('__MONO_400__') format('woff2');
  font-weight: 400 500;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: 'DeskDockMono';
  src: url('__MONO_700__') format('woff2');
  font-weight: 600 700;
  font-style: normal;
  font-display: block;
}
`;
