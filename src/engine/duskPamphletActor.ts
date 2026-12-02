import * as THREE from 'three';
import { clamp, damp } from '@/lib/asciiRamp';
import {
  DUSK_CARD_SIZE,
  DUSK_DIMENSIONS,
  DUSK_PALETTE,
  DUSK_POEM_LINES,
} from '@/lib/duskPamphletData';
import type { ScrollStageState } from '@/lib/scrollTimeline';
import {
  computeConstellationOpacity,
  CONSTELLATION_SLOTS,
} from '@/lib/constellationTour';
import { createSeededPrng } from '@/lib/trikalaPamphletData';
import {
  buildCardSlabGeometry,
  createDuskVeilMaterial,
  createPamphletFlightRig,
  extractGraphiteDrawingCanvas,
  paintCardBumpMap,
  paintExtractedDrawingCentered,
  paintFittedHandwritingLine,
  type ExtractedGraphiteDrawing,
} from './pamphletFlight';

export interface DuskPamphletActor {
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
const CANVAS_W = DUSK_CARD_SIZE.w * SCALE; // 1760
const CANVAS_H = DUSK_CARD_SIZE.h * SCALE; // 1650

/**
 * Traces a vertical deckle-edged cotton paper rectangle matching the seventh photo.
 */
function traceDeckledPaper(ctx: CanvasRenderingContext2D): void {
  const { paperX: x0, paperY: y0, paperW: pw, paperH: ph } = DUSK_CARD_SIZE;
  const rng = createSeededPrng(1049);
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
 * Paints the seventh keepsake front face matching Photo 3:
 * near-square matte charcoal cardstock + centered vertical deckled cotton sheet
 * + user-uploaded delicate figure silhouette study.
 */
function paintFrontCanvas(
  ctx: CanvasRenderingContext2D,
  extractedDrawing: ExtractedGraphiteDrawing | null = null
): void {
  const { w, h, paperX, paperY, paperW, paperH } = DUSK_CARD_SIZE;

  ctx.save();
  ctx.scale(SCALE, SCALE);

  const cardGrad = ctx.createLinearGradient(0, 0, 0, h);
  cardGrad.addColorStop(0, DUSK_PALETTE.card[0]);
  cardGrad.addColorStop(1, DUSK_PALETTE.card[1]);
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
  pg.addColorStop(0, DUSK_PALETTE.paper[0]);
  pg.addColorStop(1, DUSK_PALETTE.paper[1]);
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
    paintExtractedDrawingCentered(ctx, extractedDrawing, {
      x: paperX + paperW * 0.14,
      y: paperY + 18,
      w: paperW * 0.72,
      h: paperH - 36,
    });
  }
  ctx.restore();

  ctx.restore();
}

/**
 * Paints the seventh keepsake back face matching the upright poem photo:
 * matte black cardstock + ruled square pencil grid (84px cells) + 8 white-ink
 * lines in La Belle Aurore ending cleanly with "with."
 */
function paintBackCanvas(
  ctx: CanvasRenderingContext2D,
  poemFontFamily: string
): void {
  const { w, h } = DUSK_CARD_SIZE;

  ctx.save();
  ctx.scale(SCALE, SCALE);

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, DUSK_PALETTE.letterPaper[0]);
  bg.addColorStop(1, DUSK_PALETTE.letterPaper[1]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const cell = 84;
  const xStart = 34;
  const yStart = 96;
  ctx.strokeStyle = DUSK_PALETTE.gridStroke;
  ctx.lineWidth = 1.4;

  for (let gx = xStart; gx < w - 16; gx += cell) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx - 3, h);
    ctx.stroke();
  }
  for (let gy = yStart; gy < h - 16; gy += cell) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy - 3);
    ctx.stroke();
  }

  ctx.save();
  ctx.fillStyle = DUSK_PALETTE.ink;
  ctx.shadowColor = 'rgba(255,255,255,0.28)';
  ctx.shadowBlur = 2.0;
  ctx.textBaseline = 'alphabetic';

  const size = 56;
  const baselineOffset = 104;
  DUSK_POEM_LINES.forEach((line, i) => {
    const isShortLast = i === DUSK_POEM_LINES.length - 1;
    const x0 = 20;
    const x1 = isShortLast ? 175 : i === 0 ? 740 : i === 1 ? 748 : 835;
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
 * Seventh keepsake pamphlet ("Dusk / Carved Form") seated at the very bottom
 * floor of the kraft box beneath Face (6th): unveils bottom-to-top via the
 * warm sunset-amber silk veil shader to reveal the 8-line poem.
 */
export function createDuskPamphletActor(
  initialPoemFont: string
): DuskPamphletActor {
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
    paintCardBumpMap(bumpCtx, 512, 9743);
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
    drawingImg.src = '/images/dusk-drawing.jpg';
  }

  const backMap = new THREE.CanvasTexture(backCanvas);
  backMap.wrapS = THREE.ClampToEdgeWrapping;
  backMap.wrapT = THREE.ClampToEdgeWrapping;
  backMap.colorSpace = THREE.SRGBColorSpace;
  backMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  const { material: frontMat, setVeilProgress } = createDuskVeilMaterial({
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

  const { width, depth, thickness } = DUSK_DIMENSIONS;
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
  cardMesh.renderOrder = 7;

  const rootGroup = new THREE.Group();
  rootGroup.add(cardMesh);

  // Seated strictly above Leg (#8, top ~0.0565) and beneath Face (#6, bottom ~0.0675)
  const trayRestAnchor = new THREE.Group();
  trayRestAnchor.position.set(0.0, 0.062, -0.006);
  trayRestAnchor.quaternion.setFromEuler(new THREE.Euler(0.0, -0.018, 0.0));

  const flightRig = createPamphletFlightRig({
    width,
    foldedDepth: depth,
    unfoldedDepth: depth,
    widthFitFraction: 0.88,
    heightFitFraction: 0.84,
    flutterX: -0.1,
    flutterRoll: 0.1,
    settledRoll: -0.008,
    flyOff: {
      nudgeRightFrac: 0.06,
      nudgeUpFrac: 0.06,
      nudgeRoll: -0.08,
      nudgeYaw: -0.06,
      exitRightFrac: 1.36,
      exitUpFrac: 1.38,
      exitBackZ: 0.65,
      exitRoll: -0.44,
      exitPitch: 0.25,
      exitYaw: -0.32,
    },
    constellationSlot: CONSTELLATION_SLOTS.dusk,
    burstIndex: 6,
  });

  let smoothVeil = 0;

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
      const target = stage.seventhCardVeilProgress;
      smoothVeil =
        target >= 0.9995 && smoothVeil > 0.996
          ? 1
          : target <= 0.0005 && smoothVeil < 0.002
            ? 0
            : damp(smoothVeil, target, 7.6, dt);

      setVeilProgress(clamp((smoothVeil - 0.12) / 0.78, 0, 1), elapsed);

      flightRig.updateTransform({
        object: rootGroup,
        materials: [frontMat, edgeMat],
        trayRestAnchor,
        camera,
        liftProgress: stage.seventhCardLiftProgress,
        unfoldProgress: 0,
        flyOffProgress: stage.seventhCardFlyOffProgress,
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
