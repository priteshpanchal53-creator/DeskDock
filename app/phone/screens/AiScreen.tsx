import { ActiveSessionsStrip, AiPermissionCard, AiUsageCard, GlassPanel } from '@shared/components';
import type { AiPermissionRequest, AiUsagePayload } from '@shared/types';

export interface AiScreenProps {
  usage: AiUsagePayload;
  permissions: AiPermissionRequest[];
  onDecision: (requestId: string, decision: 'allow' | 'deny') => void;
}

/**
 * AI screen: Usage first, Permission requests below, Active sessions strip at bottom.
 * Powered live by `/api/ai/*` over WebSocket (zero fake data).
 */
export function AiScreen({ usage, permissions, onDecision }: AiScreenProps) {
  const pendingCount = permissions.filter((p) => !p.decision).length;

  return (
    <div className="dd-ai-wrap">
      <div className="dd-ai-usage-grid">
        {usage.tools.map((tool) => (
          <AiUsageCard key={tool.id} tool={tool} />
        ))}
      </div>

      <div className="dd-stack-md" style={{ flex: 1, minHeight: 0 }}>
        <div className="dd-card-header">
          <h2 className="dd-label-lg dd-muted">PERMISSION REQUESTS</h2>
          <span
            className="dd-label-sm"
            style={{ color: pendingCount > 0 ? 'var(--color-accent-amber)' : 'var(--color-on-surface-muted)' }}
          >
            {pendingCount} PENDING
          </span>
        </div>

        <div className="dd-ai-permissions">
          {permissions.length === 0 ? (
            <GlassPanel className="dd-card-compact" style={{ height: 'auto' }}>
              <p className="dd-body-md dd-muted">
                No pending permission requests.
              </p>
            </GlassPanel>
          ) : (
            permissions.map((req) => (
              <AiPermissionCard key={req.request_id} request={req} onDecision={onDecision} />
            ))
          )}
        </div>
      </div>

      <ActiveSessionsStrip sessions={usage.sessions} />
    </div>
  );
}
