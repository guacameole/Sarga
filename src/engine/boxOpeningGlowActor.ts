import * as THREE from 'three';
import { clamp } from '@/lib/asciiRamp';
import type { ScrollStageState } from '@/lib/scrollTimeline';

export interface BoxOpeningGlowActor {
  group: THREE.Group;
  light: THREE.SpotLight;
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

    // Feathered bottom (zero clip line on tray) rising softly upward into the dark sky
    const vGrad = ctx.createLinearGradient(0, size, 0, 0);
    vGrad.addColorStop(0.0, 'rgba(255, 238, 178, 0.0)');
    vGrad.addColorStop(0.16, 'rgba(255, 238, 178, 0.88)');
    vGrad.addColorStop(0.38, 'rgba(255, 206, 114, 0.52)');
    vGrad.addColorStop(0.74, 'rgba(255, 178, 76, 0.13)');
    vGrad.addColorStop(1.0, 'rgba(255, 152, 54, 0.0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    for (let i = -3; i <= 3; i++) {
      const xCenter = size * (0.5 + i * 0.1);
      const rayGrad = ctx.createLinearGradient(0, size, 0, size * 0.08);
      rayGrad.addColorStop(0.0, 'rgba(255, 250, 224, 0.22)');
      rayGrad.addColorStop(0.5, 'rgba(255, 220, 148, 0.07)');
      rayGrad.addColorStop(1.0, 'rgba(255, 188, 96, 0.0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(xCenter - size * 0.024, size);
      ctx.lineTo(xCenter - size * 0.06 + i * size * 0.018, 0);
      ctx.lineTo(xCenter + size * 0.06 + i * size * 0.018, 0);
      ctx.lineTo(xCenter + size * 0.024, size);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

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
 * Volumetric warm golden-amber light rising strictly UPWARD out of the kraft box
 * aperture (`y = -0.33 .. +0.32` local wall bounds): uses an upward SpotLight so zero
 * light leaks through the thin exterior cardboard walls or floor.
 */
export function createBoxOpeningGlowActor(): BoxOpeningGlowActor {
  const group = new THREE.Group();

  const seamTex = createSeamGlowTexture(512);
  const beamTex = createRisingBeamTexture(512);

  // Subtle crack glow centered right along the front lid slit (y = +0.31 top wall rim)
  const seamGeo = new THREE.PlaneGeometry(1.24, 0.44);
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
  seamMesh.position.set(0, 0.31, 0.68);
  seamMesh.rotation.x = -0.3;
  seamMesh.renderOrder = 3;

  // Confine rising columns well inside the 2.10 x 2.10 cavity above the tray floor (-0.12)
  const beamGeo = new THREE.PlaneGeometry(1.28, 2.5);
  beamGeo.translate(0, 1.25, 0);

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
  beamMeshA.position.set(0, -0.1, 0.0);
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
  beamMeshB.position.set(0, -0.1, 0.0);
  beamMeshB.rotation.y = Math.PI * 0.28;
  beamMeshB.renderOrder = 2;

  // Upper burst halo centered well above the open rim (+0.95) so it never touches box sides
  const flashGeo = new THREE.PlaneGeometry(2.2, 2.2);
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
  flashMesh.position.set(0, 0.95, 0.0);
  flashMesh.renderOrder = 4;

  group.add(seamMesh, beamMeshA, beamMeshB, flashMesh);

  // Upward-aimed SpotLight ensures interior & lid glow brightly without leaking through outside walls
  const light = new THREE.SpotLight('#ffcf76', 0, 8.2, 0.72, 0.92, 1.4);
  light.position.set(0, -0.16, 0.0);
  light.target.position.set(0, 3.2, 0.0);

  return {
    group,
    light,
    update: ({ elapsed, stage, motionScale }) => {
      const glow = stage.boxGlowProgress;
      const shake = stage.boxShakeProgress;
      const burst = stage.burstOutProgress;
      const gather = stage.ribbonGatherProgress;

      const lingerFade = 1 - clamp((stage.pamphletLiftProgress - 0.02) / 0.3, 0, 1);
      const settleDown = clamp(1 - gather * 1.1, 0, 1);
      const activeEnv = clamp(glow * lingerFade * settleDown, 0, 1);

      if (activeEnv <= 0.002) {
        group.visible = false;
        light.intensity = 0;
        return;
      }
      group.visible = true;

      const shimmer =
        1 +
        0.07 * Math.sin(elapsed * 4.2 * motionScale) +
        0.14 * shake * Math.sin(elapsed * 30 * motionScale);

      // Crack glow shows gently only while lid is cracking/mid-open, then gives way cleanly to the tall column
      const seamOpenFade = 1 - Math.max(0, stage.boxOpenProgress - 0.55) / 0.45;
      seamMat.opacity = clamp(
        (0.24 + 0.55 * glow) * seamOpenFade * settleDown * lingerFade,
        0,
        0.68
      );
      seamMesh.scale.set(0.85 + glow * 0.15, 0.55 + glow * 0.45, 1);

      const heightGrow = 0.22 + glow * 0.96 + burst * 0.54;
      const widthGrow = 0.65 + glow * 0.22 + burst * 0.1;
      const beamAlpha = clamp(
        (glow * 0.54 + burst * 0.22 + shake * 0.16) *
          settleDown *
          lingerFade *
          shimmer,
        0,
        0.74
      );
      beamMeshA.scale.set(widthGrow, heightGrow, 1);
      beamMeshB.scale.set(widthGrow * 1.04, heightGrow * 0.92, 1);
      beamMatA.opacity = beamAlpha;
      beamMatB.opacity = beamAlpha * 0.68;

      const burstPulse = Math.sin(clamp(burst / 0.75, 0, 1) * Math.PI);
      const flashScale = 0.4 + glow * 0.35 + burstPulse * 0.62;
      flashMesh.scale.setScalar(flashScale);
      flashMat.opacity = clamp(
        (shake * 0.28 + burstPulse * 0.5) * lingerFade * settleDown,
        0,
        0.74
      );

      light.intensity = clamp(
        (0.6 + glow * 3.0 + shake * 1.6 + burstPulse * 2.2) *
          settleDown *
          lingerFade,
        0,
        6.0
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
