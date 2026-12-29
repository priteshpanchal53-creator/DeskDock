import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { animate, svg } from 'animejs';
import { Download, Smartphone } from 'lucide-react';
import type { ReleaseInfo } from '../lib/releaseCache';

gsap.registerPlugin(ScrollTrigger);

const HERO_SCREENS = [
  { id: 'home', label: 'Home', src: '/screens/phone-home.jpg', alt: 'DeskDock real Home screen with Pixel Cat' },
  { id: 'shortcuts', label: 'Shortcuts', src: '/screens/phone-shortcuts.jpg', alt: 'DeskDock real Shortcuts deck' },
  { id: 'system', label: 'System', src: '/screens/phone-system.jpg', alt: 'DeskDock real System usage stats' },
  { id: 'ai', label: 'AI', src: '/screens/phone-ai.jpg', alt: 'DeskDock real AI quotas screen' },
] as const;

export function ParallaxHero({ release }: { release: ReleaseInfo }) {
  const heroRef = useRef<HTMLDivElement>(null);
  const arrowRef = useRef<SVGPathElement>(null);
  const phoneTiltRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      // Pure GPU 120fps multi-layer Osmo parallax (transform ONLY — zero filter blur!)
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: el,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });

      tl.to('[data-pl="bg"]', { yPercent: 32, ease: 'none' }, 0)
        .to('[data-pl="title"]', { yPercent: 46, scale: 0.94, opacity: 0.25, ease: 'none' }, 0)
        .to('[data-pl="phone"]', { yPercent: -10, rotateX: 20, rotateZ: 0, scale: 0.96, ease: 'none' }, 0)
        .to('[data-pl="cta"]', { yPercent: 22, opacity: 0.2, ease: 'none' }, 0);
    }, heroRef);

    // Zero-cost mouse tilt via gsap.quickTo (bypass React state completely for 120fps!)
    const tilt = phoneTiltRef.current;
    let onMove: ((e: PointerEvent) => void) | null = null;
    let onLeave: (() => void) | null = null;

    if (tilt && window.matchMedia?.('(pointer: fine)').matches) {
      const rx = gsap.quickTo(tilt, 'rotateX', { duration: 0.35, ease: 'power3.out' });
      const ry = gsap.quickTo(tilt, 'rotateY', { duration: 0.35, ease: 'power3.out' });
      onMove = (e: PointerEvent) => {
        const px = e.clientX / window.innerWidth - 0.5;
        const py = e.clientY / window.innerHeight - 0.5;
        rx(7 - py * 12);
        ry(px * 14);
      };
      onLeave = () => {
        rx(7);
        ry(0);
      };
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerleave', onLeave, { passive: true });
    }

    if (arrowRef.current) {
      try {
        const drawable = svg.createDrawable(arrowRef.current);
        animate(drawable, {
          draw: ['0 0', '0 1'],
          duration: 950,
          delay: 450,
          ease: 'inOutQuad',
        });
      } catch {}
    }

    return () => {
      ctx.revert();
      if (onMove) window.removeEventListener('pointermove', onMove);
      if (onLeave) window.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <section ref={heroRef} className="relative min-h-[100svh] overflow-hidden bg-transparent">
      {/* Zero-cost radial glow layer */}
      <div
        data-pl="bg"
        aria-hidden="true"
        className="gpu-layer pointer-events-none absolute inset-0"
      >
        <div className="glow-hero absolute inset-0" />
      </div>

      <div className="relative z-10 flex min-h-[100svh] flex-col items-center justify-center px-4 pt-20 pb-12 sm:px-6">
        {/* Giant display wordmark behind the real 3D phone */}
        <h1
          data-pl="title"
          className="gpu-layer pointer-events-none select-none text-center font-extrabold leading-[0.84] tracking-[-0.06em] text-transparent bg-clip-text bg-gradient-to-b from-white via-[#eff1f6] to-[#566070] text-[clamp(4.4rem,18vw,14.5rem)]"
        >
          DeskDock
        </h1>

        {/* Real 3D phone frame with 100% REAL app screenshots */}
        <div
          data-pl="phone"
          className="gpu-layer relative z-20 -mt-[4.5vw] w-full max-w-[740px] sm:-mt-[5.6vw] [perspective:1400px]"
        >
          {/* Minimal anime.js arrow cue */}
          <div className="pointer-events-none absolute -right-24 top-6 z-30 hidden flex-col items-start lg:flex">
            <span className="font-hand text-[26px] leading-none text-amber-300 -rotate-6">
              Real app
            </span>
            <svg width="68" height="38" viewBox="0 0 68 38" fill="none" className="-mt-1 -ml-8 text-amber-300/80">
              <path
                ref={arrowRef}
                d="M62 6 C 42 4, 26 14, 10 30 M10 30 L 22 28 M10 30 L 13 18"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div
            ref={phoneTiltRef}
            className="gpu-layer"
            style={{ transform: 'rotateX(7deg) rotateZ(-2deg)' }}
          >
            <div className="phone-chassis relative rounded-[24px] p-[8px] sm:rounded-[32px] sm:p-[11px]">
              <div className="relative aspect-[1280/600] w-full overflow-hidden rounded-[18px] sm:rounded-[23px] bg-[#06070a]">
                {HERO_SCREENS.map((screen, idx) => (
                  <img
                    key={screen.id}
                    src={screen.src}
                    alt={screen.alt}
                    decoding="async"
                    fetchPriority={idx === 0 ? 'high' : 'low'}
                    className="gpu-layer absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ease-out"
                    style={{ opacity: idx === active ? 1 : 0 }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Crisp minimal screen switcher pills */}
          <div className="mt-4 flex items-center justify-center gap-1.5">
            {HERO_SCREENS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActive(idx)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  idx === active
                    ? 'bg-white/14 text-white border border-white/20'
                    : 'text-[#7e8796] border border-transparent hover:text-white/90'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Ultra-minimal tagline + ONLY the 2 downloads */}
        <div
          data-pl="cta"
          className="gpu-layer relative z-20 mt-6 flex flex-col items-center text-center"
        >
          <p className="text-[16px] sm:text-[18px] font-medium tracking-[-0.015em] text-[#aeb6c4]">
            Android deck for Windows. Free &amp; local.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <a
              href={release.studioExe.url}
              className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-6 py-3 text-[14px] font-bold text-[#08090c] transition-transform duration-150 hover:bg-amber-300 active:scale-95"
            >
              <Download className="h-4 w-4 stroke-[2.4]" />
              Studio .exe
            </a>

            <a
              href={release.androidApk.url}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-6 py-3 text-[14px] font-semibold text-white transition-transform duration-150 hover:bg-white/[0.12] active:scale-95"
            >
              <Smartphone className="h-4 w-4 text-emerald-400" />
              Android .apk
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
