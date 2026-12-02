import * as THREE from 'three';
import { clamp, damp } from '@/lib/asciiRamp';
import {
  TRIKALA_COVER_BOUNDS,
  TRIKALA_COVER_CARD_POLY,
  TRIKALA_DIMENSIONS,
  TRIKALA_FOLD_T,
  TRIKALA_INK,
  TRIKALA_KRAFT_POLY,
  TRIKALA_LETTER_BOUNDS,
  TRIKALA_LETTER_LINES,
  TRIKALA_LETTER_QUAD,
  TRIKALA_LETTER_SIZE,
  TRIKALA_SEED,
  bilinearQuadPoint,
  createSeededPrng,
  roughenTrikalaEdge,
} from '@/lib/trikalaPamphletData';
import type { ScrollStageState } from '@/lib/scrollTimeline';
import {
  computeConstellationOpacity,
  CONSTELLATION_SLOTS,
} from '@/lib/constellationTour';
import { buildCardSlabGeometry, createPamphletFlightRig } from './pamphletFlight';

export interface TrikalaFonts {
  letter: string;
  latin: string;
  deva: string;
}

export interface TrikalaPamphletActor {
  trayRestAnchor: THREE.Group;
  group: THREE.Group;
  lipAnchor: THREE.Object3D;
  creaseAnchor: THREE.Object3D;
  setFonts: (fonts: TrikalaFonts) => void;
  update: (params: {
    dt: number;
    elapsed: number;
    stage: ScrollStageState;
    camera: THREE.PerspectiveCamera;
  }) => void;
  dispose: () => void;
}

const COVER_SCALE = 2;
const COVER_W = TRIKALA_COVER_BOUNDS.w * COVER_SCALE;
const COVER_H = TRIKALA_COVER_BOUNDS.h * COVER_SCALE;

const LETTER_SCALE = 1.6;
const LETTER_W = Math.round(TRIKALA_LETTER_BOUNDS.w * LETTER_SCALE);
const LETTER_H = Math.round(TRIKALA_LETTER_BOUNDS.h * LETTER_SCALE);

function tracePolygon(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<readonly [number, number]>
): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function roundPoly(
  ctx: CanvasRenderingContext2D,
  p: ReadonlyArray<readonly [number, number]>,
  r: number
): void {
  const m = (a: readonly [number, number], b: readonly [number, number]): [number, number] => [
    (a[0] + b[0]) * 0.5,
    (a[1] + b[1]) * 0.5,
  ];
  const s = m(p[p.length - 1], p[0]);
  ctx.beginPath();
  ctx.moveTo(s[0], s[1]);
  for (let i = 0; i < p.length; i++) {
    const e = m(p[i], p[(i + 1) % p.length]);
    ctx.arcTo(p[i][0], p[i][1], e[0], e[1], r);
  }
  ctx.closePath();
}

function paintGrain(
  ctx: CanvasRenderingContext2D,
  rnd: () => number,
  x0: number,
  y0: number,
  w: number,
  h: number,
  n: number,
  dark: number,
  light: number
): void {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle =
      rnd() < 0.5
        ? `rgba(0,0,0,${rnd() * dark})`
        : `rgba(255,255,255,${rnd() * light})`;
    ctx.fillRect(x0 + rnd() * w, y0 + rnd() * h, 1.5, 1.5);
  }
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x0: number,
  x1: number,
  y: number,
  size: number,
  fontFamily: string,
  boldWidth?: number,
  minScale = 0.5
): void {
  ctx.font = `${size}px ${fontFamily}`;
  const measured = ctx.measureText(text).width || 1;
  const scaleX = Math.min(1.4, Math.max(minScale, (x1 - x0) / measured));
  ctx.save();
  ctx.translate(x0, y);
  ctx.scale(scaleX, 1);
  ctx.fillText(text, 0, 0);
  if (boldWidth) {
    ctx.lineWidth = boldWidth;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.strokeText(text, 0, 0);
  }
  ctx.restore();
}

/**
 * Paints Face 1 (folded front cover): black cardstock mount, glued torn kraft strip
 * with paper fibers/fringe, hairline swoosh, and "Trikala / त्रिकाला" in white gel ink.
 */
