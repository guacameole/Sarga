import * as THREE from 'three';
import { clamp } from '@/lib/asciiRamp';
import { createSeededPrng } from '@/lib/trikalaPamphletData';

export interface ChakraRevealUpdateParams {
  elapsed: number;
  camera: THREE.Camera;
  chakraProgress: number;
  settleProgress: number;
  epilogueCameraProgress?: number;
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
 * Generates an intricate 16-petal molten-gold Sudarshan / sacred lotus Chakra ring.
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

    const halo = ctx.createRadialGradient(0, 0, size * 0.2, 0, 0, size * 0.49);
    halo.addColorStop(0.0, 'rgba(255, 224, 140, 0.0)');
    halo.addColorStop(0.55, 'rgba(255, 210, 112, 0.28)');
    halo.addColorStop(0.84, 'rgba(255, 190, 82, 0.12)');
    halo.addColorStop(1.0, 'rgba(255, 175, 70, 0.0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.49, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = 'rgba(255, 226, 150, 0.6)';
    ctx.shadowBlur = 10;

    ctx.strokeStyle = 'rgba(255, 234, 168, 0.9)';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.34, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 208, 114, 0.8)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.295, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 16; i++) {
      ctx.save();
      ctx.rotate((i / 16) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.34);
      ctx.quadraticCurveTo(
        size * 0.052,
        -size * 0.405,
        size * 0.015,
        -size * 0.472
      );
      ctx.quadraticCurveTo(
        -size * 0.018,
        -size * 0.41,
        -size * 0.022,
        -size * 0.34
      );
      ctx.closePath();
      const fg = ctx.createLinearGradient(0, -size * 0.34, 0, -size * 0.472);
      fg.addColorStop(0, 'rgba(255, 224, 140, 0.9)');
      fg.addColorStop(0.65, 'rgba(255, 240, 196, 0.92)');
      fg.addColorStop(1, 'rgba(255, 252, 232, 0.52)');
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
    ctx.shadowColor = 'rgba(255, 236, 178, 0.65)';
    ctx.shadowBlur = 10;

    ctx.strokeStyle = 'rgba(255, 244, 206, 0.85)';
    ctx.lineWidth = 2.8;
    for (let i = 0; i < 12; i++) {
      ctx.save();
      ctx.rotate((i / 12) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.08);
      ctx.lineTo(0, -size * 0.3);
      ctx.stroke();
      ctx.restore();
    }

    const r = size * 0.25;
    ctx.lineWidth = 3.0;
    ctx.strokeStyle = 'rgba(255, 246, 214, 0.92)';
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

    const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.16);
    coreGrad.addColorStop(0.0, 'rgba(255, 255, 252, 0.95)');
    coreGrad.addColorStop(0.45, 'rgba(255, 236, 178, 0.72)');
    coreGrad.addColorStop(1.0, 'rgba(255, 206, 112, 0.0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.16, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates an ultra-soft volumetric starlight bloom & diffused golden shafts
 * (feathered via radial gradients + shadowBlur — zero pixelated spoke edges).
 */
function createSunburstFlashTexture(size = 1024): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(c, c);

    // Wide creamy cosmic aureole fade
    const rad = ctx.createRadialGradient(0, 0, 0, 0, 0, c);
    rad.addColorStop(0.0, 'rgba(255, 255, 252, 1.0)');
    rad.addColorStop(0.18, 'rgba(255, 246, 208, 0.88)');
    rad.addColorStop(0.42, 'rgba(255, 214, 132, 0.42)');
    rad.addColorStop(0.72, 'rgba(255, 188, 92, 0.1)');
    rad.addColorStop(1.0, 'rgba(255, 172, 70, 0.0)');
    ctx.fillStyle = rad;
    ctx.fillRect(-c, -c, size, size);

    // Feathered soft volumetric rays (blurred glow cones, never jagged edges)
    ctx.shadowColor = 'rgba(255, 232, 168, 0.55)';
    ctx.shadowBlur = 24;
    for (let i = 0; i < 16; i++) {
      ctx.save();
      ctx.rotate((i / 16) * Math.PI * 2);
      const longRay = i % 2 === 0;
      const len = longRay ? size * 0.46 : size * 0.34;
      const rg = ctx.createLinearGradient(0, 0, 0, -len);
      rg.addColorStop(0.0, 'rgba(255, 250, 232, 0.45)');
      rg.addColorStop(0.45, 'rgba(255, 224, 148, 0.16)');
      rg.addColorStop(1.0, 'rgba(255, 202, 112, 0.0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(longRay ? -22 : -14, -len * 0.45, 0, -len);
      ctx.quadraticCurveTo(longRay ? 22 : 14, -len * 0.45, 0, 0);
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
 * Generates an expanding silky golden halo ripple when the seal yields.
 */
function createShockwaveRingTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    ctx.clearRect(0, 0, size, size);
    const rg = ctx.createRadialGradient(c, c, c * 0.58, c, c, c);
    rg.addColorStop(0.0, 'rgba(255, 230, 154, 0.0)');
    rg.addColorStop(0.42, 'rgba(255, 242, 198, 0.65)');
    rg.addColorStop(0.72, 'rgba(255, 212, 118, 0.25)');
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
 * Descends smoothly from a seeded upper celestial entry onto sealed Darshan after
 * the ribbon fails, builds golden light into a silky diffused starburst as it
 * unlocks the 4 panels, and cross-fades cleanly into a stationary rotating sanctuary
 * aureole behind the readable scroll (zero clipping, zero pan drift).
 */
export function createChakraRevealActor(
  randSeed: number = Math.random()
): ChakraRevealActor {
  const rng = createSeededPrng(
    Math.floor(clamp(randSeed, 0, 0.9999) * 900000) + 733
  );
  const entryMode = rng();
  const entryXOffset =
    entryMode < 0.36
      ? (rng() - 0.5) * 0.35
      : (rng() < 0.5 ? -1 : 1) * (1.2 + rng() * 0.9);
  const entryYOffset = 2.6 + rng() * 1.1;

  const group = new THREE.Group();
  group.visible = false;

  const outerTex = createOuterChakraTexture(1024);
  const innerTex = createInnerYantraTexture(1024);
  const flashTex = createSunburstFlashTexture(1024);
  const waveTex = createShockwaveRingTexture(512);

  // Foreground descending wheel (before burst handoff)
  const frontWheelGeo = new THREE.PlaneGeometry(2.4, 2.4);
  const frontOuterMat = new THREE.MeshBasicMaterial({
    map: outerTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const frontInnerMat = new THREE.MeshBasicMaterial({
    map: innerTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const frontOuterMesh = new THREE.Mesh(frontWheelGeo, frontOuterMat);
  const frontInnerMesh = new THREE.Mesh(frontWheelGeo, frontInnerMat);
  frontOuterMesh.renderOrder = 24;
  frontInnerMesh.renderOrder = 25;

  // Sanctuary background aureole (fades in strictly behind the unfolding panels)
  const backWheelGeo = new THREE.PlaneGeometry(2.85, 2.85);
  const backOuterMat = new THREE.MeshBasicMaterial({
    map: outerTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });
  const backInnerMat = new THREE.MeshBasicMaterial({
    map: innerTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });
  const backOuterMesh = new THREE.Mesh(backWheelGeo, backOuterMat);
  const backInnerMesh = new THREE.Mesh(backWheelGeo, backInnerMat);
  backOuterMesh.renderOrder = 2;
  backInnerMesh.renderOrder = 3;

  const flashGeo = new THREE.PlaneGeometry(4.6, 4.6);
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

  const flashMesh = new THREE.Mesh(flashGeo, flashMat);
  const waveMesh = new THREE.Mesh(waveGeo, waveMat);
  flashMesh.renderOrder = 28;
  waveMesh.renderOrder = 27;

  group.add(
    backOuterMesh,
    backInnerMesh,
    frontOuterMesh,
    frontInnerMesh,
    flashMesh,
    waveMesh
  );

  const light = new THREE.PointLight('#ffd98c', 0, 14, 1.4);

  const targetWorld = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const camForward = new THREE.Vector3();
  const camUp = new THREE.Vector3();

  return {
    group,
    light,
    update: ({
      elapsed,
      camera,
      chakraProgress,
      settleProgress,
      epilogueCameraProgress = 0,
      targetAnchor,
    }) => {
      const epExitFade =
        1 - smoothstep(clamp((epilogueCameraProgress - 0.52) / 0.34, 0, 1));
      if (chakraProgress <= 0.002 || epExitFade <= 0.004) {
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

      // Approach: arcs smoothly from top/random sky angle down to sealed cover center (0..0.38)
      const descendMix = smoothstep(clamp(chakraProgress / 0.38, 0, 1));
      const oneMinus = 1 - descendMix;

      group.position
        .copy(targetWorld)
        .addScaledVector(camRight, entryXOffset * oneMinus * oneMinus)
        .addScaledVector(camUp, entryYOffset * oneMinus);
      group.quaternion.copy(camera.quaternion);

      light.position
        .copy(group.position)
        .addScaledVector(camForward, -0.6);

      // Soft bloom peak across [0.34 .. 0.72] while accordion unfolds smoothly
      const flashUp = smoothstep(clamp((chakraProgress - 0.3) / 0.16, 0, 1));
      const flashDown =
        1 - smoothstep(clamp((chakraProgress - 0.48) / 0.28, 0, 1));
      const flashEnv = flashUp * flashDown;

      const waveU = clamp((chakraProgress - 0.36) / 0.4, 0, 1);
      const waveFade =
        smoothstep(waveU / 0.18) * (1 - smoothstep((waveU - 0.32) / 0.68));

      // Continuous graceful angular spin speed (no scroll-rate kick/hitch when scroll stops!)
      const rotSpin = elapsed * 0.42 + smoothstep(clamp(chakraProgress / 0.75, 0, 1)) * 4.2;

      // Cross-fade: front small Chakra dissolves into burst (0.34..0.52) as sanctuary backdrop halo blooms (0.42..0.76)
      const frontEnter = smoothstep(clamp(chakraProgress / 0.14, 0, 1));
      const frontExit =
        1 - smoothstep(clamp((chakraProgress - 0.34) / 0.18, 0, 1));
      const frontAlpha = frontEnter * frontExit;
      const frontScale = THREE.MathUtils.lerp(0.16, 0.56, descendMix) + flashEnv * 0.16;

      frontOuterMesh.position.set(0, 0, 0.24);
      frontInnerMesh.position.set(0, 0, 0.25);
      frontOuterMesh.scale.setScalar(frontScale);
      frontInnerMesh.scale.setScalar(frontScale);
      frontOuterMesh.rotation.z = rotSpin;
      frontInnerMesh.rotation.z = -rotSpin * 1.35;
      frontOuterMat.opacity = clamp(frontAlpha * 0.9, 0, 0.92);
      frontInnerMat.opacity = clamp(frontAlpha * 0.88, 0, 0.9);

      // Converge rings inward into one radiant golden light star (epilogue 0..0.36) before ribbon bursts forth
      const convergeU = smoothstep(clamp(epilogueCameraProgress / 0.36, 0, 1));
      const starPulse =
        smoothstep(clamp((epilogueCameraProgress - 0.08) / 0.24, 0, 1)) *
        (1 - smoothstep(clamp((epilogueCameraProgress - 0.42) / 0.38, 0, 1)));
      const ringSpinBoost = convergeU * 3.8;

      const backEnter = smoothstep(clamp((chakraProgress - 0.38) / 0.32, 0, 1));
      const backAlpha =
        backEnter * (0.36 + settleProgress * 0.24) * (1 - convergeU * 0.85) * epExitFade;
      const baseBackScale =
        THREE.MathUtils.lerp(0.95, 1.48, backEnter) + settleProgress * 0.25;
      const backScale = THREE.MathUtils.lerp(baseBackScale, 0.16, convergeU);

      // Strictly placed deeper (-Z along local group looking toward camera = away from camera!)
      backOuterMesh.position.set(0, 0, -0.55);
      backInnerMesh.position.set(0, 0, -0.52);
      backOuterMesh.scale.setScalar(backScale);
      backInnerMesh.scale.setScalar(backScale);
      backOuterMesh.rotation.z = rotSpin * 0.6 + ringSpinBoost;
      backInnerMesh.rotation.z = -rotSpin * 0.85 - ringSpinBoost * 1.3;
      backOuterMat.opacity = clamp(backAlpha, 0, 0.72);
      backInnerMat.opacity = clamp(backAlpha * 0.94, 0, 0.68);

      // Central star orb: grows crisp & bright as Chakra + Darshan converge into pure light
      flashMesh.position.set(0, 0, 0.18);
      flashMesh.scale.setScalar(
        0.28 + flashEnv * 1.45 + starPulse * 1.15
      );
      flashMesh.rotation.z = elapsed * 0.22 + convergeU * 1.6;
      flashMat.opacity = clamp(
        (flashEnv * 0.78 + frontAlpha * 0.24 + starPulse * 0.96) * epExitFade,
        0,
        0.98
      );

      waveMesh.position.set(0, 0, 0.2);
      waveMesh.scale.setScalar(0.2 + waveU * 2.0 + convergeU * 0.45);
      waveMat.opacity = clamp((waveFade * 0.62 + starPulse * 0.42) * epExitFade, 0, 0.78);

      light.intensity = clamp(
        (descendMix * 2.0 + flashEnv * 5.8 + backEnter * 1.8 + starPulse * 6.5) * epExitFade,
        0,
        11
      );
    },
    dispose: () => {
      frontWheelGeo.dispose();
      backWheelGeo.dispose();
      flashGeo.dispose();
      waveGeo.dispose();
      frontOuterMat.dispose();
      frontInnerMat.dispose();
      backOuterMat.dispose();
      backInnerMat.dispose();
      flashMat.dispose();
      waveMat.dispose();
      outerTex.dispose();
      innerTex.dispose();
      flashTex.dispose();
      waveTex.dispose();
    },
  };
}
