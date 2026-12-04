import { clamp } from '@/lib/asciiRamp';
import type { ScrollStageState } from '@/lib/scrollTimeline';

export interface ConstellationSlot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  phase: number;
}

export interface CinematicCameraOffset {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fovDelta: number;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Smoothly dissolves the orbiting memory keepsakes (#1-#9) into the starfield
 * as Darshan flies far out from the box into deep space, avoiding any sudden pop-out.
 */
export function computeConstellationOpacity(tenthJourneyProgress: number): number {
  const u = clamp((tenthJourneyProgress - 0.14) / 0.56, 0, 1);
  return 1 - smoothstep(u);
}

/**
 * Smooth bell envelope equal to 0 before lift and after flyOff completes,
 * ensuring C1-continuous camera handoffs across all chapters without snaps.
 */
function activeChapterEnvelope(liftProgress: number, flyOffProgress: number): number {
  return smoothstep(liftProgress) * (1 - smoothstep(flyOffProgress));
}

/**
 * Graceful arched constellation slots flanking behind and around the open mailer
 * box in world space so completed keepsakes linger like memory stars while
 * leaving the box cavity and foreground reader completely unobstructed.
 */
export const CONSTELLATION_SLOTS: Readonly<
  Record<
    | 'trikala'
    | 'twoPoints'
    | 'flute'
    | 'devi'
    | 'threshold'
    | 'face'
    | 'dusk'
    | 'leg'
    | 'lotus',
    ConstellationSlot
  >
> = {
  trikala: { x: -2.85, y: 2.35, z: -2.55, yaw: 0.36, pitch: 0.14, roll: -0.1, phase: 0.2 },
  twoPoints: { x: 2.95, y: 2.25, z: -2.65, yaw: -0.38, pitch: 0.12, roll: 0.09, phase: 1.1 },
  flute: { x: -3.25, y: 1.25, z: -2.25, yaw: 0.44, pitch: 0.06, roll: -0.07, phase: 2.0 },
  devi: { x: 3.35, y: 1.3, z: -2.4, yaw: -0.42, pitch: 0.08, roll: 0.08, phase: 2.9 },
  threshold: { x: -2.25, y: 2.85, z: -3.45, yaw: 0.24, pitch: 0.18, roll: -0.06, phase: 3.7 },
  face: { x: 2.25, y: 2.88, z: -3.55, yaw: -0.24, pitch: 0.18, roll: 0.06, phase: 4.5 },
  dusk: { x: -2.95, y: 0.35, z: -2.9, yaw: 0.34, pitch: -0.04, roll: -0.08, phase: 5.3 },
  leg: { x: 2.95, y: 0.38, z: -3.05, yaw: -0.34, pitch: -0.04, roll: 0.08, phase: 6.1 },
  lotus: { x: 0.0, y: 3.15, z: -3.95, yaw: 0.02, pitch: 0.22, roll: 0.0, phase: 6.9 },
};

/**
 * Computes chapter-specific poetic Steadicam movement across keepsakes #1-#9:
 * - #1 Trikala: gentle right drift + push-in + downward crane along the unfolding scroll
 * - #2 Two Points: ~24 deg orbital sweep synced to the 180 deg golden-thread turn
 * - #3 Flute: smooth lateral dolly tracking Krishna's peacock feather wipe
 * - #4 Devi: reverent low-angle rise during gate unfold + ember push-in for Sarga
 * - #5 Threshold: breathless macro dolly-in toward the forehead Bindu aperture
 * - #6 Face: intimate close portrait drift through the slow almond eye blink
 * - #7 Dusk: ascending amber sunset crane matching the rising translucent veil
 * - #8 Leg: lateral-forward glide stepping through the parted ghungroo curtains
 * - #9 Lotus: downward stem-tear crane tracking the peeling cotton petals
 */
export function computeCinematicCameraOffset(
  stage: ScrollStageState
): CinematicCameraOffset {
  let offsetX = 0;
  let offsetY = 0;
  let offsetZ = 0;
  let lookX = 0;
  let lookY = 0;
  const lookZ = 0;
  let fovDelta = 0;

  // #1 Trikala: gentle crane down tall vertical scroll
  const e1 = activeChapterEnvelope(stage.pamphletLiftProgress, stage.pamphletFlyOffProgress);
  if (e1 > 0) {
    const pan = smoothstep(stage.pamphletReadPanProgress);
    const unfold = smoothstep(stage.pamphletUnfoldProgress);
    offsetX += e1 * (0.45 - pan * 0.22);
    offsetY += e1 * (0.28 - pan * 0.56);
    offsetZ += e1 * (-0.85 - unfold * 0.22);
    lookX += e1 * 0.08;
    lookY += e1 * (0.14 - pan * 0.28);
  }

  // #2 Two Points: orbital sweep around turning card for real 3D starlight parallax
  const e2 = activeChapterEnvelope(stage.secondLiftProgress, stage.secondFlyOffProgress);
  if (e2 > 0) {
    const flip = smoothstep(stage.secondFlipProgress);
    offsetX += e2 * (1.2 - flip * 2.35);
    offsetY += e2 * (0.22 * Math.sin(flip * Math.PI));
    offsetZ += e2 * (-0.85 - 0.25 * Math.sin(flip * Math.PI));
    lookX += e2 * (0.12 - flip * 0.24);
    fovDelta += e2 * -0.8;
  }

  // #3 Flute: flowing lateral dolly riding beside peacock feather wipe
  const e3 = activeChapterEnvelope(stage.thirdLiftProgress, stage.thirdFlyOffProgress);
  if (e3 > 0) {
    const wipe = smoothstep(stage.thirdWipeProgress);
    offsetX += e3 * (-1.05 + wipe * 2.1);
    offsetY += e3 * 0.2;
    offsetZ += e3 * -0.9;
    lookX += e3 * (-0.1 + wipe * 0.2);
  }

  // #4 Devi: low-angle heroic rise + macro signature push-in onto "Sarga"
  const e4 = activeChapterEnvelope(stage.fourthLiftProgress, stage.fourthFlyOffProgress);
  if (e4 > 0) {
    const sarga = smoothstep(stage.sargaRevealProgress);
    const pan = smoothstep(stage.fourthReadPanProgress);
    offsetX += e4 * (-0.32 + sarga * 0.28);
    offsetY += e4 * (-0.55 + pan * 0.35 - sarga * 0.22);
    offsetZ += e4 * (-0.9 - sarga * 0.85);
    lookY += e4 * (0.24 - sarga * 0.46);
    fovDelta += e4 * (-2.4 * sarga);
  }

  // #5 Threshold / Bindi: intimate macro dolly-in toward the Bindu lotus aperture
  const e5 = activeChapterEnvelope(stage.fifthCardLiftProgress, stage.fifthCardFlyOffProgress);
  if (e5 > 0) {
    const iris = smoothstep(stage.fifthCardFlipProgress);
    offsetX += e5 * (0.28 * Math.sin(iris * Math.PI));
    offsetY += e5 * (0.12 - iris * 0.1);
    offsetZ += e5 * (-1.15 - 0.45 * Math.sin(iris * Math.PI * 0.5));
    fovDelta += e5 * (-2.2 * (0.35 + 0.65 * iris));
  }

  // #6 Face / Eye: tender intimate closeup drifting gently across blink
  const e6 = activeChapterEnvelope(stage.sixthCardLiftProgress, stage.sixthCardFlyOffProgress);
  if (e6 > 0) {
    const blink = smoothstep(stage.sixthCardWipeProgress);
    offsetX += e6 * (-0.42 + blink * 0.84);
    offsetY += e6 * (0.22 - blink * 0.14);
    offsetZ += e6 * -1.3;
    fovDelta += e6 * -1.8;
  }

  // #7 Temple Dusk: slow rising sunset amber crane shot
  const e7 = activeChapterEnvelope(stage.seventhCardLiftProgress, stage.seventhCardFlyOffProgress);
  if (e7 > 0) {
    const veil = smoothstep(stage.seventhCardVeilProgress);
    offsetX += e7 * 0.25;
    offsetY += e7 * (-0.42 + veil * 1.15);
    offsetZ += e7 * -0.82;
    lookY += e7 * (-0.1 + veil * 0.22);
  }

  // #8 Leg: lateral-forward glide stepping through parted ghungroo curtains
  const e8 = activeChapterEnvelope(stage.eighthCardLiftProgress, stage.eighthCardFlyOffProgress);
  if (e8 > 0) {
    const part = smoothstep(stage.eighthCardPartProgress);
    offsetX += e8 * (-0.48 + part * 1.18);
    offsetY += e8 * 0.08;
    offsetZ += e8 * (-0.7 - part * 0.68);
    lookX += e8 * (-0.08 + part * 0.18);
  }

  // #9 Lotus: descending stem crane following the cotton tear + bloom release
  const e9 = activeChapterEnvelope(stage.ninthCardLiftProgress, stage.ninthCardFlyOffProgress);
  if (e9 > 0) {
    const rip = smoothstep(stage.ninthCardRipProgress);
    offsetX += e9 * (-0.24 * Math.sin(rip * Math.PI));
    offsetY += e9 * (0.52 - rip * 0.86);
    offsetZ += e9 * (-0.95 - 0.3 * rip);
    lookY += e9 * (0.16 - rip * 0.28);
    fovDelta += e9 * -1.1;
  }

  // Attenuate cleanly to zero as Darshan's deep-space departure begins
  const darshanFade = 1 - smoothstep(stage.tenthCardJourneyProgress * 2.5);
  return {
    offsetX: offsetX * darshanFade,
    offsetY: offsetY * darshanFade,
    offsetZ: offsetZ * darshanFade,
    lookX: lookX * darshanFade,
    lookY: lookY * darshanFade,
    lookZ: lookZ * darshanFade,
    fovDelta: fovDelta * darshanFade,
  };
}
