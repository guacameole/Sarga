import * as THREE from 'three';
import { clamp, damp } from '@/lib/asciiRamp';
import {
  FLUTE_DIMENSIONS,
  FLUTE_LETTER_DATA,
  FLUTE_LETTER_LINES,
  FLUTE_PALETTE,
  FLUTE_SKETCH_DATA,
} from '@/lib/flutePamphletData';
import type { ScrollStageState } from '@/lib/scrollTimeline';
import {
  computeConstellationOpacity,
  CONSTELLATION_SLOTS,
} from '@/lib/constellationTour';
import {
  buildCardSlabGeometry,
  createPamphletFlightRig,
  createWipeMaterial,
  extractGraphiteDrawingCanvas,
  paintCardBumpMap,
  paintExtractedDrawingCentered,
  pickRandomWipeDirection,
  type ExtractedGraphiteDrawing,
} from './pamphletFlight';

export interface FlutePamphletActor {
  trayRestAnchor: THREE.Group;
  group: THREE.Group;
  wipeDir: THREE.Vector2;
  setPoemFont: (fontFamily: string) => void;
  update: (params: {
    dt: number;
    elapsed: number;
    stage: ScrollStageState;
    camera: THREE.PerspectiveCamera;
  }) => void;
  dispose: () => void;
}

const [SK_X0, SK_Y0, SK_X1, SK_Y1] = FLUTE_SKETCH_DATA.cardBox;
const FRONT_SCALE = 2;
const FRONT_W = (SK_X1 - SK_X0) * FRONT_SCALE; // 2852
const FRONT_H = (SK_Y1 - SK_Y0) * FRONT_SCALE; // 2354

const [LT_X0, LT_Y0, LT_X1, LT_Y1] = FLUTE_LETTER_DATA.box;
const BACK_SCALE = 1.4;
const BACK_W = Math.round((LT_X1 - LT_X0) * BACK_SCALE); // ~1725
const BACK_H = Math.round((LT_Y1 - LT_Y0) * BACK_SCALE); // ~1422

function tracePolygon(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<readonly [number, number]>
): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });
  ctx.closePath();
}

/**
 * Paints clean digital vector line-art Krishna playing the bansuri flute
 * faithful to the artist line drawing reference, centered cleanly inside
 * the deckle-edged cotton paper mount at 2x Retina sharpness.
 */
