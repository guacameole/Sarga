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
    camera: THREE.Camera;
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

    // Feathered silk vertical glow column with organic elliptical plumes (zero discrete sharp ray stripes)
    const vGrad = ctx.createLinearGradient(0, size, 0, 0);
    vGrad.addColorStop(0.0, 'rgba(255, 244, 204, 0.0)');
    vGrad.addColorStop(0.14, 'rgba(255, 244, 204, 0.24)');
    vGrad.addColorStop(0.32, 'rgba(255, 232, 166, 0.82)');
    vGrad.addColorStop(0.56, 'rgba(255, 193, 90, 0.42)');
    vGrad.addColorStop(0.84, 'rgba(255, 162, 58, 0.1)');
    vGrad.addColorStop(1.0, 'rgba(255, 142, 46, 0.0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    for (let i = -2; i <= 2; i++) {
      const cx = size * (0.5 + i * 0.11);
      const cy = size * (0.64 - Math.abs(i) * 0.06);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(0.32, 1.0);
      const plume = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.36);
      plume.addColorStop(0.0, 'rgba(255, 250, 224, 0.24)');
      plume.addColorStop(0.45, 'rgba(255, 220, 146, 0.08)');
      plume.addColorStop(1.0, 'rgba(255, 184, 88, 0.0)');
      ctx.fillStyle = plume;
      ctx.fillRect(-size, -size, size * 2, size * 2);
      ctx.restore();
    }
    ctx.restore();

    ctx.globalCompositeOperation = 'destination-in';
    const hMask = ctx.createLinearGradient(0, 0, size, 0);
    hMask.addColorStop(0.0, 'rgba(0, 0, 0, 0.0)');
    hMask.addColorStop(0.18, 'rgba(0, 0, 0, 0.48)');
    hMask.addColorStop(0.5, 'rgba(0, 0, 0, 1.0)');
    hMask.addColorStop(0.82, 'rgba(0, 0, 0, 0.48)');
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

  // Single vertical Y-billboarded volumetric light column (zero X-seam intersections)
  const beamGeo = new THREE.PlaneGeometry(1.42, 2.75);
  beamGeo.translate(0, 1.375, 0);

  const beamMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    color: '#ffe8b4',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.set(0, -0.1, 0.0);
  beamMesh.renderOrder = 2;

  // Upper burst halo billboarded to camera above open tray rim (+1.05)
  const flashGeo = new THREE.PlaneGeometry(2.35, 2.35);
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
  flashMesh.position.set(0, 1.05, 0.0);
  flashMesh.renderOrder = 4;

  group.add(seamMesh, beamMesh, flashMesh);

  // Upward-aimed SpotLight ensures interior & lid glow brightly without leaking through outside walls
  const light = new THREE.SpotLight('#ffcf76', 0, 8.2, 0.72, 0.92, 1.4);
  light.position.set(0, -0.16, 0.0);
  light.target.position.set(0, 3.2, 0.0);

  const camWorldPos = new THREE.Vector3();
  const camLocalPos = new THREE.Vector3();
  const groupWorldQuat = new THREE.Quaternion();

  return {
    group,
    light,
    update: ({ elapsed, stage, motionScale, camera }) => {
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

      camera.getWorldPosition(camWorldPos);
      camLocalPos.copy(camWorldPos);
      group.worldToLocal(camLocalPos);
      beamMesh.rotation.y = Math.atan2(camLocalPos.x, camLocalPos.z);

      group.getWorldQuaternion(groupWorldQuat);
      groupWorldQuat.invert();
      flashMesh.quaternion.copy(groupWorldQuat).multiply(camera.quaternion);

      const shimmer =
        1 +
        0.07 * Math.sin(elapsed * 4.2 * motionScale) +
        0.14 * shake * Math.sin(elapsed * 30 * motionScale);

      // Crack glow wakes as lid separates, then softens as the tall column rises
      const seamOpenFade = 1 - Math.max(0, stage.boxOpenProgress - 0.5) / 0.5;
      seamMat.opacity = clamp(
        (0.24 + 0.55 * glow) * seamOpenFade * settleDown * lingerFade,
        0,
        0.68
      );
      seamMesh.scale.set(0.85 + glow * 0.15, 0.55 + glow * 0.45, 1);

      const heightGrow = 0.24 + glow * 1.02 + burst * 0.56;
      const widthGrow = 0.66 + glow * 0.24 + burst * 0.12;
      const beamAlpha = clamp(
        (glow * 0.64 + burst * 0.24 + shake * 0.16) *
          settleDown *
          lingerFade *
          shimmer,
        0,
        0.78
      );
      beamMesh.scale.set(widthGrow, heightGrow, 1);
      beamMat.opacity = beamAlpha;

      const burstPulse = Math.sin(clamp(burst / 0.75, 0, 1) * Math.PI);
      const flashScale = 0.42 + glow * 0.38 + burstPulse * 0.65;
      flashMesh.scale.setScalar(flashScale);
      flashMat.opacity = clamp(
        (shake * 0.28 + burstPulse * 0.48) * lingerFade * settleDown,
        0,
        0.72
      );

      light.intensity = clamp(
        (0.6 + glow * 3.2 + shake * 1.6 + burstPulse * 2.2) *
          settleDown *
          lingerFade,
        0,
        6.2
      );
    },
    dispose: () => {
      seamGeo.dispose();
      beamGeo.dispose();
      flashGeo.dispose();
      seamMat.dispose();
      beamMat.dispose();
      flashMat.dispose();
      seamTex.dispose();
      beamTex.dispose();
    },
  };
}