function paintCoverCanvas(
  ctx: CanvasRenderingContext2D,
  fonts: TrikalaFonts
): void {
  const rnd = createSeededPrng(TRIKALA_SEED);

  ctx.save();
  ctx.fillStyle = '#1b1b1d';
  ctx.fillRect(0, 0, COVER_W, COVER_H);

  ctx.scale(COVER_SCALE, COVER_SCALE);
  ctx.translate(-TRIKALA_COVER_BOUNDS.x0, -TRIKALA_COVER_BOUNDS.y0);

  const g = ctx.createLinearGradient(0, 712, 0, 1620);
  g.addColorStop(0, '#242427');
  g.addColorStop(1, '#19191b');
  ctx.fillStyle = g;
  roundPoly(ctx, TRIKALA_COVER_CARD_POLY, 4);
  ctx.fill();

  ctx.save();
  roundPoly(ctx, TRIKALA_COVER_CARD_POLY, 4);
  ctx.clip();
  paintGrain(ctx, rnd, 295, 700, 1080, 935, 8000, 0.28, 0.05);
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(TRIKALA_COVER_CARD_POLY[3][0], TRIKALA_COVER_CARD_POLY[3][1]);
  ctx.lineTo(TRIKALA_COVER_CARD_POLY[2][0], TRIKALA_COVER_CARD_POLY[2][1]);
  ctx.strokeStyle = '#0b0b0c';
  ctx.lineWidth = 4;
  ctx.stroke();

  const kraftEdge = roughenTrikalaEdge(TRIKALA_KRAFT_POLY, 3.6, 3, rnd);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = 3;
  const kg = ctx.createLinearGradient(440, 940, 1220, 1400);
  kg.addColorStop(0, '#aa987f');
  kg.addColorStop(1, '#9d8b75');
  ctx.fillStyle = kg;
  tracePolygon(ctx, kraftEdge);
  ctx.fill();
  ctx.restore();

  ctx.save();
  tracePolygon(ctx, kraftEdge);
  ctx.clip();
  for (let i = 0; i < 6000; i++) {
    ctx.fillStyle = `rgba(72,54,38,${rnd() * 0.35})`;
    ctx.fillRect(
      430 + rnd() * 800,
      890 + rnd() * 530,
      1 + rnd() * 1.5,
      1 + rnd() * 1.5
    );
  }
  ctx.lineWidth = 1;
  for (let i = 0; i < 450; i++) {
    const ax = 430 + rnd() * 800;
    const ay = 890 + rnd() * 530;
    const len = 3 + rnd() * 7;
    const theta = rnd() * 6.28;
    ctx.strokeStyle = `rgba(214,199,176,${0.15 + rnd() * 0.3})`;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + Math.cos(theta) * len, ay + Math.sin(theta) * len);
    ctx.stroke();
  }
  ctx.lineJoin = 'round';
  tracePolygon(ctx, kraftEdge);
  ctx.strokeStyle = 'rgba(218,204,182,0.55)';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(238,228,208,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1212, 1000);
  ctx.lineTo(1212, 1400);
  ctx.strokeStyle = 'rgba(255,255,255,0.13)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = TRIKALA_INK;
  ctx.shadowColor = 'rgba(255,255,255,0.3)';
  ctx.shadowBlur = 1.5;
  drawFittedText(ctx, 'Trikala', 565, 905, 1170, 150, fonts.latin, 0.6);

  ctx.beginPath();
  ctx.moveTo(862, 1150);
  ctx.bezierCurveTo(925, 1148, 992, 1118, 1052, 1097);
  ctx.strokeStyle = TRIKALA_INK;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  drawFittedText(ctx, 'त्रिकाला', 815, 1010, 1250, 58, fonts.deva, 1.2);
  ctx.restore();
}

/**
 * Paints Face 2 (unfolded inside sheet): dark suede-textured grid paper folded along TRIKALA_FOLD_T
 * with all 17 lines of the Trikala letter rendered in glowing white gel ink.
 */
