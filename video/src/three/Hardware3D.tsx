import React, { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { continueRender, delayRender, staticFile, useCurrentFrame } from 'remotion';
import * as THREE from 'three';

/** Build a centered rounded rectangle THREE.Shape */
function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);

  s.moveTo(x + r, y);
  s.lineTo(x + width - r, y);
  s.quadraticCurveTo(x + width, y, x + width, y + r);
  s.lineTo(x + width, y + height - r);
  s.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  s.lineTo(x + r, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Deterministic pseudo-random generator (safe for multi-process Remotion renders) */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Module-level texture cache backed by CanvasTexture (NPOT-safe, ANGLE-safe, zero CORS blackouts). */
const TEXTURE_CACHE = new Map<string, THREE.CanvasTexture>();
const TEXTURE_PROMISES = new Map<string, Promise<THREE.CanvasTexture>>();

function loadCanvasTexture(assetPath: string): Promise<THREE.CanvasTexture> {
  const cached = TEXTURE_CACHE.get(assetPath);
  if (cached) return Promise.resolve(cached);

  const existing = TEXTURE_PROMISES.get(assetPath);
  if (existing) return existing;

  const p = new Promise<THREE.CanvasTexture>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'sync';
    img.onload = () => {
      try {
        // Draw to an explicit Canvas so ANGLE/WebGL uploads a clean RGBA texture synchronously with zero NPOT mipmap issues.
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('2D canvas unavailable');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.needsUpdate = true;
        TEXTURE_CACHE.set(assetPath, tex);
        resolve(tex);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = (ev) => reject(new Error(`Failed loading image ${assetPath}: ${String(ev)}`));
    img.src = staticFile(assetPath);
  });

  TEXTURE_PROMISES.set(assetPath, p);
  return p;
}

/** Remotion-safe texture loader guaranteeing texture upload + R3F invalidation before frame capture */
export function useSafeTexture(assetPath: string): THREE.CanvasTexture | null {
  const [texture, setTexture] = useState<THREE.CanvasTexture | null>(() => TEXTURE_CACHE.get(assetPath) ?? null);
  const { invalidate } = useThree();

  useEffect(() => {
    const hit = TEXTURE_CACHE.get(assetPath);
    if (hit) {
      setTexture(hit);
      invalidate();
      return;
    }

    const handle = delayRender(`Loading 3D CanvasTexture: ${assetPath}`);
    let cancelled = false;

    loadCanvasTexture(assetPath)
      .then((tex) => {
        if (!cancelled) {
          setTexture(tex);
          invalidate();
        }
        // Let React commit + WebGL render at least 2 animation frames before Remotion captures pixels
        requestAnimationFrame(() => {
          invalidate();
          requestAnimationFrame(() => {
            continueRender(handle);
          });
        });
      })
      .catch((err) => {
        console.error('[useSafeTexture]', err);
        continueRender(handle);
      });

    return () => {
      cancelled = true;
    };
  }, [assetPath, invalidate]);

  return texture;
}

/**
 * Procedural Studio Softbox Environment Map (PMREMGenerator)
 * Gives real Apple-keynote gleaming metallic specular reflections on chamfered titanium bezels
 * with ZERO external HDR fetches.
 */
const ProceduralStudioEnv: React.FC<{ accentHex: string; secondaryHex: string }> = ({ accentHex, secondaryHex }) => {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#131722');

    // Overhead cool white softbox strip
    const topStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 4.5),
      new THREE.MeshBasicMaterial({ color: '#FFFFFF', side: THREE.DoubleSide }),
    );
    topStrip.position.set(0, 8, 2);
    topStrip.rotation.x = Math.PI / 2;
    envScene.add(topStrip);

    // Front-top subtle key reflector
    const keyPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 6),
      new THREE.MeshBasicMaterial({ color: '#DCE8FF', side: THREE.DoubleSide }),
    );
    keyPanel.position.set(4, 3, 9);
    keyPanel.lookAt(0, 0, 0);
    envScene.add(keyPanel);

    // Left Sapphire rim softbox
    const leftRim = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 12),
      new THREE.MeshBasicMaterial({ color: accentHex, side: THREE.DoubleSide }),
    );
    leftRim.position.set(-9, 1, 2);
    leftRim.lookAt(0, 0, 0);
    envScene.add(leftRim);

    // Right Amber rim softbox
    const rightRim = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 10),
      new THREE.MeshBasicMaterial({ color: secondaryHex, side: THREE.DoubleSide }),
    );
    rightRim.position.set(9, -1, 3);
    rightRim.lookAt(0, 0, 0);
    envScene.add(rightRim);

    const floorBounce = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshBasicMaterial({ color: '#263044', side: THREE.DoubleSide }),
    );
    floorBounce.position.set(0, -6, 0);
    floorBounce.rotation.x = -Math.PI / 2;
    envScene.add(floorBounce);

    const envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;

    return () => {
      scene.environment = null;
      envRT.dispose();
      pmrem.dispose();
      envScene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    };
  }, [gl, scene, accentHex, secondaryHex]);

  return null;
};

