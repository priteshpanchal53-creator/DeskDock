import type { ForwardRefExoticComponent, HTMLAttributes, ReactNode, RefAttributes } from 'react';

export interface GlassSurfaceProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
  width?: number | string;
  height?: number | string;
  borderRadius?: number;
  shape?: unknown;
  backdrop?: unknown;
  refraction?: number;
  depth?: number;
  zoom?: number;
  dispersion?: number;
  frost?: number;
  tint?: string;
  tintOpacity?: number;
  cutout?: boolean;
  bare?: boolean;
  saturation?: number;
  brightness?: number;
  shine?: number;
  lightAngle?: number;
  shadow?: number;
  elasticity?: number;
  interactive?: boolean;
  followPointer?: boolean;
  adaptive?: boolean;
  intro?: boolean;
  introDelay?: number;
  showFps?: boolean;
}

export interface GlassLensProps {
  children?: ReactNode;
  control?: 'tabs' | 'segments' | 'slider' | 'switch';
  value?: string | number;
  width?: number | string;
  height?: number | string;
  inset?: number;
  tint?: string;
  vibrant?: boolean;
  onChange?: (value: unknown) => void;
}

declare const GlassSurface: ForwardRefExoticComponent<
  GlassSurfaceProps & RefAttributes<HTMLDivElement>
>;

export const GlassGroup: ForwardRefExoticComponent<
  HTMLAttributes<HTMLDivElement> & {
    backdrop?: unknown;
    refraction?: number;
    depth?: number;
    zoom?: number;
    dispersion?: number;
    frost?: number;
    saturation?: number;
    brightness?: number;
    shine?: number;
    lightAngle?: number;
    shadow?: number;
    followPointer?: boolean;
    merge?: number;
    showFps?: boolean;
  } & RefAttributes<HTMLDivElement>
>;

export function GlassLens(props: GlassLensProps): ReactNode;

export default GlassSurface;
