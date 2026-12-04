import * as THREE from 'three';
import { clamp, damp } from '@/lib/asciiRamp';
import {
  DARSHAN_PALETTE,
} from '@/lib/darshanPamphletData';
import {
  DEVI_DIMENSIONS,
  DEVI_INK_ALPHAS,
  DEVI_INK_RGB,
  DEVI_LETTER_DATA,
  DEVI_LETTER_LINES,
  DEVI_PALETTE,
} from '@/lib/deviPamphletData';
import type { ScrollStageState } from '@/lib/scrollTimeline';
import {
  computeConstellationOpacity,
  CONSTELLATION_SLOTS,
} from '@/lib/constellationTour';
import { createSeededPrng } from '@/lib/trikalaPamphletData';
import type { TrikalaFonts } from './trikalaPamphletActor';
import {
  buildCardSlabGeometry,
  createPamphletFlightRig,
  installFoldedTextRevealMask,
  paintCardBumpMap,
  paintFittedHandwritingLine,
} from './pamphletFlight';

export interface DeviPamphletActor {
  trayRestAnchor: THREE.Group;
  group: THREE.Group;
  topCoverAnchor: THREE.Object3D;
  scrollTipAnchor: THREE.Object3D;
  sargaStartAnchor: THREE.Object3D;
  sargaEndAnchor: THREE.Object3D;
  sargaEntryXFrac: number;
  sargaEntryYFrac: number;
  sargaExitXFrac: number;
  sargaExitYFrac: number;
  setFonts: (fonts: TrikalaFonts) => void;
  update: (params: {
    dt: number;
    elapsed: number;
    stage: ScrollStageState;
    camera: THREE.PerspectiveCamera;
  }) => void;
  dispose: () => void;
}

// Match 3D panel aspect ratio 1.38 : 0.72 (zero stretch distortion)
const COVER_W = 1536;
const COVER_H = Math.round(
  COVER_W * (DEVI_DIMENSIONS.panelDepth / DEVI_DIMENSIONS.width)
); // 801

const [LT_X0, LT_Y0, LT_X1, LT_Y1] = DEVI_LETTER_DATA.box;
const LT_RAW_W = LT_X1 - LT_X0; // 2534
const LT_RAW_H = LT_Y1 - LT_Y0; // 942
const LETTER_SCALE = 1.25;
const LETTER_W = Math.round(LT_RAW_H * LETTER_SCALE); // 1178 (rotated CW upright)
const LETTER_H = Math.round(LT_RAW_W * LETTER_SCALE); // 3168

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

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
  const sideSteps = 20;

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

/**
 * Paints the Devi sealed outer cover using the exact same charcoal cardstock,
 * torn natural warm brown kraft strip, cotton fibers, and crisp white ink
 * calligraphy ("Devi / देवी") styling as the Darshan cover.
 */
