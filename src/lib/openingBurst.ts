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
 * Ten well-separated mid-air hover destinations inside an inner sky cloud
 * kept strictly inside the outer crimson ribbon lasso perimeter.
 */
export const BURST_PAMPHLET_SLOTS: readonly OpeningBurstTarget[] = [
  { x: -1.32, y: 1.92, z: -0.34, rx: -0.24, ry: 0.3, rz: 0.16, phase: 0.3, stagger: 0.0 },
  { x: 1.32, y: 1.96, z: -0.3, rx: -0.22, ry: -0.32, rz: -0.15, phase: 1.1, stagger: 0.06 },
  { x: -0.62, y: 2.3, z: -0.78, rx: -0.34, ry: 0.16, rz: 0.1, phase: 1.9, stagger: 0.12 },
  { x: 0.66, y: 2.26, z: -0.74, rx: -0.32, ry: -0.18, rz: -0.12, phase: 2.7, stagger: 0.04 },
  { x: -1.42, y: 1.28, z: 0.14, rx: -0.12, ry: 0.36, rz: 0.18, phase: 3.4, stagger: 0.14 },
  { x: 1.4, y: 1.26, z: 0.12, rx: -0.12, ry: -0.36, rz: -0.18, phase: 4.1, stagger: 0.1 },
  { x: -0.32, y: 1.72, z: -0.98, rx: -0.28, ry: 0.08, rz: 0.06, phase: 4.8, stagger: 0.16 },
  { x: 0.34, y: 1.76, z: -0.92, rx: -0.26, ry: -0.1, rz: -0.08, phase: 5.5, stagger: 0.02 },
  { x: -0.84, y: 1.22, z: 0.32, rx: 0.08, ry: 0.22, rz: 0.14, phase: 0.8, stagger: 0.11 },
  { x: 0.86, y: 1.24, z: 0.34, rx: 0.08, ry: -0.24, rz: -0.14, phase: 2.2, stagger: 0.08 },
] as const;

/**
 * Computes deterministic world displacement and rotation for keepsake `index` (0..9)
 * during the Phase 1 burst and crimson ribbon corral recovery.
 * Cards flatten completely parallel to the tray ABOVE rim height (`envelope <= 0.24`)
 * and land vertically straight into stack order bottom-to-top (#9 first -> #0 last)
 * so there is zero cardboard clipping or Z-fighting when calm.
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

  // Bottom-up settle order: #9 Darshan lands flat first, #0 Trikala lands last on top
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

  const widthScale = clamp(aspect / 1.15, 0.5, 0.94);
  const portraitLift = aspect < 0.85 ? (1 - widthScale) * 0.38 : 0;

  // Center X/Z and flatten tilt strictly before descending into the tray walls
  const rotEnv = smoothstep((envelope - 0.24) / 0.76);
  const xzEnv = smoothstep((envelope - 0.16) / 0.84);
  const idleEnv = smoothstep((envelope - 0.3) / 0.7);
  const arcLift = Math.sin(envelope * Math.PI) * 0.24;
  const idleY = Math.sin(elapsed * 2.0 + slot.phase) * 0.05 * idleEnv;
  const idleX = Math.cos(elapsed * 1.5 + slot.phase) * 0.03 * idleEnv;

  return {
    envelope,
    offsetX: slot.x * widthScale * xzEnv + idleX,
    offsetY: (slot.y + portraitLift) * envelope + arcLift + idleY,
    offsetZ: slot.z * xzEnv,
    rotX: slot.rx * rotEnv + Math.sin(elapsed * 1.8 + slot.phase) * 0.06 * rotEnv,
    rotY: slot.ry * rotEnv + Math.cos(elapsed * 1.4 + slot.phase) * 0.06 * rotEnv,
    rotZ: slot.rz * rotEnv,
    scaleBoost: 1 + 0.06 * rotEnv,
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
    offsetY: (-0.16 * glowLean + 0.52 * burstWiden) * motionScale + tremorY,
    offsetZ: (-0.56 * glowLean + 1.82 * burstWiden) * motionScale,
    lookX: tremorX * 0.65,
    lookY: (-0.06 * glowLean + 0.54 * burstWiden) * motionScale + tremorY * 0.65,
    fovDelta: (-1.0 * glowLean + 1.8 * burstWiden) * motionScale,
  };
}
