import { describe, expect, it } from 'vitest';
import {
  computeConstellationOpacity,
  CONSTELLATION_SLOTS,
  computeCinematicCameraOffset,
} from '@/lib/constellationTour';
import { computeScrollStage } from '@/lib/scrollTimeline';

describe('constellationTour', () => {
  it('assigns distinct elevated/flanking coordinates to all nine constellation memory slots', () => {
    const keys = Object.keys(CONSTELLATION_SLOTS) as Array<
      keyof typeof CONSTELLATION_SLOTS
    >;
    expect(keys).toHaveLength(9);
    for (const key of keys) {
      const slot = CONSTELLATION_SLOTS[key];
      expect(slot.z).toBeLessThan(-2);
      expect(Math.hypot(slot.x, slot.y - 1)).toBeGreaterThan(2);
    }
  });

  it('produces zero camera offset at rest (p=0) and fades cleanly to zero before Darshan departs', () => {
    const startOffset = computeCinematicCameraOffset(computeScrollStage(0));
    expect(startOffset.offsetX).toBe(0);
    expect(startOffset.offsetY).toBe(0);
    expect(startOffset.offsetZ).toBe(0);
    expect(startOffset.fovDelta).toBe(0);

    const openBoxOffset = computeCinematicCameraOffset(computeScrollStage(0.041));
    expect(openBoxOffset.offsetZ).toBe(0);

    const darshanTakeoff = computeCinematicCameraOffset(
      computeScrollStage(0.628)
    );
    expect(darshanTakeoff.offsetX).toBe(0);
    expect(darshanTakeoff.offsetY).toBe(0);
    expect(darshanTakeoff.offsetZ).toBe(0);
  });

  it('creates expressive per-chapter motion: macro push-in on Bindu (#5) and rising crane on Dusk (#7)', () => {
    const binduMid = computeCinematicCameraOffset(computeScrollStage(0.314));
    expect(binduMid.offsetZ).toBeLessThan(-1.1);
    expect(binduMid.fovDelta).toBeLessThan(-1.0);

    const duskEarly = computeCinematicCameraOffset(computeScrollStage(0.409));
    const duskLate = computeCinematicCameraOffset(computeScrollStage(0.434));
    expect(duskLate.offsetY).toBeGreaterThan(duskEarly.offsetY);
  });

  it('smoothly fades constellation opacity out during Darshan deep-space departure without popping', () => {
    expect(computeConstellationOpacity(0)).toBe(1);
    expect(computeConstellationOpacity(0.14)).toBe(1);
    const midFade = computeConstellationOpacity(0.42);
    expect(midFade).toBeCloseTo(0.5, 4);
    expect(computeConstellationOpacity(0.7)).toBe(0);
    expect(computeConstellationOpacity(1)).toBe(0);
  });
});
