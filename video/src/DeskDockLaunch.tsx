import React, { useMemo } from 'react';
import { ThreeCanvas } from '@remotion/three';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import * as THREE from 'three';
import { COLORS, FONT_FACE_CSS, FONT_MONO, FONT_SANS, glassPillStyle } from './launchTheme';
import {
  EASE_OUT,
  EyebrowBadge,
  LaunchCaption,
  MetricChip,
  ProgressHairline,
  SceneEnvelope,
  SplitHeadline,
  VectorPointer,
} from './components/MotionUI';
import {
  BrowserMonolith3D,
  LogoSlab3D,
  PhoneModel3D,
  StudioEnvironment,
  StudioLights,
  SyncBeam3D,
} from './three/Hardware3D';
import timingLaunch from './timingLaunch.json';

const FPS = 30;
const WIDTH = 1920;
const HEIGHT = 1080;
const TOTAL_FRAMES = 1800;

const GL_CONFIG = {
  antialias: true,
  preserveDrawingBuffer: true,
  toneMapping: THREE.ACESFilmicToneMapping,
  toneMappingExposure: 1.08,
} as const;

/* ========================================================================== */
/* Scene 1 (0–118): 3D Beveled Obsidian Logo Slab + Wordmark Reveal           */
/* ========================================================================== */
const S1Ignition: React.FC = () => {
  const frame = useCurrentFrame();
  const rotY = interpolate(frame, [0, 72], [-0.85, 0.14], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rotX = interpolate(frame, [0, 72], [0.38, -0.06], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const posX = interpolate(frame, [44, 92], [0, -1.75], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const slabScale = interpolate(frame, [0, 48, 92], [0.72, 1.05, 0.88], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const wordOp = interpolate(frame, [52, 74], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const wordX = interpolate(frame, [52, 86], [36, 0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneEnvelope duration={118} fadeInFrames={8} fadeOutFrames={10}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
        <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0.08, 6.4], fov: 36 }} gl={GL_CONFIG}>
          <StudioLights accentHex={COLORS.sapphire} secondaryHex={COLORS.amber} keyIntensity={2.3} />
          <StudioEnvironment accentHex={COLORS.sapphire} showGrid={false} particleCount={52} />
          <LogoSlab3D position={[posX, 0.16, 0]} rotation={[rotX, rotY, Math.sin(frame * 0.03) * 0.03]} scale={slabScale} />
        </ThreeCanvas>

        <div
          style={{
            position: 'absolute',
            left: '51%',
            top: '34%',
            opacity: wordOp,
            transform: `translateX(${wordX}px)`,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            pointerEvents: 'none',
          }}
        >
          <span style={{ fontFamily: FONT_MONO, fontSize: 14, letterSpacing: '0.24em', color: COLORS.sapphire, fontWeight: 700 }}>
            LAUNCH FILM · V0.2.0
          </span>
          <span style={{ fontFamily: FONT_SANS, fontSize: 108, fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 0.96 }}>
            <span style={{ color: COLORS.text }}>Desk</span>
            <span style={{ color: COLORS.sapphire }}>Dock</span>
          </span>
          <span style={{ fontFamily: FONT_SANS, fontSize: 24, color: COLORS.textMuted, fontWeight: 400, letterSpacing: '-0.01em' }}>
            Web Studio + Android Companion
          </span>
        </div>
      </AbsoluteFill>
    </SceneEnvelope>
  );
};

/* ========================================================================== */
/* Scene 2 (118–294): Hero 3D Phone Rising from Shadow onto Live Home Screen  */
/* ========================================================================== */
const S2Reborn: React.FC = () => {
  const frame = useCurrentFrame();
  const riseY = interpolate(frame, [0, 56], [-1.35, -0.14], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rotY = interpolate(frame, [0, 176], [-0.46, 0.18], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rotX = interpolate(frame, [0, 176], [0.28, 0.04], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const camZ = interpolate(frame, [0, 176], [8.1, 6.75], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneEnvelope duration={176}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
        <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0.15, camZ], fov: 35 }} gl={GL_CONFIG}>
          <StudioLights accentHex={COLORS.sapphire} secondaryHex={COLORS.amber} keyIntensity={2.1} />
          <StudioEnvironment accentHex={COLORS.sapphire} floorY={-1.95} />
          <PhoneModel3D
            screenAsset="assets/phone-home.png"
            position={[0, riseY + Math.sin(frame * 0.035) * 0.04, 0]}
            rotation={[rotX, rotY, 0]}
            scale={1.06}
            accentHex={COLORS.sapphire}
          />
        </ThreeCanvas>

        <EyebrowBadge text="Android Companion · Landscape Glass" accent={COLORS.sapphire} />
        <SplitHeadline mutedLead="Old phone. " bright="New " accentText="centerpiece." accentColor={COLORS.amber} top={84} size={50} />
      </AbsoluteFill>
    </SceneEnvelope>
  );
};

/* ========================================================================== */
/* Scene 3 (294–464): Dual 3D Studio Pets + Phone Sync Beam                   */
/* ========================================================================== */
const S3LivePet: React.FC = () => {
  const frame = useCurrentFrame();
  const leftX = interpolate(frame, [0, 48], [-3.2, -2.18], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rightX = interpolate(frame, [0, 48], [3.5, 2.42], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const hover = Math.sin(frame * 0.045) * 0.04;

  return (
    <SceneEnvelope duration={170}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
        <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0.16, 8.95], fov: 36 }} gl={GL_CONFIG}>
          <StudioLights accentHex={COLORS.amber} secondaryHex={COLORS.sapphire} keyIntensity={2.15} />
          <StudioEnvironment accentHex={COLORS.amber} floorY={-2.1} />
          <BrowserMonolith3D
            screenAsset="assets/panel-pets.png"
            position={[leftX, -0.08 + hover * 0.4, -0.35]}
            rotation={[0.04, 0.24, 0]}
            scale={0.74}
            accentHex={COLORS.amber}
          />
          <PhoneModel3D
            screenAsset="assets/phone-home.png"
            position={[rightX, -0.18 - hover, 0.35]}
            rotation={[0.04, -0.26, 0]}
            scale={0.8}
            accentHex={COLORS.sapphire}
          />
          <SyncBeam3D start={[-0.36, -0.06, -0.1]} end={[0.72, -0.16, 0.22]} arcHeight={0.48} colorHex={COLORS.amber} />
        </ThreeCanvas>

        <EyebrowBadge text="Pixel Cat & Classic Bot · Live Push" accent={COLORS.amber} />
        <SplitHeadline mutedLead="Reacts live: " bright="idle, typing, gaming, " accentText="high load." accentColor={COLORS.amber} top={84} size={46} />
      </AbsoluteFill>
    </SceneEnvelope>
  );
};

/* ========================================================================== */
/* Scene 4 (464–656): 3D System Telemetry Push-In + Zero Temps Callouts       */
/* ========================================================================== */
const S4Telemetry: React.FC = () => {
  const frame = useCurrentFrame();
  const rotY = interpolate(frame, [0, 192], [0.28, -0.2], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rotX = interpolate(frame, [0, 192], [0.16, 0.02], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const camZ = interpolate(frame, [0, 192], [7.55, 6.25], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneEnvelope duration={192}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
        <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0.12, camZ], fov: 35 }} gl={GL_CONFIG}>
          <StudioLights accentHex={COLORS.emerald} secondaryHex={COLORS.sapphire} keyIntensity={2.05} />
          <StudioEnvironment accentHex={COLORS.emerald} floorY={-1.95} />
          <PhoneModel3D
            screenAsset="assets/phone-system.png"
            position={[0, -0.14 + Math.sin(frame * 0.035) * 0.03, 0]}
            rotation={[rotX, rotY, 0]}
            scale={1.06}
            accentHex={COLORS.emerald}
          />
        </ThreeCanvas>

        <EyebrowBadge text="Real-Time Telemetry · Zero Temperatures" accent={COLORS.emerald} />
        <SplitHeadline mutedLead="CPU, GPU, RAM & net. " bright="Usage " accentText="only." accentColor={COLORS.emerald} top={84} size={48} />

        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 118,
            display: 'flex',
            justifyContent: 'center',
            gap: 20,
            pointerEvents: 'none',
            zIndex: 28,
          }}
        >
          <MetricChip label="NORMAL LOAD" value="< 60% Emerald" color={COLORS.emerald} style={{ position: 'relative' }} delay={18} />
          <MetricChip label="WARM LOAD" value="60–85% Amber" color={COLORS.amber} style={{ position: 'relative' }} delay={32} />
          <MetricChip label="HIGH LOAD" value="> 85% Coral" color={COLORS.coral} style={{ position: 'relative' }} delay={46} />
        </div>
      </AbsoluteFill>
    </SceneEnvelope>
  );
};

