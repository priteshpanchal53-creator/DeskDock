import { useRef, useState } from 'react';
import { Icon } from '../icons';
import type { MediaPayload, StatsPayload, WorkspaceStatePayload } from '../types';
import { GlassPanel } from './Primitives';

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export interface MediaPlayerWidgetProps {
  media?: MediaPayload | null;
  onAction?: (actionId: string) => void;
  onVolumeChange?: (volumePct: number) => void;
  title?: string;
}

/**
 * Now Playing / Media & Volume control widget matching the PhoneBox media card in DeskDock glass style.
 */
export function MediaPlayerWidget({ media, onAction, onVolumeChange, title }: MediaPlayerWidgetProps) {
  const vol = media?.volume_pct ?? 50;
  const pos = media?.position_sec ?? 0;
  const dur = media?.duration_sec ?? 0;
  const progressPct = dur > 0 ? Math.min(100, Math.max(0, (pos / dur) * 100)) : 0;

  return (
    <GlassPanel className="dd-card-compact" style={{ gap: 10, justifyContent: 'space-between', height: '100%' }}>
      <div className="dd-row-md" style={{ alignItems: 'center', minWidth: 0 }}>
        {media?.thumbnail ? (
          <img
            src={media.thumbnail}
            alt={media.title}
            style={{
              width: 64,
              height: 64,
              borderRadius: 'var(--radius-md)',
              objectFit: 'cover',
              flexShrink: 0,
              border: '1px solid var(--color-border-subtle)',
            }}
          />
        ) : (
          <div
            className="dd-glass-input"
            style={{
              width: 64,
              height: 64,
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-accent)',
              flexShrink: 0,
            }}
          >
            <Icon name="music" size={26} />
          </div>
        )}

        <div className="dd-stack-xs" style={{ minWidth: 0, flex: 1 }}>
          <span className="dd-label-sm" style={{ color: 'var(--color-accent)', fontSize: 10 }}>
            {media?.app || 'MEDIA'}
          </span>
          <span
            className="dd-headline-md"
            style={{
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              lineHeight: 1.2,
            }}
          >
            {media?.title || title || 'Nothing playing'}
          </span>
          <span className="dd-body-md dd-muted" style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {media?.artist || 'Press Play to resume'}
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="dd-stack-xs" style={{ gap: 4 }}>
        <div
          style={{
            height: 4,
            borderRadius: 'var(--radius-full)',
            backgroundColor: 'rgba(255, 255, 255, 0.14)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${progressPct}%`,
              height: '100%',
              backgroundColor: 'var(--color-on-surface)',
              borderRadius: 'var(--radius-full)',
              transition: 'width 250ms linear',
            }}
          />
        </div>
        <div className="dd-row-sm" style={{ justifyContent: 'space-between', fontSize: 11 }}>
          <span className="dd-muted dd-tabular-nums">{formatSec(pos)}</span>
          <span className="dd-muted dd-tabular-nums">{formatSec(dur)}</span>
        </div>
      </div>

      {/* Playback + Volume Controls */}
      <div className="dd-row-sm" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div className="dd-row-xs" style={{ alignItems: 'center' }}>
          <button
            type="button"
            className="dd-glass-control dd-compact-btn"
            style={{ width: 34, height: 34, padding: 0, justifyContent: 'center' }}
            aria-label="Previous track"
            onClick={() => onAction?.('media_prev')}
          >
            <Icon name="skip_back" size={16} />
          </button>
          <button
            type="button"
            className="dd-glass-accent-button dd-compact-btn"
            style={{ width: 44, height: 44, borderRadius: 'var(--radius-full)', padding: 0, justifyContent: 'center' }}
            aria-label="Play or pause"
            onClick={() => onAction?.('play_pause')}
          >
            <Icon name="play_pause" size={20} />
          </button>
          <button
            type="button"
            className="dd-glass-control dd-compact-btn"
            style={{ width: 34, height: 34, padding: 0, justifyContent: 'center' }}
            aria-label="Next track"
            onClick={() => onAction?.('media_next')}
          >
            <Icon name="skip_forward" size={16} />
          </button>
        </div>

        <div className="dd-row-xs" style={{ flex: 1, minWidth: 90, alignItems: 'center', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="dd-glass-control dd-compact-btn"
            style={{ width: 30, height: 30, padding: 0, justifyContent: 'center' }}
            aria-label="Mute"
            onClick={() => onAction?.('volume_mute')}
          >
            <Icon name={media?.muted ? 'volume_x' : 'volume_2'} size={15} />
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={vol}
            aria-label="Master volume"
            onChange={(e) => onVolumeChange?.(Number(e.target.value))}
            style={{ flex: 1, minWidth: 50, accentColor: 'var(--color-accent)', cursor: 'pointer' }}
          />
          <span className="dd-label-sm dd-tabular-nums dd-muted" style={{ minWidth: 24, textAlign: 'right' }}>
            {vol}
          </span>
        </div>
      </div>
    </GlassPanel>
  );
}

/**
 * Smooth PC Trackpad widget with requestAnimationFrame delta batching (zero lag).
 */
export function TrackpadWidget({ onSendWs }: { onSendWs?: (type: string, payload: unknown) => void }) {
  const lastPos = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const pendingDelta = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const rafRef = useRef<number | null>(null);
  const scrollY = useRef<number | null>(null);

  const flushMove = () => {
    rafRef.current = null;
    const dx = Math.round(pendingDelta.current.dx);
    const dy = Math.round(pendingDelta.current.dy);
    pendingDelta.current.dx = 0;
    pendingDelta.current.dy = 0;
    if (dx !== 0 || dy !== 0) {
      onSendWs?.('trackpad_move', { dx, dy });
    }
  };

  return (
    <GlassPanel className="dd-card-compact" style={{ gap: 8, height: '100%' }}>
      <header className="dd-card-header">
        <span className="dd-label-lg dd-muted">TRACKPAD</span>
        <Icon name="mouse" size={15} />
      </header>
      <div style={{ display: 'flex', gap: 8, flex: 1, minHeight: 90 }}>
        <div
          className="dd-glass-input"
          style={{
            flex: 1,
            borderRadius: 'var(--radius-md)',
            touchAction: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            userSelect: 'none',
            cursor: 'crosshair',
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            lastPos.current = { x: e.clientX, y: e.clientY, moved: false };
          }}
          onPointerMove={(e) => {
            if (!lastPos.current) return;
            const dx = (e.clientX - lastPos.current.x) * 2.1;
            const dy = (e.clientY - lastPos.current.y) * 2.1;
            lastPos.current.x = e.clientX;
            lastPos.current.y = e.clientY;
            if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
              lastPos.current.moved = true;
              pendingDelta.current.dx += dx;
              pendingDelta.current.dy += dy;
              if (rafRef.current === null) {
                rafRef.current = window.requestAnimationFrame(flushMove);
              }
            }
          }}
          onPointerUp={() => {
            if (rafRef.current !== null) {
              window.cancelAnimationFrame(rafRef.current);
              flushMove();
            }
            if (lastPos.current && !lastPos.current.moved) {
              onSendWs?.('trackpad_click', { button: 'left' });
            }
            lastPos.current = null;
          }}
        >
          <span className="dd-label-sm dd-muted" style={{ pointerEvents: 'none' }}>
            Drag to move · Tap to click
          </span>
        </div>

        <div
          className="dd-glass-input"
          style={{
            width: 34,
            borderRadius: 'var(--radius-md)',
            touchAction: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          title="Edge scroll"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            scrollY.current = e.clientY;
          }}
          onPointerMove={(e) => {
            if (scrollY.current === null) return;
            const dy = (scrollY.current - e.clientY) * 3;
            if (Math.abs(dy) >= 6) {
              scrollY.current = e.clientY;
              onSendWs?.('trackpad_scroll', { dy });
            }
          }}
          onPointerUp={() => {
            scrollY.current = null;
          }}
        >
          <Icon name="chevron_up" size={14} />
        </div>
      </div>

      <div className="dd-row-xs">
        <button
          type="button"
          className="dd-glass-control dd-compact-btn"
          style={{ flex: 1, justifyContent: 'center' }}
          onClick={() => onSendWs?.('trackpad_click', { button: 'left' })}
        >
          <span className="dd-label-sm">Left Click</span>
        </button>
        <button
          type="button"
          className="dd-glass-control dd-compact-btn"
          style={{ flex: 1, justifyContent: 'center' }}
          onClick={() => onSendWs?.('trackpad_click', { button: 'right' })}
        >
          <span className="dd-label-sm">Right Click</span>
        </button>
      </div>
    </GlassPanel>
  );
}

