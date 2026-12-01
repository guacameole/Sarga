export const TWO_POINTS_COVER_SIZE = {
  w: 700,
  h: 670,
  cardX: 275,
  cardY: 570,
  paperX: 440,
  paperY: 650,
  paperW: 360,
  paperH: 495,
} as const;

export const TWO_POINTS_BACK_SIZE = {
  px: 75,
  py: 455,
  pw: 870,
  ph: 835,
} as const;

export const TWO_POINTS_DIMENSIONS = {
  width: 1.56,
  depth: Number((1.56 * (TWO_POINTS_COVER_SIZE.h / TWO_POINTS_COVER_SIZE.w)).toFixed(4)),
  thickness: 0.007,
} as const;

export const TWO_POINTS_AXIS_LINES: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [358, 292, 358, 316, 3.2], // tick under top dot
  [357, 333, 358, 346, 2.4], // tiny marks
  [358, 350, 361, 742, 3.0], // main vertical axis line
];

export const TWO_POINTS_AXIS_DOTS: ReadonlyArray<readonly [number, number]> = [
  [358, 283],
  [361, 742],
];

/**
 * Exact hatched graphite glyph shapes [svgPath, fillAlpha] in the reference 283..742 coordinate system.
 */
export const TWO_POINTS_GLYPH_SHAPES: ReadonlyArray<readonly [string, number]> = [
  ['M357,352 L360,352 L362,430 L366,452 L351,453 L356,432 Z', 0.8], // tapering spike
  ['M308,453 L352,449 L358,458 L331,463 L313,461 Z', 0.72], // top flag bar
  [
    'M332,466 C346,457 363,466 360,478 C358,486 351,488 346,490 C361,490 373,499 366,509 C360,518 346,521 337,516 C346,512 355,508 351,502 C346,496 336,496 332,490 C341,486 351,484 349,478 C346,472 338,472 332,466 Z',
    0.72,
  ], // middle "3" body
  ['M391,447 L400,457 L391,467 L382,457 Z', 0.85], // diamond bindu
  [
    'M362,487 C380,491 396,486 430,477 C413,486 403,491 392,497 C380,497 370,495 362,487 Z',
    0.72,
  ], // right pointed tail
  [
    'M385,496 C406,490 415,501 414,516 C413,546 385,565 360,580 C346,590 340,605 350,618 C358,625 368,624 377,621 C362,620 354,614 354,602 C356,588 372,578 386,564 C402,548 403,521 394,506 C390,502 386,500 385,496 Z',
    0.72,
  ], // sweeping S ribbon to bottom hook
  [
    'M291,510 C310,502 340,506 352,525 C358,534 358,540 352,546 C332,549 306,541 296,525 C293,519 291,514 291,510 Z',
    0.72,
  ], // left leaf
];

export const TWO_POINTS_POEM_LINES: readonly string[] = [
  'Two points and the line between',
  'them: the oldest geometry, and the',
  'one I have ever believed in. Before',
  'there was a body to draw or a',
  'word to say, there was this thread,',
  'pulled taut across every distance.',
  'Undressed of everything, you still',
  'wear it, and it is why I am yours.',
];

export const TWO_POINTS_FRONT_DESCRIPTION =
  'Two Points & The Line Between Them: matte charcoal card (#232323) with small cool cotton sheet (#d2dde2) and hatched graphite axis glyph.';

export const TWO_POINTS_BACK_DESCRIPTION = [
  'Back side white-ink handwriting on dark gridded paper:',
  ...TWO_POINTS_POEM_LINES,
].join(' ');
