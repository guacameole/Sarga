/**
 * Geometry, deckle paper contour, back square grid lines, and 7 handwritten lines
 * for the fourth keepsake pamphlet ("Threshold / Brow" card), matching the user's
 * landscape card photographs and brows-with-bindu graphite drawing.
 */

export const THRESHOLD_CARD_SIZE = {
  w: 880,
  h: 660,
  paperX: 112,
  paperY: 110,
  paperW: 676,
  paperH: 432,
} as const;

export const THRESHOLD_DIMENSIONS = {
  width: 1.56,
  depth: Number(
    (1.56 * (THRESHOLD_CARD_SIZE.h / THRESHOLD_CARD_SIZE.w)).toFixed(4)
  ), // 1.17
  thickness: 0.007,
} as const;

export const THRESHOLD_PALETTE = {
  card: ['#242427', '#19191b'] as const,
  paper: ['#ece8e0', '#ddd8cf'] as const,
  letterPaper: ['#1c1c1c', '#141414'] as const,
  gridStroke: 'rgba(155, 155, 160, 0.36)',
  ink: '#f6f5f1',
} as const;

export const THRESHOLD_POEM_LINES: readonly string[] = [
  'First, the point between the brows,',
  'where the old texts place the inner',
  'eye. One dark mark, and a face',
  'become threshold. I saw this before',
  'I saw anything else about you,',
  'and I have been crossing it ever',
  'since.',
];

export const THRESHOLD_FRONT_DESCRIPTION =
  'Fourth keepsake card front: matte charcoal cardstock with a horizontal deckled ivory paper strip bearing a graphite line drawing of brows, lowered eyes, nose, lips, and a dark bindu point between the brows.';

export const THRESHOLD_BACK_DESCRIPTION =
  'Fourth keepsake card back in white handwritten ink on black grid paper: First, the point between the brows, where the old texts place the inner eye. One dark mark, and a face become threshold. I saw this before I saw anything else about you, and I have been crossing it ever since.';
