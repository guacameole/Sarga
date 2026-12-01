import { describe, expect, it } from 'vitest';
import {
  TWO_POINTS_AXIS_DOTS,
  TWO_POINTS_AXIS_LINES,
  TWO_POINTS_BACK_DESCRIPTION,
  TWO_POINTS_BACK_SIZE,
  TWO_POINTS_COVER_SIZE,
  TWO_POINTS_DIMENSIONS,
  TWO_POINTS_GLYPH_SHAPES,
  TWO_POINTS_POEM_LINES,
} from '@/lib/twoPointsPamphletData';

describe('twoPointsPamphletData', () => {
  it('fits cleanly beneath Trikala inside the 2.20 x 2.20 tray matching the 700:670 front aspect', () => {
    expect(TWO_POINTS_DIMENSIONS.width).toBeLessThan(1.9);
    expect(TWO_POINTS_DIMENSIONS.depth).toBeLessThan(1.9);
    expect(
      TWO_POINTS_DIMENSIONS.width / TWO_POINTS_DIMENSIONS.depth
    ).toBeCloseTo(TWO_POINTS_COVER_SIZE.w / TWO_POINTS_COVER_SIZE.h, 3);
    expect(TWO_POINTS_BACK_SIZE.pw / TWO_POINTS_BACK_SIZE.ph).toBeCloseTo(
      TWO_POINTS_COVER_SIZE.w / TWO_POINTS_COVER_SIZE.h,
      2
    );
  });

  it('retains exact graphite glyph vectors and all 8 lowercase-exact poem lines', () => {
    expect(TWO_POINTS_AXIS_LINES).toHaveLength(3);
    expect(TWO_POINTS_AXIS_DOTS).toEqual([
      [358, 283],
      [361, 742],
    ]);
    expect(TWO_POINTS_GLYPH_SHAPES).toHaveLength(7);

    expect(TWO_POINTS_POEM_LINES).toHaveLength(8);
    expect(TWO_POINTS_POEM_LINES[1]).toBe('them: the oldest geometry, and the');
    expect(TWO_POINTS_POEM_LINES[7]).toBe(
      'wear it, and it is why I am yours.'
    );
    expect(TWO_POINTS_BACK_DESCRIPTION).toContain('Two points and the line between');
  });
});
