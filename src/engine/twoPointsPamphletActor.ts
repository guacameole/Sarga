import * as THREE from 'three';
import { clamp, damp } from '@/lib/asciiRamp';
import { createSeededPrng } from '@/lib/trikalaPamphletData';
import {
  TWO_POINTS_AXIS_DOTS,
  TWO_POINTS_AXIS_LINES,
  TWO_POINTS_BACK_SIZE,
  TWO_POINTS_COVER_SIZE,
  TWO_POINTS_DIMENSIONS,
  TWO_POINTS_GLYPH_SHAPES,
  TWO_POINTS_POEM_LINES,
} from '@/lib/twoPointsPamphletData';
import type { ScrollStageState } from '@/lib/scrollTimeline';
import {
  computeConstellationOpacity,
  CONSTELLATION_SLOTS,
} from '@/lib/constellationTour';
import {
  buildCardSlabGeometry,
  createPamphletFlightRig,
  extractGraphiteDrawingCanvas,
  paintCardBumpMap,
  paintExtractedDrawingCentered,
  type ExtractedGraphiteDrawing,
} from './pamphletFlight';

export interface TwoPointsPamphletActor {
  trayRestAnchor: THREE.Group;
  group: THREE.Group;
  turnAnchor: THREE.Object3D;
  turnDir: 1 | -1;
  entryXFrac: number;
  entryYFrac: number;
  exitXFrac: number;
  exitYFrac: number;
  setPoemFont: (fontFamily: string) => void;
  update: (params: {
    dt: number;
    elapsed: number;
    stage: ScrollStageState;
    camera: THREE.PerspectiveCamera;
  }) => void;
  dispose: () => void;
}

const FRONT_SCALE = 2;
const FRONT_W = TWO_POINTS_COVER_SIZE.w * FRONT_SCALE; // 1400
const FRONT_H = TWO_POINTS_COVER_SIZE.h * FRONT_SCALE; // 1340

const BACK_SCALE = 2;
const BACK_W = TWO_POINTS_BACK_SIZE.pw * BACK_SCALE; // 1740
const BACK_H = TWO_POINTS_BACK_SIZE.ph * BACK_SCALE; // 1670

const LEAD_RGB = 'rgba(105,105,112,';

/**
 * Exact Image 1 recreation from user reference with clean smooth Trikala black card (#242427 -> #19191b):
 * smooth matte black cardstock + clean ivory sheet (360x495) with rough torn bottom
 * + user-uploaded graphite Om & two-points drawing composited cleanly onto cotton paper.
 */