/* ========================================================================== */
/* Scene 5 (656–832): 3D Whip-Pivot — Shortcuts → Controls → Apps Dock        */
/* ========================================================================== */
const S5Controls: React.FC = () => {
  const frame = useCurrentFrame();
  // Smooth 3-stage flip across 176 frames
  const stage = frame < 58 ? 0 : frame < 118 ? 1 : 2;
  const asset = stage === 0 ? 'assets/phone-shortcuts.png' : stage === 1 ? 'assets/phone-controls.png' : 'assets/phone-apps.png';
  const accent = stage === 0 ? COLORS.sapphire : stage === 1 ? COLORS.amber : COLORS.emerald;
  const localF = stage === 0 ? frame : stage === 1 ? frame - 58 : frame - 118;
  const rotY = interpolate(localF, [0, 26], [stage % 2 === 0 ? -0.45 : 0.45, stage % 2 === 0 ? -0.06 : 0.06], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const ptrX = interpolate(frame, [6, 26], [1220, 742], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const ptrY = interpolate(frame, [6, 26], [700, 468], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneEnvelope duration={176}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
        <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0.14, 6.85], fov: 35 }} gl={GL_CONFIG}>
          <StudioLights accentHex={accent} secondaryHex={COLORS.sapphire} keyIntensity={2.1} />
          <StudioEnvironment accentHex={accent} floorY={-2.0} />
          <PhoneModel3D
            screenAsset={asset}
            position={[0, -0.14, 0]}
            rotation={[0.06, rotY, 0]}
            scale={1.06}
            accentHex={accent}
          />
        </ThreeCanvas>

        <EyebrowBadge
          text={stage === 0 ? 'Allowlisted Shortcuts' : stage === 1 ? 'Media · Trackpad · Discord · Keys' : 'Native App Launcher'}
          accent={accent}
        />
        <SplitHeadline
          mutedLead={stage === 0 ? 'Action IDs only. ' : stage === 1 ? 'Full PC deck. ' : 'Your daily tools. '}
          bright={stage === 0 ? 'Zero raw commands.' : stage === 1 ? 'In one swipe.' : 'One tap away.'}
          accentText=""
          top={84}
          size={48}
        />
        {stage === 0 && frame >= 8 && frame <= 54 && <VectorPointer x={ptrX} y={ptrY} clickFrame={30} accent={COLORS.sapphire} />}
      </AbsoluteFill>
    </SceneEnvelope>
  );
};

