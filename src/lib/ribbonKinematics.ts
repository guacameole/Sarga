import { clamp } from '@/lib/asciiRamp';
import { BOX_DIMENSIONS } from '@/lib/boxKinematics';

export interface RibbonEdgeExit {
  xFrac: number;
  yFrac: number;
  backZ: number;
  rollSign: number;
  yawSign: number;
}

export interface RibbonTrackPoint {
  x: number;
  y: number;
  z: number;
  isWrappedPart: boolean;
}

const BOX_CLEAR_RADIUS =
  Math.hypot(BOX_DIMENSIONS.width * 0.5, BOX_DIMENSIONS.depth * 0.5) + 0.18; // ~1.74

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Picks a randomized screen edge exit target from the upper/side perimeter so
 * every visit launches the unwrapped red ribbon off a fresh screen edge.
 */
export function pickRibbonEdgeExit(randA: number, randB: number): RibbonEdgeExit {
  const u = clamp(randA, 0, 0.999999);
  const v = clamp(randB, 0, 0.999999);
  const bucket = Math.floor(u * 4);
  const jitter = (v - 0.5) * 0.4;

  switch (bucket) {
    case 0: // Top-left corner
      return {
        xFrac: -1.3 + jitter * 0.25,
        yFrac: 1.15 + jitter * 0.25,
        backZ: 0.45,
        rollSign: 1,
        yawSign: 1,
      };
    case 1: // Top-right corner
      return {
        xFrac: 1.3 + jitter * 0.25,
        yFrac: 1.15 + jitter * 0.25,
        backZ: 0.45,
        rollSign: -1,
        yawSign: -1,
      };
    case 2: // Left screen edge (upper-mid)
      return {
        xFrac: -1.42,
        yFrac: 0.5 + jitter * 0.55,
        backZ: 0.35,
        rollSign: 1,
        yawSign: 1,
      };
    default: // Right screen edge (upper-mid)
      return {
        xFrac: 1.42,
        yFrac: 0.5 + jitter * 0.55,
        backZ: 0.35,
        rollSign: -1,
        yawSign: -1,
      };
  }
}

/**
 * Builds the continuous box-local wrapped control points (`rear bottom -> rear wall ->
 * top lid -> front wall -> front bottom`) plus bottom-clearance pull-out and helical
 * bottom-to-top rotation strictly outside the box walls.
 */