function paintFrontCanvas(
  ctx: CanvasRenderingContext2D,
  extractedDrawing: ExtractedGraphiteDrawing | null = null
): void {
  const { cardX, cardY, w, h, paperX, paperY, paperW, paperH } =
    TWO_POINTS_COVER_SIZE;

  ctx.save();
  ctx.scale(FRONT_SCALE, FRONT_SCALE);
  ctx.translate(-cardX, -cardY);

  // Smooth clean black card matching Trikala matte cardstock (#242427 -> #19191b)
  const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + h);
  cardGrad.addColorStop(0, '#242427');
  cardGrad.addColorStop(1, '#19191b');
  ctx.fillStyle = cardGrad;
  ctx.fillRect(cardX, cardY, w, h);

  // Small mounted cotton sheet (clean smooth warm paper harmonizing with Trikala, rough torn bottom)
  ctx.save();
  ctx.shadowColor = '#0008';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#e6e2da';
  ctx.fillRect(paperX, paperY, paperW, paperH);
  ctx.restore();

  const pg = ctx.createLinearGradient(
    paperX,
    paperY,
    paperX + paperW,
    paperY + paperH
  );
  pg.addColorStop(0, '#ece8e0');
  pg.addColorStop(1, '#ddd8cf');
  ctx.fillStyle = pg;
  ctx.fillRect(paperX, paperY, paperW, paperH);

  // Rough torn bottom edge revealing clean black card beneath
  const tornRng = createSeededPrng(9);
  ctx.fillStyle = '#19191b';
  for (let x = paperX; x < paperX + paperW; x += 3) {
    ctx.fillRect(x, 1140 + tornRng() * 5, 3, 12);
  }

  if (extractedDrawing) {
    paintExtractedDrawingCentered(ctx, extractedDrawing, {
      x: paperX + 36,
      y: paperY + 26,
      w: paperW - 72,
      h: paperH - 62,
    });
    ctx.restore();
    return;
  }

  // Immediate vector fallback until the hand-drawn graphite image finishes decoding
  ctx.save();
  ctx.translate(636, 712);
  ctx.rotate(0.068);
  ctx.scale(0.9, 0.9);
  ctx.translate(-358, -283);

  const inkShape = (d: string, alpha: number) => {
    const p = new Path2D(d);
    ctx.fillStyle = `${LEAD_RGB}${alpha})`;
    ctx.fill(p);

    ctx.save();
    ctx.clip(p);
    ctx.strokeStyle = `${LEAD_RGB}0.5)`;
    ctx.lineWidth = 1.7;
    const rr = createSeededPrng(4);
    for (let i = -300; i < 500; i += 3.3) {
      ctx.beginPath();
      ctx.moveTo(200 + i, 380 + rr() * 2);
      ctx.lineTo(200 + i + 120, 660);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = `${LEAD_RGB}0.8)`;
    ctx.lineWidth = 1.3;
    ctx.lineJoin = 'round';
    ctx.stroke(p);
  };

  // Thin vertical axis line & tick marks
  ctx.strokeStyle = `${LEAD_RGB}0.85)`;
  ctx.lineCap = 'round';
  for (const [x1, y1, x2, y2, lineW] of TWO_POINTS_AXIS_LINES) {
    ctx.lineWidth = lineW;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Tapering spike + hatched Om body parts + diamond + S-ribbon + leaf
  for (const [pathStr, alpha] of TWO_POINTS_GLYPH_SHAPES) {
    inkShape(pathStr, alpha);
  }

  // Top & bottom axis dots
  ctx.fillStyle = `${LEAD_RGB}0.9)`;
  for (const [dx, dy] of TWO_POINTS_AXIS_DOTS) {
    ctx.beginPath();
    ctx.arc(dx, dy, 5.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

/**
 * Exact Image 2 recreation from user reference:
 * #161616 dark paper (870x835) + pencil grid (x: 155+i*88, y: 505+i*88.5)
 * + 8 white-ink poem lines aligned directly to paper grid in the first pamphlet's font.
 */
function paintBackCanvas(
  ctx: CanvasRenderingContext2D,
  poemFontFamily: string
): void {
  const { px, py, pw, ph } = TWO_POINTS_BACK_SIZE;

  ctx.save();
  ctx.scale(BACK_SCALE, BACK_SCALE);
  ctx.translate(-px, -py);

  // Clean smooth black paper matching Trikala grid paper (#1c1c1c -> #141414)
  const bgGrad = ctx.createLinearGradient(px, py, px, py + ph);
  bgGrad.addColorStop(0, '#1c1c1c');
  bgGrad.addColorStop(1, '#141414');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(px, py, pw, ph);

  // Pencil grid matching Trikala grid subtlety
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();
  ctx.strokeStyle = 'rgba(150,150,150,0.38)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 10; i++) {
    const gx = 155 + i * 88;
    ctx.beginPath();
    ctx.moveTo(gx, py);
    ctx.lineTo(gx, py + ph);
    ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const gy = 505 + i * 88.5;
    ctx.beginPath();
    ctx.moveTo(px, gy);
    ctx.lineTo(px + pw, gy);
    ctx.stroke();
  }
  ctx.restore();

  // White-ink handwriting using Trikala ink (#f6f5f1) & cursive font, aligned strictly on grid rows
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();
  ctx.fillStyle = '#f6f5f1';
  ctx.strokeStyle = '#f6f5f1';
  ctx.shadowColor = 'rgba(255,255,255,0.35)';
  ctx.shadowBlur = 2.5;
  ctx.textBaseline = 'alphabetic';

  const size = 66;
  ctx.font = `${size}px ${poemFontFamily}`;

  TWO_POINTS_POEM_LINES.forEach((line, i) => {
    const target = (i === 7 ? 865 : 855) - 10;
    const measuredW = ctx.measureText(line).width || 1;
    const scaleX = clamp(target / measuredW, 0.52, 1.25);
    ctx.save();
    ctx.translate(88, 597 + i * 89.5);
    ctx.rotate(-0.004 * i + 0.006);
    ctx.scale(scaleX, 1);
    ctx.lineWidth = 0.72;
    ctx.fillText(line, 0, 0);
    ctx.strokeText(line, 0, 0);
    ctx.restore();
  });

  ctx.restore();
  ctx.restore();
}

/**
 * Second keepsake pamphlet nested underneath Trikala inside the kraft box:
 * Crimson satin ribbon enters from a randomized corner, clasps the card's outer edge,
 * physically rotates the pamphlet 180 degrees to reveal the gridded white-ink poem,
 * and glides offscreen.
 */
export function createTwoPointsPamphletActor(
  initialPoemFont: string,
  randSeed: number = Math.random()
): TwoPointsPamphletActor {
  let activePoemFont = initialPoemFont;
  const rng = createSeededPrng(
    Math.floor(clamp(randSeed, 0, 0.9999) * 900000) + 137
  );
  const turnDir: 1 | -1 = rng() < 0.5 ? 1 : -1;
  const signY = rng() < 0.5 ? 1 : -1;
  const entryXFrac = turnDir * (0.74 + rng() * 0.24);
  const entryYFrac = signY * (0.38 + rng() * 0.36);
  const exitXFrac = -turnDir * (0.76 + rng() * 0.24);
  const exitYFrac = -signY * (0.38 + rng() * 0.36);

  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = FRONT_W;
  frontCanvas.height = FRONT_H;
  const frontCtx = frontCanvas.getContext('2d');
  if (frontCtx) {
    paintFrontCanvas(frontCtx);
  }

  const backCanvas = document.createElement('canvas');
  backCanvas.width = BACK_W;
  backCanvas.height = BACK_H;
  const backCtx = backCanvas.getContext('2d');
  if (backCtx) {
    paintBackCanvas(backCtx, activePoemFont);
  }

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bumpCtx = bumpCanvas.getContext('2d');
  if (bumpCtx) {
    paintCardBumpMap(bumpCtx, 512);
  }

  const frontMap = new THREE.CanvasTexture(frontCanvas);
  frontMap.wrapS = THREE.ClampToEdgeWrapping;
  frontMap.wrapT = THREE.ClampToEdgeWrapping;
  frontMap.colorSpace = THREE.SRGBColorSpace;
  frontMap.anisotropy = 8;

  let disposed = false;
  if (typeof Image !== 'undefined') {
    const drawingImg = new Image();
    drawingImg.onload = () => {
      if (disposed || !frontCtx) return;
      const extracted = extractGraphiteDrawingCanvas(drawingImg);
      if (!extracted) return;
      paintFrontCanvas(frontCtx, extracted);
      frontMap.needsUpdate = true;
    };
    drawingImg.src = '/images/two-points-drawing.jpg';
  }

  const backMap = new THREE.CanvasTexture(backCanvas);
  backMap.wrapS = THREE.ClampToEdgeWrapping;
  backMap.wrapT = THREE.ClampToEdgeWrapping;
  backMap.colorSpace = THREE.SRGBColorSpace;
  backMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  const frontMat = new THREE.MeshStandardMaterial({
    map: frontMap,
    bumpMap,
    bumpScale: 0.008,
    emissive: '#ffffff',
    emissiveMap: frontMap,
    emissiveIntensity: 0.04,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });

  const backMat = new THREE.MeshStandardMaterial({
    map: backMap,
    bumpMap,
    bumpScale: 0.008,
    emissive: '#ffffff',
    emissiveMap: backMap,
    emissiveIntensity: 0.04,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });

  const edgeMat = new THREE.MeshStandardMaterial({
    color: '#171719',
    bumpMap,
    bumpScale: 0.008,
    emissive: '#171719',
    emissiveIntensity: 0.04,
    roughness: 0.92,
    metalness: 0.0,
  });

  const { width, depth, thickness } = TWO_POINTS_DIMENSIONS;
  const cardGeo = buildCardSlabGeometry({
    width,
    thickness,
    zStart: -depth * 0.5,
    zEnd: depth * 0.5,
    yOffset: -thickness * 0.5,
    cornerRadius: 0.003,
    roundTopCorners: true,
    roundBottomCorners: true,
    topUv: (px, pz) => [
      clamp(px / width + 0.5, 0, 1),
      clamp(1 - (pz / depth + 0.5), 0, 1),
    ],
    // Mirror horizontally on back (-Y) so a 180-deg local Z card turn reads left-to-right
    bottomUv: (px, pz) => [
      clamp(1 - (px / width + 0.5), 0, 1),
      clamp(1 - (pz / depth + 0.5), 0, 1),
    ],
  });

  const cardMesh = new THREE.Mesh(cardGeo, [frontMat, backMat, edgeMat]);
  cardMesh.castShadow = true;
  cardMesh.receiveShadow = true;
  cardMesh.renderOrder = 12;

  const turnAnchor = new THREE.Object3D();
  turnAnchor.position.set(turnDir * (width * 0.5), 0.012, 0);

  const rootGroup = new THREE.Group();
  rootGroup.add(cardMesh);
  rootGroup.add(turnAnchor);

  // Nested strictly above Flute (#3, top ~0.13425) and beneath Trikala (#1, bottom ~0.1475)
  const trayRestAnchor = new THREE.Group();
  trayRestAnchor.position.set(0.0, 0.141, -0.01);
  trayRestAnchor.quaternion.setFromEuler(new THREE.Euler(0.0, 0.045, 0.0));

  const flightRig = createPamphletFlightRig({
    width,
    foldedDepth: depth,
    unfoldedDepth: depth,
    widthFitFraction: 0.88,
    heightFitFraction: 0.82,
    flutterX: 0.14,
    flutterRoll: -0.14,
    settledRoll: 0.012,
    flyOff: {
      nudgeRightFrac: -0.08,
      nudgeUpFrac: 0.06,
      nudgeRoll: 0.1,
      nudgeYaw: 0.08,
      exitRightFrac: -1.36,
      exitUpFrac: 1.38,
      exitBackZ: 0.65,
      exitRoll: 0.44,
      exitPitch: 0.26,
      exitYaw: 0.34,
    },
    constellationSlot: CONSTELLATION_SLOTS.twoPoints,
    burstIndex: 1,
  });

  let smoothTurn = 0;

  return {
    trayRestAnchor,
    group: rootGroup,
    turnAnchor,
    turnDir,
    entryXFrac,
    entryYFrac,
    exitXFrac,
    exitYFrac,
    setPoemFont: (fontFamily: string) => {
      activePoemFont = fontFamily;
      if (backCtx) {
        paintBackCanvas(backCtx, activePoemFont);
        backMap.needsUpdate = true;
      }
    },
    update: ({ dt, elapsed, stage, camera }) => {
      const target = stage.secondFlipProgress;
      smoothTurn =
        target >= 0.9995 && smoothTurn > 0.996
          ? 1
          : target <= 0.0005 && smoothTurn < 0.002
            ? 0
            : damp(smoothTurn, target, 7.2, dt);

      const uTurn = clamp((smoothTurn - 0.24) / 0.52, 0, 1);
      const easedTurn = uTurn * uTurn * (3 - 2 * uTurn);
      const flipAngle = turnDir * Math.PI * easedTurn;

      flightRig.updateTransform({
        object: rootGroup,
        materials: [frontMat, backMat, edgeMat],
        trayRestAnchor,
        camera,
        liftProgress: stage.secondLiftProgress,
        unfoldProgress: 0,
        flyOffProgress: stage.secondFlyOffProgress,
        flipAngle,
        elapsed,
        fadeOpacity: computeConstellationOpacity(stage.tenthCardJourneyProgress),
        stage,
      });
    },
    dispose: () => {
      disposed = true;
      flightRig.dispose();
      cardGeo.dispose();
      frontMat.dispose();
      backMat.dispose();
      edgeMat.dispose();
      frontMap.dispose();
      backMap.dispose();
      bumpMap.dispose();
    },
  };
}