function paintVectorKrishna(ctx: CanvasRenderingContext2D): void {
  const paperTone = '#eae5dc';
  const inkStroke = '#232429';

  ctx.save();
  ctx.translate(194.2, 653.6);
  ctx.scale(1.56, 1.56);
  ctx.strokeStyle = inkStroke;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const inkPath = (
    d: string,
    width: number,
    options?: { fill?: string }
  ) => {
    const p = new Path2D(d);
    if (options?.fill) {
      ctx.fillStyle = options.fill;
      ctx.fill(p);
    }
    if (width > 0) {
      ctx.lineWidth = width;
      ctx.stroke(p);
    }
  };

  // 1. Peacock Feather Crown & Plume Loops
  inkPath(
    'M 484 198 C 484 176, 474 156, 444 142 C 446 168, 452 198, 484 198 Z',
    3.2
  );
  inkPath(
    'M 456 160 C 470 160, 478 172, 474 183 C 470 190, 460 187, 461 178 C 462 172, 468 171, 470 176',
    2.5
  );
  inkPath(
    'M 488 198 C 492 168, 514 154, 528 164 C 540 172, 536 196, 518 206 C 504 214, 495 198, 502 184 C 508 174, 520 172, 522 182 C 524 196, 498 202, 496 226 C 494 252, 522 288, 554 294 C 568 296, 574 278, 566 271 C 559 266, 551 278, 554 288',
    3.2
  );

  // 2. Crown Dome & Forehead Ribbons
  inkPath(
    'M 424 240 C 444 192, 512 186, 548 242 C 557 256, 558 272, 554 286',
    3.2
  );
  inkPath(
    'M 424 238 C 452 256, 488 268, 518 242 C 534 228, 538 204, 528 188',
    2.7
  );
  inkPath('M 412 254 C 436 274, 468 286, 494 294', 3.0);
  inkPath('M 416 266 C 442 284, 470 296, 492 302', 2.3);
  inkPath('M 526 294 C 538 294, 548 294, 554 292', 2.8);

  // 3. Left Hair Knot, Graceful Bowed Veil, Clean Ear & Soft Cheek
  inkPath(
    'M 424 240 C 420 214, 396 208, 389 224 C 383 238, 394 254, 412 252 C 422 250, 422 238, 412 238 C 405 238, 404 247, 412 248',
    3.1
  );
  inkPath(
    'M 400 250 C 374 276, 356 308, 344 344 C 362 337, 378 336, 396 340',
    2.8
  );
  inkPath('M 365 312 C 377 312, 388 318, 396 326', 2.4);
  inkPath(
    'M 408 268 C 399 273, 396 290, 396 312 C 396 324, 404 334, 408 336',
    2.6
  );
  inkPath('M 404 290 C 410 290, 412 298, 404 302', 2.2);

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(412, 312, 4.6, 8.4, THREE.MathUtils.degToRad(-10), 0, Math.PI * 2);
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();

  inkPath(
    'M 398 326 C 406 328, 406 338, 398 340 C 388 342, 386 355, 396 361 C 402 364, 409 360, 408 352',
    2.6
  );
  inkPath('M 398 362 C 386 380, 366 394, 354 402', 2.6);
  inkPath(
    'M 406 358 C 424 374, 446 386, 468 386 C 500 386, 536 356, 550 294',
    3.0
  );
  inkPath(
    'M 540 334 C 544 346, 545 355, 540 360 C 533 360, 526 360, 518 362',
    2.6
  );

  // 4. Open Forehead Vaishnava Tilak, Sweeping Brow -> Nose, Eyes & Smile
  inkPath('M 498 286 L 496 308 C 496 317, 510 318, 512 308 L 516 286', 2.5);

  const drawDot = (cx: number, cy: number, r: number, color = inkStroke) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  drawDot(505, 306, 2.6);

  // Unified left brow band sweeping cleanly down nose bridge to crisp tip
  inkPath(
    'M 406 254 C 428 269, 463 288, 484 316 C 492 326, 493 339, 487 352 C 483 356, 478 355, 476 351',
    3.1
  );
  inkPath(
    'M 408 268 C 432 284, 460 302, 480 322 C 486 329, 489 337, 488 344',
    2.6
  );
  inkPath('M 498 326 C 512 318, 528 317, 544 321', 3.0);

  // Clean open left almond eye + dark upper iris + glint
  inkPath('M 416 274 C 440 292, 464 312, 478 332', 3.5);
  inkPath('M 418 276 C 428 308, 452 326, 478 332', 2.6);
  inkPath('M 439 294 C 441 312, 459 316, 466 312', 2.0);
  inkPath('M 444 295 C 446 309, 461 311, 464 304 Z', 0, {
    fill: inkStroke,
  });
  drawDot(455, 303, 1.6, paperTone);

  // Clean right serene eye + dark upper pupil hugging top lid
  inkPath(
    'M 498 331 C 514 322, 532 322, 544 327 C 534 338, 512 340, 498 331 Z',
    2.6
  );
  inkPath('M 498 331 C 514 322, 532 322, 544 327', 3.7);
  inkPath('M 508 326 C 510 336, 528 337, 531 325 Z', 0, {
    fill: inkStroke,
  });
  drawDot(523, 329, 1.6, paperTone);

  // Delicate curved mouth smile, small nose wing & chin swirl
  inkPath('M 460 361 C 466 366, 472 368, 477 365', 2.5);
  inkPath(
    'M 476 359 C 484 358, 485 367, 477 370 C 472 372, 472 377, 479 377 C 485 377, 489 372, 486 369',
    2.1
  );

  // 5. Left Arm, Elbow Loop, Wrist Bangle & Tall Fingers
  inkPath(
    'M 206 410 C 172 432, 132 460, 120 488 C 114 506, 136 520, 168 516 C 202 512, 232 486, 250 456 C 262 438, 272 420, 282 412',
    3.2
  );
  inkPath('M 202 424 C 176 442, 144 466, 138 490', 2.6);
  inkPath(
    'M 218 446 C 228 456, 242 448, 252 432 C 258 422, 266 414, 274 410',
    2.8
  );
  inkPath(
    'M 222 456 C 234 466, 244 484, 238 504 C 232 518, 214 514, 218 498',
    2.8
  );
  inkPath('M 232 464 C 248 468, 250 484, 238 496', 2.5);

  inkPath('M 186 404 C 182 374, 178 340, 182 315 C 184 338, 190 368, 200 398', 2.8);
  inkPath('M 214 402 C 216 372, 216 342, 206 322 C 216 336, 220 364, 222 394', 2.6);
  inkPath(
    'M 218 398 C 220 376, 228 368, 236 374 C 242 378, 242 394, 240 400',
    2.8
  );
  inkPath('M 234 374 C 242 368, 252 372, 252 386 L 250 400', 2.7);
  inkPath('M 250 378 C 256 374, 264 378, 264 388 L 262 400', 2.7);
  inkPath('M 192 414 C 194 432, 206 446, 218 446', 2.9);

  // 6. Torso U-Curve (Belly)
  inkPath('M 310 416 C 288 468, 310 532, 362 546 C 414 560, 466 516, 496 456', 3.2);

  // 7. Sweeping Sinuous Tail Ribbon + Calligraphic Swallowtail Tip
  inkPath(
    'M 476 384 C 522 380, 566 394, 578 440 C 588 478, 576 522, 592 562 C 600 584, 610 600, 623 614',
    2.9
  );
  inkPath(
    'M 594 584 C 604 598, 614 608, 624 615 C 624 622, 618 623, 612 616 C 602 606, 596 594, 594 584 Z',
    0,
    { fill: inkStroke }
  );

  // 8. Bansuri Flute Barrel
  inkPath('M 173 405 L 552 374 L 553 382 L 174 414 Z', 2.8, {
    fill: paperTone,
  });

  // 9. Right Hand, Tall Pointed Index Finger & Sweeping Shoulder Arm Loop
  inkPath(
    'M 294 398 C 304 438, 326 468, 360 472 C 406 478, 486 464, 548 444 C 574 435, 578 412, 554 396 C 524 378, 444 394, 368 440',
    3.2
  );
  inkPath(
    'M 340 394 C 350 426, 368 442, 396 438 C 430 432, 474 412, 516 400',
    2.8
  );
  inkPath(
    'M 358 420 C 374 430, 378 450, 366 474 C 358 486, 344 482, 348 468',
    2.7
  );

  inkPath(
    'M 294 398 C 288 370, 286 340, 290 326 C 294 338, 298 362, 304 388',
    2.9,
    { fill: paperTone }
  );
  inkPath('M 304 378 C 308 362, 316 362, 318 378 L 320 398', 2.6, {
    fill: paperTone,
  });
  inkPath('M 318 376 C 322 362, 330 362, 332 376 L 334 396', 2.6, {
    fill: paperTone,
  });
  inkPath('M 332 380 C 336 368, 342 368, 344 380 L 344 394', 2.5, {
    fill: paperTone,
  });

  ctx.restore();
}

