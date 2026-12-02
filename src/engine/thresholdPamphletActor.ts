import * as THREE from 'three';
import { clamp, damp } from '@/lib/asciiRamp';
import type { ScrollStageState } from '@/lib/scrollTimeline';
import {
  computeConstellationOpacity,
  CONSTELLATION_SLOTS,
} from '@/lib/constellationTour';
import {
  THRESHOLD_CARD_SIZE,
  THRESHOLD_DIMENSIONS,
  THRESHOLD_PALETTE,
  THRESHOLD_POEM_LINES,
} from '@/lib/thresholdPamphletData';
import { createSeededPrng } from '@/lib/trikalaPamphletData';
import {
  buildCardSlabGeometry,
  createPamphletFlightRig,
  createRadialApertureMaterial,
  extractGraphiteDrawingCanvas,
  paintCardBumpMap,
  paintExtractedDrawingCentered,
  paintFittedHandwritingLine,
  type ExtractedGraphiteDrawing,
} from './pamphletFlight';

export interface ThresholdPamphletActor {
  trayRestAnchor: THREE.Group;
  group: THREE.Group;
  binduCenterUv: THREE.Vector2;
  setPoemFont: (fontFamily: string) => void;
  update: (params: {
    dt: number;
    elapsed: number;
    stage: ScrollStageState;
    camera: THREE.PerspectiveCamera;
  }) => void;
  dispose: () => void;
}

const SCALE = 2;
const CANVAS_W = THRESHOLD_CARD_SIZE.w * SCALE; // 1760
const CANVAS_H = THRESHOLD_CARD_SIZE.h * SCALE; // 1320

/**
 * Traces a deckle-edged cotton paper rectangle faithful to Photo 2's organic paper border.
 */
function traceDeckledPaper(ctx: CanvasRenderingContext2D): void {
  const { paperX: x0, paperY: y0, paperW: pw, paperH: ph } =
    THRESHOLD_CARD_SIZE;
  const rng = createSeededPrng(731);
  const step = 7;

  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let x = x0 + step; x < x0 + pw; x += step) {
    ctx.lineTo(x, y0 + (rng() - 0.5) * 3.8);
  }
  ctx.lineTo(x0 + pw, y0);
  for (let y = y0 + step; y < y0 + ph; y += step) {
    ctx.lineTo(x0 + pw + (rng() - 0.5) * 4.2, y);
  }
  ctx.lineTo(x0 + pw, y0 + ph);
  for (let x = x0 + pw - step; x > x0; x -= step) {
    ctx.lineTo(x, y0 + ph + (rng() - 0.5) * 3.8);
  }
  ctx.lineTo(x0, y0 + ph);
  for (let y = y0 + ph - step; y > y0; y -= step) {
    ctx.lineTo(x0 + (rng() - 0.5) * 4.2, y);
  }
  ctx.closePath();
}

/**
 * Paints the fourth keepsake front face matching Photo 2:
 * matte charcoal cardstock (#242427 -> #19191b) + horizontal deckled cotton sheet
 * + user-uploaded brows-and-bindu graphite drawing positioned slightly right of center.
 */
function paintFrontCanvas(
  ctx: CanvasRenderingContext2D,
  extractedDrawing: ExtractedGraphiteDrawing | null = null
): void {
  const { w, h, paperX, paperY, paperW, paperH } = THRESHOLD_CARD_SIZE;

  ctx.save();
  ctx.scale(SCALE, SCALE);

  const cardGrad = ctx.createLinearGradient(0, 0, 0, h);
  cardGrad.addColorStop(0, THRESHOLD_PALETTE.card[0]);
  cardGrad.addColorStop(1, THRESHOLD_PALETTE.card[1]);
  ctx.fillStyle = cardGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.48)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 4;
  const pg = ctx.createLinearGradient(
    paperX,
    paperY,
    paperX + paperW,
    paperY + paperH
  );
  pg.addColorStop(0, THRESHOLD_PALETTE.paper[0]);
  pg.addColorStop(1, THRESHOLD_PALETTE.paper[1]);
  ctx.fillStyle = pg;
  traceDeckledPaper(ctx);
  ctx.fill();
  ctx.restore();

  ctx.save();
  traceDeckledPaper(ctx);
  ctx.clip();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160,168,180,0.32)';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (extractedDrawing) {
    // Photo 2 places the face & bindu dot naturally slightly right of paper center
    paintExtractedDrawingCentered(ctx, extractedDrawing, {
      x: paperX + paperW * 0.24,
      y: paperY + 46,
      w: paperW * 0.64,
      h: paperH - 96,
    });
  }
  ctx.restore();

  ctx.restore();
}

/**
 * Paints the fourth keepsake back face matching Photo 3:
 * matte black cardstock + fine square pencil grid (86px cells) + 7 white-ink
 * lines in La Belle Aurore aligned across the grid rows.
 */
