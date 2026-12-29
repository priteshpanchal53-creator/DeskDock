import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Museum-grade fixed studio obsidian backdrop with zero filter: blur() cost.
 * Uses pure multi-stop radial gradients, precision masked grid, hairline light
 * beam, and velvety micro-grain on a single GPU-composited fixed layer.
 * Gently shifts mood tint (Sapphire -> Amber -> Emerald) as you scroll.
 */
export function AmbientBackdrop() {
  const amberRef = useRef<HTMLDivElement>(null);
  const emeraldRef = useRef<HTMLDivElement>(null);
  const beamRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Smooth GPU-only scroll mood transitions (opacity + transform only)
      gsap.to(amberRef.current, {
        opacity: 0.9,
        yPercent: -8,
        ease: 'none',
        scrollTrigger: {
          trigger: '#studio',
          start: 'top bottom',
          end: 'bottom bottom',
          scrub: true,
        },
      });

      gsap.to(emeraldRef.current, {
        opacity: 0.85,
        ease: 'none',
        scrollTrigger: {
          trigger: '#setup',
          start: 'top bottom',
          end: 'center center',
          scrub: true,
        },
      });

      gsap.to(beamRef.current, {
        yPercent: 18,
        ease: 'none',
        scrollTrigger: {
          trigger: document.body,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
        },
      });
    });

    return () => ctx.revert();
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#05060a]"
    >
      {/* Velvet obsidian vertical depth base */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#080b12_0%,#05060a_42%,#07090e_78%,#040508_100%)]" />

      {/* Top zenith sapphire studio key light (zero blur filter) */}
      <div className="absolute inset-0 bg-[radial-gradient(65%_48%_at_50%_-6%,rgba(96,165,250,0.20)_0%,rgba(59,130,246,0.08)_38%,transparent_72%)]" />

      {/* Warm amber rim accent that deepens as you scroll into Studio */}
      <div
        ref={amberRef}
        className="gpu-layer absolute inset-0 bg-[radial-gradient(58%_46%_at_18%_78%,rgba(245,158,11,0.16)_0%,rgba(217,119,6,0.05)_44%,transparent_74%)]"
        style={{ opacity: 0.42 }}
      />

      {/* Cool sapphire / teal counter-rim on right edge */}
      <div className="absolute inset-0 bg-[radial-gradient(48%_44%_at_86%_36%,rgba(56,189,248,0.11)_0%,rgba(37,99,235,0.04)_42%,transparent_70%)]" />

      {/* Soft emerald ambient wash emerging in Setup */}
      <div
        ref={emeraldRef}
        className="gpu-layer absolute inset-0 bg-[radial-gradient(56%_48%_at_50%_62%,rgba(52,211,153,0.13)_0%,transparent_70%)]"
        style={{ opacity: 0 }}
      />

      {/* Subtle architectural diagonal light beam */}
      <div
        ref={beamRef}
        className="gpu-layer absolute -top-[20%] left-1/2 h-[140vh] w-[110vw] -translate-x-1/2 bg-[linear-gradient(122deg,transparent_36%,rgba(255,255,255,0.032)_48%,rgba(147,197,253,0.025)_51%,transparent_62%)]"
      />

      {/* Precision masked dot matrix */}
      <div className="bg-precision-dots absolute inset-0 [mask-image:radial-gradient(ellipse_78%_68%_at_50%_46%,black_25%,transparent_84%)]" />

      {/* Razor-thin horizon hairline light across upper third */}
      <div className="absolute inset-x-[12%] top-[24%] h-px bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.08),transparent)]" />

      {/* Subtle cinema film grain (eliminates dark gradient banding) */}
      <div className="bg-film-grain absolute inset-0" />

      {/* Soft edge vignette for gallery focus */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,transparent_48%,rgba(3,4,7,0.68)_100%)]" />
    </div>
  );
}
