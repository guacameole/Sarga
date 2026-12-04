import * as THREE from 'three';
import { clamp } from '@/lib/asciiRamp';
import type { ScrollStageState } from '@/lib/scrollTimeline';
import { createSeededPrng } from '@/lib/trikalaPamphletData';

export type CelestialBackdropUpdateParams = {
  dt: number;
  elapsed: number;
  camera: THREE.PerspectiveCamera;
  stage: ScrollStageState;
  pointerX: number;
  pointerY: number;
  motionScale: number;
};

export type CelestialBackdropActor = {
  group: THREE.Group;
  update: (params: CelestialBackdropUpdateParams) => void;
  dispose: () => void;
};

function createOuterMandalaTexture(size = 1024): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(c, c);

    // Subtle concentric sacred geometry outer rings
    const rOuter = size * 0.45;
    const rMid = size * 0.375;
    const rInner = size * 0.305;

    ctx.strokeStyle = 'rgba(224, 184, 108, 0.85)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([4, 10]);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = 'rgba(232, 194, 120, 0.72)';
    ctx.beginPath();
    ctx.arc(0, 0, rMid, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(218, 174, 96, 0.78)';
    ctx.beginPath();
    ctx.arc(0, 0, rInner, 0, Math.PI * 2);
    ctx.stroke();

    // 24 Nakshatra constellation tick marks & tiny starlight dots
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -rMid * 0.97);
      ctx.lineTo(0, -rOuter * 1.02);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(246, 214, 148, 0.85)' : 'rgba(214, 168, 90, 0.48)';
      ctx.lineWidth = i % 2 === 0 ? 1.8 : 1.1;
      ctx.stroke();

      if (i % 2 === 0) {
        ctx.beginPath();
        ctx.arc(0, -(rMid + rOuter) * 0.5, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 232, 178, 0.92)';
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createInnerLotusTexture(size = 1024): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(c, c);

    // 12-petal sacred lotus geometry
    const petalOuter = size * 0.34;
    const petalInner = size * 0.11;
    ctx.strokeStyle = 'rgba(226, 184, 108, 0.84)';
    ctx.lineWidth = 2.0;

    for (let i = 0; i < 12; i++) {
      ctx.save();
      ctx.rotate((i / 12) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, -petalInner);
      ctx.quadraticCurveTo(size * 0.052, -(petalInner + petalOuter) * 0.52, 0, -petalOuter);
      ctx.quadraticCurveTo(-size * 0.052, -(petalInner + petalOuter) * 0.52, 0, -petalInner);
      ctx.stroke();
      ctx.restore();
    }

    // Inner 8-petal lotus blossom + bindu core ring
    ctx.strokeStyle = 'rgba(240, 204, 134, 0.78)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i / 8) * Math.PI * 2 + Math.PI / 8);
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.045);
      ctx.quadraticCurveTo(size * 0.032, -size * 0.11, 0, -size * 0.165);
      ctx.quadraticCurveTo(-size * 0.032, -size * 0.11, 0, -size * 0.045);
      ctx.stroke();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, size * 0.115, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(226, 184, 108, 0.75)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, size * 0.022, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(246, 218, 156, 0.9)';
    ctx.stroke();

    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createHaloTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.32, 'rgba(255, 255, 255, 0.62)');
    grad.addColorStop(0.68, 'rgba(255, 255, 255, 0.18)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarTexture(size = 64): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.22, 'rgba(255, 250, 238, 0.85)');
    grad.addColorStop(0.55, 'rgba(226, 214, 245, 0.24)');
    grad.addColorStop(1.0, 'rgba(180, 195, 240, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const STAR_COUNT = 230;

const MOOD_DEFAULT = new THREE.Color('#2d3e84');
const MOOD_TRIKALA = new THREE.Color('#8a6832');
const MOOD_TWO_POINTS = new THREE.Color('#967428');
const MOOD_FLUTE = new THREE.Color('#1d6a7c');
const MOOD_DEVI = new THREE.Color('#964b18');
const MOOD_THRESHOLD = new THREE.Color('#7a1c2e');
const MOOD_FACE = new THREE.Color('#3c4f8a');
const MOOD_DUSK = new THREE.Color('#a44820');
const MOOD_LEG = new THREE.Color('#2b468c');
const MOOD_LOTUS = new THREE.Color('#8c4260');
const MOOD_DARSHAN = new THREE.Color('#c89238');
const MOOD_EPILOGUE = new THREE.Color('#283b7a');
const GOLD_OUTER = new THREE.Color('#f0c878');
const GOLD_INNER = new THREE.Color('#f6d796');

function resolveMoodColor(stage: ScrollStageState, targetOut: THREE.Color): void {
  if (stage.epilogueCameraProgress > 0.12) {
    targetOut.copy(MOOD_EPILOGUE);
    return;
  }
  if (stage.ninthCardFlyOffProgress > 0.4 || stage.tenthCardJourneyProgress > 0.02) {
    targetOut.copy(MOOD_DARSHAN);
    return;
  }
  if (stage.isFlownOff) {
    targetOut.copy(MOOD_DEFAULT);
    return;
  }
  if (stage.eighthCardFlyOffProgress > 0.4 || stage.ninthCardLiftProgress > 0.05) {
    targetOut.copy(MOOD_LOTUS);
    return;
  }
  if (stage.seventhCardFlyOffProgress > 0.4 || stage.eighthCardLiftProgress > 0.05) {
    targetOut.copy(MOOD_LEG);
    return;
  }
  if (stage.sixthCardFlyOffProgress > 0.4 || stage.seventhCardLiftProgress > 0.05) {
    targetOut.copy(MOOD_DUSK);
    return;
  }
  if (stage.fifthCardFlyOffProgress > 0.4 || stage.sixthCardLiftProgress > 0.05) {
    targetOut.copy(MOOD_FACE);
    return;
  }
  if (stage.fourthFlyOffProgress > 0.4 || stage.fifthCardLiftProgress > 0.05) {
    targetOut.copy(MOOD_THRESHOLD);
    return;
  }
  if (stage.thirdFlyOffProgress > 0.4 || stage.fourthLiftProgress > 0.05) {
    targetOut.copy(MOOD_DEVI);
    return;
  }
  if (stage.secondFlyOffProgress > 0.4 || stage.thirdLiftProgress > 0.05) {
    targetOut.copy(MOOD_FLUTE);
    return;
  }
  if (stage.pamphletFlyOffProgress > 0.4 || stage.secondLiftProgress > 0.05) {
    targetOut.copy(MOOD_TWO_POINTS);
    return;
  }
  if (stage.pamphletLiftProgress > 0.05) {
    targetOut.copy(MOOD_TRIKALA);
    return;
  }
  targetOut.copy(MOOD_DEFAULT);
}

/**
 * Animated deep celestial sky behind the mailer box:
 * counter-rotating sacred lotus mandala rings, story-synced mood halo,
 * and parallax twinkling Nakshatra stars that duck cleanly while reading cards.
 */
export function createCelestialBackdropActor(): CelestialBackdropActor {
  const group = new THREE.Group();

  const outerMandalaTex = createOuterMandalaTexture(1024);
  const innerLotusTex = createInnerLotusTexture(1024);
  const haloTex = createHaloTexture(256);
  const starTex = createStarTexture(64);

  const haloGeo = new THREE.PlaneGeometry(17.5, 17.5);
  const haloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    color: MOOD_DEFAULT.clone(),
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.position.set(0, 0.2, -6.8);
  haloMesh.renderOrder = -22;

  const mandalaGeo = new THREE.PlaneGeometry(7.6, 7.6);
  const outerMandalaMat = new THREE.MeshBasicMaterial({
    map: outerMandalaTex,
    color: '#e6bd70',
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
  });
  const innerLotusMat = new THREE.MeshBasicMaterial({
    map: innerLotusTex,
    color: '#efd08a',
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
  });

  const outerMandalaMesh = new THREE.Mesh(mandalaGeo, outerMandalaMat);
  outerMandalaMesh.position.set(0, 0.15, -5.8);
  outerMandalaMesh.renderOrder = -18;

  const innerLotusMesh = new THREE.Mesh(mandalaGeo, innerLotusMat);
  innerLotusMesh.position.set(0, 0.15, -5.65);
  innerLotusMesh.renderOrder = -17;

  // Nakshatra starfield across wide background sky
  const rng = createSeededPrng(409);
  const starPositions = new Float32Array(STAR_COUNT * 3);
  const starColors = new Float32Array(STAR_COUNT * 3);
  const starMeta = Array.from({ length: STAR_COUNT }, (_, i) => {
    const z = -4.2 - rng() * 6.0;
    const x = (rng() - 0.5) * 26.0;
    const y = (rng() - 0.5) * 17.0;
    starPositions[i * 3] = x;
    starPositions[i * 3 + 1] = y;
    starPositions[i * 3 + 2] = z;

    const palettePick = rng();
    const baseColor =
      palettePick < 0.45
        ? new THREE.Color('#f7e4b8')
        : palettePick < 0.8
          ? new THREE.Color('#fff9ed')
          : new THREE.Color('#c8dafc');

    return {
      baseR: baseColor.r,
      baseG: baseColor.g,
      baseB: baseColor.b,
      twinkleSpeed: 0.9 + rng() * 2.1,
      phase: rng() * Math.PI * 2,
      minGlow: 0.42 + rng() * 0.25,
    };
  });

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const colorAttr = new THREE.BufferAttribute(starColors, 3);
  starGeo.setAttribute('color', colorAttr);

  const starMat = new THREE.PointsMaterial({
    map: starTex,
    size: 0.125,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.renderOrder = -20;
  stars.frustumCulled = false;

  group.add(haloMesh, stars, outerMandalaMesh, innerLotusMesh);

  const currentMood = MOOD_DEFAULT.clone();
  const targetMood = MOOD_DEFAULT.clone();
  const originVec = new THREE.Vector3(0, 0, 0);
  const backdropTarget = new THREE.Vector3();
  const camForward = new THREE.Vector3();

  return {
    group,
    update: ({
      dt,
      elapsed,
      camera,
      stage,
      pointerX,
      pointerY,
      motionScale,
    }) => {
      const tDelta = clamp(dt, 0, 0.05);

      // Track camera view plane smoothly during Darshan's deep-space camera journey
      const journeyMix = clamp(stage.tenthCardJourneyProgress, 0, 1);
      if (journeyMix > 0.002) {
        camera.getWorldDirection(camForward);
        backdropTarget.copy(camera.position).addScaledVector(camForward, 5.2);
        group.position.lerpVectors(originVec, backdropTarget, journeyMix);
        group.quaternion.identity().slerp(camera.quaternion, journeyMix);
      } else {
        group.position.set(0, 0, 0);
        group.quaternion.identity();
      }

      // Keep entire celestial plane centered directly behind camera optical axis at depth 0 origin
      const aspectScale = camera.aspect < 0.85 ? 1.15 : 1.0;

      // Story-synced halo tint transitions smoothly per keepsake
      resolveMoodColor(stage, targetMood);
      currentMood.lerp(targetMood, 1 - Math.exp(-3.2 * tDelta));
      haloMat.color.copy(currentMood);

      const spaceVis = stage.spaceRevealProgress;
      group.visible = spaceVis > 0.002;
      if (!group.visible) {
        return;
      }

      // Auto-duck background elements cleanly when reading foreground cards
      const readDuck = 1 - stage.backdropDim * 0.88;
      const openLift = 1 + stage.boxOpenProgress * 0.32;

      const breath = 1 + 0.026 * Math.sin(elapsed * 0.65 * motionScale);
      const px = -pointerX * 0.28 * motionScale;
      const py = pointerY * 0.18 * motionScale;

      haloMesh.position.set(px * 0.7, 0.22 + py * 0.7, -6.8);
      haloMesh.scale.setScalar((1.0 + 0.06 * Math.sin(elapsed * 0.45)) * aspectScale);
      haloMat.opacity = clamp((0.24 + stage.boxOpenProgress * 0.1) * readDuck, 0.04, 0.42) * spaceVis;

      outerMandalaMesh.position.set(px * 0.45, 0.18 + py * 0.45, -5.8);
      outerMandalaMesh.rotation.z = elapsed * 0.024 * motionScale;
      outerMandalaMesh.scale.setScalar(breath * aspectScale);
      outerMandalaMat.color.copy(currentMood).lerp(GOLD_OUTER, 0.72);
      // Hide static backdrop mandalas once Darshan's Chakra halo takes over, restore softly during epilogue night
      const chakraTakeover =
        clamp(stage.tenthChakraProgress * 1.4, 0, 1) *
        (1 - stage.epilogueCameraProgress * 0.45);
      outerMandalaMat.opacity = clamp(
        0.12 * openLift * readDuck * (1 - chakraTakeover * 0.85),
        0.015,
        0.22
      ) * spaceVis;

      innerLotusMesh.position.set(px * 0.55, 0.18 + py * 0.55, -5.65);
      innerLotusMesh.rotation.z = -elapsed * 0.036 * motionScale;
      innerLotusMesh.scale.setScalar((2 - breath) * aspectScale);
      innerLotusMat.color.copy(currentMood).lerp(GOLD_INNER, 0.78);
      innerLotusMat.opacity = clamp(
        0.14 * openLift * readDuck * (1 - chakraTakeover * 0.85),
        0.015,
        0.25
      ) * spaceVis;

      // Twinkle starlight vertices softly & orbit at glacial pace
      for (let i = 0; i < STAR_COUNT; i++) {
        const s = starMeta[i];
        const glow =
          s.minGlow +
          (1 - s.minGlow) *
          (0.5 + 0.5 * Math.sin(elapsed * s.twinkleSpeed * motionScale + s.phase));
        starColors[i * 3] = s.baseR * glow;
        starColors[i * 3 + 1] = s.baseG * glow;
        starColors[i * 3 + 2] = s.baseB * glow;
      }
      colorAttr.needsUpdate = true;

      stars.position.set(px * 1.15, py * 0.85, 0);
      stars.rotation.z = elapsed * 0.006 * motionScale;
      starMat.opacity = clamp((0.68 + stage.boxOpenProgress * 0.22) * readDuck, 0.16, 0.92) * spaceVis;
    },
    dispose: () => {
      haloGeo.dispose();
      mandalaGeo.dispose();
      starGeo.dispose();
      haloMat.dispose();
      outerMandalaMat.dispose();
      innerLotusMat.dispose();
      starMat.dispose();
      outerMandalaTex.dispose();
      innerLotusTex.dispose();
      haloTex.dispose();
      starTex.dispose();
    },
  };
}