function paintLetterCanvas(
  ctx: CanvasRenderingContext2D,
  fonts: TrikalaFonts
): void {
  const rnd = createSeededPrng(TRIKALA_SEED + 101);

  ctx.save();
  ctx.fillStyle = '#18181a';
  ctx.fillRect(0, 0, LETTER_W, LETTER_H);

  ctx.scale(LETTER_SCALE, LETTER_SCALE);
  ctx.translate(-TRIKALA_LETTER_BOUNDS.x0, -TRIKALA_LETTER_BOUNDS.y0);

  const edge = roughenTrikalaEdge(TRIKALA_LETTER_QUAD, 1.6, 4, rnd);
  const bg = ctx.createLinearGradient(0, 408, 0, 2018);
  bg.addColorStop(0, '#1c1c1c');
  bg.addColorStop(1, '#141414');
  ctx.fillStyle = bg;
  tracePolygon(ctx, edge);
  ctx.fill();

  ctx.save();
  tracePolygon(ctx, edge);
  ctx.clip();
  paintGrain(ctx, rnd, 350, 395, 985, 1640, 14000, 0.25, 0.07);

  const gl = ctx.createRadialGradient(700, 1400, 0, 700, 1400, 420);
  gl.addColorStop(0, 'rgba(255,255,255,0.06)');
  gl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(350, 900, 985, 1135);

  ctx.strokeStyle = 'rgba(150,150,150,0.38)';
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 10; k++) {
    const u = 0.1 + 0.0905 * k;
    const a = bilinearQuadPoint(TRIKALA_LETTER_QUAD, u, 0);
    const b = bilinearQuadPoint(TRIKALA_LETTER_QUAD, u, 1);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  for (let y = 468; y < 2030; y += 82) {
    const t = (y - 420) / 1590;
    const a = bilinearQuadPoint(TRIKALA_LETTER_QUAD, 0, t);
    const b = bilinearQuadPoint(TRIKALA_LETTER_QUAD, 1, t);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }

  const foldLeft = bilinearQuadPoint(TRIKALA_LETTER_QUAD, 0, TRIKALA_FOLD_T);
  const foldRight = bilinearQuadPoint(TRIKALA_LETTER_QUAD, 1, TRIKALA_FOLD_T);
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  tracePolygon(ctx, [
    foldLeft,
    foldRight,
    TRIKALA_LETTER_QUAD[2],
    TRIKALA_LETTER_QUAD[3],
  ]);
  ctx.fill();

  const fg = ctx.createLinearGradient(0, foldLeft[1], 0, foldLeft[1] + 70);
  fg.addColorStop(0, 'rgba(255,255,255,0.11)');
  fg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fg;
  tracePolygon(ctx, [
    foldLeft,
    foldRight,
    [foldRight[0], foldRight[1] + 70],
    [foldLeft[0], foldLeft[1] + 70],
  ]);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(foldLeft[0], foldLeft[1]);
  ctx.lineTo(foldRight[0], foldRight[1]);
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(foldLeft[0], foldLeft[1] + 3);
  ctx.lineTo(foldRight[0], foldRight[1] + 3);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  tracePolygon(ctx, edge);
  ctx.strokeStyle = 'rgba(120,120,120,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = TRIKALA_INK;
  ctx.shadowColor = 'rgba(255,255,255,0.35)';
  ctx.shadowBlur = 2.5;
  TRIKALA_LETTER_LINES.forEach((line, i) => {
    if (!line) return;
    const clampedRight = Math.min(line[2], 1265);
    drawFittedText(
      ctx,
      line[0],
      line[1],
      clampedRight,
      528 + 82 * i,
      TRIKALA_LETTER_SIZE,
      fonts.letter,
      1.1,
      0.45
    );
  });

  ctx.restore();
}

