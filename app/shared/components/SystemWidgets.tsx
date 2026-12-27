import { Icon } from '../icons';
import {
  getLoadColorVar,
  type CpuStats,
  type GpuStats,
  type NetworkStats,
  type RamStats,
  type StorageDriveStats,
} from '../types';
import { RollingDigits } from './RollingDigits';
import { GlassPanel, GlassStrip, ProgressBar, SegmentedBar, SparklineBars } from './Primitives';

/** Usage-only system widgets (strictly NO temperatures and NO fan RPM). */

export function CpuUsageCard({ cpu }: { cpu: CpuStats | null }) {
  const pct = cpu?.usage_pct ?? 0;
  const colorVar = getLoadColorVar(pct);
  const title = cpu?.name ? `CPU · ${cpu.name}` : 'CPU';
  return (
    <GlassPanel className="dd-card">
      <header className="dd-card-header">
        <div className="dd-card-title-row">
          <span style={{ color: colorVar, display: 'inline-flex' }}>
            <Icon name="cpu" size={24} />
          </span>
          <h2 className="dd-label-lg dd-muted">{title}</h2>
        </div>
        <span className="dd-headline-md" style={{ color: colorVar }}>
          {pct >= 85 ? 'HIGH' : pct >= 60 ? 'WARM' : 'OK'}
        </span>
      </header>

      <div className="dd-card-body-row">
        <div className="dd-stack-xs">
          <span className="dd-display-xl">
            <RollingDigits value={Math.round(pct)} suffix="%" />
          </span>
          <span className="dd-title-md dd-muted">
            {cpu?.clock_ghz ? `Clock: ${cpu.clock_ghz.toFixed(2)} GHz` : 'Clock: —'}
          </span>
        </div>
        <SparklineBars values={cpu?.history ?? []} colorVar={colorVar} label="CPU usage history" />
      </div>
    </GlassPanel>
  );
}

export function GpuUsageCard({ gpu }: { gpu: GpuStats | null }) {
  const pct = gpu?.usage_pct ?? 0;
  const colorVar = gpu ? getLoadColorVar(pct) : 'var(--color-on-surface-subtle)';
  const title = gpu?.name ? `GPU · ${gpu.name}` : 'GPU';
  const vramPct =
    gpu && gpu.vram_total_gb > 0 ? (gpu.vram_used_gb / gpu.vram_total_gb) * 100 : 0;

  return (
    <GlassPanel className="dd-card">
      <header className="dd-card-header">
        <div className="dd-card-title-row">
          <span style={{ color: colorVar, display: 'inline-flex' }}>
            <Icon name="gpu" size={24} />
          </span>
          <h2 className="dd-label-lg dd-muted">{title}</h2>
        </div>
        <span className="dd-headline-md" style={{ color: colorVar }}>
          {gpu ? (pct >= 85 ? 'HIGH' : pct >= 60 ? 'WARM' : 'OK') : 'N/A'}
        </span>
      </header>

      {gpu ? (
        <div className="dd-stack-md">
          <div className="dd-card-body-row">
            <span className="dd-display-xl">
              <RollingDigits value={Math.round(pct)} suffix="%" />
            </span>
            <div className="dd-stack-xs">
              <span className="dd-label-sm dd-muted">VRAM USED</span>
              <span className="dd-headline-md">
                {gpu.vram_used_gb.toFixed(1)} / {gpu.vram_total_gb.toFixed(1)} GB
              </span>
            </div>
          </div>
          <ProgressBar valuePct={vramPct} label="VRAM usage" colorVar={colorVar} />
        </div>
      ) : (
        <p className="dd-body-lg dd-muted">No supported NVIDIA GPU detected.</p>
      )}
    </GlassPanel>
  );
}

