import React, { useMemo } from 'react';
import { ThreeCanvas } from '@remotion/three';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import * as THREE from 'three';
import { COLORS, FONT_FACE_CSS, FONT_MONO, FONT_SANS, glassPillStyle } from './launchTheme';
import { EASE_OUT } from './components/MotionUI';
import {
  BrowserMonolith3D,
  LogoSlab3D,
  PhoneModel3D,
  StudioLights,
} from './three/Hardware3D';
import timingLaunch from './timingLaunch.json';
import transcriptWords from './transcriptWords.json';

const FPS = 30;
const WIDTH = 1080;
const HEIGHT = 1920;
const TOTAL_FRAMES = 1800;

const EASE_IN_OUT = Easing.bezier(0.42, 0, 0.2, 1);

const GL_CONFIG = {
  antialias: true,
  preserveDrawingBuffer: true,
  toneMapping: THREE.ACESFilmicToneMapping,
  toneMappingExposure: 1.08,
} as const;

const AMBER_WORDS = new Set([
  'deskdock', 'android', 'zero', 'temperatures', 'discord', 'ai', 'quotas',
  'twelve-by-twelve', 'websocket', 'tls', 'usb', 'local', 'cloud', 'accounts',
  'telemetry', 'design', 'pet', 'live', 'approve',
]);

interface WordItem {
  id: string;
  seg: string;
  text: string;
  start: number;
  end: number;
}

interface CapGroup {
  id: string;
  start: number;
  end: number;
  words: WordItem[];
}

function buildCaptionGroups(words: WordItem[]): CapGroup[] {
  const groups: CapGroup[] = [];
  let curr: WordItem[] = [];
  for (const w of words) {
    if (curr.length > 0) {
      const prev = curr[curr.length - 1];
      const gap = w.start - prev.end;
      const sameSeg = w.seg === prev.seg;
      const len = curr.reduce((a, x) => a + x.text.length, 0) + curr.length + w.text.length;
      if (!sameSeg || gap >= 0.28 || curr.length >= 3 || (curr.length >= 2 && len > 16)) {
        groups.push({
          id: `cg_${groups.length}`,
          start: curr[0].start,
          end: Math.min(sameSeg ? w.start - 0.01 : prev.end + 0.14, prev.end + 0.24),
          words: curr,
        });
        curr = [];
      }
    }
    curr.push(w);
  }
  if (curr.length > 0) {
    groups.push({
      id: `cg_${groups.length}`,
      start: curr[0].start,
      end: Math.min(59.9, curr[curr.length - 1].end + 0.22),
      words: curr,
    });
  }
  for (let i = 0; i < groups.length; i++) {
    if (groups[i].end <= groups[i].start + 0.12) groups[i].end = groups[i].start + 0.18;
    if (i + 1 < groups.length && groups[i].end > groups[i + 1].start) {
      groups[i].end = Math.max(groups[i].start + 0.08, groups[i + 1].start - 0.01);
    }
  }
  return groups;
}

const CAPTION_GROUPS = buildCaptionGroups(transcriptWords.words as WordItem[]);

/** Deterministic helper for smooth glass facets */
function seededRand(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RING_BEAD_ANGLES = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];

/**
 * Rich, silky-smooth 3D architectural backdrop:
 * - Counter-rotating triple 3D orbital halo rings with glowing metallic satellite nodes,
 *   deeply recessed at z = -5.2 with gentle fixed tilt so NO ring ever crosses in front of hardware or text
 * - Soft floating 3D translucent glass octahedrons moving along steady linear paths
 * - ZERO wireframe gridHelper moiré shimmer!
 */
