/**
 * Geometry, narrow vertical deckle paper strip, black square grid, and 7 handwritten
 * lines for the ninth & final keepsake pamphlet ("Lotus" card), matching the user's
 * upright lotus stem drawing and near-square card photographs.
 */

export const LOTUS_CARD_SIZE = {
  w: 880,
  h: 825,
  paperX: 204,
  paperY: 32,
  paperW: 412,
  paperH: 760,
} as const;

export const LOTUS_DIMENSIONS = {
  width: 1.52,
  depth: Number((1.52 * (LOTUS_CARD_SIZE.h / LOTUS_CARD_SIZE.w)).toFixed(4)), // 1.425
  thickness: 0.007,
} as const;

export const LOTUS_PALETTE = {
  card: ['#242427', '#19191b'] as const,
  paper: ['#ece8e0', '#ddd8cf'] as const,
  letterPaper: ['#1c1c1c', '#141414'] as const,
  gridStroke: 'rgba(155, 155, 160, 0.36)',
  ink: '#f6f5f1',
} as const;

export const LOTUS_POEM_LINES: readonly string[] = [
  'One slender stem rising in a',
  'quiet frame and opening the',
  'way you do, slowly, wholly,',
  'without apology. Stripped to',
  'bare skin and soul, you are rare,',
  'sacred and everything I want',
  'to look at for the rest of my life.',
];

export const LOTUS_FRONT_DESCRIPTION =
  'Ninth keepsake card front: matte charcoal cardstock with a tall vertical deckled ivory cotton paper strip bearing a framed pencil study of a rising lotus stem and opening blossom.';

export const LOTUS_BACK_DESCRIPTION =
  'Ninth keepsake card back in white handwritten ink on black grid paper: One slender stem rising in a quiet frame and opening the way you do, slowly, wholly, without apology. Stripped to bare skin and soul, you are rare, sacred and everything I want to look at for the rest of my life.';