export function RamUsageCard({ ram, segments = 12 }: { ram: RamStats | null; segments?: number }) {
  const pct = ram?.usage_pct ?? 0;
  const colorVar = getLoadColorVar(pct);
  return (
    <GlassPanel className="dd-card">
      <header className="dd-card-header">
        <div className="dd-card-title-row">
          <span style={{ color: colorVar, display: 'inline-flex' }}>
            <Icon name="ram" size={24} />
          </span>
          <h2 className="dd-label-lg dd-muted">
            {ram ? `RAM · ${Math.round(ram.total_gb)} GB` : 'RAM'}
          </h2>
        </div>
        <span className="dd-headline-md" style={{ color: colorVar }}>
          <RollingDigits value={Math.round(pct)} suffix="%" />
        </span>
      </header>

      <div className="dd-stack-md">
        <div className="dd-row-sm" style={{ alignItems: 'baseline' }}>
          <span className="dd-display-lg">{ram ? <RollingDigits value={ram.used_gb} decimals={1} /> : '—'}</span>
          <span className="dd-headline-lg dd-muted">
            {ram ? `/ ${ram.total_gb.toFixed(1)} GB` : ''}
          </span>
        </div>
        <SegmentedBar valuePct={pct} segments={segments} label={`RAM usage ${Math.round(pct)} percent`} colorVar={colorVar} />
      </div>
    </GlassPanel>
  );
}

export function StorageCard({
  storage,
  maxDrives = 2,
  showRwSpeed = true,
}: {
  storage: StorageDriveStats[];
  maxDrives?: number;
  showRwSpeed?: boolean;
}) {
  const drives = storage.slice(0, maxDrives);
  return (
    <GlassPanel className="dd-card">
      <header className="dd-card-header">
        <div className="dd-card-title-row">
          <span className="dd-muted" style={{ display: 'inline-flex' }}>
            <Icon name="storage" size={24} />
          </span>
          <h2 className="dd-label-lg dd-muted">STORAGE · DRIVES</h2>
        </div>
        <span className="dd-label-sm dd-muted">
          {storage.length} {storage.length === 1 ? 'DRIVE' : 'DRIVES'}
        </span>
      </header>

      <div className="dd-stack-lg">
        {drives.length === 0 ? (
          <p className="dd-body-md dd-muted">No fixed drives reported.</p>
        ) : (
          drives.map((drive) => (
            <div key={drive.id} className="dd-stack-xs">
              <div className="dd-row-baseline">
                <span className="dd-title-md">
                  {drive.label} · {drive.used_gb.toFixed(0)} / {drive.total_gb.toFixed(0)} GB
                </span>
                {showRwSpeed && (
                  <span className="dd-body-md dd-muted">
                    R {drive.read_mbps.toFixed(0)} MB/s · W {drive.write_mbps.toFixed(0)} MB/s
                  </span>
                )}
              </div>
              <ProgressBar valuePct={drive.usage_pct} label={`${drive.label} usage`} />
            </div>
          ))
        )}
      </div>
    </GlassPanel>
  );
}

export function NetworkStrip({ network }: { network: NetworkStats | null }) {
  return (
    <GlassStrip className="dd-strip-bar">
      <div className="dd-row-md">
        <span className="dd-accent" style={{ display: 'inline-flex' }}>
          <Icon name="network" size={24} />
        </span>
        <span className="dd-label-lg dd-muted">
          {network ? `NETWORK · ${network.adapter_name}` : 'NETWORK'}
        </span>
      </div>

      <div className="dd-row-xl">
        <div className="dd-row-sm">
          <span className="dd-accent" style={{ display: 'inline-flex' }}>
            <Icon name="arrow_down" size={20} />
          </span>
          <span className="dd-label-sm dd-muted">DOWN</span>
          <span className="dd-headline-md">
            {network ? <RollingDigits value={network.down_mbps} decimals={2} suffix=" Mbps" /> : '—'}
          </span>
        </div>

        <div className="dd-divider-v" aria-hidden="true" />

        <div className="dd-row-sm">
          <span style={{ color: 'var(--color-accent-amber)', display: 'inline-flex' }}>
            <Icon name="arrow_up" size={20} />
          </span>
          <span className="dd-label-sm dd-muted">UP</span>
          <span className="dd-headline-md">
            {network ? <RollingDigits value={network.up_mbps} decimals={2} suffix=" Mbps" /> : '—'}
          </span>
        </div>
      </div>
    </GlassStrip>
  );
}
