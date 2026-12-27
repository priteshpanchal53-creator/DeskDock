import type { IconName } from '../types';
import { Icon } from '../icons';

export interface BrandLogoProps {
  id?: string;
  label?: string;
  fallbackIcon?: IconName | string;
  size?: number;
  className?: string;
}

type BrandKey =
  | 'discord'
  | 'spotify'
  | 'calculator'
  | 'vscode'
  | 'terminal'
  | 'claude'
  | 'chatgpt'
  | 'antigravity'
  | 'steam'
  | 'edge'
  | 'chrome'
  | 'explorer'
  | 'notepad'
  | 'paint'
  | 'taskmgr'
  | 'settings';

function resolveBrandKey(id = '', label = ''): BrandKey | null {
  const s = `${id} ${label}`.toLowerCase();
  if (s.includes('discord')) return 'discord';
  if (s.includes('spotify')) return 'spotify';
  if (s.includes('calculator') || s.includes('calc')) return 'calculator';
  if (s.includes('vs code') || s.includes('vs_code') || s.includes('vscode')) return 'vscode';
  if (s.includes('terminal') || s.includes('wt.exe')) return 'terminal';
  if (s.includes('claude')) return 'claude';
  if (s.includes('chatgpt') || s.includes('openai')) return 'chatgpt';
  if (s.includes('antigravity')) return 'antigravity';
  if (s.includes('steam')) return 'steam';
  if (s.includes('edge') || s.includes('msedge')) return 'edge';
  if (s.includes('chrome')) return 'chrome';
  if (s.includes('explorer')) return 'explorer';
  if (s.includes('notepad')) return 'notepad';
  if (s.includes('paint')) return 'paint';
  if (s.includes('task manager') || s.includes('taskmgr') || s.includes('task_manager')) return 'taskmgr';
  if (s.includes('settings') || s.includes('ms-settings')) return 'settings';
  return null;
}

/**
 * Crisp local vector brand marks for DeskDock's PC app launcher presets.
 * Zero external requests; falls back to the monochrome DeskDock Icon set.
 */
export function BrandLogo({ id, label, fallbackIcon = 'apps', size = 20, className }: BrandLogoProps) {
  const key = resolveBrandKey(id, label);
  if (!key) {
    return <Icon name={fallbackIcon} size={size} className={className} />;
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ display: 'block', flexShrink: 0 }}
    >
      {renderBrandMark(key)}
    </svg>
  );
}