/** Shared Obsidian studio lighting rig with procedural PMREM metallic reflections */
export const StudioLights: React.FC<{
  accentHex?: string;
  secondaryHex?: string;
  keyIntensity?: number;
}> = ({ accentHex = '#60A5FA', secondaryHex = '#F59E0B', keyIntensity = 2.4 }) => {
  return (
    <>
      <color attach="background" args={['#09090C']} />
      <fog attach="fog" args={['#09090C', 11, 28]} />
      <ProceduralStudioEnv accentHex={accentHex} secondaryHex={secondaryHex} />
      <hemisphereLight args={['#8FA8D8', '#141720', 0.85]} />
      <ambientLight intensity={0.42} color="#3A4660" />
      <directionalLight position={[4.5, 6.2, 7.2]} intensity={keyIntensity} color="#F4F7FF" />
      <directionalLight position={[-6.0, 2.2, 4.5]} intensity={1.5} color={accentHex} />
      <directionalLight position={[6.5, -1.8, 3.8]} intensity={1.15} color={secondaryHex} />
      <pointLight position={[0, 4.2, -3.2]} intensity={24} distance={15} decay={2} color={accentHex} />
      <pointLight position={[4.0, -1.5, 3.4]} intensity={11} distance={12} decay={2} color={secondaryHex} />
    </>
  );
};

/** Subtle drifting 3D glass prism dust + obsidian architectural floor grid */
export const StudioEnvironment: React.FC<{
  accentHex?: string;
  showGrid?: boolean;
  floorY?: number;
  particleCount?: number;
}> = ({ accentHex = '#60A5FA', showGrid = true, floorY = -2.15, particleCount = 42 }) => {
  const frame = useCurrentFrame();

  const particles = useMemo(() => {
    const rand = mulberry32(20261225);
    return Array.from({ length: particleCount }).map((_, i) => ({
      x: (rand() - 0.5) * 16,
      y: (rand() - 0.45) * 8.5,
      z: -1.8 - rand() * 9.5,
      s: 0.028 + rand() * 0.05,
      speed: 0.008 + rand() * 0.014,
      phase: rand() * Math.PI * 2,
      isAmber: i % 3 === 0,
    }));
  }, [particleCount]);

  return (
    <group>
      {showGrid && (
        <group position={[0, floorY, -1.5]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[42, 32]} />
            <meshStandardMaterial color="#0A0C11" metalness={0.65} roughness={0.34} />
          </mesh>
          <gridHelper args={[38, 38, accentHex, '#1A202D']} position={[0, 0.004, 0]} />
        </group>
      )}

      {/* Subtle architectural glowing backdrop rings */}
      <mesh position={[0, 0.2, -5.8]}>
        <torusGeometry args={[4.45, 0.016, 12, 96]} />
        <meshBasicMaterial color={accentHex} transparent opacity={0.22} />
      </mesh>
      <mesh position={[0, 0.2, -6.2]}>
        <torusGeometry args={[5.55, 0.011, 12, 96]} />
        <meshBasicMaterial color="#F59E0B" transparent opacity={0.12} />
      </mesh>

      {/* Deterministic floating studio particles */}
      {particles.map((p, i) => {
        const yOff = Math.sin(frame * p.speed + p.phase) * 0.32;
        const rot = frame * 0.012 + p.phase;
        return (
          <mesh key={i} position={[p.x, p.y + yOff, p.z]} rotation={[rot, rot * 0.7, 0]}>
            <octahedronGeometry args={[p.s, 0]} />
            <meshBasicMaterial color={p.isAmber ? '#F59E0B' : accentHex} transparent opacity={0.42} />
          </mesh>
        );
      })}
    </group>
  );
};

export interface PhoneModel3DProps {
  screenAsset: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  accentHex?: string;
}

