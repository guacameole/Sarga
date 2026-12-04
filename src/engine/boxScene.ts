import * as THREE from 'three';
import { createAnkletGestureActor } from './ankletGestureActor';
import { createBinduApertureActor } from './binduApertureActor';
import { createBoxOpeningGlowActor } from './boxOpeningGlowActor';
import { createCelestialBackdropActor } from './celestialBackdropActor';
import { createChakraRevealActor } from './chakraRevealActor';
import {
  computeDarshanFlightPoint,
  computeDarshanSanctuaryDist,
  createDarshanPamphletActor,
  DARSHAN_SANCTUARY_CENTER,
} from './darshanPamphletActor';
import { createDeviPamphletActor } from './deviPamphletActor';
import { createDiyaFlameActor } from './diyaFlameActor';
import { createDuskPamphletActor } from './duskPamphletActor';
import { createDuskVeilActor } from './duskVeilActor';
import { createEyeBlinkActor } from './eyeBlinkActor';
import { createFacePamphletActor } from './facePamphletActor';
import { createFlutePamphletActor } from './flutePamphletActor';
import { createGoldenThreadActor } from './goldenThreadActor';
import { createKraftTextures } from './kraftTexture';
import { createLegPamphletActor } from './legPamphletActor';
import { createLotusPamphletActor } from './lotusPamphletActor';
import { createLotusRipActor } from './lotusRipActor';
import { createMailerBoxModel } from './mailerBoxGeometry';
import { createPeacockFeatherActor } from './peacockFeatherActor';
import { createRibbonActor } from './ribbonActor';
import { createSignatureEpilogueActor, EPILOGUE_CENTER } from './signatureEpilogueActor';
import { createSpacePrologueActor } from './spacePrologueActor';
import { createThresholdPamphletActor } from './thresholdPamphletActor';
import {
  createTrikalaPamphletActor,
  type TrikalaFonts,
} from './trikalaPamphletActor';
import { createTwoPointsPamphletActor } from './twoPointsPamphletActor';
import { clamp, damp, nearestAngleTarget } from '@/lib/asciiRamp';
import { computeTuckTopKinematics } from '@/lib/boxKinematics';
import { computeCinematicCameraOffset } from '@/lib/constellationTour';
import { computeOpeningCameraOffset } from '@/lib/openingBurst';
import { computeSpacePrologueFrame } from '@/lib/spacePrologue';
import { DUSK_DIMENSIONS } from '@/lib/duskPamphletData';
import { FACE_DIMENSIONS } from '@/lib/facePamphletData';
import { FLUTE_DIMENSIONS } from '@/lib/flutePamphletData';
import { LEG_DIMENSIONS } from '@/lib/legPamphletData';
import { LOTUS_DIMENSIONS } from '@/lib/lotusPamphletData';
import { computeScrollStage, type ScrollStageState } from '@/lib/scrollTimeline';
import { THRESHOLD_DIMENSIONS } from '@/lib/thresholdPamphletData';
import { TWO_POINTS_DIMENSIONS } from '@/lib/twoPointsPamphletData';

export interface BoxSceneController {
  setScrollProgress: (progress: number) => void;
  setPointerNormalized: (nx: number, ny: number) => void;
  resetPointer: () => void;
  getScrollStage: () => ScrollStageState;
  papersAnchor: THREE.Group;
  dispose: () => void;
}

interface InteriorMote {
  mesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  speed: number;
  phase: number;
}

function createInteriorMotes(): {
  group: THREE.Group;
  motes: InteriorMote[];
  material: THREE.MeshBasicMaterial;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.009, 6, 6);
  const material = new THREE.MeshBasicMaterial({
    color: '#ffdf9e',
    transparent: true,
    opacity: 0,
  });
  const motes: InteriorMote[] = [];

  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2 * 1.618 + 0.28;
    const radius = 0.16 + ((i * 7) % 11) * 0.064;
    const baseX = Math.cos(angle) * radius;
    const baseZ = Math.sin(angle) * radius * 0.84;
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(baseX, -0.1, baseZ);
    group.add(mesh);

    motes.push({
      mesh,
      baseX,
      baseZ,
      speed: 0.34 + (i % 5) * 0.075,
      phase: i * 0.83,
    });
  }

  return {
    group,
    motes,
    material,
    dispose: () => {
      geo.dispose();
      material.dispose();
    },
  };
}

/**
 * Generates a compact procedural studio softbox environment map so paperboard
 * bevels, corner tape, and torn paper pick up realistic warm/cool studio wrap.
 */