function renderBrandMark(key: BrandKey) {
  switch (key) {
    case 'discord':
      return (
        <>
          <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#5865F2" />
          <path
            d="M17.2 8.2a11 11 0 0 0-2.75-.85l-.32.65a10 10 0 0 0-4.26 0l-.32-.65a11 11 0 0 0-2.75.85C5.05 10.8 4.6 13.3 4.82 15.77a11.2 11.2 0 0 0 3.36 1.7l.72-.98a7.2 7.2 0 0 1-1.14-.55l.27-.21a7.9 7.9 0 0 0 7.94 0l.27.21c-.36.22-.74.4-1.14.55l.72.98a11.2 11.2 0 0 0 3.36-1.7c.27-2.85-.46-5.32-1.98-7.57ZM9.7 14.3c-.66 0-1.2-.62-1.2-1.36 0-.75.53-1.36 1.2-1.36.68 0 1.21.61 1.2 1.36 0 .74-.53 1.36-1.2 1.36Zm4.6 0c-.66 0-1.2-.62-1.2-1.36 0-.75.53-1.36 1.2-1.36.68 0 1.21.61 1.2 1.36 0 .74-.52 1.36-1.2 1.36Z"
            fill="#FFFFFF"
          />
        </>
      );
    case 'spotify':
      return (
        <>
          <circle cx="12" cy="12" r="10.5" fill="#1DB954" />
          <path d="M6.8 9.2c3.5-.95 7.4-.72 10.5.9" stroke="#08120B" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M7.6 12.6c2.9-.75 6.05-.55 8.55.8" stroke="#08120B" strokeWidth="1.65" strokeLinecap="round" />
          <path d="M8.4 15.8c2.25-.52 4.7-.36 6.6.68" stroke="#08120B" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );
    case 'claude':
      return (
        <>
          <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#2A1B16" stroke="#D97757" strokeOpacity="0.45" />
          <g stroke="#E38262" strokeWidth="1.85" strokeLinecap="round">
            <line x1="12" y1="5.3" x2="12" y2="18.7" />
            <line x1="5.6" y1="9.8" x2="18.4" y2="14.2" />
            <line x1="5.6" y1="14.2" x2="18.4" y2="9.8" />
            <line x1="8.1" y1="6.6" x2="15.9" y2="17.4" />
            <line x1="15.9" y1="6.6" x2="8.1" y2="17.4" />
          </g>
        </>
      );
    case 'chatgpt':
      return (
        <>
          <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#10A37F" />
          <g fill="none" stroke="#FFFFFF" strokeWidth="1.35" strokeLinejoin="round">
            <path d="M12 6.2a2.9 2.9 0 0 1 2.75 2.02l2.12 1.22a2.9 2.9 0 0 1 .48 4.46 2.9 2.9 0 0 1-2.1 3.74 2.9 2.9 0 0 1-4.52.86 2.9 2.9 0 0 1-3.98-1.45 2.9 2.9 0 0 1 .16-4.56A2.9 2.9 0 0 1 9.05 8.2 2.9 2.9 0 0 1 12 6.2Z" />
            <polygon points="12,9.2 14.4,10.6 14.4,13.4 12,14.8 9.6,13.4 9.6,10.6" />
          </g>
        </>
      );
    case 'antigravity':
      return (
        <>
          <defs>
            <linearGradient id="dd-ag-grad" x1="3" y1="20" x2="21" y2="4" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3B82F6" />
              <stop offset="55%" stopColor="#818CF8" />
              <stop offset="100%" stopColor="#34D399" />
            </linearGradient>
          </defs>
          <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#0F1422" stroke="#60A5FA" strokeOpacity="0.45" />
          <path
            d="M12 5.4 17.6 18.2h-2.55L12 11.15 8.95 18.2H6.4L12 5.4Z"
            fill="url(#dd-ag-grad)"
          />
          <circle cx="12" cy="16.4" r="1.45" fill="#F4F4F6" />
        </>
      );
    case 'vscode':
      return (
        <>
          <path d="M16.8 2.6 21 4.6v14.8l-4.2 2L9.2 14.6l-4.1 3.1-2-1 3.1-4.7-3.1-4.7 2-1 4.1 3.1 7.6-6.8Z" fill="#007ACC" />
          <path d="M16.8 2.6v18.8l4.2-2V4.6l-4.2-2Z" fill="#1F9CF0" />
          <path d="M9.2 12 16.8 6.4v11.2L9.2 12Z" fill="#0A2540" fillOpacity="0.45" />
        </>
      );
    case 'terminal':
      return (
        <>
          <rect x="2" y="3.5" width="20" height="17" rx="3.2" fill="#181C24" stroke="#64748B" strokeWidth="1.2" />
          <rect x="2.6" y="4.1" width="18.8" height="4" rx="2.4" fill="#2A3140" />
          <path d="M6.5 11.3 10.1 14 6.5 16.7" stroke="#60A5FA" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="12" y1="16.7" x2="17" y2="16.7" stroke="#E2E8F0" strokeWidth="1.9" strokeLinecap="round" />
        </>
      );
    case 'calculator':
      return (
        <>
          <rect x="3" y="2" width="18" height="20" rx="3.5" fill="#1E293B" stroke="#475569" strokeWidth="1" />
          <rect x="5.5" y="4.5" width="13" height="4.2" rx="1.2" fill="#38BDF8" fillOpacity="0.28" />
          <rect x="5.5" y="10.8" width="3.4" height="2.7" rx="0.8" fill="#CBD5E1" />
          <rect x="10.3" y="10.8" width="3.4" height="2.7" rx="0.8" fill="#CBD5E1" />
          <rect x="15.1" y="10.8" width="3.4" height="2.7" rx="0.8" fill="#60A5FA" />
          <rect x="5.5" y="14.9" width="3.4" height="2.7" rx="0.8" fill="#CBD5E1" />
          <rect x="10.3" y="14.9" width="3.4" height="2.7" rx="0.8" fill="#CBD5E1" />
          <rect x="15.1" y="14.9" width="3.4" height="4.6" rx="0.8" fill="#3B82F6" />
        </>
      );
    case 'steam':
      return (
        <>
          <circle cx="12" cy="12" r="10.5" fill="#1B2838" />
          <circle cx="15.4" cy="8.7" r="3.2" fill="none" stroke="#FFFFFF" strokeWidth="1.7" />
          <circle cx="15.4" cy="8.7" r="1.4" fill="#66C0F4" />
          <path d="m2.3 14.3 5.7 2.4a2.7 2.7 0 0 0 5.1-.8l2.2-3.9" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="9.9" cy="16.1" r="1.6" fill="#1B2838" stroke="#66C0F4" strokeWidth="1.2" />
        </>
      );
    case 'edge':
      return (
        <>
          <defs>
            <linearGradient id="dd-edge-grad" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0C59A4" />
              <stop offset="52%" stopColor="#1B9CE2" />
              <stop offset="100%" stopColor="#3EE1B0" />
            </linearGradient>
          </defs>
          <circle cx="12" cy="12" r="10.2" fill="url(#dd-edge-grad)" />
          <path d="M19.8 11.4c-.3-3.6-3.4-6.3-7.4-6.3-4.3 0-7.7 3.3-7.7 7.4 0 2.5 1.1 4.8 3 6.2-1.1-1.3-1.4-3-.7-4.5.9-1.9 3-2.9 5.1-2.5 2.1.4 3.4 2.1 2.9 3.7-.3 1-1.3 1.7-2.6 1.9 3.8.5 7.7-2 7.4-5.9Z" fill="#0B2D48" fillOpacity="0.28" />
          <circle cx="12.6" cy="14.2" r="3.2" fill="#090C12" />
        </>
      );
    case 'chrome':
      return (
        <>
          <circle cx="12" cy="12" r="10.2" fill="#EA4335" />
          <path d="M12 12h10.2A10.2 10.2 0 0 1 11.1 22.1L12 12Z" fill="#FBBC05" />
          <path d="M12 12 11.1 22.1A10.2 10.2 0 0 1 2.4 8.2L12 12Z" fill="#34A853" />
          <path d="M12 7.4h9.4A10.2 10.2 0 0 0 3.1 7.2L7.4 14.5 12 7.4Z" fill="#EA4335" />
          <circle cx="12" cy="12" r="4.8" fill="#FFFFFF" />
          <circle cx="12" cy="12" r="3.6" fill="#4285F4" />
        </>
      );
    case 'explorer':
      return (
        <>
          <path d="M2.5 6.8a2 2 0 0 1 2-2h4.2l1.8 2h9a2 2 0 0 1 2 2v8.4a2.2 2.2 0 0 1-2.2 2.2H4.7a2.2 2.2 0 0 1-2.2-2.2V6.8Z" fill="#F59E0B" />
          <path d="M2.5 9.2h19v8a2.2 2.2 0 0 1-2.2 2.2H4.7a2.2 2.2 0 0 1-2.2-2.2v-8Z" fill="#FCD34D" />
          <rect x="6.5" y="13.5" width="11" height="2" rx="1" fill="#0284C7" />
        </>
      );
    case 'notepad':
      return (
        <>
          <rect x="4" y="2.5" width="16" height="19" rx="2.6" fill="#E0F2FE" />
          <rect x="4" y="2.5" width="16" height="4.8" rx="2.2" fill="#0284C7" />
          <g stroke="#0369A1" strokeWidth="1.35" strokeLinecap="round" strokeOpacity="0.65">
            <line x1="7.2" y1="10.8" x2="16.8" y2="10.8" />
            <line x1="7.2" y1="14" x2="16.8" y2="14" />
            <line x1="7.2" y1="17.2" x2="13.6" y2="17.2" />
          </g>
        </>
      );
    case 'paint':
      return (
        <>
          <path d="M12 2.4c-5.4 0-9.6 4-9.6 9s3.9 8.7 8.4 8.7c1.6 0 2.5-.9 2.5-2.1 0-.9-.6-1.6-.6-2.4 0-1.2.9-2 2.2-2h2.3c2.4 0 4.4-1.7 4.4-4.2 0-3.9-4.3-7-9.6-7Z" fill="#273244" stroke="#94A3B8" strokeWidth="1.1" />
          <circle cx="8" cy="10" r="1.5" fill="#FB7185" />
          <circle cx="11.5" cy="7.2" r="1.5" fill="#FBBF24" />
          <circle cx="15.7" cy="8.7" r="1.5" fill="#34D399" />
          <circle cx="7.9" cy="14.3" r="1.5" fill="#60A5FA" />
        </>
      );
    case 'taskmgr':
      return (
        <>
          <rect x="2" y="3.5" width="20" height="17" rx="3" fill="#0E1D17" stroke="#22C55E" strokeOpacity="0.6" strokeWidth="1.2" />
          <path d="M4.5 14h3.2l2-5.5 2.7 8.2 2.3-4.7 1.7 2h3.1" stroke="#4ADE80" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case 'settings':
      return (
        <>
          <circle cx="12" cy="12" r="9.5" fill="#1E293B" stroke="#64748B" strokeWidth="1.2" />
          <circle cx="12" cy="12" r="4.6" fill="none" stroke="#93C5FD" strokeWidth="2.1" strokeDasharray="2.3 1.7" />
          <circle cx="12" cy="12" r="2.2" fill="#E2E8F0" />
        </>
      );
  }
}
