import { useRef, useState } from 'react';
import { Icon } from '../icons';
import type { MediaPayload, StatsPayload, WorkspaceStatePayload } from '../types';
import { AnimatedList } from './AnimatedList';
import { AnimatedMicToggleIcon, AnimatedVolumeToggleIcon } from './AnimatedToggleIcon';
import { GlassPanel } from './Primitives';
import { WaveformPlayer } from './WaveformPlayer';

export interface MediaPlayerWidgetProps {
  media?: MediaPayload | null;
  onAction?: (actionId: string) => void;
  onVolumeChange?: (volumePct: number) => void;
  title?: string;
}

/**
 * Now Playing / Media & Volume control widget powered by WaveformPlayer + MorphPlayPause.
 */
export function MediaPlayerWidget(props: MediaPlayerWidgetProps) {
  return <WaveformPlayer {...props} />;
}

/**
 * Smooth PC Trackpad widget with requestAnimationFrame delta batching (zero lag).
 */
export function TrackpadWidget({ onSendWs }: { onSendWs?: (type: string, payload: unknown) => void }) {
  const lastPos = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const accum = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const lastSentAt = useRef<number>(0);
  const flushTimer = useRef<number | null>(null);
  const scrollY = useRef<number | null>(null);

  const flushMove = () => {
    if (flushTimer.current !== null) {
      window.clearTimeout(flushTimer.current);
      flushTimer.current = null;
    }
    const ix = Math.trunc(accum.current.dx);
    const iy = Math.trunc(accum.current.dy);
    if (ix !== 0 || iy !== 0) {
      accum.current.dx -= ix;
      accum.current.dy -= iy;
      lastSentAt.current = performance.now();
      onSendWs?.('trackpad_move', { dx: ix, dy: iy });
    }
  };

  const queueMove = (dx: number, dy: number) => {
    accum.current.dx += dx;
    accum.current.dy += dy;
    const elapsed = performance.now() - lastSentAt.current;
    if (elapsed >= 8) {
      flushMove();
    } else if (flushTimer.current === null) {
      flushTimer.current = window.setTimeout(flushMove, Math.max(1, 8 - elapsed));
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
          data-no-page-swipe="true"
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
            const dx = (e.clientX - lastPos.current.x) * 2.25;
            const dy = (e.clientY - lastPos.current.y) * 2.25;
            lastPos.current.x = e.clientX;
            lastPos.current.y = e.clientY;
            if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1) {
              lastPos.current.moved = true;
              queueMove(dx, dy);
            }
          }}
          onPointerUp={() => {
            flushMove();
            if (lastPos.current && !lastPos.current.moved) {
              onSendWs?.('trackpad_click', { button: 'left' });
            }
            lastPos.current = null;
          }}
          onPointerCancel={() => {
            flushMove();
            lastPos.current = null;
          }}
        >
          <span className="dd-label-sm dd-muted" style={{ pointerEvents: 'none' }}>
            Drag to move · Tap to click
          </span>
        </div>

        <div
          className="dd-glass-input"
          data-no-page-swipe="true"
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
 * Remote PC Keyboard widget — sculpted 3D mechanical keycaps with quick combos,
 * editing/nav keys, wide spacebar, inverted-T arrow cluster & live send feedback.
 */