function paintBackCanvas(
  ctx: CanvasRenderingContext2D,
  poemFontFamily: string
): void {
  const { w, h } = THRESHOLD_CARD_SIZE;

  ctx.save();
  ctx.scale(SCALE, SCALE);

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, THRESHOLD_PALETTE.letterPaper[0]);
  bg.addColorStop(1, THRESHOLD_PALETTE.letterPaper[1]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Regular square pencil grid matching Photo 3
  const cell = 84;
  const xStart = 28;
  const yStart = 88;
  ctx.strokeStyle = THRESHOLD_PALETTE.gridStroke;
  ctx.lineWidth = 1.4;

  for (let gx = xStart; gx < w - 16; gx += cell) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx - 4, h);
    ctx.stroke();
  }
  for (let gy = yStart; gy < h - 16; gy += cell) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy - 3);
    ctx.stroke();
  }

  // 7 white gel-ink lines aligned cleanly with grid rows 0..6
  ctx.save();
  ctx.fillStyle = THRESHOLD_PALETTE.ink;
  ctx.shadowColor = 'rgba(255,255,255,0.28)';
  ctx.shadowBlur = 2.0;
  ctx.textBaseline = 'alphabetic';

  const size = 56;
  const baselineOffset = 79;
  THRESHOLD_POEM_LINES.forEach((line, i) => {
    const isShortLast = i === THRESHOLD_POEM_LINES.length - 1;
    const x0 = 16;
    const x1 = isShortLast ? 175 : i === 3 ? 820 : i === 5 ? 790 : 856;
    const y = baselineOffset + i * cell;
    paintFittedHandwritingLine({
      ctx,
      text: line,
      x0,
      x1,
      y,
      size,
      fontFamily: poemFontFamily,
      strokeWeight: 0.72,
      minScale: 0.56,
      maxScale: 1.18,
    });
  });
  ctx.restore();

  ctx.restore();
}

/**
 * Locates the dense circular bindu center in normalized UV space from the painted front canvas
 * so the radial kumkum-gold iris blooms dead-center from the forehead mark.
 */
