import React from 'react';
import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { COLORS, FONT_FAMILY, glassCardStyle } from './theme';
import { GlassCaption } from './components/GlassCaption';
import { Phone3D } from './components/Phone3D';
import { Browser3D } from './components/Browser3D';
import { RealScreen } from './components/AssetScreen';
import timing60 from './timing60.json';

const FPS = 30;
const EASE = Easing.bezier(0.16, 1, 0.3, 1);

const SceneFade: React.FC<{ duration: number; children: React.ReactNode }> = ({ duration, children }) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [duration - 14, duration], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <AbsoluteFill style={{ opacity: Math.min(fadeIn, fadeOut) }}>{children}</AbsoluteFill>;
};

const SceneTag: React.FC<{ text: string; accent?: string }> = ({ text, accent = COLORS.teal }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [8, 24], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const y = interpolate(frame, [8, 24], [-12, 0], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        ...glassCardStyle,
        position: 'absolute',
        top: 52,
        left: 68,
        padding: '10px 22px',
        borderRadius: 999,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        fontFamily: FONT_FAMILY,
        fontSize: 18,
        fontWeight: 600,
        letterSpacing: '0.08em',
        color: COLORS.text,
        textTransform: 'uppercase',
        opacity,
        transform: `translateY(${y}px)`,
        zIndex: 20,
      }}
    >
      <span style={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: accent }} />
      <span>{text}</span>
    </div>
  );
};