export function KeyboardWidget({ onSendWs }: { onSendWs?: (type: string, payload: unknown) => void }) {
  const [text, setText] = useState('');
  const [lastSent, setLastSent] = useState('');
  const clearTimerRef = useRef<number | null>(null);

  const flash = (label: string) => {
    setLastSent(label);
    if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
    clearTimerRef.current = window.setTimeout(() => setLastSent(''), 1100);
  };

  const sendText = () => {
    if (!text) return;
    onSendWs?.('keyboard_text', { text });
    flash(`Sent "${text.length > 14 ? `${text.slice(0, 14)}…` : text}"`);
    setText('');
  };

  const sendKey = (key: string, label: string) => {
    onSendWs?.('keyboard_key', { key });
    flash(label);
  };

  const combos = [
    { key: 'undo', label: 'Undo', sub: 'Ctrl+Z' },
    { key: 'copy', label: 'Copy', sub: 'Ctrl+C' },
    { key: 'paste', label: 'Paste', sub: 'Ctrl+V' },
    { key: 'cut', label: 'Cut', sub: 'Ctrl+X' },
    { key: 'select_all', label: 'Select All', sub: 'Ctrl+A' },
    { key: 'alt_tab', label: 'Switch', sub: 'Alt+Tab' },
  ] as const;

  const navKeys = [
    { key: 'esc', label: 'ESC' },
    { key: 'tab', label: 'TAB' },
    { key: 'home', label: 'HOME' },
    { key: 'end', label: 'END' },
    { key: 'delete', label: 'DEL' },
  ] as const;

  return (
    <GlassPanel className="dd-card-compact dd-kbd-deck" data-no-page-swipe="true">
      <header className="dd-card-header" style={{ flexShrink: 0 }}>
        <div className="dd-row-sm" style={{ alignItems: 'center' }}>
          <Icon name="keyboard" size={16} />
          <span className="dd-label-lg dd-muted">KEYBOARD</span>
        </div>
        <span
          className={`dd-kbd-status ${lastSent ? 'is-visible' : ''}`}
          aria-live="polite"
        >
          {lastSent || 'READY'}
        </span>
      </header>

      {/* Text input bar */}
      <div className="dd-kbd-input-row">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') sendText();
          }}
          placeholder="Type text to send to PC..."
          className="dd-glass-input dd-kbd-input"
        />
        {text && (
          <button
            type="button"
            className="dd-kbd-clear"
            aria-label="Clear text"
            onClick={() => setText('')}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        )}
        <button type="button" className="dd-glass-accent-button dd-kbd-send" onClick={sendText}>
          <span>Send</span>
        </button>
      </div>

      {/* Symmetric 3-row mechanical deck */}
      <div className="dd-kbd-body">
        {/* Row 1: Quick shortcut combos */}
        <div className="dd-kbd-row dd-kbd-combos">
          {combos.map((c) => (
            <button
              key={c.key}
              type="button"
              className="dd-kbd-key dd-kbd-combo"
              onClick={() => sendKey(c.key, c.sub)}
            >
              <span className="dd-kbd-key-main">{c.label}</span>
              <span className="dd-kbd-key-sub">{c.sub}</span>
            </button>
          ))}
        </div>

        {/* Row 2: Editing & navigation keys */}
        <div className="dd-kbd-row dd-kbd-nav">
          {navKeys.map((k) => (
            <button
              key={k.key}
              type="button"
              className="dd-kbd-key"
              onClick={() => sendKey(k.key, k.label)}
            >
              <span className="dd-kbd-key-main">{k.label}</span>
            </button>
          ))}
          <button
            type="button"
            className="dd-kbd-key"
            aria-label="Backspace"
            onClick={() => sendKey('backspace', 'BACKSPACE')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 5H9l-7 7 7 7h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z" />
              <line x1="17" y1="9" x2="11" y2="15" />
              <line x1="11" y1="9" x2="17" y2="15" />
            </svg>
          </button>
        </div>

        {/* Row 3: Spacebar + Enter + Inverted-T Arrow D-Pad */}
        <div className="dd-kbd-bottom">
          <button
            type="button"
            className="dd-kbd-key dd-kbd-space"
            onClick={() => sendKey('space', 'SPACE')}
          >
            <span className="dd-kbd-key-main">SPACE</span>
          </button>
          <button
            type="button"
            className="dd-kbd-key dd-kbd-enter"
            onClick={() => sendKey('enter', 'ENTER')}
          >
            <span className="dd-kbd-enter-inner">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="9 10 4 15 9 20" />
                <path d="M20 4v7a4 4 0 0 1-4 4H4" />
              </svg>
              <span>ENTER</span>
            </span>
          </button>
          <div className="dd-kbd-arrows" role="group" aria-label="Arrow keys">
            <button
              type="button"
              className="dd-kbd-key dd-kbd-arrow-up"
              aria-label="Up arrow"
              onClick={() => sendKey('up', 'UP')}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="18 15 12 9 6 15" />
              </svg>
            </button>
            <button
              type="button"
              className="dd-kbd-key dd-kbd-arrow-left"
              aria-label="Left arrow"
              onClick={() => sendKey('left', 'LEFT')}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
            <button
              type="button"
              className="dd-kbd-key dd-kbd-arrow-down"
              aria-label="Down arrow"
              onClick={() => sendKey('down', 'DOWN')}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
            <button
              type="button"
              className="dd-kbd-key dd-kbd-arrow-right"
              aria-label="Right arrow"
              onClick={() => sendKey('right', 'RIGHT')}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </GlassPanel>
  );
}

