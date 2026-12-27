import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import { COLORS, FONT_FAMILY, glassCardStyle } from './theme';
import { GlassCaption } from './components/GlassCaption';
import { Phone3D } from './components/Phone3D';
import { Browser3D } from './components/Browser3D';
import { RealScreen } from './components/AssetScreen';
import timing60 from './timing60.json';

const FPS = 30;
const EASE = Easing.bezier(0.22, 1, 0.36, 1);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

const SceneFade: React.FC<{ duration: number; children: React.ReactNode }> = ({ duration, children }) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [duration - 10, duration], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <AbsoluteFill style={{ opacity: Math.min(fadeIn, fadeOut) }}>{children}</AbsoluteFill>;
};

/* Crisp 21st.dev-style vector pointer cursor (1.6x scale) with amber click ripple */
const VectorCursor: React.FC<{
  x: number;
  y: number;
  clickFrame: number;
  frame: number;
}> = ({ x, y, clickFrame, frame }) => {
  const isClicking = frame >= clickFrame && frame <= clickFrame + 14;
  const pressScale =
    frame >= clickFrame && frame <= clickFrame + 6
      ? interpolate(frame, [clickFrame, clickFrame + 3, clickFrame + 6], [1, 0.84, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 1;
  const rippleScale = isClicking
    ? interpolate(frame, [clickFrame, clickFrame + 14], [0.3, 2.2], {
        easing: EASE,
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 0;
  const rippleOp = isClicking
    ? interpolate(frame, [clickFrame, clickFrame + 14], [0.95, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 0;

  return (
    <div style={{ position: 'absolute', left: x, top: y, pointerEvents: 'none', zIndex: 40 }}>
      {rippleOp > 0 && (
        <div
          style={{
            position: 'absolute',
            left: -26,
            top: -26,
            width: 52,
            height: 52,
            borderRadius: '50%',
            border: `3px solid ${COLORS.amber}`,
            backgroundColor: 'rgba(255, 181, 71, 0.16)',
            opacity: rippleOp,
            transform: `scale(${rippleScale})`,
          }}
        />
      )}
      <svg
        width="38"
        height="44"
        viewBox="0 0 24 28"
        style={{
          transform: `scale(${pressScale})`,
          transformOrigin: 'top left',
          filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.65))',
        }}
      >
        <path
          d="M2 2 L2 23 L7.5 18 L11.5 26 L15 24.4 L11 16.5 L19 16.5 Z"
          fill="#FFFFFF"
          stroke="#14161A"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

/* Segmented frosted audio/activity equalizer bars (teal -> amber) */
const EqualizerPill: React.FC<{ label: string; frame: number }> = ({ label, frame }) => {
  const bars = 12;
  return (
    <div
      style={{
        ...glassCardStyle,
        padding: '12px 22px',
        borderRadius: 999,
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        backgroundColor: 'rgba(18, 21, 26, 0.78)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, height: 22 }}>
        {Array.from({ length: bars }).map((_, i) => {
          const h = 6 + Math.abs(Math.sin(frame * 0.16 + i * 0.65)) * 16;
          const color = i >= bars - 4 ? COLORS.amber : COLORS.teal;
          return (
            <div
              key={i}
              style={{
                width: 4,
                height: h,
                borderRadius: 999,
                backgroundColor: color,
              }}
            />
          );
        })}
      </div>
      <span
        style={{
          fontFamily: MONO,
          fontSize: 15,
          letterSpacing: '0.1em',
          color: COLORS.text,
          textTransform: 'uppercase',
          fontWeight: 600,
        }}
      >
        {label}
      </span>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Scene 1 (0-102): Pure black flash -> 300% Macro zoom pull on DeskDock mark */
/* -------------------------------------------------------------------------- */
const S1MacroHook: React.FC = () => {
  const frame = useCurrentFrame();
  const isFlash = frame < 34;

  const macroScale = interpolate(frame, [34, 92], [3.1, 1], {
    easing: EASE,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const macroX = interpolate(frame, [34, 92], [-180, 0], {
    easing: EASE,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const op = interpolate(frame, [34, 46], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const microOp = interpolate(frame, [4, 20, 30, 34], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {isFlash ? (
        <div
          style={{
            opacity: microOp,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
            fontFamily: FONT_FAMILY,
          }}
        >
          <span
            style={{
              fontFamily: MONO,
              fontSize: 16,
              letterSpacing: '0.24em',
              color: COLORS.teal,
              textTransform: 'uppercase',
            }}
          >
            INTRODUCING
          </span>
          <span style={{ fontSize: 108, fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1 }}>
            <span style={{ color: COLORS.text }}>Desk</span>
            <span style={{ color: COLORS.amber }}>Dock</span>
          </span>
        </div>
      ) : (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: COLORS.bg,
            opacity: op,
          }}
        >
          {/* Solid corner accent shapes for crisp glass depth */}
          <div style={{ position: 'absolute', left: '16%', top: '18%', width: 260, height: 260, borderRadius: '50%', backgroundColor: COLORS.teal, opacity: 0.16 }} />
          <div style={{ position: 'absolute', right: '16%', bottom: '18%', width: 260, height: 260, borderRadius: 48, backgroundColor: COLORS.amber, opacity: 0.16 }} />

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 36,
              transform: `translateX(${macroX}px) scale(${macroScale})`,
            }}
          >
            <div
              style={{
                width: 220,
                height: 220,
                borderRadius: 54,
                overflow: 'hidden',
                border: '1px solid rgba(255,255,255,0.28)',
                boxShadow: '0 32px 72px rgba(0,0,0,0.75)',
              }}
            >
              <Img src={staticFile('logo.png')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontFamily: FONT_FAMILY }}>
              <span style={{ fontSize: 88, fontWeight: 700, letterSpacing: '-0.035em', lineHeight: 1 }}>
                <span style={{ color: COLORS.text }}>Desk</span>
                <span style={{ color: COLORS.amber }}>Dock</span>
              </span>
              <span style={{ fontFamily: MONO, fontSize: 18, letterSpacing: '0.16em', color: COLORS.textMuted, textTransform: 'uppercase' }}>
                LOCAL · FROSTED GLASS · WINDOWS
              </span>
            </div>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

/* -------------------------------------------------------------------------- */
/* Scene 2 (102-294): Split-weight hook -> Expanding stadium pill portal mask */
/* -------------------------------------------------------------------------- */
const S2PillPortal: React.FC = () => {
  const frame = useCurrentFrame();
  const portalW = interpolate(frame, [66, 128], [260, 1140], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const portalH = interpolate(frame, [66, 128], [76, 520], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const portalR = interpolate(frame, [66, 128], [999, 34], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const headlineY = interpolate(frame, [0, 32, 66, 108], [24, 0, 0, -295], {
    easing: EASE,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const showPortal = frame >= 60;

  return (
    <SceneFade duration={192}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: '14%', bottom: '18%', width: 280, height: 280, borderRadius: '50%', backgroundColor: COLORS.amber, opacity: 0.14 }} />
        <div style={{ position: 'absolute', right: '14%', top: '16%', width: 280, height: 280, borderRadius: 52, backgroundColor: COLORS.teal, opacity: 0.14 }} />

        {/* Split-weight kinetic headline */}
        <div
          style={{
            position: 'absolute',
            fontFamily: FONT_FAMILY,
            fontSize: 66,
            fontWeight: 600,
            letterSpacing: '-0.03em',
            transform: `translateY(${headlineY}px)`,
            textAlign: 'center',
          }}
        >
          <span style={{ color: 'rgba(240, 240, 246, 0.45)' }}>That old phone? </span>
          <span style={{ color: COLORS.text }}>Give it a </span>
          <span style={{ color: COLORS.amber }}>second life.</span>
        </div>

        {/* Stadium pill portal expanding cleanly into real phone-home.png */}
        {showPortal && (
          <div
            style={{
              width: portalW,
              height: portalH,
              borderRadius: portalR,
              overflow: 'hidden',
              border: '2px solid rgba(255,255,255,0.24)',
              boxShadow: '0 44px 96px -18px rgba(0,0,0,0.8)',
              marginTop: 52,
            }}
          >
            <RealScreen filename="phone-home.png" />
          </div>
        )}
      </AbsoluteFill>
    </SceneFade>
  );
};

/* -------------------------------------------------------------------------- */
/* Scene 3 (294-462): Hero 3D phone + split-weight title                      */
/* -------------------------------------------------------------------------- */
const S3Hero: React.FC = () => {
  const frame = useCurrentFrame();
  const rotY = interpolate(frame, [0, 168], [-15, 9], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rotX = interpolate(frame, [0, 168], [9, 2], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const scale = interpolate(frame, [0, 168], [0.9, 1.04], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneFade duration={168}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: '12%', top: '16%', width: 320, height: 320, borderRadius: '50%', backgroundColor: COLORS.teal, opacity: 0.2 }} />
        <div style={{ position: 'absolute', right: '14%', bottom: '18%', width: 300, height: 300, borderRadius: 56, backgroundColor: COLORS.amber, opacity: 0.16 }} />

        <div style={{ position: 'absolute', top: 72, fontFamily: FONT_FAMILY, fontSize: 52, fontWeight: 600, letterSpacing: '-0.03em' }}>
          <span style={{ color: 'rgba(240,240,246,0.45)' }}>Frosted-glass companion </span>
          <span style={{ color: COLORS.text }}>for your PC.</span>
        </div>

        <Phone3D width={1080} height={492} rotateX={rotX} rotateY={rotY} scale={scale} accent={COLORS.teal} style={{ marginTop: 48 }}>
          <RealScreen filename="phone-home.png" />
        </Phone3D>
      </AbsoluteFill>
    </SceneFade>
  );
};

/* -------------------------------------------------------------------------- */
/* Scene 4 (462-618): Equalizer activity pill + Pets browser & live phone     */
/* -------------------------------------------------------------------------- */
const S4PetSpotlight: React.FC = () => {
  const frame = useCurrentFrame();
  const leftX = interpolate(frame, [0, 44], [-180, -355], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rightX = interpolate(frame, [0, 44], [260, 420], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneFade duration={156}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: '22%', bottom: '16%', width: 280, height: 280, borderRadius: '50%', backgroundColor: COLORS.amber, opacity: 0.18 }} />

        <div style={{ position: 'absolute', top: 64, zIndex: 30 }}>
          <EqualizerPill label="DESK PET · REACTS LIVE" frame={frame} />
        </div>

        <div style={{ position: 'absolute', marginTop: 26 }}>
          <Browser3D width={780} height={488} translateX={leftX} rotateY={12} rotateX={3} url="127.0.0.1:8420/panel · Pets">
            <RealScreen filename="panel-pets.png" />
          </Browser3D>
        </div>
        <div style={{ position: 'absolute', marginTop: 26 }}>
          <Phone3D width={760} height={352} translateX={rightX} translateY={22} rotateY={-12} rotateX={4} accent={COLORS.amber}>
            <RealScreen filename="phone-home.png" />
          </Phone3D>
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
};

/* -------------------------------------------------------------------------- */
/* Scene 5 (618-804): System screen + circular magnifying loupe pan           */
/* -------------------------------------------------------------------------- */
const S5SystemLoupe: React.FC = () => {
  const frame = useCurrentFrame();
  const loupeX = interpolate(frame, [20, 155], [220, 820], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const loupeY = interpolate(frame, [20, 90, 155], [160, 290, 195], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneFade duration={186}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', right: '14%', top: '16%', width: 320, height: 320, borderRadius: '50%', backgroundColor: COLORS.teal, opacity: 0.18 }} />

        <div style={{ position: 'absolute', top: 68, fontFamily: FONT_FAMILY, fontSize: 50, fontWeight: 600, letterSpacing: '-0.03em' }}>
          <span style={{ color: 'rgba(240,240,246,0.45)' }}>CPU, GPU, RAM &amp; net. </span>
          <span style={{ color: COLORS.teal }}>Zero temperatures.</span>
        </div>

        <Phone3D width={1080} height={492} rotateY={4} rotateX={3} accent={COLORS.teal} style={{ marginTop: 44 }}>
          <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            <RealScreen filename="phone-system.png" />
            {/* 21st.dev-style circular magnifying loupe ring */}
            <div
              style={{
                position: 'absolute',
                left: loupeX,
                top: loupeY,
                width: 196,
                height: 196,
                borderRadius: '50%',
                border: `3px solid ${COLORS.teal}`,
                boxShadow: '0 0 0 6px rgba(79,209,197,0.18), 0 24px 48px rgba(0,0,0,0.55)',
                transform: 'translate(-50%, -50%)',
                pointerEvents: 'none',
              }}
            />
          </div>
        </Phone3D>
      </AbsoluteFill>
    </SceneFade>
  );
};

/* -------------------------------------------------------------------------- */
/* Scene 6 (804-996): Oversized cursor click -> 2x2 micro-preview bento grid  */
/* -------------------------------------------------------------------------- */
const S6CursorBento: React.FC = () => {
  const frame = useCurrentFrame();
  const isBento = frame >= 88;
  const cursorX = interpolate(frame, [10, 48], [860, 495], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const cursorY = interpolate(frame, [10, 48], [620, 390], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const bentoScale = interpolate(frame, [88, 128], [0.92, 1], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneFade duration={192}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: '16%', top: '18%', width: 300, height: 300, borderRadius: 48, backgroundColor: COLORS.amber, opacity: 0.16 }} />

        {!isBento ? (
          <>
            <div style={{ position: 'absolute', top: 68, fontFamily: FONT_FAMILY, fontSize: 50, fontWeight: 600, letterSpacing: '-0.03em' }}>
              <span style={{ color: 'rgba(240,240,246,0.45)' }}>One tap. </span>
              <span style={{ color: COLORS.amber }}>Instant control.</span>
            </div>
            <Phone3D width={1080} height={492} rotateY={-6} rotateX={3} accent={COLORS.amber} style={{ marginTop: 44 }}>
              <RealScreen filename="phone-shortcuts.png" />
            </Phone3D>
            <VectorCursor x={cursorX} y={cursorY} clickFrame={52} frame={frame} />
          </>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 590px)',
              gridTemplateRows: 'repeat(2, 290px)',
              gap: 24,
              transform: `scale(${bentoScale})`,
            }}
          >
            {[
              { file: 'phone-shortcuts.png', label: 'SHORTCUTS' },
              { file: 'phone-apps.png', label: 'APPS DOCK' },
              { file: 'panel-apps.png', label: 'APP PRESETS' },
              { file: 'phone-ai.png', label: 'AI QUOTAS' },
            ].map((card) => (
              <div
                key={card.file}
                style={{
                  position: 'relative',
                  borderRadius: 22,
                  overflow: 'hidden',
                  border: '1px solid rgba(255,255,255,0.2)',
                  boxShadow: '0 28px 56px -14px rgba(0,0,0,0.72)',
                }}
              >
                <RealScreen filename={card.file} />
                <div
                  style={{
                    position: 'absolute',
                    left: 16,
                    top: 14,
                    padding: '5px 12px',
                    borderRadius: 999,
                    backgroundColor: 'rgba(20,22,26,0.78)',
                    border: '1px solid rgba(255,255,255,0.18)',
                    fontFamily: MONO,
                    fontSize: 12,
                    letterSpacing: '0.1em',
                    color: COLORS.text,
                  }}
                >
                  {card.label}
                </div>
              </div>
            ))}
          </div>
        )}
      </AbsoluteFill>
    </SceneFade>
  );
};

/* -------------------------------------------------------------------------- */
/* Scene 7 (996-1218): Z-depth card stack for Control Panel                   */
/* -------------------------------------------------------------------------- */
const S7ZDepthStack: React.FC = () => {
  const frame = useCurrentFrame();
  const swap = frame >= 106;

  return (
    <SceneFade duration={222}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', right: '14%', bottom: '16%', width: 320, height: 320, borderRadius: '50%', backgroundColor: COLORS.amber, opacity: 0.16 }} />

        <div style={{ position: 'absolute', top: 62, fontFamily: FONT_FAMILY, fontSize: 48, fontWeight: 600, letterSpacing: '-0.03em' }}>
          <span style={{ color: 'rgba(240,240,246,0.45)' }}>Control Panel · </span>
          <span style={{ color: COLORS.text }}>{swap ? '20+ Widgets' : '12×12 Snap Grid'}</span>
        </div>

        {/* Back receding card */}
        <div
          style={{
            position: 'absolute',
            transform: `translate3d(${swap ? -190 : 190}px, -28px, -120px) scale(0.84)`,
            opacity: 0.36,
            filter: 'blur(3px)',
          }}
        >
          <Browser3D width={960} height={600} url={swap ? '127.0.0.1:8420/panel · Layout' : '127.0.0.1:8420/panel · Widgets'}>
            <RealScreen filename={swap ? 'panel-layout.png' : 'panel-widgets.png'} />
          </Browser3D>
        </div>

        {/* Foreground sharp card with crisp rim light */}
        <div style={{ position: 'relative', marginTop: 42, zIndex: 10 }}>
          <Browser3D width={1080} height={660} rotateY={swap ? -5 : 5} rotateX={3} url={swap ? '127.0.0.1:8420/panel · Widgets' : '127.0.0.1:8420/panel · Layout Editor'}>
            <RealScreen filename={swap ? 'panel-widgets.png' : 'panel-layout.png'} />
          </Browser3D>
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
};

/* -------------------------------------------------------------------------- */
/* Scene 8 (1218-1386): Lock-step word cycling + Themes live sync             */
/* -------------------------------------------------------------------------- */
const S8WordCycleThemes: React.FC = () => {
  const frame = useCurrentFrame();
  const words = ['widget.', 'pet.', 'theme.', 'pixel.'];
  const idx = Math.min(words.length - 1, Math.floor(frame / 42));
  const word = words[idx];
  const color = idx % 2 === 0 ? COLORS.teal : COLORS.amber;

  return (
    <SceneFade duration={168}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: '12%', bottom: '18%', width: 300, height: 300, borderRadius: '50%', backgroundColor: color, opacity: 0.16 }} />

        <div style={{ position: 'absolute', top: 68, fontFamily: FONT_FAMILY, fontSize: 54, fontWeight: 700, letterSpacing: '-0.03em' }}>
          <span style={{ color: 'rgba(240,240,246,0.45)' }}>Customize every </span>
          <span style={{ color }}>{word}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 28, marginTop: 52 }}>
          <Browser3D width={820} height={510} rotateY={8} rotateX={3} url="127.0.0.1:8420/panel · Themes">
            <RealScreen filename="panel-themes.png" />
          </Browser3D>
          <Phone3D width={620} height={290} rotateY={-12} rotateX={4} accent={color}>
            <RealScreen filename="phone-ai.png" />
          </Phone3D>
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
};

/* -------------------------------------------------------------------------- */
/* Scene 9 (1386-1578): Execution trace pill + 3 paired phones arc            */
/* -------------------------------------------------------------------------- */
const S9ConnectTrace: React.FC = () => {
  const frame = useCurrentFrame();
  const rise = interpolate(frame, [0, 36], [56, 0], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneFade duration={192}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', width: 420, height: 420, borderRadius: '50%', backgroundColor: COLORS.teal, opacity: 0.14, top: '16%' }} />

        {/* 21st.dev-style live execution status trace pill */}
        <div
          style={{
            ...glassCardStyle,
            position: 'absolute',
            top: 66,
            padding: '12px 26px',
            borderRadius: 999,
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            fontFamily: MONO,
            fontSize: 15,
            color: COLORS.text,
          }}
        >
          <span style={{ color: COLORS.teal }}>✓ WI-FI TLS PINNED</span>
          <span style={{ opacity: 0.3 }}>·</span>
          <span style={{ color: frame >= 28 ? COLORS.amber : COLORS.textMuted }}>
            {frame >= 28 ? '✓ USB ADB READY' : '○ USB ADB'}
          </span>
          <span style={{ opacity: 0.3 }}>·</span>
          <span style={{ color: frame >= 56 ? COLORS.teal : COLORS.textMuted }}>
            {frame >= 56 ? '✓ 3 PHONES LINKED' : '○ PAIRING...'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 28, marginTop: 48, transform: `translateY(${rise}px)` }}>
          <Phone3D width={500} height={232} rotateY={14} accent={COLORS.teal}>
            <RealScreen filename="phone-system.png" />
          </Phone3D>
          <Phone3D width={528} height={246} scale={1.05} accent={COLORS.amber}>
            <RealScreen filename="phone-home.png" />
          </Phone3D>
          <Phone3D width={500} height={232} rotateY={-14} accent={COLORS.teal}>
            <RealScreen filename="phone-ai.png" />
          </Phone3D>
        </div>

        <div style={{ position: 'absolute', bottom: 162, fontFamily: FONT_FAMILY, fontSize: 52, fontWeight: 700, color: COLORS.text }}>
          Free. <span style={{ color: COLORS.teal }}>Local.</span> <span style={{ color: COLORS.amber }}>Private.</span>
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
};

/* -------------------------------------------------------------------------- */
/* Scene 10 (1578-1704): Pure #000000 kinetic pacing breaker                  */
/* -------------------------------------------------------------------------- */
const S10PrivacyBreaker: React.FC = () => {
  const frame = useCurrentFrame();
  const s1 = interpolate(frame, [0, 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const s2 = interpolate(frame, [26, 40], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const s3 = interpolate(frame, [52, 66], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneFade duration={126}>
      <AbsoluteFill style={{ backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', gap: 18, fontFamily: FONT_FAMILY }}>
        <div style={{ fontSize: 88, fontWeight: 700, color: COLORS.text, letterSpacing: '-0.03em', opacity: s1 }}>No cloud.</div>
        <div style={{ fontSize: 88, fontWeight: 700, color: COLORS.teal, letterSpacing: '-0.03em', opacity: s2 }}>No accounts.</div>
        <div style={{ fontSize: 88, fontWeight: 700, color: COLORS.amber, letterSpacing: '-0.03em', opacity: s3 }}>No telemetry.</div>
      </AbsoluteFill>
    </SceneFade>
  );
};

/* -------------------------------------------------------------------------- */
/* Scene 11 (1704-1800): Wide-tracked micro-type obsidian signoff             */
/* -------------------------------------------------------------------------- */
const S11Signoff: React.FC = () => {
  const frame = useCurrentFrame();
  const op = interpolate(frame, [0, 20], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const scale = interpolate(frame, [0, 30], [0.92, 1], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, opacity: op, transform: `scale(${scale})` }}>
        <div style={{ width: 184, height: 184, borderRadius: 46, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.22)' }}>
          <Img src={staticFile('logo.png')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
        <div style={{ fontFamily: MONO, fontSize: 15, letterSpacing: '0.26em', color: COLORS.teal, textTransform: 'uppercase' }}>
          FREE &amp; OPEN SOURCE
        </div>
        <div style={{ fontFamily: FONT_FAMILY, fontSize: 78, fontWeight: 700, letterSpacing: '-0.035em', lineHeight: 1 }}>
          <span style={{ color: 'rgba(240,240,246,0.55)' }}>Your desk, </span>
          <span style={{ color: COLORS.text }}>your </span>
          <span style={{ color: COLORS.amber }}>design.</span>
        </div>
        <div style={{ ...glassCardStyle, padding: '12px 28px', borderRadius: 999, fontFamily: MONO, fontSize: 18, color: COLORS.textMuted }}>
          github.com/priteshpanchal53-creator/DeskDock
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const DeskDockIntro21st: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: '#000000' }}>
      <Sequence from={0} durationInFrames={102}><S1MacroHook /></Sequence>
      <Sequence from={102} durationInFrames={192}><S2PillPortal /></Sequence>
      <Sequence from={294} durationInFrames={168}><S3Hero /></Sequence>
      <Sequence from={462} durationInFrames={156}><S4PetSpotlight /></Sequence>
      <Sequence from={618} durationInFrames={186}><S5SystemLoupe /></Sequence>
      <Sequence from={804} durationInFrames={192}><S6CursorBento /></Sequence>
      <Sequence from={996} durationInFrames={222}><S7ZDepthStack /></Sequence>
      <Sequence from={1218} durationInFrames={168}><S8WordCycleThemes /></Sequence>
      <Sequence from={1386} durationInFrames={192}><S9ConnectTrace /></Sequence>
      <Sequence from={1578} durationInFrames={126}><S10PrivacyBreaker /></Sequence>
      <Sequence from={1704} durationInFrames={96}><S11Signoff /></Sequence>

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
