import { describe, expect, it } from 'vitest';
import {
  CLASSIC_ASCII_RAMP,
  damp,
  easeInOutCubic,
  luminanceToGlyphIndex,
  nearestAngleTarget,
} from '@/lib/asciiRamp';

describe('asciiRamp helpers', () => {
  it('maps below-cutoff luminance strictly to space glyph index 0', () => {
    expect(luminanceToGlyphIndex(0)).toBe(0);
    expect(luminanceToGlyphIndex(-0.5)).toBe(0);
    expect(luminanceToGlyphIndex(0.01)).toBe(0);
  });

  it('maps lit luminance monotonically across the ramp bounds', () => {
    const maxIndex = CLASSIC_ASCII_RAMP.length - 1;
    const low = luminanceToGlyphIndex(0.05);
    const mid = luminanceToGlyphIndex(0.5);
    const high = luminanceToGlyphIndex(1.0);

    expect(low).toBeGreaterThanOrEqual(1);
    expect(mid).toBeGreaterThan(low);
    expect(high).toBe(maxIndex);
    expect(luminanceToGlyphIndex(1.8)).toBe(maxIndex);
  });

  it('approaches target smoothly using frame-rate-independent damping', () => {
    let val = 0;
    for (let i = 0; i < 60; i++) {
      val = damp(val, 1, 6, 1 / 60);
    }
    expect(val).toBeGreaterThan(0.99);
    expect(val).toBeLessThanOrEqual(1);
    expect(damp(0.4, 1, 6, 0)).toBe(0.4);
  });

  it('keeps easeInOutCubic bounded in [0, 1]', () => {
    expect(easeInOutCubic(-1)).toBe(0);
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(2)).toBe(1);
  });

  it('chooses the shortest angular wrap target', () => {
    const target = nearestAngleTarget(Math.PI * 3.9, 0.2);
    expect(Math.abs(target - Math.PI * 3.9)).toBeLessThanOrEqual(Math.PI);
  });
});
