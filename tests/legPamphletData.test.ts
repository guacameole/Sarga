import { describe, expect, it } from 'vitest';
import {
  LEG_CARD_SIZE,
  LEG_DIMENSIONS,
  LEG_POEM_LINES,
} from '@/lib/legPamphletData';

describe('legPamphletData', () => {
  it('stores all 9 exact handwritten poem lines ending with the earth was for.', () => {
    expect(LEG_POEM_LINES).toHaveLength(9);
    expect(LEG_POEM_LINES[0]).toBe('The long bare line of your thigh,');
    expect(LEG_POEM_LINES[5]).toBe('agreeing to make room. You');
    expect(LEG_POEM_LINES[8]).toBe('the earth was for.');
  });

  it('fits cleanly inside the mailer tray matching the nearly-square card aspect', () => {
    expect(LEG_DIMENSIONS.width).toBeCloseTo(1.52, 4);
    expect(LEG_DIMENSIONS.depth).toBeCloseTo(
      1.52 * (LEG_CARD_SIZE.h / LEG_CARD_SIZE.w),
      4
    );
    expect(LEG_DIMENSIONS.width).toBeLessThan(1.75);
    expect(LEG_DIMENSIONS.depth).toBeLessThan(1.55);
  });
});
