import * as THREE from 'three';
import { clamp } from '@/lib/asciiRamp';
import type { ScrollStageState } from '@/lib/scrollTimeline';

export interface BoxOpeningGlowActor {
  group: THREE.Group;
  light: THREE.PointLight;
  update: (params: {
    elapsed: number;
    stage: ScrollStageState;
    motionScale: number;
  }) => void;
  dispose: () => void;
}

function createSeamGlowTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    ctx.clearRect(0, 0, size, size);
    const rad = ctx.createRadialGradient(c, c, 0, c, c, c);
    rad.addColorStop(0.0, 'rgba(255, 249, 218, 1.0)');
    rad.addColorStop(0.24, 'rgba(255, 224, 146, 0.85)');
    rad.addColorStop(0.55, 'rgba(255, 174, 72, 0.32)');
    rad.addColorStop(1.0, 'rgba(255, 136, 38, 0.0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRisingBeamTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    // Vertical volumetric glow column feathered smoothly at both bottom seam and upper sky
    const vGrad = ctx.createLinearGradient(0, size, 0, 0);
    vGrad.addColorStop(0.0, 'rgba(255, 238, 178, 0.0)');
    vGrad.addColorStop(0.14, 'rgba(255, 238, 178, 0.92)');
    vGrad.addColorStop(0.36, 'rgba(255, 206, 114, 0.56)');
    vGrad.addColorStop(0.72, 'rgba(255, 178, 76, 0.14)');
    vGrad.addColorStop(1.0, 'rgba(255, 152, 54, 0.0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, size, size);

    // Subtle soft vertical sunbeam striations
    ctx.save();
    for (let i = -3; i <= 3; i++) {
      const xCenter = size * (0.5 + i * 0.1);
      const rayGrad = ctx.createLinearGradient(0, size, 0, size * 0.08);
      rayGrad.addColorStop(0.0, 'rgba(255, 250, 224, 0.24)');
      rayGrad.addColorStop(0.5, 'rgba(255, 220, 148, 0.08)');
      rayGrad.addColorStop(1.0, 'rgba(255, 188, 96, 0.0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(xCenter - size * 0.025, size);
      ctx.lineTo(xCenter - size * 0.065 + i * size * 0.02, 0);
      ctx.lineTo(xCenter + size * 0.065 + i * size * 0.02, 0);
      ctx.lineTo(xCenter + size * 0.025, size);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Horizontal soft Gaussian edge fade so edges never show hard quads
    ctx.globalCompositeOperation = 'destination-in';
    const hMask = ctx.createLinearGradient(0, 0, size, 0);
    hMask.addColorStop(0.0, 'rgba(0, 0, 0, 0.0)');
    hMask.addColorStop(0.24, 'rgba(0, 0, 0, 0.72)');
    hMask.addColorStop(0.5, 'rgba(0, 0, 0, 1.0)');
    hMask.addColorStop(0.76, 'rgba(0, 0, 0, 0.72)');
    hMask.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = hMask;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Volumetric warm golden-amber light rising from inside the kraft mailer box as the
 * lid cracks open, swelling to a radiant burst flash when the keepsakes erupt skyward.
 */
export function createBoxOpeningGlowActor(): BoxOpeningGlowActor {
  const group = new THREE.Group();

  const seamTex = createSeamGlowTexture(512);
  const beamTex = createRisingBeamTexture(512);

  const seamGeo = new THREE.PlaneGeometry(1.45, 0.58);
  const seamMat = new THREE.MeshBasicMaterial({
    map: seamTex,
    color: '#ffd478',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });
  const seamMesh = new THREE.Mesh(seamGeo, seamMat);
  seamMesh.position.set(0, 0.66, 0.74);
  seamMesh.rotation.x = -0.32;
  seamMesh.renderOrder = 3;

  // Confine beam cone strictly inside inner box width (<= 1.48 vs 2.10 cavity) above floor
  const beamGeo = new THREE.PlaneGeometry(1.42, 2.55);
  beamGeo.translate(0, 1.275, 0);

  const beamMatA = new THREE.MeshBasicMaterial({
    map: beamTex,
    color: '#ffd274',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });
  const beamMeshA = new THREE.Mesh(beamGeo, beamMatA);
  beamMeshA.position.set(0, 0.24, 0.04);
  beamMeshA.renderOrder = 2;

  const beamMatB = new THREE.MeshBasicMaterial({
    map: beamTex,
    color: '#ffc662',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });
  const beamMeshB = new THREE.Mesh(beamGeo, beamMatB);
  beamMeshB.position.set(0, 0.24, 0.02);
  beamMeshB.rotation.y = Math.PI * 0.28;
  beamMeshB.renderOrder = 2;

  // Bounded upper aureole floating well above box walls so it never clips through side/front panels
  const flashGeo = new THREE.PlaneGeometry(2.4, 2.4);
  const flashMat = new THREE.MeshBasicMaterial({
    map: seamTex,
    color: '#ffe29a',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });
  const flashMesh = new THREE.Mesh(flashGeo, flashMat);
  flashMesh.position.set(0, 1.45, 0.02);
  flashMesh.renderOrder = 4;

  group.add(seamMesh, beamMeshA, beamMeshB, flashMesh);

  const light = new THREE.PointLight('#ffca72', 0, 6.8, 1.75);
  light.position.set(0, 0.48, 0.18);

  return {
    group,
    light,
    update: ({ elapsed, stage, motionScale }) => {
      const glow = stage.boxGlowProgress;
      const shake = stage.boxShakeProgress;
      const burst = stage.burstOutProgress;
      const gather = stage.ribbonGatherProgress;

      const lingerFade = 1 - clamp((stage.pamphletLiftProgress - 0.02) / 0.3, 0, 1);
      const settleDown = clamp(1 - gather * 1.08, 0, 1);
      const activeEnv = clamp(glow * lingerFade * settleDown, 0, 1);

      if (activeEnv <= 0.002) {
        group.visible = false;
        light.intensity = 0;
        return;
      }
      group.visible = true;

      const shimmer =
        1 +
        0.08 * Math.sin(elapsed * 4.5 * motionScale) +
        0.18 * shake * Math.sin(elapsed * 32 * motionScale);

      const seamOpenFade = 1 - Math.max(0, stage.boxOpenProgress - 0.65) / 0.35;
      seamMat.opacity = clamp(
        (0.22 + 0.58 * glow) * seamOpenFade * settleDown * lingerFade,
        0,
        0.72
      );
      seamMesh.scale.set(0.85 + glow * 0.18, 0.55 + glow * 0.55, 1);

      // Rising volumetric light column growing taller inside the open cavity
      const heightGrow = 0.24 + glow * 0.92 + burst * 0.58;
      const widthGrow = 0.65 + glow * 0.24 + burst * 0.12;
      const beamAlpha = clamp(
        (glow * 0.56 + burst * 0.22 + shake * 0.18) *
          settleDown *
          lingerFade *
          shimmer,
        0,
        0.76
      );
      beamMeshA.scale.set(widthGrow, heightGrow, 1);
      beamMeshB.scale.set(widthGrow * 1.04, heightGrow * 0.92, 1);
      beamMatA.opacity = beamAlpha;
      beamMatB.opacity = beamAlpha * 0.7;

      // Upper golden halo pulse right above the lid rim when keepsakes erupt skyward
      const burstPulse = Math.sin(clamp(burst / 0.75, 0, 1) * Math.PI);
      const flashScale = 0.42 + glow * 0.38 + burstPulse * 0.65;
      flashMesh.scale.setScalar(flashScale);
      flashMat.opacity = clamp(
        (shake * 0.32 + burstPulse * 0.52) * lingerFade * settleDown,
        0,
        0.78
      );

      light.position.y = 0.42 + glow * 0.48 + burstPulse * 0.36;
      light.intensity = clamp(
        (0.5 + glow * 2.4 + shake * 1.4 + burstPulse * 1.6) *
          (1 - gather * 0.9) *
          lingerFade,
        0,
        4.6
      );
    },
    dispose: () => {
      seamGeo.dispose();
      beamGeo.dispose();
      flashGeo.dispose();
      seamMat.dispose();
      beamMatA.dispose();
      beamMatB.dispose();
      flashMat.dispose();
      seamTex.dispose();
      beamTex.dispose();
    },
  };
}
