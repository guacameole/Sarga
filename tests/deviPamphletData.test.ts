import { describe, expect, it } from 'vitest';
import {
  DEVI_COVER_DATA,
  DEVI_DIMENSIONS,
  DEVI_LETTER_DATA,
  DEVI_LETTER_LINES,
} from '@/lib/deviPamphletData';

describe('deviPamphletData', () => {
  it('fits cleanly inside the mailer tray and unfolds 4x cleanly', () => {
    expect(DEVI_DIMENSIONS.width).toBeLessThan(1.9);
    expect(DEVI_DIMENSIONS.panelDepth).toBeLessThan(1.9);
    expect(DEVI_DIMENSIONS.unfoldedDepth).toBeCloseTo(
      DEVI_DIMENSIONS.panelDepth * 4,
      8
    );
  });

  it('preserves all 25 letter lines, 4 ink levels, and 4 signature levels', () => {
    expect(DEVI_LETTER_LINES).toHaveLength(25);
    expect(DEVI_LETTER_DATA.lines).toHaveLength(25);
    expect(DEVI_COVER_DATA.levels).toHaveLength(4);
    expect(DEVI_LETTER_DATA.sig).toHaveLength(4);
    for (const path of DEVI_COVER_DATA.levels) {
      expect(path.startsWith('M')).toBe(true);
    }
    for (const path of DEVI_LETTER_DATA.sig) {
      expect(path.startsWith('M')).toBe(true);
    }
  });
});