function paintCoverCanvas(
  ctx: CanvasRenderingContext2D,
  fonts: TrikalaFonts
): void {
  const rnd = createSeededPrng(9217);

  ctx.clearRect(0, 0, COVER_W, COVER_H);

  // Dark matte cardstock base matching Darshan (#242427 -> #17171a)
  const cardGrad = ctx.createLinearGradient(0, 0, COVER_W, COVER_H);
  cardGrad.addColorStop(0, DARSHAN_PALETTE.card[0]);
  cardGrad.addColorStop(1, DARSHAN_PALETTE.card[1]);
  ctx.fillStyle = cardGrad;
  ctx.fillRect(0, 0, COVER_W, COVER_H);

  // Fine horizontal & center hairline score marks matching Darshan folder cover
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

  // Torn warm brown kraft rectangular patch (richer Darshan brown tuned for box-front key light)
  const kx0 = Math.round(COVER_W * 0.14);
  const kx1 = Math.round(COVER_W * 0.86);
  const ky0 = Math.round(COVER_H * 0.14);
  const ky1 = Math.round(COVER_H * 0.86);
  const poly = buildTornKraftPolygon(kx0, ky0, kx1, ky1, 4401);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 5;
  const kraftGrad = ctx.createLinearGradient(kx0, ky0, kx1, ky1);
  kraftGrad.addColorStop(0, '#aa9679');
  kraftGrad.addColorStop(1, '#917d60');
  ctx.fillStyle = kraftGrad;
  tracePolygon(ctx, poly);
  ctx.fill();
  ctx.restore();

  // Organic fibers & deckled white cotton tear edge matching Darshan
  ctx.save();
  tracePolygon(ctx, poly);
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
  tracePolygon(ctx, poly);
  ctx.strokeStyle = 'rgba(236, 222, 198, 0.45)';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(116, 98, 76, 0.34)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Crisp white ink calligraphy matching Darshan font weight & clean stroke placement
  ctx.save();
  ctx.fillStyle = DARSHAN_PALETTE.coverInk;
  ctx.strokeStyle = DARSHAN_PALETTE.coverInk;
  ctx.shadowColor = 'rgba(255, 255, 255, 0.32)';
  ctx.shadowBlur = 2.6;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const titlePx = 212;
  const titleX = COVER_W * 0.49;
  const titleY = COVER_H * 0.56;
  ctx.font = `${titlePx}px ${fonts.latin}`;
  ctx.fillText('Devi', titleX, titleY);

  const metrics = ctx.measureText('Devi');
  const tailStartX = titleX + metrics.width * 0.48;
  const tailStartY = titleY - titlePx * 0.045;
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tailStartX, tailStartY);
  ctx.quadraticCurveTo(
    tailStartX + 115,
    tailStartY - 22,
    tailStartX + 225,
    tailStartY - 62
  );
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = `56px ${fonts.deva}`;
  ctx.fillStyle = 'rgba(251, 250, 246, 0.94)';
  ctx.fillText('देवी', COVER_W * 0.525, COVER_H * 0.675);
  ctx.restore();
}

/**
 * Paints the Devi 4-panel inner letter strip (turned upright CW):
 * clean dark gridded sheet with 3 subtle inward fold creases, 25 handwritten
 * La Belle Aurore white-ink lines, and the bottom "Sarga" signature.
 */
