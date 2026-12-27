import { Icon } from '../icons';
import {
  formatResetCountdown,
  getLoadColorVar,
  type AiPermissionRequest,
  type AiSession,
  type AiToolUsage,
} from '../types';
import { GlassPanel, GlassStrip } from './Primitives';

function QuotaRing({
  pct,
  available,
  title,
  resetSec,
  paceText,
}: {
  pct: number;
  available: boolean;
  title: string;
  resetSec: number;
  paceText: string;
}) {
  const clamped = available ? Math.max(0, Math.min(100, Math.round(pct))) : 0;
  const colorVar = available ? getLoadColorVar(clamped) : 'var(--color-on-surface-subtle)';
  const r = 34;
  const c = 2 * Math.PI * r;
  const dash = (clamped / 100) * c;
  // Subtle pace tick at current progress angle
  const angleRad = ((clamped / 100) * 360 - 90) * (Math.PI / 180);
  const tx1 = 44 + (r - 5) * Math.cos(angleRad);
  const ty1 = 44 + (r - 5) * Math.sin(angleRad);
  const tx2 = 44 + (r + 5) * Math.cos(angleRad);
  const ty2 = 44 + (r + 5) * Math.sin(angleRad);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, flex: 1, minWidth: 0 }}>
      <div style={{ position: 'relative', width: 88, height: 88 }}>
        <svg width={88} height={88} viewBox="0 0 88 88" aria-label={`${title} ${clamped}%`}>
          <circle
            cx={44}
            cy={44}
            r={r}
            fill="none"
            stroke="rgba(255, 255, 255, 0.08)"
            strokeWidth={7}
          />
          <circle
            cx={44}
            cy={44}
            r={r}
            fill="none"
            stroke={colorVar}
            strokeWidth={7}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c}`}
            transform="rotate(-90 44 44)"
            style={{
              transition: 'stroke-dasharray 520ms cubic-bezier(0.22, 1, 0.36, 1), stroke 240ms ease',
              filter: available && clamped > 0 ? `drop-shadow(0 0 6px ${colorVar})` : 'none',
            }}
          />
          {clamped > 0 && (
            <line
              x1={tx1}
              y1={ty1}
              x2={tx2}
              y2={ty2}
              stroke="var(--color-on-surface)"
              strokeWidth={2}
              strokeLinecap="round"
            />
          )}
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1,
          }}
        >
          <span className="dd-headline-md dd-tabular-nums" style={{ lineHeight: 1 }}>
            {available ? (
              <>
                {clamped}
                <span className="dd-label-sm dd-muted">%</span>
              </>
            ) : (
              '—'
            )}
          </span>
          {available && (
            <span className="dd-label-sm dd-tabular-nums" style={{ fontSize: 9.5, color: 'var(--color-accent)', lineHeight: 1 }}>
              {Math.max(0, 100 - clamped)}% left
            </span>
          )}
        </div>
      </div>
      <span className="dd-label-sm" style={{ color: 'var(--color-on-surface)' }}>
        {title}
      </span>
      <span className="dd-body-md dd-muted" style={{ fontSize: 11 }}>
        {available && resetSec > 0
          ? `${formatResetCountdown(resetSec)}`
          : available
            ? `${Math.max(0, 100 - clamped)}% remaining`
            : 'No local quota API'}
      </span>
      <span className="dd-label-sm" style={{ fontSize: 10, color: clamped > 85 ? 'var(--color-warning-red)' : 'var(--color-on-surface-muted)' }}>
        {paceText}
      </span>
    </div>
  );
}

export function AiUsageCard({ tool }: { tool: AiToolUsage }) {
  const available = tool.quota_available ?? (tool.status === 'connected' && tool.usage_pct > 0);
  const sessionPct = tool.session_pct ?? tool.usage_pct;
  const weeklyPct = tool.weekly_pct ?? sessionPct;
  const weeklyReset = tool.weekly_reset_in_sec ?? 0;
  const isOnline = tool.status === 'connected';
  const updatedLabel =
    !isOnline
      ? 'Offline'
      : !available
        ? 'Running (no quota reported)'
        : (tool.updated_ago_sec ?? 0) < 60
          ? 'Live'
          : `${Math.floor((tool.updated_ago_sec ?? 0) / 60)}m ago`;

  return (
    <GlassPanel className="dd-card-compact" style={{ gap: 10 }}>
      <header className="dd-card-header">
        <div className="dd-row-sm" style={{ alignItems: 'center' }}>
          <Icon name="sparkles" size={14} />
          <h2 className="dd-label-lg" style={{ color: 'var(--color-on-surface)' }}>
            {tool.name}
          </h2>
          <span
            className="dd-glass-pill dd-label-sm"
            style={{
              padding: '2px 7px',
              fontSize: 10,
              color: isOnline ? 'var(--color-accent)' : 'var(--color-on-surface-muted)',
            }}
          >
            {tool.plan_label || (isOnline ? 'Pro' : 'Local')}
          </span>
        </div>
        <span className="dd-body-md dd-muted" style={{ fontSize: 11 }}>
          {updatedLabel}
        </span>
      </header>

      <div style={{ display: 'flex', gap: 12, justifyContent: 'space-around', alignItems: 'flex-start' }}>
        <QuotaRing
          pct={sessionPct}
          available={available}
          title="5-hour"
          resetSec={tool.reset_in_sec}
          paceText={!available ? (isOnline ? 'Sync in AI Tools' : 'Offline') : sessionPct > 85 ? 'Near 5h cap' : 'On pace'}
        />
        <QuotaRing
          pct={weeklyPct}
          available={available}
          title="Weekly"
          resetSec={weeklyReset}
          paceText={!available ? '—' : tool.burn_rate_pct_hr > 0 ? `~${Math.round(tool.burn_rate_pct_hr)}%/hr` : 'On pace'}
        />
      </div>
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
        <span className="dd-dot dd-live-dot" style={{ width: 8, height: 8, backgroundColor: 'var(--color-accent)' }} aria-hidden="true" />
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
