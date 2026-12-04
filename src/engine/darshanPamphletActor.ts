import * as THREE from 'three';
import { clamp, damp } from '@/lib/asciiRamp';
import {
  DARSHAN_COVER_SIZE,
  DARSHAN_DIMENSIONS,
  DARSHAN_LETTER_LINES,
  DARSHAN_LETTER_SIZE,
  DARSHAN_PALETTE,
} from '@/lib/darshanPamphletData';
import type { ScrollStageState } from '@/lib/scrollTimeline';
import { computeOpeningScatterSample } from '@/lib/openingBurst';
import { createSeededPrng } from '@/lib/trikalaPamphletData';
import {
  buildCardSlabGeometry,
  installFoldedTextRevealMask,
  paintCardBumpMap,
  paintFittedHandwritingLine,
} from './pamphletFlight';

export const DARSHAN_SANCTUARY_CENTER = new THREE.Vector3(6.2, 7.8, -26.0);

/**
 * Shared sanctuary camera distance so Darshan stays in a balanced, moderate medium shot
 * with breathing room around both cover and unfolded scroll on desktop and mobile.
 */
export function computeDarshanSanctuaryDist(
  aspect: number,
  settleProgress: number
): number {
  const base =
    aspect < 0.85 ? clamp(4.3 / Math.max(aspect, 0.35), 5.2, 7.2) : 5.4;
  return base + clamp(settleProgress, 0, 1) * 1.15;
}

function sampleCatmullSegment(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  t: number
): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/**
 * Computes Darshan's deterministic world-space flight position along a 5-point
 * lift-forward-first cosmic spline: rises high clear of the kraft box walls and
 * open lid before banking across the starry sky toward its sanctuary.
 */
export function computeDarshanFlightPoint(
  journeyMix: number,
  trayWorldPos: THREE.Vector3,
  out: THREE.Vector3
): THREE.Vector3 {
  const u = clamp(journeyMix, 0, 1);
  // 5-station trajectory: inside tray -> vertical-forward clear of lid -> wide sky arc -> cruise -> sanctuary
  const ptsX = [
    trayWorldPos.x,
    trayWorldPos.x + 0.12,
    -1.1,
    2.9,
    DARSHAN_SANCTUARY_CENTER.x,
  ];
  const ptsY = [
    trayWorldPos.y,
    trayWorldPos.y + 2.65,
    4.4,
    6.4,
    DARSHAN_SANCTUARY_CENTER.y,
  ];
  const ptsZ = [
    trayWorldPos.z,
    trayWorldPos.z + 1.2,
    -4.5,
    -15.5,
    DARSHAN_SANCTUARY_CENTER.z,
  ];

  const scaled = u * 4;
  const seg = Math.min(3, Math.floor(scaled));
  const localT = scaled - seg;

  const i0 = Math.max(0, seg - 1);
  const i1 = seg;
  const i2 = Math.min(4, seg + 1);
  const i3 = Math.min(4, seg + 2);

  return out.set(
    sampleCatmullSegment(ptsX[i0], ptsX[i1], ptsX[i2], ptsX[i3], localT),
    sampleCatmullSegment(ptsY[i0], ptsY[i1], ptsY[i2], ptsY[i3], localT),
    sampleCatmullSegment(ptsZ[i0], ptsZ[i1], ptsZ[i2], ptsZ[i3], localT)
  );
}

export interface DarshanPamphletActor {
  trayRestAnchor: THREE.Group;
  sanctuaryAnchor: THREE.Group;
  group: THREE.Group;
  struggleLipAnchor: THREE.Object3D;
  setFonts: (fonts: { latin: string; deva: string; letter: string }) => void;
  update: (params: {
    dt: number;
    elapsed: number;
    stage: ScrollStageState;
    camera: THREE.PerspectiveCamera;
  }) => void;
  dispose: () => void;
}