const AnimatedStudioStage: React.FC<{ accentHex: string; secondaryHex?: string; centerY?: number }> = ({
  accentHex,
  secondaryHex = COLORS.amber,
  centerY = 0.25,
}) => {
  const frame = useCurrentFrame();
  const r1 = frame * 0.011;
  const r2 = -frame * 0.008;
  const r3 = frame * 0.006;

  const shards = useMemo(() => {
    const rand = seededRand(90210);
    return Array.from({ length: 24 }).map((_, i) => ({
      x: (rand() - 0.5) * 5.8,
      y0: (rand() - 0.5) * 8.2,
      z: -3.4 - rand() * 2.2,
      size: 0.075 + rand() * 0.095,
      driftY: (rand() - 0.5) * 0.85,
      rotSpeed: 0.01 + rand() * 0.012,
      phase: rand() * Math.PI * 2,
      isSecondary: i % 3 === 0,
    }));
  }, []);

  const ringConfigs = [
    { radius: 2.15, tube: 0.016, tiltX: 0.20, tiltY: 0.14, spin: r1, color: accentHex, opacity: 0.30, beadSize: 0.052 },
    { radius: 2.82, tube: 0.012, tiltX: -0.22, tiltY: -0.16, spin: r2, color: secondaryHex, opacity: 0.22, beadSize: 0.044 },
    { radius: 3.38, tube: 0.010, tiltX: 0.16, tiltY: -0.20, spin: r3, color: accentHex, opacity: 0.15, beadSize: 0.038 },
  ];

  return (
    <group>
      {/* Smooth counter-rotating 3D precision halo rings recessed safely behind all hardware */}
      <group position={[0, centerY, -5.2]}>
        {ringConfigs.map((rc, idx) => (
          <group key={idx} rotation={[rc.tiltX, rc.tiltY, rc.spin]}>
            <mesh>
              <torusGeometry args={[rc.radius, rc.tube, 12, 112]} />
              <meshBasicMaterial color={rc.color} transparent opacity={rc.opacity} />
            </mesh>
            {RING_BEAD_ANGLES.map((ang, bi) => (
              <mesh key={bi} position={[Math.cos(ang) * rc.radius, Math.sin(ang) * rc.radius, 0]}>
                <sphereGeometry args={[rc.beadSize, 12, 12]} />
                <meshStandardMaterial
                  color={rc.color}
                  metalness={0.55}
                  roughness={0.18}
                  emissive={rc.color}
                  emissiveIntensity={0.65}
                  transparent
                  opacity={0.78}
                />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Smooth drifting 3D glass prism shards recessed behind all foreground & side devices */}
      {shards.map((s, i) => {
        const y = s.y0 + interpolate(frame, [0, 198], [0, s.driftY], { extrapolateRight: 'extend' });
        const rot = frame * s.rotSpeed + s.phase;
        return (
          <mesh key={i} position={[s.x, y, s.z]} rotation={[rot, rot * 0.65, rot * 0.25]}>
            <octahedronGeometry args={[s.size, 0]} />
            <meshStandardMaterial
              color={s.isSecondary ? secondaryHex : accentHex}
              metalness={0.65}
              roughness={0.22}
              transparent
              opacity={0.44}
              emissive={s.isSecondary ? secondaryHex : accentHex}
              emissiveIntensity={0.28}
            />
          </mesh>
        );
      })}
    </group>
  );
};

/** Smooth 3D data arc with steady traveling glowing orbs (zero flicker, monotonic travel) */
const SmoothSyncArc3D: React.FC<{
  start: [number, number, number];
  end: [number, number, number];
  bendX?: number;
  bendZ?: number;
  colorHex: string;
  phase?: number;
}> = ({ start, end, bendX = 0, bendZ = 0.25, colorHex, phase = 0 }) => {
  const frame = useCurrentFrame();
  const curve = useMemo(() => {
    const s = new THREE.Vector3(...start);
    const e = new THREE.Vector3(...end);
    const mid = s.clone().lerp(e, 0.5);
    mid.x += bendX;
    mid.z += bendZ;
    return new THREE.CatmullRomCurve3([s, mid, e]);
  }, [start, end, bendX, bendZ]);

  const tubeGeo = useMemo(() => new THREE.TubeGeometry(curve, 32, 0.014, 8, false), [curve]);
  const orbs = [0, 0.5].map((off) => curve.getPoint(((frame * 0.018 + off + phase) % 1 + 1) % 1));

  return (
    <group>
      <mesh geometry={tubeGeo}>
        <meshBasicMaterial color={colorHex} transparent opacity={0.55} />
      </mesh>
      {orbs.map((pt, i) => (
        <mesh key={i} position={[pt.x, pt.y, pt.z]}>
          <sphereGeometry args={[0.044, 14, 14]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
      ))}
    </group>
  );
};

/** Smooth scene opacity fade */
const CalmFade: React.FC<{ duration: number; children: React.ReactNode }> = ({ duration, children }) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 9], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [Math.max(9, duration - 9), duration], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return <AbsoluteFill style={{ opacity: Math.min(fadeIn, fadeOut) }}>{children}</AbsoluteFill>;
};

/** 3-second Hook Title visible from Frame 0 */
const HookTitleOverlay: React.FC = () => {
  const frame = useCurrentFrame();
  const outOp = interpolate(frame, [88, 100], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const outY = interpolate(frame, [88, 100], [0, -14], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        position: 'absolute',
        left: 96,
        right: 96,
        top: 212,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: 12,
        opacity: outOp,
        transform: `translateY(${outY}px)`,
        zIndex: 40,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          ...glassPillStyle,
          padding: '8px 22px',
          borderRadius: 999,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          fontFamily: FONT_MONO,
          fontSize: 22,
          fontWeight: 700,
          letterSpacing: '0.12em',
          color: COLORS.sapphire,
        }}
      >
        <span style={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: COLORS.sapphire }} />
        <span>DESKDOCK · V0.2.0</span>
      </div>
      <div
        style={{
          fontFamily: FONT_SANS,
          fontSize: 72,
          fontWeight: 800,
          lineHeight: 0.98,
          letterSpacing: '-0.038em',
          color: COLORS.text,
          textShadow: '0 10px 30px rgba(0,0,0,0.75)',
        }}
      >
        OLD PHONE.
        <br />
        <span style={{ color: COLORS.amber }}>NEW PC DECK.</span>
      </div>
    </div>
  );
};

/** Simple, calm motion-graphics key-point card sitting cleanly above the 3D hero */
const KeyPointCard: React.FC<{
  step: string;
  title: string;
  sub: string;
  accent: string;
  duration: number;
}> = ({ step, title, sub, accent, duration }) => {
  const frame = useCurrentFrame();
  const enterOp = interpolate(frame, [0, 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const enterY = interpolate(frame, [0, 18], [16, 0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const exitOp = interpolate(frame, [duration - 10, duration], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <div
      style={{
        position: 'absolute',
        left: 96,
        right: 96,
        top: 206,
        display: 'flex',
        justifyContent: 'center',
        opacity: Math.min(enterOp, exitOp),
        transform: `translateY(${enterY}px)`,
        zIndex: 38,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          ...glassPillStyle,
          width: '100%',
          maxWidth: 820,
          padding: '20px 28px',
          borderRadius: 24,
          borderLeft: `5px solid ${accent}`,
          borderBottom: `1px solid ${accent}44`,
          display: 'flex',
          flexDirection: 'column',
          gap: 5,
        }}
      >
        <span style={{ fontFamily: FONT_MONO, fontSize: 22, fontWeight: 700, letterSpacing: '0.12em', color: accent }}>
          {step}
        </span>
        <span style={{ fontFamily: FONT_SANS, fontSize: 44, fontWeight: 800, letterSpacing: '-0.028em', color: COLORS.text, lineHeight: 1.06 }}>
          {title}
        </span>
        <span style={{ fontFamily: FONT_SANS, fontSize: 26, fontWeight: 500, color: COLORS.textMuted, lineHeight: 1.2 }}>
          {sub}
        </span>
      </div>
    </div>
  );
};

/* ========================================================================== */
/* Rich, Buttery-Smooth 3D Choreography — ZERO Shake, ZERO Noise!             */
/* ========================================================================== */

/** S1 (0–118): Dramatic 3D edge-on bevel sweep of the DeskDock logo slab */
const P1Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const rotY = interpolate(frame, [0, 62], [-1.18, 0.0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rotX = interpolate(frame, [0, 62], [0.42, 0.03], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const z = interpolate(frame, [0, 56], [-2.8, 0.0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const wordOp = interpolate(frame, [24, 48], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const wordY = interpolate(frame, [24, 52], [22, 0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <CalmFade duration={118}>
      <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0, 9.0], fov: 34 }} gl={GL_CONFIG}>
        <StudioLights accentHex={COLORS.sapphire} secondaryHex={COLORS.amber} keyIntensity={2.35} />
        <AnimatedStudioStage accentHex={COLORS.sapphire} secondaryHex={COLORS.amber} centerY={0.45} />
        <LogoSlab3D position={[0, 0.50, z]} rotation={[rotX, rotY, 0]} scale={0.62} accentHex={COLORS.sapphire} />
      </ThreeCanvas>
      <div
        style={{
          position: 'absolute',
          left: 96,
          right: 96,
          top: 1094,
          textAlign: 'center',
          fontFamily: FONT_SANS,
          opacity: wordOp,
          transform: `translateY(${wordY}px)`,
          pointerEvents: 'none',
          zIndex: 25,
        }}
      >
        <div style={{ fontSize: 82, fontWeight: 800, letterSpacing: '-0.04em', lineHeight: 1 }}>
          <span style={{ color: COLORS.text }}>Desk</span>
          <span style={{ color: COLORS.sapphire }}>Dock</span>
        </div>
        <div style={{ marginTop: 10, fontSize: 28, color: COLORS.textMuted, fontWeight: 500 }}>
          Web Studio + Android Companion
        </div>
      </div>
    </CalmFade>
  );
};

/** S2 (118–294): Smooth 3D flip-up & bevel sweep showcasing titanium chassis */
const P2Reborn: React.FC = () => {
  const frame = useCurrentFrame();
  const rotY = interpolate(frame, [0, 74], [-0.66, 0.0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rotX = interpolate(frame, [0, 74], [0.68, 0.02], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const z = interpolate(frame, [0, 66], [-2.8, 0.0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const y = interpolate(frame, [0, 66], [-0.55, 0.25], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <CalmFade duration={176}>
      <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0, 9.0], fov: 34 }} gl={GL_CONFIG}>
        <StudioLights accentHex={COLORS.sapphire} secondaryHex={COLORS.amber} keyIntensity={2.25} />
        <AnimatedStudioStage accentHex={COLORS.sapphire} secondaryHex={COLORS.amber} centerY={0.25} />
        <PhoneModel3D screenAsset="assets/phone-home.png" position={[0, y, z]} rotation={[rotX, rotY, 0]} scale={0.67} accentHex={COLORS.sapphire} />
      </ThreeCanvas>
      <KeyPointCard step="01 · COMPANION" title="Spare Phone, Reborn" sub="Landscape frosted-glass Windows dock" accent={COLORS.sapphire} duration={176} />
    </CalmFade>
  );
};

/** S3 (294–464): 3D split-deck unfold with side-arcing glowing sync stream */
const P3Pets: React.FC = () => {
  const frame = useCurrentFrame();
  const browY = interpolate(frame, [0, 48], [0.25, 0.90], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const browRotY = interpolate(frame, [0, 56], [-0.46, 0.0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const browZ = interpolate(frame, [0, 52], [-1.5, 0.0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const phY = interpolate(frame, [0, 48], [0.25, -0.26], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const phRotY = interpolate(frame, [0, 56], [0.46, 0.0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const phZ = interpolate(frame, [0, 52], [-0.9, 0.12], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <CalmFade duration={170}>
      <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0, 9.0], fov: 34 }} gl={GL_CONFIG}>
        <StudioLights accentHex={COLORS.amber} secondaryHex={COLORS.sapphire} keyIntensity={2.2} />
        <AnimatedStudioStage accentHex={COLORS.amber} secondaryHex={COLORS.sapphire} centerY={0.3} />
        <BrowserMonolith3D screenAsset="assets/panel-pets.png" position={[0, browY, browZ]} rotation={[0.04, browRotY, 0]} scale={0.39} accentHex={COLORS.amber} />
        <PhoneModel3D screenAsset="assets/phone-home.png" position={[0, phY, phZ]} rotation={[0.02, phRotY, 0]} scale={0.48} accentHex={COLORS.sapphire} />
        <SmoothSyncArc3D start={[1.02, 0.72, -0.05]} end={[1.02, -0.22, 0.08]} bendX={0.42} bendZ={0.28} colorHex={COLORS.amber} phase={0} />
        <SmoothSyncArc3D start={[-1.02, 0.72, -0.05]} end={[-1.02, -0.22, 0.08]} bendX={-0.42} bendZ={0.28} colorHex={COLORS.sapphire} phase={0.5} />
      </ThreeCanvas>
      <KeyPointCard step="02 · DESK PET" title="Live Pixel Companion" sub="Idle · Typing · Gaming · High Load" accent={COLORS.amber} duration={170} />
    </CalmFade>
  );
};

/** S4 (464–656): 3D hero turntable sweep + smooth 3D load-threshold prism bars */
const P4System: React.FC = () => {
  const frame = useCurrentFrame();
  const rotY = interpolate(frame, [0, 62, 192], [0.58, -0.08, 0.0], { easing: EASE_IN_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rotX = interpolate(frame, [0, 56], [0.30, 0.02], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const z = interpolate(frame, [0, 54], [-2.1, 0.0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const barGrow = interpolate(frame, [26, 68], [0.05, 1.0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <CalmFade duration={192}>
      <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0, 9.0], fov: 34 }} gl={GL_CONFIG}>
        <StudioLights accentHex={COLORS.emerald} secondaryHex={COLORS.sapphire} keyIntensity={2.2} />
        <AnimatedStudioStage accentHex={COLORS.emerald} secondaryHex={COLORS.amber} centerY={0.34} />
        <PhoneModel3D screenAsset="assets/phone-system.png" position={[0, 0.36, z]} rotation={[rotX, rotY, 0]} scale={0.67} accentHex={COLORS.emerald} />
        {/* 3 sleek 3D metallic threshold prism pillars cleanly below pills (y -1.07..-0.69) and above captions (y -1.17) */}
        <mesh position={[0, -1.08, -0.25]}>
          <boxGeometry args={[2.12, 0.022, 0.20]} />
          <meshStandardMaterial color="#2A2F3D" metalness={0.75} roughness={0.28} />
        </mesh>
        <mesh position={[-0.78, -1.07 + 0.09 * barGrow, -0.25]} rotation={[0.08, 0.45 + frame * 0.012, 0]}>
          <boxGeometry args={[0.14, 0.18 * barGrow, 0.14]} />
          <meshStandardMaterial color={COLORS.emerald} metalness={0.55} roughness={0.20} emissive={COLORS.emerald} emissiveIntensity={0.52} />
        </mesh>
        <mesh position={[0, -1.07 + 0.14 * barGrow, -0.25]} rotation={[0.08, 0.45 + frame * 0.012, 0]}>
          <boxGeometry args={[0.14, 0.28 * barGrow, 0.14]} />
          <meshStandardMaterial color={COLORS.amber} metalness={0.55} roughness={0.20} emissive={COLORS.amber} emissiveIntensity={0.52} />
        </mesh>
        <mesh position={[0.78, -1.07 + 0.19 * barGrow, -0.25]} rotation={[0.08, 0.45 + frame * 0.012, 0]}>
          <boxGeometry args={[0.14, 0.38 * barGrow, 0.14]} />
          <meshStandardMaterial color={COLORS.coral} metalness={0.55} roughness={0.20} emissive={COLORS.coral} emissiveIntensity={0.52} />
        </mesh>
      </ThreeCanvas>
      <KeyPointCard step="03 · TELEMETRY" title="Usage Only. Zero Temps." sub="CPU · GPU · RAM · Storage · Network" accent={COLORS.emerald} duration={192} />
      <div style={{ position: 'absolute', left: 96, right: 96, top: 1122, display: 'flex', justifyContent: 'center', gap: 16, zIndex: 30, pointerEvents: 'none' }}>
        {[
          { label: '< 60% Emerald', c: COLORS.emerald },
          { label: '60–85% Amber', c: COLORS.amber },
          { label: '> 85% Coral', c: COLORS.coral },
        ].map((item) => (
          <div
            key={item.label}
            style={{
              ...glassPillStyle,
              padding: '10px 18px',
              borderRadius: 999,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontFamily: FONT_MONO,
              fontSize: 20,
              fontWeight: 700,
              color: COLORS.text,
            }}
          >
            <span style={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: item.c }} />
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </CalmFade>
  );
};

/** S5 (656–832): TRUE 3D carousel revolution across Shortcuts -> Controls -> Apps */
const P5Controls: React.FC = () => {
  const frame = useCurrentFrame();
  // Smooth continuous 3-phone horizontal 3D carousel orbit!
  const offset = interpolate(
    frame,
    [0, 44, 64, 106, 126, 176],
    [0, 0, 1, 1, 2, 2],
    { easing: EASE_IN_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );
  const accent = offset < 0.5 ? COLORS.sapphire : offset < 1.5 ? COLORS.amber : COLORS.emerald;
  const sub =
    offset < 0.5 ? 'Allowlisted 5×2 glass shortcuts' : offset < 1.5 ? 'Media · Trackpad · Discord · Keys' : 'Instant PC app launcher dock';

  const cards = [
    { asset: 'assets/phone-shortcuts.png', c: COLORS.sapphire, idx: 0 },
    { asset: 'assets/phone-controls.png', c: COLORS.amber, idx: 1 },
    { asset: 'assets/phone-apps.png', c: COLORS.emerald, idx: 2 },
  ];

  return (
    <CalmFade duration={176}>
      <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0, 9.0], fov: 34 }} gl={GL_CONFIG}>
        <StudioLights accentHex={accent} secondaryHex={COLORS.sapphire} keyIntensity={2.2} />
        <AnimatedStudioStage accentHex={accent} secondaryHex={COLORS.amber} centerY={0.25} />
        {cards.map((card) => {
          const rel = card.idx - offset;
          const x = rel * 3.15;
          const z = -Math.abs(rel) * 1.45;
          const rotY = -rel * 0.42;
          const sc = Math.max(0.42, 0.67 - Math.abs(rel) * 0.16);
          return (
            <PhoneModel3D
              key={card.asset}
              screenAsset={card.asset}
              position={[x, 0.25, z]}
              rotation={[0.03, rotY, 0]}
              scale={sc}
              accentHex={card.c}
            />
          );
        })}
      </ThreeCanvas>
      <KeyPointCard step="04 · ONE-TAP DECK" title="Shortcuts + Controls" sub={sub} accent={accent} duration={176} />
    </CalmFade>
  );
};

/** S6 (832–992): 3D angled depth unfold of AI Studio + Mobile Approval Card */
const P6Ai: React.FC = () => {
  const frame = useCurrentFrame();
  const browRotX = interpolate(frame, [0, 50], [-0.48, 0.03], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const browZ = interpolate(frame, [0, 50], [-1.8, 0.0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const phRotY = interpolate(frame, [0, 56], [0.55, 0.0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const phZ = interpolate(frame, [0, 56], [-1.2, 0.12], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <CalmFade duration={160}>
      <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0, 9.0], fov: 34 }} gl={GL_CONFIG}>
        <StudioLights accentHex={COLORS.sapphire} secondaryHex={COLORS.coral} keyIntensity={2.2} />
        <AnimatedStudioStage accentHex={COLORS.coral} secondaryHex={COLORS.sapphire} centerY={0.28} />
        <BrowserMonolith3D screenAsset="assets/panel-ai.png" position={[0, 0.90, browZ]} rotation={[browRotX, 0, 0]} scale={0.39} accentHex={COLORS.amber} />
        <PhoneModel3D screenAsset="assets/phone-ai.png" position={[0, -0.26, phZ]} rotation={[0.02, phRotY, 0]} scale={0.48} accentHex={COLORS.sapphire} />
        <SmoothSyncArc3D start={[-1.0, 0.72, -0.04]} end={[-1.0, -0.22, 0.08]} bendX={-0.38} bendZ={0.24} colorHex={COLORS.coral} phase={0.1} />
        <SmoothSyncArc3D start={[1.0, 0.72, -0.04]} end={[1.0, -0.22, 0.08]} bendX={0.38} bendZ={0.24} colorHex={COLORS.sapphire} phase={0.6} />
      </ThreeCanvas>
      <KeyPointCard step="05 · AI BRIDGE" title="Live Quotas & Approvals" sub="Allow or deny tool calls locally" accent={COLORS.coral} duration={160} />
    </CalmFade>
  );
};

/** S7 (992–1180): TRUE 3D revolving monolith deck stack (Layout -> Live Preview -> Widgets) */
const P7Panel: React.FC = () => {
  const frame = useCurrentFrame();
  const pos = interpolate(
    frame,
    [0, 48, 68, 114, 134, 188],
    [0, 0, 1, 1, 2, 2],
    { easing: EASE_IN_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );
  const sub =
    pos < 0.5 ? 'Drag-and-drop 12×12 snap grid' : pos < 1.5 ? 'Live phone preview inside Studio' : 'Widgets gallery · ready to snap';

  const panels = [
    { asset: 'assets/panel-layout.png', idx: 0, c: COLORS.sapphire },
    { asset: 'assets/panel-layout-live.png', idx: 1, c: COLORS.amber },
    { asset: 'assets/panel-widgets.png', idx: 2, c: COLORS.emerald },
  ];

  return (
    <CalmFade duration={188}>
      <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0, 9.0], fov: 34 }} gl={GL_CONFIG}>
        <StudioLights accentHex={COLORS.sapphire} secondaryHex={COLORS.amber} keyIntensity={2.25} />
        <AnimatedStudioStage accentHex={COLORS.sapphire} secondaryHex={COLORS.amber} centerY={0.22} />
        {panels.map((p) => {
          const rel = p.idx - pos;
          const x = rel * 3.1;
          const z = -Math.abs(rel) * 1.6;
          const rotY = -rel * 0.36;
          const sc = Math.max(0.36, 0.54 - Math.abs(rel) * 0.12);
          return (
            <BrowserMonolith3D
              key={p.asset}
              screenAsset={p.asset}
              position={[x, 0.24, z]}
              rotation={[0.02, rotY, 0]}
              scale={sc}
              accentHex={p.c}
            />
          );
        })}
      </ThreeCanvas>
      <KeyPointCard step="06 · WEB STUDIO" title="Browser Control Panel" sub={sub} accent={COLORS.sapphire} duration={188} />
    </CalmFade>
  );
};

/** S8 (1180–1372): Synchronized 3D flip-morph switching Obsidian Sapphire -> Amber Studio! */
const P8Themes: React.FC = () => {
  const frame = useCurrentFrame();
  // Graceful 3D flip around frame 88 (0 -> 0.50 -> 0) right as preset switches!
  const flipPhase = interpolate(frame, [74, 88, 104], [0, 1, 0], {
    easing: EASE_IN_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const isAmber = frame >= 88;
  const accent = isAmber ? COLORS.amber : COLORS.sapphire;
  const rotY = flipPhase * 0.58 * (isAmber ? -1 : 1);

  return (
    <CalmFade duration={192}>
      <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0, 9.0], fov: 34 }} gl={GL_CONFIG}>
        <StudioLights accentHex={accent} secondaryHex={isAmber ? COLORS.sapphire : COLORS.amber} keyIntensity={2.2} />
        <AnimatedStudioStage accentHex={accent} secondaryHex={isAmber ? COLORS.sapphire : COLORS.amber} centerY={0.32} />
        <BrowserMonolith3D
          screenAsset={isAmber ? 'assets/panel-themes-amber.png' : 'assets/panel-themes.png'}
          position={[0, 0.90, -flipPhase * 0.5]}
          rotation={[0.02, rotY, 0]}
          scale={0.39}
          accentHex={accent}
        />
        <PhoneModel3D
          screenAsset="assets/phone-system.png"
          position={[0, -0.26, 0.12 - flipPhase * 0.35]}
          rotation={[0.02, -rotY, 0]}
          scale={0.48}
          accentHex={accent}
        />
        <SmoothSyncArc3D start={[-1.02, 0.72, -0.04]} end={[-1.02, -0.22, 0.08]} bendX={-0.36} bendZ={0.22} colorHex={accent} phase={0.0} />
        <SmoothSyncArc3D start={[1.02, 0.72, -0.04]} end={[1.02, -0.22, 0.08]} bendX={0.36} bendZ={0.22} colorHex={accent} phase={0.5} />
      </ThreeCanvas>
      <KeyPointCard
        step="07 · LIVE THEMES"
        title={isAmber ? 'Amber Studio Active' : 'Obsidian Sapphire Active'}
        sub="Blur · Opacity · Accent synced live"
        accent={accent}
        duration={192}
      />
    </CalmFade>
  );
};

/** S9 (1372–1570): 3D Hub & Pyramid with 3 silky curved TLS / USB data beams */
const P9Connect: React.FC = () => {
  const frame = useCurrentFrame();
  const groupRotY = interpolate(frame, [0, 198], [-0.16, 0.16], { easing: EASE_IN_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const zIn = interpolate(frame, [0, 48], [-1.8, 0.0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <CalmFade duration={198}>
      <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0, 9.0], fov: 34 }} gl={GL_CONFIG}>
        <StudioLights accentHex={COLORS.sapphire} secondaryHex={COLORS.amber} keyIntensity={2.2} />
        <AnimatedStudioStage accentHex={COLORS.emerald} secondaryHex={COLORS.sapphire} centerY={0.28} />
        <group position={[0, 0, zIn]} rotation={[0, groupRotY, 0]}>
          <BrowserMonolith3D
            screenAsset="assets/panel-devices.png"
            position={[0, 1.06, -0.20]}
            rotation={[0.04, 0, 0]}
            scale={0.34}
            accentHex={COLORS.sapphire}
            hidePrivacyCard
          />
          <PhoneModel3D screenAsset="assets/phone-system.png" position={[-0.80, -0.08, 0.10]} rotation={[0.02, 0.14, 0]} scale={0.30} accentHex={COLORS.sapphire} />
          <PhoneModel3D screenAsset="assets/phone-ai.png" position={[0.80, -0.08, 0.10]} rotation={[0.02, -0.14, 0]} scale={0.30} accentHex={COLORS.sapphire} />
          <PhoneModel3D screenAsset="assets/phone-home.png" position={[0, -0.64, 0.24]} rotation={[0.02, 0, 0]} scale={0.35} accentHex={COLORS.amber} />

          {/* Steady glowing TLS Wi-Fi & USB ADB data arcs connecting PC hub to all 3 phones */}
          <SmoothSyncArc3D start={[-0.48, 0.49, -0.18]} end={[-0.78, 0.18, 0.08]} bendX={-0.16} bendZ={0.20} colorHex={COLORS.sapphire} phase={0} />
          <SmoothSyncArc3D start={[0.48, 0.49, -0.18]} end={[0.78, 0.18, 0.08]} bendX={0.16} bendZ={0.20} colorHex={COLORS.sapphire} phase={0.33} />
          <SmoothSyncArc3D start={[0, 0.49, -0.18]} end={[0, -0.32, 0.20]} bendX={0} bendZ={0.34} colorHex={COLORS.amber} phase={0.66} />
        </group>
      </ThreeCanvas>
      <KeyPointCard step="08 · DUAL TRANSPORT" title="Wi-Fi TLS + USB ADB" sub="Multi-phone · Completely local" accent={COLORS.emerald} duration={198} />
    </CalmFade>
  );
};

/** S10 (1570–1800): Kinetic Privacy Breaker -> Grand 3D Beveled Finale Turn */
const P10PrivacyAndOutro: React.FC = () => {
  const frame = useCurrentFrame();
  if (frame < 110) {
    const s1 = interpolate(frame, [4, 16], [0, 1], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const s2 = interpolate(frame, [28, 40], [0, 1], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const s3 = interpolate(frame, [52, 64], [0, 1], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const out = interpolate(frame, [96, 110], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    return (
      <AbsoluteFill
        style={{
          backgroundColor: COLORS.bg,
          alignItems: 'center',
          justifyContent: 'center',
          paddingBottom: 120,
          gap: 18,
          fontFamily: FONT_SANS,
          opacity: out,
        }}
      >
        <div style={{ fontSize: 84, fontWeight: 800, letterSpacing: '-0.035em', color: COLORS.text, opacity: s1 }}>No cloud.</div>
        <div style={{ fontSize: 84, fontWeight: 800, letterSpacing: '-0.035em', color: COLORS.sapphire, opacity: s2 }}>No accounts.</div>
        <div style={{ fontSize: 84, fontWeight: 800, letterSpacing: '-0.035em', color: COLORS.amber, opacity: s3 }}>No telemetry.</div>
      </AbsoluteFill>
    );
  }
  const f = frame - 110;
  const op = interpolate(f, [0, 18], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rotY = interpolate(f, [0, 74], [-0.95, 0.0], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rotX = interpolate(f, [0, 74], [0.28, 0.02], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, opacity: op }}>
      <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ position: [0, 0, 9.0], fov: 34 }} gl={GL_CONFIG}>
        <StudioLights accentHex={COLORS.sapphire} secondaryHex={COLORS.amber} keyIntensity={2.35} />
        <AnimatedStudioStage accentHex={COLORS.sapphire} secondaryHex={COLORS.amber} centerY={0.78} />
        <LogoSlab3D position={[0, 0.86, 0]} rotation={[rotX, rotY, 0]} scale={0.60} accentHex={COLORS.sapphire} />
      </ThreeCanvas>
      <div
        style={{
          position: 'absolute',
          left: 88,
          right: 88,
          top: 960,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 16,
          textAlign: 'center',
          pointerEvents: 'none',
        }}
      >
        <div style={{ fontFamily: FONT_MONO, fontSize: 22, letterSpacing: '0.18em', color: COLORS.sapphire, fontWeight: 700 }}>
          FREE &amp; OPEN SOURCE
        </div>
        <div style={{ fontFamily: FONT_SANS, fontSize: 70, fontWeight: 800, letterSpacing: '-0.035em', lineHeight: 1.02 }}>
          <span style={{ color: 'rgba(244,244,246,0.62)' }}>Your desk,</span>
          <br />
          <span style={{ color: COLORS.text }}>your </span>
          <span style={{ color: COLORS.amber }}>design.</span>
        </div>
        <div style={{ ...glassPillStyle, marginTop: 12, padding: '14px 28px', borderRadius: 999, fontFamily: FONT_MONO, fontSize: 23, color: COLORS.text }}>
          github.com/priteshpanchal53-creator/DeskDock
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Bold word-by-word captions cleanly centered in safe lower band (zero overlap, no handle line below) */
const WordByWordCaptionLayer: React.FC = () => {
  const frame = useCurrentFrame();
  if (frame >= 1570) return null;
  const t = frame / FPS;
  const activeGroup = CAPTION_GROUPS.find((g) => t >= g.start && t <= g.end);
  if (!activeGroup) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: 88,
        right: 88,
        top: 1368,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 60,
      }}
    >
      <div
        style={{
          ...glassPillStyle,
          padding: '16px 32px',
          borderRadius: 24,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 14,
          backgroundColor: 'rgba(9, 10, 14, 0.90)',
        }}
      >
        {activeGroup.words.map((w) => {
          const isCurrent = t >= w.start && t <= w.end;
          const key = w.text.toLowerCase().replace(/[.,!?;:\u2014'"]/g, '');
          const hiColor = AMBER_WORDS.has(key) ? COLORS.amber : COLORS.sapphire;
          return (
            <span
              key={w.id}
              style={{
                fontFamily: FONT_SANS,
                fontSize: 46,
                fontWeight: 800,
                letterSpacing: '-0.02em',
                lineHeight: 1.05,
                color: isCurrent ? hiColor : COLORS.text,
                transform: isCurrent ? 'scale(1.06)' : 'scale(1)',
                display: 'inline-block',
              }}
            >
              {w.text.toUpperCase()}
            </span>
          );
        })}
      </div>
    </div>
  );
};

export const DeskDockReel9x16: React.FC = () => {
  const fontCss = useMemo(
    () =>
      FONT_FACE_CSS.replace('__INTER_400__', staticFile('fonts/Inter-400.woff2'))
        .replace('__INTER_700__', staticFile('fonts/Inter-700.woff2'))
        .replace('__MONO_400__', staticFile('fonts/JetBrainsMono-400.woff2'))
        .replace('__MONO_700__', staticFile('fonts/JetBrainsMono-700.woff2')),
    [],
  );

  const frame = useCurrentFrame();
  const pct = Math.min(100, (frame / (TOTAL_FRAMES - 1)) * 100);

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, overflow: 'hidden' }}>
      <style>{fontCss}</style>

      {/* Pure noise-free audio: ultra-soft harmonic sine pad + crystal-clear VO only */}
      <Audio src={staticFile('audio/clean-pad.wav')} volume={0.75} />
      {timingLaunch.segments.map((seg) => {
        const from = Math.max(0, Math.round(seg.start_s * FPS));
        const durationInFrames = Math.max(15, Math.round(seg.duration_s * FPS));
        return (
          <Sequence key={seg.id} from={from} durationInFrames={durationInFrames}>
            <Audio src={staticFile(seg.file)} volume={1.0} />
          </Sequence>
        );
      })}

      {/* Subtle static ambient corner glows */}
      <div
        style={{
          position: 'absolute',
          left: -160,
          top: 120,
          width: 720,
          height: 720,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(96,165,250,0.14) 0%, rgba(96,165,250,0) 70%)',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: -180,
          top: 960,
          width: 720,
          height: 720,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(245,158,11,0.12) 0%, rgba(245,158,11,0) 70%)',
          pointerEvents: 'none',
        }}
      />

      {/* Native 9:16 3D Portrait Scenes (1800 frames = 60.00s exact) */}
      <Sequence from={0} durationInFrames={118}><P1Intro /></Sequence>
      <Sequence from={118} durationInFrames={176}><P2Reborn /></Sequence>
      <Sequence from={294} durationInFrames={170}><P3Pets /></Sequence>
      <Sequence from={464} durationInFrames={192}><P4System /></Sequence>
      <Sequence from={656} durationInFrames={176}><P5Controls /></Sequence>
      <Sequence from={832} durationInFrames={160}><P6Ai /></Sequence>
      <Sequence from={992} durationInFrames={188}><P7Panel /></Sequence>
      <Sequence from={1180} durationInFrames={192}><P8Themes /></Sequence>
      <Sequence from={1372} durationInFrames={198}><P9Connect /></Sequence>
      <Sequence from={1570} durationInFrames={230}><P10PrivacyAndOutro /></Sequence>

      {/* First 3-second Hook Title */}
      <Sequence from={0} durationInFrames={100}><HookTitleOverlay /></Sequence>

      {/* Bold word-by-word captions (clear of edges, no @workflow_aitools line) */}
      <WordByWordCaptionLayer />

      {/* Clean minimal progress hairline inside bottom safe zone */}
      <div style={{ position: 'absolute', left: 160, right: 160, top: 1510, height: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.10)', zIndex: 55 }}>
        <div style={{ width: `${pct}%`, height: '100%', borderRadius: 999, backgroundColor: COLORS.sapphire }} />
      </div>
    </AbsoluteFill>
  );
};