/**
 * Remote PC Keyboard widget (text sender + navigation/control keys).
 */
export function KeyboardWidget({ onSendWs }: { onSendWs?: (type: string, payload: unknown) => void }) {
  const [text, setText] = useState('');

  const sendText = () => {
    if (!text) return;
    onSendWs?.('keyboard_text', { text });
    setText('');
  };

  return (
    <GlassPanel className="dd-card-compact" style={{ gap: 8, height: '100%' }}>
      <header className="dd-card-header">
        <span className="dd-label-lg dd-muted">KEYBOARD</span>
        <Icon name="keyboard" size={15} />
      </header>

      <div className="dd-row-xs">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') sendText();
          }}
          placeholder="Type text to PC..."
          className="dd-glass-input dd-field-input"
          style={{ flex: 1 }}
        />
        <button type="button" className="dd-glass-accent-button dd-compact-btn" onClick={sendText}>
          <span className="dd-label-sm">Send</span>
        </button>
      </div>

      <div className="dd-row-xs" style={{ flexWrap: 'wrap' }}>
        {(['enter', 'backspace', 'tab', 'esc', 'space', 'left', 'up', 'down', 'right'] as const).map((k) => (
          <button
            key={k}
            type="button"
            className="dd-glass-control dd-compact-btn"
            style={{ height: 28, padding: '0 10px' }}
            onClick={() => onSendWs?.('keyboard_key', { key: k })}
          >
            <span className="dd-label-sm">{k.toUpperCase()}</span>
          </button>
        ))}
      </div>
    </GlassPanel>
  );
}

