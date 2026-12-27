import { useState, type MouseEvent } from 'react';
import { AnimatedList, BorderGlowCard, BrandLogo, ExpandableCardModal, GlassPanel, RollingDigits, TextReveal, ToggleSwitch, UndoToast, type ExpandableCardItem } from '@shared/components';
import { Icon } from '@shared/icons';
import type { IconName } from '@shared/types';
import type { AdminShortcut } from './ShortcutsView';

export interface AppsViewProps {
  apps: AdminShortcut[];
  onSaveApp: (app: AdminShortcut) => Promise<void>;
  onDeleteApp: (id: string) => Promise<void>;
  searchQuery?: string;
}

const APP_ICON_CHOICES: IconName[] = ['apps', 'terminal', 'folder', 'monitor', 'settings', 'bolt', 'link'];

const QUICK_APPS: { label: string; command: string; icon: IconName }[] = [
  { label: 'Discord', command: 'discord:', icon: 'mic' },
  { label: 'Spotify', command: 'spotify:', icon: 'music' },
  { label: 'Calculator', command: 'calc.exe', icon: 'apps' },
  { label: 'VS Code', command: 'code', icon: 'terminal' },
  { label: 'Terminal', command: 'wt.exe', icon: 'terminal' },
  { label: 'Claude', command: 'claude', icon: 'sparkles' },
  { label: 'ChatGPT', command: 'chatgpt', icon: 'sparkles' },
  { label: 'Antigravity', command: 'antigravity', icon: 'bolt' },
  { label: 'Steam', command: 'steam:', icon: 'apps' },
  { label: 'Edge', command: 'msedge.exe', icon: 'globe' },
  { label: 'Chrome', command: 'chrome.exe', icon: 'globe' },
  { label: 'File Explorer', command: 'explorer.exe', icon: 'folder' },
  { label: 'Notepad', command: 'notepad.exe', icon: 'file' },
  { label: 'Paint', command: 'mspaint.exe', icon: 'palette' },
  { label: 'Task Manager', command: 'taskmgr.exe', icon: 'monitor' },
  { label: 'Settings', command: 'ms-settings:', icon: 'settings' },
];

const APPS_ORDER_KEY = 'deskdock_apps_order_v1';

function applyOrder<T extends { id: string }>(items: T[], orderIds: string[]): T[] {
  if (orderIds.length === 0) return items;
  const pos = new Map(orderIds.map((id, idx) => [id, idx]));
  return [...items].sort((a, b) => (pos.get(a.id) ?? 9999) - (pos.get(b.id) ?? 9999));
}

