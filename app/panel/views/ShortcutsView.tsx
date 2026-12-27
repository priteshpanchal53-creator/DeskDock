import { useState, type MouseEvent } from 'react';
import {
  AnimatedList,
  AnimatedLockIcon,
  AnimatedMicToggleIcon,
  AnimatedVolumeToggleIcon,
  BorderGlowCard,
  ExpandableCardModal,
  GlassPanel,
  GlassSelect,
  RollingDigits,
  TextReveal,
  ToggleSwitch,
  UndoToast,
  type ExpandableCardItem,
} from '@shared/components';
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
  searchQuery?: string;
}

const ICON_CHOICES: IconName[] = ['scissors', 'lock', 'play_pause', 'folder', 'terminal'];

const QUICK_SHORTCUTS: { label: string; icon: IconName; type: ShortcutType; combo: string }[] = [
  { label: 'Snipping Tool', icon: 'scissors', type: 'hotkey', combo: 'Win + Shift + S' },
  { label: 'Show Desktop', icon: 'monitor', type: 'hotkey', combo: 'Win + D' },
  { label: 'Lock PC', icon: 'lock', type: 'hotkey', combo: 'Win + L' },
  { label: 'File Explorer', icon: 'folder', type: 'hotkey', combo: 'Win + E' },
  { label: 'Emoji Picker', icon: 'sparkles', type: 'hotkey', combo: 'Win + .' },
  { label: 'Switch Window', icon: 'grid', type: 'hotkey', combo: 'Alt + Tab' },
];

const SHORTCUTS_ORDER_KEY = 'deskdock_shortcuts_order_v1';

function applyOrder<T extends { id: string }>(items: T[], orderIds: string[]): T[] {
  if (orderIds.length === 0) return items;
  const pos = new Map(orderIds.map((id, idx) => [id, idx]));
  return [...items].sort((a, b) => (pos.get(a.id) ?? 9999) - (pos.get(b.id) ?? 9999));
}

