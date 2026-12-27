import React, { useEffect, useRef, useState } from 'react';

export type NotchOption = {
  id: string;
  label: React.ReactNode;
  icon?: React.ReactNode;
};

export type NotchItem = {
  id: string;
  label: React.ReactNode;
  icon?: React.ReactNode;
  options: NotchOption[];
  value?: string;
  defaultValue?: string;
  showValue?: boolean;
  onChange?: (optionId: string, option: NotchOption) => void;
};

export interface NotchMenuProps {
  items: NotchItem[];
  onItemChange?: (itemId: string, optionId: string, option: NotchOption) => void;
  closeOnSelect?: boolean;
  showSelectedValue?: boolean;
  showDividers?: boolean;
  accentColor?: string;
  className?: string;
}

function NotchDivider() {
  return (
    <span
      aria-hidden="true"
      style={{
        width: 1,
        height: 18,
        margin: '0 2px',
        flexShrink: 0,
        backgroundImage:
          'repeating-linear-gradient(180deg, rgba(255,255,255,0.28) 0px, rgba(255,255,255,0.28) 2px, transparent 2px, transparent 5px)',
      }}
    />
  );
}

/**
 * Dynamic Island / Notch dropdown menu (adapted from @aceternity/notch with anime.js v5).
 * Displays compact grouped pill triggers that smoothly morph open into a staggered glass listbox.
 */
export function NotchMenu({
  items,
  onItemChange,
  closeOnSelect = true,
  showSelectedValue = true,
  showDividers = true,
  accentColor = 'var(--color-accent)',
  className = '',
}: NotchMenuProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [openItemId, setOpenItemId] = useState<string | null>(null);
  const [internalSelected, setInternalSelected] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const item of items) {
      if (item.value === undefined) {
        map[item.id] = item.defaultValue ?? item.options[0]?.id ?? '';
      }
    }
    return map;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenItemId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!openItemId) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpenItemId(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [openItemId]);

  const getSelectedId = (item: NotchItem) =>
    item.value ?? internalSelected[item.id] ?? item.options[0]?.id;

  const getSelectedOption = (item: NotchItem) =>
    item.options.find((o) => o.id === getSelectedId(item));

  const handleSelect = (item: NotchItem, option: NotchOption) => {
    if (item.value === undefined) {
      setInternalSelected((prev) => ({ ...prev, [item.id]: option.id }));
    }
    item.onChange?.(option.id, option);
    onItemChange?.(item.id, option.id, option);
    if (closeOnSelect) setOpenItemId(null);
  };

  const openItem = items.find((i) => i.id === openItemId) ?? null;

  return (
    <div
      ref={rootRef}
      className={className}
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', zIndex: 40 }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 2,
          padding: 4,
          borderRadius: 999,
          backgroundColor: 'rgba(10, 11, 15, 0.96)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow:
            'inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 12px 28px -10px rgba(0, 0, 0, 0.72)',
        }}
      >
        {items.map((item, idx) => {
          const selected = getSelectedOption(item);
          const isOpen = openItemId === item.id;
          const isLast = idx === items.length - 1;

          return (
            <React.Fragment key={item.id}>
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                onClick={() => setOpenItemId(isOpen ? null : item.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '6px 12px',
                  borderRadius: 999,
                  border: 'none',
                  backgroundColor: isOpen ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
                  color: isOpen ? 'var(--color-on-surface)' : 'var(--color-on-surface-muted)',
                  fontSize: 12,
                  fontWeight: 500,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  transition: 'background-color 160ms ease, color 160ms ease',
                }}
              >
                {item.icon ? (
                  <span style={{ display: 'inline-flex', color: accentColor }}>
                    {item.icon}
                  </span>
                ) : null}
                <span style={{ color: 'var(--color-on-surface)', fontWeight: 600 }}>{item.label}</span>
                {(item.showValue ?? showSelectedValue) && selected ? (
                  <span
                    style={{
                      color: 'var(--color-on-surface-muted)',
                      padding: '1px 7px',
                      borderRadius: 999,
                      backgroundColor: 'rgba(255, 255, 255, 0.06)',
                      fontSize: 11,
                    }}
                  >
                    {selected.label}
                  </span>
                ) : null}
              </button>
              {showDividers && !isLast ? <NotchDivider /> : null}
            </React.Fragment>
          );
        })}
      </div>

      {openItem && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 10px)',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 60,
          }}
        >
          <div
            role="listbox"
            className="dd-notch-panel-enter"
            aria-label={typeof openItem.label === 'string' ? openItem.label : openItem.id}
            style={{
              minWidth: 212,
              padding: 6,
              borderRadius: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
              backgroundColor: 'rgba(10, 11, 15, 0.97)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              borderBottomColor: 'rgba(var(--color-teal-rgb), 0.24)',
              boxShadow:
                'inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 22px 48px -12px rgba(0, 0, 0, 0.82)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
            }}
          >
            {openItem.options.map((option) => {
              const active = option.id === getSelectedId(openItem);
              return (
                <button
                  key={option.id}
                  role="option"
                  aria-selected={active}
                  type="button"
                  onClick={() => handleSelect(openItem, option)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 18,
                    padding: '8px 12px',
                    borderRadius: 10,
                    border: active ? `1px solid rgba(var(--color-teal-rgb), 0.42)` : '1px solid transparent',
                    backgroundColor: active ? `rgba(var(--color-teal-rgb), 0.14)` : 'transparent',
                    color: active ? 'var(--color-on-surface)' : 'var(--color-on-surface-muted)',
                    fontSize: 12.5,
                    fontWeight: active ? 600 : 500,
                    textAlign: 'left',
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                    transition: 'background-color 140ms ease, color 140ms ease',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                    {option.icon ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center' }}>{option.icon}</span>
                    ) : null}
                    <span>{option.label}</span>
                  </span>
                  {active ? (
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: 999,
                        backgroundColor: accentColor,
                        boxShadow: `0 0 8px ${accentColor}`,
                        flexShrink: 0,
                      }}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
