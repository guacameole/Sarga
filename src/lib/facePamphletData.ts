/**
 * Geometry, vertical deckle paper contour, black square grid, and 9 handwritten
 * lines for the sixth keepsake pamphlet ("Face / Eye" card), matching the user's
 * nearly-square card photographs and close-up eye/face graphite drawing.
 */

export const FACE_CARD_SIZE = {
  w: 880,
  h: 810,
  paperX: 112,
  paperY: 44,
  paperW: 644,
  paperH: 722,
} as const;

export const FACE_DIMENSIONS = {
  width: 1.52,
  depth: Number((1.52 * (FACE_CARD_SIZE.h / FACE_CARD_SIZE.w)).toFixed(4)), // 1.3991
  thickness: 0.007,
} as const;

export const FACE_PALETTE = {
  card: ['#242427', '#19191b'] as const,
  paper: ['#ece8e0', '#ddd8cf'] as const,
  letterPaper: ['#1c1c1c', '#141414'] as const,
  gridStroke: 'rgba(155, 155, 160, 0.36)',
  ink: '#f6f5f1',
} as const;

export const FACE_POEM_LINES: readonly string[] = [
  'Now closer, close enough to',
  'feel the warmth leave your',
  'lips. Every lash, the slope of',
  'your nose, the mouth that',
  'parts a little before it says',
  'something true. I drew',
  'what I ache to kiss, and I',
  'left my wanting in every',
  'shaded line.',
];

export const FACE_FRONT_DESCRIPTION =
  'Sixth keepsake card front: matte charcoal cardstock with a tall vertical deckled ivory cotton paper sheet bearing a close-up graphite pencil drawing of an eye, brow, lashes, nose, and lips.';

export const FACE_BACK_DESCRIPTION =
  'Sixth keepsake card back in white handwritten ink on black grid paper: Now closer, close enough to feel the warmth leave your lips. Every lash, the slope of your nose, the mouth that parts a little before it says something true. I drew what I ache to kiss, and I left my wanting in every shaded line.';
