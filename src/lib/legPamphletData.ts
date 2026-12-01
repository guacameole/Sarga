/**
 * Geometry, landscape deckle paper contour, black square grid, and 9 handwritten
 * lines for the eighth keepsake pamphlet ("Leg / Oldest Gesture" card), matching
 * the user's near-square card photographs and resting crossed-legs drawing.
 */

export const LEG_CARD_SIZE = {
  w: 880,
  h: 825,
  paperX: 46,
  paperY: 94,
  paperW: 788,
  paperH: 638,
} as const;

export const LEG_DIMENSIONS = {
  width: 1.52,
  depth: Number((1.52 * (LEG_CARD_SIZE.h / LEG_CARD_SIZE.w)).toFixed(4)), // 1.425
  thickness: 0.007,
} as const;

export const LEG_PALETTE = {
  card: ['#242427', '#19191b'] as const,
  paper: ['#ece8e0', '#ddd8cf'] as const,
  letterPaper: ['#1c1c1c', '#141414'] as const,
  gridStroke: 'rgba(155, 155, 160, 0.36)',
  ink: '#f6f5f1',
} as const;

export const LEG_POEM_LINES: readonly string[] = [
  'The long bare line of your thigh,',
  'the bend of your knee, the arch',
  'of your foot held in the air. This',
  'is the oldest gesture: a body',
  'deciding to move and the world',
  'agreeing to make room. You',
  'unfold without asking permission,',
  'and I forget what the rest of',
  'the earth was for.',
];

export const LEG_FRONT_DESCRIPTION =
  'Eighth keepsake card front: matte charcoal cardstock with a horizontal deckled ivory cotton paper sheet bearing a delicate pencil drawing of crossed legs and an arched foot.';

export const LEG_BACK_DESCRIPTION =
  'Eighth keepsake card back in white handwritten ink on black grid paper: The long bare line of your thigh, the bend of your knee, the arch of your foot held in the air. This is the oldest gesture: a body deciding to move and the world agreeing to make room. You unfold without asking permission, and I forget what the rest of the earth was for.';
