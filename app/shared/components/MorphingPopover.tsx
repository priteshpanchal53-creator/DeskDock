import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';

export interface MorphingPopoverContextValue {
  open: boolean;
  setOpen: (next: boolean) => void;
  toggle: () => void;
  close: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  contentId: string;
  transitionMs: number;
}

const MorphingPopoverContext = createContext<MorphingPopoverContextValue | null>(null);

export function useMorphingPopover(): MorphingPopoverContextValue {
  const ctx = useContext(MorphingPopoverContext);
  if (!ctx) {
    throw new Error('MorphingPopover sub-components must be rendered inside <MorphingPopover>.');
  }
  return ctx;
}

export interface MorphingPopoverProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  transitionMs?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

/**
 * Pure-GPU Morphing Popover inspired by motion-primitives `morphing-popover`.
 * Expands directly from the trigger button's screen rectangle via FLIP compositor
 * transform + border-radius interpolation, with zero extra dependencies or layout thrash.
 */
export function MorphingPopover({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  transitionMs = 260,
  className = '',
  style,
  children,
}: MorphingPopoverProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const contentId = useId();
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  const toggle = useCallback(() => setOpen(!open), [open, setOpen]);
  const close = useCallback(() => setOpen(false), [setOpen]);

  return (
    <MorphingPopoverContext.Provider
      value={{ open, setOpen, toggle, close, triggerRef, contentId, transitionMs }}
    >
      <div className={`dd-morph-popover-root ${className}`.trim()} style={style}>
        {children}
      </div>
    </MorphingPopoverContext.Provider>
  );
}

export interface MorphingPopoverTriggerProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
  ariaHasPopup?: 'dialog' | 'listbox' | 'menu' | true | false;
  title?: string;
}

export function MorphingPopoverTrigger({
  children,
  className = '',
  style,
  ariaLabel,
  ariaHasPopup = 'listbox',
  title,
}: MorphingPopoverTriggerProps) {
  const { open, toggle, triggerRef, contentId } = useMorphingPopover();

  return (
    <button
      ref={triggerRef}
      type="button"
      aria-haspopup={ariaHasPopup}
      aria-expanded={open}
      aria-controls={open ? contentId : undefined}
      aria-label={ariaLabel}
      title={title}
      onClick={toggle}
      className={`dd-morph-popover-trigger ${open ? 'is-morphed-open' : ''} ${className}`.trim()}
      style={style}
    >
      {children}
    </button>
  );
}

export interface MorphingPopoverContentProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  align?: 'start' | 'center' | 'end';
  minWidth?: number;
  maxWidth?: number;
  role?: 'dialog' | 'listbox' | 'menu';
  ariaLabel?: string;
}

interface PlacedRect {
  left: number;
  top: number;
  dx: number;
  dy: number;
  sx: number;
  sy: number;
  width: number;
  height: number;
  radius: number;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  );
}

function computePlacement(
  triggerEl: HTMLElement,
  contentEl: HTMLElement,
  align: 'start' | 'center' | 'end',
  minWidth: number,
  maxWidth: number,
): PlacedRect {
  const tr = triggerEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 12;

  const targetW = Math.min(maxWidth, vw - pad * 2, Math.max(minWidth, tr.width, contentEl.offsetWidth));
  const targetH = Math.min(vh - pad * 2, contentEl.offsetHeight);

  let left = tr.left;
  if (align === 'center') {
    left = tr.left + (tr.width - targetW) / 2;
  } else if (align === 'end') {
    left = tr.right - targetW;
  }
  left = Math.max(pad, Math.min(left, vw - targetW - pad));

  let top = tr.top;
  if (top + targetH > vh - pad) {
    // Flip upward anchored to trigger bottom when near viewport bottom
    top = Math.max(pad, tr.bottom - targetH);
  }

  const parsedRadius = parseFloat(window.getComputedStyle(triggerEl).borderTopLeftRadius || '12');
  const radius = Number.isFinite(parsedRadius) ? Math.min(parsedRadius, Math.min(tr.width, tr.height) / 2) : 12;

  return {
    left,
    top,
    dx: tr.left - left,
    dy: tr.top - top,
    sx: Math.max(0.18, tr.width / Math.max(1, targetW)),
    sy: Math.max(0.18, tr.height / Math.max(1, targetH)),
    width: targetW,
    height: targetH,
    radius,
  };
}

