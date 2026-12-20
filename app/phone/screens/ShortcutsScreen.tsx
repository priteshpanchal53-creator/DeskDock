import { ShortcutsGrid } from '@shared/components';
import type { PublicShortcut } from '@shared/types';

export interface ShortcutsScreenProps {
  shortcuts: PublicShortcut[];
  pressedStates: Record<string, boolean>;
  onAction: (actionId: string) => void;
}

export function ShortcutsScreen({ shortcuts, pressedStates, onAction }: ShortcutsScreenProps) {
  return (
    <ShortcutsGrid
      shortcuts={shortcuts}
      columns={5}
      rows={2}
      pressedStates={pressedStates}
      onAction={onAction}
    />
  );
}