function paintPaperBumpMap(ctx: CanvasRenderingContext2D, size: number): void {
  const rand = createSeededPrng(99123);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.55 + rand() * 1.3;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(220,220,220,0.22)' : 'rgba(50,50,50,0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * First opening pamphlet: Trikala Pamphlet.
 * True two-panel hinged folder:
 * - Folded face: matte black cardstock + glued torn kraft paper with "Trikala / त्रिकाला" in white gel ink.
 * - Unfolded face: suede-dark grid letter sheet hinged open 180 deg around FOLD_T = 0.506 revealing all 17 lines.
 */
export function createTrikalaPamphletActor(
  initialFonts: TrikalaFonts
): TrikalaPamphletActor {
  let activeFonts = { ...initialFonts };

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
    paintLetterCanvas(letterCtx, activeFonts);
  }

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bumpCtx = bumpCanvas.getContext('2d');
  if (bumpCtx) {
    paintPaperBumpMap(bumpCtx, 512);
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
    bumpScale: 0.011,
    emissive: '#ffffff',
    emissiveMap: coverMap,
    emissiveIntensity: 0.04,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });

  const letterMat = new THREE.MeshStandardMaterial({
    map: letterMap,
    bumpMap,
    bumpScale: 0.01,
    emissive: '#ffffff',
    emissiveMap: letterMap,
    emissiveIntensity: 0.04,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });

  const edgeAndBackMat = new THREE.MeshStandardMaterial({
    color: '#171719',
    bumpMap,
    bumpScale: 0.008,
    emissive: '#171719',
    emissiveIntensity: 0.04,
    roughness: 0.92,
    metalness: 0.0,
  });

  const { width, fullDepth, upperDepth, lowerDepth, panelThickness } =
    TRIKALA_DIMENSIONS;

  const lowerGeo = buildCardSlabGeometry({
    width,
    thickness: panelThickness,
    zStart: 0,
    zEnd: lowerDepth,
    roundTopCorners: false,
    roundBottomCorners: true,
    topUv: (px, pz) => [
      clamp(px / width + 0.5, 0, 1),
      clamp((1 - pz / lowerDepth) * (1 - TRIKALA_FOLD_T), 0, 1),
    ],
    bottomUv: (px, pz) => [
      clamp(px / width + 0.5, 0, 1),
      clamp(1 - pz / lowerDepth, 0, 1),
    ],
  });

  const upperGeo = buildCardSlabGeometry({
    width,
    thickness: panelThickness,
    zStart: -upperDepth,
    zEnd: 0,
    roundTopCorners: true,
    roundBottomCorners: false,
    topUv: (px, pz) => [
      clamp(px / width + 0.5, 0, 1),
      clamp(1 - TRIKALA_FOLD_T + (-pz / upperDepth) * TRIKALA_FOLD_T, 0, 1),
    ],
    bottomUv: (px, pz) => [
      clamp(px / width + 0.5, 0, 1),
      clamp(1 + pz / upperDepth, 0, 1),
    ],
  });

  const lowerMesh = new THREE.Mesh(lowerGeo, [
    letterMat,
    edgeAndBackMat,
    edgeAndBackMat,
  ]);
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  lowerMesh.renderOrder = 13;

  const upperMesh = new THREE.Mesh(upperGeo, [
    letterMat,
    coverMat,
    edgeAndBackMat,
  ]);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  upperMesh.renderOrder = 13;

  const upperPivot = new THREE.Group();
  upperPivot.add(upperMesh);

  // World anchors tracked by the unfolding crimson ribbon:
  // lipAnchor sits at the swinging outer edge center; creaseAnchor sits on the fold line.
  const lipAnchor = new THREE.Object3D();
  lipAnchor.position.set(0, 0, -upperDepth);
  upperPivot.add(lipAnchor);

  const creaseAnchor = new THREE.Object3D();
  creaseAnchor.position.set(0, 0, 0);

  const foldOffsetGroup = new THREE.Group();
  foldOffsetGroup.add(lowerMesh);
  foldOffsetGroup.add(upperPivot);
  foldOffsetGroup.add(creaseAnchor);

  const rootGroup = new THREE.Group();
  rootGroup.add(foldOffsetGroup);

  const trayRestAnchor = new THREE.Group();
  trayRestAnchor.position.set(0.0, 0.153, 0.01);
  trayRestAnchor.quaternion.setFromEuler(new THREE.Euler(0.0, -0.055, 0.0));

  const flightRig = createPamphletFlightRig({
    width,
    foldedDepth: upperDepth,
    unfoldedDepth: fullDepth,
    readWindowDepth: 1.18,
    constellationSlot: CONSTELLATION_SLOTS.trikala,
    burstIndex: 0,
  });

  let smoothUnfold = 0;

  return {
    trayRestAnchor,
    group: rootGroup,
    lipAnchor,
    creaseAnchor,
    setFonts: (fonts: TrikalaFonts) => {
      activeFonts = { ...fonts };
      if (coverCtx) {
        paintCoverCanvas(coverCtx, activeFonts);
        coverMap.needsUpdate = true;
      }
      if (letterCtx) {
        paintLetterCanvas(letterCtx, activeFonts);
        letterMap.needsUpdate = true;
      }
    },
    update: ({ dt, elapsed, stage, camera }) => {
      smoothUnfold = damp(smoothUnfold, stage.pamphletUnfoldProgress, 7.5, dt);
      const unfoldMix = clamp(smoothUnfold, 0, 1);

      const foldAngle = (1 - unfoldMix) * Math.PI;
      upperPivot.rotation.x = foldAngle;
      upperPivot.position.y =
        Math.sin(foldAngle * 0.5) * 0.0025 + (1 - unfoldMix) * 0.0018;

      const foldedMid = upperDepth * 0.5;
      const unfoldedMid = (lowerDepth - upperDepth) * 0.5;
      foldOffsetGroup.position.z = -THREE.MathUtils.lerp(
        foldedMid,
        unfoldedMid,
        unfoldMix
      );

      flightRig.updateTransform({
        object: rootGroup,
        materials: [coverMat, letterMat, edgeAndBackMat],
        trayRestAnchor,
        camera,
        liftProgress: stage.pamphletLiftProgress,
        unfoldProgress: unfoldMix,
        readPanProgress: stage.pamphletReadPanProgress,
        flyOffProgress: stage.pamphletFlyOffProgress,
        elapsed,
        fadeOpacity: computeConstellationOpacity(stage.tenthCardJourneyProgress),
        stage,
      });
    },
    dispose: () => {
      flightRig.dispose();
      lowerGeo.dispose();
      upperGeo.dispose();
      coverMat.dispose();
      letterMat.dispose();
      edgeAndBackMat.dispose();
      coverMap.dispose();
      letterMap.dispose();
      bumpMap.dispose();
    },
  };
}