/**
 * Audio Output / Input (Mic) & Webcam selector widget.
 */
export function AudioDevicesWidget({
  wsState,
  onSendWs,
}: {
  wsState?: WorkspaceStatePayload | null;
  onSendWs?: (type: string, payload: unknown) => void;
}) {
  const [micMuted, setMicMuted] = useState(false);
  const outputs = wsState?.outputs ?? [];
  const inputs = wsState?.inputs ?? [];
  const webcams = wsState?.webcams ?? [];

  return (
    <GlassPanel className="dd-card-compact" style={{ gap: 8, height: '100%', overflowY: 'auto' }}>
      <header className="dd-card-header">
        <span className="dd-label-lg dd-muted">AUDIO &amp; CAMERA</span>
        <button
          type="button"
          className={micMuted ? 'dd-glass-danger-button dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
          style={{ height: 26, padding: '0 10px' }}
          onClick={() => {
            const next = !micMuted;
            setMicMuted(next);
            onSendWs?.('audio_mute_mic', { muted: next });
          }}
        >
          <Icon name="mic" size={13} />
          <span className="dd-label-sm">{micMuted ? 'Mic Muted' : 'Mute Mic'}</span>
        </button>
      </header>

      <div className="dd-stack-xs">
        <span className="dd-label-sm dd-muted">OUTPUT (SPEAKERS / HEADPHONES)</span>
        <div className="dd-row-xs" style={{ flexWrap: 'wrap' }}>
          {outputs.length === 0 ? (
            <span className="dd-body-md dd-muted">No output devices</span>
          ) : (
            outputs.map((d) => (
              <button
                key={d.id}
                type="button"
                className={d.is_default ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
                style={{ height: 28, padding: '0 10px', maxWidth: '100%' }}
                onClick={() => onSendWs?.('audio_select', { device_id: d.id })}
              >
                <span className="dd-label-sm" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160 }}>
                  {d.name}
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="dd-stack-xs">
        <span className="dd-label-sm dd-muted">INPUT (MICROPHONE)</span>
        <div className="dd-row-xs" style={{ flexWrap: 'wrap' }}>
          {inputs.length === 0 ? (
            <span className="dd-body-md dd-muted">No microphones</span>
          ) : (
            inputs.map((d) => (
              <button
                key={d.id}
                type="button"
                className={d.is_default ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
                style={{ height: 28, padding: '0 10px', maxWidth: '100%' }}
                onClick={() => onSendWs?.('audio_select', { device_id: d.id })}
              >
                <span className="dd-label-sm" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160 }}>
                  {d.name}
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      {webcams.length > 0 && (
        <div className="dd-stack-xs">
          <span className="dd-label-sm dd-muted">WEBCAM</span>
          <span className="dd-body-md">{webcams.map((c) => c.name).join(', ')}</span>
        </div>
      )}
    </GlassPanel>
  );
}

/**
 * Browser Tab Switcher widget (Chrome / Edge / Firefox active window + Ctrl+Tab / Ctrl+1..4).
 */
export function BrowserTabsWidget({
  wsState,
  onSendWs,
}: {
  wsState?: WorkspaceStatePayload | null;
  onSendWs?: (type: string, payload: unknown) => void;
}) {
  return (
    <GlassPanel className="dd-card-compact" style={{ gap: 8, height: '100%' }}>
      <header className="dd-card-header">
        <span className="dd-label-lg dd-muted">BROWSER TABS</span>
        <Icon name="globe" size={15} />
      </header>
      <p className="dd-body-md dd-muted" style={{ margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontSize: 12 }}>
        {wsState?.active_window || 'Active browser window'}
      </p>
      <div className="dd-row-xs" style={{ flexWrap: 'wrap' }}>
        <button type="button" className="dd-glass-control dd-compact-btn" onClick={() => onSendWs?.('browser_tab', { op: 'prev_tab' })}>
          <span className="dd-label-sm">Prev Tab</span>
        </button>
        <button type="button" className="dd-glass-accent-button dd-compact-btn" onClick={() => onSendWs?.('browser_tab', { op: 'next_tab' })}>
          <span className="dd-label-sm">Next Tab</span>
        </button>
        <button type="button" className="dd-glass-control dd-compact-btn" onClick={() => onSendWs?.('browser_tab', { op: 'new_tab' })}>
          <span className="dd-label-sm">New Tab</span>
        </button>
        <button type="button" className="dd-glass-control dd-compact-btn" onClick={() => onSendWs?.('browser_tab', { op: 'reopen_tab' })}>
          <span className="dd-label-sm">Reopen</span>
        </button>
        <button type="button" className="dd-glass-danger-button dd-compact-btn" onClick={() => onSendWs?.('browser_tab', { op: 'close_tab' })}>
          <span className="dd-label-sm">Close Tab</span>
        </button>
      </div>
      <div className="dd-row-xs">
        {[1, 2, 3, 4].map((n) => (
          <button
            key={n}
            type="button"
            className="dd-glass-control dd-compact-btn"
            style={{ flex: 1, justifyContent: 'center', height: 28 }}
            onClick={() => onSendWs?.('browser_tab', { op: `tab_${n}` })}
          >
            <span className="dd-label-sm">#{n}</span>
          </button>
        ))}
      </div>
    </GlassPanel>
  );
}

/**
 * Opt-in Clipboard History widget (memory-only, tap to copy back).
 */
export function ClipboardHistoryWidget({
  wsState,
  onSendWs,
}: {
  wsState?: WorkspaceStatePayload | null;
  onSendWs?: (type: string, payload: unknown) => void;
}) {
  const enabled = wsState?.clipboard_enabled ?? false;
  const items = wsState?.clipboard_items ?? [];

  return (
    <GlassPanel className="dd-card-compact" style={{ gap: 8, height: '100%' }}>
      <header className="dd-card-header">
        <span className="dd-label-lg dd-muted">CLIPBOARD HISTORY</span>
        <button
          type="button"
          className={enabled ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
          style={{ height: 26, padding: '0 10px' }}
          onClick={() => onSendWs?.('clipboard_toggle', { enabled: !enabled })}
        >
          <span className="dd-label-sm">{enabled ? 'Recording On' : 'Turn On'}</span>
        </button>
      </header>
      {!enabled ? (
        <p className="dd-body-md dd-muted" style={{ margin: 0, fontSize: 12 }}>
          Off for privacy. Turn on to keep the last 10 copied texts in memory.
        </p>
      ) : items.length === 0 ? (
        <p className="dd-body-md dd-muted" style={{ margin: 0, fontSize: 12 }}>
          Copy text on your PC to see it here.
        </p>
      ) : (
        <div className="dd-stack-xs" style={{ overflowY: 'auto', flex: 1 }}>
          {items.map((txt, idx) => (
            <button
              key={`${idx}_${txt.slice(0, 12)}`}
              type="button"
              className="dd-glass-control dd-compact-btn"
              style={{ justifyContent: 'flex-start', height: 'auto', padding: '6px 8px', textAlign: 'left' }}
              onClick={() => onSendWs?.('clipboard_copy', { index: idx })}
            >
              <span className="dd-body-md" style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', width: '100%' }}>
                {txt}
              </span>
            </button>
          ))}
        </div>
      )}
    </GlassPanel>
  );
}

/**
 * Computer Time widget showing today's top foreground apps.
 */
export function ComputerTimeWidget({ wsState }: { wsState?: WorkspaceStatePayload | null }) {
  const ct = wsState?.computer_time;
  const totalMin = Math.round((ct?.total_sec ?? 0) / 60);
  const apps = ct?.top_apps ?? [];

  return (
    <GlassPanel className="dd-card-compact" style={{ gap: 8, height: '100%' }}>
      <header className="dd-card-header">
        <span className="dd-label-lg dd-muted">COMPUTER TIME</span>
        <span className="dd-label-sm dd-accent dd-tabular-nums">{totalMin} min</span>
      </header>
      {apps.length === 0 ? (
        <p className="dd-body-md dd-muted" style={{ margin: 0, fontSize: 12 }}>
          Tracking foreground apps in this session...
        </p>
      ) : (
        <div className="dd-stack-xs">
          {apps.map((a) => (
            <div key={a.app} className="dd-row-sm" style={{ justifyContent: 'space-between' }}>
              <span className="dd-body-md" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '65%' }}>
                {a.app}
              </span>
              <span className="dd-label-sm dd-muted dd-tabular-nums">{Math.max(1, Math.round(a.seconds / 60))}m</span>
            </div>
          ))}
        </div>
      )}
    </GlassPanel>
  );
}

/**
 * Top Processes widget (read-only CPU & RAM list from live telemetry).
 */
export function ProcessesWidget({ stats }: { stats: StatsPayload | null }) {
  const procs = stats?.processes ?? [];
  return (
    <GlassPanel className="dd-card-compact" style={{ gap: 8, height: '100%' }}>
      <header className="dd-card-header">
        <span className="dd-label-lg dd-muted">TOP PROCESSES</span>
        <Icon name="activity" size={16} />
      </header>
      {procs.length === 0 ? (
        <p className="dd-body-md dd-muted">Waiting for process telemetry...</p>
      ) : (
        <div className="dd-stack-xs">
          {procs.map((p, idx) => (
            <div
              key={`${p.name}_${idx}`}
              className="dd-row-sm"
              style={{ justifyContent: 'space-between', alignItems: 'center' }}
            >
              <span className="dd-body-md" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '56%' }}>
                {p.name}
              </span>
              <span className="dd-label-sm dd-tabular-nums dd-muted">
                {p.cpu_pct.toFixed(0)}% · {Math.round(p.ram_mb)} MB
              </span>
            </div>
          ))}
        </div>
      )}
    </GlassPanel>
  );
}

/**
 * Discord Controls widget (allowlisted Ctrl+Shift+M mute / Ctrl+Shift+D deafen hotkeys).
 */
export function DiscordControlsWidget({
  pressedStates,
  onAction,
}: {
  pressedStates?: Record<string, boolean>;
  onAction?: (actionId: string) => void;
}) {
  const muted = Boolean(pressedStates?.discord_mute);
  const deafened = Boolean(pressedStates?.discord_deafen);

  return (
    <GlassPanel className="dd-card-compact" style={{ gap: 10, height: '100%', justifyContent: 'space-between' }}>
      <header className="dd-card-header">
        <span className="dd-label-lg dd-muted">DISCORD</span>
        <Icon name="mic" size={15} />
      </header>
      <p className="dd-body-md dd-muted" style={{ margin: 0, fontSize: 12 }}>
        Quick mute &amp; deafen hotkeys (Ctrl+Shift+M / D)
      </p>
      <div className="dd-row-sm" style={{ flex: 1, alignItems: 'stretch' }}>
        <button
          type="button"
          className={muted ? 'dd-glass-danger-button dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
          style={{ flex: 1, justifyContent: 'center', height: '100%', minHeight: 46 }}
          onClick={() => onAction?.('discord_mute')}
        >
          <Icon name="mic" size={18} />
          <span className="dd-label-sm">{muted ? 'Muted' : 'Mute'}</span>
        </button>
        <button
          type="button"
          className={deafened ? 'dd-glass-danger-button dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
          style={{ flex: 1, justifyContent: 'center', height: '100%', minHeight: 46 }}
          onClick={() => onAction?.('discord_deafen')}
        >
          <Icon name="volume_x" size={18} />
          <span className="dd-label-sm">{deafened ? 'Deafened' : 'Deafen'}</span>
        </button>
      </div>
    </GlassPanel>
  );
}

/**
 * Quick Note / Scratchpad widget configured in the Page Editor.
 */
export function NotesWidget({ label, text }: { label?: string; text?: string }) {
  return (
    <GlassPanel className="dd-card-compact" style={{ gap: 8, height: '100%' }}>
      <header className="dd-card-header">
        <span className="dd-label-lg dd-muted">{label || 'NOTE'}</span>
        <Icon name="note" size={16} />
      </header>
      <p className="dd-body-md" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
        {text || 'Edit this note in the PC Control Panel → Layout Editor.'}
      </p>
    </GlassPanel>
  );
}
