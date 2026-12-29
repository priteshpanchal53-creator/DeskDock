import { BrandLogo, GlassPanel, triggerTileFeedback } from '@shared/components';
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
        <div className="dd-tile-pedestal" style={{ width: 64, height: 64, color: 'var(--color-accent)' }}>
          <Icon name="apps" size={30} />
        </div>
        <h2 className="dd-headline-md">No Apps Added Yet</h2>
        <p className="dd-body-md dd-muted" style={{ maxWidth: 420 }}>
          Open the PC Control Panel → Apps to add desktop apps you want to launch from your phone.
        </p>
      </GlassPanel>
    );
  }

  return (
    <div className="dd-shortcuts-grid dd-apps-scroll" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
      {enabledApps.map((app) => {
        const pressed = Boolean(pressedStates[app.id]);
        return (
          <button
            key={app.id}
            type="button"
            className={`dd-shortcut-tile dd-tile-haptic ${pressed ? 'dd-glass-tile-pressed' : 'dd-glass-tile'}`}
            onPointerDown={(e) => triggerTileFeedback(e)}
            onClick={() => onAction(app.id)}
          >
            <span className="dd-tile-pedestal" style={{ color: pressed ? 'var(--color-accent)' : 'var(--color-on-surface)' }}>
              <BrandLogo id={app.id} label={app.label} fallbackIcon={app.icon} size={32} />
            </span>
            <span className="dd-title-md dd-truncate" style={{ maxWidth: '100%', fontWeight: 600 }}>
              {app.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