/**
 * Paints the Flute pamphlet front face:
 * clean matte charcoal card (#242427 -> #19191b) holding a deckle-edged off-white
 * cotton sheet (#ece8e0 -> #ddd8cf) with razor-sharp digital vector Krishna art.
 */
function paintFrontCanvas(
  ctx: CanvasRenderingContext2D,
  extractedDrawing: ExtractedGraphiteDrawing | null = null
): void {
  ctx.save();
  ctx.scale(FRONT_SCALE, FRONT_SCALE);
  ctx.translate(-SK_X0, -SK_Y0);

  // Clean charcoal base across entire card slab
  const cardGrad = ctx.createLinearGradient(SK_X0, SK_Y0, SK_X1, SK_Y1);
  cardGrad.addColorStop(0, FLUTE_PALETTE.card[0]);
  cardGrad.addColorStop(1, FLUTE_PALETTE.card[1]);
  ctx.fillStyle = cardGrad;
  ctx.fillRect(SK_X0, SK_Y0, SK_X1 - SK_X0, SK_Y1 - SK_Y0);

  // Subtle card cut highlight matching the measured card polygon
  ctx.save();
  tracePolygon(ctx, FLUTE_SKETCH_DATA.card);
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Deckled off-white cotton paper mount with soft drop shadow
  const [px0, py0, px1, py1] = FLUTE_SKETCH_DATA.paperBox;
  const paperGrad = ctx.createLinearGradient(px0, py0, px1, py1);
  paperGrad.addColorStop(0, FLUTE_PALETTE.paper[0]);
  paperGrad.addColorStop(1, FLUTE_PALETTE.paper[1]);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.48)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = paperGrad;
  tracePolygon(ctx, FLUTE_SKETCH_DATA.paper);
  ctx.fill();
  ctx.restore();

  // Clean deckle fringe edge + user-uploaded graphite Krishna drawing clipped inside paper
  ctx.save();
  tracePolygon(ctx, FLUTE_SKETCH_DATA.paper);
  ctx.clip();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160,168,180,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (extractedDrawing) {
    paintExtractedDrawingCentered(ctx, extractedDrawing, {
      x: px0 + 48,
      y: py0 + 38,
      w: px1 - px0 - 96,
      h: py1 - py0 - 76,
    });
  } else {
    paintVectorKrishna(ctx);
  }
  ctx.restore();

  ctx.restore();
}

