/**
 * Dimensions, accordion letter copy, palette, and accessibility metadata
 * for the tenth and crowning keepsake pamphlet ("Darshan / दर्शन").
 */

export const DARSHAN_DIMENSIONS = {
  width: 1.44,
  panelDepth: 0.94,
  unfoldedDepth: 3.76,
  thickness: 0.0055,
} as const;

export const DARSHAN_COVER_SIZE = {
  w: 1152,
  h: 752,
} as const;

export const DARSHAN_LETTER_SIZE = {
  w: 960,
  h: 2508,
} as const;

export const DARSHAN_PALETTE = {
  card: ['#242427', '#17171a'] as const,
  kraft: ['#c3b094', '#a79579'] as const,
  letterPaper: ['#1c1c1e', '#131315'] as const,
  gridStroke: 'rgba(156, 158, 164, 0.34)',
  ink: '#f6f5f1',
  coverInk: '#fbfaf6',
} as const;

export const DARSHAN_COVER_DESCRIPTION =
  'Tenth and final keepsake pamphlet cover: charcoal-black cardstock with a torn natural kraft square strip signed Darshan / दर्शन in white ink.';

export const DARSHAN_LETTER_DESCRIPTION =
  'Tenth and final four-panel accordion keepsake letter illuminated by the golden Chakra: My love, You dress the way the sky does: in whatever pleases you, answerable to no one... The old texts speak of (darshan): when you look upon the divine, the divine looks back, and it is the goddess who decides who is granted the sight... Always yours, not as a claim, but as a Promise.';

export const DARSHAN_LETTER_LINES: readonly string[] = [
  'My love,',
  'You dress the way the sky does:',
  'in whatever pleases you, answerable',
  'to no one. That is your right,',
  'and I will never ask you to give',
  'up an inch of it. But I owe you',
  'honesty. There are eyes in this world',
  'that do not know how to look.',
  'They see a body and forget the',
  'person living inside it, and',
  'sometimes my chest tightens and',
  'my hands want to stand between',
  'you and them. I tell you this',
  'so you never wonder why I go',
  'quiet in a crowded room.',
  'I am not asking you to cover',
  'yourself, shrink, or change. Their',
  'poor seeing belongs to them. If I',
  'stand close to you, it is a shield,',
  'never a fence. The old texts speak',
  'of (darshan): when you look upon',
  'the divine, the divine looks back,',
  'and it is the goddess who decides who',
  'is granted the sight. That is how I',
  'understand what you have given',
  'me. The way I have been allowed to',
  'see you, in these pages and in the',
  'quiet, is a gift only you could give.',
  'It is not owned, and it is not owed.',
  'I carry it carefully. So wear what',
  'you want. Walk wherever you want.',
  'I will be the one beside you. Still looking',
  'at you. Always yours, not as a claim,',
  'but as a Promise.',
];