/* ========================================================================== */
/* Scene 6 (832–992): 3D AI Command — Dual Quota Rings + Live Allow / Deny    */
/* ========================================================================== */
const S6AiCommand: React.FC = () => {
  const frame = useCurrentFrame();
  const frontY = interpolate(frame, [0, 44], [-0.85, -0.28], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const backZ = interpolate(frame, [0, 160], [-2.0, -1.65], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneEnvelope duration={160}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
        <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0.25, 7.35], fov: 35 }} gl={GL_CONFIG}>
          <StudioLights accentHex={COLORS.sapphire} secondaryHex={COLORS.coral} keyIntensity={2.05} />
          <StudioEnvironment accentHex={COLORS.sapphire} floorY={-2.1} />
          {/* Background Web Panel AI Tools */}
          <BrowserMonolith3D
            screenAsset="assets/panel-ai.png"
            position={[-1.55, 0.45, backZ]}
            rotation={[0.02, 0.22, 0]}
            scale={0.78}
            accentHex={COLORS.amber}
          />
          {/* Foreground Hero Phone AI Quotas + Live Approval Card */}
          <PhoneModel3D
            screenAsset="assets/phone-ai.png"
            position={[0.72, frontY + Math.sin(frame * 0.04) * 0.025, 0.55]}
            rotation={[0.06, -0.2, 0]}
            scale={0.96}
            accentHex={COLORS.sapphire}
          />
        </ThreeCanvas>

        <EyebrowBadge text="Localhost AI Bridge · Claude · Codex · Antigravity" accent={COLORS.sapphire} />
        <SplitHeadline mutedLead="Live quotas. " bright="Approve or " accentText="deny." accentColor={COLORS.coral} top={84} size={48} />
      </AbsoluteFill>
    </SceneEnvelope>
  );
};

