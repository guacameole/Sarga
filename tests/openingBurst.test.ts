import { describe, expect, it } from 'vitest';
import {
  BURST_PAMPHLET_SLOTS,
  computeOpeningCameraOffset,
  computeOpeningScatterSample,
} from '@/lib/openingBurst';
import {
  computeScrollStage,
  OPENING_TRACK_END,
} from '@/lib/scrollTimeline';

function toTrackOpening(virtualP: number): number {
  return (virtualP / 0.056) * OPENING_TRACK_END;
}

describe('openingBurst', () => {
  it('defines ten distinct sky burst hover positions clear above the mailer box', () => {
    expect(BURST_PAMPHLET_SLOTS).toHaveLength(10);
    for (let i = 0; i < BURST_PAMPHLET_SLOTS.length; i++) {
      expect(BURST_PAMPHLET_SLOTS[i].y).toBeGreaterThan(0.95);
      for (let j = i + 1; j < BURST_PAMPHLET_SLOTS.length; j++) {
        const d = Math.hypot(
          BURST_PAMPHLET_SLOTS[i].x - BURST_PAMPHLET_SLOTS[j].x,
          BURST_PAMPHLET_SLOTS[i].y - BURST_PAMPHLET_SLOTS[j].y,
          BURST_PAMPHLET_SLOTS[i].z - BURST_PAMPHLET_SLOTS[j].z
        );
        expect(d).toBeGreaterThan(0.45);
      }
    }
  });

  it('keeps zero displacement before burst and restores exact tray zero after ribbon gather', () => {
    const preBurst = computeScrollStage(toTrackOpening(0.028));
    const airborne = computeScrollStage(toTrackOpening(0.043));
    const settled = computeScrollStage(toTrackOpening(0.055));

    for (let i = 0; i < 10; i++) {
      expect(computeOpeningScatterSample(i, preBurst, 1.0).envelope).toBe(0);
      const mid = computeOpeningScatterSample(i, airborne, 1.0);
      expect(mid.envelope).toBeGreaterThan(0.7);
      expect(mid.offsetY).toBeGreaterThan(0.7);
      const done = computeOpeningScatterSample(i, settled, 1.0);
      expect(done.envelope).toBe(0);
      expect(done.offsetX).toBe(0);
      expect(done.offsetY).toBe(0);
      expect(done.offsetZ).toBe(0);
    }
  });

  it('leans camera in during golden crack glow, widens on burst, and settles back to 0', () => {
    const glow = computeOpeningCameraOffset(
      computeScrollStage(toTrackOpening(0.028)),
      1.0
    );
    expect(glow.offsetZ).toBeLessThan(-0.3);
    expect(glow.fovDelta).toBeLessThan(-0.5);

    const burst = computeOpeningCameraOffset(
      computeScrollStage(toTrackOpening(0.043)),
      1.0
    );
    expect(burst.offsetZ).toBeGreaterThan(1.2);
    expect(burst.offsetY).toBeGreaterThan(0.3);

    const settled = computeOpeningCameraOffset(
      computeScrollStage(toTrackOpening(0.055)),
      1.0
    );
    expect(settled.offsetX).toBe(0);
    expect(settled.offsetY).toBe(0);
    expect(settled.offsetZ).toBe(0);
    expect(settled.fovDelta).toBe(0);
  });
});
