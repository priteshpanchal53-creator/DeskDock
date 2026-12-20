import { GlassPanel } from '@shared/components';
import { Icon } from '@shared/icons';
import type { PublicShortcut } from '@shared/types';

export interface AppsScreenProps {
  apps: PublicShortcut[];
  pressedStates: Record<string, boolean>;
  onAction: (actionId: string) => void;
}

export function AppsScreen({ apps, pressedStates, onAction }: AppsScreenProps) {
  const enabledApps = apps.filter((a) => a.enabled);

  if (enabledApps.length === 0) {
    return (
      <GlassPanel
        className="dd-card"
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          gap: 'var(--space-gutter-md)',
        }}
      >
        <div className="dd-icon-box dd-glass-control" style={{ width: 56, height: 56 }}>
          <Icon name="apps" size={28} />
        </div>
        <h2 className="dd-headline-md">No Apps Added Yet</h2>
        <p className="dd-body-md dd-muted" style={{ maxWidth: 420 }}>
          Open the PC Control Panel → Apps to add desktop apps you want to launch from your phone.
        </p>
      </GlassPanel>
    );
  }

  return (
    <div className="dd-shortcuts-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
      {enabledApps.map((app) => {
        const pressed = Boolean(pressedStates[app.id]);
        return (
          <button
            key={app.id}
            type="button"
            className={`dd-shortcut-tile ${pressed ? 'dd-glass-tile-pressed' : 'dd-glass-tile'}`}
            onClick={() => onAction(app.id)}
          >
            <span style={pressed ? { color: 'var(--color-accent)', display: 'inline-flex' } : { display: 'inline-flex' }}>
              <Icon name={app.icon} size={30} />
            </span>
            <span className="dd-title-md dd-truncate" style={{ maxWidth: '100%' }}>
              {app.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
