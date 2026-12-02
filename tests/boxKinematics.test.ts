import { describe, expect, it } from 'vitest';
import {
  BOX_DIMENSIONS,
  computeTuckTopKinematics,
  type TuckTopKinematics,
} from '@/lib/boxKinematics';

describe('BOX_DIMENSIONS', () => {
  it('matches the 10 x 10 x 3 cm mailer box proportions', () => {
    expect(BOX_DIMENSIONS).toEqual({
      width: 2.2,
      depth: 2.2,
      height: 0.66,
      wallThickness: 0.046,
      frontFlapDepth: 0.5,
      sideWingHeight: 0.52,
    });
  });
});

describe('computeTuckTopKinematics', () => {
  it('returns exact closed pose at progress = 0 and clamps negative/NaN values', () => {
    const expectedClosed: TuckTopKinematics = {
      lidHingeAngleRad: 0,
      frontFlapAngleRad: -1.6,
      sideWingFoldRad: 1.59,
      boxTiltPitchRad: 0,
      cameraDistanceOffset: 0,
      cameraElevationOffset: 0,
      interiorLightIntensity: 0,
    };

    expect(computeTuckTopKinematics(0)).toEqual(expectedClosed);
    expect(computeTuckTopKinematics(-0.5)).toEqual(expectedClosed);
    expect(computeTuckTopKinematics(Number.NEGATIVE_INFINITY)).toEqual(expectedClosed);
    expect(computeTuckTopKinematics(Number.NaN)).toEqual(expectedClosed);
  });

  it('returns exact open pose at progress = 1 and clamps values above 1', () => {
    const expectedOpen: TuckTopKinematics = {
      lidHingeAngleRad: 3.36,
      frontFlapAngleRad: -1.56,
      sideWingFoldRad: 1.43,
      boxTiltPitchRad: 0.22,
      cameraDistanceOffset: 0.45,
      cameraElevationOffset: 0.42,
      interiorLightIntensity: 1.4,
    };

    const atOne = computeTuckTopKinematics(1);
    expect(atOne.lidHingeAngleRad).toBeCloseTo(expectedOpen.lidHingeAngleRad, 10);
    expect(atOne.frontFlapAngleRad).toBeCloseTo(expectedOpen.frontFlapAngleRad, 10);
    expect(atOne.sideWingFoldRad).toBeCloseTo(expectedOpen.sideWingFoldRad, 10);
    expect(atOne.boxTiltPitchRad).toBeCloseTo(expectedOpen.boxTiltPitchRad, 10);
    expect(atOne.cameraDistanceOffset).toBeCloseTo(expectedOpen.cameraDistanceOffset, 10);
    expect(atOne.cameraElevationOffset).toBeCloseTo(expectedOpen.cameraElevationOffset, 10);
    expect(atOne.interiorLightIntensity).toBeCloseTo(expectedOpen.interiorLightIntensity, 10);

    expect(computeTuckTopKinematics(1.75)).toEqual(atOne);
    expect(computeTuckTopKinematics(Number.POSITIVE_INFINITY)).toEqual(atOne);
  });

  it('completes the untuck phase cleanly at progress = 0.28', () => {
    const untucked = computeTuckTopKinematics(0.28);

    expect(untucked.lidHingeAngleRad).toBeCloseTo(0.38, 6);
    expect(untucked.frontFlapAngleRad).toBeCloseTo(-1.05, 6);
    expect(untucked.sideWingFoldRad).toBeLessThan(1.59);
    expect(untucked.sideWingFoldRad).toBeGreaterThan(1.43);
    expect(untucked.boxTiltPitchRad).toBe(0);
    expect(untucked.cameraDistanceOffset).toBe(0);
    expect(untucked.cameraElevationOffset).toBe(0);
    expect(untucked.interiorLightIntensity).toBe(0);
  });

  it('clears the front wall rim without clipping during untuck', () => {
    const frontWallInnerZ = BOX_DIMENSIONS.depth / 2 - BOX_DIMENSIONS.wallThickness;
    const flapPivotLocalZ = 2.13;
    const rearHingeWorldZ = -BOX_DIMENSIONS.depth / 2;

    for (let i = 0; i <= 500; i++) {
      const progress = i / 500;
      const k = computeTuckTopKinematics(progress);
      const hingeY = flapPivotLocalZ * Math.sin(k.lidHingeAngleRad);
      const hingeZ = rearHingeWorldZ + flapPivotLocalZ * Math.cos(k.lidHingeAngleRad);
      const flapWorldAngle = k.lidHingeAngleRad + k.frontFlapAngleRad;

      for (let sStep = 1; sStep <= 10; sStep++) {
        const s = (BOX_DIMENSIONS.frontFlapDepth * sStep) / 10;
        const pointYAboveRim = hingeY + s * Math.sin(flapWorldAngle);
        const pointWorldZ = hingeZ + s * Math.cos(flapWorldAngle);

        if (pointYAboveRim <= 0) {
          expect(pointWorldZ).toBeLessThan(frontWallInnerZ);
        }
      }
    }
  });

  it('keeps side wings tucked inside side walls until lifting past the side rims', () => {
    for (let i = 0; i <= 500; i++) {
      const progress = i / 500;
      const k = computeTuckTopKinematics(progress);
      const wingTipYAboveRim =
        BOX_DIMENSIONS.depth * Math.sin(k.lidHingeAngleRad) -
        BOX_DIMENSIONS.sideWingHeight *
          Math.sin(k.sideWingFoldRad) *
          Math.cos(k.lidHingeAngleRad);

      if (wingTipYAboveRim <= 0) {
        expect(k.sideWingFoldRad).toBeGreaterThanOrEqual(Math.PI / 2);
      }
    }
  });

  it('varies smoothly and monotonically across all motion curves', () => {
    let prev = computeTuckTopKinematics(0);
    for (let i = 1; i <= 500; i++) {
      const curr = computeTuckTopKinematics(i / 500);

      expect(curr.lidHingeAngleRad).toBeGreaterThanOrEqual(prev.lidHingeAngleRad - 1e-12);
      expect(curr.sideWingFoldRad).toBeLessThanOrEqual(prev.sideWingFoldRad + 1e-12);
      expect(curr.boxTiltPitchRad).toBeGreaterThanOrEqual(prev.boxTiltPitchRad - 1e-12);
      expect(curr.cameraDistanceOffset).toBeGreaterThanOrEqual(prev.cameraDistanceOffset - 1e-12);
      expect(curr.cameraElevationOffset).toBeGreaterThanOrEqual(prev.cameraElevationOffset - 1e-12);
      expect(curr.interiorLightIntensity).toBeGreaterThanOrEqual(prev.interiorLightIntensity - 1e-12);

      // Smoothness check: no step discontinuities across 0.002 progress increments
      expect(Math.abs(curr.lidHingeAngleRad - prev.lidHingeAngleRad)).toBeLessThan(0.02);
      expect(Math.abs(curr.frontFlapAngleRad - prev.frontFlapAngleRad)).toBeLessThan(0.026);
      expect(Math.abs(curr.sideWingFoldRad - prev.sideWingFoldRad)).toBeLessThan(0.01);

      prev = curr;
    }
  });
});
