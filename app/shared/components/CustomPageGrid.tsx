import type {
  ActivityPayload,
  AiPermissionRequest,
  AiUsagePayload,
  MediaPayload,
  PageConfig,
  PetStyle,
  PublicShortcut,
  StatsPayload,
  WidgetConfig,
  WorkspaceStatePayload,
} from '../types';
import { ActiveSessionsStrip, AiPermissionCard, AiUsageCard } from './AiWidgets';
import {
  AudioDevicesWidget,
  BrowserTabsWidget,
  ClipboardHistoryWidget,
  ComputerTimeWidget,
  DiscordControlsWidget,
  DiscordWidget,
  KeyboardWidget,
  MediaPlayerWidget,
  NotesWidget,
  ProcessesWidget,
  TrackpadWidget,
} from './ExtraWidgets';
import { ActivityStatusWidget, ClockWidget, DeskPet } from './HomeWidgets';
import { GlassPanel } from './Primitives';
import { ShortcutsGrid } from './ShortcutWidgets';
import { CpuUsageCard, GpuUsageCard, NetworkStrip, RamUsageCard, StorageCard } from './SystemWidgets';

export interface CustomPageGridProps {
  page: PageConfig;
  stats: StatsPayload | null;
  activity: ActivityPayload | null;
  shortcuts: PublicShortcut[];
  pressedStates: Record<string, boolean>;
  aiUsage: AiUsagePayload;
  aiPermissions: AiPermissionRequest[];
  media?: MediaPayload | null;
  wsState?: WorkspaceStatePayload | null;
  clockFormat: '12h' | '24h';
  petStyle?: PetStyle;
  connected: boolean;
  onAction?: (actionId: string) => void;
  onVolumeChange?: (volumePct: number) => void;
  onSendWs?: (type: string, payload: unknown) => void;
  onPermissionDecision?: (requestId: string, decision: 'allow' | 'deny') => void;
}

function renderWidget(w: WidgetConfig, props: CustomPageGridProps) {
  const { stats, activity, shortcuts, pressedStates, aiUsage, aiPermissions, clockFormat, connected, onAction, onPermissionDecision } = props;
  switch (w.type) {
    case 'pet':
      return (
        <GlassPanel className="dd-card-compact" style={{ height: '100%', alignItems: 'center', justifyContent: 'center' }}>
          <DeskPet state={connected ? (activity?.state ?? 'idle') : 'disconnected'} petStyle={props.petStyle} />
        </GlassPanel>
      );
    case 'clock':
      return <ClockWidget clockFormat={clockFormat} />;
    case 'activity_status':
      return <ActivityStatusWidget activity={activity} />;
    case 'cpu_usage':
      return <CpuUsageCard cpu={stats?.cpu ?? null} />;
    case 'gpu_usage':
      return <GpuUsageCard gpu={stats?.gpu ?? null} />;
    case 'ram_usage':
      return <RamUsageCard ram={stats?.ram ?? null} />;
    case 'storage_usage':
      return <StorageCard storage={stats?.storage ?? []} />;
    case 'network_strip':
      return <NetworkStrip network={stats?.network ?? null} />;
    case 'shortcuts_grid':
      return <ShortcutsGrid shortcuts={shortcuts} pressedStates={pressedStates} onAction={onAction} />;
    case 'media_player':
      return (
        <MediaPlayerWidget
          media={props.media}
          onAction={onAction}
          onVolumeChange={props.onVolumeChange}
          title={w.label}
        />
      );
    case 'trackpad':
      return <TrackpadWidget onSendWs={props.onSendWs} />;
    case 'keyboard':
      return <KeyboardWidget onSendWs={props.onSendWs} />;
    case 'audio_devices':
      return <AudioDevicesWidget wsState={props.wsState} onSendWs={props.onSendWs} />;
    case 'browser_tabs':
      return <BrowserTabsWidget wsState={props.wsState} onSendWs={props.onSendWs} />;
    case 'clipboard_history':
      return <ClipboardHistoryWidget wsState={props.wsState} onSendWs={props.onSendWs} />;
    case 'computer_time':
      return <ComputerTimeWidget wsState={props.wsState} />;
    case 'discord_controls':
      return <DiscordControlsWidget pressedStates={pressedStates} onAction={onAction} />;
    case 'discord_panel':
      return <DiscordWidget wsState={props.wsState} pressedStates={pressedStates} onAction={onAction} />;
    case 'processes':
      return <ProcessesWidget stats={stats} />;
    case 'notes':
      return <NotesWidget label={w.label} text={typeof w.config?.text === 'string' ? w.config.text : undefined} />;
    case 'ai_quotas':
    case 'ai_usage_row':
      return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, height: '100%' }}>
          {aiUsage.tools.map((tool) => (
            <AiUsageCard key={tool.id} tool={tool} />
          ))}
        </div>
      );
    case 'ai_permissions':
      return (
        <div className="dd-stack-sm" style={{ height: '100%', overflowY: 'auto' }}>
          {aiPermissions.length === 0 ? (
            <GlassPanel className="dd-card-compact">
              <p className="dd-body-md dd-muted">No pending permission requests.</p>
            </GlassPanel>
          ) : (
            aiPermissions.map((req) => (
              <AiPermissionCard key={req.request_id} request={req} onDecision={onPermissionDecision} />
            ))
          )}
        </div>
      );
    case 'ai_sessions_strip':
      return <ActiveSessionsStrip sessions={aiUsage.sessions} />;
    default:
      return (
        <GlassPanel className="dd-card-compact">
          <span className="dd-label-md dd-muted">{w.label || w.type}</span>
        </GlassPanel>
      );
  }
}

export function CustomPageGrid(props: CustomPageGridProps) {
  const { page } = props;
  if (page.widgets.length === 0) {
    return (
      <GlassPanel className="dd-card-compact" style={{ height: '100%', alignItems: 'center', justifyContent: 'center' }}>
        <p className="dd-body-md dd-muted">This page has no widgets yet. Add widgets in the PC Control Panel.</p>
      </GlassPanel>
    );
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
        gridTemplateRows: 'repeat(12, minmax(0, 1fr))',
        gap: 'var(--space-sm, 8px)',
        width: '100%',
        height: '100%',
        minHeight: 0,
      }}
    >
      {page.widgets.map((w) => (
        <div
          key={w.id}
          style={{
            gridColumn: `${Math.max(1, w.x + 1)} / span ${Math.max(1, Math.min(12 - w.x, w.w))}`,
            gridRow: `${Math.max(1, w.y + 1)} / span ${Math.max(1, Math.min(12 - w.y, w.h))}`,
            minWidth: 0,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {renderWidget(w, props)}
        </div>
      ))}
    </div>
  );
}