/* ========================================================================== */
/* Scene 7 (992–1180): 3D Studio Web Control Panel + Z-Depth Widget Stack     */
/* ========================================================================== */
const S7StudioPanel: React.FC = () => {
  const frame = useCurrentFrame();
  const stage = frame < 68 ? 0 : frame < 126 ? 1 : 2;
  const frontAsset =
    stage === 0 ? 'assets/panel-layout.png' : stage === 1 ? 'assets/panel-layout-live.png' : 'assets/panel-widgets.png';
  const backAsset = stage === 2 ? 'assets/panel-layout-live.png' : 'assets/panel-widgets.png';
  const rotY = interpolate(frame, [0, 188], [-0.18, 0.14], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const ptrX = interpolate(frame, [38, 60], [1200, 1082], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const ptrY = interpolate(frame, [38, 60], [510, 374], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneEnvelope duration={188}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
        <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0.16, 8.2], fov: 35 }} gl={GL_CONFIG}>
          <StudioLights accentHex={COLORS.sapphire} secondaryHex={COLORS.amber} keyIntensity={2.15} />
          <StudioEnvironment accentHex={COLORS.sapphire} floorY={-2.18} />
          {/* Receding 3D back card for Z-depth richness */}
          <BrowserMonolith3D
            screenAsset={backAsset}
            position={[stage === 2 ? -2.2 : 2.3, 0.25, -2.5]}
            rotation={[0.02, stage === 2 ? 0.28 : -0.28, 0]}
            scale={0.72}
            accentHex={COLORS.amber}
          />
          {/* Foreground hero DeskDock Studio monolith */}
          <BrowserMonolith3D
            screenAsset={frontAsset}
            position={[0, -0.22, 0.2]}
            rotation={[0.04, rotY, 0]}
            scale={0.96}
            accentHex={COLORS.sapphire}
          />
        </ThreeCanvas>

        <EyebrowBadge text="DeskDock Studio · 127.0.0.1:8420/panel" accent={COLORS.sapphire} />
        <SplitHeadline
          mutedLead="Web Control Panel · "
          bright={stage === 0 ? '12×12 Snap Grid' : stage === 1 ? 'Live Preview' : 'Widget Gallery'}
          top={82}
          size={46}
        />
        {frame >= 36 && frame <= 78 && <VectorPointer x={ptrX} y={ptrY} clickFrame={62} accent={COLORS.sapphire} />}
      </AbsoluteFill>
    </SceneEnvelope>
  );
};

