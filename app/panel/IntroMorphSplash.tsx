import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const INTRO_SESSION_KEY = 'deskdock_studio_intro_played_v1';

export interface IntroMorphSplashProps {
  onComplete?: () => void;
}

function shouldPlayIntro(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('intro') === '1') {
    // Strip ?intro=1 cleanly so manual F5 refreshes don't replay unexpectedly
    params.delete('intro');
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
    return true;
  }
  try {
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) !== '1';
  } catch {
    return true;
  }
}

/**
 * Video-inspired seamless intro animation (DeskDock Studio design unchanged):
 * 1. Calm centered mark + wordmark on #0A0D12 backdrop (matches Tauri launch splash)
 * 2. Smooth logo flight directly into active brand logo (Sidebar, Left Dock, or Top Navbar)
 * 3. Overlapping soft-feathered radial sweep from top-left logo corner across to bottom-right
 *    while the Studio chrome & workspace columns gently cascade into place.
 * 4. Cleans up every animation & inline style and unmounts completely (zero leftover DOM/RAM).
 */
export function IntroMorphSplash({ onComplete }: IntroMorphSplashProps) {
  const [visible, setVisible] = useState<boolean>(() => shouldPlayIntro());

  const overlayRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const irisGradRef = useRef<SVGRadialGradientElement>(null);
  const haloRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const heroInnerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const sheenRef = useRef<HTMLSpanElement>(null);
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLElement | null>(null);

  // Hide real target logo before frame 0 so there is never a double-logo ghost
  useLayoutEffect(() => {
    if (!visible) return;
    const target = document.querySelector<HTMLElement>('[data-intro-logo-target="true"]');
    if (target) {
      targetRef.current = target;
      target.style.opacity = '0';
    }
    return () => {
      if (targetRef.current) {
        targetRef.current.style.opacity = '';
      }
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    try {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }

    let cancelled = false;
    let raf1 = 0;
    let raf2 = 0;
    let sweepRaf = 0;
    const timers: number[] = [];
    const anims: Animation[] = [];
    const touchedEls: Array<{ el: HTMLElement; opacity: string; translate: string; scale: string; willChange: string }> = [];

    const trackAndPrime = (el: HTMLElement, opacity: string, translate: string, scale = '') => {
      touchedEls.push({
        el,
        opacity: el.style.opacity,
        translate: el.style.translate,
        scale: el.style.scale,
        willChange: el.style.willChange,
      });
      el.style.willChange = 'opacity, translate, scale';
      el.style.opacity = opacity;
      el.style.translate = translate;
      if (scale) el.style.scale = scale;
    };

    const restoreTouched = () => {
      for (const item of touchedEls) {
        item.el.style.opacity = item.opacity;
        item.el.style.translate = item.translate;
        item.el.style.scale = item.scale;
        item.el.style.willChange = item.willChange;
      }
      touchedEls.length = 0;
    };

    const finishAndCleanup = () => {
      if (cancelled) return;
      anims.forEach((a) => a.cancel());
      anims.length = 0;
      restoreTouched();
      if (targetRef.current) {
        targetRef.current.classList.remove('dd-logo-land-hit');
        targetRef.current.style.opacity = '';
        targetRef.current.style.transition = '';
      }
      setVisible(false);
      onComplete?.();
    };

    const startChoreography = () => {
      if (cancelled) return;
      const overlay = overlayRef.current;
      const backdrop = backdropRef.current;
      const irisGrad = irisGradRef.current;
      const halo = haloRef.current;
      const trail = trailRef.current;
      const hero = heroRef.current;
      const heroInner = heroInnerRef.current;
      const sheen = sheenRef.current;
      const wordmark = wordmarkRef.current;
      if (!overlay || !hero || !heroInner) return;

      const EASE_FLUID = 'cubic-bezier(0.22, 1, 0.36, 1)';
      const EASE_EXPO = 'cubic-bezier(0.16, 1, 0.3, 1)';

      // Gather key Studio regions for gentle top-left -> bottom-right cascade reveal
      const topbar = document.querySelector<HTMLElement>('.dd-panel-topbar');
      const leftRail = document.querySelector<HTMLElement>(
        '.dd-panel-root > nav, .dd-panel-sidebar, .dd-panel-root > aside',
      );
      const studioPanels = Array.from(
        document.querySelectorAll<HTMLElement>(
          '.dd-studio-shell > *, .dd-panel-main > *, .dd-panel-view > *',
        ),
      ).filter((el, idx, arr) => el.offsetParent !== null && arr.indexOf(el) === idx).slice(0, 6);

      // Prime them softly off-opacity/offset BEFORE the sweep begins so they emerge fluidly
      if (leftRail) trackAndPrime(leftRail, '0', '-14px 0');
      if (topbar) trackAndPrime(topbar, '0', '0 -10px');
      studioPanels.forEach((panel) => {
        trackAndPrime(panel, '0', '0 14px', '0.985');
      });

      // Beat 1 (0–500ms): Calm minimal centered logo + subtle sheen + wordmark
      anims.push(
        heroInner.animate(
          [
            { transform: 'scale(0.86)', opacity: 0.9 },
            { transform: 'scale(1.02)', opacity: 1, offset: 0.6 },
            { transform: 'scale(1)', opacity: 1 },
          ],
          { duration: 500, easing: EASE_FLUID, fill: 'forwards' },
        ),
      );

      if (halo) {
        anims.push(
          halo.animate(
            [
              { transform: 'scale(0.75)', opacity: 0.15 },
              { transform: 'scale(1.04)', opacity: 0.72 },
            ],
            { duration: 540, easing: EASE_EXPO, fill: 'forwards' },
          ),
        );
      }

      if (sheen) {
        anims.push(
          sheen.animate(
            [
              { transform: 'translate3d(-120%, 0, 0)' },
              { transform: 'translate3d(120%, 0, 0)' },
            ],
            { duration: 520, delay: 90, easing: EASE_EXPO, fill: 'forwards' },
          ),
        );
      }

      if (wordmark) {
        anims.push(
          wordmark.animate(
            [
              { transform: 'translate3d(-50%, 10px, 0)', opacity: 0 },
              { transform: 'translate3d(-50%, 0, 0)', opacity: 1 },
            ],
            { duration: 420, delay: 60, easing: EASE_EXPO, fill: 'forwards' },
          ),
        );
      }

      // Beat 2 (500ms): Fluid logo flight into the real sidebar/dock/navbar brand logo
      timers.push(
        window.setTimeout(() => {
          if (cancelled) return;

          const target =
            targetRef.current ??
            document.querySelector<HTMLElement>('[data-intro-logo-target="true"]');

          let cx = 42;
          let cy = 32;
          let targetSize = 34;

          if (target) {
            targetRef.current = target;
            const hRect = hero.getBoundingClientRect();
            const tRect = target.getBoundingClientRect();

            if (hRect.width > 0 && tRect.width > 0 && tRect.height > 0) {
              cx = tRect.left + tRect.width / 2;
              cy = tRect.top + tRect.height / 2;
              targetSize = Math.max(tRect.width, tRect.height);
              const dx = cx - (hRect.left + hRect.width / 2);
              const dy = cy - (hRect.top + hRect.height / 2);
              const scale = tRect.width / hRect.width;

              anims.push(
                hero.animate(
                  [
                    { transform: 'translate3d(0, 0, 0) scale(1)' },
                    {
                      transform: `translate3d(${(dx * 0.65).toFixed(2)}px, ${(dy * 0.58).toFixed(2)}px, 0) scale(${(1 + (scale - 1) * 0.62).toFixed(4)})`,
                      offset: 0.45,
                    },
                    { transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(4)})` },
                  ],
                  { duration: 520, easing: EASE_EXPO, fill: 'forwards' },
                ),
              );

              anims.push(
                heroInner.animate(
                  [
                    { borderRadius: '26px', boxShadow: '0 20px 54px -14px rgba(0,0,0,0.82)' },
                    { borderRadius: '28px', boxShadow: '0 6px 18px -6px rgba(0,0,0,0.65)' },
                  ],
                  { duration: 520, easing: EASE_EXPO, fill: 'forwards' },
                ),
              );

              if (trail) {
                anims.push(
                  trail.animate(
                    [
                      { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 0.42 },
                      {
                        transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${Math.max(0.36, scale * 1.1).toFixed(4)})`,
                        opacity: 0,
                      },
                    ],
                    { duration: 540, easing: EASE_EXPO, fill: 'forwards' },
                  ),
                );
              }
            }
          }

          if (wordmark) {
            anims.push(
              wordmark.animate(
                [
                  { transform: 'translate3d(-50%, 0, 0)', opacity: 1 },
                  { transform: 'translate3d(-50%, -8px, 0)', opacity: 0 },
                ],
                { duration: 180, easing: 'ease-out', fill: 'forwards' },
              ),
            );
          }

          if (halo) {
            anims.push(
              halo.animate(
                [
                  { transform: 'scale(1.04)', opacity: 0.72 },
                  { transform: 'scale(1.32)', opacity: 0 },
                ],
                { duration: 360, easing: EASE_EXPO, fill: 'forwards' },
              ),
            );
          }

          // Beat 3 (340ms into flight — continuous overlap, no stop-and-go):
          // Soft-feathered radial sweep from (cx, cy) diagonal to bottom-right + staggered UI emerge!
          timers.push(
            window.setTimeout(() => {
              if (cancelled) return;
              overlay.style.pointerEvents = 'none';

              // Calculate generous feathered sweep radius covering farthest corner
              const maxCorner = Math.hypot(
                Math.max(cx, window.innerWidth - cx),
                Math.max(cy, window.innerHeight - cy),
              );
              const finalRadius = maxCorner * 1.72;

              if (irisGrad) {
                irisGrad.setAttribute('cx', cx.toFixed(1));
                irisGrad.setAttribute('cy', cy.toFixed(1));
                irisGrad.setAttribute('r', (targetSize * 0.6).toFixed(1));

                const startR = targetSize * 0.6;
                const durationMs = 920;
                const t0 = performance.now();
                const easeOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);

                const stepSweep = (now: number) => {
                  if (cancelled) return;
                  const p = Math.min(1, (now - t0) / durationMs);
                  const r = startR + (finalRadius - startR) * easeOutCubic(p);
                  irisGrad.setAttribute('r', r.toFixed(1));
                  if (p < 1) {
                    sweepRaf = window.requestAnimationFrame(stepSweep);
                  }
                };
                sweepRaf = window.requestAnimationFrame(stepSweep);
              } else if (backdrop) {
                anims.push(
                  backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
                    duration: 720,
                    easing: EASE_EXPO,
                    fill: 'forwards',
                  }),
                );
              }

              // Gently fade out backdrop tail at end for zero banding
              if (backdrop) {
                anims.push(
                  backdrop.animate(
                    [
                      { opacity: 1, offset: 0 },
                      { opacity: 1, offset: 0.62 },
                      { opacity: 0, offset: 1 },
                    ],
                    { duration: 960, easing: 'ease-out', fill: 'forwards' },
                  ),
                );
              }

              // Cascade Studio chrome & columns into place (top-left -> bottom-right)
              if (leftRail) {
                anims.push(
                  leftRail.animate(
                    [
                      { opacity: 0, translate: '-14px 0' },
                      { opacity: 1, translate: '0 0' },
                    ],
                    { duration: 540, delay: 40, easing: EASE_EXPO, fill: 'forwards' },
                  ),
                );
              }

              if (topbar) {
                anims.push(
                  topbar.animate(
                    [
                      { opacity: 0, translate: '0 -10px' },
                      { opacity: 1, translate: '0 0' },
                    ],
                    { duration: 520, delay: 75, easing: EASE_EXPO, fill: 'forwards' },
                  ),
                );
              }

              studioPanels.forEach((panel, idx) => {
                anims.push(
                  panel.animate(
                    [
                      { opacity: 0, translate: '0 14px', scale: '0.985' },
                      { opacity: 1, translate: '0 0', scale: '1' },
                    ],
                    {
                      duration: 580,
                      delay: 110 + idx * 65,
                      easing: EASE_EXPO,
                      fill: 'forwards',
                    },
                  ),
                );
              });
            }, 340),
          );

          // Exact touchdown handoff at 500ms into flight (seamless crossfade to real logo)
          timers.push(
            window.setTimeout(() => {
              if (cancelled) return;
              const tgt = targetRef.current;
              if (tgt) {
                tgt.style.transition = 'opacity 100ms ease';
                tgt.style.opacity = '1';
                tgt.classList.remove('dd-logo-land-hit');
                void tgt.offsetWidth;
                tgt.classList.add('dd-logo-land-hit');
              }
              anims.push(
                hero.animate([{ opacity: 1 }, { opacity: 0 }], {
                  duration: 130,
                  easing: 'ease-out',
                  fill: 'forwards',
                }),
              );
            }, 500),
          );

          // Beat 4: Clean unmount once soft sweep & cascade finish
          timers.push(window.setTimeout(finishAndCleanup, 1340));
        }, 500),
      );
    };

    const img = imgRef.current;
    const kick = () => {
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(startChoreography);
      });
    };

    if (img && typeof img.decode === 'function') {
      void img.decode().catch(() => undefined).finally(kick);
    } else {
      kick();
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.cancelAnimationFrame(sweepRaf);
      timers.forEach((id) => window.clearTimeout(id));
      anims.forEach((a) => a.cancel());
      restoreTouched();
      if (targetRef.current) {
        targetRef.current.style.opacity = '';
        targetRef.current.style.transition = '';
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!visible) return null;

  return (
    <div ref={overlayRef} className="dd-intro-overlay" aria-hidden="true">
      <div ref={backdropRef} className="dd-intro-backdrop">
        <svg className="dd-intro-iris-svg" width="100%" height="100%" aria-hidden="true">
          <defs>
            {/* Soft feathered radial reveal gradient in userSpaceOnUse pixels */}
            <radialGradient
              ref={irisGradRef}
              id="dd-intro-feather-grad"
              gradientUnits="userSpaceOnUse"
              cx="42"
              cy="32"
              r="0"
            >
              <stop offset="0%" stopColor="black" />
              <stop offset="52%" stopColor="black" />
              <stop offset="76%" stopColor="#666666" />
              <stop offset="92%" stopColor="#d8d8d8" />
              <stop offset="100%" stopColor="white" />
            </radialGradient>
            <mask id="dd-intro-iris-mask">
              <rect x="0" y="0" width="100%" height="100%" fill="white" />
              <rect x="0" y="0" width="100%" height="100%" fill="url(#dd-intro-feather-grad)" />
            </mask>
          </defs>
          <rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            fill="#0A0D12"
            mask="url(#dd-intro-iris-mask)"
          />
        </svg>
      </div>
      <div ref={haloRef} className="dd-intro-halo" />
      <div ref={trailRef} className="dd-intro-trail" />
      <div ref={heroRef} className="dd-intro-hero">
        <div ref={heroInnerRef} className="dd-intro-hero-inner">
          <img
            ref={imgRef}
            src="/favicon.png"
            alt=""
            width={96}
            height={96}
            decoding="sync"
            className="dd-intro-hero-img"
          />
          <span ref={sheenRef} className="dd-intro-sheen" />
        </div>
      </div>
      <div ref={wordmarkRef} className="dd-intro-wordmark">
        <span className="dd-intro-title">DeskDock</span>
        <span className="dd-intro-sub">STUDIO</span>
      </div>
    </div>
  );
}