const COVER_W = DARSHAN_COVER_SIZE.w;
const COVER_H = DARSHAN_COVER_SIZE.h;
const LETTER_W = DARSHAN_LETTER_SIZE.w;
const LETTER_H = DARSHAN_LETTER_SIZE.h;

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function buildTornKraftPolygon(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  seed: number
): Array<[number, number]> {
  const rnd = createSeededPrng(seed);
  const pts: Array<[number, number]> = [];
  const topSteps = 34;
  const sideSteps = 22;

  for (let i = 0; i <= topSteps; i++) {
    const u = i / topSteps;
    const x = x0 + (x1 - x0) * u;
    const wave = Math.sin(u * 14 + 0.6) * 8 + (rnd() - 0.5) * 14;
    pts.push([x, y0 + wave]);
  }
  for (let i = 1; i <= sideSteps; i++) {
    const u = i / sideSteps;
    const y = y0 + (y1 - y0) * u;
    const wave = (rnd() - 0.5) * 12;
    pts.push([x1 + wave, y]);
  }
  for (let i = topSteps - 1; i >= 0; i--) {
    const u = i / topSteps;
    const x = x0 + (x1 - x0) * u;
    const wave = Math.cos(u * 11 + 1.2) * 9 + (rnd() - 0.5) * 15;
    pts.push([x, y1 + wave]);
  }
  for (let i = sideSteps - 1; i >= 1; i--) {
    const u = i / sideSteps;
    const y = y0 + (y1 - y0) * u;
    const wave = (rnd() - 0.5) * 12;
    pts.push([x0 + wave, y]);
  }
  return pts;
}

