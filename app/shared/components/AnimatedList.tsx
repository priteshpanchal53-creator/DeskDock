import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

export interface AnimatedListEntry {
  id: string;
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
}

export interface AnimatedListProps<T extends AnimatedListEntry = AnimatedListEntry> {
  items: T[];
  onItemSelect?: (item: T, index: number, event: MouseEvent<HTMLElement>) => void;
  onReorder?: (fromIndex: number, toIndex: number) => void;
  showGradients?: boolean;
  enableArrowNavigation?: boolean;
  className?: string;
  maxHeight?: number | string;
}

/**
 * Animated List with gliding focus ring, scroll fade masks, and
 * bulletproof Pointer-Event FLIP drag-and-drop reordering (works reliably in Tauri WebView2).
 */
export function AnimatedList<T extends AnimatedListEntry = AnimatedListEntry>({
  items,
  onItemSelect,
  onReorder,
  showGradients = true,
  enableArrowNavigation = true,
  className = '',
  maxHeight,
}: AnimatedListProps<T>) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const prevTopsRef = useRef<Map<string, number>>(new Map());
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const onReorderRef = useRef(onReorder);
  onReorderRef.current = onReorder;

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    id: string;
    idx: number;
    startY: number;
    lastY: number;
    anchorTop: number;
  } | null>(null);
  const justDraggedRef = useRef(false);

  const [selectedIdx, setSelectedIdx] = useState<number>(-1);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [droppedId, setDroppedId] = useState<string | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState<number>(0);
  const [ring, setRing] = useState<{ top: number; height: number; visible: boolean }>({
    top: 0,
    height: 0,
    visible: false,
  });
  const [fadeTop, setFadeTop] = useState(false);
  const [fadeBottom, setFadeBottom] = useState(false);

  const snapshotPositions = (skipId?: string) => {
    const map = new Map<string, number>();
    itemsRef.current.forEach((it, idx) => {
      if (it.id === skipId) return;
      const el = itemRefs.current[idx];
      if (el) map.set(it.id, el.getBoundingClientRect().top);
    });
    prevTopsRef.current = map;
  };

  // FLIP animate neighboring rows smoothly whenever their vertical order changes
  useLayoutEffect(() => {
    const prev = prevTopsRef.current;
    if (prev.size === 0) return;
    items.forEach((it, idx) => {
      if (it.id === draggingId) return;
      const el = itemRefs.current[idx];
      const oldTop = prev.get(it.id);
      if (!el || oldTop === undefined) return;
      const newTop = el.getBoundingClientRect().top;
      const deltaY = oldTop - newTop;
      if (Math.abs(deltaY) < 1) return;
      el.animate(
        [
          { transform: `translate3d(0, ${deltaY.toFixed(1)}px, 0)` },
          { transform: 'translate3d(0, 0, 0)' },
        ],
        { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    });
    // Adjust anchor so the dragged item keeps glued to the cursor after layout reorder
    const ds = dragStateRef.current;
    if (ds && ds.active) {
      const draggedIdx = items.findIndex((x) => x.id === ds.id);
      const draggedEl = draggedIdx >= 0 ? itemRefs.current[draggedIdx] : null;
      if (draggedEl) {
        const curRect = draggedEl.getBoundingClientRect();
        const naturalTop = curRect.top - (ds.lastY - ds.anchorTop);
        const shift = ds.anchorTop - naturalTop;
        ds.anchorTop -= shift;
        setDragOffsetY(ds.lastY - ds.anchorTop);
      }
    }
    prevTopsRef.current = new Map();
  }, [items, draggingId]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds || e.pointerId !== ds.pointerId) return;
      const dy = e.clientY - ds.startY;
      if (!ds.active) {
        if (Math.abs(dy) < 5) return;
        ds.active = true;
        justDraggedRef.current = true;
        setDraggingId(ds.id);
      }
      ds.lastY = e.clientY;
      setDragOffsetY(e.clientY - ds.anchorTop);

      // Check vertical swap against neighboring rows
      const list = itemsRef.current;
      const reorder = onReorderRef.current;
      if (!reorder) return;

      const curIdx = list.findIndex((it) => it.id === ds.id);
      if (curIdx < 0) return;

      // Auto-scroll container near edges
      const scroller = scrollRef.current;
      if (scroller) {
        const sRect = scroller.getBoundingClientRect();
        if (e.clientY < sRect.top + 38) scroller.scrollTop -= 10;
        else if (e.clientY > sRect.bottom - 38) scroller.scrollTop += 10;
      }

      for (let i = 0; i < list.length; i += 1) {
        if (i === curIdx) continue;
        const el = itemRefs.current[i];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const mid = r.top + r.height / 2;
        if (i < curIdx && e.clientY < mid) {
          snapshotPositions(ds.id);
          reorder(curIdx, i);
          ds.idx = i;
          break;
        }
        if (i > curIdx && e.clientY > mid) {
          snapshotPositions(ds.id);
          reorder(curIdx, i);
          ds.idx = i;
          break;
        }
      }
    };

    const endDrag = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds || e.pointerId !== ds.pointerId) return;
      const wasActive = ds.active;
      const doneId = ds.id;
      dragStateRef.current = null;
      setDraggingId(null);
      setDragOffsetY(0);
      if (wasActive) {
        setDroppedId(doneId);
        window.setTimeout(() => setDroppedId((cur) => (cur === doneId ? null : cur)), 240);
        window.setTimeout(() => {
          justDraggedRef.current = false;
        }, 120);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
  }, []);

  const updateFades = () => {
    const el = scrollRef.current;
    if (!el) return;
    const nextTop = el.scrollTop > 4;
    const nextBottom = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
    setFadeTop((prev) => (prev === nextTop ? prev : nextTop));
    setFadeBottom((prev) => (prev === nextBottom ? prev : nextBottom));
  };

  useEffect(() => {
    updateFades();
  }, [items.length]);

  useLayoutEffect(() => {
    if (draggingId !== null || selectedIdx < 0 || selectedIdx >= items.length) {
      setRing((prev) => ({ ...prev, visible: false }));
      return;
    }
    const row = itemRefs.current[selectedIdx];
    if (!row) return;
    setRing({ top: row.offsetTop, height: row.offsetHeight, visible: true });
  }, [selectedIdx, items.length, draggingId]);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!enableArrowNavigation || items.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = selectedIdx < items.length - 1 ? selectedIdx + 1 : 0;
      setSelectedIdx(next);
      itemRefs.current[next]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const next = selectedIdx > 0 ? selectedIdx - 1 : items.length - 1;
      setSelectedIdx(next);
      itemRefs.current[next]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  };

  const handlePointerDown = (idx: number, id: string, e: ReactPointerEvent<HTMLDivElement>) => {
    if (!onReorder || e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, input, textarea, select, [data-no-drag="true"]')) return;
    dragStateRef.current = {
      active: false,
      pointerId: e.pointerId,
      id,
      idx,
      startY: e.clientY,
      lastY: e.clientY,
      anchorTop: e.clientY,
    };
  };

  return (
    <div
      className={`dd-al-shell ${className}`.trim()}
      onKeyDown={handleKeyDown}
      tabIndex={enableArrowNavigation ? 0 : undefined}
      onMouseLeave={() => setSelectedIdx(-1)}
    >
      <div
        ref={scrollRef}
        className="dd-al-scroll"
        style={{ maxHeight }}
        onScroll={updateFades}
      >
        <div
          className="dd-al-ring"
          aria-hidden="true"
          style={{
            transform: `translate3d(0, ${ring.top}px, 0)`,
            height: ring.height,
            opacity: ring.visible ? 1 : 0,
          }}
        />
        {items.map((item, idx) => {
          const isDragging = draggingId === item.id;
          const isDropped = droppedId === item.id;
          const active = idx === selectedIdx && draggingId === null;
          return (
            <div
              key={item.id}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              onPointerDown={(e) => handlePointerDown(idx, item.id, e)}
              data-active={active ? 'true' : 'false'}
              className={`dd-al-item ${onReorder ? 'dd-dnd-item' : ''} ${isDragging ? 'is-dragging' : ''} ${isDropped ? 'is-dropped' : ''}`.trim()}
              style={
                isDragging
                  ? {
                      transform: `translate3d(0, ${dragOffsetY.toFixed(1)}px, 0) scale(1.018)`,
                      transition: 'background-color 140ms ease, border-color 140ms ease, box-shadow 140ms ease',
                      touchAction: 'none',
                    }
                  : onReorder
                    ? { touchAction: 'none' }
                    : undefined
              }
              onMouseEnter={() => {
                if (draggingId === null) setSelectedIdx(idx);
              }}
              onClick={(e) => {
                if (justDraggedRef.current) return;
                setSelectedIdx(idx);
                onItemSelect?.(item, idx, e);
              }}
            >
              {onReorder && (
                <span className="dd-dnd-grip" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
              )}
              {item.icon && <div className="dd-al-icon">{item.icon}</div>}
              <div className="dd-al-body">
                <div className="dd-al-title">{item.title}</div>
                {item.description && <div className="dd-al-desc">{item.description}</div>}
              </div>
              {item.meta && <div className="dd-al-meta dd-tabular-nums">{item.meta}</div>}
              {item.trailing && (
                <div
                  className="dd-al-trailing"
                  data-no-drag="true"
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  {item.trailing}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {showGradients && (
        <>
          <div className={`dd-al-fade-top ${fadeTop ? 'is-visible' : ''}`} aria-hidden="true" />
          <div className={`dd-al-fade-bottom ${fadeBottom ? 'is-visible' : ''}`} aria-hidden="true" />
        </>
      )}
    </div>
  );
}