/**
 * Real sculpted 3D landscape Android smartphone:
 * - Gleaming chamfered brushed titanium frame (ExtrudeGeometry w/ PMREM reflections)
 * - Side metallic volume & glowing power button
 * - Recessed obsidian bezel + razor-sharp DeskDock CanvasTexture screenshot
 */
export const PhoneModel3D: React.FC<PhoneModel3DProps> = ({
  screenAsset,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  accentHex = '#60A5FA',
}) => {
  const screenTex = useSafeTexture(screenAsset);

  const dims = useMemo(() => {
    const screenW = 4.0;
    const screenH = 1.8; // Exact 20:9 DeskDock aspect (2400x1080)
    const bodyW = screenW + 0.24;
    const bodyH = screenH + 0.22;
    const depth = 0.16;

    const bodyGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(bodyW, bodyH, 0.26), {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.035,
      bevelSegments: 5,
      curveSegments: 24,
    });
    bodyGeo.translate(0, 0, -depth / 2);

    const bezelGeo = new THREE.ShapeGeometry(createRoundedRectShape(screenW + 0.12, screenH + 0.1, 0.2), 20);
    const rimGeo = new THREE.ShapeGeometry(createRoundedRectShape(bodyW + 0.075, bodyH + 0.075, 0.29), 24);
    const screenGeo = new THREE.ShapeGeometry(createRoundedRectShape(screenW, screenH, 0.16), 24);

    const posAttr = screenGeo.attributes.position;
    const uvs = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      uvs[i * 2] = (posAttr.getX(i) + screenW / 2) / screenW;
      uvs[i * 2 + 1] = (posAttr.getY(i) + screenH / 2) / screenH;
    }
    screenGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

    return { bodyGeo, bezelGeo, rimGeo, screenGeo, bodyW, bodyH, screenW, depth };
  }, []);

  useEffect(() => {
    return () => {
      dims.bodyGeo.dispose();
      dims.bezelGeo.dispose();
      dims.rimGeo.dispose();
      dims.screenGeo.dispose();
    };
  }, [dims]);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Subtle accent halo frame behind titanium bezel */}
      <mesh geometry={dims.rimGeo} position={[0, 0, -dims.depth / 2 - 0.042]}>
        <meshBasicMaterial color={accentHex} transparent opacity={0.34} />
      </mesh>

      {/* Main extruded chamfered titanium body */}
      <mesh geometry={dims.bodyGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#343D52" metalness={0.82} roughness={0.26} envMapIntensity={1.35} />
      </mesh>

      {/* Rear camera bar visor */}
      <mesh position={[-1.35, 0, -dims.depth / 2 - 0.065]}>
        <boxGeometry args={[0.42, 1.48, 0.07]} />
        <meshStandardMaterial color="#181D28" metalness={0.8} roughness={0.22} />
      </mesh>
      {[-0.4, 0, 0.4].map((cy, i) => (
        <mesh key={i} position={[-1.35, cy, -dims.depth / 2 - 0.105]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.11, 0.11, 0.02, 24]} />
          <meshStandardMaterial color="#0A0C10" metalness={0.95} roughness={0.08} />
        </mesh>
      ))}

      {/* Metallic side volume & accent power buttons */}
      <mesh position={[0.9, dims.bodyH / 2 + 0.045, 0]}>
        <boxGeometry args={[0.52, 0.034, 0.072]} />
        <meshStandardMaterial color="#586680" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh position={[1.48, dims.bodyH / 2 + 0.045, 0]}>
        <boxGeometry args={[0.28, 0.034, 0.072]} />
        <meshStandardMaterial color={accentHex} metalness={0.65} roughness={0.22} emissive={accentHex} emissiveIntensity={0.45} />
      </mesh>

      {/* Dark recessed front bezel */}
      <mesh geometry={dims.bezelGeo} position={[0, 0, dims.depth / 2 + 0.042]}>
        <meshStandardMaterial color="#07080C" metalness={0.35} roughness={0.18} />
      </mesh>

      {/* Crisp real DeskDock mobile app screen */}
      <mesh geometry={dims.screenGeo} position={[0, 0, dims.depth / 2 + 0.048]}>
        {screenTex ? (
          <meshBasicMaterial key={screenTex.uuid} map={screenTex} toneMapped={false} />
        ) : (
          <meshBasicMaterial key="loading" color="#0D0E12" />
        )}
      </mesh>

      {/* Front punch-hole camera seated cleanly inside the left titanium bezel (never covers UI icons!) */}
      <mesh position={[-dims.screenW / 2 - 0.055, 0, dims.depth / 2 + 0.052]}>
        <circleGeometry args={[0.028, 24]} />
        <meshBasicMaterial color="#050608" />
      </mesh>
    </group>
  );
};

