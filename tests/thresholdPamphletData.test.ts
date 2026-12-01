import { describe, expect, it } from 'vitest';
import {
  THRESHOLD_BACK_DESCRIPTION,
  THRESHOLD_CARD_SIZE,
  THRESHOLD_DIMENSIONS,
  THRESHOLD_FRONT_DESCRIPTION,
  THRESHOLD_POEM_LINES,
} from '@/lib/thresholdPamphletData';

describe('thresholdPamphletData', () => {
  it('fits cleanly inside the mailer tray matching the landscape 4:3 card aspect', () => {
    expect(THRESHOLD_DIMENSIONS.width).toBeLessThan(1.9);
    expect(THRESHOLD_DIMENSIONS.depth).toBeLessThan(1.9);
    expect(
      THRESHOLD_DIMENSIONS.width / THRESHOLD_DIMENSIONS.depth
    ).toBeCloseTo(THRESHOLD_CARD_SIZE.w / THRESHOLD_CARD_SIZE.h, 3);
  });

  it('retains all 7 exact lines matching the handwritten grid back reference', () => {
    expect(THRESHOLD_POEM_LINES).toHaveLength(7);
    expect(THRESHOLD_POEM_LINES[0]).toBe('First, the point between the brows,');
    expect(THRESHOLD_POEM_LINES[3]).toBe('become threshold. I saw this before');
    expect(THRESHOLD_POEM_LINES[6]).toBe('since.');
    expect(THRESHOLD_FRONT_DESCRIPTION).toContain('brows');
    expect(THRESHOLD_BACK_DESCRIPTION).toContain('crossing it ever since');
  });
});
