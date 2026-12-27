import type { IconName } from './types';

export interface IconProps {
  name: IconName | string;
  size?: number;
  className?: string;
}

/**
 * Single consistent 2px-stroke inline SVG icon set for DeskDock.
 * Matches the Stitch export (no icon fonts, no emojis, no fills).
 */
export function Icon({ name, size = 24, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {renderPaths(name)}
    </svg>
  );
}

function renderPaths(name: string) {
  switch (name) {
    case 'logo':
      return (
        <>
          <rect x="3" y="5" width="18" height="14" rx="4" />
          <line x1="7" y1="9" x2="7" y2="15" />
          <circle cx="11.5" cy="11.2" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="16.5" cy="11.2" r="0.9" fill="currentColor" stroke="none" />
          <path d="M12.2 14.3c1 .9 2.6.9 3.6 0" />
        </>
      );
    case 'home':
      return (
        <>
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </>
      );
    case 'cpu':
      return (
        <>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <rect x="9" y="9" width="6" height="6" />
          <line x1="9" y1="1" x2="9" y2="4" />
          <line x1="15" y1="1" x2="15" y2="4" />
          <line x1="9" y1="20" x2="9" y2="23" />
          <line x1="15" y1="20" x2="15" y2="23" />
          <line x1="20" y1="9" x2="23" y2="9" />
          <line x1="20" y1="14" x2="23" y2="14" />
          <line x1="1" y1="9" x2="4" y2="9" />
          <line x1="1" y1="14" x2="4" y2="14" />
        </>
      );
    case 'gpu':
      return (
        <>
          <rect x="2" y="6" width="20" height="12" rx="2" />
          <circle cx="8" cy="12" r="2.5" />
          <circle cx="16" cy="12" r="2.5" />
        </>
      );
    case 'ram':
      return (
        <>
          <rect x="3" y="7" width="18" height="10" rx="2" />
          <line x1="7" y1="17" x2="7" y2="20" />
          <line x1="12" y1="17" x2="12" y2="20" />
          <line x1="17" y1="17" x2="17" y2="20" />
        </>
      );
    case 'storage':
      return (
        <>
          <ellipse cx="12" cy="5" rx="9" ry="3" />
          <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
          <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
        </>
      );
    case 'network':
    case 'wifi':
      return (
        <>
          <path d="M5 12.55a11 11 0 0 1 14.08 0" />
          <path d="M1.42 9a16 16 0 0 1 21.16 0" />
          <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
          <line x1="12" y1="20" x2="12.01" y2="20" />
        </>
      );
    case 'grid':
      return (
        <>
          <rect x="3" y="4" width="8.5" height="7" rx="2" />
          <rect x="13.5" y="4" width="7.5" height="10" rx="2" />
          <rect x="3" y="13" width="8.5" height="7" rx="2" />
          <rect x="13.5" y="16" width="7.5" height="4" rx="1.5" />
        </>
      );
    case 'terminal':
      return (
        <>
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </>
      );
    case 'activity':
      return <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />;
    case 'camera':
      return (
        <>
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <circle cx="12" cy="13" r="4" />
        </>
      );
    case 'scissors':
      return (
        <>
          <circle cx="6" cy="6" r="3" />
          <circle cx="6" cy="18" r="3" />
          <line x1="20" y1="4" x2="8.12" y2="15.88" />
          <line x1="14.47" y1="14.48" x2="20" y2="20" />
          <line x1="8.12" y1="8.12" x2="12" y2="12" />
        </>
      );
    case 'lock':
      return (
        <>
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </>
      );
    case 'monitor':
      return (
        <>
          <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </>
      );
    case 'volume_x':
      return (
        <>
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <line x1="23" y1="9" x2="17" y2="15" />
          <line x1="17" y1="9" x2="23" y2="15" />
        </>
      );
    case 'play_pause':
      return (
        <>
          <polygon points="5 4 15 12 5 20 5 4" />
          <line x1="19" y1="5" x2="19" y2="19" />
        </>
      );
    case 'folder':
      return <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />;
    case 'settings':
      return (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </>
      );
    case 'link':
      return (
        <>
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </>
      );
    case 'file':
      return (
        <>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </>
      );
    case 'check':
      return <polyline points="20 6 9 17 4 12" />;
    case 'arrow_down':
      return (
        <>
          <line x1="12" y1="5" x2="12" y2="19" />
          <polyline points="19 12 12 19 5 12" />
        </>
      );
    case 'arrow_up':
      return (
        <>
          <line x1="12" y1="19" x2="12" y2="5" />
          <polyline points="5 12 12 5 19 12" />
        </>
      );
    case 'phone':
      return (
        <>
          <rect x="2.5" y="6" width="19" height="12" rx="3.2" />
          <line x1="6" y1="10" x2="6" y2="14" />
          <rect x="9" y="9.5" width="9.5" height="5" rx="1.4" />
        </>
      );
    case 'phone_off':
      return (
        <>
          <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07" />
          <path d="M6.26 6.26A19.79 19.79 0 0 0 3.09 14.9" />
          <path d="M4.11 4.11A2 2 0 0 1 7 2.18c.13.96.36 1.91.7 2.81a2 2 0 0 1-.45 2.11L6 8.37" />
          <line x1="2" y1="2" x2="22" y2="22" />
        </>
      );
    case 'x':
      return (
        <>
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </>
      );
    case 'palette':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="12" cy="12" r="3" />
          <line x1="12" y1="3.5" x2="12" y2="9" />
          <line x1="19.3" y1="16.2" x2="14.6" y2="13.5" />
          <line x1="4.7" y1="16.2" x2="9.4" y2="13.5" />
        </>
      );
    case 'bolt':
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="4" />
          <path d="M12.8 7.5 8.8 12.5h3.5l-1.1 4 4-5h-3.5l1.1-4z" />
        </>
      );
    case 'layout':
      return (
        <>
          <rect x="2.5" y="5" width="19" height="14" rx="3.5" />
          <line x1="11.5" y1="5" x2="11.5" y2="19" />
          <line x1="11.5" y1="12" x2="21.5" y2="12" />
        </>
      );
    case 'search':
      return (
        <>
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </>
      );
    case 'plus':
      return (
        <>
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </>
      );
    case 'undo':
      return (
        <>
          <polyline points="9 14 4 9 9 4" />
          <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
        </>
      );
    case 'redo':
      return (
        <>
          <polyline points="15 14 20 9 15 4" />
          <path d="M4 20v-7a4 4 0 0 1 4-4h12" />
        </>
      );
    case 'copy':
      return (
        <>
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </>
      );
    case 'trash':
      return (
        <>
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </>
      );
    case 'apps':
      return (
        <>
          <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="2" />
          <rect x="14" y="3.5" width="6.5" height="6.5" rx="2" />
          <rect x="3.5" y="14" width="6.5" height="6.5" rx="2" />
          <rect x="14" y="14" width="6.5" height="6.5" rx="3.25" />
        </>
      );
    case 'music':
      return (
        <>
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </>
      );
    case 'chevron_up':
      return <polyline points="18 15 12 9 6 15" />;
    case 'chevron_down':
      return <polyline points="6 9 12 15 18 9" />;
    case 'skip_back':
      return (
        <>
          <polygon points="19 20 9 12 19 4 19 20" />
          <line x1="5" y1="19" x2="5" y2="5" />
        </>
      );
    case 'skip_forward':
      return (
        <>
          <polygon points="5 4 15 12 5 20 5 4" />
          <line x1="19" y1="5" x2="19" y2="19" />
        </>
      );
    case 'volume_2':
      return (
        <>
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </>
      );
    case 'note':
      return (
        <>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="8" y1="13" x2="16" y2="13" />
          <line x1="8" y1="17" x2="13" y2="17" />
        </>
      );
    case 'sparkles':
      return (
        <>
          <path d="M5 9.5V5.2L9 7.8h6l4-2.6v4.3A5.5 5.5 0 0 1 19 13v2.2A3.8 3.8 0 0 1 15.2 19H8.8A3.8 3.8 0 0 1 5 15.2V13a5.5 5.5 0 0 1 0-3.5z" />
          <circle cx="9.6" cy="12.5" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="14.4" cy="12.5" r="0.9" fill="currentColor" stroke="none" />
          <path d="M10.7 15.4c.8.65 1.8.65 2.6 0" />
        </>
      );
    case 'mouse':
      return (
        <>
          <rect x="6" y="3" width="12" height="18" rx="6" />
          <line x1="12" y1="7" x2="12" y2="11" />
        </>
      );
    case 'keyboard':
      return (
        <>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="6" y1="9" x2="6.01" y2="9" />
          <line x1="10" y1="9" x2="10.01" y2="9" />
          <line x1="14" y1="9" x2="14.01" y2="9" />
          <line x1="18" y1="9" x2="18.01" y2="9" />
          <line x1="7" y1="15" x2="17" y2="15" />
        </>
      );
    case 'mic':
      return (
        <>
          <rect x="9" y="2" width="6" height="11" rx="3" />
          <path d="M5 10a7 7 0 0 0 14 0" />
          <line x1="12" y1="17" x2="12" y2="22" />
          <line x1="8" y1="22" x2="16" y2="22" />
        </>
      );
    case 'globe':
      return (
        <>
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </>
      );
    case 'clipboard':
      return (
        <>
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          <rect x="8" y="2" width="8" height="4" rx="1" />
        </>
      );
    default:
      return <rect x="4" y="4" width="16" height="16" rx="2" />;
  }
}
