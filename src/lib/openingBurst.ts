import { clamp } from '@/lib/asciiRamp';
import type { ScrollStageState } from '@/lib/scrollTimeline';

export interface OpeningBurstTarget {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  phase: number;
  stagger: number;
}

export interface OpeningScatterSample {
  envelope: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scaleBoost: number;
}

export interface OpeningCameraOffset {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  lookX: number;
  lookY: number;
  fovDelta: number;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

export const OPENING_BURST_AIR_SCALE = 0.58;

/**
 * Ten curated 3D sky amphitheater stations for Phase 1 fountain burst.
 * Every pairwise 3D distance exceeds 1.44 units at `OPENING_BURST_AIR_SCALE` (0.58x,
 * max card diameter ~1.21) on both desktop and mobile viewports — preventing cards
 * from passing through each other while airborne.
 */
export const BURST_PAMPHLET_SLOTS: readonly OpeningBurstTarget[] = [
  { x: -1.42, y: 3.34, z: -1.2, rx: -0.24, ry: 0.16, rz: 0.08, phase: 0.3, stagger: 0.0 },
  { x: -2.12, y: 3.22, z: 0.3, rx: -0.2, ry: 0.32, rz: 0.14, phase: 1.1, stagger: 0.07 },
  { x: 2.01, y: 3.18, z: -0.22, rx: -0.2, ry: -0.32, rz: -0.14, phase: 1.9, stagger: 0.14 },
  { x: -2.12, y: 1.73, z: -1.38, rx: -0.28, ry: 0.26, rz: 0.12, phase: 2.7, stagger: 0.21 },
  { x: 0.72, y: 2.56, z: -1.38, rx: -0.26, ry: -0.14, rz: -0.06, phase: 3.4, stagger: 0.28 },
  { x: -0.19, y: 1.42, z: -0.34, rx: -0.16, ry: 0.1, rz: 0.06, phase: 4.1, stagger: 0.35 },
  { x: 2.12, y: 1.49, z: -1.18, rx: -0.16, ry: -0.34, rz: -0.16, phase: 4.8, stagger: 0.42 },
  { x: 0.16, y: 2.58, z: 0.71, rx: -0.18, ry: -0.1, rz: 0.08, phase: 5.5, stagger: 0.49 },
  { x: -2.12, y: 1.55, z: 0.75, rx: 0.06, ry: 0.26, rz: 0.12, phase: 0.8, stagger: 0.56 },
  { x: 1.79, y: 1.42, z: 0.75, rx: 0.06, ry: -0.26, rz: -0.12, phase: 2.2, stagger: 0.63 },
] as const;

/**
 * Computes deterministic world displacement, rotation, and scale for keepsake `index` (0..9)
 * during the layered Phase 1 ballistic burst and bottom-to-top crimson ribbon corral.
 * Top stack cards erupt first cleanly out of the open tray while lower cards follow behind;
 * recovery pulls #9 -> #0 back to flat tray orientation above rim height (`envelope <= 0.26`).
 */
export function computeOpeningScatterSample(
  index: number,
  stage: ScrollStageState,
  elapsed: number,
  aspect = 1.6
): OpeningScatterSample {
  const clampedIdx = Math.max(0, Math.min(BURST_PAMPHLET_SLOTS.length - 1, index));
  const slot = BURST_PAMPHLET_SLOTS[clampedIdx];
  const erupt = smoothstep((stage.burstOutProgress - slot.stagger) / 0.36);

  // Bottom-up settle order: #9 Darshan lands flat first, #0 Trikala lands last on top
  const gatherOrder = (9 - clampedIdx) / 9;
  const corralStart = gatherOrder * 0.62;
  const corral = smoothstep(
    (stage.ribbonGatherProgress - corralStart) / 0.38
  );
  const envelope = clamp(erupt * (1 - corral), 0, 1);

  if (envelope <= 0.0001) {
    return {
      envelope: 0,
      offsetX: 0,
      offsetY: 0,
      offsetZ: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      scaleBoost: 1,
    };
  }

  const widthScale = clamp(aspect / 1.05, 0.56, 1.0);
  const portraitScaleY =
    aspect < 0.85 ? 1 + clamp((0.85 - aspect) / 0.39, 0, 1) * 0.24 : 1;

  // Flare X/Z outward as soon as card clears rim so launch/gather rays stay collision-free;
  // flatten tilt strictly above tray rim (`envelope <= 0.26`) before scaling back to 1.0.
  const rotEnv = smoothstep((envelope - 0.26) / 0.74);
  const xzEnv = smoothstep((envelope - 0.08) / 0.52);
  const idleEnv = smoothstep((envelope - 0.34) / 0.66);
  const arcLift = Math.sin(envelope * Math.PI) * 0.22;
  const idleY = Math.sin(elapsed * 2.0 + slot.phase) * 0.04 * idleEnv;
  const idleX = Math.cos(elapsed * 1.5 + slot.phase) * 0.025 * idleEnv;
  const scaleBoost =
    1 - (1 - OPENING_BURST_AIR_SCALE) * smoothstep(envelope / 0.22);

  return {
    envelope,
    offsetX: slot.x * widthScale * xzEnv + idleX,
    offsetY: slot.y * portraitScaleY * envelope + arcLift + idleY,
    offsetZ: slot.z * xzEnv,
    rotX: slot.rx * rotEnv + Math.sin(elapsed * 1.8 + slot.phase) * 0.05 * rotEnv,
    rotY: slot.ry * rotEnv + Math.cos(elapsed * 1.4 + slot.phase) * 0.05 * rotEnv,
    rotZ: slot.rz * rotEnv,
    scaleBoost,
  };
}

/**
 * Computes Phase 1 camera choreography:
 * - Leans closer gently while golden light swells inside the fully open box
 * - Subtle shake tremor right before burst
 * - Smoothly widens during burst & outer ribbon corral
 * - Returns cleanly to 0 before Trikala (#1) lifts.
 */
export function computeOpeningCameraOffset(
  stage: ScrollStageState,
  elapsed: number,
  motionScale = 1
): OpeningCameraOffset {
  const glowLean =
    stage.boxGlowProgress * (1 - smoothstep(stage.burstOutProgress / 0.68));
  const burstWiden =
    stage.burstOutProgress *
    (1 - smoothstep((stage.ribbonGatherProgress - 0.38) / 0.62));
  const shakeEnv =
    stage.boxShakeProgress * (1 - smoothstep(stage.burstOutProgress / 0.38));

  const tremorX =
    shakeEnv > 0.002
      ? (Math.sin(elapsed * 52) * 0.022 + Math.cos(elapsed * 79) * 0.011) *
        shakeEnv *
        motionScale
      : 0;
  const tremorY =
    shakeEnv > 0.002
      ? (Math.cos(elapsed * 47) * 0.018 + Math.sin(elapsed * 71) * 0.009) *
        shakeEnv *
        motionScale
      : 0;

  return {
    offsetX: tremorX,
    offsetY: (-0.18 * glowLean + 0.78 * burstWiden) * motionScale + tremorY,
    offsetZ: (-0.56 * glowLean + 2.35 * burstWiden) * motionScale,
    lookX: tremorX * 0.65,
    lookY: (-0.06 * glowLean + 0.92 * burstWiden) * motionScale + tremorY * 0.65,
    fovDelta: (-1.0 * glowLean + 2.4 * burstWiden) * motionScale,
  };
}