/**
 * Stretches a handwritten line proportionally to match the measured anchor span.
 */
function paintFittedLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  x0: number,
  x1: number,
  y: number,
  size: number,
  fontFamily: string,
  strokeWeight: number
): void {
  ctx.font = `${size}px ${fontFamily}`;
  const measuredW = ctx.measureText(text).width || 1;
  const scaleX = Math.min(1.5, Math.max(0.6, (x1 - x0) / measuredW));
  ctx.save();
  ctx.translate(x0, y);
  ctx.scale(scaleX, 1);
  ctx.fillText(text, 0, 0);
  if (strokeWeight > 0) {
    ctx.lineWidth = strokeWeight;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.strokeText(text, 0, 0);
  }
  ctx.restore();
}

/**
 * Paints the Flute pamphlet back face:
 * clean dark paper (#1c1c1c -> #141414), subtle hand-aligned square grid,
 * and 6 white gel-ink poem lines set in La Belle Aurore.
 */
function paintBackCanvas(
  ctx: CanvasRenderingContext2D,
  poemFontFamily: string
): void {
  const lt = FLUTE_LETTER_DATA;
  const w = LT_X1 - LT_X0;
  const h = LT_Y1 - LT_Y0;

  ctx.save();
  ctx.scale(BACK_SCALE, BACK_SCALE);
  ctx.translate(-LT_X0, -LT_Y0);

  // Clean matte black sheet matching Trikala & Two Points grid papers
  const bgGrad = ctx.createLinearGradient(LT_X0, LT_Y0, LT_X1, LT_Y1);
  bgGrad.addColorStop(0, FLUTE_PALETTE.letterPaper[0]);
  bgGrad.addColorStop(1, FLUTE_PALETTE.letterPaper[1]);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(LT_X0, LT_Y0, w, h);

  // Subtle hand-ruled pencil grid clipped cleanly
  ctx.save();
  ctx.beginPath();
  ctx.rect(LT_X0, LT_Y0, w, h);
  ctx.clip();
  ctx.strokeStyle = FLUTE_PALETTE.gridStroke;
  ctx.lineWidth = 1.6;
  const [yt, yb] = lt.vref;
  const [xl, xr] = lt.href;
  lt.V.forEach(([a, b]) => {
    const k = (b - a) / (yb - yt);
    ctx.beginPath();
    ctx.moveTo(a + k * (LT_Y0 - yt), LT_Y0);
    ctx.lineTo(a + k * (LT_Y1 - yt), LT_Y1);
    ctx.stroke();
  });
  lt.H.forEach(([a, b]) => {
    const k = (b - a) / (xr - xl);
    ctx.beginPath();
    ctx.moveTo(LT_X0, a + k * (LT_X0 - xl));
    ctx.lineTo(LT_X1, a + k * (LT_X1 - xl));
    ctx.stroke();
  });
  ctx.restore();

  // White gel-ink handwriting matching Trikala ink & cursive font
  ctx.save();
  ctx.fillStyle = FLUTE_PALETTE.ink;
  ctx.shadowColor = 'rgba(255,255,255,0.35)';
  ctx.shadowBlur = 2.5;
  ctx.textBaseline = 'alphabetic';
  const fontSize = Math.round(lt.pitch * 0.86);
  lt.lines.forEach(([base, a, b], idx) => {
    const lineText = FLUTE_LETTER_LINES[idx];
    if (lineText) {
      paintFittedLine(
        ctx,
        lineText,
        a,
        b,
        base,
        fontSize,
        poemFontFamily,
        0.85
      );
    }
  });
  ctx.restore();

  ctx.restore();
}

