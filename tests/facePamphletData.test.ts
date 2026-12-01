import { describe, expect, it } from 'vitest';
import {
  FACE_BACK_DESCRIPTION,
  FACE_CARD_SIZE,
  FACE_DIMENSIONS,
  FACE_FRONT_DESCRIPTION,
  FACE_POEM_LINES,
} from '@/lib/facePamphletData';

describe('facePamphletData', () => {
  it('fits cleanly inside the mailer tray matching the nearly-square card aspect', () => {
    expect(FACE_DIMENSIONS.width).toBeLessThan(1.9);
    expect(FACE_DIMENSIONS.depth).toBeLessThan(1.9);
    expect(FACE_DIMENSIONS.width / FACE_DIMENSIONS.depth).toBeCloseTo(
      FACE_CARD_SIZE.w / FACE_CARD_SIZE.h,
      3
    );
  });

  it('retains all 9 exact lines matching the handwritten grid back reference', () => {
    expect(FACE_POEM_LINES).toHaveLength(9);
    expect(FACE_POEM_LINES[0]).toBe('Now closer, close enough to');
    expect(FACE_POEM_LINES[5]).toBe('something true. I drew');
    expect(FACE_POEM_LINES[8]).toBe('shaded line.');
    expect(FACE_FRONT_DESCRIPTION).toContain('eye');
    expect(FACE_BACK_DESCRIPTION).toContain('shaded line');
  });
});
