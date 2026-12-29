import { useState } from 'react';
import { DeskPet, GlassPanel, SlidingTabs, TextReveal, TiltCard3D } from '@shared/components';
import type { ActivityState, LayoutConfig, PetStyle } from '@shared/types';

export interface PetsViewProps {
  layout: LayoutConfig;
  onSelectPet: (petStyle: PetStyle) => void;
  onToggleStateStrip?: (show: boolean) => void;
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

export function PetsView({ layout, onSelectPet }: PetsViewProps) {
  const [previewState, setPreviewState] = useState<ActivityState>('typing');
  const activePet: PetStyle = layout.settings.pet_style ?? 'pixel_cat';

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 18, width: '100%' }}>
      <GlassPanel style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, flexShrink: 0 }}>
        <div className="dd-stack-xs">
          <h2 className="dd-headline-md">
            <TextReveal text="Desk Companion Pets" />
          </h2>
          <p className="dd-body-md dd-muted" style={{ margin: 0 }}>
            Choose which pet appears on your phone&apos;s Home screen. Selection pushes live to all connected phones.
          </p>
        </div>

        <SlidingTabs
          tabs={PREVIEW_STATES.map((st) => ({ value: st.key, label: st.label }))}
          value={previewState}
          onChange={setPreviewState}
        />
      </GlassPanel>

      <div
        className="dd-pets-grid"
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 20,
          alignItems: 'stretch',
        }}
      >
        {PET_OPTIONS.map((opt) => {
          const isSelected = activePet === opt.id;
          return (
            <TiltCard3D key={opt.id} maxTilt={4} style={{ height: '100%', display: 'flex' }}>
              <GlassPanel
                style={{
                  padding: 22,
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 18,
                  border: isSelected ? '1.5px solid var(--color-accent)' : undefined,
                }}
              >
                <div className="dd-card-header" style={{ alignItems: 'flex-start', minHeight: 62 }}>
                  <div className="dd-stack-xs" style={{ minWidth: 0 }}>
                    <h3 className="dd-headline-md">{opt.title}</h3>
                    <p className="dd-body-md dd-muted" style={{ margin: 0, fontSize: 13 }}>
                      {opt.subtitle}
                    </p>
                  </div>
                  <span
                    className={isSelected ? 'dd-glass-pill-active dd-label-sm' : 'dd-label-sm'}
                    style={{
                      padding: '4px 10px',
                      color: isSelected ? 'var(--color-accent)' : 'transparent',
                      border: isSelected ? undefined : '1px solid transparent',
                      flexShrink: 0,
                    }}
                  >
                    Active
                  </span>
                </div>

                <div
                  className="dd-glass-input"
                  style={{
                    flex: 1,
                    borderRadius: 'var(--radius-md)',
                    padding: 22,
                    minHeight: 280,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <DeskPet state={previewState} petStyle={opt.id} size={220} />
                </div>

                <button
                  type="button"
                  className={isSelected ? 'dd-glass-pill-active dd-compact-btn' : 'dd-glass-accent-button dd-compact-btn'}
                  style={{ width: '100%', height: 42, justifyContent: 'center' }}
                  onClick={() => onSelectPet(opt.id)}
                >
                  <span className="dd-label-lg">{isSelected ? 'Selected on Phone' : `Use ${opt.title}`}</span>
                </button>
              </GlassPanel>
            </TiltCard3D>
          );
        })}
      </div>
    </div>
  );
}
