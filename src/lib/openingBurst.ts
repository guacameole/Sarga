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

/**
 * Ten well-separated mid-air hover destinations inside an inner sky amphitheater
 * (kept strictly inside the outer crimson ribbon lasso perimeter so the ribbon never
 * clips through any airborne keepsake).
 */
export const BURST_PAMPHLET_SLOTS: readonly OpeningBurstTarget[] = [
  { x: -1.42, y: 1.92, z: -0.32, rx: -0.26, ry: 0.34, rz: 0.18, phase: 0.3, stagger: 0.0 },
  { x: 1.42, y: 1.96, z: -0.28, rx: -0.24, ry: -0.36, rz: -0.16, phase: 1.1, stagger: 0.06 },
  { x: -0.68, y: 2.34, z: -0.82, rx: -0.38, ry: 0.18, rz: 0.12, phase: 1.9, stagger: 0.12 },
  { x: 0.72, y: 2.3, z: -0.78, rx: -0.36, ry: -0.2, rz: -0.14, phase: 2.7, stagger: 0.04 },
  { x: -1.56, y: 1.24, z: 0.18, rx: -0.12, ry: 0.42, rz: 0.22, phase: 3.4, stagger: 0.14 },
  { x: 1.54, y: 1.22, z: 0.16, rx: -0.12, ry: -0.4, rz: -0.2, phase: 4.1, stagger: 0.1 },
  { x: -0.22, y: 1.72, z: -1.04, rx: -0.3, ry: 0.1, rz: 0.08, phase: 4.8, stagger: 0.16 },
  { x: 0.28, y: 1.76, z: -0.98, rx: -0.28, ry: -0.12, rz: -0.08, phase: 5.5, stagger: 0.02 },
  { x: -0.94, y: 1.16, z: 0.44, rx: 0.08, ry: 0.26, rz: 0.16, phase: 0.8, stagger: 0.11 },
  { x: 0.96, y: 1.18, z: 0.46, rx: 0.08, ry: -0.28, rz: -0.15, phase: 2.2, stagger: 0.08 },
] as const;

/**
 * Computes deterministic world displacement and rotation for keepsake `index` (0..9)
 * during the Phase 1 box fountain burst and crimson ribbon corral recovery.
 * Keepsakes corral bottom-to-top (#10 lands flat first, #1 Trikala settles on top last)
 * with early rotation leveling so descending cards never pierce each other or box walls.
 */
export function computeOpeningScatterSample(
  index: number,
  stage: ScrollStageState,
  elapsed: number,
  aspect = 1.6
): OpeningScatterSample {
  const clampedIdx = Math.max(0, Math.min(BURST_PAMPHLET_SLOTS.length - 1, index));
  const slot = BURST_PAMPHLET_SLOTS[clampedIdx];
  const erupt = smoothstep(
    (stage.burstOutProgress - slot.stagger * 0.14) / 0.86
  );

  // Bottom-up settle order: bottom keepsake (#9 Darshan) lands flat first, top (#0 Trikala) settles last
  const gatherOrder = (9 - clampedIdx) / 9;
  const corralStart = gatherOrder * 0.16;
  const corral = smoothstep(
    (stage.ribbonGatherProgress - corralStart) / (1 - 0.18)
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

  const widthScale = clamp(aspect / 1.15, 0.54, 1.0);
  const portraitLift = aspect < 0.85 ? (1 - widthScale) * 0.4 : 0;
  // Level pitch/roll sooner than vertical drop so cards descend flat above the tray opening
  const rotEnv = Math.pow(envelope, 1.45);
  const xzEnv = Math.pow(envelope, 1.18);
  const arcLift = Math.sin(envelope * Math.PI) * 0.28;
  const idleY = Math.sin(elapsed * 2.0 + slot.phase) * 0.055 * rotEnv;
  const idleX = Math.cos(elapsed * 1.5 + slot.phase) * 0.035 * rotEnv;

  return {
    envelope,
    offsetX: slot.x * widthScale * xzEnv + idleX,
    offsetY: (slot.y + portraitLift) * envelope + arcLift + idleY,
    offsetZ: slot.z * xzEnv,
    rotX: slot.rx * rotEnv + Math.sin(elapsed * 1.8 + slot.phase) * 0.065 * rotEnv,
    rotY: slot.ry * rotEnv + Math.cos(elapsed * 1.4 + slot.phase) * 0.065 * rotEnv,
    rotZ: slot.rz * rotEnv,
    scaleBoost: 1 + 0.08 * envelope,
  };
}

/**
 * Computes Phase 1 camera choreography:
 * - Leans closer gently while golden interior light climbs inside the open box
 * - Adds brief multi-frequency shake tremor right before burst
 * - Pulls wider & higher on burst + ribbon corral so every airborne pamphlet + outer lasso fit cleanly
 * - Returns smoothly to exact 0 before Trikala (#1) lifts.
 */
export function computeOpeningCameraOffset(
  stage: ScrollStageState,
  elapsed: number,
  motionScale = 1
): OpeningCameraOffset {
  const glowLean =
    stage.boxGlowProgress * (1 - smoothstep(stage.burstOutProgress / 0.72));
  const burstWiden =
    stage.burstOutProgress *
    (1 - smoothstep((stage.ribbonGatherProgress - 0.35) / 0.65));
  const shakeEnv =
    stage.boxShakeProgress * (1 - smoothstep(stage.burstOutProgress / 0.4));

  const tremorX =
    shakeEnv > 0.002
      ? (Math.sin(elapsed * 52) * 0.024 + Math.cos(elapsed * 79) * 0.012) *
        shakeEnv *
        motionScale
      : 0;
  const tremorY =
    shakeEnv > 0.002
      ? (Math.cos(elapsed * 47) * 0.02 + Math.sin(elapsed * 71) * 0.01) *
        shakeEnv *
        motionScale
      : 0;

  return {
    offsetX: tremorX,
    offsetY: (-0.18 * glowLean + 0.56 * burstWiden) * motionScale + tremorY,
    offsetZ: (-0.64 * glowLean + 1.92 * burstWiden) * motionScale,
    lookX: tremorX * 0.65,
    lookY: (-0.08 * glowLean + 0.58 * burstWiden) * motionScale + tremorY * 0.65,
    fovDelta: (-1.2 * glowLean + 2.0 * burstWiden) * motionScale,
  };
}