/* ========================================================================== */
/* Scene 8 (1180–1372): Live Theme Studio Sync (Sapphire → Amber Studio!)     */
/* ========================================================================== */
const S8ThemesSync: React.FC = () => {
  const frame = useCurrentFrame();
  const isAmber = frame >= 86;
  const accent = isAmber ? COLORS.amber : COLORS.sapphire;
  const ptrX = interpolate(frame, [46, 78], [900, 772], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const ptrY = interpolate(frame, [46, 78], [520, 672], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneEnvelope duration={192}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
        <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0.16, 8.7], fov: 35 }} gl={GL_CONFIG}>
          <StudioLights accentHex={accent} secondaryHex={isAmber ? COLORS.sapphire : COLORS.amber} keyIntensity={2.1} />
          <StudioEnvironment accentHex={accent} floorY={-2.15} />
          <BrowserMonolith3D
            screenAsset={isAmber ? 'assets/panel-themes-amber.png' : 'assets/panel-themes.png'}
            position={[-1.95, -0.14, -0.25]}
            rotation={[0.03, 0.22, 0]}
            scale={0.82}
            accentHex={accent}
          />
          <PhoneModel3D
            screenAsset="assets/phone-system.png"
            position={[2.52, -0.22, 0.45]}
            rotation={[0.04, -0.28, 0]}
            scale={0.78}
            accentHex={accent}
          />
          <SyncBeam3D start={[-0.08, -0.04, -0.05]} end={[0.92, -0.18, 0.35]} arcHeight={0.46} colorHex={accent} />
        </ThreeCanvas>

        <EyebrowBadge text={isAmber ? 'Preset Active · Amber Studio' : 'Preset Active · Obsidian Sapphire'} accent={accent} />
        <SplitHeadline
          mutedLead="Tune glass physics. "
          bright="Synced "
          accentText="live."
          accentColor={accent}
          top={82}
          size={48}
        />
        {frame >= 46 && frame <= 104 && <VectorPointer x={ptrX} y={ptrY} clickFrame={82} accent={COLORS.amber} />}
      </AbsoluteFill>
    </SceneEnvelope>
  );
};

/* ========================================================================== */
/* Scene 9 (1372–1570): 3D Hub & 3-Phone Orbit (Wi-Fi TLS + USB ADB Beams!)   */
/* ========================================================================== */
const S9MultiConnect: React.FC = () => {
  const frame = useCurrentFrame();
  const orbit = interpolate(frame, [0, 198], [-0.14, 0.14], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rise = interpolate(frame, [0, 42], [-0.45, 0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <SceneEnvelope duration={198}>
      <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
        <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0.35, 9.8], fov: 36 }} gl={GL_CONFIG}>
          <StudioLights accentHex={COLORS.sapphire} secondaryHex={COLORS.amber} keyIntensity={2.0} />
          <StudioEnvironment accentHex={COLORS.sapphire} floorY={-2.35} />
          <group rotation={[0, orbit, 0]}>
            {/* Central 3D Control Panel monolith with privacy shield over QR/LAN IP */}
            <BrowserMonolith3D
              screenAsset="assets/panel-devices.png"
              position={[0, 0.80, -1.9]}
              rotation={[0.04, 0, 0]}
              scale={0.78}
              accentHex={COLORS.sapphire}
              hidePrivacyCard
            />
            {/* Three live 3D orbiting Android phones — clear valley beneath monolith */}
            <PhoneModel3D
              screenAsset="assets/phone-system.png"
              position={[-3.32, -1.04 + rise, 0.55]}
              rotation={[0.08, 0.3, 0]}
              scale={0.56}
              accentHex={COLORS.sapphire}
            />
            <PhoneModel3D
              screenAsset="assets/phone-home.png"
              position={[0, -1.16 + rise, 1.05]}
              rotation={[0.06, 0, 0]}
              scale={0.62}
              accentHex={COLORS.amber}
            />
            <PhoneModel3D
              screenAsset="assets/phone-ai.png"
              position={[3.32, -1.04 + rise, 0.55]}
              rotation={[0.08, -0.3, 0]}
              scale={0.56}
              accentHex={COLORS.sapphire}
            />

            {/* Clean sweeping 3D TLS Wi-Fi & USB ADB sync beams from PC bottom rail to each phone top edge */}
            <SyncBeam3D start={[-1.12, -0.44, -1.75]} end={[-2.92, -0.44 + rise, 0.5]} arcHeight={0.32} colorHex={COLORS.sapphire} phaseOffset={0.0} />
            <SyncBeam3D start={[0, -0.48, -1.75]} end={[0, -0.52 + rise, 0.96]} arcHeight={0.14} colorHex={COLORS.amber} phaseOffset={0.33} />
            <SyncBeam3D start={[1.12, -0.44, -1.75]} end={[2.92, -0.44 + rise, 0.5]} arcHeight={0.32} colorHex={COLORS.sapphire} phaseOffset={0.66} />
          </group>
        </ThreeCanvas>

        {/* Execution status trace pill */}
        <div
          style={{
            ...glassPillStyle,
            position: 'absolute',
            top: 46,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '10px 24px',
            borderRadius: 999,
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            fontFamily: FONT_MONO,
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: '0.08em',
            zIndex: 30,
          }}
        >
          <span style={{ color: COLORS.emerald }}>✓ WI-FI TLS PINNED</span>
          <span style={{ color: 'rgba(255,255,255,0.25)' }}>·</span>
          <span style={{ color: frame >= 28 ? COLORS.amber : COLORS.textMuted }}>
            {frame >= 28 ? '✓ USB ADB REVERSE' : '○ USB ADB'}
          </span>
          <span style={{ color: 'rgba(255,255,255,0.25)' }}>·</span>
          <span style={{ color: frame >= 56 ? COLORS.sapphire : COLORS.textMuted }}>
            {frame >= 56 ? '✓ MULTI-PHONE LIVE' : '○ SYNCING...'}
          </span>
        </div>
      </AbsoluteFill>
    </SceneEnvelope>
  );
};

