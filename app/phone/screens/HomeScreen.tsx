import { useEffect, useRef, useState } from 'react';
import { animate, stagger } from 'animejs';
import { ActivityStatusWidget, ClockWidget, DeskPet } from '@shared/components';
import type { ActivityPayload, ActivityState, PetStyle } from '@shared/types';

export interface HomeScreenProps {
  activity: ActivityPayload | null;
  clockFormat?: '12h' | '24h';
  petStyle?: PetStyle;
  showStateStrip?: boolean;
  connected: boolean;
}

export function HomeScreen({ activity, clockFormat = '12h', petStyle = 'pixel_cat', showStateStrip = true, connected }: HomeScreenProps) {
  const [previewState, setPreviewState] = useState<ActivityState | null>(null);
  const effectiveState: ActivityState = previewState ?? (connected ? activity?.state ?? 'idle' : 'disconnected');
  const cardsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = cardsRef.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    animate(el.children, {
      opacity: [0, 1],
      translateX: [14, 0],
      duration: 360,
      delay: stagger(60),
      ease: 'out(4)',
    });
  }, []);

  return (
    <div className="dd-home-grid">
      <div className="dd-home-pet-col">
        <DeskPet
          state={effectiveState}
          petStyle={petStyle}
          showStateStrip={showStateStrip}
          onSelectState={(next) => setPreviewState((curr) => (curr === next ? null : next))}
        />
      </div>

      <div ref={cardsRef} className="dd-home-cards-col">
        <ClockWidget clockFormat={clockFormat} />
        <ActivityStatusWidget
          activity={
            connected
              ? activity
              : {
                  state: 'disconnected',
                  foreground_app: null,
                  idle_sec: 0,
                  load_level: 'normal',
                  headline: 'Waiting for PC link',
                  subline: 'Tap the status pill at top-right to pair with your PC',
                }
          }
        />
      </div>
    </div>
  );
}
