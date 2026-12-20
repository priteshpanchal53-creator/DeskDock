import { Icon } from '../icons';
import {
  formatResetCountdown,
  getLoadColorVar,
  type AiPermissionRequest,
  type AiSession,
  type AiToolUsage,
} from '../types';
import { GlassPanel, GlassStrip, ProgressBar } from './Primitives';

export function AiUsageCard({ tool }: { tool: AiToolUsage }) {
  const colorVar = getLoadColorVar(tool.usage_pct);
  return (
    <GlassPanel className="dd-card-compact">
      <header className="dd-card-header">
        <h2 className="dd-label-lg dd-muted">{tool.name}</h2>
        <span className="dd-body-md dd-muted">{formatResetCountdown(tool.reset_in_sec)}</span>
      </header>
      <div className="dd-row-baseline">
        <span className="dd-display-lg">{Math.round(tool.usage_pct)}%</span>
        <span className="dd-body-md" style={{ color: colorVar }}>
          Burn rate: ~{Math.round(tool.burn_rate_pct_hr)}% / hr
        </span>
      </div>
      <ProgressBar valuePct={tool.usage_pct} label={`${tool.name} usage`} colorVar={colorVar} />
    </GlassPanel>
  );
}

export interface AiPermissionCardProps {
  request: AiPermissionRequest;
  onDecision?: (requestId: string, decision: 'allow' | 'deny') => void;
}

export function AiPermissionCard({ request, onDecision }: AiPermissionCardProps) {
  const resolved = Boolean(request.decision);
  const iconName = request.kind === 'command' ? 'terminal' : request.kind === 'file_write' ? 'file' : 'check';
  const accentColor = resolved
    ? 'var(--color-on-surface-muted)'
    : request.kind === 'file_write'
      ? 'var(--color-accent-amber)'
      : 'var(--color-accent)';

  return (
    <GlassPanel className="dd-permission-card">
      <div className="dd-row-lg">
        <div
          className="dd-icon-box dd-glass-input"
          style={{ color: accentColor }}
        >
          <Icon name={iconName} size={24} />
        </div>
        <div className="dd-stack-xs">
          <span className="dd-label-sm" style={{ color: accentColor }}>
            {request.tool_name}
          </span>
          <p className={`dd-headline-md ${resolved ? 'dd-muted' : ''}`}>{request.summary}</p>
        </div>
      </div>

      {resolved ? (
        <span className="dd-label-lg dd-muted">{request.decision}</span>
      ) : (
        <div className="dd-row-md">
          <button
            type="button"
            className="dd-glass-danger-button dd-touch-btn"
            onClick={() => onDecision?.(request.request_id, 'deny')}
          >
            <span className="dd-label-lg">Deny</span>
          </button>
          <button
            type="button"
            className="dd-glass-accent-button dd-touch-btn"
            onClick={() => onDecision?.(request.request_id, 'allow')}
          >
            <span className="dd-label-lg">Allow</span>
          </button>
        </div>
      )}
    </GlassPanel>
  );
}

export function ActiveSessionsStrip({ sessions }: { sessions: AiSession[] }) {
  return (
    <GlassStrip className="dd-sessions-bar">
      <div className="dd-row-md">
        <span className="dd-dot" style={{ backgroundColor: 'var(--color-accent)' }} aria-hidden="true" />
        <span className="dd-label-lg dd-muted">ACTIVE SESSIONS ({sessions.length})</span>
      </div>

      <div className="dd-row-xl">
        {sessions.length === 0 ? (
          <span className="dd-body-md dd-muted">No active AI sessions</span>
        ) : (
          sessions.map((session, i) => (
            <div key={`${session.tool_id}_${i}`} className="dd-row-xl">
              {i > 0 && <div className="dd-divider-v" aria-hidden="true" />}
              <span className="dd-body-md">
                {session.tool_name} · {session.label}
              </span>
            </div>
          ))
        )}
      </div>
    </GlassStrip>
  );
}
