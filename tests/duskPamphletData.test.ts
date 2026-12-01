import { describe, expect, it } from 'vitest';
import {
  DUSK_CARD_SIZE,
  DUSK_DIMENSIONS,
  DUSK_POEM_LINES,
} from '@/lib/duskPamphletData';

describe('duskPamphletData', () => {
  it('stores all 8 exact handwritten poem lines ending with with.', () => {
    expect(DUSK_POEM_LINES).toHaveLength(8);
    expect(DUSK_POEM_LINES[0]).toBe('No cloth, no veil, only your');
    expect(DUSK_POEM_LINES[3]).toBe('lit like a temple wall at dusk.');
    expect(DUSK_POEM_LINES[7]).toBe('with.');
  });

  it('fits cleanly inside the kraft mailer box floor cavity beneath Face', () => {
    expect(DUSK_DIMENSIONS.width).toBeCloseTo(1.52, 4);
    expect(DUSK_DIMENSIONS.depth).toBeCloseTo(
      1.52 * (DUSK_CARD_SIZE.h / DUSK_CARD_SIZE.w),
      4
    );
    expect(DUSK_DIMENSIONS.width).toBeLessThan(1.75);
    expect(DUSK_DIMENSIONS.depth).toBeLessThan(1.55);
  });
});