function tracePoly(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<readonly [number, number]>
): void {
  ctx.beginPath();
  pts.forEach(([x, y], idx) => {
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

/**
 * Paints the sealed charcoal-black outer booklet cover holding a torn warm brown kraft
 * badge inscribed "Darshan / दर्शन" in crisp white calligraphy matching the physical artifact.
 */
function paintCoverCanvas(
  ctx: CanvasRenderingContext2D,
  fonts: { latin: string; deva: string; letter: string }
): void {
  const rnd = createSeededPrng(9217);

  ctx.clearRect(0, 0, COVER_W, COVER_H);

  // Dark matte cardstock base
  const cardGrad = ctx.createLinearGradient(0, 0, COVER_W, COVER_H);
  cardGrad.addColorStop(0, DARSHAN_PALETTE.card[0]);
  cardGrad.addColorStop(1, DARSHAN_PALETTE.card[1]);
  ctx.fillStyle = cardGrad;
  ctx.fillRect(0, 0, COVER_W, COVER_H);

  // Fine horizontal & center hairline score marks visible on black folder cover
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, COVER_H * 0.5);
  ctx.lineTo(COVER_W, COVER_H * 0.5);
  ctx.moveTo(COVER_W * 0.58, 0);
  ctx.lineTo(COVER_W * 0.58, COVER_H);
  ctx.stroke();

  // Subtle card edge rim highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, COVER_W - 3, COVER_H - 3);

  // Torn brown kraft rectangular patch
  const kx0 = Math.round(COVER_W * 0.1);
  const kx1 = Math.round(COVER_W * 0.9);
  const ky0 = Math.round(COVER_H * 0.14);
  const ky1 = Math.round(COVER_H * 0.86);
  const poly = buildTornKraftPolygon(kx0, ky0, kx1, ky1, 4401);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 5;
  const kraftGrad = ctx.createLinearGradient(kx0, ky0, kx1, ky1);
  kraftGrad.addColorStop(0, DARSHAN_PALETTE.kraft[0]);
  kraftGrad.addColorStop(1, DARSHAN_PALETTE.kraft[1]);
  ctx.fillStyle = kraftGrad;
  tracePoly(ctx, poly);
  ctx.fill();
  ctx.restore();

  // Clip inside kraft patch for organic fibers & deckled white cotton tear edge
  ctx.save();
  tracePoly(ctx, poly);
  ctx.clip();
  const kw = kx1 - kx0;
  const kh = ky1 - ky0;
  for (let i = 0; i < Math.round(kw * kh * 0.0028); i++) {
    ctx.fillStyle = `rgba(74, 58, 38, ${rnd() * 0.24})`;
    ctx.fillRect(
      kx0 + rnd() * kw,
      ky0 + rnd() * kh,
      1 + rnd() * 1.6,
      1 + rnd() * 1.6
    );
  }
  ctx.lineWidth = 1;
  for (let i = 0; i < Math.round(kw * kh * 0.00045); i++) {
    const ax = kx0 + rnd() * kw;
    const ay = ky0 + rnd() * kh;
    const len = 4 + rnd() * 9;
    const ang = rnd() * Math.PI * 2;
    ctx.strokeStyle = `rgba(232, 220, 198, ${0.14 + rnd() * 0.22})`;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + Math.cos(ang) * len, ay + Math.sin(ang) * len);
    ctx.stroke();
  }

  ctx.lineJoin = 'round';
  tracePoly(ctx, poly);
  ctx.strokeStyle = 'rgba(236, 222, 198, 0.52)';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(116, 98, 76, 0.34)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // White ink calligraphy: "Darshan" with trailing flourish + "दर्शन" below right
  ctx.save();
  ctx.fillStyle = DARSHAN_PALETTE.coverInk;
  ctx.strokeStyle = DARSHAN_PALETTE.coverInk;
  ctx.shadowColor = 'rgba(255, 255, 255, 0.32)';
  ctx.shadowBlur = 2.6;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const titleX = COVER_W * 0.49;
  const titleY = COVER_H * 0.54;
  ctx.font = `176px ${fonts.latin}`;
  ctx.fillText('Darshan', titleX, titleY);

  // Subtle trailing tail sweep rising right past 'n' like the physical card
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(COVER_W * 0.615, COVER_H * 0.532);
  ctx.quadraticCurveTo(
    COVER_W * 0.72,
    COVER_H * 0.502,
    COVER_W * 0.815,
    COVER_H * 0.456
  );
  ctx.stroke();

  // Devanagari "दर्शन" nestled cleanly below "shan"
  ctx.textAlign = 'left';
  ctx.font = `44px ${fonts.deva}`;
  ctx.fillStyle = 'rgba(251, 250, 246, 0.92)';
  ctx.fillText('दर्शन', COVER_W * 0.545, COVER_H * 0.628);
  ctx.restore();
}

/**
 * Paints the unfolded 4-panel charcoal gridded sheet holding all 34 handwritten
 * La Belle Aurore white-ink lines from the physical Darshan keepsake.
 */
function paintLetterCanvas(
  ctx: CanvasRenderingContext2D,
  letterFontFamily: string
): void {
  const rnd = createSeededPrng(9271);

  const bgGrad = ctx.createLinearGradient(0, 0, LETTER_W, LETTER_H);
  bgGrad.addColorStop(0, DARSHAN_PALETTE.letterPaper[0]);
  bgGrad.addColorStop(1, DARSHAN_PALETTE.letterPaper[1]);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, LETTER_W, LETTER_H);

  // Subtle matte paper micro-grain
  for (let i = 0; i < 4200; i++) {
    const lum = 18 + Math.floor(rnd() * 24);
    ctx.fillStyle = `rgba(${lum}, ${lum}, ${lum + 2}, 0.24)`;
    ctx.fillRect(rnd() * LETTER_W, rnd() * LETTER_H, 1.5, 1.5);
  }

  // Hand-ruled square grid across the 4 vertical accordion panels
  const cellW = LETTER_W / 15.2;
  const cellH = LETTER_H / 38.5;
  ctx.save();
  ctx.strokeStyle = DARSHAN_PALETTE.gridStroke;
  ctx.lineWidth = 1.45;
  for (let gx = 16; gx < LETTER_W - 8; gx += cellW) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx + 10, LETTER_H);
    ctx.stroke();
  }
  for (let gy = 26; gy < LETTER_H - 12; gy += cellH) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(LETTER_W, gy - 6);
    ctx.stroke();
  }

  // Three authentic inward accordion fold creases at 25%, 50%, 75%
  for (const frac of [0.25, 0.5, 0.75] as const) {
    const fy = LETTER_H * frac;
    ctx.beginPath();
    ctx.moveTo(0, fy);
    ctx.lineTo(LETTER_W, fy);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, fy + 3.5);
    ctx.lineTo(LETTER_W, fy + 3.5);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();

  // All 34 white gel-ink lines in slender La Belle Aurore
  ctx.save();
  ctx.fillStyle = DARSHAN_PALETTE.ink;
  ctx.strokeStyle = DARSHAN_PALETTE.ink;
  ctx.shadowColor = 'rgba(255, 255, 255, 0.34)';
  ctx.shadowBlur = 2.6;
  ctx.textBaseline = 'alphabetic';

  const topY = 98;
  const bottomY = LETTER_H - 64;
  const stepY = (bottomY - topY) / (DARSHAN_LETTER_LINES.length - 1);
  const fontSize = Math.round(stepY * 0.86);

  DARSHAN_LETTER_LINES.forEach((line, idx) => {
    const y = topY + idx * stepY;
    const isShort = line.length < 18;
    const xEnd = isShort ? LETTER_W * 0.44 : LETTER_W - 58;
    paintFittedHandwritingLine({
      ctx,
      text: line,
      x0: 56,
      x1: xEnd,
      y,
      size: fontSize,
      fontFamily: letterFontFamily,
      strokeWeight: 0.78,
      minScale: 0.52,
      maxScale: 1.24,
    });
  });

  ctx.restore();
}

