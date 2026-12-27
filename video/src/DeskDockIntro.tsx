import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { COLORS } from './theme';
import { GlassCaption } from './components/GlassCaption';
import { Shot1LogoReveal } from './scenes/Shot1LogoReveal';
import { Shot2DrawerHook } from './scenes/Shot2DrawerHook';
import { Shot3HeroHome } from './scenes/Shot3HeroHome';
import { Shot4SystemShortcuts } from './scenes/Shot4SystemShortcuts';
import { Shot5WebPanelSync } from './scenes/Shot5WebPanelSync';
import { Shot6MultiConnect } from './scenes/Shot6MultiConnect';
import { Shot7EndCard } from './scenes/Shot7EndCard';
import timing from './timing.json';

const FPS = 30;

/**
 * DeskDock 30-second Cinematic Intro (900 frames @ 30fps, 1920x1080).
 * All VO audio & burned-in frosted-glass captions are driven directly from src/timing.json.
 */
export const DeskDockIntro: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      {/* Shot 1 (0:00-0:03) Logo Reveal */}
      <Sequence from={0} durationInFrames={90}>
        <Shot1LogoReveal />
      </Sequence>

      {/* Shot 2 (0:03-0:07) Drawer Hook */}
      <Sequence from={90} durationInFrames={120}>
        <Shot2DrawerHook />
      </Sequence>

      {/* Shot 3 (0:07-0:12) Hero Home & Pet Reaction */}
      <Sequence from={210} durationInFrames={150}>
        <Shot3HeroHome />
      </Sequence>

      {/* Shot 4 (0:12-0:16) System & Shortcuts */}
      <Sequence from={360} durationInFrames={120}>
        <Shot4SystemShortcuts />
      </Sequence>

      {/* Shot 5 (0:16-0:21) Web Panel Live Sync */}
      <Sequence from={480} durationInFrames={150}>
        <Shot5WebPanelSync />
      </Sequence>

      {/* Shot 6 (0:21-0:25) Multi-Phone USB & Wi-Fi Connect */}
      <Sequence from={630} durationInFrames={120}>
        <Shot6MultiConnect />
      </Sequence>

      {/* Shot 7 (0:25-0:30) End Card */}
      <Sequence from={750} durationInFrames={150}>
        <Shot7EndCard />
      </Sequence>

      {/* Voiceover Audio Tracks + Burned-in Glass Captions */}
      {timing.segments.map((seg) => {
        const from = Math.max(0, Math.round(seg.start_s * FPS));
        const durationInFrames = Math.max(15, Math.round(seg.duration_s * FPS));
        return (
          <Sequence key={seg.id} from={from} durationInFrames={durationInFrames}>
            <Audio src={staticFile(seg.file)} volume={1} />
            <GlassCaption text={seg.text} durationFrames={durationInFrames} />
          </Sequence>
        );
      })}

      {/* Optional background music slot (ducked under VO):
          Drop your royalty-free track at video/public/audio/music.mp3 and uncomment: */}
      {/* <Audio src={staticFile('audio/music.mp3')} volume={(f) => {
        const t = f / FPS;
        const voActive = timing.segments.some((s) => t >= s.start_s - 0.15 && t <= s.end_s + 0.15);
        return voActive ? 0.16 : 0.42;
      }} /> */}
    </AbsoluteFill>
  );
};