/**
 * Audio Output / Input (Mic) & Webcam selector widget — dense balanced layout.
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
    <GlassPanel className="dd-card-compact dd-dense-widget" style={{ overflowY: 'auto' }}>
      <header className="dd-card-header">
        <div className="dd-row-sm" style={{ alignItems: 'center' }}>
          <Icon name="volume_2" size={15} />
          <span className="dd-label-lg dd-muted">AUDIO &amp; CAMERA</span>
        </div>
        <button
          type="button"
          className={micMuted ? 'dd-glass-danger-button dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
          style={{ height: 28, padding: '0 10px' }}
          onClick={() => {
            const next = !micMuted;
            setMicMuted(next);
            onSendWs?.('audio_mute_mic', { muted: next });
          }}
        >
          <AnimatedMicToggleIcon muted={micMuted} size={14} />
          <span className="dd-label-sm">{micMuted ? 'Mic Muted' : 'Mute Mic'}</span>
        </button>
      </header>

      <div className="dd-dense-sections">
        <div className="dd-dense-group">
          <span className="dd-label-sm dd-muted">OUTPUT · SPEAKERS &amp; HEADPHONES</span>
          <div className="dd-audio-chip-grid">
            {outputs.length === 0 ? (
              <span className="dd-body-md dd-muted">No output devices detected</span>
            ) : (
              outputs.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  title={d.name}
                  className={d.is_default ? 'dd-audio-chip is-active' : 'dd-audio-chip'}
                  onClick={() => onSendWs?.('audio_select', { device_id: d.id })}
                >
                  <span className="dd-audio-chip-dot" aria-hidden="true" />
                  <span className="dd-audio-chip-label dd-truncate">{d.name}</span>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="dd-dense-group">
          <span className="dd-label-sm dd-muted">INPUT · MICROPHONE</span>
          <div className="dd-audio-chip-grid">
            {inputs.length === 0 ? (
              <span className="dd-body-md dd-muted">No microphones detected</span>
            ) : (
              inputs.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  title={d.name}
                  className={d.is_default ? 'dd-audio-chip is-active' : 'dd-audio-chip'}
                  onClick={() => onSendWs?.('audio_select', { device_id: d.id })}
                >
                  <span className="dd-audio-chip-dot" aria-hidden="true" />
                  <span className="dd-audio-chip-label dd-truncate">{d.name}</span>
                </button>
              ))
            )}
          </div>
        </div>

        {webcams.length > 0 && (
          <div className="dd-dense-group">
            <span className="dd-label-sm dd-muted">WEBCAM</span>
            <div className="dd-audio-chip" title={webcams.map((c) => c.name).join(', ')}>
              <Icon name="camera" size={13} />
              <span className="dd-audio-chip-label dd-truncate">{webcams.map((c) => c.name).join(', ')}</span>
            </div>
          </div>
        )}
      </div>
    </GlassPanel>
  );
}

/**
 * Browser Tab Switcher command deck (Chrome / Edge / Firefox) — zero blank space.
 */
