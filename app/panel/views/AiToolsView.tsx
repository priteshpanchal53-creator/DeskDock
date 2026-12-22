import { useCallback, useEffect, useState } from 'react';
import { GlassPanel, ProgressBar } from '@shared/components';
import { Icon } from '@shared/icons';
import { formatResetCountdown, getLoadColorVar, type AiHandlingMode, type AiToolUsage } from '@shared/types';
import { EMPTY_AI_USAGE } from '@phone/defaultData';

const MODES: { id: AiHandlingMode; label: string }[] = [
  { id: 'ask_phone', label: 'Ask phone' },
  { id: 'auto_deny', label: 'Auto-deny' },
  { id: 'off', label: 'Off' },
];

/** Live AI Tools manager backed by `/api/ai/status` and `/api/ai/config` (zero fake data). */
export function AiToolsView() {
  const [tools, setTools] = useState<AiToolUsage[]>(EMPTY_AI_USAGE.tools);
  const [draft5h, setDraft5h] = useState<Record<string, string>>({});
  const [draftWeekly, setDraftWeekly] = useState<Record<string, string>>({});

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
      <div className="dd-card-header">
        <div className="dd-row-md">
          <h1 className="dd-headline-lg">AI Tools &amp; Permissions</h1>
          <span className="dd-glass-chip dd-badge-pill dd-label-sm dd-accent">LOCAL BRIDGE</span>
        </div>
        <span className="dd-body-md dd-muted">Route CLI &amp; IDE agent approvals to paired phones</span>
      </div>

      <section className="dd-gallery-grid">
        {tools.map((tool) => {
          const online = tool.status === 'connected';
          const hasQuota = tool.quota_available ?? (online && tool.usage_pct > 0);
          const colorVar = hasQuota ? getLoadColorVar(tool.usage_pct) : online ? 'var(--color-accent)' : 'var(--color-on-surface-subtle)';
          return (
            <GlassPanel key={tool.id} className="dd-card-compact">
              <div className="dd-card-header">
                <div className="dd-row-md">
                  <div className="dd-icon-box dd-glass-input" style={{ color: colorVar }}>
                    <Icon name={tool.id === 'codex' ? 'file' : tool.id === 'antigravity' ? 'cpu' : 'terminal'} size={20} />
                  </div>
                  <h2 className="dd-headline-md">{tool.name}</h2>
                </div>
                <span className="dd-label-sm" style={{ color: online ? 'var(--color-accent)' : 'var(--color-on-surface-subtle)' }}>
                  {hasQuota ? 'LIVE QUOTA' : online ? 'RUNNING' : 'WAITING'}
                </span>
              </div>

              <div className="dd-stack-sm">
                <div className="dd-row-baseline">
                  <span className="dd-display-md">{hasQuota ? `${Math.round(tool.usage_pct)}%` : '—'}</span>
                  <span className="dd-body-md dd-muted">
                    {hasQuota ? formatResetCountdown(tool.reset_in_sec) : online ? 'No quota reported yet' : 'Not running'}
                  </span>
                </div>
                <ProgressBar valuePct={hasQuota ? tool.usage_pct : 0} colorVar={colorVar} />
                <div className="dd-row-xs" style={{ marginTop: 4 }}>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="5h %"
                    value={draft5h[tool.id] ?? ''}
                    onChange={(e) => setDraft5h((p) => ({ ...p, [tool.id]: e.target.value }))}
                    className="dd-glass-input dd-field-input dd-tabular-nums"
                    style={{ width: 72, height: 30, padding: '4px 8px' }}
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="Wk %"
                    value={draftWeekly[tool.id] ?? ''}
                    onChange={(e) => setDraftWeekly((p) => ({ ...p, [tool.id]: e.target.value }))}
                    className="dd-glass-input dd-field-input dd-tabular-nums"
                    style={{ width: 72, height: 30, padding: '4px 8px' }}
                  />
                  <button
                    type="button"
                    className="dd-glass-control dd-compact-btn"
                    style={{ height: 30 }}
                    onClick={() => void syncQuota(tool.id)}
                  >
                    <span className="dd-label-sm">Sync</span>
                  </button>
                </div>
              </div>

              <div className="dd-stack-xs" style={{ paddingTop: 12, borderTop: 'var(--border-width) solid var(--color-divider-subtle)' }}>
                <span className="dd-label-sm dd-muted">PERMISSION HANDLING</span>
                <div className="dd-glass-input dd-segmented-3">
                  {MODES.map((m) => {
                    const active = tool.handling === m.id;
                    const cls = active
                      ? m.id === 'auto_deny'
                        ? 'dd-glass-danger-button'
                        : 'dd-glass-accent-button'
                      : '';
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => void setMode(tool.id, m.id)}
                        className={cls}
                        style={{
                          height: 36,
                          border: active ? undefined : 'none',
                          background: active ? undefined : 'transparent',
                          color: active ? undefined : 'var(--color-on-surface-muted)',
                        }}
                      >
                        <span className="dd-label-sm">{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </GlassPanel>
          );
        })}
      </section>
    </div>
  );
}