export function AppsView({ apps, onSaveApp, onDeleteApp, searchQuery = '' }: AppsViewProps) {
  const [label, setLabel] = useState('');
  const [command, setCommand] = useState('');
  const [icon, setIcon] = useState<IconName>('apps');
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState<ExpandableCardItem | null>(null);
  const [deletedApp, setDeletedApp] = useState<AdminShortcut | null>(null);
  const [orderIds, setOrderIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(APPS_ORDER_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const reorderApps = (fromIdx: number, toIdx: number) => {
    const ordered = applyOrder(apps, orderIds).map((a) => a.id);
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= ordered.length || toIdx >= ordered.length) return;
    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, moved);
    setOrderIds(ordered);
    try {
      window.localStorage.setItem(APPS_ORDER_KEY, JSON.stringify(ordered));
    } catch {
      // ignore storage errors
    }
  };

  const handleDeleteWithUndo = async (app: AdminShortcut) => {
    setDeletedApp(app);
    await onDeleteApp(app.id);
  };

  const openAppDetails = (app: AdminShortcut, e: MouseEvent<HTMLElement>) => {
    setExpanded({
      id: app.id,
      title: app.label,
      subtitle: app.enabled ? 'Enabled on phone Apps launcher' : 'Disabled',
      badge: 'ALLOWLIST',
      originRect: e.currentTarget.getBoundingClientRect(),
      hero: (
        <div className="dd-row-md" style={{ alignItems: 'center' }}>
          <div className="dd-tile-pedestal" style={{ width: 62, height: 62, color: 'var(--color-accent)' }}>
            <BrandLogo id={app.id} label={app.label} fallbackIcon={app.icon} size={34} />
          </div>
          <div className="dd-stack-xs">
            <span className="dd-label-sm dd-muted">LAUNCH ID</span>
            <span className="dd-title-md">{app.id}</span>
          </div>
        </div>
      ),
      content: (
        <>
          <p style={{ margin: 0, wordBreak: 'break-all' }}>
            <strong>Target:</strong> {app.command || 'Allowlisted app'}
          </p>
          <p style={{ margin: 0 }}>
            Your phone sends only the action ID over pinned TLS — raw executables or paths never cross the network.
          </p>
        </>
      ),
      ctaLabel: app.enabled ? 'Disable' : 'Enable',
      onCta: () => void handleToggleEnabled(app),
      dangerLabel: 'Remove',
      onDanger: () => void onDeleteApp(app.id),
    });
  };

  const q = searchQuery.trim().toLowerCase();
  const orderedApps = applyOrder(apps, orderIds);
  const visibleApps = q
    ? orderedApps.filter((a) => `${a.label} ${a.command ?? ''}`.toLowerCase().includes(q))
    : orderedApps;
  const unaddedPresets = QUICK_APPS.filter((p) => {
    const slug = p.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    return !apps.some((a) => a.id === `app_${slug}`);
  });
  const visiblePresets = q
    ? unaddedPresets.filter((p) => `${p.label} ${p.command}`.toLowerCase().includes(q))
    : unaddedPresets;

  const handleToggleEnabled = async (app: AdminShortcut) => {
    await onSaveApp({ ...app, enabled: !app.enabled });
  };

  const savePreset = async (preset: { label: string; command: string; icon: IconName }) => {
    setSaving(true);
    try {
      const slug = preset.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `${Date.now()}`;
      await onSaveApp({
        id: `app_${slug}`,
        label: preset.label,
        icon: preset.icon,
        type: 'app',
        enabled: true,
        toggle: false,
        command: preset.command,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = async () => {
    const cleanLabel = label.trim();
    const cleanCmd = command.trim();
    if (!cleanLabel || !cleanCmd) return;
    setSaving(true);
    try {
      const slug = cleanLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `${Date.now()}`;
      await onSaveApp({
        id: `app_${slug}`,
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
    <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 420px', gap: 20, minHeight: 0, height: '100%', alignItems: 'stretch', width: '100%' }}>
      <GlassPanel style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0, height: '100%', minHeight: 0, overflow: 'hidden' }}>
        <div className="dd-card-header">
          <div className="dd-stack-xs">
            <h1 className="dd-headline-lg">
              <TextReveal text="PC Apps" />
            </h1>
            <p className="dd-body-md dd-muted">Launch desktop apps and web tools directly from your phone.</p>
          </div>
          <span className="dd-studio-count-badge dd-tabular-nums">
            <RollingDigits value={visibleApps.length} />
          </span>
        </div>

        {visibleApps.length === 0 ? (
          <div className="dd-empty-state">
            <Icon name="apps" size={22} />
            <span className="dd-body-md dd-muted">
              {q ? `No apps matching "${searchQuery}"` : 'No apps added yet'}
            </span>
          </div>
        ) : (
          <AnimatedList
            items={visibleApps.map((app) => ({
              id: app.id,
              icon: (
                <div
                  className="dd-icon-box"
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 11,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.10)',
                    color: app.enabled ? 'var(--color-accent)' : 'var(--color-on-surface-subtle)',
                  }}
                >
                  <BrandLogo id={app.id} label={app.label} fallbackIcon={app.icon} size={22} />
                </div>
              ),
              title: app.label,
              trailing: (
                <>
                  <ToggleSwitch
                    checked={app.enabled}
                    ariaLabel={`Enable ${app.label}`}
                    onChange={() => void handleToggleEnabled(app)}
                  />
                  <button
                    type="button"
                    aria-label={`Delete ${app.label}`}
                    className="dd-studio-icon-btn is-danger"
                    onClick={() => void handleDeleteWithUndo(app)}
                  >
                    <Icon name="trash" size={14} />
                  </button>
                </>
              ),
            }))}
            onReorder={!q ? reorderApps : undefined}
            onItemSelect={(_, idx, e) => openAppDetails(visibleApps[idx], e)}
          />
        )}
      </GlassPanel>

      <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
        <BorderGlowCard active style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: 24, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 18, minHeight: 0 }}>
          <div className="dd-card-header">
            <h2 className="dd-headline-md" style={{ fontSize: 18 }}>Add App</h2>
          </div>

          <div className="dd-stack-xs" style={{ flex: 1, minHeight: 0, gap: 10 }}>
            <span className="dd-label-sm dd-muted">Quick Add</span>
            {visiblePresets.length === 0 ? (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-on-surface-subtle)', fontSize: 12.5 }}>
                All presets added
              </div>
            ) : (
              <div
                style={{
                  flex: 1,
                  minHeight: 160,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gridAutoRows: 'minmax(40px, max-content)',
                  gap: 8,
                  overflowY: 'auto',
                  paddingRight: 4,
                  alignContent: 'start',
                }}
              >
                {visiblePresets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={saving}
                    className="dd-studio-subtle-btn"
                    style={{
                      height: 40,
                      padding: '0 12px',
                      justifyContent: 'space-between',
                      borderRadius: 10,
                      width: '100%',
                      minWidth: 0,
                    }}
                    onClick={() => void savePreset(preset)}
                  >
                    <span className="dd-row-xs" style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <BrandLogo id={preset.label} label={preset.label} fallbackIcon={preset.icon} size={18} />
                      <span style={{ fontSize: 11.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {preset.label}
                      </span>
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-accent)', flexShrink: 0 }}>+</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <label className="dd-stack-xs">
            <span className="dd-label-sm dd-muted">APP NAME</span>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. VS Code"
              className="dd-glass-input dd-field-input"
            />
          </label>

          <label className="dd-stack-xs">
            <span className="dd-label-sm dd-muted">EXE PATH, COMMAND, OR URI</span>
            <input
              type="text"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="e.g. notepad.exe or C:\...\app.exe"
              className="dd-glass-input dd-field-input"
            />
          </label>

          <div className="dd-stack-xs">
            <span className="dd-label-sm dd-muted">ICON</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
              {APP_ICON_CHOICES.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  aria-label={`Select ${ic} icon`}
                  className={icon === ic ? 'dd-glass-accent-button dd-compact-btn' : 'dd-studio-subtle-btn'}
                  style={{ width: '100%', height: 36, padding: 0, borderRadius: 9 }}
                  onClick={() => setIcon(ic)}
                >
                  <Icon name={ic} size={16} />
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={saving || !label.trim() || !command.trim()}
            className="dd-glass-accent-button dd-compact-btn"
            style={{ width: '100%', height: 42, borderRadius: 12 }}
            onClick={() => void handleCreate()}
          >
            <span className="dd-label-lg">{saving ? 'Adding...' : 'Add App'}</span>
          </button>
        </div>
      </BorderGlowCard>
      </div>
      <ExpandableCardModal item={expanded} onClose={() => setExpanded(null)} />
      <UndoToast
        message={deletedApp ? `Removed "${deletedApp.label}"` : null}
        onUndo={() => {
          if (!deletedApp) return;
          const app = deletedApp;
          setDeletedApp(null);
          void onSaveApp(app);
        }}
        onDismiss={() => setDeletedApp(null)}
      />
    </div>
  );
}
