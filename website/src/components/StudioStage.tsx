import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const STUDIO_CHAPTERS = [
  {
    num: '01',
    title: 'Themes',
    caption: 'Presets, blur & Liquid Glass.',
    src: '/screens/studio-themes.jpg',
    alt: 'Real DeskDock Studio Themes & Appearance',
  },
  {
    num: '02',
    title: 'Pets',
    caption: 'Pixel Cat or Classic Bot.',
    src: '/screens/studio-pets.jpg',
    alt: 'Real DeskDock Studio Companion Pets',
  },
  {
    num: '03',
    title: 'Widgets',
    caption: 'Modular snap-grid gallery.',
    src: '/screens/studio-widgets.jpg',
    alt: 'Real DeskDock Studio Widget Gallery',
  },
  {
    num: '04',
    title: 'Layout',
    caption: 'Edit on PC. Push live.',
    src: '/screens/studio-layout.jpg',
    alt: 'Real DeskDock Studio 12x12 Layout Editor',
  },
] as const;

/**
 * Pure 120fps GPU-composited pinned 3D scroll showcase for DeskDock Studio.
 * Zero React state updates during scroll; all 3D transforms & cross-fades run
 * directly on hardware compositor layers via ScrollTrigger.
 */
export function StudioStage() {
  const wrapRef = useRef<HTMLElement>(null);
  const rigRef = useRef<HTMLDivElement>(null);
  const bgWordRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const rig = rigRef.current;
    if (!wrap || !rig) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: wrap,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
        },
      });

      // Sweeping 3D desktop-frame orbit across the 4 real Studio screens
      tl.fromTo(
        rig,
        { rotateY: 13, rotateX: 10, rotateZ: 1.5, scale: 0.88 },
        { rotateY: -9, rotateX: 3, rotateZ: -1, scale: 1.0, ease: 'none', duration: 1 }
      )
        .to(rig, { rotateY: 8, rotateX: 5, rotateZ: 1, scale: 0.96, ease: 'none', duration: 1 })
        .to(rig, { rotateY: -6, rotateX: 2, rotateZ: -0.8, scale: 1.02, ease: 'none', duration: 1 })
        .to(rig, { rotateY: 0, rotateX: 0, rotateZ: 0, scale: 0.99, ease: 'none', duration: 1 });

      STUDIO_CHAPTERS.forEach((_, i) => {
        if (i === 0) return;
        const at = i - 0.12;
        tl.fromTo(
          `[data-st-img="${i}"]`,
          { opacity: 0, scale: 1.03 },
          { opacity: 1, scale: 1, duration: 0.24, ease: 'none' },
          at
        );
        tl.to(
          `[data-st-head="${i - 1}"]`,
          { opacity: 0, y: -16, duration: 0.18, ease: 'none' },
          at
        );
        tl.fromTo(
          `[data-st-head="${i}"]`,
          { opacity: 0, y: 18 },
          { opacity: 1, y: 0, duration: 0.2, ease: 'none' },
          at + 0.08
        );
        tl.to(
          `[data-st-dot="${i - 1}"]`,
          { opacity: 0.32, scale: 0.85, duration: 0.18, ease: 'none' },
          at
        );
        tl.to(
          `[data-st-dot="${i}"]`,
          { opacity: 1, scale: 1.25, duration: 0.18, ease: 'none' },
          at
        );
      });

      if (bgWordRef.current) {
        gsap.to(bgWordRef.current, {
          xPercent: 22,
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
    <section id="studio" ref={wrapRef} className="relative h-[380vh] bg-transparent">
      <div className="sticky top-0 flex h-[100svh] flex-col items-center justify-center overflow-hidden px-4 sm:px-6 gpu-contain">
        {/* Zero-cost radial glow */}
        <div aria-hidden="true" className="glow-studio pointer-events-none absolute inset-0" />

        {/* Horizontal parallax backdrop word (opposite drift from Phone section) */}
        <div
          ref={bgWordRef}
          aria-hidden="true"
          className="gpu-layer pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 whitespace-nowrap select-none font-extrabold tracking-[-0.06em] text-white/[0.024] text-[clamp(7rem,20vw,16rem)]"
        >
          THEMES &nbsp; PETS &nbsp; WIDGETS &nbsp; LAYOUT
        </div>

        {/* GPU cross-faded chapter titles */}
        <div className="relative z-20 mb-6 h-[88px] w-full max-w-lg text-center sm:mb-7">
          {STUDIO_CHAPTERS.map((ch, i) => (
            <div
              key={ch.num}
              data-st-head={i}
              className="gpu-layer absolute inset-x-0 top-0"
              style={{ opacity: i === 0 ? 1 : 0 }}
            >
              <span className="text-[11px] font-bold tracking-[0.22em] text-amber-400 tabular-nums">
                STUDIO · {ch.num} / 04
              </span>
              <h2 className="mt-1.5 text-[clamp(2.2rem,5vw,3.8rem)] font-bold leading-none tracking-[-0.04em] text-white">
                {ch.title}
              </h2>
              <p className="mt-2 text-[14px] text-[#8e96a4]">{ch.caption}</p>
            </div>
          ))}
        </div>

        {/* Real 3D rotating DeskDock Studio frame */}
        <div className="relative z-20 w-full max-w-[900px] [perspective:1500px]">
          <div ref={rigRef} className="gpu-layer">
            <div className="studio-chassis relative overflow-hidden rounded-[20px] p-1.5 sm:rounded-[26px] sm:p-2">
              <div className="relative aspect-[1440/900] w-full overflow-hidden rounded-[15px] sm:rounded-[20px] bg-[#06070a]">
                {STUDIO_CHAPTERS.map((ch, i) => (
                  <img
                    key={ch.src}
                    data-st-img={i}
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
        <div className="relative z-20 mt-7 flex items-center gap-3">
          {STUDIO_CHAPTERS.map((ch, i) => (
            <span
              key={ch.num}
              data-st-dot={i}
              className="gpu-layer h-2 w-2 rounded-full bg-amber-400"
              style={{ opacity: i === 0 ? 1 : 0.32, transform: i === 0 ? 'scale(1.25)' : 'scale(0.85)' }}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
