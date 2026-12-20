import { useState } from 'react';
import { GlassModal, GlassPanel } from '@shared/components';
import { Icon } from '@shared/icons';
import type { IconName } from '@shared/types';
import type { AdminShortcut } from './ShortcutsView';

export interface AppsViewProps {
  apps: AdminShortcut[];
  onSaveApp: (app: AdminShortcut) => Promise<void>;
  onDeleteApp: (id: string) => Promise<void>;
}

const APP_ICON_CHOICES: IconName[] = ['apps', 'terminal', 'folder', 'monitor', 'settings', 'bolt', 'link'];

const QUICK_APPS: { label: string; command: string; icon: IconName }[] = [
  { label: 'Notepad', command: 'notepad.exe', icon: 'file' },
  { label: 'Calculator', command: 'calc.exe', icon: 'apps' },
  { label: 'VS Code', command: 'code', icon: 'terminal' },
  { label: 'Cmd', command: 'cmd.exe', icon: 'terminal' },
  { label: 'Paint', command: 'mspaint.exe', icon: 'palette' },
];

export function AppsView({ apps, onSaveApp, onDeleteApp }: AppsViewProps) {
  const [label, setLabel] = useState('');
  const [command, setCommand] = useState('');
  const [icon, setIcon] = useState<IconName>('apps');
  const [saving, setSaving] = useState(false);

  const handleToggleEnabled = async (app: AdminShortcut) => {
    await onSaveApp({ ...app, enabled: !app.enabled });
  };

  const handleCreate = async () => {
    const cleanLabel = label.trim();
    const cleanCmd = command.trim();
    if (!cleanLabel || !cleanCmd) return;
    setSaving(true);
    try {
      const slug = cleanLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `${Date.now()}`;
      const id = `app_${slug}`;
      await onSaveApp({
        id,
        label: cleanLabel,
        icon,
        type: 'app',
        enabled: true,
        toggle: false,
        command: cleanCmd,
      });
      setLabel('');
      setCommand('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ flex: 1, display: 'flex', gap: 'var(--space-gutter-lg)', minHeight: 0 }}>
      <GlassPanel className="dd-card-compact" style={{ flex: 1, minWidth: 0, overflowY: 'auto' }}>
        <div className="dd-card-header">
          <h1 className="dd-headline-lg">PC Apps</h1>
          <span className="dd-label-sm dd-muted">{apps.length} CONFIGURED</span>
        </div>

        {apps.length === 0 ? (
          <p className="dd-body-md dd-muted" style={{ padding: 'var(--space-gutter-md) 0' }}>
            No apps added yet. Use the form on the right to add apps you want to launch from your phone&apos;s Apps tab.
          </p>
        ) : (
          <div>
            {apps.map((app) => (
              <div key={app.id} className="dd-shortcut-row">
                <div className="dd-row-md">
                  <div className="dd-icon-box dd-glass-input">
                    <Icon name={app.icon} size={20} />
                  </div>
                  <div className="dd-stack-xs">
                    <span className="dd-title-md">{app.label}</span>
                    <span className="dd-body-md dd-muted">{app.command || 'Allowlisted app'}</span>
                  </div>
                </div>
                <div className="dd-row-md">
                  <span className="dd-glass-control dd-badge-pill dd-label-sm dd-muted">app</span>
                  <input
                    type="checkbox"
                    checked={app.enabled}
                    aria-label={`Enable ${app.label}`}
                    onChange={() => void handleToggleEnabled(app)}
                    className="dd-checkbox"
                  />
                  <button
                    type="button"
                    aria-label={`Delete ${app.label}`}
                    className="dd-glass-danger-button dd-compact-btn"
                    style={{ height: 34, padding: '0 10px' }}
                    onClick={() => void onDeleteApp(app.id)}
                  >
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassPanel>

      <GlassModal className="dd-card-compact" style={{ width: 'var(--panel-modal-width)', flexShrink: 0, height: 'fit-content' }}>
        <div className="dd-card-header">
          <h2 className="dd-headline-md">Add App</h2>
          <span className="dd-label-sm dd-accent">ALLOWLIST</span>
        </div>

        <div className="dd-stack-xs">
          <span className="dd-label-sm dd-muted">QUICK FILL</span>
          <div className="dd-row-sm" style={{ flexWrap: 'wrap' }}>
            {QUICK_APPS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="dd-glass-control dd-badge-pill dd-label-sm"
                onClick={() => {
                  setLabel(preset.label);
                  setCommand(preset.command);
                  setIcon(preset.icon);
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <label className="dd-stack-xs">
          <span className="dd-label-sm dd-muted">APP NAME</span>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. VS Code"
            className="dd-glass-input dd-compact-input"
          />
        </label>

        <label className="dd-stack-xs">
          <span className="dd-label-sm dd-muted">EXE PATH, COMMAND, OR URI</span>
          <input
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="e.g. notepad.exe or C:\...\app.exe"
            className="dd-glass-input dd-compact-input"
          />
        </label>

        <div className="dd-stack-xs">
          <span className="dd-label-sm dd-muted">ICON</span>
          <div className="dd-row-sm" style={{ flexWrap: 'wrap' }}>
            {APP_ICON_CHOICES.map((ic) => (
              <button
                key={ic}
                type="button"
                aria-label={`Select ${ic} icon`}
                className={`dd-icon-box ${icon === ic ? 'dd-glass-pill-active' : 'dd-glass-control'}`}
                onClick={() => setIcon(ic)}
              >
                <Icon name={ic} size={18} />
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={saving || !label.trim() || !command.trim()}
          className="dd-glass-accent-button dd-compact-btn"
          onClick={() => void handleCreate()}
        >
          <span className="dd-label-lg">{saving ? 'Adding...' : 'Add App'}</span>
        </button>
      </GlassModal>
    </div>
  );
}
