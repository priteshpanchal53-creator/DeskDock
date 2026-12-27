import type { CSSProperties } from 'react';

/**
 * Exact DeskDock palette from PROJECT.md & app/shared/theme.css.
 * Flat solid dark charcoal background — zero gradients, no neon glow, no lens flare.
 */
export const COLORS = {
  bg: '#14161A',
  surface: '#1E2127',
  text: '#F0F0F6',
  textMuted: '#AAABB0',
  textSubtle: '#8F9096',
  amber: '#FFB547',
  teal: '#4FD1C5',
  red: '#FF5C5C',
} as const;

export const FONT_FAMILY = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

export const glassCardStyle: CSSProperties = {
  backgroundColor: 'rgba(255, 255, 255, 0.09)',
  backdropFilter: 'blur(24px) saturate(135%)',
  WebkitBackdropFilter: 'blur(24px) saturate(135%)',
  borderTop: '1px solid rgba(255, 255, 255, 0.28)',
  borderLeft: '1px solid rgba(255, 255, 255, 0.22)',
  borderRight: '1px solid rgba(255, 255, 255, 0.08)',
  borderBottom: '1px solid rgba(255, 255, 255, 0.07)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 24px 52px -12px rgba(0, 0, 0, 0.62)',
  borderRadius: 20,
};
