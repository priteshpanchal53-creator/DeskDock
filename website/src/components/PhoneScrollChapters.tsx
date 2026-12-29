import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CHAPTERS = [
  { num: '01', title: 'Home', caption: 'Pixel Cat & live clock.', src: '/screens/phone-home.jpg', alt: 'Real DeskDock Home screen' },
  { num: '02', title: 'Shortcuts', caption: 'Ten one-tap PC actions.', src: '/screens/phone-shortcuts.jpg', alt: 'Real DeskDock Shortcuts screen' },
  { num: '03', title: 'System', caption: 'Usage only. Zero bloat.', src: '/screens/phone-system.jpg', alt: 'Real DeskDock System screen' },
  { num: '04', title: 'AI Quotas', caption: 'Claude Code, Codex, Antigravity.', src: '/screens/phone-ai.jpg', alt: 'Real DeskDock AI screen' },
] as const;

/**
 * Pure 120fps GSAP-driven 3D scroll showcase.
 * Zero React state updates during scroll! All opacity & 3D transforms are
 * updated directly on GPU compositor layers by ScrollTrigger.
 */
export function PhoneScrollChapters() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<HTMLDivElement>(null);
  const bgWordRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const rig = rigRef.current;
    if (!wrap || !rig) return;

    const ctx = gsap.context(() => {
      // Smooth 3D phone orbit across 4 chapters (transform only!)
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: wrap,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
        },
      });

      tl.fromTo(
        rig,
        { rotateY: -15, rotateX: 11, rotateZ: -2.5, scale: 0.9 },
        { rotateY: 11, rotateX: 3, rotateZ: 1.5, scale: 1.02, ease: 'none', duration: 1 }
      )
        .to(rig, { rotateY: -10, rotateX: 6, rotateZ: -1.5, scale: 0.96, ease: 'none', duration: 1 })
        .to(rig, { rotateY: 8, rotateX: 2, rotateZ: 1, scale: 1.03, ease: 'none', duration: 1 })
        .to(rig, { rotateY: 0, rotateX: 0, rotateZ: 0, scale: 0.99, ease: 'none', duration: 1 });

      // Cross-fade real screenshots & titles purely on GPU (ZERO React re-renders!)
      CHAPTERS.forEach((_, i) => {
        if (i === 0) return;
        const startAt = i - 0.12;
        tl.fromTo(
          `[data-ch-img="${i}"]`,
          { opacity: 0, scale: 1.03 },
          { opacity: 1, scale: 1, duration: 0.24, ease: 'none' },
          startAt
        );
        tl.to(
          `[data-ch-head="${i - 1}"]`,
          { opacity: 0, y: -16, duration: 0.18, ease: 'none' },
          startAt
        );
        tl.fromTo(
          `[data-ch-head="${i}"]`,
          { opacity: 0, y: 18 },
          { opacity: 1, y: 0, duration: 0.2, ease: 'none' },
          startAt + 0.08
        );
        tl.to(
          `[data-ch-dot="${i - 1}"]`,
          { opacity: 0.35, scale: 0.85, duration: 0.18, ease: 'none' },
          startAt
        );
        tl.to(
          `[data-ch-dot="${i}"]`,
          { opacity: 1, scale: 1.25, duration: 0.18, ease: 'none' },
          startAt
        );
      });

      // Horizontal parallax word drift
      if (bgWordRef.current) {
        gsap.to(bgWordRef.current, {
          xPercent: -24,
          ease: 'none',
          scrollTrigger: {
            trigger: wrap,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        });
      }
    }, wrapRef);

    return () => ctx.revert();
  }, []);

  return (
    <section id="phone" ref={wrapRef} className="relative h-[380vh] bg-transparent">
      <div className="sticky top-0 flex h-[100svh] flex-col items-center justify-center overflow-hidden px-4 sm:px-6 gpu-contain">
        {/* Zero-cost radial backdrop */}
        <div aria-hidden="true" className="glow-studio pointer-events-none absolute inset-0" />

        {/* Parallax giant backdrop word */}
        <div
          ref={bgWordRef}
          aria-hidden="true"
          className="gpu-layer pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 whitespace-nowrap select-none font-extrabold tracking-[-0.06em] text-white/[0.024] text-[clamp(7rem,20vw,16rem)]"
        >
          HOME &nbsp; SHORTCUTS &nbsp; SYSTEM &nbsp; AI
        </div>

        {/* Overlapping GPU-crossfaded minimal headings */}
        <div className="relative z-20 mb-8 h-[88px] w-full max-w-lg text-center">
          {CHAPTERS.map((ch, i) => (
            <div
              key={ch.num}
              data-ch-head={i}
              className="gpu-layer absolute inset-x-0 top-0"
              style={{ opacity: i === 0 ? 1 : 0 }}
            >
              <span className="text-[11px] font-bold tracking-[0.22em] text-blue-400 tabular-nums">
                {ch.num} / 04
              </span>
              <h2 className="mt-1.5 text-[clamp(2.2rem,5vw,3.8rem)] font-bold leading-none tracking-[-0.04em] text-white">
                {ch.title}
              </h2>
              <p className="mt-2 text-[14px] text-[#8e96a4]">{ch.caption}</p>
            </div>
          ))}
        </div>

        {/* Real 3D rotating phone chassis containing the 4 real screenshots */}
        <div className="relative z-20 w-full max-w-[820px] [perspective:1500px]">
          <div ref={rigRef} className="gpu-layer">
            <div className="phone-chassis rounded-[24px] p-[8px] sm:rounded-[34px] sm:p-[11px]">
              <div className="relative aspect-[1280/600] w-full overflow-hidden rounded-[18px] sm:rounded-[25px] bg-[#06070a]">
                {CHAPTERS.map((ch, i) => (
                  <img
                    key={ch.src}
                    data-ch-img={i}
                    src={ch.src}
                    alt={ch.alt}
                    loading="eager"
                    decoding="async"
                    className="gpu-layer absolute inset-0 h-full w-full object-cover"
                    style={{ opacity: i === 0 ? 1 : 0 }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Minimal indicator dots */}
        <div className="relative z-20 mt-8 flex items-center gap-3">
          {CHAPTERS.map((ch, i) => (
            <span
              key={ch.num}
              data-ch-dot={i}
              className="gpu-layer h-2 w-2 rounded-full bg-white"
              style={{ opacity: i === 0 ? 1 : 0.35, transform: i === 0 ? 'scale(1.25)' : 'scale(0.85)' }}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
