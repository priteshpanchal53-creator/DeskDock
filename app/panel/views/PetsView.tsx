import { useState } from 'react';
import { DeskPet, GlassPanel } from '@shared/components';
import type { ActivityState, LayoutConfig, PetStyle } from '@shared/types';

export interface PetsViewProps {
  layout: LayoutConfig;
  onSelectPet: (petStyle: PetStyle) => void;
  onToggleStateStrip: (show: boolean) => void;
}

const PREVIEW_STATES: { key: ActivityState; label: string }[] = [
  { key: 'idle', label: 'Idle' },
  { key: 'typing', label: 'Coding / Typing' },
  { key: 'gaming', label: 'Gaming' },
  { key: 'high_load', label: 'High CPU' },
  { key: 'sleeping', label: 'Sleeping' },
  { key: 'disconnected', label: 'Disconnected' },
];

const PET_OPTIONS: { id: PetStyle; title: string; subtitle: string }[] = [
  {
    id: 'pixel_cat',
    title: 'Pixel Cat & Room',
    subtitle: 'Pixel-art orange cat at a live desk with window, monitor, PC tower, plant, and coffee mug.',
  },
  {
    id: 'classic_bot',
    title: 'Classic Vector Bot',
    subtitle: 'Minimalist flat 3-colour vector companion pet from the original DeskDock release.',
  },
];

export function PetsView({ layout, onSelectPet, onToggleStateStrip }: PetsViewProps) {
  const [previewState, setPreviewState] = useState<ActivityState>('typing');
  const activePet: PetStyle = layout.settings.pet_style ?? 'pixel_cat';
  const showStateStrip = layout.settings.show_pet_state_strip ?? true;

  return (
    <div className="dd-stack-lg">
      <GlassPanel style={{ padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div className="dd-stack-xs">
          <h2 className="dd-headline-md">Desk Companion Pets</h2>
          <p className="dd-body-md dd-muted" style={{ margin: 0 }}>
            Choose which pet appears on your phone&apos;s Home screen. Selection pushes live to all connected phones.
          </p>
        </div>

        <div className="dd-row-sm" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className={showStateStrip ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
            style={{ height: 32, padding: '0 12px' }}
            onClick={() => onToggleStateStrip(!showStateStrip)}
          >
            <span className="dd-label-sm">
              State buttons below pet: {showStateStrip ? 'Shown' : 'Hidden'}
            </span>
          </button>
          <div className="dd-row-xs" style={{ flexWrap: 'wrap' }}>
            {PREVIEW_STATES.map((st) => {
              const active = previewState === st.key;
              return (
                <button
                  key={st.key}
                  type="button"
                  className={active ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-control dd-compact-btn'}
                  style={{ height: 30, padding: '0 10px' }}
                  onClick={() => setPreviewState(st.key)}
                >
                  <span className="dd-label-sm">{st.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </GlassPanel>

      <div className="dd-grid-2">
        {PET_OPTIONS.map((opt) => {
          const isSelected = activePet === opt.id;
          return (
            <GlassPanel
              key={opt.id}
              style={{
                padding: 20,
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
                border: isSelected ? '1.5px solid var(--color-accent)' : undefined,
              }}
            >
              <div className="dd-card-header">
                <div className="dd-stack-xs">
                  <h3 className="dd-headline-md">{opt.title}</h3>
                  <p className="dd-body-md dd-muted" style={{ margin: 0, fontSize: 13 }}>
                    {opt.subtitle}
                  </p>
                </div>
                {isSelected && (
                  <span className="dd-glass-pill-active dd-label-sm" style={{ padding: '4px 10px', color: 'var(--color-accent)' }}>
                    Active
                  </span>
                )}
              </div>

              <div
                className="dd-glass-input"
                style={{
                  borderRadius: 'var(--radius-md)',
                  padding: 16,
                  minHeight: 210,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <DeskPet state={previewState} petStyle={opt.id} size={180} />
              </div>

              <button
                type="button"
                className={isSelected ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-accent-button dd-compact-btn'}
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => onSelectPet(opt.id)}
              >
                <span className="dd-label-lg">{isSelected ? 'Selected on Phone' : `Use ${opt.title}`}</span>
              </button>
            </GlassPanel>
          );
        })}
      </div>
    </div>
  );
}
