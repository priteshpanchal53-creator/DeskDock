export type MaterialMode = 'obsidian' | 'liquid-glass';

let clearTimer: number | null = null;
const MORPH_DURATION_MS = 560;

/**
 * Triggers a lightweight per-card material morph between Obsidian Glass and
 * Liquid Glass directly on every glass card/surface (no full-screen wipe or
 * View Transition snapshot overhead).
 * Respects `prefers-reduced-motion: reduce`.
 */
export function runMaterialTransition(
  apply: () => void,
  nextStyle: MaterialMode,
): void {
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  if (clearTimer !== null) {
    window.clearTimeout(clearTimer);
    clearTimer = null;
  }

  const root = document.documentElement;

  if (reducedMotion) {
    delete root.dataset.materialTransition;
    apply();
    return;
  }

  const dir = nextStyle === 'liquid-glass' ? 'to-liquid' : 'to-obsidian';

  // Reset and restart the sheen cleanly if toggled rapidly mid-animation.
  if (root.dataset.materialTransition) {
    delete root.dataset.materialTransition;
    void root.offsetWidth;
  }

  root.dataset.materialTransition = dir;
  apply();

  clearTimer = window.setTimeout(() => {
    clearTimer = null;
    delete root.dataset.materialTransition;
  }, MORPH_DURATION_MS);
}
