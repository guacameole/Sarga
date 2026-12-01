export function createSeededPrng(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export const TRIKALA_SEED = 5;
export const TRIKALA_INK = '#f6f5f1';
export const TRIKALA_LETTER_SIZE = 78;
export const TRIKALA_FOLD_T = 0.506;

/**
 * Tight bounding box covering CARD [[322,712],[1362,742],[1342,1620],[306,1590]]
 * for the front folded cover face.
 */
export const TRIKALA_COVER_BOUNDS = {
  x0: 306,
  y0: 712,
  x1: 1362,
  y1: 1620,
  w: 1056,
  h: 908,
} as const;

export const TRIKALA_COVER_CARD_POLY: ReadonlyArray<readonly [number, number]> = [
  [322, 712],
  [1362, 742],
  [1342, 1620],
  [306, 1590],
];

export const TRIKALA_KRAFT_POLY: ReadonlyArray<readonly [number, number]> = [
  [460, 975],
  [505, 958],
  [560, 950],
  [625, 940],
  [680, 925],
  [715, 905],
  [738, 893],
  [765, 915],
  [800, 935],
  [850, 955],
  [900, 945],
  [955, 940],
  [1000, 937],
  [1060, 945],
  [1100, 955],
  [1140, 975],
  [1180, 990],
  [1222, 995],
  [1220, 1050],
  [1219, 1100],
  [1218, 1200],
  [1215, 1300],
  [1214, 1380],
  [1219, 1412],
  [1185, 1390],
  [1140, 1385],
  [1090, 1375],
  [1050, 1370],
  [1010, 1362],
  [960, 1355],
  [900, 1360],
  [840, 1368],
  [790, 1375],
  [745, 1372],
  [700, 1358],
  [650, 1345],
  [600, 1352],
  [550, 1348],
  [500, 1345],
  [455, 1342],
  [430, 1335],
  [435, 1280],
  [440, 1200],
  [440, 1100],
  [440, 1000],
];

/**
 * Unfolded dark-grid sheet corners (TL, TR, BR, BL) and tight bounds.
 */
export const TRIKALA_LETTER_QUAD: readonly [
  readonly [number, number],
  readonly [number, number],
  readonly [number, number],
  readonly [number, number],
] = [
  [368, 408],
  [1315, 432],
  [1283, 2018],
  [399, 1995],
];

export const TRIKALA_LETTER_BOUNDS = {
  x0: 368,
  y0: 408,
  x1: 1315,
  y1: 2018,
  w: 947,
  h: 1610,
} as const;

export type TrikalaLetterEntry = readonly [string, number, number] | null;

export const TRIKALA_LETTER_LINES: readonly TrikalaLetterEntry[] = [
  ['What lies beneath this letter', 405, 1165],
  ['is not a portrait· It is a definition', 405, 1312],
  ['the only kind I have ever trusted,', 405, 1282],
  ['of a goddess· I saw her before', 405, 1250],
  ['I knew her name· I am seeing her', 405, 1272],
  ['now· I will go on seeing her until', 405, 1252],
  ['my eyes have no more light to', 405, 1186],
  ['give· The old texts have a word', 405, 1196],
  ['for this: trikala, the three times', 405, 1240],
  ['past, present and future held in', 405, 1182],
  ['one unbroken look· In her I have', 405, 1222],
  ['never needed a second· Know before', 405, 1212],
  ['you turn each page, that she is', 405, 1156],
  ['shown as she is: unclothed, unguarded,', 405, 1282],
  ['wearing only the ten directions.', 405, 1160],
  null,
  ['Seven drawings. No ornament. No apology.', 425, 1255],
];

export const TRIKALA_ACCESSIBLE_TEXT = [
  'Trikala pamphlet.',
  ...TRIKALA_LETTER_LINES.filter(
    (entry): entry is readonly [string, number, number] => entry !== null
  ).map(([line]) => line),
].join(' ');

/**
 * Physical proportions of the folded Trikala pamphlet resting inside the
 * 10 x 10 x 3 cm (2.20 x 2.20) kraft box tray:
 * folded state is 1.46 x 1.255; unfolded opens to 1.46 x 2.48 along TRIKALA_FOLD_T.
 */
const FULL_WIDTH = 1.46;
const FULL_DEPTH = Number(
  (FULL_WIDTH * (TRIKALA_LETTER_BOUNDS.h / TRIKALA_LETTER_BOUNDS.w)).toFixed(4)
);
const UPPER_DEPTH = Number((FULL_DEPTH * TRIKALA_FOLD_T).toFixed(4));
const LOWER_DEPTH = Number((FULL_DEPTH * (1 - TRIKALA_FOLD_T)).toFixed(4));

export const TRIKALA_DIMENSIONS = {
  width: FULL_WIDTH,
  fullDepth: FULL_DEPTH,
  upperDepth: UPPER_DEPTH,
  lowerDepth: LOWER_DEPTH,
  panelThickness: 0.0055,
} as const;

export function bilinearQuadPoint(
  quad: readonly [
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
  ],
  u: number,
  t: number
): [number, number] {
  const topX = quad[0][0] + (quad[1][0] - quad[0][0]) * u;
  const topY = quad[0][1] + (quad[1][1] - quad[0][1]) * u;
  const botX = quad[3][0] + (quad[2][0] - quad[3][0]) * u;
  const botY = quad[3][1] + (quad[2][1] - quad[3][1]) * u;
  return [topX + (botX - topX) * t, topY + (botY - topY) * t];
}

export function roughenTrikalaEdge(
  pts: ReadonlyArray<readonly [number, number]>,
  amp: number,
  step: number,
  rnd: () => number
): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const n = Math.max(1, Math.round(L / step));
    const nx = -(b[1] - a[1]) / L;
    const ny = (b[0] - a[0]) / L;
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const d =
        (rnd() - 0.5) * amp + (rnd() < 0.07 ? (rnd() - 0.5) * amp * 2.5 : 0);
      out.push([a[0] + (b[0] - a[0]) * t + nx * d, a[1] + (b[1] - a[1]) * t + ny * d]);
    }
  }
  return out;
}
