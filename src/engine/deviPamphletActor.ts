import * as THREE from 'three';
import { clamp, damp } from '@/lib/asciiRamp';
import {
  DEVI_COVER_DATA,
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
import {
  buildCardSlabGeometry,
  createPamphletFlightRig,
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
  setLetterFont: (fontFamily: string) => void;
  update: (params: {
    dt: number;
    elapsed: number;
    stage: ScrollStageState;
    camera: THREE.PerspectiveCamera;
  }) => void;
  dispose: () => void;
}

const [CK_X0, CK_Y0, CK_X1, CK_Y1] = DEVI_COVER_DATA.cardBox;
const CK_RAW_W = CK_X1 - CK_X0; // 798
const CK_RAW_H = CK_Y1 - CK_Y0; // 1063
const COVER_SCALE = 1.3;
const COVER_W = Math.round(CK_RAW_H * COVER_SCALE); // 1382 (rotated CCW upright)
const COVER_H = Math.round(CK_RAW_W * COVER_SCALE); // 1037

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

/**
 * Paints the Devi cover face (turned upright CCW):
 * smooth matte black cardstock (#242427 -> #19191b) holding a torn brown kraft
 * square strip signed "Devi / देवी" in layered white ink.
 */
function paintCoverCanvas(ctx: CanvasRenderingContext2D): void {
  const rnd = createSeededPrng(7104);

  ctx.save();
  ctx.scale(COVER_SCALE, COVER_SCALE);
  ctx.translate(0, CK_RAW_W);
  ctx.rotate(-Math.PI * 0.5);
  ctx.translate(-CK_X0, -CK_Y0);

  // Smooth dark charcoal cover cardstock (no speckle grain)
  const cardGrad = ctx.createLinearGradient(CK_X0, CK_Y0, CK_X1, CK_Y1);
  cardGrad.addColorStop(0, DEVI_PALETTE.card[0]);
  cardGrad.addColorStop(1, DEVI_PALETTE.card[1]);
  ctx.fillStyle = cardGrad;
  ctx.fillRect(CK_X0, CK_Y0, CK_RAW_W, CK_RAW_H);

  ctx.save();
  tracePolygon(ctx, DEVI_COVER_DATA.card);
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Torn brown kraft square strip with drop shadow & authentic craft fibers
  const [kx0, ky0, kx1, ky1] = DEVI_COVER_DATA.kraftBox;
  const kraftGrad = ctx.createLinearGradient(kx0, ky0, kx1, ky1);
  kraftGrad.addColorStop(0, DEVI_PALETTE.kraft[0]);
  kraftGrad.addColorStop(1, DEVI_PALETTE.kraft[1]);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = kraftGrad;
  tracePolygon(ctx, DEVI_COVER_DATA.kraft);
  ctx.fill();
  ctx.restore();

  ctx.save();
  tracePolygon(ctx, DEVI_COVER_DATA.kraft);
  ctx.clip();
  const kw = kx1 - kx0;
  const kh = ky1 - ky0;
  for (let i = 0; i < Math.round(kw * kh * 0.0032); i++) {
    ctx.fillStyle = `rgba(82,66,46,${rnd() * 0.3})`;
    ctx.fillRect(
      kx0 + rnd() * kw,
      ky0 + rnd() * kh,
      1 + rnd() * 1.5,
      1 + rnd() * 1.5
    );
  }
  ctx.lineWidth = 1;
  for (let i = 0; i < Math.round(kw * kh * 0.0004); i++) {
    const ax = kx0 + rnd() * kw;
    const ay = ky0 + rnd() * kh;
    const len = 3 + rnd() * 8;
    const ang = rnd() * Math.PI * 2;
    ctx.strokeStyle = `rgba(226,214,192,${0.12 + rnd() * 0.22})`;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + Math.cos(ang) * len, ay + Math.sin(ang) * len);
    ctx.stroke();
  }

  ctx.lineJoin = 'round';
  tracePolygon(ctx, DEVI_COVER_DATA.kraft);
  ctx.strokeStyle = 'rgba(224,210,186,0.55)';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,104,82,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Four nested white-ink SVG tone passes for "Devi / देवी"
  DEVI_COVER_DATA.levels.forEach((pathStr, idx) => {
    ctx.save();
    ctx.fillStyle = `rgba(${DEVI_INK_RGB},${DEVI_INK_ALPHAS[idx]})`;
    ctx.shadowColor = 'rgba(255,255,255,0.25)';
    ctx.shadowBlur = 1.5;
    ctx.fill(new Path2D(pathStr), 'evenodd');
    ctx.restore();
  });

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
  initialLetterFont: string,
  randSeed: number = Math.random()
): DeviPamphletActor {
  let activeLetterFont = initialLetterFont;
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
    paintCoverCanvas(coverCtx);
  }

  const letterCanvas = document.createElement('canvas');
  letterCanvas.width = LETTER_W;
  letterCanvas.height = LETTER_H;
  const letterCtx = letterCanvas.getContext('2d');
  if (letterCtx) {
    paintLetterCanvas(letterCtx, activeLetterFont);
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

  [panel0Mesh, panel1Mesh, panel2Mesh, panel3Mesh].forEach((m, idx) => {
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
        float sargaSweep = 1.0 - smoothstep(uSargaReveal - 0.14, uSargaReveal + 0.02, vSargaUv.x);
        float sargaEmber = exp(-pow((vSargaUv.x - (uSargaReveal - 0.04)) / 0.09, 2.0))
          * smoothstep(0.02, 0.18, uSargaReveal)
          * (1.0 - smoothstep(0.86, 1.0, uSargaReveal));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.76, 0.32), sargaEmber * 0.65);
        diffuseColor.a *= sargaGate * sargaSweep;`
      );
  };
  sargaMat.customProgramCacheKey = () => 'devi-sarga-ember-reveal-v2';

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

  // Seated strictly above Threshold/Bindi and beneath Flute
  const trayRestAnchor = new THREE.Group();
  trayRestAnchor.position.set(0.0, 0.041, 0.02);
  trayRestAnchor.quaternion.setFromEuler(new THREE.Euler(0.0, 0.032, 0.0));

  const flightRig = createPamphletFlightRig({
    width,
    foldedDepth: pH,
    unfoldedDepth,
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
    setLetterFont: (fontFamily: string) => {
      activeLetterFont = fontFamily;
      if (letterCtx) {
        paintLetterCanvas(letterCtx, activeLetterFont);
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

      lowerMidHinge.rotation.x = -Math.PI * (1 - openMid);
      lowerMidHinge.position.y = T * 4.5 * (1 - openMid);

      topFlapHinge.rotation.x = Math.PI * (1 - openGates);
      topFlapHinge.position.y = T * 1.15 * (1 - openGates);

      bottomTipHinge.rotation.x = -Math.PI * (1 - openGates);
      bottomTipHinge.position.y = T * 1.15 * (1 - openGates);

      const fadeOpacity = computeConstellationOpacity(
        stage.tenthCardJourneyProgress
      );
      const wipeMix = clamp((smoothSarga - 0.24) / 0.48, 0, 1);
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