/* ========================================================================== */
/* Scene 10 (1570–1800): Kinetic Privacy Breaker → 3D Logo Signoff            */
/* ========================================================================== */
const S10PrivacyAndOutro: React.FC = () => {
  const frame = useCurrentFrame();
  const isOutro = frame >= 110;

  if (!isOutro) {
    const s1 = interpolate(frame, [4, 18], [0, 1], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const s2 = interpolate(frame, [30, 44], [0, 1], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const s3 = interpolate(frame, [56, 70], [0, 1], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const fadeOut = interpolate(frame, [96, 110], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    return (
      <AbsoluteFill
        style={{
          backgroundColor: COLORS.bg,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          fontFamily: FONT_SANS,
          opacity: fadeOut,
        }}
      >
        <div style={{ fontSize: 92, fontWeight: 700, letterSpacing: '-0.035em', color: COLORS.text, opacity: s1, transform: `translateY(${(1 - s1) * 18}px)` }}>
          No cloud.
        </div>
        <div style={{ fontSize: 92, fontWeight: 700, letterSpacing: '-0.035em', color: COLORS.sapphire, opacity: s2, transform: `translateY(${(1 - s2) * 18}px)` }}>
          No accounts.
        </div>
        <div style={{ fontSize: 92, fontWeight: 700, letterSpacing: '-0.035em', color: COLORS.amber, opacity: s3, transform: `translateY(${(1 - s3) * 18}px)` }}>
          No telemetry.
        </div>
      </AbsoluteFill>
    );
  }

  const f = frame - 110;
  const op = interpolate(f, [0, 20], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rotY = interpolate(f, [0, 120], [-0.45, 0.25], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const scale = interpolate(f, [0, 32], [0.85, 0.96], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, opacity: op }}>
      <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0.05, 6.8], fov: 35 }} gl={GL_CONFIG}>
        <StudioLights accentHex={COLORS.sapphire} secondaryHex={COLORS.amber} keyIntensity={2.3} />
        <StudioEnvironment accentHex={COLORS.sapphire} showGrid={false} particleCount={48} />
        <LogoSlab3D position={[0, 0.62, 0]} rotation={[0.04, rotY, 0]} scale={scale * 0.78} />
      </ThreeCanvas>

      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 185,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 16,
          pointerEvents: 'none',
        }}
      >
        <div style={{ fontFamily: FONT_MONO, fontSize: 13, letterSpacing: '0.26em', color: COLORS.sapphire, fontWeight: 700 }}>
          FREE &amp; OPEN SOURCE · WINDOWS + ANDROID
        </div>
        <div style={{ fontFamily: FONT_SANS, fontSize: 72, fontWeight: 700, letterSpacing: '-0.036em', lineHeight: 1 }}>
          <span style={{ color: 'rgba(244,244,246,0.58)' }}>Your desk, </span>
          <span style={{ color: COLORS.text }}>your </span>
          <span style={{ color: COLORS.amber }}>design.</span>
        </div>
        <div
          style={{
            ...glassPillStyle,
            marginTop: 8,
            padding: '12px 28px',
            borderRadius: 999,
            fontFamily: FONT_MONO,
            fontSize: 17,
            color: COLORS.textMuted,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <Img src={staticFile('logo.png')} style={{ width: 24, height: 24, borderRadius: 6 }} />
          <span style={{ color: COLORS.text }}>github.com/priteshpanchal53-creator/DeskDock</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ========================================================================== */
/* Root Launch Composition (1800 frames = 60.00s @ 30fps)                     */
/* ========================================================================== */
export const DeskDockLaunch: React.FC = () => {
  const fontCss = useMemo(
    () =>
      FONT_FACE_CSS.replace('__INTER_400__', staticFile('fonts/Inter-400.woff2'))
        .replace('__INTER_700__', staticFile('fonts/Inter-700.woff2'))
        .replace('__MONO_400__', staticFile('fonts/JetBrainsMono-400.woff2'))
        .replace('__MONO_700__', staticFile('fonts/JetBrainsMono-700.woff2')),
    [],
  );

  const whooshFrames = [118, 294, 464, 656, 832, 992, 1180, 1372];
  const tapFrames = [686, 1054, 1262];

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, overflow: 'hidden' }}>
      <style>{fontCss}</style>

      {/* Ambient synthesized electronic launch score (auto-ducked under VO) */}
      <Audio src={staticFile('audio/launch-score.wav')} volume={0.78} />

      {/* Subtle glass chimes on ignition & outro */}
      <Sequence from={0} durationInFrames={45}>
        <Audio src={staticFile('audio/sfx-chime.wav')} volume={0.34} />
      </Sequence>
      <Sequence from={1680} durationInFrames={45}>
        <Audio src={staticFile('audio/sfx-chime.wav')} volume={0.36} />
      </Sequence>

      {/* Tasteful airy whoosh SFX on major 3D camera cuts */}
      {whooshFrames.map((f) => (
        <Sequence key={`w-${f}`} from={Math.max(0, f - 4)} durationInFrames={20}>
          <Audio src={staticFile('audio/sfx-whoosh.wav')} volume={0.14} />
        </Sequence>
      ))}

      {/* Crisp tactile tap SFX on cursor clicks */}
      {tapFrames.map((f) => (
        <Sequence key={`t-${f}`} from={f} durationInFrames={8}>
          <Audio src={staticFile('audio/sfx-tap.wav')} volume={0.32} />
        </Sequence>
      ))}

      {/* 10 synchronized 3D + Motion Graphics scenes */}
      <Sequence from={0} durationInFrames={118}><S1Ignition /></Sequence>
      <Sequence from={118} durationInFrames={176}><S2Reborn /></Sequence>
      <Sequence from={294} durationInFrames={170}><S3LivePet /></Sequence>
      <Sequence from={464} durationInFrames={192}><S4Telemetry /></Sequence>
      <Sequence from={656} durationInFrames={176}><S5Controls /></Sequence>
      <Sequence from={832} durationInFrames={160}><S6AiCommand /></Sequence>
      <Sequence from={992} durationInFrames={188}><S7StudioPanel /></Sequence>
      <Sequence from={1180} durationInFrames={192}><S8ThemesSync /></Sequence>
      <Sequence from={1372} durationInFrames={198}><S9MultiConnect /></Sequence>
      <Sequence from={1570} durationInFrames={230}><S10PrivacyAndOutro /></Sequence>

      {/* Exact VO tracks + synced glass captions (omit duplicate caption on kinetic Privacy & Outro lockups) */}
      {timingLaunch.segments.map((seg) => {
        const from = Math.max(0, Math.round(seg.start_s * FPS));
        const durationInFrames = Math.max(15, Math.round(seg.duration_s * FPS));
        const showCaption = seg.id !== 'privacy' && seg.id !== 'outro';
        return (
          <Sequence key={seg.id} from={from} durationInFrames={durationInFrames}>
            <Audio src={staticFile(seg.file)} volume={1.0} />
            {showCaption && <LaunchCaption text={seg.text} durationFrames={durationInFrames} />}
          </Sequence>
        );
      })}

      <ProgressHairline totalFrames={TOTAL_FRAMES} accent={COLORS.sapphire} />
    </AbsoluteFill>
  );
};