export interface BrowserMonolith3DProps {
  screenAsset: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  accentHex?: string;
  hidePrivacyCard?: boolean;
}

/**
 * Real sculpted 3D studio display monolith showcasing DeskDock Studio Web Control Panel
 * (exact 16:10 aspect matching 2880x1800 captures).
 */
export const BrowserMonolith3D: React.FC<BrowserMonolith3DProps> = ({
  screenAsset,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  accentHex = '#60A5FA',
  hidePrivacyCard = false,
}) => {
  const screenTex = useSafeTexture(screenAsset);

  const dims = useMemo(() => {
    const screenW = 4.64;
    const screenH = 2.9;
    const bodyW = screenW + 0.24;
    const bodyH = screenH + 0.34;
    const depth = 0.14;

    const bodyGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(bodyW, bodyH, 0.16), {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      bevelSegments: 4,
      curveSegments: 20,
    });
    bodyGeo.translate(0, 0, -depth / 2);

    const rimGeo = new THREE.ShapeGeometry(createRoundedRectShape(bodyW + 0.07, bodyH + 0.07, 0.19), 20);
    const screenGeo = new THREE.PlaneGeometry(screenW, screenH);
    return { bodyGeo, rimGeo, screenGeo, screenW, screenH, bodyH, depth };
  }, []);

  const privacyTex = useMemo(() => {
    if (!hidePrivacyCard) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 768;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(11, 14, 21, 0.97)';
      ctx.fillRect(0, 0, 512, 768);
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.65)';
      ctx.lineWidth = 6;
      ctx.strokeRect(18, 18, 476, 732);
      ctx.fillStyle = '#60A5FA';
      ctx.beginPath();
      ctx.arc(256, 290, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090C';
      ctx.fillRect(236, 286, 40, 32);
      ctx.strokeStyle = '#09090C';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(256, 284, 14, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#F4F4F6';
      ctx.font = 'bold 34px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LOCAL PAIRING', 256, 412);
      ctx.fillStyle = '#60A5FA';
      ctx.font = 'bold 23px monospace';
      ctx.fillText('ECDSA P-256 · PINNED TLS', 256, 464);
      ctx.fillStyle = '#9CA3AF';
      ctx.font = '22px Inter, sans-serif';
      ctx.fillText('2-min one-time QR & PIN', 256, 514);
    }
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  }, [hidePrivacyCard]);

  useEffect(() => {
    return () => {
      dims.bodyGeo.dispose();
      dims.rimGeo.dispose();
      dims.screenGeo.dispose();
      privacyTex?.dispose();
    };
  }, [dims, privacyTex]);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Accent rim halo */}
      <mesh geometry={dims.rimGeo} position={[0, 0, -dims.depth / 2 - 0.038]}>
        <meshBasicMaterial color={accentHex} transparent opacity={0.32} />
      </mesh>

      {/* Beveled anodized aluminum chassis */}
      <mesh geometry={dims.bodyGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#2C3448" metalness={0.78} roughness={0.28} envMapIntensity={1.25} />
      </mesh>

      {/* Minimal window control dots in top bezel */}
      {[-1.98, -1.84, -1.7].map((dx, i) => (
        <mesh key={i} position={[dx, dims.bodyH / 2 - 0.1, dims.depth / 2 + 0.038]}>
          <circleGeometry args={[0.035, 16]} />
          <meshBasicMaterial color={i === 0 ? '#FB7185' : i === 1 ? '#F59E0B' : '#34D399'} />
        </mesh>
      ))}
      <mesh position={[0, dims.bodyH / 2 - 0.1, dims.depth / 2 + 0.037]}>
        <planeGeometry args={[1.5, 0.08]} />
        <meshBasicMaterial color="#0A0C10" transparent opacity={0.85} />
      </mesh>

      {/* Razor-sharp live Web Control Panel screenshot */}
      <mesh geometry={dims.screenGeo} position={[0, -0.05, dims.depth / 2 + 0.042]}>
        {screenTex ? (
          <meshBasicMaterial key={screenTex.uuid} map={screenTex} toneMapped={false} />
        ) : (
          <meshBasicMaterial key="loading" color="#0D0E12" />
        )}
      </mesh>

      {/* Optional frosted privacy shield over QR/LAN IP card in panel-devices.png */}
      {hidePrivacyCard && privacyTex && (
        <mesh position={[dims.screenW * 0.345, -0.05 + dims.screenH * 0.08, dims.depth / 2 + 0.055]}>
          <planeGeometry args={[dims.screenW * 0.285, dims.screenH * 0.675]} />
          <meshBasicMaterial map={privacyTex} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
};

/** Real sculpted 3D beveled obsidian glass DeskDock logo emblem */
export const LogoSlab3D: React.FC<{
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  accentHex?: string;
}> = ({ position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, accentHex = '#60A5FA' }) => {
  const logoTex = useSafeTexture('logo.png');

  const dims = useMemo(() => {
    const slabGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(2.25, 2.25, 0.52), {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.055,
      bevelSegments: 6,
      curveSegments: 28,
    });
    slabGeo.translate(0, 0, -0.14);

    const faceGeo = new THREE.ShapeGeometry(createRoundedRectShape(2.04, 2.04, 0.46), 28);
    const pos = faceGeo.attributes.position;
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = (pos.getX(i) + 1.02) / 2.04;
      uvs[i * 2 + 1] = (pos.getY(i) + 1.02) / 2.04;
    }
    faceGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

    return { slabGeo, faceGeo };
  }, []);

  useEffect(() => {
    return () => {
      dims.slabGeo.dispose();
      dims.faceGeo.dispose();
    };
  }, [dims]);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={dims.slabGeo} castShadow>
        <meshStandardMaterial color="#313B52" metalness={0.82} roughness={0.22} envMapIntensity={1.5} />
      </mesh>
      <mesh geometry={dims.faceGeo} position={[0, 0, 0.205]}>
        {logoTex ? (
          <meshBasicMaterial key={logoTex.uuid} map={logoTex} transparent toneMapped={false} />
        ) : (
          <meshBasicMaterial key="loading" color="#14161A" />
        )}
      </mesh>
      {/* Precision accent halo rings floating cleanly behind the slab (100% clear cat logo face) */}
      <mesh position={[0, 0, -0.32]} rotation={[0.12, -0.14, 0.08]}>
        <torusGeometry args={[1.82, 0.014, 12, 96]} />
        <meshBasicMaterial color={accentHex} transparent opacity={0.48} />
      </mesh>
      <mesh position={[0, 0, -0.48]} rotation={[-0.14, 0.18, -0.12]}>
        <torusGeometry args={[2.12, 0.01, 12, 96]} />
        <meshBasicMaterial color="#F59E0B" transparent opacity={0.34} />
      </mesh>
    </group>
  );
};

