import { clamp } from '@/lib/asciiRamp';

/**
 * Physical proportions for the 10 x 10 x 3 cm brown kraft tuck-top mailer box
 * in Three.js world units (~0.22 units per cm).
 */
export const BOX_DIMENSIONS = {
  width: 2.2,
  depth: 2.2,
  height: 0.66,
  wallThickness: 0.046,
  frontFlapDepth: 0.5,
  sideWingHeight: 0.52,
} as const;

export interface TuckTopKinematics {
  lidHingeAngleRad: number;
  frontFlapAngleRad: number;
  sideWingFoldRad: number;
  boxTiltPitchRad: number;
  cameraDistanceOffset: number;
  cameraElevationOffset: number;
  interiorLightIntensity: number;
}

const UNTUCK_END = 0.28;
const WING_CLEAR_START = 0.22;
const FLAP_SWEEP_START = 0.185;
const LID_MID_SLOPE = 1.8;
const TUCK_COMPENSATION = 0.92;

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function cubicHermite(
  t: number,
  p0: number,
  m0: number,
  p1: number,
  m1: number
): number {
  const x = clamp(t, 0, 1);
  const x2 = x * x;
  const x3 = x2 * x;
  return (
    (2 * x3 - 3 * x2 + 1) * p0 +
    (x3 - 2 * x2 + x) * m0 +
    (-2 * x3 + 3 * x2) * p1 +
    (x3 - x2) * m1
  );
}

function untuckLidAngleAndSlope(p: number): { angle: number; slope: number } {
  const u = clamp(p / UNTUCK_END, 0, 1);
  const m1 = LID_MID_SLOPE * UNTUCK_END;
  const angle = cubicHermite(u, 0, 0, 0.38, m1);
  const dAngleDu = (6 * u - 6 * u * u) * 0.38 + (3 * u * u - 2 * u) * m1;
  return { angle, slope: dAngleDu / UNTUCK_END };
}

const FLAP_SWEEP_START_LID = untuckLidAngleAndSlope(FLAP_SWEEP_START);
const FLAP_SWEEP_START_ANGLE = -1.6 - TUCK_COMPENSATION * FLAP_SWEEP_START_LID.angle;
const FLAP_SWEEP_START_SLOPE = -TUCK_COMPENSATION * FLAP_SWEEP_START_LID.slope;

function normalizeProgress(progress: number): number {
  if (!Number.isFinite(progress)) {
    return progress > 0 ? 1 : 0;
  }
  return clamp(progress, 0, 1);
}

/**
 * Computes articulated tuck-top mailer box angles, box framing pitch, camera
 * offsets, and interior lighting across the normalized open progress [0, 1].
 */
export function computeTuckTopKinematics(progress: number): TuckTopKinematics {
  const p = normalizeProgress(progress);

  // C1-continuous rear lid swing: lifts gently to ~0.38 rad during untuck (0..0.28),
  // then opens completely backwards to 3.36 rad (~193 deg) lying wide behind the rear hinge.
  const lidHingeAngleRad =
    p <= UNTUCK_END
      ? untuckLidAngleAndSlope(p).angle
      : cubicHermite(
          (p - UNTUCK_END) / (1 - UNTUCK_END),
          0.38,
          LID_MID_SLOPE * (1 - UNTUCK_END),
          3.36,
          0
        );

  // Keep the front flap nearly world-vertical while lifting inside the front
  // wall, then C1-smoothly sweep forward to -1.05 rad at 0.28 and settle to -1.56 rad.
  let frontFlapAngleRad: number;
  if (p <= FLAP_SWEEP_START) {
    frontFlapAngleRad = -1.6 - TUCK_COMPENSATION * lidHingeAngleRad;
  } else if (p <= UNTUCK_END) {
    const span = UNTUCK_END - FLAP_SWEEP_START;
    frontFlapAngleRad = cubicHermite(
      (p - FLAP_SWEEP_START) / span,
      FLAP_SWEEP_START_ANGLE,
      FLAP_SWEEP_START_SLOPE * span,
      -1.05,
      0
    );
  } else {
    const swingT = smoothstep((p - UNTUCK_END) / (1 - UNTUCK_END));
    frontFlapAngleRad = lerp(-1.05, -1.56, swingT);
  }

  // Keep side wings folded inside the walls (>= pi/2) until lifted clear of
  // the side rims, then relax smoothly through 1.56 rad at 0.28 to 1.43 rad.
  const wingMidSlope = -0.3;
  let sideWingFoldRad: number;
  if (p <= WING_CLEAR_START) {
    sideWingFoldRad = 1.59;
  } else if (p <= UNTUCK_END) {
    const u = (p - WING_CLEAR_START) / (UNTUCK_END - WING_CLEAR_START);
    sideWingFoldRad = cubicHermite(
      u,
      1.59,
      0,
      1.56,
      wingMidSlope * (UNTUCK_END - WING_CLEAR_START)
    );
  } else {
    const u = (p - UNTUCK_END) / (1 - UNTUCK_END);
    sideWingFoldRad = cubicHermite(
      u,
      1.56,
      wingMidSlope * (1 - UNTUCK_END),
      1.43,
      0
    );
  }

  // Once untucked, pitch the shallow tray slightly forward, pull/lift the
  // camera to frame the open lid, and warm the interior cavity light.
  const swingPhase = smoothstep((p - UNTUCK_END) / (1 - UNTUCK_END));

  return {
    lidHingeAngleRad,
    frontFlapAngleRad,
    sideWingFoldRad,
    boxTiltPitchRad: 0.22 * swingPhase,
    cameraDistanceOffset: 0.45 * swingPhase,
    cameraElevationOffset: 0.42 * swingPhase,
    interiorLightIntensity: 1.4 * swingPhase,
  };
}
