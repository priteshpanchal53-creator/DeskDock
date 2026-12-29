import { useRef, useState, type MouseEvent, type ReactNode } from 'react';

export interface CtxMenuListProps {
  children: ReactNode;
}

/**
 * Lightweight hover-tracking container for DeskDock custom right-click menus.
 * Slides a single rounded pill smoothly behind whichever menu row is hovered.
 */
export function CtxMenuList({ children }: CtxMenuListProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const [pill, setPill] = useState<{ y: number; h: number; danger: boolean; visible: boolean }>({
    y: 0,
    h: 34,
    danger: false,
    visible: false,
  });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const list = listRef.current;
    if (!list) return;
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.dd-ctx-item');
    if (!btn || btn.disabled || !list.contains(btn)) {
      setPill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const lr = list.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    const y = br.top - lr.top;
    const h = br.height;
    const danger = btn.classList.contains('is-danger');
    setPill((prev) =>
      prev.visible && Math.abs(prev.y - y) < 0.5 && Math.abs(prev.h - h) < 0.5 && prev.danger === danger
        ? prev
        : { y, h, danger, visible: true },
    );
  };

  return (
    <div
      ref={listRef}
      className="dd-ctx-list"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPill((prev) => (prev.visible ? { ...prev, visible: false } : prev))}
    >
      <div
        aria-hidden="true"
        className={`dd-ctx-hover-pill ${pill.danger ? 'is-danger' : ''} ${pill.visible ? 'is-visible' : ''}`}
        style={{
          height: pill.h,
          transform: `translate3d(0, ${pill.y}px, 0)`,
        }}
      />
      {children}
    </div>
  );
}
