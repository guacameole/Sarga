import { clamp } from '@/lib/asciiRamp';

export interface SpacePrologueFrame {
  prologueProgress: number;
  flightU: number;
  lightX: number;
  lightY: number;
  lightZ: number;
  lightCoreIntensity: number;
  trailOpacity: number;
  groundPoolOpacity: number;
  asciiBuildProgress: number;
  asciiOpacity: number;
  beamIntensity: number;
  flashIntensity: number;
  ringProgress: number;
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  bankRoll: number;
  fovDelta: number;
  spaceReveal: number;
  boxReveal: number;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function sampleCatmullRomSegment(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  t: number
): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function sampleSpline(pts: readonly number[], u: number): number {
  const n = pts.length - 1;
  const scaled = clamp(u, 0, 1) * n;
  const seg = Math.min(n - 1, Math.floor(scaled));
  const localT = scaled - seg;
  return sampleCatmullRomSegment(
    pts[Math.max(0, seg - 1)],
    pts[seg],
    pts[Math.min(n, seg + 1)],
    pts[Math.min(n, seg + 2)],
    localT
  );
}

// Long cosmic trajectory through empty black space -> sweeps down to settle gently on the ground at (0, -0.36, 0)
const LIGHT_PTS_X = [-3.4, 2.55, -1.9, 1.05, 0.0] as const;
const LIGHT_PTS_Y = [4.1, 2.45, 0.72, 0.95, -0.36] as const;
const LIGHT_PTS_Z = [-17.5, -10.4, -4.6, -1.65, 0.0] as const;

export function samplePrologueLightPoint(flightU: number): {
  x: number;
  y: number;
  z: number;
} {
  const t = smoothstep(clamp(flightU, 0, 1));
  return {
    x: sampleSpline(LIGHT_PTS_X, t),
    y: sampleSpline(LIGHT_PTS_Y, t),
    z: sampleSpline(LIGHT_PTS_Z, t),
  };
}

/**
 * Deterministic 3D choreography for the Empty-Space Prologue:
 * 1. (0.00..0.46) Huge-tail glowing star emerges in empty blackness, camera chases & follows it to the ground (0, -0.36, 0).
 * 2. (0.44..0.58) Star settles on the ground plane, radiating a warm golden ground pool.
 * 3. (0.54..0.85) Swarming ASCII characters rush from all directions to construct the 3D box inside a golden light beam.
 * 4. (0.83..1.00) Light burst solidifies the ASCII structure seamlessly into the solid kraft box & awakens the starfield.
 */
export function computeSpacePrologueFrame(
  prologueProgress: number,
  baseCam: { x: number; y: number; z: number },
  baseLook: { x: number; y: number; z: number }
): SpacePrologueFrame {
  const p = clamp(prologueProgress, 0, 1);

  // Beat 1: Star flies across black space and settles cleanly onto ground at y = -0.36
  const flightU = clamp(p / 0.46, 0, 1);
  const flightPos = samplePrologueLightPoint(flightU);
  const lightX = flightPos.x;
  const lightY = flightPos.y;
  const lightZ = flightPos.z;

  // Glowing star core & massive comet tail
  const emerge = smoothstep(p / 0.1);
  const tailFade = 1 - smoothstep((p - 0.43) / 0.09);
  const starSettleFade = 1 - smoothstep((p - 0.56) / 0.14);
  const lightCoreIntensity = clamp(emerge * starSettleFade, 0, 1);
  const trailOpacity = clamp(smoothstep((p - 0.04) / 0.1) * tailFade, 0, 1);

  // Warm ground-glow pool blooms around (0, -0.36, 0) once star settles onto floor
  const groundPoolIn = smoothstep((p - 0.42) / 0.1);
  const groundPoolOut = 1 - smoothstep((p - 0.78) / 0.18);
  const groundPoolOpacity = clamp(groundPoolIn * groundPoolOut, 0, 1);

  // Beat 3: ASCII characters rush in from every direction to assemble the 3D box
  const asciiBuildProgress = smoothstep((p - 0.52) / 0.30);
  const asciiEnter = smoothstep((p - 0.51) / 0.05);
  const asciiCrossfadeOut = 1 - smoothstep((p - 0.80) / 0.17);
  const asciiOpacity = clamp(asciiEnter * asciiCrossfadeOut, 0, 1);

  // Beat 4: Vertical light beam + warm fade-glow crystallizes ASCII smoothly into the solid kraft box
  const beamUp = smoothstep((p - 0.74) / 0.11);
  const beamDown = 1 - smoothstep((p - 0.89) / 0.11);
  const beamIntensity = clamp(beamUp * beamDown, 0, 1);

  const flashUp = smoothstep((p - 0.77) / 0.08);
  const flashDown = 1 - smoothstep((p - 0.86) / 0.13);
  const flashIntensity = clamp(flashUp * flashDown * 0.65, 0, 1);
  const ringProgress = clamp((p - 0.44) / 0.42, 0, 1);

  const spaceReveal = smoothstep((p - 0.78) / 0.19);
  const boxReveal = smoothstep((p - 0.76) / 0.22);

  // Camera chases the glowing star through space, lands looking over ground & assembled ASCII box cleanly into baseCam
  const camPtsX = [-1.95, 3.75, -0.45, 1.15, baseCam.x] as const;
  const camPtsY = [3.55, 3.15, 1.95, 2.28, baseCam.y] as const;
  const camPtsZ = [-10.4, -4.1, 1.9, 5.8, baseCam.z] as const;

  const camTrackU = smoothstep(clamp(p / 0.56, 0, 1));
  const camX = sampleSpline(camPtsX, camTrackU);
  const camY = sampleSpline(camPtsY, camTrackU);
  const camZ = sampleSpline(camPtsZ, camTrackU);

  const lookBlendToBase = smoothstep((p - 0.4) / 0.18);
  const lookX = lerp(lightX, baseLook.x, lookBlendToBase);
  const lookY = lerp(lightY, baseLook.y, lookBlendToBase);
  const lookZ = lerp(lightZ, baseLook.z, lookBlendToBase);

  const bankRoll =
    -Math.sin(camTrackU * Math.PI * 2.0) * 0.032 * (1 - lookBlendToBase);
  const fovDelta =
    4.2 * smoothstep(p / 0.14) * (1 - smoothstep((p - 0.38) / 0.22));

  return {
    prologueProgress: p,
    flightU,
    lightX,
    lightY,
    lightZ,
    lightCoreIntensity,
    trailOpacity,
    groundPoolOpacity,
    asciiBuildProgress,
    asciiOpacity,
    beamIntensity,
    flashIntensity,
    ringProgress,
    camX,
    camY,
    camZ,
    lookX,
    lookY,
    lookZ,
    bankRoll,
    fovDelta,
    spaceReveal,
    boxReveal,
  };
}
