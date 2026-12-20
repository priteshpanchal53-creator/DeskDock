import { CpuUsageCard, GpuUsageCard, NetworkStrip, RamUsageCard, StorageCard } from '@shared/components';
import type { StatsPayload } from '@shared/types';

export interface SystemScreenProps {
  stats: StatsPayload | null;
}

/** Usage-only System screen (strictly no temperatures or fan RPM). */
export function SystemScreen({ stats }: SystemScreenProps) {
  return (
    <div className="dd-system-wrap">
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
