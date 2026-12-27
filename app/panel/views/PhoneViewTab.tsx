import { useState } from 'react';
import { GlassPanel } from '@shared/components';
import { Icon } from '@shared/icons';

/**
 * Built-in Phone View tab inside DeskDock Studio.
 * Embeds the real live Phone Companion (`/`) via same-origin iframe so it opens
 * directly inside the desktop software without relying on blocked `target="_blank"` popups.
 */
export function PhoneViewTab() {
  const [frameMode, setFrameMode] = useState<'phone' | 'full'>('phone');
  const [reloadKey, setReloadKey] = useState(0);

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 14, width: '100%' }}>
      <GlassPanel
        style={{
          padding: '12px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexShrink: 0,
        }}
      >
        <div className="dd-row-sm" style={{ minWidth: 0 }}>
          <span style={{ color: 'var(--color-accent)', display: 'inline-flex' }}>
            <Icon name="phone" size={18} />
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
            <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.01em' }}>Phone View</span>
            <span style={{ fontSize: 11.5, color: 'var(--color-on-surface-muted)' }}>
              Interactive companion display running live inside DeskDock Studio
            </span>
          </div>
        </div>

        <div className="dd-row-xs" style={{ flexShrink: 0 }}>
          <button
            type="button"
            className={frameMode === 'phone' ? 'dd-glass-accent-button dd-compact-btn' : 'dd-studio-subtle-btn'}
            style={{ height: 34, padding: '0 13px', borderRadius: 10 }}
            onClick={() => setFrameMode('phone')}
          >
            <span className="dd-label-sm">Phone Frame</span>
          </button>
          <button
            type="button"
            className={frameMode === 'full' ? 'dd-glass-accent-button dd-compact-btn' : 'dd-studio-subtle-btn'}
            style={{ height: 34, padding: '0 13px', borderRadius: 10 }}
            onClick={() => setFrameMode('full')}
          >
            <span className="dd-label-sm">Full View</span>
          </button>
          <button
            type="button"
            className="dd-studio-subtle-btn"
            style={{ height: 34, padding: '0 13px', borderRadius: 10 }}
            onClick={() => setReloadKey((k) => k + 1)}
          >
            <span className="dd-label-sm">Reload</span>
          </button>
        </div>
      </GlassPanel>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {frameMode === 'phone' ? (
          <div
            style={{
              width: 'min(100%, 1060px)',
              maxHeight: '100%',
              aspectRatio: '16 / 9',
              padding: 12,
              borderRadius: 34,
              background: 'linear-gradient(155deg, rgba(255,255,255,0.16) 0%, rgba(16,18,24,0.96) 28%, rgba(8,9,12,0.98) 100%)',
              border: '1px solid rgba(255,255,255,0.18)',
              boxShadow: '0 28px 70px -18px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255,255,255,0.22)',
              display: 'flex',
            }}
          >
            <iframe
              key={reloadKey}
              src="/"
              title="DeskDock Phone View"
              allow="clipboard-read; clipboard-write"
              style={{
                width: '100%',
                height: '100%',
                border: 'none',
                borderRadius: 24,
                backgroundColor: '#0A0D12',
              }}
            />
          </div>
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: 20,
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,0.12)',
              boxShadow: '0 20px 50px -16px rgba(0, 0, 0, 0.72)',
            }}
          >
            <iframe
              key={reloadKey}
              src="/"
              title="DeskDock Phone View"
              allow="clipboard-read; clipboard-write"
              style={{
                width: '100%',
                height: '100%',
                border: 'none',
                backgroundColor: '#0A0D12',
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