/**
 * Tenth & final keepsake ("Darshan / दर्शन"):
 * Sealed 4-panel accordion booklet that soars from the deepest floor of the kraft box
 * into a distant cosmic starlight sanctuary (camera travelling beside it), resists two
 * strenuous pulls from the crimson satin ribbon, and is burst cleanly open in golden light
 * by the sudden descent of a radiant sacred Chakra — revealing the final 34-line Promise.
 */
export function createDarshanPamphletActor(initialFonts: {
  latin: string;
  deva: string;
  letter: string;
}): DarshanPamphletActor {
  let activeFonts = initialFonts;
  let disposed = false;

  const coverCanvas = document.createElement('canvas');
  coverCanvas.width = COVER_W;
  coverCanvas.height = COVER_H;
  const coverCtx = coverCanvas.getContext('2d');
  if (coverCtx) {
    paintCoverCanvas(coverCtx, activeFonts);
  }

  const letterCanvas = document.createElement('canvas');
  letterCanvas.width = LETTER_W;
  letterCanvas.height = LETTER_H;
  const letterCtx = letterCanvas.getContext('2d');
  if (letterCtx) {
    paintLetterCanvas(letterCtx, activeFonts.letter);
  }

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bumpCtx = bumpCanvas.getContext('2d');
  if (bumpCtx) {
    paintCardBumpMap(bumpCtx, 512, 9913);
  }

  const coverMap = new THREE.CanvasTexture(coverCanvas);
  coverMap.wrapS = THREE.ClampToEdgeWrapping;
  coverMap.wrapT = THREE.ClampToEdgeWrapping;
  coverMap.colorSpace = THREE.SRGBColorSpace;
  coverMap.anisotropy = 8;

  const letterMap = new THREE.CanvasTexture(letterCanvas);
  letterMap.wrapS = THREE.ClampToEdgeWrapping;
  letterMap.wrapT = THREE.ClampToEdgeWrapping;
  letterMap.colorSpace = THREE.SRGBColorSpace;
  letterMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  const coverMat = new THREE.MeshStandardMaterial({
    map: coverMap,
    bumpMap,
    bumpScale: 0.009,
    emissive: '#ffffff',
    emissiveMap: coverMap,
    emissiveIntensity: 0.14,
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.25,
    transparent: true,
    opacity: 1,
  });

  const letterMat = new THREE.MeshStandardMaterial({
    map: letterMap,
    bumpMap,
    bumpScale: 0.008,
    emissive: '#ffffff',
    emissiveMap: letterMap,
    emissiveIntensity: 0.18,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.22,
    transparent: true,
    opacity: 1,
  });
  const innerTextMask = installFoldedTextRevealMask(letterMat);

  const backDarkMat = new THREE.MeshStandardMaterial({
    color: '#19191b',
    bumpMap,
    bumpScale: 0.008,
    emissive: '#1d1c22',
    emissiveIntensity: 0.1,
    roughness: 0.9,
    metalness: 0.0,
    transparent: true,
    opacity: 1,
  });

  const { width, panelDepth: pH, unfoldedDepth, thickness: T } =
    DARSHAN_DIMENSIONS;

  // Panel 0 (Top quarter v in [0.75, 1]) folds +PI inward onto Panel 1
  const panel0Geo = buildCardSlabGeometry({
    width,
    thickness: T,
    zStart: -pH,
    zEnd: 0,
    yOffset: -T,
    cornerRadius: 0.003,
    roundTopCorners: true,
    roundBottomCorners: false,
    topUv: (px, pz) => [
      clamp(px / width + 0.5, 0, 1),
      clamp(0.75 + 0.25 * (-pz / pH), 0.75, 1),
    ],
    bottomUv: () => [0.5, 0.5],
  });

  // Panel 1 (Stationary anchor base: v in [0.50, 0.75])
  const panel1Geo = buildCardSlabGeometry({
    width,
    thickness: T,
    zStart: -pH * 0.5,
    zEnd: pH * 0.5,
    yOffset: -T,
    cornerRadius: 0,
    roundTopCorners: false,
    roundBottomCorners: false,
    topUv: (px, pz) => [
      clamp(px / width + 0.5, 0, 1),
      clamp(0.75 - 0.25 * ((pz + pH * 0.5) / pH), 0.5, 0.75),
    ],
    bottomUv: () => [0.5, 0.5],
  });

  // Panel 2 (Outer sealed cover panel: v in [0.25, 0.50] inside; "Darshan / दर्शन" on bottom)
  const panel2Geo = buildCardSlabGeometry({
    width,
    thickness: T,
    zStart: 0,
    zEnd: pH,
    yOffset: -T,
    cornerRadius: 0,
    roundTopCorners: false,
    roundBottomCorners: false,
    topUv: (px, pz) => [
      clamp(px / width + 0.5, 0, 1),
      clamp(0.5 - 0.25 * (pz / pH), 0.25, 0.5),
    ],
    bottomUv: (px, pz) => [
      clamp(px / width + 0.5, 0, 1),
      clamp(pz / pH, 0, 1),
    ],
  });

  // Panel 3 (Bottom quarter v in [0, 0.25]) folds -PI inward inside Panel 2
  const panel3Geo = buildCardSlabGeometry({
    width,
    thickness: T,
    zStart: 0,
    zEnd: pH,
    yOffset: -T,
    cornerRadius: 0.003,
    roundTopCorners: false,
    roundBottomCorners: true,
    topUv: (px, pz) => [
      clamp(px / width + 0.5, 0, 1),
      clamp(0.25 - 0.25 * (pz / pH), 0, 0.25),
    ],
    bottomUv: () => [0.5, 0.5],
  });

  const panel1Mesh = new THREE.Mesh(panel1Geo, [
    letterMat,
    backDarkMat,
    backDarkMat,
  ]);
  const panel0Mesh = new THREE.Mesh(panel0Geo, [
    letterMat,
    backDarkMat,
    backDarkMat,
  ]);
  const panel2Mesh = new THREE.Mesh(panel2Geo, [
    letterMat,
    coverMat,
    backDarkMat,
  ]);
  const panel3Mesh = new THREE.Mesh(panel3Geo, [
    letterMat,
    backDarkMat,
    backDarkMat,
  ]);

  [panel1Mesh, panel0Mesh, panel3Mesh, panel2Mesh].forEach((m, idx) => {
    m.castShadow = true;
    m.receiveShadow = true;
    m.renderOrder = 6 + idx;
  });

  const topFlapHinge = new THREE.Group();
  topFlapHinge.position.set(0, T * 1.15, -pH * 0.5);
  topFlapHinge.rotation.x = Math.PI;
  topFlapHinge.add(panel0Mesh);

  const lowerMidHinge = new THREE.Group();
  lowerMidHinge.position.set(0, T * 4.5, pH * 0.5);
  lowerMidHinge.rotation.x = -Math.PI;
  lowerMidHinge.add(panel2Mesh);

  // Sealing lip target on Panel 2 outer top rim where the crimson ribbon pulls & struggles
  const struggleLipAnchor = new THREE.Object3D();
  struggleLipAnchor.position.set(0.18, -T * 0.5, pH * 0.92);
  lowerMidHinge.add(struggleLipAnchor);

  const bottomTipHinge = new THREE.Group();
  bottomTipHinge.position.set(0, T * 1.15, pH);
  bottomTipHinge.rotation.x = -Math.PI;
  bottomTipHinge.add(panel3Mesh);
  lowerMidHinge.add(bottomTipHinge);

  const foldOffsetGroup = new THREE.Group();
  foldOffsetGroup.add(panel1Mesh);
  foldOffsetGroup.add(topFlapHinge);
  foldOffsetGroup.add(lowerMidHinge);

  const rootGroup = new THREE.Group();
  rootGroup.add(foldOffsetGroup);

  // Separate world-space anchor anchored to Darshan's flight center (no vertical pan drift!),
  // so the Chakra stays serenely centered in the cosmos while the scroll glides smoothly over it.
  const sanctuaryAnchor = new THREE.Group();

  // Seated cleanly at the floor of the brown kraft tray beneath Lotus (y = 0.044)
  const trayRestAnchor = new THREE.Group();
  trayRestAnchor.position.set(0.0, 0.008, 0.002);
  trayRestAnchor.quaternion.setFromEuler(new THREE.Euler(0.0, 0.012, 0.0));

  const trayWorldPos = new THREE.Vector3();
  const trayWorldQuat = new THREE.Quaternion();
  const flightPos = new THREE.Vector3();
  const camForward = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const faceCamOffset = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(Math.PI * 0.5, 0, 0)
  );
  const targetQuat = new THREE.Quaternion();
  const wobbleEuler = new THREE.Euler();
  const wobbleQuat = new THREE.Quaternion();

  let smoothTremor = 0;

  return {
    trayRestAnchor,
    sanctuaryAnchor,
    group: rootGroup,
    struggleLipAnchor,
    setFonts: (fonts) => {
      if (disposed) return;
      activeFonts = fonts;
      if (coverCtx) {
        paintCoverCanvas(coverCtx, activeFonts);
        coverMap.needsUpdate = true;
      }
      if (letterCtx) {
        paintLetterCanvas(letterCtx, activeFonts.letter);
        letterMap.needsUpdate = true;
      }
    },
    update: ({ dt, elapsed, stage, camera }) => {
      // Directly read already-smoothed stage values so camera, booklet, and Chakra move in exact frame lockstep
      const smoothJourney = stage.tenthCardJourneyProgress;
      const smoothTry = stage.tenthRibbonTryProgress;
      const smoothChakra = stage.tenthChakraProgress;
      const smoothPan = stage.tenthReadPanProgress;
      const smoothSettle = stage.tenthFinaleSettleProgress;

      // 1. Two visible ribbon tug struggles before Chakra unlocks the seal
      const pull1 =
        Math.sin(smoothstep(clamp((smoothTry - 0.12) / 0.34, 0, 1)) * Math.PI) *
        0.3;
      const pull2 =
        Math.sin(smoothstep(clamp((smoothTry - 0.46) / 0.38, 0, 1)) * Math.PI) *
        0.41;
      const struggleForce = Math.max(pull1, pull2);
      smoothTremor = damp(
        smoothTremor,
        struggleForce > 0.04 ? Math.sin(elapsed * 34.0) * 0.02 * struggleForce : 0,
        18.0,
        dt
      );
      const tryCrackAngle = (struggleForce + smoothTremor) * (1 - smoothChakra);

      // 2. Smooth sacred golden unfold synchronized with soft starburst bloom
      const openMid = smoothstep(clamp((smoothChakra - 0.36) / 0.34, 0, 1));
      const openGates = smoothstep(clamp((smoothChakra - 0.42) / 0.36, 0, 1));
      innerTextMask.setReveal(clamp((openMid - 0.04) / 0.16, 0, 1));

      lowerMidHinge.rotation.x = -Math.PI * (1 - openMid) + tryCrackAngle;
      lowerMidHinge.position.y = T * 4.5 * (1 - openMid);

      topFlapHinge.rotation.x = Math.PI * (1 - openGates);
      topFlapHinge.position.y = T * 1.15 * (1 - openGates);

      bottomTipHinge.rotation.x = -Math.PI * (1 - openGates);
      bottomTipHinge.position.y = T * 1.15 * (1 - openGates);

      foldOffsetGroup.position.z = -0.5 * pH * openMid;

      // 3. World position along the box-clearing sky spline
      trayRestAnchor.getWorldPosition(trayWorldPos);
      trayRestAnchor.getWorldQuaternion(trayWorldQuat);

      camera.getWorldDirection(camForward);
      camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

      computeDarshanFlightPoint(smoothJourney, trayWorldPos, flightPos);
      sanctuaryAnchor.position.copy(flightPos);

      const sanctuaryBaseDist = computeDarshanSanctuaryDist(
        camera.aspect,
        smoothSettle
      );
      const visH =
        2 *
        sanctuaryBaseDist *
        Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      const visW = visH * camera.aspect;

      const avgOpen = openMid * 0.45 + openGates * 0.55;
      const isPortrait = camera.aspect < 0.85;
      // Match Trikala & Devi unfolding zoom: serene moderate cover fit smoothly transitioning
      // with avgOpen into a ~46.5% read-window fit across the 4-panel scroll.
      const foldedScale = isPortrait
        ? Math.min((visW * 0.76) / width, (visH * 0.56) / pH)
        : Math.min((visW * 0.48) / width, (visH * 0.52) / pH);
      const readWindowDepth = unfoldedDepth * 0.465;
      const readWindowScale = Math.min(
        (visW * 0.88) / width,
        (visH * 0.88) / readWindowDepth
      );
      const fullFinaleScale = isPortrait
        ? Math.min((visW * 0.76) / width, (visH * 0.74) / unfoldedDepth)
        : Math.min((visW * 0.72) / width, (visH * 0.78) / unfoldedDepth);

      const readingOrFullScale = THREE.MathUtils.lerp(
        readWindowScale,
        fullFinaleScale,
        smoothSettle
      );
      const targetSanctuaryScale = THREE.MathUtils.lerp(
        foldedScale,
        readingOrFullScale,
        avgOpen
      );
      const midFlightScale = THREE.MathUtils.lerp(
        0.88,
        0.96,
        smoothstep(clamp(smoothJourney / 0.55, 0, 1))
      );
      const arriveZoomMix = smoothstep(clamp((smoothJourney - 0.58) / 0.42, 0, 1));
      const finalScale = THREE.MathUtils.lerp(
        midFlightScale,
        targetSanctuaryScale,
        arriveZoomMix
      );

      // Vertical pan across the tall unfolded scroll, matching Trikala/Devi margin above bottom hint
      const unfoldedWorldH = unfoldedDepth * finalScale;
      const maxPanShift = Math.max(0, 0.5 * unfoldedWorldH - visH * 0.42);
      const panOffsetUp =
        -maxPanShift *
        (1 - 2 * smoothPan) *
        avgOpen *
        smoothJourney *
        (1 - smoothSettle);

      const gentleFloat =
        Math.sin(elapsed * 1.15) * 0.025 * smoothJourney * (1 - avgOpen * 0.6);

      const epBowU = smoothstep(clamp(stage.epilogueCameraProgress / 0.44, 0, 1));
      const epFade = 1 - smoothstep(clamp((epBowU - 0.18) / 0.72, 0, 1));
      rootGroup.visible = epFade > 0.004;
      coverMat.opacity = epFade;
      letterMat.opacity = epFade;
      backDarkMat.opacity = epFade;
      letterMat.emissiveIntensity = 0.18 + epBowU * 0.45 * epFade;

      rootGroup.position
        .copy(flightPos)
        .addScaledVector(camUp, panOffsetUp + gentleFloat);
      rootGroup.position.z -= epBowU * 0.42;
      rootGroup.scale.setScalar(finalScale);

      // Orientation: rests flat -> banks heroically during space flight -> holds fixed world sanctuary pose during Altar Tilt-Up bow
      const orientMix = smoothstep(clamp((smoothJourney - 0.22) / 0.65, 0, 1));
      const flightBank = Math.sin(smoothJourney * Math.PI);
      const shakeRoll = -smoothTremor * 0.35;
      wobbleEuler.set(
        flightBank * -0.18 - epBowU * 0.88,
        flightBank * 0.24,
        flightBank * -0.16 + shakeRoll
      );
      wobbleQuat.setFromEuler(wobbleEuler);
      if (stage.epilogueCameraProgress > 0.001) {
        targetQuat.copy(faceCamOffset).multiply(wobbleQuat);
      } else {
        targetQuat.copy(camera.quaternion).multiply(faceCamOffset).multiply(wobbleQuat);
      }
      rootGroup.quaternion.slerpQuaternions(trayWorldQuat, targetQuat, orientMix);

      if (smoothJourney <= 0.001) {
        const scatter = computeOpeningScatterSample(
          9,
          stage,
          elapsed,
          camera.aspect
        );
        if (scatter.envelope > 0.001) {
          rootGroup.position.x += scatter.offsetX;
          rootGroup.position.y += scatter.offsetY;
          rootGroup.position.z += scatter.offsetZ;
          wobbleEuler.set(scatter.rotX, scatter.rotY, scatter.rotZ);
          wobbleQuat.setFromEuler(wobbleEuler);
          rootGroup.quaternion.multiply(wobbleQuat);
          rootGroup.scale.multiplyScalar(scatter.scaleBoost);
        }
      }
    },
    dispose: () => {
      disposed = true;
      panel0Geo.dispose();
      panel1Geo.dispose();
      panel2Geo.dispose();
      panel3Geo.dispose();
      coverMat.dispose();
      letterMat.dispose();
      backDarkMat.dispose();
      coverMap.dispose();
      letterMap.dispose();
      bumpMap.dispose();
    },
  };
}