/**
 * Third keepsake pamphlet nested at the bottom of the kraft tray stack:
 * transitions smoothly via peacock feather wipe shader from graphite sketch to white-ink poem.
 */
export function createFlutePamphletActor(
  initialPoemFont: string,
  randSeed: number = Math.random()
): FlutePamphletActor {
  let activePoemFont = initialPoemFont;
  const wipeDir = pickRandomWipeDirection(randSeed);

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
    paintCardBumpMap(bumpCtx, 512, 6193);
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
    drawingImg.src = '/images/flute-drawing.jpg';
  }

  const backMap = new THREE.CanvasTexture(backCanvas);
  backMap.wrapS = THREE.ClampToEdgeWrapping;
  backMap.wrapT = THREE.ClampToEdgeWrapping;
  backMap.colorSpace = THREE.SRGBColorSpace;
  backMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  const { material: frontMat, setWipeProgress } = createWipeMaterial({
    frontMap,
    backMap,
    bumpMap,
    wipeDir,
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

  const { width, depth, thickness } = FLUTE_DIMENSIONS;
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
  cardMesh.renderOrder = 11;

  const rootGroup = new THREE.Group();
  rootGroup.add(cardMesh);

  // Nested strictly above Devi (#4, top ~0.125) and beneath Two Points (#2, bottom ~0.1375)
  const trayRestAnchor = new THREE.Group();
  trayRestAnchor.position.set(0.0, 0.131, 0.0);
  trayRestAnchor.quaternion.setFromEuler(new THREE.Euler(0.0, -0.025, 0.0));

  const flightRig = createPamphletFlightRig({
    width,
    foldedDepth: depth,
    unfoldedDepth: depth,
    widthFitFraction: 0.88,
    heightFitFraction: 0.82,
    flutterX: -0.14,
    flutterRoll: 0.14,
    settledRoll: -0.012,
    flyOff: {
      nudgeRightFrac: 0.08,
      nudgeUpFrac: 0.06,
      nudgeRoll: -0.1,
      nudgeYaw: -0.08,
      exitRightFrac: 1.38,
      exitUpFrac: 1.34,
      exitBackZ: 0.65,
      exitRoll: -0.44,
      exitPitch: 0.26,
      exitYaw: -0.34,
    },
    constellationSlot: CONSTELLATION_SLOTS.flute,
    burstIndex: 2,
  });

  let smoothWipe = 0;

  return {
    trayRestAnchor,
    group: rootGroup,
    wipeDir,
    setPoemFont: (fontFamily: string) => {
      activePoemFont = fontFamily;
      if (backCtx) {
        paintBackCanvas(backCtx, activePoemFont);
        backMap.needsUpdate = true;
      }
    },
    update: ({ dt, elapsed, stage, camera }) => {
      const target = stage.thirdWipeProgress;
      smoothWipe =
        target >= 0.9995 && smoothWipe > 0.996
          ? 1
          : target <= 0.0005 && smoothWipe < 0.002
            ? 0
            : damp(smoothWipe, target, 7.2, dt);

      const cardT = clamp((smoothWipe - 0.14) / 0.72, 0, 1);
      setWipeProgress(cardT);

      flightRig.updateTransform({
        object: rootGroup,
        materials: [frontMat, edgeMat],
        trayRestAnchor,
        camera,
        liftProgress: stage.thirdLiftProgress,
        unfoldProgress: 0,
        flyOffProgress: stage.thirdFlyOffProgress,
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
