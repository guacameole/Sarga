import { describe, expect, it } from 'vitest';
import {
  TRIKALA_ACCESSIBLE_TEXT,
  TRIKALA_COVER_BOUNDS,
  TRIKALA_DIMENSIONS,
  TRIKALA_FOLD_T,
  TRIKALA_KRAFT_POLY,
  TRIKALA_LETTER_BOUNDS,
  TRIKALA_LETTER_LINES,
  TRIKALA_LETTER_QUAD,
  bilinearQuadPoint,
  createSeededPrng,
  roughenTrikalaEdge,
} from '@/lib/trikalaPamphletData';

describe('trikalaPamphletData', () => {
  it('fits cleanly inside the 2.20 x 2.20 kraft box tray when folded along TRIKALA_FOLD_T', () => {
    expect(TRIKALA_DIMENSIONS.width).toBeLessThan(1.9);
    expect(TRIKALA_DIMENSIONS.upperDepth).toBeLessThan(1.9);
    expect(
      TRIKALA_DIMENSIONS.upperDepth + TRIKALA_DIMENSIONS.lowerDepth
    ).toBeCloseTo(TRIKALA_DIMENSIONS.fullDepth, 3);
    expect(TRIKALA_DIMENSIONS.width / TRIKALA_DIMENSIONS.fullDepth).toBeCloseTo(
      TRIKALA_LETTER_BOUNDS.w / TRIKALA_LETTER_BOUNDS.h,
      3
    );
    expect(TRIKALA_COVER_BOUNDS.w / TRIKALA_COVER_BOUNDS.h).toBeCloseTo(
      TRIKALA_LETTER_BOUNDS.w / (TRIKALA_LETTER_BOUNDS.h * TRIKALA_FOLD_T),
      2
    );
  });

  it('contains all 17 letter lines including spacer and closing line', () => {
    expect(TRIKALA_LETTER_LINES).toHaveLength(17);
    expect(TRIKALA_LETTER_LINES[15]).toBeNull();
    expect(TRIKALA_ACCESSIBLE_TEXT).toContain('trikala');
    expect(TRIKALA_ACCESSIBLE_TEXT).toContain(
      'Seven drawings. No ornament. No apology.'
    );
  });

  it('computes bilinear quad crease coordinates and deterministic torn edges', () => {
    const foldLeft = bilinearQuadPoint(TRIKALA_LETTER_QUAD, 0, TRIKALA_FOLD_T);
    const foldRight = bilinearQuadPoint(TRIKALA_LETTER_QUAD, 1, TRIKALA_FOLD_T);
    expect(foldLeft[1]).toBeCloseTo(1211.022, 2);
    expect(foldRight[1]).toBeCloseTo(1234.516, 2);

    const a = roughenTrikalaEdge(TRIKALA_KRAFT_POLY, 3.6, 3, createSeededPrng(5));
    const b = roughenTrikalaEdge(TRIKALA_KRAFT_POLY, 3.6, 3, createSeededPrng(5));
    expect(a.length).toBeGreaterThan(TRIKALA_KRAFT_POLY.length);
    expect(a).toEqual(b);
  });
});