function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#090705');

  const cardGeo = new THREE.PlaneGeometry(6, 4);
  const keyCardMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.5, 2.35, 2.15),
    side: THREE.DoubleSide,
  });
  const keyCard = new THREE.Mesh(cardGeo, keyCardMat);
  keyCard.position.set(-4, 5.5, 4);
  keyCard.lookAt(0, 0, 0);

  const fillCardMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.95, 1.05, 1.18),
    side: THREE.DoubleSide,
  });
  const fillCard = new THREE.Mesh(cardGeo, fillCardMat);
  fillCard.position.set(6, 2.2, 3.2);
  fillCard.lookAt(0, 0, 0);

  const rimCardMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.1, 1.75, 1.3),
    side: THREE.DoubleSide,
  });
  const rimCard = new THREE.Mesh(cardGeo, rimCardMat);
  rimCard.position.set(1.5, 4.2, -5.5);
  rimCard.lookAt(0, 0, 0);

  envScene.add(keyCard, fillCard, rimCard);

  const envRT = pmrem.fromScene(envScene, 0.045);

  cardGeo.dispose();
  keyCardMat.dispose();
  fillCardMat.dispose();
  rimCardMat.dispose();
  pmrem.dispose();

  return envRT;
}

function readCssFont(variableName: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(variableName)
    .trim();
  return value || fallback;
}

/**
 * Mounts and runs the full-viewport WebGL2 solid 3D studio renderer for the
 * 10 x 10 x 3 cm corrugated kraft paper box, cast/contact shadows, studio
 * lighting, and the single torn-edge handwritten note inside it.
 */
