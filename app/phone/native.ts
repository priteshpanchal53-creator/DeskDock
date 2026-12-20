import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { StatusBar } from '@capacitor/status-bar';

/**
 * Configure Android native shell behaviour (no-op in desktop browsers):
 * - Immersive fullscreen (hide status bar)
 * - Lock orientation to landscape
 * - Keep screen awake while in foreground; release when minimised/backgrounded
 */
export async function initNativeShell(): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  try {
    await ScreenOrientation.lock({ orientation: 'landscape' });
  } catch {
    // Fallback: AndroidManifest.xml also locks sensorLandscape.
  }

  try {
    await StatusBar.hide();
  } catch {
    // Ignore on WebViews that manage fullscreen via system flags.
  }

  try {
    await KeepAwake.keepAwake();
  } catch {
    // Ignore if unavailable.
  }

  const handle = await App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) {
      void KeepAwake.keepAwake().catch(() => {});
      void StatusBar.hide().catch(() => {});
    } else {
      void KeepAwake.allowSleep().catch(() => {});
    }
  });

  return () => {
    void handle.remove();
    void KeepAwake.allowSleep().catch(() => {});
  };
}
