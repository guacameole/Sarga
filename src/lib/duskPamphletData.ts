/**
 * Geometry, vertical deckle paper contour, black square grid, and 8 handwritten
 * lines for the seventh keepsake pamphlet ("Dusk / Carved Form" card), matching
 * the user's near-square card photographs and upright figure graphite drawing.
 */

export const DUSK_CARD_SIZE = {
  w: 880,
  h: 825,
  paperX: 122,
  paperY: 42,
  paperW: 636,
  paperH: 740,
} as const;

export const DUSK_DIMENSIONS = {
  width: 1.52,
  depth: Number((1.52 * (DUSK_CARD_SIZE.h / DUSK_CARD_SIZE.w)).toFixed(4)), // 1.425
  thickness: 0.007,
} as const;

export const DUSK_PALETTE = {
  card: ['#242427', '#19191b'] as const,
  paper: ['#ece8e0', '#ddd8cf'] as const,
  letterPaper: ['#1c1c1c', '#141414'] as const,
  gridStroke: 'rgba(155, 155, 160, 0.36)',
  ink: '#f6f5f1',
} as const;

export const DUSK_POEM_LINES: readonly string[] = [
  'No cloth, no veil, only your',
  'breast, your narrow waist,',
  'the slow flare of your hips,',
  'lit like a temple wall at dusk.',
  'Every dip of your bare skin looks',
  'like something the gods carved',
  "and then couldn't bear to part",
  'with.',
];

export const DUSK_FRONT_DESCRIPTION =
  'Seventh keepsake card front: matte charcoal cardstock with a tall centered deckled ivory cotton sheet bearing a delicate pencil silhouette study.';

export const DUSK_BACK_DESCRIPTION =
  "Seventh keepsake card back in white handwritten ink on black grid paper: No cloth, no veil, only your breast, your narrow waist, the slow flare of your hips, lit like a temple wall at dusk. Every dip of your bare skin looks like something the gods carved and then couldn't bear to part with.";
