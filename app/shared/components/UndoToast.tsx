import { useEffect } from 'react';
import { createPortal } from 'react-dom';

export interface UndoToastProps {
  message: string | null;
  undoLabel?: string;
  durationMs?: number;
  onUndo: () => void;
  onDismiss: () => void;
}

/**
 * Compact 4-second frosted glass Undo toast rendered via portal so it never clips.
 */
export function UndoToast({
  message,
  undoLabel = 'Undo',
  durationMs = 4000,
  onUndo,
  onDismiss,
}: UndoToastProps) {
  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(id);
  }, [message, durationMs, onDismiss]);

  if (!message) return null;

  return createPortal(
    <div role="status" aria-live="polite" className="dd-undo-toast">
      <span className="dd-undo-toast-dot" aria-hidden="true" />
      <span className="dd-undo-toast-msg">{message}</span>
      <button type="button" className="dd-undo-toast-btn" onClick={onUndo}>
        {undoLabel}
      </button>
    </div>,
    document.body,
  );
}