export function mountAsciiBoxScene(
  canvas: HTMLCanvasElement,
  onStageChange?: (stage: ScrollStageState) => void
): BoxSceneController {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.autoClear = false;
  renderer.setClearColor('#000000', 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene3d = new THREE.Scene();
  // Transparent clear reveals Krishna-neel temple-night CSS gradient & mandala behind the box.

  const studioEnv = createStudioEnvironment(renderer);
  scene3d.environment = studioEnv.texture;

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 90);
  let baseCamDist = 8.6;
  camera.position.set(0, 2.2, 8.3);
  camera.lookAt(0, 0.06, 0);

  const hemiLight = new THREE.HemisphereLight('#faf6f0', '#211c16', 0.72);
  scene3d.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#fffcf7', 2.4);
  keyLight.position.set(-2.3, 4.3, 4.7);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.camera.left = -2.5;
  keyLight.shadow.camera.right = 2.5;
  keyLight.shadow.camera.top = 2.5;
  keyLight.shadow.camera.bottom = -2.5;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.015;
  keyLight.shadow.radius = 2.4;
  scene3d.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#c7d4ec', 0.78);
  fillLight.position.set(3.9, 2.0, 2.9);
  scene3d.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#ffdfb0', 1.45);
  rimLight.position.set(1.5, 3.6, -4.4);
  scene3d.add(rimLight);

  const textures = createKraftTextures();
  const boxParts = createMailerBoxModel(textures);
  scene3d.add(boxParts.root);

  const readTrikalaFonts = (): TrikalaFonts => ({
    letter: readCssFont(
      '--font-trikala-letter',
      '"La Belle Aurore", "Homemade Apple", cursive'
    ),
    latin: readCssFont(
      '--font-trikala-latin',
      '"Mrs Saint Delafield", "Mr De Haviland", cursive'
    ),
    deva: readCssFont(
      '--font-trikala-deva',
      '"Kalam", "Noto Sans Devanagari", sans-serif'
    ),
  });

  const readTwoPointsPoemFont = (): string =>
    readCssFont(
      '--font-trikala-letter',
      '"La Belle Aurore", "Homemade Apple", cursive'
    );

  const trikalaPamphlet = createTrikalaPamphletActor(readTrikalaFonts());
  boxParts.papersAnchor.add(trikalaPamphlet.trayRestAnchor);
  scene3d.add(trikalaPamphlet.group);

  const twoPointsPamphlet = createTwoPointsPamphletActor(
    readTwoPointsPoemFont()
  );
  boxParts.papersAnchor.add(twoPointsPamphlet.trayRestAnchor);
  scene3d.add(twoPointsPamphlet.group);

  const flutePamphlet = createFlutePamphletActor(readTwoPointsPoemFont());
  boxParts.papersAnchor.add(flutePamphlet.trayRestAnchor);
  scene3d.add(flutePamphlet.group);

  const thresholdPamphlet = createThresholdPamphletActor(
    readTwoPointsPoemFont()
  );
  boxParts.papersAnchor.add(thresholdPamphlet.trayRestAnchor);
  scene3d.add(thresholdPamphlet.group);

  const facePamphlet = createFacePamphletActor(readTwoPointsPoemFont());
  boxParts.papersAnchor.add(facePamphlet.trayRestAnchor);
  scene3d.add(facePamphlet.group);

  const duskPamphlet = createDuskPamphletActor(readTwoPointsPoemFont());
  boxParts.papersAnchor.add(duskPamphlet.trayRestAnchor);
  scene3d.add(duskPamphlet.group);

  const legPamphlet = createLegPamphletActor(readTwoPointsPoemFont());
  boxParts.papersAnchor.add(legPamphlet.trayRestAnchor);
  scene3d.add(legPamphlet.group);

  const lotusPamphlet = createLotusPamphletActor(readTwoPointsPoemFont());
  boxParts.papersAnchor.add(lotusPamphlet.trayRestAnchor);
  scene3d.add(lotusPamphlet.group);

  const darshanPamphlet = createDarshanPamphletActor(readTrikalaFonts());
  boxParts.papersAnchor.add(darshanPamphlet.trayRestAnchor);
  scene3d.add(darshanPamphlet.sanctuaryAnchor);
  scene3d.add(darshanPamphlet.group);

  const deviPamphlet = createDeviPamphletActor(readTrikalaFonts());
  boxParts.papersAnchor.add(deviPamphlet.trayRestAnchor);
  scene3d.add(deviPamphlet.group);

  const peacockFeather = createPeacockFeatherActor();
  scene3d.add(peacockFeather.group);

  const goldenThread = createGoldenThreadActor();
  scene3d.add(goldenThread.group);

  const diyaFlame = createDiyaFlameActor();
  scene3d.add(diyaFlame.group);

  const binduAperture = createBinduApertureActor();
  scene3d.add(binduAperture.group);

  const eyeBlink = createEyeBlinkActor();
  scene3d.add(eyeBlink.group);

  const duskVeil = createDuskVeilActor();
  scene3d.add(duskVeil.group);

  const ankletGesture = createAnkletGestureActor();
  scene3d.add(ankletGesture.group);

  const lotusRip = createLotusRipActor();
  scene3d.add(lotusRip.group);

  const chakraReveal = createChakraRevealActor();
  scene3d.add(chakraReveal.group);
  scene3d.add(chakraReveal.light);

  const signatureEpilogue = createSignatureEpilogueActor(readTrikalaFonts().latin);
  scene3d.add(signatureEpilogue.group);

  const ribbon = createRibbonActor();
  boxParts.root.add(ribbon.boxAttachAnchor);
  scene3d.add(ribbon.group);

  const celestialBackdrop = createCelestialBackdropActor();
  scene3d.add(celestialBackdrop.group);

  const spacePrologue = createSpacePrologueActor();
  scene3d.add(spacePrologue.group, spacePrologue.light);

  const motesBundle = createInteriorMotes();
  boxParts.baseGroup.add(motesBundle.group);

  const openingGlow = createBoxOpeningGlowActor();
  boxParts.baseGroup.add(
    openingGlow.group,
    openingGlow.light,
    openingGlow.light.target
  );

  if (typeof document !== 'undefined' && document.fonts) {
    const fonts = readTrikalaFonts();
    const twoPointsFont = readTwoPointsPoemFont();
    void Promise.allSettled([
      document.fonts.load(`78px ${fonts.letter}`, 'What'),
      document.fonts.load(`150px ${fonts.latin}`, 'Trikala'),
      document.fonts.load(`58px ${fonts.deva}`, 'त्रिकाला'),
      document.fonts.load(`88px ${twoPointsFont}`, 'Two points'),
      document.fonts.load(`103px ${twoPointsFont}`, 'He plays'),
      document.fonts.load(`56px ${twoPointsFont}`, 'First, the point'),
      document.fonts.load(`56px ${twoPointsFont}`, 'Now closer,'),
      document.fonts.load(`56px ${twoPointsFont}`, 'No cloth, no veil'),
      document.fonts.load(`55px ${twoPointsFont}`, 'The long bare line'),
      document.fonts.load(`55px ${twoPointsFont}`, 'One slender stem'),
      document.fonts.load(`212px ${fonts.latin}`, 'Devi'),
      document.fonts.load(`56px ${fonts.deva}`, 'देवी'),
      document.fonts.load(`52px ${twoPointsFont}`, 'Devi (noun)'),
      document.fonts.load(`176px ${fonts.latin}`, 'Darshan'),
      document.fonts.load(`44px ${fonts.deva}`, 'दर्शन'),
      document.fonts.load(`56px ${twoPointsFont}`, 'My love,'),
      document.fonts.load(`148px ${fonts.latin}`, 'Ahammed Yusuf B'),
      document.fonts.ready,
    ]).then(() => {
      if (!disposed) {
        const latestFonts = readTrikalaFonts();
        trikalaPamphlet.setFonts(latestFonts);
        const poemFont = readTwoPointsPoemFont();
        twoPointsPamphlet.setPoemFont(poemFont);
        flutePamphlet.setPoemFont(poemFont);
        thresholdPamphlet.setPoemFont(poemFont);
        facePamphlet.setPoemFont(poemFont);
        duskPamphlet.setPoemFont(poemFont);
        legPamphlet.setPoemFont(poemFont);
        lotusPamphlet.setPoemFont(poemFont);
        darshanPamphlet.setFonts(latestFonts);
        signatureEpilogue.setSignatureFont(latestFonts.latin);
        deviPamphlet.setFonts(latestFonts);
      }
    });
  }

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const PROLOGUE_DURATION_SEC = 13.5;

  let targetScrollProgress = 0;
  let smoothScrollProgress = 0;
  let wasOpening = false;
  let currentStage: ScrollStageState = computeScrollStage(
    0,
    prefersReducedMotion ? 1 : 0
  );

  let pointerTargetX = 0;
  let pointerTargetY = 0;
  let pointerX = 0;
  let pointerY = 0;
  let rotY = 0.42;
  let rotX = 0.24;
  let rotZ = 0;
  let settleYawTarget = 0.42;
  let elapsed = 0;
  let lastTime = performance.now();
  let rafId = 0;
  let disposed = false;

  const boxCamPos = new THREE.Vector3();
  const boxLookTarget = new THREE.Vector3();
  const trayDarshanWorld = new THREE.Vector3();
  const darshanPoint = new THREE.Vector3();
  const camSplineCtrlPts = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  const darshanCamCurve = new THREE.CatmullRomCurve3(
    camSplineCtrlPts,
    false,
    'centripetal',
    0.5
  );
  const epCamCtrlPts = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  const epLookCtrlPts = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  const epilogueCamCurve = new THREE.CatmullRomCurve3(
    epCamCtrlPts,
    false,
    'centripetal',
    0.5
  );
  const epilogueLookCurve = new THREE.CatmullRomCurve3(
    epLookCtrlPts,
    false,
    'centripetal',
    0.5
  );
  const finalLookTarget = new THREE.Vector3();

  const resize = () => {
    if (disposed) return;
    const widthCss = Math.max(1, canvas.clientWidth || window.innerWidth);
    const heightCss = Math.max(1, canvas.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    renderer.setPixelRatio(dpr);
    renderer.setSize(widthCss, heightCss, false);

    const aspect = widthCss / Math.max(1, heightCss);
    camera.aspect = aspect;
    baseCamDist = aspect < 0.85 ? clamp(7.6 / aspect, 8.6, 15.5) : 8.6;
    camera.updateProjectionMatrix();
  };

  const resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(canvas);
  resize();

  const animate = (now: number) => {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);

    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;

    const autoPrologueProgress = prefersReducedMotion
      ? 1
      : clamp(elapsed / PROLOGUE_DURATION_SEC, 0, 1);
    const effectiveScrollTarget =
      autoPrologueProgress < 0.996 ? 0 : targetScrollProgress;
    smoothScrollProgress =
      autoPrologueProgress < 0.996
        ? 0
        : damp(smoothScrollProgress, effectiveScrollTarget, 7.2, dt);
    const stage = computeScrollStage(smoothScrollProgress, autoPrologueProgress);
    currentStage = stage;

    const k = computeTuckTopKinematics(stage.boxOpenProgress);

    pointerX = damp(pointerX, pointerTargetX, 6.5, dt);
    pointerY = damp(pointerY, pointerTargetY, 6.5, dt);

    const motionScale = prefersReducedMotion ? 0.12 : 1.0;

    const isOpeningOrOpen =
      stage.ribbonUnwrapProgress > 0.03 || stage.boxOpenProgress > 0.03;
    if (isOpeningOrOpen && !wasOpening) {
      const optionA = nearestAngleTarget(rotY, 0.42);
      const optionB = nearestAngleTarget(rotY, -0.42);
      settleYawTarget =
        Math.abs(optionA - rotY) <= Math.abs(optionB - rotY) ? optionA : optionB;
    }
    wasOpening = isOpeningOrOpen;

    const spinT = clamp((stage.boxRevealProgress - 0.72) / 0.28, 0, 1);
    const rotSpinGate = spinT * spinT * (3 - 2 * spinT);

    if (!isOpeningOrOpen) {
      rotY += dt * 0.34 * rotSpinGate * motionScale;
      const targetRotX =
        0.24 + Math.sin(elapsed * 0.72) * 0.045 * rotSpinGate * motionScale;
      const targetRotZ =
        Math.sin(elapsed * 0.54) * 0.028 * rotSpinGate * motionScale;
      rotX = damp(rotX, targetRotX, 4.5, dt);
      rotZ = damp(rotZ, targetRotZ, 4.5, dt);
    } else {
      rotY = damp(rotY, settleYawTarget, 4.2, dt);
      rotX = damp(rotX, k.boxTiltPitchRad * 0.45, 4.5, dt);
      rotZ = damp(rotZ, 0, 4.5, dt);
    }

    const floatY = Math.sin(elapsed * 1.15) * 0.05 * rotSpinGate * motionScale;
    const shakeAmp = stage.boxShakeProgress * motionScale;
    const shakeX =
      shakeAmp > 0.002 ? Math.sin(elapsed * 46) * 0.048 * shakeAmp : 0;
    const shakeY =
      shakeAmp > 0.002 ? Math.cos(elapsed * 54) * 0.032 * shakeAmp : 0;
    const shakeZ =
      shakeAmp > 0.002 ? Math.sin(elapsed * 39 + 1.1) * 0.042 * shakeAmp : 0;

    boxParts.root.position.y =
      floatY * (1 - stage.boxOpenProgress * 0.7) -
      stage.boxOpenProgress * 0.65 +
      shakeY;
    boxParts.root.rotation.set(
      rotX + pointerY * 0.12 + shakeX,
      rotY + pointerX * 0.2,
      rotZ + shakeZ
    );

    boxParts.lidHingePivot.rotation.x = -k.lidHingeAngleRad;
    boxParts.frontFlapPivot.rotation.x = -k.frontFlapAngleRad;
    boxParts.leftWingPivot.rotation.z = k.sideWingFoldRad;
    boxParts.rightWingPivot.rotation.z = -k.sideWingFoldRad;

    const elevRatio = clamp(k.cameraElevationOffset / 0.42, 0, 1);
    const camPitch = 0.26 + elevRatio * 0.28;
    const camDist = baseCamDist + k.cameraDistanceOffset * 2.4;
    const lookY = 0.04 + elevRatio * 0.26;
    const camOffset = computeCinematicCameraOffset(stage);
    const openCam = computeOpeningCameraOffset(stage, elapsed, motionScale);
    boxCamPos.set(
      camOffset.offsetX * motionScale + openCam.offsetX,
      lookY +
      Math.sin(camPitch) * camDist +
      camOffset.offsetY * motionScale +
      openCam.offsetY,
      Math.cos(camPitch) * camDist +
      camOffset.offsetZ * motionScale +
      openCam.offsetZ
    );
    boxLookTarget.set(
      camOffset.lookX * motionScale + openCam.lookX,
      lookY + camOffset.lookY * motionScale + openCam.lookY,
      camOffset.lookZ * motionScale
    );

    const inPrologue = stage.prologueProgress < 0.996;
    const boxReveal = stage.boxRevealProgress;
    const boxGlowBloom = boxReveal < 0.995 ? Math.sin(boxReveal * Math.PI) * 0.95 : 0;
    boxParts.root.visible = boxReveal > 0.005;
    boxParts.root.scale.setScalar(1);
    boxParts.setPrologueGlowReveal(boxReveal, boxGlowBloom);
    hemiLight.intensity = 0.72 * (0.2 + 0.8 * boxReveal);
    keyLight.intensity = 2.4 * (0.2 + 0.8 * boxReveal);
    fillLight.intensity = 0.78 * (0.2 + 0.8 * boxReveal);
    rimLight.intensity = 1.45 * (0.2 + 0.8 * boxReveal);

    boxParts.interiorLight.intensity = k.interiorLightIntensity * 0.55 * boxReveal;
    boxParts.root.updateMatrixWorld(true);

    const prologueFrame = computeSpacePrologueFrame(
      stage.prologueProgress,
      boxCamPos,
      boxLookTarget
    );

    const journeyU = stage.tenthCardJourneyProgress;
    const epFovBoost =
      Math.sin(stage.epilogueCameraProgress * Math.PI) * 5.2 * motionScale;
    const targetFov =
      35 +
      (camOffset.fovDelta * motionScale + openCam.fovDelta) *
      (journeyU > 0.001 ? clamp(1 - journeyU * 4, 0, 1) : 1) +
      (inPrologue ? prologueFrame.fovDelta * motionScale : 0) +
      epFovBoost;
    if (Math.abs(camera.fov - targetFov) > 0.005) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
    if (journeyU > 0.001) {
      darshanPamphlet.trayRestAnchor.getWorldPosition(trayDarshanWorld);
      computeDarshanFlightPoint(journeyU, trayDarshanWorld, darshanPoint);

      const sanctuaryDist = computeDarshanSanctuaryDist(
        camera.aspect,
        stage.tenthFinaleSettleProgress
      );

      // 5-stage cosmic camera chase:
      // C0 -> C1: zooms OUT wider & upward (+3.3 Z back, +1.5 Y) while Darshan lifts high clear of box
      // C1 -> C2: sweeping wide chase behind Darshan across starlight sky
      // C2 -> C3 -> C4: gently settles into moderate sanctuary framing (never zoomed too tight)
      camSplineCtrlPts[0].copy(boxCamPos);
      camSplineCtrlPts[1].set(
        -0.45,
        boxCamPos.y + 1.5,
        boxCamPos.z + 3.3
      );
      camSplineCtrlPts[2].set(-1.6, 6.2, 3.0);
      camSplineCtrlPts[3].set(1.5, 7.6, -8.5);
      camSplineCtrlPts[4].set(
        DARSHAN_SANCTUARY_CENTER.x + pointerX * 0.14 * motionScale,
        DARSHAN_SANCTUARY_CENTER.y + pointerY * 0.09 * motionScale,
        DARSHAN_SANCTUARY_CENTER.z + sanctuaryDist
      );

      darshanCamCurve.getPoint(journeyU, camera.position);

      const lookRaw = clamp((journeyU - 0.06) / 0.64, 0, 1);
      const lookBlend = lookRaw * lookRaw * (3 - 2 * lookRaw);
      finalLookTarget.lerpVectors(boxLookTarget, darshanPoint, lookBlend);

      const epCamU = stage.epilogueCameraProgress;
      let epBankRoll = 0;
      if (epCamU > 0.001) {
        const epDist =
          camera.aspect < 0.85 ? clamp(3.3 / camera.aspect, 3.8, 6.2) : 4.2;
        const pushInU = stage.signatureRevealProgress;
        const sigPushDist =
          pushInU * pushInU * (3 - 2 * pushInU) * (camera.aspect < 0.85 ? 0.36 : 0.48);
        const sweepSide = camera.aspect < 0.85 ? 1.05 : 1.45;
        const cx = EPILOGUE_CENTER.x;
        const cz = EPILOGUE_CENTER.z;
        const dy = DARSHAN_SANCTUARY_CENTER.y;
        const ey = EPILOGUE_CENTER.y;

        // Beat 1 -> Beat 2 -> Beat 3:
        // E0 (Darshan) -> E1 (Centered gentle pullback watching Darshan & Chakra merge into starlight) ->
        // E2 (Sweeping crane ascent following the ribbon emerging from that light) -> E3 (Zenith arc) -> E4 (Signature push-in)
        epCamCtrlPts[0].set(
          DARSHAN_SANCTUARY_CENTER.x + pointerX * 0.14 * motionScale,
          dy + pointerY * 0.09 * motionScale,
          DARSHAN_SANCTUARY_CENTER.z + sanctuaryDist
        );
        epCamCtrlPts[1].set(
          cx + sweepSide * 0.25,
          dy + 0.35,
          cz + sanctuaryDist + 1.15
        );
        epCamCtrlPts[2].set(
          cx + sweepSide,
          THREE.MathUtils.lerp(dy, ey, 0.46),
          cz + THREE.MathUtils.lerp(sanctuaryDist, epDist, 0.48) + 1.35
        );
        epCamCtrlPts[3].set(
          cx - sweepSide * 0.22,
          THREE.MathUtils.lerp(dy, ey, 0.88),
          cz + epDist + 0.55
        );
        epCamCtrlPts[4].set(
          cx + pointerX * 0.14 * motionScale,
          ey + pointerY * 0.09 * motionScale,
          cz + epDist - sigPushDist
        );

        epLookCtrlPts[0].copy(DARSHAN_SANCTUARY_CENTER);
        epLookCtrlPts[1].set(cx, dy + 0.25, cz);
        epLookCtrlPts[2].set(cx + sweepSide * 0.18, THREE.MathUtils.lerp(dy, ey, 0.58), cz);
        epLookCtrlPts[3].set(cx, THREE.MathUtils.lerp(dy, ey, 0.96), cz);
        epLookCtrlPts[4].copy(EPILOGUE_CENTER);

        epilogueCamCurve.getPoint(epCamU, camera.position);
        epilogueLookCurve.getPoint(epCamU, finalLookTarget);
        epBankRoll = -Math.sin(epCamU * Math.PI) * 0.028 * motionScale;
      }
      camera.lookAt(finalLookTarget);
      if (Math.abs(epBankRoll) > 0.0001) {
        camera.rotateZ(epBankRoll);
      }
    } else if (inPrologue) {
      camera.position.set(prologueFrame.camX, prologueFrame.camY, prologueFrame.camZ);
      camera.lookAt(prologueFrame.lookX, prologueFrame.lookY, prologueFrame.lookZ);
      if (Math.abs(prologueFrame.bankRoll) > 0.0001) {
        camera.rotateZ(prologueFrame.bankRoll * motionScale);
      }
    } else {
      camera.position.copy(boxCamPos);
      camera.lookAt(boxLookTarget);
    }
    camera.updateMatrixWorld(true);

    trikalaPamphlet.update({ dt, elapsed, stage, camera });
    twoPointsPamphlet.update({ dt, elapsed, stage, camera });
    flutePamphlet.update({ dt, elapsed, stage, camera });
    thresholdPamphlet.update({ dt, elapsed, stage, camera });
    facePamphlet.update({ dt, elapsed, stage, camera });
    duskPamphlet.update({ dt, elapsed, stage, camera });
    legPamphlet.update({ dt, elapsed, stage, camera });
    lotusPamphlet.update({ dt, elapsed, stage, camera });
    darshanPamphlet.update({ dt, elapsed, stage, camera });
    deviPamphlet.update({ dt, elapsed, stage, camera });
    trikalaPamphlet.group.updateMatrixWorld(true);
    twoPointsPamphlet.group.updateMatrixWorld(true);
    flutePamphlet.group.updateMatrixWorld(true);
    thresholdPamphlet.group.updateMatrixWorld(true);
    facePamphlet.group.updateMatrixWorld(true);
    duskPamphlet.group.updateMatrixWorld(true);
    legPamphlet.group.updateMatrixWorld(true);
    lotusPamphlet.group.updateMatrixWorld(true);
    darshanPamphlet.sanctuaryAnchor.updateMatrixWorld(true);
    darshanPamphlet.group.updateMatrixWorld(true);
    deviPamphlet.group.updateMatrixWorld(true);

    peacockFeather.update({
      dt,
      elapsed,
      progress: stage.thirdWipeProgress,
      camera,
      cardTarget: {
        group: flutePamphlet.group,
        wipeDir: flutePamphlet.wipeDir,
        width: FLUTE_DIMENSIONS.width,
        depth: FLUTE_DIMENSIONS.depth,
      },
    });
    goldenThread.update({
      dt,
      elapsed,
      camera,
      flipProgress: stage.secondFlipProgress,
      cardGroup: twoPointsPamphlet.group,
      cardWidth: TWO_POINTS_DIMENSIONS.width,
      cardDepth: TWO_POINTS_DIMENSIONS.depth,
      turnDir: twoPointsPamphlet.turnDir,
    });
    diyaFlame.update({
      dt,
      elapsed,
      camera,
      sargaProgress: stage.sargaRevealProgress,
      sargaStartAnchor: deviPamphlet.sargaStartAnchor,
      sargaEndAnchor: deviPamphlet.sargaEndAnchor,
      entryXFrac: deviPamphlet.sargaEntryXFrac,
      entryYFrac: deviPamphlet.sargaEntryYFrac,
      exitXFrac: deviPamphlet.sargaExitXFrac,
      exitYFrac: deviPamphlet.sargaExitYFrac,
    });
    binduAperture.update({
      dt,
      elapsed,
      camera,
      apertureProgress: stage.fifthCardFlipProgress,
      cardGroup: thresholdPamphlet.group,
      binduCenterUv: thresholdPamphlet.binduCenterUv,
      cardWidth: THRESHOLD_DIMENSIONS.width,
      cardDepth: THRESHOLD_DIMENSIONS.depth,
    });
    eyeBlink.update({
      dt,
      elapsed,
      camera,
      blinkProgress: stage.sixthCardWipeProgress,
      cardGroup: facePamphlet.group,
      cardWidth: FACE_DIMENSIONS.width,
      cardDepth: FACE_DIMENSIONS.depth,
    });
    duskVeil.update({
      dt,
      elapsed,
      camera,
      veilProgress: stage.seventhCardVeilProgress,
      cardGroup: duskPamphlet.group,
      cardWidth: DUSK_DIMENSIONS.width,
      cardDepth: DUSK_DIMENSIONS.depth,
    });
    ankletGesture.update({
      dt,
      elapsed,
      camera,
      partProgress: stage.eighthCardPartProgress,
      cardGroup: legPamphlet.group,
      cardWidth: LEG_DIMENSIONS.width,
      cardDepth: LEG_DIMENSIONS.depth,
    });
    lotusRip.update({
      dt,
      elapsed,
      camera,
      ripProgress: stage.ninthCardRipProgress,
      cardGroup: lotusPamphlet.group,
      cardWidth: LOTUS_DIMENSIONS.width,
      cardDepth: LOTUS_DIMENSIONS.depth,
    });
    chakraReveal.update({
      elapsed,
      camera,
      chakraProgress: stage.tenthChakraProgress,
      settleProgress: stage.tenthFinaleSettleProgress,
      epilogueCameraProgress: stage.epilogueCameraProgress,
      targetAnchor: darshanPamphlet.sanctuaryAnchor,
    });
    signatureEpilogue.update({
      elapsed,
      camera,
      revealProgress: stage.signatureRevealProgress,
      epilogueCameraProgress: stage.epilogueCameraProgress,
    });
    signatureEpilogue.group.updateMatrixWorld(true);
    ribbon.update({
      dt,
      elapsed,
      stage,
      camera,
      unfoldTarget: {
        lipAnchor: trikalaPamphlet.lipAnchor,
        creaseAnchor: trikalaPamphlet.creaseAnchor,
      },
      deviUnrollTarget: {
        cardGroup: deviPamphlet.group,
        topCoverAnchor: deviPamphlet.topCoverAnchor,
        scrollTipAnchor: deviPamphlet.scrollTipAnchor,
        progress: stage.fourthUnfoldProgress,
      },
      darshanTryTarget: {
        cardGroup: darshanPamphlet.group,
        lipAnchor: darshanPamphlet.struggleLipAnchor,
        progress: stage.tenthRibbonTryProgress,
      },
      epilogueTarget: {
        darshanAnchor: darshanPamphlet.sanctuaryAnchor,
        centerObj: signatureEpilogue.group,
        sigStartAnchor: signatureEpilogue.sigStartAnchor,
        sigEndAnchor: signatureEpilogue.sigEndAnchor,
        progress: stage.epilogueRibbonProgress,
      },
      openingGatherTarget: {
        boxAnchor: boxParts.papersAnchor,
        burstOutProgress: stage.burstOutProgress,
        gatherProgress: stage.ribbonGatherProgress,
      },
    });

    ribbon.group.visible = ribbon.group.visible && boxReveal > 0.005;
    spacePrologue.update({
      elapsed,
      camera,
      frame: prologueFrame,
      boxPosition: boxParts.root.position,
      boxRotation: boxParts.root.rotation,
    });

    openingGlow.update({ elapsed, stage, motionScale, camera });

    const glowSurge =
      stage.boxGlowProgress * (1 - stage.ribbonGatherProgress * 0.8);
    const moteSpan = 0.6 + glowSurge * 2.1;
    for (const mote of motesBundle.motes) {
      const cycle = ((elapsed * mote.speed * (1 + glowSurge * 1.4) * motionScale + mote.phase) % 1 + 1) % 1;
      mote.mesh.position.x =
        mote.baseX * (1 + glowSurge * 0.85) +
        Math.sin(elapsed * 1.2 + mote.phase) * 0.07;
      mote.mesh.position.y = -0.18 + cycle * moteSpan;
      mote.mesh.position.z =
        mote.baseZ * (1 + glowSurge * 0.65) +
        Math.cos(elapsed * 1.0 + mote.phase) * 0.06;
    }

    onStageChange?.(stage);

    const burstActive =
      stage.burstOutProgress > 0.01 && stage.ribbonGatherProgress < 0.99;
    const constellationActive = stage.tenthCardJourneyProgress < 0.78;
    const trayAndCardVisible =
      (stage.boxOpenProgress > 0.01 || burstActive) && constellationActive;
    trikalaPamphlet.group.visible = trayAndCardVisible;
    twoPointsPamphlet.group.visible = trayAndCardVisible;
    flutePamphlet.group.visible = trayAndCardVisible;
    deviPamphlet.group.visible = trayAndCardVisible;
    thresholdPamphlet.group.visible = trayAndCardVisible;
    facePamphlet.group.visible = trayAndCardVisible;
    duskPamphlet.group.visible = trayAndCardVisible;
    legPamphlet.group.visible = trayAndCardVisible;
    lotusPamphlet.group.visible = trayAndCardVisible;
    darshanPamphlet.group.visible = stage.boxOpenProgress > 0.01 || burstActive;
    motesBundle.group.visible =
      stage.boxOpenProgress > 0.04 || stage.boxGlowProgress > 0.04;
    motesBundle.material.opacity = clamp(
      stage.boxOpenProgress * 0.45 + glowSurge * 0.45,
      0,
      0.88
    );
    boxParts.setBackdropDim(stage.backdropDim);
    celestialBackdrop.update({
      dt,
      elapsed,
      camera,
      stage,
      pointerX,
      pointerY,
      motionScale,
    });

    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(scene3d, camera);
  };

  rafId = requestAnimationFrame(animate);

  return {
    setScrollProgress: (progress: number) => {
      targetScrollProgress = Number.isFinite(progress) ? clamp(progress, 0, 1) : 0;
    },
    setPointerNormalized: (nx: number, ny: number) => {
      pointerTargetX = clamp(nx, -1, 1);
      pointerTargetY = clamp(ny, -1, 1);
    },
    resetPointer: () => {
      pointerTargetX = 0;
      pointerTargetY = 0;
    },
    getScrollStage: () => currentStage,
    papersAnchor: boxParts.papersAnchor,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      trikalaPamphlet.dispose();
      twoPointsPamphlet.dispose();
      flutePamphlet.dispose();
      thresholdPamphlet.dispose();
      facePamphlet.dispose();
      duskPamphlet.dispose();
      legPamphlet.dispose();
      lotusPamphlet.dispose();
      darshanPamphlet.dispose();
      deviPamphlet.dispose();
      peacockFeather.dispose();
      goldenThread.dispose();
      diyaFlame.dispose();
      binduAperture.dispose();
      eyeBlink.dispose();
      duskVeil.dispose();
      ankletGesture.dispose();
      lotusRip.dispose();
      chakraReveal.dispose();
      signatureEpilogue.dispose();
      ribbon.dispose();
      celestialBackdrop.dispose();
      spacePrologue.dispose();
      boxParts.dispose();
      openingGlow.dispose();
      motesBundle.dispose();
      textures.dispose();
      studioEnv.dispose();
      renderer.dispose();
    },
  };
}
