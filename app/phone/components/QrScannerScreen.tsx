import { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import jsQR from 'jsqr';
import { Icon } from '@shared/icons';
import { setNativeOrientation } from '../native';

export interface QrScannerScreenProps {
  open: boolean;
  /** Returns true when the scanned QR payload is a valid DeskDock pairing URI. */
  onDetected: (rawUri: string) => boolean;
  onClose: () => void;
  onSwitchManual: () => void;
}

type ScanStatus = 'starting' | 'scanning' | 'matched' | 'invalid' | 'error';
type TorchCapabilities = MediaTrackCapabilities & { torch?: boolean };
type TorchConstraint = MediaTrackConstraintSet & { torch?: boolean };

interface BarcodeDetectorLike {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

type WindowWithBarcode = Window & {
  BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike;
};

function looksLikeDeskDockQr(raw: string): boolean {
  const lower = raw.toLowerCase();
  return lower.startsWith('deskdock://') || (lower.includes('url=') && (lower.includes('nonce=') || lower.includes('pin=')));
}

/**
 * Dedicated full-screen portrait QR scanner styled with Amber Studio obsidian
 * glass, border-beam viewfinder housing, GPU-composited scan curtain, and a
 * floating pill action dock.
 *
 * Performance:
 * - Stages orientation lock BEFORE waking camera hardware so landscape -> portrait
 *   rotation stays silky with zero binder/render stall.
 * - Prefers native hardware `BarcodeDetector` on Android WebView, falling back
 *   to center-cropped 640px `jsQR` ticks (3x fewer pixels, zero UI stutter).
 * - Smooth exit fade/scale while immediately releasing camera & restoring landscape.
 */
export function QrScannerScreen({ open, onDetected, onClose, onSwitchManual }: QrScannerScreenProps) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const [status, setStatus] = useState<ScanStatus>('starting');
  const [statusText, setStatusText] = useState('Initializing camera');
  const [errorDetail, setErrorDetail] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const onDetectedRef = useRef(onDetected);
  const onCloseRef = useRef(onClose);
  const onSwitchManualRef = useRef(onSwitchManual);

  onDetectedRef.current = onDetected;
  onCloseRef.current = onClose;
  onSwitchManualRef.current = onSwitchManual;

  // Manage smooth mount / exit animation lifecycle.
  useEffect(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }

    if (open) {
      setMounted(true);
      setClosing(false);
      return;
    }

    if (mounted) {
      setClosing(true);
      exitTimerRef.current = window.setTimeout(() => {
        setMounted(false);
        setClosing(false);
        exitTimerRef.current = null;
      }, 210);
    }
  }, [open, mounted]);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  const requestClose = useCallback(() => {
    onCloseRef.current();
  }, []);

  const requestManual = useCallback(() => {
    onSwitchManualRef.current();
  }, []);

  // Lock Android orientation to portrait while open; restore landscape on close.
  useEffect(() => {
    if (!open) return;
    void setNativeOrientation('portrait');

    let backHandle: { remove: () => Promise<void> } | null = null;
    if (Capacitor.isNativePlatform()) {
      void CapApp.addListener('backButton', () => {
        onCloseRef.current();
      }).then((h) => {
        backHandle = h;
      });
    }

    return () => {
      void backHandle?.remove();
      void setNativeOrientation('landscape');
    };
  }, [open]);

  // Camera warm-up (staged after rotation) + non-blocking QR detection loop.
  useEffect(() => {
    if (!open) {
      setTorchOn(false);
      setTorchSupported(false);
      setVideoReady(false);
      setStatus('starting');
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let startDelayId: number | undefined;
    let scanTimerId: number | undefined;
    let finishTimerId: number | undefined;
    let invalidTimerId: number | undefined;
    let locked = false;
    let busy = false;

    setStatus('starting');
    setStatusText('Initializing camera');
    setErrorDetail('');
    setVideoReady(false);
    setTorchOn(false);
    setTorchSupported(false);

    let detector: BarcodeDetectorLike | null = null;
    const BarcodeCtor = (window as WindowWithBarcode).BarcodeDetector;
    if (typeof BarcodeCtor === 'function') {
      try {
        detector = new BarcodeCtor({ formats: ['qr_code'] });
      } catch {
        detector = null;
      }
    }

    const handleRawPayload = (rawRaw: string) => {
      if (locked || cancelled) return;
      const raw = rawRaw.trim();
      if (!raw) return;

      if (!looksLikeDeskDockQr(raw)) {
        setStatus('invalid');
        setStatusText('Not a DeskDock code');
        if (invalidTimerId !== undefined) window.clearTimeout(invalidTimerId);
        invalidTimerId = window.setTimeout(() => {
          if (!cancelled && !locked) {
            setStatus('scanning');
            setStatusText('Ready to scan');
          }
        }, 1300);
        return;
      }

      locked = true;
      if (scanTimerId !== undefined) window.clearTimeout(scanTimerId);
      setStatus('matched');
      setStatusText('Paired QR detected');
      try {
        navigator.vibrate?.(30);
      } catch {
        // Haptics unavailable.
      }

      finishTimerId = window.setTimeout(() => {
        if (cancelled) return;
        const accepted = onDetectedRef.current(raw);
        if (accepted) {
          onCloseRef.current();
        } else {
          locked = false;
          setStatus('invalid');
          setStatusText('QR expired — refresh PC');
          scheduleScan(350);
        }
      }, 240);
    };

    const runJsQrFallback = (v: HTMLVideoElement): string | null => {
      const c = canvasRef.current;
      if (!c) return null;
      const vw = v.videoWidth;
      const vh = v.videoHeight;
      if (!vw || !vh) return null;

      // Center-crop square region (where the reticle sits) at max 560px for 3x faster decode.
      const cropSize = Math.min(vw, vh);
      const sx = Math.floor((vw - cropSize) * 0.5);
      const sy = Math.floor((vh - cropSize) * 0.5);
      const outSize = Math.min(560, cropSize);
      if (c.width !== outSize || c.height !== outSize) {
        c.width = outSize;
        c.height = outSize;
      }
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(v, sx, sy, cropSize, cropSize, 0, 0, outSize, outSize);
      const img = ctx.getImageData(0, 0, outSize, outSize);
      const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
      return code?.data ?? null;
    };

    const scheduleScan = (delayMs: number) => {
      if (cancelled || locked) return;
      scanTimerId = window.setTimeout(async () => {
        if (cancelled || locked || busy) return;
        const v = videoRef.current;
        if (!v || v.readyState < 2 || v.videoWidth === 0) {
          scheduleScan(120);
          return;
        }
        busy = true;
        try {
          let found: string | null = null;
          if (detector) {
            try {
              const results = await detector.detect(v);
              found = results[0]?.rawValue ?? null;
            } catch {
              // Fall back to jsQR if native BarcodeDetector fails on this frame.
              detector = null;
              found = runJsQrFallback(v);
            }
          } else {
            found = runJsQrFallback(v);
          }
          if (found) {
            handleRawPayload(found);
          }
        } finally {
          busy = false;
        }
        if (!cancelled && !locked) {
          scheduleScan(detector ? 110 : 170);
        }
      }, delayMs);
    };

    const startCamera = async () => {
      if (cancelled) return;
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('error');
        setStatusText('Camera unavailable');
        setErrorDetail('This WebView cannot access the camera. Enter your PIN instead.');
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const videoTrack = stream.getVideoTracks()[0] ?? null;
        trackRef.current = videoTrack;
        try {
          const caps = videoTrack?.getCapabilities?.() as TorchCapabilities | undefined;
          if (caps?.torch) setTorchSupported(true);
        } catch {
          // Torch not reported.
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        if (cancelled) return;

        setVideoReady(true);
        setStatus('scanning');
        setStatusText('Ready to scan');
        // Let the video fade in smoothly before first decode tick.
        scheduleScan(260);
      } catch {
        if (!cancelled) {
          setStatus('error');
          setStatusText('Camera permission denied');
          setErrorDetail('Enable camera access in Android Settings, or pair with PIN.');
        }
      }
    };

    // Delay camera wake slightly on native Android so landscape->portrait rotation stays silky.
    const warmupDelay = Capacitor.isNativePlatform() ? 220 : 60;
    startDelayId = window.setTimeout(() => {
      void startCamera();
    }, warmupDelay);

    return () => {
      cancelled = true;
      if (startDelayId !== undefined) window.clearTimeout(startDelayId);
      if (scanTimerId !== undefined) window.clearTimeout(scanTimerId);
      if (finishTimerId !== undefined) window.clearTimeout(finishTimerId);
      if (invalidTimerId !== undefined) window.clearTimeout(invalidTimerId);
      trackRef.current = null;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open, retryKey]);

  const handleToggleTorch = async () => {
    const track = trackRef.current;
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as TorchConstraint] });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  if (!mounted) return null;

  return (
    <div
      className={`dd-qr-backdrop ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Scan PC QR code"
    >
      <div className={`dd-qr-window ${closing ? 'is-closing' : ''}`}>
        {/* Minimal Floating Header */}
        <header className="dd-qr-topbar">
          <div className="dd-qr-brand">
            <img src="/favicon.png" alt="DeskDock" className="dd-qr-brand-logo" />
            <div className="dd-qr-brand-text">
              <span className="dd-qr-brand-name">DeskDock</span>
              <span className="dd-qr-brand-pill">QR</span>
            </div>
          </div>
          <button
            type="button"
            className="dd-qr-close-btn"
            aria-label="Close QR scanner"
            onClick={requestClose}
          >
            <Icon name="x" size={18} />
          </button>
        </header>

        {/* Hero Viewfinder with Border Beam */}
        <main className="dd-qr-stage">
          <div className={`dd-qr-beam-wrap is-${status}`}>
            <div className={`dd-qr-frame-shell is-${status}`}>
              {/* Shimmer placeholder visible while camera warms up */}
              {!videoReady && status !== 'error' && (
                <div className="dd-qr-warmup" aria-hidden="true" />
              )}

              <video
                ref={videoRef}
                muted
                playsInline
                autoPlay
                className={`dd-qr-video ${videoReady ? 'is-ready' : ''}`}
              />

              {status !== 'error' ? (
                <>
                  {/* 4-quad lightweight viewfinder scrim (zero 999px box-shadow overdraw) */}
                  <div className="dd-qr-reticle-layer" aria-hidden="true">
                    <div className={`dd-qr-reticle is-${status}`}>
                      <span className="dd-qr-corner is-tl" />
                      <span className="dd-qr-corner is-tr" />
                      <span className="dd-qr-corner is-bl" />
                      <span className="dd-qr-corner is-br" />
                      {status === 'scanning' && (
                        <div className="dd-qr-laser-clip">
                          <div className="dd-qr-laser-beam" />
                        </div>
                      )}
                      {status === 'matched' && (
                        <div className="dd-qr-matched-badge">
                          <Icon name="check" size={34} />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Floating Inner Status Capsule */}
                  <div className={`dd-qr-status-pill is-${status}`}>
                    <span className="dd-qr-status-dot" aria-hidden="true" />
                    <span>{statusText}</span>
                  </div>
                </>
              ) : (
                <div className="dd-qr-error-card">
                  <div className="dd-qr-error-icon">
                    <Icon name="camera" size={24} />
                  </div>
                  <div className="dd-qr-error-title">{statusText}</div>
                  <p className="dd-qr-error-desc">{errorDetail}</p>
                  <div className="dd-qr-error-actions">
                    <button
                      type="button"
                      className="dd-qr-action-btn is-primary"
                      onClick={() => setRetryKey((k) => k + 1)}
                    >
                      <span>Retry</span>
                    </button>
                    <button
                      type="button"
                      className="dd-qr-action-btn"
                      onClick={requestManual}
                    >
                      <span>Enter PIN</span>
                    </button>
                  </div>
                </div>
              )}

              <canvas ref={canvasRef} style={{ display: 'none' }} />
            </div>
          </div>

          <p className="dd-qr-hint">
            Point at the pairing code in <strong>DeskDock Studio</strong>
          </p>
        </main>

        {/* Floating Pill Action Dock (Skiper UI / Motion Primitives aesthetic) */}
        <footer className="dd-qr-footer">
          <div className="dd-qr-dock-pill">
            {torchSupported && status !== 'error' && (
              <>
                <button
                  type="button"
                  className={`dd-qr-dock-btn ${torchOn ? 'is-torch-on' : ''}`}
                  onClick={() => void handleToggleTorch()}
                >
                  <Icon name="bolt" size={16} />
                  <span>{torchOn ? 'On' : 'Flash'}</span>
                </button>
                <span className="dd-qr-dock-sep" aria-hidden="true" />
              </>
            )}
            <button
              type="button"
              className="dd-qr-dock-btn"
              onClick={requestManual}
            >
              <Icon name="keyboard" size={16} />
              <span>Enter PIN</span>
            </button>
            <span className="dd-qr-dock-sep" aria-hidden="true" />
            <button
              type="button"
              className="dd-qr-dock-btn is-muted"
              onClick={requestClose}
            >
              <span>Cancel</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