function paintLetterCanvas(
  ctx: CanvasRenderingContext2D,
  letterFontFamily: string
): void {
  const lt = DEVI_LETTER_DATA;

  ctx.save();
  ctx.scale(LETTER_SCALE, LETTER_SCALE);
  ctx.translate(LT_RAW_H, 0);
  ctx.rotate(Math.PI * 0.5);
  ctx.translate(-LT_X0, -LT_Y0);

  // Clean black paper sheet matching Pamphlets 1–3
  const bgGrad = ctx.createLinearGradient(LT_X0, LT_Y0, LT_X1, LT_Y1);
  bgGrad.addColorStop(0, DEVI_PALETTE.letterPaper[0]);
  bgGrad.addColorStop(1, DEVI_PALETTE.letterPaper[1]);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(LT_X0, LT_Y0, LT_RAW_W, LT_RAW_H);

  // Subtle hand-ruled square grid + 3 inward quarter-fold crease shadows
  ctx.save();
  ctx.beginPath();
  ctx.rect(LT_X0, LT_Y0, LT_RAW_W, LT_RAW_H);
  ctx.clip();

  for (const frac of [0.25, 0.5, 0.75] as const) {
    const fx = LT_X0 + frac * LT_RAW_W;
    ctx.beginPath();
    ctx.moveTo(fx, LT_Y0);
    ctx.lineTo(fx, LT_Y1);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(fx + 3, LT_Y0);
    ctx.lineTo(fx + 3, LT_Y1);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.strokeStyle = DEVI_PALETTE.gridStroke;
  ctx.lineWidth = 1.5;
  lt.V.forEach(([a, k]) => {
    ctx.beginPath();
    ctx.moveTo(a + k * (LT_Y0 - 900), LT_Y0);
    ctx.lineTo(a + k * (LT_Y1 - 900), LT_Y1);
    ctx.stroke();
  });
  lt.H.forEach((ln) => {
    ctx.beginPath();
    ctx.moveTo(LT_X0, ln[0][1]);
    ln.forEach(([px, py]) => ctx.lineTo(px, py));
    ctx.lineTo(LT_X1, ln[ln.length - 1][1]);
    ctx.stroke();
  });
  ctx.restore();

  // 25 white gel-ink lines in slender La Belle Aurore
  ctx.save();
  ctx.fillStyle = DEVI_PALETTE.ink;
  ctx.shadowColor = 'rgba(255,255,255,0.32)';
  ctx.shadowBlur = 2.4;
  ctx.textBaseline = 'alphabetic';
  const fontSize = Math.round(lt.pitch * 0.88);
  lt.lines.forEach(([bx, yt, yb], idx) => {
    const lineText = DEVI_LETTER_LINES[idx];
    if (!lineText) return;
    paintFittedHandwritingLine({
      ctx,
      text: lineText,
      x0: bx,
      x1: bx + (yb - yt),
      y: yb,
      size: fontSize,
      fontFamily: letterFontFamily,
      strokeWeight: 0.78,
      minScale: 0.5,
      maxScale: 1.25,
      rotation: -Math.PI * 0.5,
    });
  });
  ctx.restore();

  ctx.restore();
}

const SARGA_W = 640;
const SARGA_H = 360;

/**
 * Paints the authentic upright "Sarga" calligraphic signature onto a transparent canvas
 * so it can be progressively revealed by the crimson satin ribbon sweep at the bottom end.
 */
function paintSargaCanvas(ctx: CanvasRenderingContext2D): void {
  const [sx0, sy0, sx1, sy1] = DEVI_LETTER_DATA.sigBox;
  const rawW = sx1 - sx0; // 210 -> upright height
  const rawH = sy1 - sy0; // 386 -> upright width
  const pad = 28;
  const fitScale = Math.min(
    (SARGA_W - pad * 2) / rawH,
    (SARGA_H - pad * 2) / rawW
  );

  ctx.clearRect(0, 0, SARGA_W, SARGA_H);
  ctx.save();
  ctx.translate(SARGA_W * 0.5, SARGA_H * 0.5);
  ctx.scale(fitScale, fitScale);
  ctx.rotate(Math.PI * 0.5);
  ctx.translate(-(sx0 + rawW * 0.5), -(sy0 + rawH * 0.5));
  ctx.shadowColor = 'rgba(255, 248, 236, 0.45)';
  ctx.shadowBlur = 4;

  DEVI_LETTER_DATA.sig.forEach((pathStr, idx) => {
    ctx.save();
    ctx.fillStyle = `rgba(${DEVI_INK_RGB},${Math.min(1, DEVI_INK_ALPHAS[idx] + 0.14)})`;
    ctx.fill(new Path2D(pathStr), 'evenodd');
    ctx.restore();
  });

  ctx.restore();
}

/**
 * Fourth keepsake pamphlet ("Devi pamphlet"):
 * Four-panel sheet folded strictly INWARDS into a compact packet with "Devi / देवी"
 * facing up on the outer top flap. Unfurls sequentially from top flap down through
 * a 2-panel inward waterfall scroll pulled open by the crimson satin ribbon, then
 * reveals the "Sarga" signature via a randomized ribbon sweep at the bottom end.
 */
export function createDeviPamphletActor(
  initialFonts: TrikalaFonts,
  randSeed: number = Math.random()
): DeviPamphletActor {
  let activeFonts = initialFonts;
  const rng = createSeededPrng(
    Math.floor(clamp(randSeed, 0, 0.9999) * 900000) + 419
  );
  const sargaEntryXFrac = (rng() < 0.5 ? -1 : 1) * (0.72 + rng() * 0.25);
  const sargaEntryYFrac = (rng() < 0.5 ? -1 : 1) * (0.55 + rng() * 0.35);
  const sargaExitXFrac = (rng() < 0.5 ? 1 : -1) * (0.78 + rng() * 0.22);
  const sargaExitYFrac = -sargaEntryYFrac * (0.8 + rng() * 0.3);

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
    paintCardBumpMap(bumpCtx, 512, 8237);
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
    emissiveIntensity: 0.04,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });

  const letterMat = new THREE.MeshStandardMaterial({
    map: letterMap,
    bumpMap,
    bumpScale: 0.008,
    emissive: '#ffffff',
    emissiveMap: letterMap,
    emissiveIntensity: 0.04,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });
  const innerTextMask = installFoldedTextRevealMask(letterMat);

  const backDarkMat = new THREE.MeshStandardMaterial({
    color: '#18181a',
    bumpMap,
    bumpScale: 0.008,
    emissive: '#18181a',
    emissiveIntensity: 0.04,
    roughness: 0.92,
    metalness: 0.0,
  });

  const { width, panelDepth: pH, unfoldedDepth, thickness: T } = DEVI_DIMENSIONS;

  // Panel 0 (Top inward gate flap): inner (+Y) = top quarter v ∈ [0.75, 1], outer (-Y) = plain black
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

  // Panel 1 (Stationary inner anchor base): inner (+Y) = v ∈ [0.50, 0.75]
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

  // Panel 2 (Lower-mid outer cover panel): inner (+Y) = v ∈ [0.25, 0.50], outer (-Y) = Devi kraft badge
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
    // Outer cover flips via lowerMidHinge.rotation.x = -PI -> pz=pH is screen-top (v=1), pz=0 is screen-bottom (v=0)
    bottomUv: (px, pz) => [
      clamp(px / width + 0.5, 0, 1),
      clamp(pz / pH, 0, 1),
    ],
  });

  // Panel 3 (Bottom tip inward flap + Sarga): inner (+Y) = v ∈ [0, 0.25]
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

  // Panel 0 inward gate hinge (z = -pH/2): folds +PI down onto Panel 1 (black back faces upward)
  const topFlapHinge = new THREE.Group();
  topFlapHinge.position.set(0, T * 1.15, -pH * 0.5);
  topFlapHinge.rotation.x = Math.PI;
  topFlapHinge.add(panel0Mesh);

  // Center bi-fold hinge (z = +pH/2): folds (Panel 2 + folded Panel 3) -PI up over Panel 1+0
  const lowerMidHinge = new THREE.Group();
  lowerMidHinge.position.set(0, T * 4.5, pH * 0.5);
  lowerMidHinge.rotation.x = -Math.PI;
  lowerMidHinge.add(panel2Mesh);

  // Outer clasp target on the torn kraft Devi cover panel (Panel 2) for Stage 1 ribbon pull
  const topCoverAnchor = new THREE.Object3D();
  topCoverAnchor.position.set(width * 0.5, -T * 0.5, pH * 0.5);
  lowerMidHinge.add(topCoverAnchor);

  // Bottom inward gate hinge (child at far edge z = +pH of Panel 2): folds -PI inward onto Panel 2
  const bottomTipHinge = new THREE.Group();
  bottomTipHinge.position.set(0, T * 1.15, pH);
  bottomTipHinge.rotation.x = -Math.PI;
  bottomTipHinge.add(panel3Mesh);
  lowerMidHinge.add(bottomTipHinge);

  // Scroll tip anchor cleanly on the outer bottom rim pulled downward during Stage 2 unroll
  const scrollTipAnchor = new THREE.Object3D();
  scrollTipAnchor.position.set(0, T * 0.4, pH * 1.02);
  bottomTipHinge.add(scrollTipAnchor);

  // Progressive ribbon-revealed "Sarga" signature floating cleanly in the lower signature zone
  const sargaCanvas = document.createElement('canvas');
  sargaCanvas.width = SARGA_W;
  sargaCanvas.height = SARGA_H;
  const sargaCtx = sargaCanvas.getContext('2d');
  if (sargaCtx) {
    paintSargaCanvas(sargaCtx);
  }
  const sargaMap = new THREE.CanvasTexture(sargaCanvas);
  sargaMap.colorSpace = THREE.SRGBColorSpace;
  sargaMap.anisotropy = 8;

  const sargaRevealUniform = { value: 0 };
  const sargaGeo = new THREE.PlaneGeometry(0.74, 0.416);
  const sargaMat = new THREE.MeshBasicMaterial({
    map: sargaMap,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    side: THREE.FrontSide,
  });
  sargaMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSargaReveal = sargaRevealUniform;
    shader.vertexShader = `varying vec2 vSargaUv;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n  vSargaUv = uv;'
    );
    shader.fragmentShader =
      `uniform float uSargaReveal;\nvarying vec2 vSargaUv;\n${shader.fragmentShader}`.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float sargaGate = smoothstep(0.0, 0.03, uSargaReveal);
        float sargaSweep = 1.0 - smoothstep(uSargaReveal - 0.16, uSargaReveal + 0.018, vSargaUv.x);
        float sargaHotEdge = exp(-pow((vSargaUv.x - (uSargaReveal - 0.035)) / 0.085, 2.0))
          * smoothstep(0.02, 0.16, uSargaReveal)
          * (1.0 - smoothstep(0.86, 1.0, uSargaReveal));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.94, 1.0), sargaHotEdge * 0.82);
        diffuseColor.a *= sargaGate * sargaSweep;`
      );
  };
  sargaMat.customProgramCacheKey = () => 'devi-sarga-platinum-ignition-v1';

  const sargaMesh = new THREE.Mesh(sargaGeo, sargaMat);
  sargaMesh.rotation.x = -Math.PI * 0.5;
  sargaMesh.position.set(-0.04, 0.01, pH * 0.62);
  sargaMesh.renderOrder = 14;
  sargaMesh.visible = false;
  bottomTipHinge.add(sargaMesh);

  const sargaStartAnchor = new THREE.Object3D();
  sargaStartAnchor.position.set(-0.46, 0.016, pH * 0.8);
  bottomTipHinge.add(sargaStartAnchor);

  const sargaEndAnchor = new THREE.Object3D();
  sargaEndAnchor.position.set(0.36, 0.016, pH * 0.8);
  bottomTipHinge.add(sargaEndAnchor);

  const foldOffsetGroup = new THREE.Group();
  foldOffsetGroup.add(panel1Mesh);
  foldOffsetGroup.add(topFlapHinge);
  foldOffsetGroup.add(lowerMidHinge);

  const rootGroup = new THREE.Group();
  rootGroup.add(foldOffsetGroup);

  // Seated strictly above Threshold (#5, top ~0.0835) and beneath Flute (#3, bottom ~0.128)
  const trayRestAnchor = new THREE.Group();
  trayRestAnchor.position.set(0.0, 0.092, 0.02);
  trayRestAnchor.quaternion.setFromEuler(new THREE.Euler(0.0, 0.032, 0.0));

  const flightRig = createPamphletFlightRig({
    width,
    foldedDepth: pH,
    unfoldedDepth,
    foldedWidthFitFraction: 0.48,
    foldedHeightFitFraction: 0.52,
    readWindowDepth: 1.34,
    widthFitFraction: 0.9,
    heightFitFraction: 0.92,
    flutterX: 0.12,
    flutterRoll: -0.1,
    settledRoll: 0.008,
    flyOff: {
      nudgeRightFrac: -0.06,
      nudgeUpFrac: 0.06,
      nudgeRoll: 0.08,
      nudgeYaw: 0.06,
      exitRightFrac: -1.35,
      exitUpFrac: 1.38,
      exitBackZ: 0.65,
      exitRoll: 0.42,
      exitPitch: 0.25,
      exitYaw: 0.3,
    },
    constellationSlot: CONSTELLATION_SLOTS.devi,
    burstIndex: 3,
  });

  let smoothUnfold = 0;
  let smoothSarga = 0;

  return {
    trayRestAnchor,
    group: rootGroup,
    topCoverAnchor,
    scrollTipAnchor,
    sargaStartAnchor,
    sargaEndAnchor,
    sargaEntryXFrac,
    sargaEntryYFrac,
    sargaExitXFrac,
    sargaExitYFrac,
    setFonts: (fonts: TrikalaFonts) => {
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
      const target = stage.fourthUnfoldProgress;
      smoothUnfold =
        target >= 0.9995 && smoothUnfold > 0.996
          ? 1
          : target <= 0.0005 && smoothUnfold < 0.002
            ? 0
            : damp(smoothUnfold, target, 7.0, dt);

      const sargaTarget = stage.sargaRevealProgress;
      smoothSarga =
        sargaTarget >= 0.9995 && smoothSarga > 0.996
          ? 1
          : sargaTarget <= 0.0005 && smoothSarga < 0.002
            ? 0
            : damp(smoothSarga, sargaTarget, 7.5, dt);

      // Stage 1: center bi-fold opens Panel 2 downward revealing Photo 2's inward kissing doors (Panel 0 & Panel 3)
      // Stage 2: top gate (Panel 0) & bottom gate (Panel 3) swing open symmetrically into the 4-panel sheet
      const openMid = smoothstep(smoothUnfold / 0.44);
      const openGates = smoothstep((smoothUnfold - 0.36) / 0.62);
      innerTextMask.setReveal(clamp((openMid - 0.04) / 0.16, 0, 1));

      lowerMidHinge.rotation.x = -Math.PI * (1 - openMid);
      lowerMidHinge.position.y = T * 4.5 * (1 - openMid);

      topFlapHinge.rotation.x = Math.PI * (1 - openGates);
      topFlapHinge.position.y = T * 1.15 * (1 - openGates);

      bottomTipHinge.rotation.x = -Math.PI * (1 - openGates);
      bottomTipHinge.position.y = T * 1.15 * (1 - openGates);

      const fadeOpacity = computeConstellationOpacity(
        stage.tenthCardJourneyProgress
      );
      const wipeMix = clamp((smoothSarga - 0.22) / 0.50, 0, 1);
      sargaRevealUniform.value = wipeMix * 1.18;
      sargaMat.opacity = fadeOpacity;
      sargaMesh.visible =
        openGates > 0.85 &&
        sargaRevealUniform.value > 0.004 &&
        fadeOpacity > 0.005;

      // Keep closed packet, intermediate Photo-2 gatefold [-0.5pH..+1.5pH], and full 4-panel sheet centered
      foldOffsetGroup.position.z = -0.5 * pH * openMid;

      const avgOpen = openMid * 0.45 + openGates * 0.55;
      flightRig.updateTransform({
        object: rootGroup,
        materials: [coverMat, letterMat, backDarkMat],
        trayRestAnchor,
        camera,
        liftProgress: stage.fourthLiftProgress,
        unfoldProgress: avgOpen,
        readPanProgress: stage.fourthReadPanProgress,
        flyOffProgress: stage.fourthFlyOffProgress,
        elapsed,
        fadeOpacity,
        stage,
      });
    },
    dispose: () => {
      flightRig.dispose();
      panel0Geo.dispose();
      panel1Geo.dispose();
      panel2Geo.dispose();
      panel3Geo.dispose();
      sargaGeo.dispose();
      coverMat.dispose();
      letterMat.dispose();
      backDarkMat.dispose();
      sargaMat.dispose();
      coverMap.dispose();
      letterMap.dispose();
      sargaMap.dispose();
      bumpMap.dispose();
    },
  };
}
