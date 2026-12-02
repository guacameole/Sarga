import { describe, expect, it } from 'vitest';
import {
  LOTUS_CARD_SIZE,
  LOTUS_DIMENSIONS,
  LOTUS_POEM_LINES,
} from '@/lib/lotusPamphletData';

describe('lotusPamphletData', () => {
  it('stores all 7 exact handwritten poem lines ending with for the rest of my life.', () => {
    expect(LOTUS_POEM_LINES).toHaveLength(7);
    expect(LOTUS_POEM_LINES[0]).toBe('One slender stem rising in a');
    expect(LOTUS_POEM_LINES[4]).toBe('bare skin and soul, you are rare,');
    expect(LOTUS_POEM_LINES[6]).toBe('to look at for the rest of my life.');
  });

  it('fits cleanly inside the mailer tray matching the nearly-square card aspect', () => {
    expect(LOTUS_DIMENSIONS.width).toBeCloseTo(1.52, 4);
    expect(LOTUS_DIMENSIONS.depth).toBeCloseTo(
      1.52 * (LOTUS_CARD_SIZE.h / LOTUS_CARD_SIZE.w),
      4
    );
    expect(LOTUS_DIMENSIONS.width).toBeLessThan(1.75);
    expect(LOTUS_DIMENSIONS.depth).toBeLessThan(1.55);
  });
});
