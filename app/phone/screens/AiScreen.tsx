import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { animate, stagger } from 'animejs';
import {
  ActiveSessionsStrip,
  AiPermissionCard,
  AiUsageCard,
  ExpandableCardModal,
  GlassPanel,
  ProgressBar,
  SlidingTabs,
  type ExpandableCardItem,
} from '@shared/components';
import { formatResetCountdown, getLoadColorVar, type AiPermissionRequest, type AiToolUsage, type AiUsagePayload } from '@shared/types';

export interface AiScreenProps {
  usage: AiUsagePayload;
  permissions: AiPermissionRequest[];
  onDecision: (requestId: string, decision: 'allow' | 'deny') => void;
}

type AiTab = 'overview' | 'quotas' | 'approvals';

/**
 * Rebuilt mobile AI screen with Aceternity SlidingTabs and ExpandableCardModal
 * for spacious, crisp landscape readability (zero fake data).
 */
export function AiScreen({ usage, permissions, onDecision }: AiScreenProps) {
  const [aiTab, setAiTab] = useState<AiTab>('overview');
  const [expanded, setExpanded] = useState<ExpandableCardItem | null>(null);
  const pendingCount = permissions.filter((p) => !p.decision).length;
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const cards = el.querySelectorAll<HTMLElement>('.dd-card-compact, .dd-permission-card, .dd-sessions-bar');
    if (cards.length === 0) return;
    animate(cards, {
      opacity: [0, 1],
      translateY: [10, 0],
      duration: 320,
      delay: stagger(34),
      ease: 'out(4)',
    });
  }, [aiTab]);

  const openTool = (tool: AiToolUsage, e: MouseEvent<HTMLElement>) => {
    const online = tool.status === 'connected';
    const available = tool.quota_available ?? (online && tool.usage_pct > 0);
    const sessionPct = tool.session_pct ?? tool.usage_pct;
    const weeklyPct = tool.weekly_pct ?? sessionPct;
    const colorVar = available ? getLoadColorVar(sessionPct) : 'var(--color-on-surface-subtle)';

    setExpanded({
      id: tool.id,
      title: tool.name,
      subtitle: tool.plan_label ? `${tool.plan_label} plan` : online ? 'Local bridge active' : 'Offline',
      badge: available ? 'LIVE QUOTA' : online ? 'RUNNING' : 'WAITING',
      originRect: e.currentTarget.getBoundingClientRect(),
      hero: (
        <div style={{ width: '100%', display: 'flex', justifyContent: 'space-around', alignItems: 'center' }}>
          <div className="dd-stack-xs" style={{ textAlign: 'center' }}>
            <span className="dd-label-sm dd-muted">5-HOUR</span>
            <span className="dd-display-md" style={{ color: colorVar }}>
              {available ? `${Math.round(sessionPct)}%` : '—'}
            </span>
          </div>
          <div className="dd-stack-xs" style={{ textAlign: 'center' }}>
            <span className="dd-label-sm dd-muted">WEEKLY</span>
            <span className="dd-display-md">
              {available ? `${Math.round(weeklyPct)}%` : '—'}
            </span>
          </div>
        </div>
      ),
      content: (
        <>
          <ProgressBar valuePct={available ? sessionPct : 0} colorVar={colorVar} />
          <p style={{ margin: 0 }}>
            <strong>Remaining (5h):</strong> {available ? `${Math.max(0, 100 - Math.round(sessionPct))}% left` : 'No local quota reported'}
          </p>
          <p style={{ margin: 0 }}>
            <strong>Reset timer:</strong> {available && tool.reset_in_sec > 0 ? formatResetCountdown(tool.reset_in_sec) : '—'}
          </p>
          <p style={{ margin: 0 }}>
            <strong>Burn rate:</strong> {available && tool.burn_rate_pct_hr > 0 ? `~${Math.round(tool.burn_rate_pct_hr)}%/hr` : 'On pace'}
          </p>
        </>
      ),
    });
  };

  return (
    <div ref={wrapRef} className="dd-ai-wrap">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, gap: 10 }}>
        <SlidingTabs
          tabs={[
            { value: 'overview' as const, label: 'Overview' },
            { value: 'quotas' as const, label: 'Quotas' },
            { value: 'approvals' as const, label: pendingCount > 0 ? `Approvals (${pendingCount})` : 'Approvals' },
          ]}
          value={aiTab}
          onChange={setAiTab}
        />
        <span
          className="dd-label-sm dd-tabular-nums"
          style={{ color: pendingCount > 0 ? 'var(--color-accent-amber)' : 'var(--color-on-surface-muted)' }}
        >
          {pendingCount > 0 ? `${pendingCount} PENDING` : `${usage.sessions.length} ACTIVE`}
        </span>
      </div>

      {(aiTab === 'overview' || aiTab === 'quotas') && (
        <div
          className="dd-ai-usage-grid"
          style={aiTab === 'quotas' ? { flex: 1, alignItems: 'stretch' } : undefined}
        >
          {usage.tools.map((tool) => (
            <div
              key={tool.id}
              role="button"
              tabIndex={0}
              style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', minHeight: 0 }}
              onClick={(e) => openTool(tool, e)}
            >
              <AiUsageCard tool={tool} />
            </div>
          ))}
        </div>
      )}

      {(aiTab === 'overview' || aiTab === 'approvals') && (
        <div className="dd-stack-sm" style={{ flex: 1, minHeight: 0 }}>
          <div className="dd-ai-permissions">
            {permissions.length === 0 ? (
              <GlassPanel className="dd-card-compact" style={{ height: 'auto', padding: '14px 18px' }}>
                <p className="dd-body-md dd-muted">No pending permission requests. Tap any AI card above for details.</p>
              </GlassPanel>
            ) : (
              permissions.map((req) => (
                <AiPermissionCard key={req.request_id} request={req} onDecision={onDecision} />
              ))
            )}
          </div>
        </div>
      )}

      <ActiveSessionsStrip sessions={usage.sessions} />
      <ExpandableCardModal item={expanded} onClose={() => setExpanded(null)} />
    </div>
  );
}