export function buildBoxAndSpiralTrackPoints(
  mirrorDir: 1 | -1,
  clearance = 0.008
): { points: RibbonTrackPoint[]; wrapFractionApprox: number } {
  const halfD = BOX_DIMENSIONS.depth * 0.5 + clearance;
  const halfH = BOX_DIMENSIONS.height * 0.5 + clearance;

  const wrappedPts: RibbonTrackPoint[] = [
    // Rear underside -> rear corner
    { x: 0, y: -halfH, z: -0.05, isWrappedPart: true },
    { x: 0, y: -halfH, z: -halfD * 0.52, isWrappedPart: true },
    { x: 0, y: -halfH, z: -halfD + 0.04, isWrappedPart: true },
    // Rear wall -> top-rear corner
    { x: 0, y: -halfH + 0.06, z: -halfD, isWrappedPart: true },
    { x: 0, y: 0, z: -halfD, isWrappedPart: true },
    { x: 0, y: halfH - 0.06, z: -halfD, isWrappedPart: true },
    // Top lid (flat across center with pinned stations)
    { x: 0, y: halfH, z: -halfD + 0.05, isWrappedPart: true },
    { x: 0, y: halfH, z: -halfD * 0.5, isWrappedPart: true },
    { x: 0, y: halfH, z: 0, isWrappedPart: true },
    { x: 0, y: halfH, z: halfD * 0.5, isWrappedPart: true },
    { x: 0, y: halfH, z: halfD - 0.05, isWrappedPart: true },
    // Front wall -> bottom-front corner
    { x: 0, y: halfH - 0.06, z: halfD, isWrappedPart: true },
    { x: 0, y: 0, z: halfD, isWrappedPart: true },
    { x: 0, y: -halfH + 0.06, z: halfD, isWrappedPart: true },
    // Front underside back toward center
    { x: 0, y: -halfH, z: halfD - 0.04, isWrappedPart: true },
    { x: 0, y: -halfH, z: halfD * 0.48, isWrappedPart: true },
    { x: 0, y: -halfH, z: 0.04, isWrappedPart: true },
  ];

  // Slide strictly below the box bottom plane out past BOX_CLEAR_RADIUS before spiraling upward
  const pullOutY = -halfH - 0.05;
  const pullOutPts: RibbonTrackPoint[] = [
    { x: mirrorDir * 0.08, y: pullOutY, z: 0.55, isWrappedPart: false },
    { x: mirrorDir * 0.25, y: pullOutY, z: 1.18, isWrappedPart: false },
    { x: mirrorDir * 0.58, y: pullOutY, z: 1.66, isWrappedPart: false },
  ];

  // Smooth 1.25-turn spiral rotating around the outer box from bottom (-0.38) up past lid top (+0.66)
  const spiralSteps = 20;
  const startTheta = Math.atan2(mirrorDir * 0.58, 1.66);
  const endTheta = startTheta + mirrorDir * Math.PI * 2.35;
  const spiralPts: RibbonTrackPoint[] = [];

  for (let i = 1; i <= spiralSteps; i++) {
    const u = i / spiralSteps;
    const theta = lerp(startTheta, endTheta, u);
    const r = lerp(BOX_CLEAR_RADIUS + 0.04, BOX_CLEAR_RADIUS + 0.22, smoothstep(u));
    const y = lerp(pullOutY, halfH + 0.34, smoothstep(u));
    spiralPts.push({
      x: Math.sin(theta) * r,
      y,
      z: Math.cos(theta) * r,
      isWrappedPart: false,
    });
  }

  const points = [...wrappedPts, ...pullOutPts, ...spiralPts];
  return {
    points,
    wrapFractionApprox: (wrappedPts.length - 1) / (points.length - 1),
  };
}

/**
 * Computes a point along the 5-turn 360° Epilogue orbit around Darshan:
 * emerges from below Darshan (`y - 3.6`), wraps 5 complete 360° revolutions (`10 * PI` rad)
 * around the unfolded pamphlet, and exits cleanly on the left (`-X`, `+Z` tangent) at `y + 1.48`.
 */
export function sampleEpilogueOrbitPoint(
  uOrbit: number,
  darshanCenter: { x: number; y: number; z: number }
): { x: number; y: number; z: number } {
  const t = clamp(uOrbit, 0, 1);
  const entryMix = smoothstep(clamp(t / 0.12, 0, 1));
  const yBottom = darshanCenter.y - 3.6;
  const yOrbit = lerp(darshanCenter.y - 1.38, darshanCenter.y + 1.48, smoothstep(t));
  const y = lerp(yBottom, yOrbit, entryMix);
  const radiusX = lerp(1.5, 1.74, entryMix);
  const radiusZ = lerp(0.95, 1.28, entryMix);
  // Exactly 5 complete 360° revolutions (-0.5*PI -> 9.5*PI), finishing on left (-X) moving +Z
  const theta = -0.5 * Math.PI + t * 10 * Math.PI;
  return {
    x: darshanCenter.x + Math.sin(theta) * radiusX,
    y,
    z: darshanCenter.z + Math.cos(theta) * radiusZ,
  };
}

/**
 * Continues C1-smoothly from the end of `sampleEpilogueOrbitPoint(1)` straight upward
 * toward the top signature sanctuary, arriving lower-left beneath `sigStart`.
 */
export function sampleEpilogueClimbPoint(
  uClimb: number,
  darshanCenter: { x: number; y: number; z: number },
  epilogueCenter: { x: number; y: number; z: number }
): { x: number; y: number; z: number } {
  const t = clamp(uClimb, 0, 1);
  const s = smoothstep(t);
  return {
    x: lerp(darshanCenter.x - 1.74, epilogueCenter.x - 1.98, s),
    y: lerp(darshanCenter.y + 1.48, epilogueCenter.y - 0.92, s),
    z: lerp(darshanCenter.z, epilogueCenter.z + 0.24, s) + Math.sin(t * Math.PI) * 0.42,
  };
}