export function BrowserTabsWidget({
  wsState,
  onSendWs,
}: {
  wsState?: WorkspaceStatePayload | null;
  onSendWs?: (type: string, payload: unknown) => void;
}) {
  const sendTab = (op: string) => onSendWs?.('browser_tab', { op });

  return (
    <GlassPanel className="dd-card-compact dd-dense-widget dd-browser-deck">
      <header className="dd-card-header" style={{ flexShrink: 0 }}>
        <div className="dd-row-sm" style={{ alignItems: 'center' }}>
          <Icon name="globe" size={16} />
          <span className="dd-label-lg dd-muted">BROWSER TABS</span>
        </div>
        <span className="dd-browser-win-pill" title={wsState?.active_window || 'Chrome / Edge'}>
          <span className="dd-browser-status-dot" aria-hidden="true" />
          <span className="dd-truncate">{wsState?.active_window || 'Chrome / Edge'}</span>
        </span>
      </header>

      <div className="dd-browser-body">
        {/* Row 1: Symmetric Prev / Next hero cards */}
        <div className="dd-browser-primary">
          <button type="button" className="dd-kbd-key dd-browser-nav-card" onClick={() => sendTab('prev_tab')}>
            <span className="dd-browser-nav-title">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Prev Tab</span>
            </span>
            <span className="dd-kbd-key-sub">Ctrl + Shift + Tab</span>
          </button>
          <button type="button" className="dd-kbd-key dd-kbd-enter dd-browser-nav-card" onClick={() => sendTab('next_tab')}>
            <span className="dd-browser-nav-title">
              <span>Next Tab</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </span>
            <span className="dd-kbd-key-sub">Ctrl + Tab</span>
          </button>
        </div>

        {/* Row 2: Symmetric quick tab actions */}
        <div className="dd-browser-actions">
          <button type="button" className="dd-kbd-key dd-browser-act-card" onClick={() => sendTab('new_tab')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <span className="dd-kbd-key-main">New Tab</span>
          </button>
          <button type="button" className="dd-kbd-key dd-browser-act-card" onClick={() => sendTab('reopen_tab')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="1 4 1 10 7 10" />
              <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
            </svg>
            <span className="dd-kbd-key-main">Reopen</span>
          </button>
          <button type="button" className="dd-kbd-key dd-browser-act-card is-danger" onClick={() => sendTab('close_tab')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            <span className="dd-kbd-key-main">Close Tab</span>
          </button>
        </div>

        {/* Rows 3–4: Symmetric 4×2 direct Tab 1–8 jump grid */}
        <div className="dd-browser-jump-grid" role="group" aria-label="Jump to browser tab">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <button
              key={n}
              type="button"
              className="dd-kbd-key dd-browser-jump-btn"
              onClick={() => sendTab(`tab_${n}`)}
            >
              <span className="dd-browser-jump-num">{n}</span>
              <span className="dd-kbd-key-sub">TAB {n}</span>
            </button>
          ))}
        </div>
      </div>
    </GlassPanel>
  );
}