export function ShortcutsView({ shortcuts, onSaveShortcut, onDeleteShortcut, searchQuery = '' }: ShortcutsViewProps) {
  const [label, setLabel] = useState('');
  const [icon, setIcon] = useState<IconName>('scissors');
  const [type, setType] = useState<ShortcutType>('hotkey');
  const [combo, setCombo] = useState('Win + Shift + S');
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState<ExpandableCardItem | null>(null);
  const [deletedShortcut, setDeletedShortcut] = useState<AdminShortcut | null>(null);
  const [showPresets, setShowPresets] = useState(false);
  const [orderIds, setOrderIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(SHORTCUTS_ORDER_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const reorderShortcuts = (fromIdx: number, toIdx: number) => {
    const ordered = applyOrder(shortcuts, orderIds).map((s) => s.id);
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= ordered.length || toIdx >= ordered.length) return;
    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, moved);
    setOrderIds(ordered);
    try {
      window.localStorage.setItem(SHORTCUTS_ORDER_KEY, JSON.stringify(ordered));
    } catch {
      // ignore storage errors
    }
  };

  const handleDeleteWithUndo = async (sc: AdminShortcut) => {
    setDeletedShortcut(sc);
    await onDeleteShortcut(sc.id);
  };

  const openShortcutDetails = (sc: AdminShortcut, e: MouseEvent<HTMLElement>) => {
    const trigger = sc.keys?.join(' + ') || sc.command || sc.url || 'Allowlisted action';
    setExpanded({
      id: sc.id,
      title: sc.label,
      subtitle: sc.enabled ? 'Visible in phone Shortcuts grid' : 'Hidden / disabled',
      badge: sc.type.toUpperCase(),
      originRect: e.currentTarget.getBoundingClientRect(),
      hero: (
        <div className="dd-row-md" style={{ alignItems: 'center' }}>
          <div className="dd-tile-pedestal" style={{ width: 62, height: 62, color: 'var(--color-accent)' }}>
            <Icon name={sc.icon} size={30} />
          </div>
          <div className="dd-stack-xs">
            <span className="dd-label-sm dd-muted">TRIGGER</span>
            <span className="dd-title-md">{trigger}</span>
          </div>
        </div>
      ),
      content: (
        <p style={{ margin: 0 }}>
          Triggered with one tap from your phone via action ID <code>{sc.id}</code>. No raw command strings are sent over Wi-Fi or USB.
        </p>
      ),
      ctaLabel: sc.enabled ? 'Disable' : 'Enable',
      onCta: () => void handleToggleEnabled(sc),
      dangerLabel: 'Delete',
      onDanger: () => void onDeleteShortcut(sc.id),
    });
  };

  const q = searchQuery.trim().toLowerCase();
  const orderedShortcuts = applyOrder(shortcuts, orderIds);
  const visibleShortcuts = q
    ? orderedShortcuts.filter((s) => `${s.label} ${s.type} ${s.command ?? ''} ${s.url ?? ''} ${(s.keys ?? []).join(' ')}`.toLowerCase().includes(q))
    : orderedShortcuts;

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
    <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 390px', gap: 20, minHeight: 0, height: '100%', alignItems: 'stretch', width: '100%' }}>
      <GlassPanel style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0, height: '100%', minHeight: 0, overflow: 'hidden' }}>
        <div className="dd-card-header">
          <div className="dd-stack-xs">
            <h1 className="dd-headline-lg">
              <TextReveal text="Shortcuts & Actions" />
            </h1>
            <p className="dd-body-md dd-muted">Allowlisted PC actions triggered with one tap from your phone.</p>
          </div>
          <span className="dd-studio-count-badge dd-tabular-nums">
            <RollingDigits value={visibleShortcuts.length} />
          </span>
        </div>

        {visibleShortcuts.length === 0 ? (
          <div className="dd-empty-state">
            <Icon name="bolt" size={22} />
            <span className="dd-body-md dd-muted">
              {q ? `No shortcuts matching "${searchQuery}"` : 'No shortcuts yet'}
            </span>
          </div>
        ) : (
          <AnimatedList
            items={visibleShortcuts.map((sc) => ({
              id: sc.id,
              icon: (
                <div
                  className="dd-icon-box"
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 11,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.10)',
                    color: sc.enabled ? 'var(--color-accent)' : 'var(--color-on-surface-subtle)',
                  }}
                >
                  {sc.id === 'volume_mute' || sc.id === 'discord_deafen' ? (
                    <AnimatedVolumeToggleIcon muted={!sc.enabled} size={17} />
                  ) : sc.id === 'discord_mute' ? (
                    <AnimatedMicToggleIcon muted={!sc.enabled} size={17} />
                  ) : sc.id === 'lock_pc' ? (
                    <AnimatedLockIcon locked={sc.enabled} size={17} />
                  ) : (
                    <Icon name={sc.icon} size={17} />
                  )}
                </div>
              ),
              title: sc.label,
              trailing: (
                <>
                  <ToggleSwitch
                    checked={sc.enabled}
                    ariaLabel={`Enable ${sc.label}`}
                    onChange={() => void handleToggleEnabled(sc)}
                  />
                  <button
                    type="button"
                    aria-label={`Delete ${sc.label}`}
                    className="dd-studio-icon-btn is-danger"
                    onClick={() => void handleDeleteWithUndo(sc)}
                  >
                    <Icon name="trash" size={14} />
                  </button>
                </>
              ),
            }))}
            onReorder={!q ? reorderShortcuts : undefined}
            onItemSelect={(_, idx, e) => openShortcutDetails(visibleShortcuts[idx], e)}
          />
        )}
      </GlassPanel>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minHeight: 0, height: '100%' }}>
        <BorderGlowCard active>
        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="dd-card-header">
            <h2 className="dd-headline-md" style={{ fontSize: 18 }}>New Shortcut</h2>
            <button
              type="button"
              className="dd-studio-subtle-btn"
              style={{ height: 28, padding: '0 10px', borderRadius: 8, fontSize: 11.5, fontWeight: 600 }}
              onClick={() => setShowPresets((v) => !v)}
            >
              {showPresets ? 'Hide presets' : '+ Preset'}
            </button>
          </div>

          {showPresets && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              {QUICK_SHORTCUTS.map((qItem) => (
                <button
                  key={qItem.label}
                  type="button"
                  className="dd-studio-subtle-btn"
                  style={{ height: 34, padding: '0 10px', borderRadius: 9, justifyContent: 'flex-start', gap: 8, minWidth: 0 }}
                  onClick={() => {
                    setLabel(qItem.label);
                    setIcon(qItem.icon);
                    setType(qItem.type);
                    setCombo(qItem.combo);
                    setShowPresets(false);
                  }}
                >
                  <span style={{ color: 'var(--color-accent)', display: 'inline-flex', flexShrink: 0 }}>
                    <Icon name={qItem.icon} size={13} />
                  </span>
                  <span style={{ fontSize: 11.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {qItem.label}
                  </span>
                </button>
              ))}
            </div>
          )}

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
            <span className="dd-label-sm dd-muted">ICON</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8 }}>
              {ICON_CHOICES.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  className={icon === ic ? 'dd-glass-accent-button dd-compact-btn' : 'dd-studio-subtle-btn'}
                  style={{ padding: 0, height: 38, borderRadius: 10 }}
                >
                  <Icon name={ic} size={17} />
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
            <p className="dd-body-md" style={{ color: 'var(--color-accent-amber)', fontSize: 12 }}>
              Macros run with your Windows user rights. Phone sends ID only.
            </p>
          )}

          <button
            type="button"
            disabled={saving || !label.trim()}
            onClick={() => void handleCreate()}
            className="dd-glass-accent-button dd-compact-btn"
            style={{ width: '100%', height: 42, borderRadius: 12 }}
          >
            <span className="dd-label-lg">Save Shortcut</span>
          </button>
        </div>
      </BorderGlowCard>
      </div>
      <ExpandableCardModal item={expanded} onClose={() => setExpanded(null)} />
      <UndoToast
        message={deletedShortcut ? `Deleted "${deletedShortcut.label}"` : null}
        onUndo={() => {
          if (!deletedShortcut) return;
          const sc = deletedShortcut;
          setDeletedShortcut(null);
          void onSaveShortcut(sc);
        }}
        onDismiss={() => setDeletedShortcut(null)}
      />
    </div>
  );
}
