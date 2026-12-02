import { describe, expect, it } from 'vitest';
import {
  DARSHAN_COVER_SIZE,
  DARSHAN_DIMENSIONS,
  DARSHAN_LETTER_LINES,
  DARSHAN_LETTER_SIZE,
} from '@/lib/darshanPamphletData';

describe('darshanPamphletData', () => {
  it('defines matching 4-panel accordion proportions between dimensions and canvases', () => {
    expect(DARSHAN_DIMENSIONS.unfoldedDepth).toBeCloseTo(
      DARSHAN_DIMENSIONS.panelDepth * 4,
      5
    );
    const coverAspect = DARSHAN_COVER_SIZE.w / DARSHAN_COVER_SIZE.h;
    const panelAspect = DARSHAN_DIMENSIONS.width / DARSHAN_DIMENSIONS.panelDepth;
    expect(coverAspect).toBeCloseTo(panelAspect, 2);

    const letterAspect = DARSHAN_LETTER_SIZE.w / DARSHAN_LETTER_SIZE.h;
    const sheetAspect =
      DARSHAN_DIMENSIONS.width / DARSHAN_DIMENSIONS.unfoldedDepth;
    expect(letterAspect).toBeCloseTo(sheetAspect, 2);
  });

  it('stores all 34 transcribed lines ending with the final vow', () => {
    expect(DARSHAN_LETTER_LINES).toHaveLength(34);
    expect(DARSHAN_LETTER_LINES[0]).toBe('My love,');
    expect(DARSHAN_LETTER_LINES[20]).toContain('(darshan)');
    expect(DARSHAN_LETTER_LINES[33]).toBe('but as a Promise.');
  });
});