/**
 * Opt-in Clipboard History widget (memory-only, tap any item to copy back to PC).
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
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const handleCopy = (idx: number) => {
    onSendWs?.('clipboard_copy', { index: idx });
    setCopiedIdx(idx);
    window.setTimeout(() => setCopiedIdx((cur) => (cur === idx ? null : cur)), 1000);
  };

  return (
    <GlassPanel className="dd-card-compact dd-dense-widget">
      <header className="dd-card-header">
        <div className="dd-row-sm" style={{ alignItems: 'center' }}>
          <Icon name="clipboard" size={15} />
          <span className="dd-label-lg dd-muted">CLIPBOARD</span>
          <span className="dd-studio-count-badge dd-tabular-nums" style={{ fontSize: 10 }}>
            {items.length}
          </span>
        </div>
        <button
          type="button"
          className={enabled ? 'dd-glass-accent-button dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
          style={{ height: 28, padding: '0 12px' }}
          onClick={() => onSendWs?.('clipboard_toggle', { enabled: !enabled })}
        >
          <span className="dd-label-sm">{enabled ? 'Recording On' : 'Turn On'}</span>
        </button>
      </header>

      {!enabled ? (
        <div className="dd-empty-fill">
          <div className="dd-tile-pedestal" style={{ width: 52, height: 52, color: 'var(--color-accent)' }}>
            <Icon name="clipboard" size={24} />
          </div>
          <span className="dd-title-md">Clipboard History is Off</span>
          <p className="dd-body-md dd-muted" style={{ margin: 0, maxWidth: 260, textAlign: 'center', fontSize: 12.5 }}>
            Off for privacy. Turn on to keep your last 10 copied texts in memory and tap to copy back.
          </p>
          <button
            type="button"
            className="dd-glass-accent-button dd-compact-btn"
            style={{ height: 34, padding: '0 18px' }}
            onClick={() => onSendWs?.('clipboard_toggle', { enabled: true })}
          >
            <span className="dd-label-sm">Enable Clipboard Sync</span>
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="dd-empty-fill">
          <div className="dd-tile-pedestal" style={{ width: 52, height: 52, color: 'var(--color-accent)' }}>
            <Icon name="clipboard" size={24} />
          </div>
          <span className="dd-title-md">Waiting for copies...</span>
          <p className="dd-body-md dd-muted" style={{ margin: 0, maxWidth: 240, textAlign: 'center', fontSize: 12.5 }}>
            Copy any text on your PC (Ctrl+C) and it will appear here instantly.
          </p>
        </div>
      ) : (
        <>
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            <AnimatedList
              items={items.map((txt, idx) => ({
                id: `${idx}_${txt.slice(0, 12)}`,
                icon: <Icon name="clipboard" size={14} />,
                title: txt,
                meta: copiedIdx === idx ? 'COPIED ✓' : `#${idx + 1}`,
              }))}
              onItemSelect={(_, idx) => handleCopy(idx)}
            />
          </div>
          <div className="dd-clip-footer">
            <span className="dd-label-sm dd-muted" style={{ fontSize: 10 }}>
              Tap any clip to copy back to PC
            </span>
            <span className="dd-label-sm dd-accent dd-tabular-nums" style={{ fontSize: 10 }}>
              {items.length} / 10
            </span>
          </div>
        </>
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
    <GlassPanel className="dd-card-compact dd-dense-widget">
      <header className="dd-card-header">
        <div className="dd-row-sm" style={{ alignItems: 'center' }}>
          <Icon name="clock" size={15} />
          <span className="dd-label-lg dd-muted">COMPUTER TIME</span>
        </div>
        <span className="dd-studio-count-badge dd-tabular-nums">{totalMin} min</span>
      </header>
      {apps.length === 0 ? (
        <div className="dd-empty-fill">
          <div className="dd-tile-pedestal" style={{ width: 46, height: 46, color: 'var(--color-accent)' }}>
            <Icon name="activity" size={22} />
          </div>
          <p className="dd-body-md dd-muted" style={{ margin: 0, fontSize: 12.5, textAlign: 'center' }}>
            Tracking foreground apps in this session...
          </p>
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <AnimatedList
            items={apps.map((a) => ({
              id: a.app,
              icon: <Icon name="activity" size={14} />,
              title: a.app,
              meta: `${Math.max(1, Math.round(a.seconds / 60))}m`,
            }))}
            enableArrowNavigation={false}
          />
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
    <GlassPanel className="dd-card-compact dd-dense-widget">
      <header className="dd-card-header">
        <div className="dd-row-sm" style={{ alignItems: 'center' }}>
          <Icon name="cpu" size={15} />
          <span className="dd-label-lg dd-muted">TOP PROCESSES</span>
        </div>
        <span className="dd-studio-count-badge dd-tabular-nums">{procs.length}</span>
      </header>
      {procs.length === 0 ? (
        <div className="dd-empty-fill">
          <div className="dd-tile-pedestal" style={{ width: 46, height: 46, color: 'var(--color-accent)' }}>
            <Icon name="activity" size={22} />
          </div>
          <p className="dd-body-md dd-muted" style={{ margin: 0, fontSize: 12.5 }}>
            Waiting for process telemetry...
          </p>
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <AnimatedList
            items={procs.map((p, idx) => ({
              id: `${p.name}_${idx}`,
              icon: <Icon name="cpu" size={14} />,
              title: p.name,
              meta: `${p.cpu_pct.toFixed(0)}% · ${Math.round(p.ram_mb)} MB`,
            }))}
            enableArrowNavigation={false}
          />
        </div>
      )}
    </GlassPanel>
  );
}

/**
 * Discord Controls widget — full-height studio command deck with tall sculpted
 * animated tiles, live state badges, and hotkey caps (zero dead space).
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
    <GlassPanel className="dd-card-compact dd-dense-widget dd-discord-deck">
      <header className="dd-card-header">
        <div className="dd-row-sm" style={{ alignItems: 'center' }}>
          <AnimatedMicToggleIcon muted={muted} size={15} style={{ color: muted ? 'var(--color-warning-red)' : 'var(--color-accent)' }} />
          <span className="dd-label-lg dd-muted">DISCORD CONTROLS</span>
        </div>
        <span className="dd-studio-count-badge" style={{ fontSize: 9.5 }}>HOTKEYS</span>
      </header>

      <div className="dd-discord-tiles">
        <button
          type="button"
          className={`dd-discord-tile ${muted ? 'is-danger' : ''}`}
          aria-pressed={muted}
          onClick={() => onAction?.('discord_mute')}
        >
          <span className="dd-discord-tile-icon">
            <AnimatedMicToggleIcon muted={muted} size={30} />
          </span>
          <span className="dd-discord-tile-label">{muted ? 'Muted' : 'Mute'}</span>
          <span className={`dd-discord-tile-pill ${muted ? 'is-danger' : ''}`}>
            {muted ? 'MIC OFF' : 'MIC LIVE'}
          </span>
          <span className="dd-kbd-key-sub">Ctrl+Shift+M</span>
        </button>

        <button
          type="button"
          className={`dd-discord-tile ${deafened ? 'is-danger' : ''}`}
          aria-pressed={deafened}
          onClick={() => onAction?.('discord_deafen')}
        >
          <span className="dd-discord-tile-icon">
            <AnimatedVolumeToggleIcon muted={deafened} size={30} />
          </span>
          <span className="dd-discord-tile-label">{deafened ? 'Deafened' : 'Deafen'}</span>
          <span className={`dd-discord-tile-pill ${deafened ? 'is-danger' : ''}`}>
            {deafened ? 'AUDIO OFF' : 'AUDIO ON'}
          </span>
          <span className="dd-kbd-key-sub">Ctrl+Shift+D</span>
        </button>

        <button
          type="button"
          className="dd-discord-tile is-leave"
          onClick={() => onAction?.('discord_leave')}
        >
          <span className="dd-discord-tile-icon">
            <Icon name="phone_off" size={28} />
          </span>
          <span className="dd-discord-tile-label">Leave Call</span>
          <span className="dd-discord-tile-pill is-danger">DISCONNECT</span>
          <span className="dd-kbd-key-sub">Ctrl+Shift+L</span>
        </button>
      </div>
    </GlassPanel>
  );
}

/**
 * Full Discord widget: live PC app status, balanced controls, and equal-height info cards.
 */