/* ---------- Scene 1 (0-120): Logo Reveal ---------- */
const S1Logo: React.FC = () => {
  const frame = useCurrentFrame();
  const amberX = interpolate(frame, [4, 58], [-115, 115], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const tealX = interpolate(frame, [10, 68], [115, -115], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const scale = interpolate(frame, [24, 64], [0.84, 1], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const op = interpolate(frame, [22, 46], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const subOp = interpolate(frame, [52, 74], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          width: '48%',
          height: '130%',
          backgroundColor: COLORS.amber,
          transform: `translateX(${amberX}%) skewX(-14deg)`,
          opacity: frame < 58 ? 0.96 : interpolate(frame, [58, 76], [0.96, 0], { extrapolateRight: 'clamp' }),
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: '42%',
          height: '130%',
          backgroundColor: COLORS.teal,
          transform: `translateX(${tealX}%) skewX(-14deg)`,
          opacity: frame < 66 ? 0.96 : interpolate(frame, [66, 84], [0.96, 0], { extrapolateRight: 'clamp' }),
        }}
      />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, opacity: op, transform: `scale(${scale})` }}>
        <div style={{ width: 248, height: 248, borderRadius: 58, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.24)', boxShadow: '0 32px 72px rgba(0,0,0,0.72)' }}>
          <Img src={staticFile('logo.png')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
        <div style={{ fontFamily: FONT_FAMILY, fontSize: 92, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1 }}>
          <span style={{ color: COLORS.text }}>Desk</span>
          <span style={{ color: COLORS.amber }}>Dock</span>
        </div>
        <div style={{ opacity: subOp, fontFamily: FONT_FAMILY, fontSize: 28, color: COLORS.textMuted, fontWeight: 500 }}>
          Glass desk companion for your Windows PC
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Scene 2 (120-300): Drawer Hook ---------- */
const S2Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const drawerX = interpolate(frame, [0, 48], [-260, 0], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const drawerOp = interpolate(frame, [66, 108], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const phoneX = interpolate(frame, [18, 128], [-380, 310], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const phoneY = interpolate(frame, [18, 76, 134], [140, -70, 72], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rotY = interpolate(frame, [18, 128], [28, -12], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const monOp = interpolate(frame, [44, 88], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneFade duration={180}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: '12%', top: '16%', width: 260, height: 260, borderRadius: '50%', backgroundColor: COLORS.amber, opacity: 0.16 }} />
        <div style={{ position: 'absolute', right: '14%', bottom: '18%', width: 300, height: 300, borderRadius: 52, backgroundColor: COLORS.teal, opacity: 0.16 }} />
        <SceneTag text="Second Life for Old Hardware" accent={COLORS.amber} />

        <div
          style={{
            position: 'absolute',
            left: 160,
            bottom: 185,
            width: 520,
            height: 148,
            borderRadius: 18,
            backgroundColor: '#1E2127',
            borderTop: '2px solid rgba(255,255,255,0.22)',
            boxShadow: '0 28px 54px rgba(0,0,0,0.6)',
            transform: `translateX(${drawerX}px)`,
            opacity: drawerOp,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div style={{ width: 112, height: 12, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.22)' }} />
        </div>

        <div style={{ position: 'absolute', left: 200, top: 200, width: 790, height: 440, opacity: monOp, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div
            style={{
              width: '100%',
              height: 392,
              borderRadius: 24,
              backgroundColor: '#1A1D23',
              border: '2px solid rgba(255,255,255,0.14)',
              boxShadow: '0 32px 64px rgba(0,0,0,0.65)',
              overflow: 'hidden',
            }}
          >
            <RealScreen filename="panel-layout.png" />
          </div>
          <div style={{ width: 88, height: 34, backgroundColor: '#1A1D23' }} />
          <div style={{ width: 220, height: 14, borderRadius: 999, backgroundColor: '#252932' }} />
        </div>

        <Phone3D width={900} height={416} translateX={phoneX} translateY={phoneY} rotateY={rotY} scale={0.62}>
          <RealScreen filename="phone-home.png" />
        </Phone3D>
      </AbsoluteFill>
    </SceneFade>
  );
};

/* ---------- Scene 3 (300-480): Hero Home ---------- */
const S3Hero: React.FC = () => {
  const frame = useCurrentFrame();
  const rotY = interpolate(frame, [0, 180], [-14, 10], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rotX = interpolate(frame, [0, 180], [8, 2], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const scale = interpolate(frame, [0, 180], [0.92, 1.08], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneFade duration={180}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: '18%', top: '18%', width: 320, height: 320, borderRadius: '50%', backgroundColor: COLORS.teal, opacity: 0.2 }} />
        <div style={{ position: 'absolute', right: '18%', bottom: '18%', width: 300, height: 300, borderRadius: 56, backgroundColor: COLORS.amber, opacity: 0.18 }} />
        <SceneTag text="Frosted-Glass Companion" accent={COLORS.teal} />
        <Phone3D width={1080} height={492} rotateX={rotX} rotateY={rotY} scale={scale} accent={COLORS.teal}>
          <RealScreen filename="phone-home.png" />
        </Phone3D>
      </AbsoluteFill>
    </SceneFade>
  );
};

/* ---------- Scene 4 (480-645): Pixel Pet & Room ---------- */
const S4Pets: React.FC = () => {
  const frame = useCurrentFrame();
  const leftX = interpolate(frame, [0, 50], [-140, -340], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rightX = interpolate(frame, [0, 50], [220, 410], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneFade duration={165}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: '24%', bottom: '14%', width: 280, height: 280, borderRadius: '50%', backgroundColor: COLORS.amber, opacity: 0.18 }} />
        <SceneTag text="Interactive Desk Pet" accent={COLORS.amber} />
        <div style={{ position: 'absolute' }}>
          <Browser3D width={780} height={488} translateX={leftX} rotateY={11} rotateX={3} url="127.0.0.1:8420/panel · Pets">
            <RealScreen filename="panel-pets.png" />
          </Browser3D>
        </div>
        <div style={{ position: 'absolute' }}>
          <Phone3D width={760} height={352} translateX={rightX} translateY={26} rotateY={-12} rotateX={4} accent={COLORS.amber}>
            <RealScreen filename="phone-home.png" />
          </Phone3D>
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
};

/* ---------- Scene 5 (645-825): Real-time System Monitoring ---------- */
const S5System: React.FC = () => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, 180], [0.9, 1.07], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rotY = interpolate(frame, [0, 180], [10, -8], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneFade duration={180}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', right: '16%', top: '16%', width: 320, height: 320, borderRadius: '50%', backgroundColor: COLORS.teal, opacity: 0.2 }} />
        <SceneTag text="Real-Time Telemetry · Zero Temps" accent={COLORS.teal} />
        <Phone3D width={1080} height={492} rotateY={rotY} rotateX={4} scale={scale} accent={COLORS.teal}>
          <RealScreen filename="phone-system.png" />
        </Phone3D>
      </AbsoluteFill>
    </SceneFade>
  );
};

/* ---------- Scene 6 (825-1035): Shortcuts, Apps & Discord ---------- */
const S6ShortcutsApps: React.FC = () => {
  const frame = useCurrentFrame();
  const stage = frame < 72 ? 0 : frame < 140 ? 1 : 2;
  const tapScale = frame >= 28 && frame <= 52 ? interpolate(frame, [28, 52], [0.35, 2.4], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 0;
  const tapOp = frame >= 28 && frame <= 52 ? interpolate(frame, [28, 52], [0.9, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 0;

  return (
    <SceneFade duration={210}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: '16%', top: '20%', width: 300, height: 300, borderRadius: 48, backgroundColor: stage === 1 ? COLORS.amber : COLORS.teal, opacity: 0.18 }} />
        <SceneTag
          text={stage === 0 ? 'One-Tap Shortcuts' : stage === 1 ? 'Phone Apps Dock' : 'Quick-Add App Presets'}
          accent={stage === 1 ? COLORS.amber : COLORS.teal}
        />

        {stage < 2 ? (
          <Phone3D width={1080} height={492} rotateY={stage === 0 ? -8 : 8} rotateX={3} accent={stage === 1 ? COLORS.amber : COLORS.teal}>
            <div style={{ position: 'relative', width: '100%', height: '100%' }}>
              <RealScreen filename={stage === 0 ? 'phone-shortcuts.png' : 'phone-apps.png'} />
              {stage === 0 && tapOp > 0 && (
                <div
                  style={{
                    position: 'absolute',
                    left: '28%',
                    top: '36%',
                    width: 68,
                    height: 68,
                    borderRadius: '50%',
                    border: `4px solid ${COLORS.teal}`,
                    opacity: tapOp,
                    transform: `translate(-50%, -50%) scale(${tapScale})`,
                  }}
                />
              )}
            </div>
          </Phone3D>
        ) : (
          <Browser3D width={1060} height={660} rotateY={-4} rotateX={3} url="127.0.0.1:8420/panel · Apps">
            <RealScreen filename="panel-apps.png" />
          </Browser3D>
        )}
      </AbsoluteFill>
    </SceneFade>
  );
};

/* ---------- Scene 7 (1035-1245): Web Panel Layout Editor & Widgets ---------- */
const S7Panel: React.FC = () => {
  const frame = useCurrentFrame();
  const showWidgets = frame >= 105;
  const rotY = interpolate(frame, [0, 210], [8, -6], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneFade duration={210}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', right: '14%', bottom: '16%', width: 320, height: 320, borderRadius: '50%', backgroundColor: COLORS.amber, opacity: 0.16 }} />
        <SceneTag text={showWidgets ? 'Rich Widget Gallery' : '12×12 Drag-and-Drop Editor'} accent={COLORS.amber} />
        <Browser3D
          width={1140}
          height={700}
          rotateY={rotY}
          rotateX={3}
          url={showWidgets ? '127.0.0.1:8420/panel · Widgets' : '127.0.0.1:8420/panel · Layout Editor'}
        >
          <RealScreen filename={showWidgets ? 'panel-widgets.png' : 'panel-layout.png'} />
        </Browser3D>
      </AbsoluteFill>
    </SceneFade>
  );
};

/* ---------- Scene 8 (1245-1425): Themes & Live Sync ---------- */
const S8Themes: React.FC = () => {
  const frame = useCurrentFrame();
  const leftX = interpolate(frame, [0, 44], [-420, -290], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rightX = interpolate(frame, [0, 44], [520, 420], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneFade duration={180}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: '12%', bottom: '18%', width: 300, height: 300, borderRadius: '50%', backgroundColor: COLORS.amber, opacity: 0.18 }} />
        <SceneTag text="Live Theme Sync" accent={COLORS.teal} />
        <div style={{ position: 'absolute' }}>
          <Browser3D width={830} height={520} translateX={leftX} rotateY={10} rotateX={3} url="127.0.0.1:8420/panel · Themes">
            <RealScreen filename="panel-themes.png" />
          </Browser3D>
        </div>
        <div style={{ position: 'absolute' }}>
          <Phone3D width={740} height={344} translateX={rightX} translateY={26} rotateY={-12} rotateX={4} accent={COLORS.amber}>
            <RealScreen filename="phone-ai.png" />
          </Phone3D>
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
};

/* ---------- Scene 9 (1425-1590): Multi-Phone Wi-Fi & USB ---------- */
const S9Connect: React.FC = () => {
  const frame = useCurrentFrame();
  const rise = interpolate(frame, [0, 38], [60, 0], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneFade duration={165}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', width: 420, height: 420, borderRadius: '50%', backgroundColor: COLORS.teal, opacity: 0.14, top: '16%' }} />
        <SceneTag text="Wi-Fi TLS · USB ADB Reverse · Multi-Phone" accent={COLORS.teal} />

        <svg width="1200" height="300" viewBox="0 0 1200 300" style={{ position: 'absolute', top: 165 }}>
          <path d="M 600 30 L 230 205" stroke={COLORS.teal} strokeWidth="3" strokeDasharray="10 10" fill="none" />
          <path d="M 600 30 L 600 205" stroke={COLORS.amber} strokeWidth="3" strokeDasharray="10 10" fill="none" />
          <path d="M 600 30 L 970 205" stroke={COLORS.teal} strokeWidth="3" strokeDasharray="10 10" fill="none" />
          <circle cx="600" cy="30" r="14" fill={COLORS.teal} />
        </svg>

        <div style={{ display: 'flex', alignItems: 'center', gap: 28, marginTop: 64, transform: `translateY(${rise}px)` }}>
          <Phone3D width={500} height={232} rotateY={14} accent={COLORS.teal}>
            <RealScreen filename="phone-system.png" />
          </Phone3D>
          <Phone3D width={528} height={246} scale={1.04} accent={COLORS.amber}>
            <RealScreen filename="phone-home.png" />
          </Phone3D>
          <Phone3D width={500} height={232} rotateY={-14} accent={COLORS.teal}>
            <RealScreen filename="phone-ai.png" />
          </Phone3D>
        </div>

        <div style={{ position: 'absolute', bottom: 166, fontFamily: FONT_FAMILY, fontSize: 52, fontWeight: 700, color: COLORS.text }}>
          Free. <span style={{ color: COLORS.teal }}>Local.</span> <span style={{ color: COLORS.amber }}>Private.</span>
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
};

/* ---------- Scene 10 (1590-1680): Privacy Kinetic Type ---------- */
const S10Privacy: React.FC = () => {
  const frame = useCurrentFrame();
  const s1 = interpolate(frame, [0, 18], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const s2 = interpolate(frame, [16, 34], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const s3 = interpolate(frame, [32, 50], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneFade duration={90}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', gap: 18, fontFamily: FONT_FAMILY }}>
        <div style={{ fontSize: 84, fontWeight: 700, color: COLORS.text, opacity: s1 }}>No cloud.</div>
        <div style={{ fontSize: 84, fontWeight: 700, color: COLORS.teal, opacity: s2 }}>No accounts.</div>
        <div style={{ fontSize: 84, fontWeight: 700, color: COLORS.amber, opacity: s3 }}>No telemetry.</div>
      </AbsoluteFill>
    </SceneFade>
  );
};

/* ---------- Scene 11 (1680-1800): End Card ---------- */
const S11End: React.FC = () => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, 34], [0.88, 1], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const op = interpolate(frame, [0, 22], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: '24%', top: '24%', width: 220, height: 220, borderRadius: '50%', backgroundColor: COLORS.teal, opacity: 0.14 }} />
      <div style={{ position: 'absolute', right: '24%', bottom: '20%', width: 220, height: 220, borderRadius: 44, backgroundColor: COLORS.amber, opacity: 0.14 }} />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26, opacity: op, transform: `scale(${scale})`, fontFamily: FONT_FAMILY }}>
        <div style={{ width: 204, height: 204, borderRadius: 50, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.24)', boxShadow: '0 28px 64px rgba(0,0,0,0.72)' }}>
          <Img src={staticFile('logo.png')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
        <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1 }}>
          <span style={{ color: COLORS.text }}>Desk</span>
          <span style={{ color: COLORS.amber }}>Dock</span>
        </div>
        <div style={{ fontSize: 36, fontWeight: 500, color: COLORS.text }}>Your desk, your design.</div>
        <div style={{ ...glassCardStyle, padding: '12px 28px', borderRadius: 999, fontSize: 21, color: COLORS.textMuted, display: 'flex', gap: 10 }}>
          <span style={{ color: COLORS.teal, fontWeight: 600 }}>Free &amp; open source on GitHub</span>
          <span>·</span>
          <span style={{ color: COLORS.text }}>github.com/priteshpanchal53-creator/DeskDock</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const DeskDockIntro60: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      <Sequence from={0} durationInFrames={120}><S1Logo /></Sequence>
      <Sequence from={120} durationInFrames={180}><S2Hook /></Sequence>
      <Sequence from={300} durationInFrames={180}><S3Hero /></Sequence>
      <Sequence from={480} durationInFrames={165}><S4Pets /></Sequence>
      <Sequence from={645} durationInFrames={180}><S5System /></Sequence>
      <Sequence from={825} durationInFrames={210}><S6ShortcutsApps /></Sequence>
      <Sequence from={1035} durationInFrames={210}><S7Panel /></Sequence>
      <Sequence from={1245} durationInFrames={180}><S8Themes /></Sequence>
      <Sequence from={1425} durationInFrames={165}><S9Connect /></Sequence>
      <Sequence from={1590} durationInFrames={90}><S10Privacy /></Sequence>
      <Sequence from={1680} durationInFrames={120}><S11End /></Sequence>

      {timing60.segments.map((seg) => {
        const from = Math.max(0, Math.round(seg.start_s * FPS));
        const durationInFrames = Math.max(15, Math.round(seg.duration_s * FPS));
        return (
          <Sequence key={seg.id} from={from} durationInFrames={durationInFrames}>
            <Audio src={staticFile(seg.file)} volume={1} />
            <GlassCaption text={seg.text} durationFrames={durationInFrames} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
