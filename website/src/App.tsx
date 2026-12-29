import { useEffect, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Navbar } from './components/Navbar';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { ParallaxHero } from './components/ParallaxHero';
import { PhoneScrollChapters } from './components/PhoneScrollChapters';
import { StudioStage } from './components/StudioStage';
import { LinkAndDownload } from './components/LinkAndDownload';
import {
  getInitialReleaseSnapshot,
  getLatestRelease,
  type ReleaseInfo,
} from './lib/releaseCache';

gsap.registerPlugin(ScrollTrigger);

export function App() {
  const [release, setRelease] = useState<ReleaseInfo>(() => getInitialReleaseSnapshot());

  useEffect(() => {
    let active = true;
    void getLatestRelease().then((info) => {
      if (active) setRelease(info);
    });
    return () => {
      active = false;
    };
  }, []);

  // Osmo Supply pattern: sync Lenis smooth scroll with GSAP ScrollTrigger ticker
  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const lenis = new Lenis({
      lerp: 0.1,
      wheelMultiplier: 1.05,
      smoothWheel: true,
    });

    lenis.on('scroll', ScrollTrigger.update);
    const updateLenis = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(updateLenis);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(updateLenis);
      lenis.destroy();
    };
  }, []);

  return (
    <div className="relative min-h-screen bg-[#05060a] text-[#f4f5f8]">
      <AmbientBackdrop />
      <Navbar studioExeUrl={release.studioExe.url} />
      <main className="relative z-10">
        <ParallaxHero release={release} />
        <PhoneScrollChapters />
        <StudioStage />
        <LinkAndDownload release={release} />
      </main>
    </div>
  );
}

export default App;
