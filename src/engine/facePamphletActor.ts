import * as THREE from 'three';
import { clamp, damp } from '@/lib/asciiRamp';
import {
  FACE_CARD_SIZE,
  FACE_DIMENSIONS,
  FACE_PALETTE,
  FACE_POEM_LINES,
} from '@/lib/facePamphletData';
import type { ScrollStageState } from '@/lib/scrollTimeline';
import {
  computeConstellationOpacity,
  CONSTELLATION_SLOTS,
} from '@/lib/constellationTour';
import { createSeededPrng } from '@/lib/trikalaPamphletData';
import {
  buildCardSlabGeometry,
  createEyeBlinkMaterial,
  createPamphletFlightRig,
  extractGraphiteDrawingCanvas,
  paintCardBumpMap,
  paintExtractedDrawingCentered,
  paintFittedHandwritingLine,
  type ExtractedGraphiteDrawing,
} from './pamphletFlight';

export interface FacePamphletActor {
  trayRestAnchor: THREE.Group;
  group: THREE.Group;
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
const CANVAS_W = FACE_CARD_SIZE.w * SCALE; // 1760
const CANVAS_H = FACE_CARD_SIZE.h * SCALE; // 1620

/**
 * Traces a vertical deckle-edged cotton paper rectangle faithful to Photo 2.
 */
function traceDeckledPaper(ctx: CanvasRenderingContext2D): void {
  const { paperX: x0, paperY: y0, paperW: pw, paperH: ph } = FACE_CARD_SIZE;
  const rng = createSeededPrng(917);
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
 * Paints the sixth keepsake front face matching Photo 2:
 * nearly-square matte charcoal cardstock + vertical deckled cotton sheet
 * + user-uploaded shaded eye/face graphite drawing aligned along left-to-center.
 */
function paintFrontCanvas(
  ctx: CanvasRenderingContext2D,
  extractedDrawing: ExtractedGraphiteDrawing | null = null
): void {
  const { w, h, paperX, paperY, paperW, paperH } = FACE_CARD_SIZE;

  ctx.save();
  ctx.scale(SCALE, SCALE);

  const cardGrad = ctx.createLinearGradient(0, 0, 0, h);
  cardGrad.addColorStop(0, FACE_PALETTE.card[0]);
  cardGrad.addColorStop(1, FACE_PALETTE.card[1]);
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
  pg.addColorStop(0, FACE_PALETTE.paper[0]);
  pg.addColorStop(1, FACE_PALETTE.paper[1]);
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
    // Upright reference places the shaded eye, nose, and lips cleanly on the right two-thirds
    paintExtractedDrawingCentered(ctx, extractedDrawing, {
      x: paperX + paperW * 0.3,
      y: paperY + 12,
      w: paperW * 0.66,
      h: paperH - 24,
    });
  }
  ctx.restore();

  ctx.restore();
}

/**
 * Paints the sixth keepsake back face matching the uploaded 9-line poem photo:
 * matte black cardstock + ruled square pencil grid (82px cells) + 9 white-ink
 * lines in La Belle Aurore aligned cleanly to grid rows.
 */
function paintBackCanvas(
  ctx: CanvasRenderingContext2D,
  poemFontFamily: string
): void {
  const { w, h } = FACE_CARD_SIZE;

  ctx.save();
  ctx.scale(SCALE, SCALE);

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, FACE_PALETTE.letterPaper[0]);
  bg.addColorStop(1, FACE_PALETTE.letterPaper[1]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Regular square pencil grid matching the reference card back
  const cell = 82;
  const xStart = 30;
  const yStart = 92;
  ctx.strokeStyle = FACE_PALETTE.gridStroke;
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

  ctx.save();
  ctx.fillStyle = FACE_PALETTE.ink;
  ctx.shadowColor = 'rgba(255,255,255,0.28)';
  ctx.shadowBlur = 2.0;
  ctx.textBaseline = 'alphabetic';

  const size = 56;
  const baselineOffset = 82;
  FACE_POEM_LINES.forEach((line, i) => {
    const isShortLast = i === FACE_POEM_LINES.length - 1;
    const x0 = 18;
    const x1 = isShortLast ? 340 : i === 5 ? 690 : i === 0 ? 790 : 842;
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
 * Sixth keepsake pamphlet ("Face / Eye") seated above Temple Dusk (7th) and beneath Threshold (5th):
 * transitions smoothly via a slow almond eye blink closing over the face study
 * and opening into the 9-line handwritten poem.
 */
export function createFacePamphletActor(
  initialPoemFont: string
): FacePamphletActor {
  let activePoemFont = initialPoemFont;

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
    paintCardBumpMap(bumpCtx, 512, 9221);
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
    drawingImg.src = '/images/face-drawing.jpg';
  }

  const backMap = new THREE.CanvasTexture(backCanvas);
  backMap.wrapS = THREE.ClampToEdgeWrapping;
  backMap.wrapT = THREE.ClampToEdgeWrapping;
  backMap.colorSpace = THREE.SRGBColorSpace;
  backMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  const { material: frontMat, setBlinkProgress } = createEyeBlinkMaterial({
    frontMap,
    backMap,
    bumpMap,
    emissiveIntensity: 0.04,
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

  const { width, depth, thickness } = FACE_DIMENSIONS;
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

  const cardMesh = new THREE.Mesh(cardGeo, [frontMat, edgeMat, edgeMat]);
  cardMesh.castShadow = true;
  cardMesh.receiveShadow = true;
  cardMesh.renderOrder = 8;

  const rootGroup = new THREE.Group();
  rootGroup.add(cardMesh);

  // Seated strictly above Dusk (#7, top ~0.0655) and beneath Threshold (#5, bottom ~0.0765)
  const trayRestAnchor = new THREE.Group();
  trayRestAnchor.position.set(0.0, 0.071, 0.0);
  trayRestAnchor.quaternion.setFromEuler(new THREE.Euler(0.0, 0.024, 0.0));

  const flightRig = createPamphletFlightRig({
    width,
    foldedDepth: depth,
    unfoldedDepth: depth,
    widthFitFraction: 0.88,
    heightFitFraction: 0.84,
    flutterX: -0.12,
    flutterRoll: 0.12,
    settledRoll: -0.01,
    flyOff: {
      nudgeRightFrac: 0.07,
      nudgeUpFrac: 0.06,
      nudgeRoll: -0.09,
      nudgeYaw: -0.07,
      exitRightFrac: 1.36,
      exitUpFrac: 1.36,
      exitBackZ: 0.65,
      exitRoll: -0.44,
      exitPitch: 0.25,
      exitYaw: -0.32,
    },
    constellationSlot: CONSTELLATION_SLOTS.face,
    burstIndex: 5,
  });

  let smoothBlink = 0;

  return {
    trayRestAnchor,
    group: rootGroup,
    setPoemFont: (fontFamily: string) => {
      activePoemFont = fontFamily;
      if (backCtx) {
        paintBackCanvas(backCtx, activePoemFont);
        backMap.needsUpdate = true;
      }
    },
    update: ({ dt, elapsed, stage, camera }) => {
      const target = stage.sixthCardWipeProgress;
      smoothBlink =
        target >= 0.9995 && smoothBlink > 0.996
          ? 1
          : target <= 0.0005 && smoothBlink < 0.002
            ? 0
            : damp(smoothBlink, target, 8.5, dt);

      const blinkT = clamp((smoothBlink - 0.1) / 0.8, 0, 1);
      setBlinkProgress(blinkT);

      flightRig.updateTransform({
        object: rootGroup,
        materials: [frontMat, edgeMat],
        trayRestAnchor,
        camera,
        liftProgress: stage.sixthCardLiftProgress,
        unfoldProgress: 0,
        flyOffProgress: stage.sixthCardFlyOffProgress,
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
      edgeMat.dispose();
      frontMap.dispose();
      backMap.dispose();
      bumpMap.dispose();
    },
  };
}