function detectBinduCenterUv(
  ctx: CanvasRenderingContext2D,
  fallback: THREE.Vector2
): THREE.Vector2 {
  const xMin = Math.floor(CANVAS_W * 0.56);
  const xMax = Math.floor(CANVAS_W * 0.78);
  const yMin = Math.floor(CANVAS_H * 0.17);
  const yMax = Math.floor(CANVAS_H * 0.38);
  const w = xMax - xMin;
  const h = yMax - yMin;
  const img = ctx.getImageData(xMin, yMin, w, h).data;

  // Score local 28x28 patches every 4px to pinpoint the compact, high-ink-density bindu circle
  let bestScore = -1;
  let bestCx = fallback.x * CANVAS_W;
  let bestCy = (1 - fallback.y) * CANVAS_H;

  for (let py = 14; py < h - 14; py += 4) {
    for (let px = 14; px < w - 14; px += 4) {
      let score = 0;
      for (let dy = -12; dy <= 12; dy += 4) {
        for (let dx = -12; dx <= 12; dx += 4) {
          const idx = ((py + dy) * w + (px + dx)) * 4;
          const luma = (img[idx] + img[idx + 1] + img[idx + 2]) / 3;
          if (luma < 145) {
            score += 155 - luma;
          }
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestCx = xMin + px;
        bestCy = yMin + py;
      }
    }
  }

  if (bestScore <= 0) return fallback;
  return new THREE.Vector2(bestCx / CANVAS_W, 1 - bestCy / CANVAS_H);
}

/**
 * Fifth keepsake pamphlet nested strictly above Face (6th) and beneath Devi (4th):
 * Awakens a kumkum-gold lotus bindu iris directly from the forehead dot, expanding radially
 * across the matte cotton paper to reveal the 7-line white-ink grid poem.
 */
export function createThresholdPamphletActor(
  initialPoemFont: string
): ThresholdPamphletActor {
  let activePoemFont = initialPoemFont;
  const binduCenterUv = new THREE.Vector2(0.665, 0.735);

  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = CANVAS_W;
  frontCanvas.height = CANVAS_H;
  const frontCtx = frontCanvas.getContext('2d');
  if (frontCtx) {
    paintFrontCanvas(frontCtx);
  }

  const backCanvas = document.createElement('canvas');
  backCanvas.width = CANVAS_W;
  backCanvas.height = CANVAS_H;
  const backCtx = backCanvas.getContext('2d');
  if (backCtx) {
    paintBackCanvas(backCtx, activePoemFont);
  }

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bumpCtx = bumpCanvas.getContext('2d');
  if (bumpCtx) {
    paintCardBumpMap(bumpCtx, 512, 8111);
  }

  const frontMap = new THREE.CanvasTexture(frontCanvas);
  frontMap.wrapS = THREE.ClampToEdgeWrapping;
  frontMap.wrapT = THREE.ClampToEdgeWrapping;
  frontMap.colorSpace = THREE.SRGBColorSpace;
  frontMap.anisotropy = 8;

  const backMap = new THREE.CanvasTexture(backCanvas);
  backMap.wrapS = THREE.ClampToEdgeWrapping;
  backMap.wrapT = THREE.ClampToEdgeWrapping;
  backMap.colorSpace = THREE.SRGBColorSpace;
  backMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  const frontMatAperture = createRadialApertureMaterial({
    frontMap,
    backMap,
    bumpMap,
    initialCenterUv: binduCenterUv,
  });

  let disposed = false;
  if (typeof Image !== 'undefined') {
    const drawingImg = new Image();
    drawingImg.onload = () => {
      if (disposed || !frontCtx) return;
      const extracted = extractGraphiteDrawingCanvas(drawingImg);
      if (!extracted) return;
      paintFrontCanvas(frontCtx, extracted);
      const detectedUv = detectBinduCenterUv(frontCtx, binduCenterUv);
      binduCenterUv.copy(detectedUv);
      frontMatAperture.setCenterUv(detectedUv.x, detectedUv.y);
      frontMap.needsUpdate = true;
    };
    drawingImg.src = '/images/threshold-drawing.jpg';
  }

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

  const { width, depth, thickness } = THRESHOLD_DIMENSIONS;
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
    bottomUv: (px, pz) => [
      clamp(px / width + 0.5, 0, 1),
      clamp(1 - (pz / depth + 0.5), 0, 1),
    ],
  });

  const cardMesh = new THREE.Mesh(cardGeo, [
    frontMatAperture.material,
    backMat,
    edgeMat,
  ]);
  cardMesh.castShadow = true;
  cardMesh.receiveShadow = true;
  cardMesh.renderOrder = 9;

  const rootGroup = new THREE.Group();
  rootGroup.add(cardMesh);

  // Seated strictly above Face (#6, top ~0.0745) and beneath Devi (#4, bottom ~0.086)
  const trayRestAnchor = new THREE.Group();
  trayRestAnchor.position.set(0.0, 0.08, 0.01);
  trayRestAnchor.quaternion.setFromEuler(new THREE.Euler(0.0, -0.022, 0.0));

  const flightRig = createPamphletFlightRig({
    width,
    foldedDepth: depth,
    unfoldedDepth: depth,
    widthFitFraction: 0.88,
    heightFitFraction: 0.84,
    flutterX: 0.12,
    flutterRoll: -0.12,
    settledRoll: 0.01,
    flyOff: {
      nudgeRightFrac: -0.07,
      nudgeUpFrac: 0.06,
      nudgeRoll: 0.09,
      nudgeYaw: 0.07,
      exitRightFrac: -1.36,
      exitUpFrac: 1.38,
      exitBackZ: 0.65,
      exitRoll: 0.44,
      exitPitch: 0.25,
      exitYaw: 0.32,
    },
    constellationSlot: CONSTELLATION_SLOTS.threshold,
    burstIndex: 4,
  });

  let smoothAperture = 0;

  return {
    trayRestAnchor,
    group: rootGroup,
    binduCenterUv,
    setPoemFont: (fontFamily: string) => {
      activePoemFont = fontFamily;
      if (backCtx) {
        paintBackCanvas(backCtx, activePoemFont);
        backMap.needsUpdate = true;
      }
    },
    update: ({ dt, elapsed, stage, camera }) => {
      const target = stage.fifthCardFlipProgress;
      smoothAperture =
        target >= 0.9995 && smoothAperture > 0.996
          ? 1
          : target <= 0.0005 && smoothAperture < 0.002
            ? 0
            : damp(smoothAperture, target, 7.6, dt);

      frontMatAperture.setApertureProgress(
        clamp((smoothAperture - 0.12) / 0.78, 0, 1)
      );

      flightRig.updateTransform({
        object: rootGroup,
        materials: [frontMatAperture.material, backMat, edgeMat],
        trayRestAnchor,
        camera,
        liftProgress: stage.fifthCardLiftProgress,
        unfoldProgress: 0,
        flyOffProgress: stage.fifthCardFlyOffProgress,
        flipAngle: 0,
        elapsed,
        fadeOpacity: computeConstellationOpacity(stage.tenthCardJourneyProgress),
        stage,
      });
    },
    dispose: () => {
      disposed = true;
      flightRig.dispose();
      cardGeo.dispose();
      frontMatAperture.material.dispose();
      backMat.dispose();
      edgeMat.dispose();
      frontMap.dispose();
      backMap.dispose();
      bumpMap.dispose();
    },
  };
}