/** Glowing 3D curved sync beam + deterministic traveling data pulse spheres */
export const SyncBeam3D: React.FC<{
  start: [number, number, number];
  end: [number, number, number];
  arcHeight?: number;
  colorHex?: string;
  phaseOffset?: number;
}> = ({ start, end, arcHeight = 0.55, colorHex = '#60A5FA', phaseOffset = 0 }) => {
  const frame = useCurrentFrame();

  const curve = useMemo(() => {
    const s = new THREE.Vector3(...start);
    const e = new THREE.Vector3(...end);
    const c1 = s.clone().lerp(e, 0.35);
    const c2 = s.clone().lerp(e, 0.65);
    c1.y += arcHeight * 0.72;
    c2.y += arcHeight;
    c1.z += 0.22;
    c2.z += 0.22;
    return new THREE.CatmullRomCurve3([s, c1, c2, e]);
  }, [start, end, arcHeight]);

  const tubeGeo = useMemo(() => new THREE.TubeGeometry(curve, 40, 0.014, 8, false), [curve]);

  useEffect(() => {
    return () => tubeGeo.dispose();
  }, [tubeGeo]);

  const pulses = [0, 0.33, 0.66].map((offset) => {
    const u = ((frame * 0.02 + offset + phaseOffset) % 1 + 1) % 1;
    return curve.getPoint(u);
  });

  return (
    <group>
      <mesh geometry={tubeGeo}>
        <meshBasicMaterial color={colorHex} transparent opacity={0.55} />
      </mesh>
      {pulses.map((pt, i) => (
        <mesh key={i} position={[pt.x, pt.y, pt.z]}>
          <sphereGeometry args={[0.044, 12, 12]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
      ))}
    </group>
  );
};
