import * as THREE from 'three';
import { clamp, damp } from '@/lib/asciiRamp';
import { createSeededPrng } from '@/lib/trikalaPamphletData';

export interface ChakraRevealUpdateParams {
  dt: number;
  elapsed: number;
  camera: THREE.Camera;
  chakraProgress: number;
  settleProgress: number;
  targetAnchor: THREE.Object3D;
}

export interface ChakraRevealActor {
  group: THREE.Group;
  light: THREE.PointLight;
  update: (params: ChakraRevealUpdateParams) => void;
  dispose: () => void;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Generates an intricate 16-flame sacred Sudarshan Chakra / lotus aureole ring
 * in molten celestial gold.
 */
function createOuterChakraTexture(size = 1024): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(c, c);

    // Warm outer halo ring
    const halo = ctx.createRadialGradient(0, 0, size * 0.22, 0, 0, size * 0.49);
    halo.addColorStop(0.0, 'rgba(255, 224, 140, 0.0)');
    halo.addColorStop(0.55, 'rgba(255, 210, 112, 0.34)');
    halo.addColorStop(0.82, 'rgba(255, 190, 82, 0.14)');
    halo.addColorStop(1.0, 'rgba(255, 175, 70, 0.0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.49, 0, Math.PI * 2);
    ctx.fill();

    // Concentric golden rims
    ctx.strokeStyle = 'rgba(255, 232, 162, 0.92)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.34, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 206, 108, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.295, 0, Math.PI * 2);
    ctx.stroke();

    // 16 Sudarshan flame-tipped curved blades
    for (let i = 0; i < 16; i++) {
      ctx.save();
      ctx.rotate((i / 16) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.34);
      ctx.quadraticCurveTo(
        size * 0.055,
        -size * 0.41,
        size * 0.018,
        -size * 0.475
      );
      ctx.quadraticCurveTo(
        -size * 0.018,
        -size * 0.415,
        -size * 0.024,
        -size * 0.34
      );
      ctx.closePath();
      const fg = ctx.createLinearGradient(0, -size * 0.34, 0, -size * 0.475);
      fg.addColorStop(0, 'rgba(255, 224, 140, 0.92)');
      fg.addColorStop(0.6, 'rgba(255, 240, 196, 0.96)');
      fg.addColorStop(1, 'rgba(255, 252, 232, 0.72)');
      ctx.fillStyle = fg;
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates an inner 12-spoked wheel + interlaced Shatkona yantra geometry in pearl-gold.
 */
function createInnerYantraTexture(size = 1024): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(c, c);

    // 12 radiant spokes
    ctx.strokeStyle = 'rgba(255, 244, 206, 0.88)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      ctx.save();
      ctx.rotate((i / 12) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.08);
      ctx.lineTo(0, -size * 0.3);
      ctx.stroke();
      ctx.restore();
    }

    // Interlaced Shatkona (upward & downward sacred triangles)
    const r = size * 0.25;
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = 'rgba(255, 246, 214, 0.94)';
    for (const dir of [1, -1] as const) {
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const ang = (k / 3) * Math.PI * 2 - dir * Math.PI * 0.5;
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // Glowing inner Bindu core disc
    const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.14);
    coreGrad.addColorStop(0.0, 'rgba(255, 255, 252, 1.0)');
    coreGrad.addColorStop(0.42, 'rgba(255, 236, 178, 0.85)');
    coreGrad.addColorStop(1.0, 'rgba(255, 206, 112, 0.0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.14, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates high-energy radial sunburst rays + blinding white-gold flash core
 * fired at the exact instant the Chakra unlocks Darshan's folded seal.
 */
function createSunburstFlashTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(c, c);

    // Intense central glow
    const rad = ctx.createRadialGradient(0, 0, 0, 0, 0, c);
    rad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    rad.addColorStop(0.24, 'rgba(255, 244, 198, 0.94)');
    rad.addColorStop(0.56, 'rgba(255, 206, 110, 0.36)');
    rad.addColorStop(1.0, 'rgba(255, 178, 72, 0.0)');
    ctx.fillStyle = rad;
    ctx.fillRect(-c, -c, size, size);

    // 24 piercing god-rays
    for (let i = 0; i < 24; i++) {
      ctx.save();
      ctx.rotate((i / 24) * Math.PI * 2);
      const longRay = i % 2 === 0;
      const len = longRay ? size * 0.49 : size * 0.36;
      const rg = ctx.createLinearGradient(0, 0, 0, -len);
      rg.addColorStop(0, 'rgba(255, 252, 236, 0.95)');
      rg.addColorStop(1, 'rgba(255, 212, 128, 0.0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(longRay ? -8 : -4, -len * 0.35);
      ctx.lineTo(0, -len);
      ctx.lineTo(longRay ? 8 : 4, -len * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an expanding thin crisp shockwave light ring when the seal breaks open.
 */
function createShockwaveRingTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    ctx.clearRect(0, 0, size, size);
    const rg = ctx.createRadialGradient(c, c, c * 0.68, c, c, c);
    rg.addColorStop(0.0, 'rgba(255, 230, 154, 0.0)');
    rg.addColorStop(0.42, 'rgba(255, 242, 198, 0.9)');
    rg.addColorStop(0.68, 'rgba(255, 212, 118, 0.42)');
    rg.addColorStop(1.0, 'rgba(255, 190, 90, 0.0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Sacred golden Sudarshan Chakra reveal actor:
 * Descends from a randomized upper sky origin onto sealed Darshan after the crimson
 * ribbon fails, spins faster until erupting in a blinding golden light burst that unlocks
 * the 4 accordion panels, then settles serenely behind the readable Promise letter.
 */
export function createChakraRevealActor(
  randSeed: number = Math.random()
): ChakraRevealActor {
  const rng = createSeededPrng(
    Math.floor(clamp(randSeed, 0, 0.9999) * 900000) + 733
  );
  // Seeded upper celestial entry (either overhead center-top or upper-left / upper-right diagonal)
  const entryMode = rng();
  const entryXOffset =
    entryMode < 0.36 ? (rng() - 0.5) * 0.35 : (rng() < 0.5 ? -1 : 1) * (1.2 + rng() * 0.9);
  const entryYOffset = 2.6 + rng() * 1.1;

  const group = new THREE.Group();
  group.visible = false;

  const outerTex = createOuterChakraTexture(1024);
  const innerTex = createInnerYantraTexture(1024);
  const flashTex = createSunburstFlashTexture(512);
  const waveTex = createShockwaveRingTexture(512);

  const chakraGeo = new THREE.PlaneGeometry(2.55, 2.55);
  const outerMat = new THREE.MeshBasicMaterial({
    map: outerTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });
  const innerMat = new THREE.MeshBasicMaterial({
    map: innerTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });

  const flashGeo = new THREE.PlaneGeometry(4.4, 4.4);
  const flashMat = new THREE.MeshBasicMaterial({
    map: flashTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });

  const waveGeo = new THREE.PlaneGeometry(4.2, 4.2);
  const waveMat = new THREE.MeshBasicMaterial({
    map: waveTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });

  const outerMesh = new THREE.Mesh(chakraGeo, outerMat);
  const innerMesh = new THREE.Mesh(chakraGeo, innerMat);
  const flashMesh = new THREE.Mesh(flashGeo, flashMat);
  const waveMesh = new THREE.Mesh(waveGeo, waveMat);

  outerMesh.renderOrder = 2;
  innerMesh.renderOrder = 3;
  flashMesh.renderOrder = 28;
  waveMesh.renderOrder = 27;

  group.add(outerMesh, innerMesh, flashMesh, waveMesh);

  const light = new THREE.PointLight('#ffd98c', 0, 12, 1.5);

  const targetWorld = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const camForward = new THREE.Vector3();

  let smoothChakra = 0;
  let smoothSettle = 0;

  return {
    group,
    light,
    update: ({
      dt,
      elapsed,
      camera,
      chakraProgress,
      settleProgress,
      targetAnchor,
    }) => {
      smoothChakra = damp(smoothChakra, chakraProgress, 9.0, dt);
      smoothSettle = damp(smoothSettle, settleProgress, 6.5, dt);

      if (smoothChakra <= 0.004) {
        group.visible = false;
        light.intensity = 0;
        return;
      }
      group.visible = true;

      camera.updateMatrixWorld();
      targetAnchor.getWorldPosition(targetWorld);

      camera.getWorldDirection(camForward);
      camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

      // Approach: sweeps from top/random sky angle (t: 0..0.38) onto center of sealed Darshan
      const descendMix = smoothstep(clamp(smoothChakra / 0.38, 0, 1));
      const oneMinus = 1 - descendMix;

      // After unlocking (t > 0.46), glides cleanly behind the open 4-panel sheet so every line reads sharp
      const behindMix = smoothstep(clamp((smoothChakra - 0.42) / 0.24, 0, 1));
      const zOffsetAlongCamForward = -0.14 + behindMix * 0.46; // -0.14 (in front) -> +0.32 (behind)

      group.position
        .copy(targetWorld)
        .addScaledVector(camRight, entryXOffset * oneMinus * oneMinus)
        .addScaledVector(camUp, entryYOffset * oneMinus)
        .addScaledVector(camForward, zOffsetAlongCamForward);

      group.quaternion.copy(camera.quaternion);
      light.position
        .copy(group.position)
        .addScaledVector(camForward, -0.45);

      // Flash peak right around chakraProgress = 0.45..0.56 as accordion unlocks
      const flashUp = smoothstep(clamp((smoothChakra - 0.34) / 0.14, 0, 1));
      const flashDown = 1 - smoothstep(clamp((smoothChakra - 0.48) / 0.24, 0, 1));
      const flashEnv = flashUp * flashDown;

      const waveU = clamp((smoothChakra - 0.38) / 0.38, 0, 1);
      const waveFade = smoothstep(waveU / 0.16) * (1 - smoothstep((waveU - 0.3) / 0.7));

      const chakraScale =
        THREE.MathUtils.lerp(0.18, 0.56, descendMix) +
        behindMix * 0.78 +
        smoothSettle * 0.38;

      const rotFast = elapsed * 2.2 + smoothChakra * 16.0;
      outerMesh.rotation.z = rotFast;
      innerMesh.rotation.z = -rotFast * 1.45;

      const chakraAlphaBase =
        smoothstep(clamp(smoothChakra / 0.14, 0, 1)) *
        (0.92 - behindMix * 0.56 + smoothSettle * 0.22);

      outerMesh.scale.setScalar(chakraScale);
      innerMesh.scale.setScalar(chakraScale * (1 + flashEnv * 0.28));
      outerMat.opacity = clamp(chakraAlphaBase, 0, 0.96);
      innerMat.opacity = clamp(chakraAlphaBase * 0.95, 0, 0.95);

      flashMesh.scale.setScalar(0.32 + flashEnv * 1.45);
      flashMesh.rotation.z = elapsed * 0.9;
      flashMat.opacity = clamp(
        flashEnv * 0.95 + (1 - behindMix) * smoothstep(clamp(smoothChakra / 0.18, 0, 1)) * 0.28,
        0,
        1
      );

      waveMesh.scale.setScalar(0.18 + waveU * 2.1);
      waveMat.opacity = clamp(waveFade * 0.78, 0, 0.82);

      light.intensity = clamp(
        descendMix * 2.2 + flashEnv * 7.5 + smoothSettle * 1.6,
        0,
        10
      );
    },
    dispose: () => {
      chakraGeo.dispose();
      flashGeo.dispose();
      waveGeo.dispose();
      outerMat.dispose();
      innerMat.dispose();
      flashMat.dispose();
      waveMat.dispose();
      outerTex.dispose();
      innerTex.dispose();
      flashTex.dispose();
      waveTex.dispose();
    },
  };
}
