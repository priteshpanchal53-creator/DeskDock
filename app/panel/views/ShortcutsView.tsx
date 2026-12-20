import { useState } from 'react';
import { GlassModal, GlassPanel, GlassSelect } from '@shared/components';
import { Icon } from '@shared/icons';
import type { IconName, ShortcutType } from '@shared/types';

export interface AdminShortcut {
  id: string;
  label: string;
  icon: string;
  type: ShortcutType;
  enabled: boolean;
  toggle?: boolean;
  keys?: string[];
  command?: string;
  url?: string;
}

export interface ShortcutsViewProps {
  shortcuts: AdminShortcut[];
  onSaveShortcut: (shortcut: AdminShortcut) => Promise<void>;
  onDeleteShortcut: (id: string) => Promise<void>;
}

const ICON_CHOICES: IconName[] = ['scissors', 'lock', 'play_pause', 'folder', 'terminal'];

export function ShortcutsView({ shortcuts, onSaveShortcut, onDeleteShortcut }: ShortcutsViewProps) {
  const [label, setLabel] = useState('');
  const [icon, setIcon] = useState<IconName>('scissors');
  const [type, setType] = useState<ShortcutType>('hotkey');
  const [combo, setCombo] = useState('Win + Shift + S');
  const [saving, setSaving] = useState(false);

  const handleToggleEnabled = async (sc: AdminShortcut) => {
    await onSaveShortcut({ ...sc, enabled: !sc.enabled });
  };

  const handleCreate = async () => {
    const cleanLabel = label.trim();
    if (!cleanLabel) return;
    setSaving(true);
    try {
      const id = cleanLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `sc_${Date.now()}`;
      const entry: AdminShortcut = {
        id,
        label: cleanLabel,
        icon,
        type,
        enabled: true,
        toggle: false,
      };
      if (type === 'hotkey') {
        entry.keys = combo.split('+').map((s) => s.trim().toLowerCase()).filter(Boolean);
      } else if (type === 'open_url') {
        entry.url = combo.trim();
      } else {
        entry.command = combo.trim();
      }
      await onSaveShortcut(entry);
      setLabel('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ flex: 1, display: 'flex', gap: 'var(--space-gutter-lg)', minHeight: 0 }}>
      <GlassPanel className="dd-card-compact" style={{ flex: 1, minWidth: 0, overflowY: 'auto' }}>
        <div className="dd-card-header">
          <h1 className="dd-headline-lg">Shortcuts &amp; Actions</h1>
          <span className="dd-label-sm dd-muted">{shortcuts.length} CONFIGURED</span>
        </div>

        <div>
          {shortcuts.map((sc) => {
            const trigger = sc.keys?.join(' + ') || sc.command || sc.url || 'Allowlisted action';
            return (
              <div key={sc.id} className="dd-shortcut-row">
                <div className="dd-row-md">
                  <div className="dd-icon-box dd-glass-input">
                    <Icon name={sc.icon} size={20} />
                  </div>
                  <div className="dd-stack-xs">
                    <span className="dd-title-md">{sc.label}</span>
                    <span className="dd-body-md dd-muted">{trigger}</span>
                  </div>
                </div>
                <div className="dd-row-md">
                  <span className="dd-glass-control dd-badge-pill dd-label-sm dd-muted">{sc.type}</span>
                  <input
                    type="checkbox"
                    checked={sc.enabled}
                    aria-label={`Enable ${sc.label}`}
                    onChange={() => void handleToggleEnabled(sc)}
                    className="dd-checkbox"
                  />
                  <button
                    type="button"
                    aria-label={`Delete ${sc.label}`}
                    className="dd-glass-danger-button dd-compact-btn"
                    style={{ height: 34, padding: '0 10px' }}
                    onClick={() => void onDeleteShortcut(sc.id)}
                  >
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </GlassPanel>

      <GlassModal className="dd-card-compact" style={{ width: 'var(--panel-modal-width)', flexShrink: 0, height: 'fit-content' }}>
        <div className="dd-card-header">
          <h2 className="dd-headline-md">New Shortcut</h2>
          <span className="dd-label-sm dd-accent">ALLOWLIST</span>
        </div>

        <label className="dd-stack-xs">
          <span className="dd-label-sm dd-muted">NAME</span>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Snipping Tool"
            className="dd-glass-input dd-field-input"
          />
        </label>

        <div className="dd-stack-xs">
          <span className="dd-label-sm dd-muted">ICON PICKER</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8 }}>
            {ICON_CHOICES.map((ic) => (
              <button
                key={ic}
                type="button"
                onClick={() => setIcon(ic)}
                className={icon === ic ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
                style={{ padding: 0, color: icon === ic ? 'var(--color-accent)' : 'var(--color-on-surface-muted)' }}
              >
                <Icon name={ic} size={18} />
              </button>
            ))}
          </div>
        </div>

        <div className="dd-stack-xs">
          <span className="dd-label-sm dd-muted">ACTION TYPE</span>
          <GlassSelect
            ariaLabel="Action type"
            value={type}
            onChange={(val) => setType(val as ShortcutType)}
            style={{ width: '100%' }}
            options={[
              { value: 'hotkey', label: 'Hotkey combo' },
              { value: 'system', label: 'System command' },
              { value: 'open_url', label: 'Open URL' },
              { value: 'macro', label: 'Macro (runs with user rights)' },
            ]}
          />
        </div>

        <label className="dd-stack-xs">
          <span className="dd-label-sm dd-muted">
            {type === 'hotkey' ? 'KEY COMBO' : type === 'open_url' ? 'LOCAL URL' : 'ACTION TARGET'}
          </span>
          <input
            type="text"
            value={combo}
            onChange={(e) => setCombo(e.target.value)}
            className="dd-glass-input dd-field-input"
          />
        </label>

        {type === 'macro' && (
          <p className="dd-body-md" style={{ color: 'var(--color-accent-amber)' }}>
            Macros execute with your Windows user permissions. Phone sends ID only.
          </p>
        )}

        <button
          type="button"
          disabled={saving || !label.trim()}
          onClick={() => void handleCreate()}
          className="dd-glass-accent-button dd-compact-btn"
          style={{ width: '100%' }}
        >
          <span className="dd-label-lg">Save shortcut</span>
        </button>
      </GlassModal>
    </div>
  );
}
