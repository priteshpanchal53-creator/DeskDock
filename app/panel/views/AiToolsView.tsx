import { useCallback, useEffect, useState, type MouseEvent } from 'react';
import {
  AnimatedCounter,
  BorderGlowCard,
  ExpandableCardModal,
  GlassPanel,
  ProgressBar,
  SlidingTabs,
  TextReveal,
  type ExpandableCardItem,
} from '@shared/components';
import { Icon } from '@shared/icons';
import { formatResetCountdown, getLoadColorVar, type AiHandlingMode, type AiToolUsage } from '@shared/types';
import { EMPTY_AI_USAGE } from '@phone/defaultData';

const MODES: { value: AiHandlingMode; label: string }[] = [
  { value: 'ask_phone', label: 'Ask phone' },
  { value: 'auto_deny', label: 'Auto-deny' },
  { value: 'off', label: 'Off' },
];

/** Live AI Tools manager backed by `/api/ai/status` and `/api/ai/config` (zero fake data). */
export function AiToolsView() {
  const [tools, setTools] = useState<AiToolUsage[]>(EMPTY_AI_USAGE.tools);
  const [draft5h, setDraft5h] = useState<Record<string, string>>({});
  const [draftWeekly, setDraftWeekly] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<ExpandableCardItem | null>(null);

  const openToolDetails = (tool: AiToolUsage, e: MouseEvent<HTMLElement>) => {
    const online = tool.status === 'connected';
    const hasQuota = tool.quota_available ?? (online && tool.usage_pct > 0);
    const colorVar = hasQuota ? getLoadColorVar(tool.usage_pct) : online ? 'var(--color-accent)' : 'var(--color-on-surface-subtle)';
    const originRect = e.currentTarget.getBoundingClientRect();
    setExpanded({
      id: tool.id,
      title: tool.name,
      subtitle: tool.plan_label ? `${tool.plan_label} plan · Local AI bridge` : 'Local AI bridge',
      badge: hasQuota ? 'LIVE' : online ? 'RUNNING' : 'OFFLINE',
      originRect,
      hero: (
        <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="dd-stack-xs">
            <span className="dd-label-sm dd-muted">5-HOUR USAGE</span>
            <span className="dd-display-md" style={{ color: colorVar }}>
              {hasQuota ? `${Math.round(tool.usage_pct)}%` : '—'}
            </span>
          </div>
          <div className="dd-stack-xs" style={{ textAlign: 'right' }}>
            <span className="dd-label-sm dd-muted">WEEKLY USAGE</span>
            <span className="dd-display-md">
              {hasQuota ? `${Math.round(tool.weekly_pct ?? tool.usage_pct)}%` : '—'}
            </span>
          </div>
        </div>
      ),
      content: (
        <>
          <ProgressBar valuePct={hasQuota ? tool.usage_pct : 0} colorVar={colorVar} />
          <p style={{ margin: 0 }}>
            <strong>5-hour reset:</strong> {hasQuota ? formatResetCountdown(tool.reset_in_sec) : 'No quota reported yet'}
          </p>
          <p style={{ margin: 0 }}>
            <strong>Burn rate:</strong> {hasQuota && tool.burn_rate_pct_hr > 0 ? `~${Math.round(tool.burn_rate_pct_hr)}%/hr` : 'On pace'}
          </p>
          <p style={{ margin: 0 }}>
            <strong>Approval mode:</strong> {tool.handling === 'ask_phone' ? 'Ask paired phone' : tool.handling === 'auto_deny' ? 'Auto-deny requests' : 'Disabled'}
          </p>
        </>
      ),
    });
  };

  const syncQuota = async (toolId: string) => {
    const pct5h = Math.max(0, Math.min(100, Number(draft5h[toolId] ?? 0) || 0));
    const pctW = Math.max(0, Math.min(100, Number(draftWeekly[toolId] ?? pct5h) || 0));
    const res = await fetch('/api/ai/usage/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool_id: toolId,
        usage_pct: pct5h,
        weekly_pct: pctW,
        reset_in_sec: 5 * 3600,
        weekly_reset_in_sec: 4 * 86400,
      }),
    });
    if (res.ok) {
      const body = (await res.json()) as { tools: AiToolUsage[] };
      setTools(body.tools);
    }
  };

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/ai/status');
      if (res.ok) {
        const body = (await res.json()) as { usage: { tools: AiToolUsage[] } };
        setTools(body.usage.tools);
      }
    } catch {
      // Agent offline.
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    const id = window.setInterval(() => void loadStatus(), 3000);
    return () => window.clearInterval(id);
  }, [loadStatus]);

  const setMode = async (toolId: string, handling: AiHandlingMode) => {
    setTools((prev) => prev.map((t) => (t.id === toolId ? { ...t, handling } : t)));
    const res = await fetch('/api/ai/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool_id: toolId, handling }),
    });
    if (res.ok) {
      const body = (await res.json()) as { tools: AiToolUsage[] };
      setTools(body.tools);
    }
  };

  return (
    <div className="dd-stack-lg" style={{ width: '100%' }}>
      <div className="dd-card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div className="dd-stack-xs">
          <div className="dd-row-sm">
            <h1 className="dd-headline-lg">
              <TextReveal text="AI Tools & Permissions" />
            </h1>
            <span className="dd-studio-count-badge">LOCAL BRIDGE</span>
          </div>
          <p className="dd-body-md dd-muted">
            Monitor quotas and route CLI &amp; IDE approval prompts directly to your paired phones.
          </p>
        </div>
      </div>

      <section className="dd-gallery-grid">
        {tools.map((tool) => {
          const online = tool.status === 'connected';
          const hasQuota = tool.quota_available ?? (online && tool.usage_pct > 0);
          const colorVar = hasQuota ? getLoadColorVar(tool.usage_pct) : online ? 'var(--color-accent)' : 'var(--color-on-surface-subtle)';

          const cardInner = (
            <GlassPanel
              style={{
                padding: 22,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 18,
                height: '100%',
                border: online ? 'none' : undefined,
              }}
            >
              <div className="dd-card-header" style={{ cursor: 'pointer' }} onClick={(e) => openToolDetails(tool, e)}>
                <div className="dd-row-md">
                  <div
                    className="dd-icon-box"
                    style={{
                      color: colorVar,
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: 14,
                    }}
                  >
                    <Icon name={tool.id === 'codex' ? 'file' : tool.id === 'antigravity' ? 'cpu' : 'terminal'} size={20} />
                  </div>
                  <div>
                    <h2 className="dd-headline-md" style={{ fontSize: 18 }}>{tool.name}</h2>
                    <span style={{ fontSize: 11.5, color: 'var(--color-on-surface-muted)' }}>
                      {tool.plan_label || (online ? 'Local bridge' : 'Waiting for process')}
                    </span>
                  </div>
                </div>
                <span className="dd-row-xs" style={{ alignItems: 'center' }}>
                  <span
                    className={`dd-dot ${online ? 'dd-live-dot' : ''}`}
                    style={{ width: 7, height: 7, backgroundColor: online ? colorVar : 'var(--color-on-surface-subtle)' }}
                  />
                  <span className="dd-label-sm" style={{ color: online ? colorVar : 'var(--color-on-surface-subtle)', fontSize: 10 }}>
                    {hasQuota ? 'LIVE' : online ? 'RUNNING' : 'OFFLINE'}
                  </span>
                </span>
              </div>

              <div className="dd-stack-sm">
                <div className="dd-row-baseline">
                  <span className="dd-display-md" style={{ lineHeight: 1 }}>
                    {hasQuota ? <AnimatedCounter value={Math.round(tool.usage_pct)} suffix="%" /> : '—'}
                  </span>
                  <span className="dd-body-md dd-muted" style={{ fontSize: 12.5 }}>
                    {hasQuota ? formatResetCountdown(tool.reset_in_sec) : online ? 'No local quota reported' : 'Not running'}
                  </span>
                </div>
                <ProgressBar valuePct={hasQuota ? tool.usage_pct : 0} colorVar={colorVar} />

                <div className="dd-row-xs" style={{ marginTop: 6 }}>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="5h %"
                    value={draft5h[tool.id] ?? ''}
                    onChange={(e) => setDraft5h((p) => ({ ...p, [tool.id]: e.target.value }))}
                    className="dd-glass-input dd-field-input dd-tabular-nums"
                    style={{ width: 74, height: 32, padding: '0 9px', fontSize: 12.5 }}
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="Wk %"
                    value={draftWeekly[tool.id] ?? ''}
                    onChange={(e) => setDraftWeekly((p) => ({ ...p, [tool.id]: e.target.value }))}
                    className="dd-glass-input dd-field-input dd-tabular-nums"
                    style={{ width: 74, height: 32, padding: '0 9px', fontSize: 12.5 }}
                  />
                  <button
                    type="button"
                    className="dd-studio-subtle-btn"
                    style={{ height: 32, padding: '0 12px' }}
                    onClick={() => void syncQuota(tool.id)}
                  >
                    <span className="dd-label-sm dd-accent">Sync</span>
                  </button>
                </div>
              </div>

              <div className="dd-stack-xs" style={{ paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                <span className="dd-label-sm dd-muted" style={{ fontSize: 10.5 }}>PERMISSION HANDLING</span>
                <SlidingTabs
                  tabs={MODES}
                  value={tool.handling}
                  onChange={(m) => void setMode(tool.id, m)}
                />
              </div>
            </GlassPanel>
          );

          return online ? (
            <BorderGlowCard key={tool.id} active>
              {cardInner}
            </BorderGlowCard>
          ) : (
            <div key={tool.id} style={{ height: '100%' }}>
              {cardInner}
            </div>
          );
        })}
      </section>
      <ExpandableCardModal item={expanded} onClose={() => setExpanded(null)} />
    </div>
  );
}
