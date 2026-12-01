import { describe, expect, it } from 'vitest';
import {
  FLUTE_BACK_DESCRIPTION,
  FLUTE_DIMENSIONS,
  FLUTE_FRONT_DESCRIPTION,
  FLUTE_LETTER_DATA,
  FLUTE_LETTER_LINES,
  FLUTE_LEVEL_ALPHAS,
  FLUTE_SKETCH_DATA,
} from '@/lib/flutePamphletData';

describe('flutePamphletData', () => {
  it('fits cleanly beneath Two Points inside the 2.20 x 2.20 tray matching the 1426:1177 front aspect', () => {
    expect(FLUTE_DIMENSIONS.width).toBeLessThan(1.9);
    expect(FLUTE_DIMENSIONS.depth).toBeLessThan(1.9);
    const [x0, y0, x1, y1] = FLUTE_SKETCH_DATA.cardBox;
    const sketchAspect = (x1 - x0) / (y1 - y0);
    expect(FLUTE_DIMENSIONS.width / FLUTE_DIMENSIONS.depth).toBeCloseTo(
      sketchAspect,
      3
    );

    const [lx0, ly0, lx1, ly1] = FLUTE_LETTER_DATA.box;
    expect((lx1 - lx0) / (ly1 - ly0)).toBeCloseTo(sketchAspect, 2);
  });

  it('preserves all 5 graphite evenodd tone levels, oblique grid geometry, and 6 handwritten lines', () => {
    expect(FLUTE_SKETCH_DATA.levels).toHaveLength(5);
    expect(FLUTE_LEVEL_ALPHAS).toEqual([0.1, 0.1, 0.15, 0.22, 0.3]);
    for (const pathData of FLUTE_SKETCH_DATA.levels) {
      expect(pathData.startsWith('M')).toBe(true);
    }

    expect(FLUTE_LETTER_DATA.V).toHaveLength(10);
    expect(FLUTE_LETTER_DATA.H).toHaveLength(8);
    expect(FLUTE_LETTER_LINES).toHaveLength(6);
    expect(FLUTE_LETTER_LINES[0]).toBe('He plays, and the whole forest');
    expect(FLUTE_LETTER_LINES[5]).toBe('every note of you·');
    expect(FLUTE_FRONT_DESCRIPTION).toContain('flute player');
    expect(FLUTE_BACK_DESCRIPTION).toContain('He plays, and the whole forest');
  });
});
