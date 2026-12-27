import React from 'react';
import { Composition } from 'remotion';
import { DeskDockIntro } from './DeskDockIntro';
import { DeskDockIntro60 } from './DeskDockIntro60';
import { DeskDockIntro21st } from './DeskDockIntro21st';
import { DeskDockLaunch } from './DeskDockLaunch';
import { DeskDockReel9x16 } from './DeskDockReel9x16';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="DeskDockReel9x16"
        component={DeskDockReel9x16}
        durationInFrames={1800}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="DeskDockLaunch"
        component={DeskDockLaunch}
        durationInFrames={1800}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="DeskDockIntro21st"
        component={DeskDockIntro21st}
        durationInFrames={1800}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="DeskDockIntro60"
        component={DeskDockIntro60}
        durationInFrames={1800}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="DeskDockIntro"
        component={DeskDockIntro}
        durationInFrames={900}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="DeskDockIntroVertical"
        component={DeskDockIntro}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
      />
    </>
  );
};
