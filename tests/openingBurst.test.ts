import { describe, expect, it } from 'vitest';
import {
  BURST_PAMPHLET_SLOTS,
  computeOpeningCameraOffset,
  computeOpeningScatterSample,
  OPENING_BURST_AIR_SCALE,
} from '@/lib/openingBurst';
import {
  computeScrollStage,
  OPENING_TRACK_END,
  PROLOGUE_TRACK_END,
} from '@/lib/scrollTimeline';

function toTrackOpening(virtualP: number): number {
  return (
    PROLOGUE_TRACK_END +
    (virtualP / 0.056) * (OPENING_TRACK_END - PROLOGUE_TRACK_END)
  );
}

describe('openingBurst', () => {
  it('keeps all 45 airborne card pairs cleanly separated beyond bounding sphere diameter across desktop and mobile', () => {
    expect(BURST_PAMPHLET_SLOTS).toHaveLength(10);
    const airborne = computeScrollStage(toTrackOpening(0.041));
    const minSafeDistance = 1.42; // strictly > 2 * (1.045 * 0.58) ≈ 1.21

    for (const aspect of [1.6, 1.0, 390 / 844]) {
      const samples = Array.from({ length: 10 }, (_, idx) =>
        computeOpeningScatterSample(idx, airborne, 0, aspect)
      );
      for (let i = 0; i < 10; i++) {
        expect(BURST_PAMPHLET_SLOTS[i].y).toBeGreaterThan(0.95);
        expect(samples[i].scaleBoost).toBeCloseTo(OPENING_BURST_AIR_SCALE, 3);
        for (let j = i + 1; j < 10; j++) {
          const d = Math.hypot(
            samples[i].offsetX - samples[j].offsetX,
            samples[i].offsetY - samples[j].offsetY,
            samples[i].offsetZ - samples[j].offsetZ
          );
          expect(d).toBeGreaterThanOrEqual(minSafeDistance);
        }
      }
    }
  });

  it('keeps zero displacement before burst and restores exact tray zero after ribbon gather', () => {
    const preBurst = computeScrollStage(toTrackOpening(0.025));
    const airborne = computeScrollStage(toTrackOpening(0.041));
    const settled = computeScrollStage(toTrackOpening(0.0545));

    for (let i = 0; i < 10; i++) {
      expect(computeOpeningScatterSample(i, preBurst, 1.0).envelope).toBe(0);
      const mid = computeOpeningScatterSample(i, airborne, 1.0);
      expect(mid.envelope).toBeGreaterThan(0.95);
      expect(mid.offsetY).toBeGreaterThan(0.95);
      const done = computeOpeningScatterSample(i, settled, 1.0);
      expect(done.envelope).toBe(0);
      expect(done.offsetX).toBe(0);
      expect(done.offsetY).toBe(0);
      expect(done.offsetZ).toBe(0);
      expect(done.scaleBoost).toBe(1);
    }
  });

  it('leans camera in during golden crack glow, widens on burst, and settles back to 0', () => {
    const glow = computeOpeningCameraOffset(
      computeScrollStage(toTrackOpening(0.025)),
      1.0
    );
    expect(glow.offsetZ).toBeLessThan(-0.3);
    expect(glow.fovDelta).toBeLessThan(-0.5);

    const burst = computeOpeningCameraOffset(
      computeScrollStage(toTrackOpening(0.041)),
      1.0
    );
    expect(burst.offsetZ).toBeGreaterThan(1.8);
    expect(burst.offsetY).toBeGreaterThan(0.5);

    const settled = computeOpeningCameraOffset(
      computeScrollStage(toTrackOpening(0.0545)),
      1.0
    );
    expect(settled.offsetX).toBe(0);
    expect(settled.offsetY).toBe(0);
    expect(settled.offsetZ).toBe(0);
    expect(settled.fovDelta).toBe(0);
  });
});