export function DiscordWidget({
  wsState,
  pressedStates,
  onAction,
}: {
  wsState?: WorkspaceStatePayload | null;
  pressedStates?: Record<string, boolean>;
  onAction?: (actionId: string) => void;
}) {
  const running = Boolean(wsState?.discord?.running);
  const muted = Boolean(pressedStates?.discord_mute);
  const deafened = Boolean(pressedStates?.discord_deafen);

  return (
    <GlassPanel className="dd-card-compact dd-dense-widget">
      <header className="dd-card-header">
        <div className="dd-row-sm" style={{ alignItems: 'center' }}>
          <span className="dd-label-lg dd-muted">DISCORD</span>
          <span
            className="dd-dot"
            style={{ backgroundColor: running ? 'var(--color-accent-emerald)' : 'var(--color-warning-red)' }}
            aria-hidden="true"
          />
          <span className="dd-label-sm" style={{ color: running ? 'var(--color-accent-emerald)' : 'var(--color-on-surface-subtle)', fontSize: 10 }}>
            {running ? 'RUNNING' : 'OFFLINE'}
          </span>
        </div>
        <AnimatedMicToggleIcon muted={muted} size={15} />
      </header>

      <div className="dd-discord-compact-row">
        <button
          type="button"
          className={`dd-kbd-key ${muted ? 'dd-discord-btn-danger' : ''}`}
          style={{ height: 38 }}
          onClick={() => onAction?.('discord_mute')}
        >
          <span className="dd-row-xs" style={{ alignItems: 'center', gap: 5 }}>
            <AnimatedMicToggleIcon muted={muted} size={14} />
            <span>{muted ? 'Muted' : 'Mute'}</span>
          </span>
        </button>
        <button
          type="button"
          className={`dd-kbd-key ${deafened ? 'dd-discord-btn-danger' : ''}`}
          style={{ height: 38 }}
          onClick={() => onAction?.('discord_deafen')}
        >
          <span className="dd-row-xs" style={{ alignItems: 'center', gap: 5 }}>
            <AnimatedVolumeToggleIcon muted={deafened} size={14} />
            <span>{deafened ? 'Deaf' : 'Deafen'}</span>
          </span>
        </button>
        <button
          type="button"
          className="dd-kbd-key dd-discord-btn-danger"
          style={{ height: 38 }}
          onClick={() => onAction?.('discord_leave')}
        >
          <span>Leave</span>
        </button>
      </div>

      <div className="dd-discord-info-grid">
        <div className="dd-discord-info-card">
          <span className="dd-label-sm dd-muted">VOICE CHANNELS</span>
          <p className="dd-body-md dd-muted" style={{ margin: 0, fontSize: 11.5, lineHeight: 1.35 }}>
            {running
              ? 'Discord is active on your PC. Hotkeys are ready.'
              : 'Launch Discord on your PC to enable voice controls.'}
          </p>
        </div>
        <div className="dd-discord-info-card">
          <span className="dd-label-sm dd-muted">RECENT NOTIFICATIONS</span>
          <p className="dd-body-md dd-muted" style={{ margin: 0, fontSize: 11.5, lineHeight: 1.35 }}>
            No unread Discord notifications yet.
          </p>
        </div>
      </div>
    </GlassPanel>
  );
}

/**
 * Quick Note / Scratchpad widget configured in the Page Editor.
 */
export function NotesWidget({ label, text }: { label?: string; text?: string }) {
  return (
    <GlassPanel className="dd-card-compact dd-dense-widget">
      <header className="dd-card-header">
        <div className="dd-row-sm" style={{ alignItems: 'center' }}>
          <Icon name="note" size={15} />
          <span className="dd-label-lg dd-muted">{label || 'NOTE'}</span>
        </div>
      </header>
      <div className="dd-discord-info-card" style={{ flex: 1, justifyContent: text ? 'flex-start' : 'center', alignItems: text ? 'flex-start' : 'center' }}>
        <p className="dd-body-md" style={{ whiteSpace: 'pre-wrap', margin: 0, color: text ? 'var(--color-on-surface)' : 'var(--color-on-surface-muted)', textAlign: text ? 'left' : 'center' }}>
          {text || 'Edit this note in PC Control Panel → Layout Editor.'}
        </p>
      </div>
    </GlassPanel>
  );
}
