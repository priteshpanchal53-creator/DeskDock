import { useEffect, useRef } from 'react';
import { animate, stagger } from 'animejs';
import { CpuUsageCard, GpuUsageCard, NetworkStrip, RamUsageCard, StorageCard } from '@shared/components';
import type { StatsPayload } from '@shared/types';

export interface SystemScreenProps {
  stats: StatsPayload | null;
}

/** Usage-only System screen (strictly no temperatures or fan RPM). */
export function SystemScreen({ stats }: SystemScreenProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const cards = el.querySelectorAll<HTMLElement>('.dd-card, .dd-strip-bar');
    if (cards.length === 0) return;
    animate(cards, {
      opacity: [0, 1],
      translateY: [12, 0],
      scale: [0.97, 1],
      duration: 340,
      delay: stagger(38),
      ease: 'out(4)',
    });
  }, []);

  return (
    <div ref={wrapRef} className="dd-system-wrap">
      <div className="dd-system-grid">
        <CpuUsageCard cpu={stats?.cpu ?? null} />
        <GpuUsageCard gpu={stats?.gpu ?? null} />
        <RamUsageCard ram={stats?.ram ?? null} segments={12} />
        <StorageCard storage={stats?.storage ?? []} maxDrives={2} showRwSpeed />
      </div>
      <NetworkStrip network={stats?.network ?? null} />
    </div>
  );
}