export function MorphingPopoverContent({
  children,
  className = '',
  style,
  align = 'center',
  minWidth = 216,
  maxWidth = 360,
  role = 'listbox',
  ariaLabel,
}: MorphingPopoverContentProps) {
  const { open, close, triggerRef, contentId, transitionMs } = useMorphingPopover();
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [rendered, setRendered] = useState(open);
  const [phase, setPhase] = useState<'opening' | 'open' | 'closing'>('opening');
  const placedRef = useRef<PlacedRect | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (open) {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      if (!rendered) {
        setPhase('opening');
        setRendered(true);
      }
      return;
    }

    if (!rendered) return;
    const el = contentRef.current;
    const trigger = triggerRef.current;
    const reduced = prefersReducedMotion();
    const exitMs = reduced ? 0 : Math.max(140, Math.round(transitionMs * 0.68));

    if (!el || !trigger || reduced) {
      setRendered(false);
      return;
    }

    const rect = placedRef.current ?? computePlacement(trigger, el, align, minWidth, maxWidth);
    const tr = trigger.getBoundingClientRect();
    const dx = tr.left - rect.left;
    const dy = tr.top - rect.top;
    const sx = Math.max(0.18, tr.width / Math.max(1, rect.width));
    const sy = Math.max(0.18, tr.height / Math.max(1, rect.height));

    setPhase('closing');
    el.style.transition = `transform ${exitMs}ms cubic-bezier(0.4, 0, 0.2, 1), opacity ${exitMs}ms ease, border-radius ${exitMs}ms cubic-bezier(0.4, 0, 0.2, 1)`;
    el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
    el.style.borderRadius = `${rect.radius}px`;
    el.style.opacity = '0';

    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setRendered(false);
    }, exitMs + 16);
  }, [open, rendered, triggerRef, align, minWidth, maxWidth, transitionMs]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useLayoutEffect(() => {
    if (!rendered || !open) return;
    const el = contentRef.current;
    const trigger = triggerRef.current;
    if (!el || !trigger) return;

    const minW = Math.max(minWidth, trigger.getBoundingClientRect().width);
    el.style.transition = 'none';
    el.style.transform = 'none';
    el.style.left = '0px';
    el.style.top = '0px';
    el.style.minWidth = `${minW}px`;
    el.style.maxWidth = `${maxWidth}px`;

    const rect = computePlacement(trigger, el, align, minW, maxWidth);
    placedRef.current = rect;

    el.style.left = `${rect.left}px`;
    el.style.top = `${rect.top}px`;
    el.style.width = `${rect.width}px`;
    el.style.transformOrigin = 'top left';

    if (prefersReducedMotion()) {
      el.style.opacity = '1';
      el.style.borderRadius = '16px';
      setPhase('open');
      return;
    }

    el.style.transform = `translate3d(${rect.dx}px, ${rect.dy}px, 0) scale(${rect.sx}, ${rect.sy})`;
    el.style.borderRadius = `${rect.radius}px`;
    el.style.opacity = '0.68';
    // Commit starting frame before enabling GPU compositor transition
    void el.offsetWidth;

    el.style.transition = `transform ${transitionMs}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${Math.round(transitionMs * 0.55)}ms ease, border-radius ${transitionMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;
    el.style.transform = 'translate3d(0, 0, 0) scale(1, 1)';
    el.style.borderRadius = '16px';
    el.style.opacity = '1';
    setPhase('open');
  }, [rendered, open, triggerRef, align, minWidth, maxWidth, transitionMs]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (contentRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
        triggerRef.current?.focus();
      }
    };
    const onResize = () => close();
    const onScroll = (e: Event) => {
      if (contentRef.current && e.target instanceof Node && contentRef.current.contains(e.target)) {
        return;
      }
      close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, close, triggerRef]);

  if (!rendered) return null;

  return createPortal(
    <div
      ref={contentRef}
      id={contentId}
      role={role}
      aria-label={ariaLabel}
      data-phase={phase}
      className={`dd-morph-popover-content ${className}`.trim()}
      style={style}
    >
      <div className="dd-morph-popover-inner" data-phase={phase}>
        {children}
      </div>
    </div>,
    document.body,
  );
}
