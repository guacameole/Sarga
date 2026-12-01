import * as THREE from 'three';
import { clamp, damp } from '@/lib/asciiRamp';
import { createSeededPrng } from '@/lib/trikalaPamphletData';

export interface PeacockFeatherActor {
  group: THREE.Group;
  update: (params: {
    dt: number;
    elapsed: number;
    progress: number;
    camera: THREE.PerspectiveCamera;
    cardTarget: {
      group: THREE.Object3D;
      wipeDir: THREE.Vector2;
      width: number;
      depth: number;
    };
  }) => void;
  dispose: () => void;
}

const FEATHER_W = 1024;
const FEATHER_H = 1280;

/**
 * Paints an organic, crisp, iridescent peacock feather (mor-pankh) inspired by
 * botanical 3D reference:
 * - Graceful S-curved brown-to-emerald central rachis quill tapering into the eye halo
 * - Discrete airy curved lower emerald barb fronds with natural filament crossings
 * - Dense overlapping emerald-lime crown plumes filling smoothly across the top crest
 * - Asymmetric 6-tone ocellus: orchid-violet/lime outer rim, combed honey-copper gold ring,
 *   electric turquoise tear ring, and deep cobalt-indigo kidney core
 */
function paintPeacockFeatherCanvas(ctx: CanvasRenderingContext2D): void {
  const rnd = createSeededPrng(9421);
  ctx.clearRect(0, 0, FEATHER_W, FEATHER_H);

  const cx = 504;
  const stemBottomY = 1260;
  const eyeCenterY = 468;

  const bowAt = (y: number): number => {
    const t = clamp((stemBottomY - y) / (stemBottomY - 120), 0, 1);
    return cx + Math.sin(t * Math.PI * 1.15) * -22 + t * 14;
  };

  // 1. Airy discrete curved emerald-green barb filaments along lower & mid stem
  ctx.save();
  ctx.lineCap = 'round';
  for (const side of [-1, 1] as const) {
    const count = 64;
    for (let i = 0; i < count; i++) {
      const s = i / (count - 1);
      const anchorY = stemBottomY - 36 - s * 660;
      const ax = bowAt(anchorY);
      const len = 104 + Math.pow(s, 0.7) * 276 + (rnd() - 0.5) * 44;
      const rise = 96 + s * 198 + (rnd() - 0.5) * 36;
      const tipWave = Math.sin(s * Math.PI * 2.1 + rnd() * 1.2) * 22;

      const tipX = ax + side * len;
      const tipY = anchorY - rise + tipWave;
      const cp1X = ax + side * len * (0.28 + rnd() * 0.08);
      const cp1Y = anchorY - rise * (0.04 + rnd() * 0.14);
      const cp2X = ax + side * len * (0.72 + rnd() * 0.08);
      const cp2Y = anchorY - rise * (0.44 + rnd() * 0.22);

      const g = ctx.createLinearGradient(ax, anchorY, tipX, tipY);
      g.addColorStop(0, '#165a2e');
      g.addColorStop(0.42, '#27994c');
      g.addColorStop(0.84, '#36b45f');
      g.addColorStop(1, '#153f23');

      ctx.strokeStyle = 'rgba(8, 28, 16, 0.65)';
      ctx.lineWidth = 3.1 - s * 0.55;
      ctx.beginPath();
      ctx.moveTo(ax, anchorY);
      ctx.bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, tipX, tipY);
      ctx.stroke();

      ctx.strokeStyle = g;
      ctx.lineWidth = 1.95 - s * 0.35;
      ctx.beginPath();
      ctx.moveTo(ax, anchorY);
      ctx.bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, tipX, tipY);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 2. Lush overlapping emerald crown plumage cupping the eye seamlessly around top crest
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const s = i / 419; // spans smoothly around upper spine + crest angle
    const anchorY = 645 - s * 315;
    const ax = bowAt(anchorY);
    const side = i % 2 === 0 ? -1 : 1;
    // Near apex (s > 0.72), flare slightly closer to vertical so top crest is completely full with zero V-gap
    const fanSpread = s > 0.72 ? 0.38 + (1 - s) * 2.2 : 1.0;
    const profile = Math.sin(Math.pow(s, 0.68) * Math.PI * 0.88 + 0.18);
    const len = (54 + profile * 245) * fanSpread + rnd() * 44;
    const rise = 90 + s * 170 + (s > 0.72 ? 50 : 0) + rnd() * 34;

    const tipX = ax + side * len + (rnd() - 0.5) * 26;
    const tipY = anchorY - rise;
    const cp1X = ax + side * len * 0.36;
    const cp1Y = anchorY - rise * (0.15 + rnd() * 0.14);
    const cp2X = ax + side * len * 0.74;
    const cp2Y = anchorY - rise * (0.54 + rnd() * 0.18);

    const g = ctx.createLinearGradient(ax, anchorY, tipX, tipY);
    g.addColorStop(0, '#0f4d28');
    g.addColorStop(0.45, i % 3 === 0 ? '#38b556' : '#1b7a41');
    g.addColorStop(0.84, i % 5 === 0 ? '#84c948' : '#269652');
    g.addColorStop(1, '#123e22');

    ctx.strokeStyle = 'rgba(8, 28, 16, 0.5)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ax, anchorY);
    ctx.bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, tipX, tipY);
    ctx.stroke();

    ctx.strokeStyle = g;
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(ax, anchorY);
    ctx.bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, tipX, tipY);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Sculpted Ocellus (Orchid-violet & lime outer ring -> copper gold -> turquoise -> cobalt kidney core)
  const ex = bowAt(eyeCenterY);
  const ey = eyeCenterY;

  ctx.save();
  ctx.translate(ex, ey);

  const cupGrad = ctx.createRadialGradient(0, 14, 58, 0, 12, 204);
  cupGrad.addColorStop(0, 'rgba(14, 56, 30, 0.96)');
  cupGrad.addColorStop(0.75, 'rgba(18, 68, 38, 0.82)');
  cupGrad.addColorStop(1, 'rgba(14, 52, 28, 0)');
  ctx.fillStyle = cupGrad;
  ctx.beginPath();
  ctx.ellipse(0, 8, 178, 208, 0, 0, Math.PI * 2);
  ctx.fill();

  // A. Outer Chartreuse-Lime & Iridescent Orchid-Violet Halo
  const rimGrad = ctx.createRadialGradient(-34, -36, 98, 26, 22, 178);
  rimGrad.addColorStop(0, '#c0e852');
  rimGrad.addColorStop(0.55, '#9ed648');
  rimGrad.addColorStop(0.82, '#9a72c6');
  rimGrad.addColorStop(1, '#6f4b99');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 150, 176, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft feathery radial barbules around outer lilac-lime rim (non-uniform natural lengths)
  for (let i = 0; i < 480; i++) {
    const a = (i / 480) * Math.PI * 2 + (rnd() - 0.5) * 0.02;
    const rx = Math.cos(a);
    const ry = Math.sin(a);
    const r0 = 116 + rnd() * 14;
    const r1 = 152 + rnd() * 24;
    const violetBias = clamp(rx * 0.65 + ry * 0.45 + 0.2, 0, 1);
    ctx.strokeStyle =
      rnd() < violetBias * 0.72
        ? 'rgba(154, 108, 204, 0.62)'
        : i % 2 === 0
          ? 'rgba(196, 236, 94, 0.55)'
          : 'rgba(34, 128, 62, 0.48)';
    ctx.lineWidth = 1.2 + rnd() * 0.8;
    ctx.beginPath();
    ctx.moveTo(rx * r0 * 0.86, ry * r0);
    ctx.lineTo(rx * r1 * 0.86, ry * r1);
    ctx.stroke();
  }

  // B. Warm Honey-Copper-Gold Teardrop Halo
  const copperGrad = ctx.createLinearGradient(0, -142, 0, 146);
  copperGrad.addColorStop(0, '#df9c22');
  copperGrad.addColorStop(0.52, '#c07616');
  copperGrad.addColorStop(1, '#843b08');
  ctx.fillStyle = copperGrad;
  ctx.beginPath();
  ctx.ellipse(0, 4, 124, 148, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(38, 20, 8, 0.68)';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  for (let i = 0; i < 360; i++) {
    const a = (i / 360) * Math.PI * 2 + (rnd() - 0.5) * 0.015;
    const rx = Math.cos(a);
    const ry = Math.sin(a);
    const r0 = 76 + rnd() * 12;
    const r1 = 136 + rnd() * 10;
    ctx.strokeStyle =
      i % 2 === 0 ? 'rgba(246, 198, 84, 0.34)' : 'rgba(92, 38, 8, 0.36)';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(rx * r0 * 0.85, ry * r0 + 4);
    ctx.lineTo(rx * r1 * 0.85, ry * r1 + 4);
    ctx.stroke();
  }

  // C. Luminous Turquoise-Cyan Tear Ring
  const turqGrad = ctx.createRadialGradient(-10, -4, 16, 0, 6, 94);
  turqGrad.addColorStop(0, '#3beaf4');
  turqGrad.addColorStop(0.68, '#14aec8');
  turqGrad.addColorStop(1, '#0c6b82');
  ctx.fillStyle = turqGrad;
  ctx.beginPath();
  ctx.ellipse(-2, 6, 80, 92, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(12, 34, 40, 0.88)';
  ctx.lineWidth = 3.0;
  ctx.stroke();

  // D. Velvety Cobalt-Indigo Heart/Kidney Pupil
  const sapGrad = ctx.createRadialGradient(8, -10, 8, 6, 2, 62);
  sapGrad.addColorStop(0, '#1868d8');
  sapGrad.addColorStop(0.62, '#0a368a');
  sapGrad.addColorStop(1, '#041442');
  ctx.fillStyle = sapGrad;
  ctx.beginPath();
  ctx.moveTo(8, -56);
  ctx.bezierCurveTo(44, -56, 58, -16, 52, 24);
  ctx.bezierCurveTo(46, 56, 16, 66, -2, 52);
  ctx.bezierCurveTo(-18, 40, -14, 18, 4, 8);
  ctx.bezierCurveTo(14, 2, 4, -14, -12, -16);
  ctx.bezierCurveTo(-30, -18, -28, -56, 8, -56);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(4, 14, 48, 0.92)';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Fine radial barbules inside turquoise + cobalt eye
  for (let i = 0; i < 200; i++) {
    const a = (i / 200) * Math.PI * 2;
    const rx = Math.cos(a);
    const ry = Math.sin(a);
    ctx.strokeStyle = 'rgba(18, 44, 84, 0.22)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(rx * 18, ry * 22);
    ctx.lineTo(rx * 78, ry * 90);
    ctx.stroke();
  }

  ctx.restore();

  // 4. Sculpted brown-to-emerald central rachis stem terminating cleanly at lower ocellus base
  ctx.save();
  for (let y = stemBottomY; y >= eyeCenterY + 136; y -= 1.5) {
    const t = clamp((stemBottomY - y) / (stemBottomY - (eyeCenterY + 136)), 0, 1);
    const sx = bowAt(y);
    const radius = (7.2 * (1 - t * 0.72) + 1.3) * 0.5;
    ctx.fillStyle = t < 0.35 ? '#6e523a' : t < 0.7 ? '#523b28' : '#285630';
    ctx.beginPath();
    ctx.arc(sx, y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(220, 200, 170, 0.32)';
    ctx.beginPath();
    ctx.arc(sx - radius * 0.3, y, radius * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Dense iridescent real peacock feather (mor-pankh) sweeping in from a randomized corner/edge
 * across the Two Points card front to reveal the handwritten poem underneath.
 */
export function createPeacockFeatherActor(): PeacockFeatherActor {
  const canvas = document.createElement('canvas');
  canvas.width = FEATHER_W;
  canvas.height = FEATHER_H;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    paintPeacockFeatherCanvas(ctx);
  }

  const featherMap = new THREE.CanvasTexture(canvas);
  featherMap.colorSpace = THREE.SRGBColorSpace;
  featherMap.anisotropy = 8;

  const mat = new THREE.MeshPhysicalMaterial({
    map: featherMap,
    transparent: true,
    alphaTest: 0.015,
    depthWrite: false,
    roughness: 0.38,
    metalness: 0.12,
    iridescence: 0.85,
    iridescenceIOR: 1.45,
    sheen: 0.65,
    sheenRoughness: 0.35,
    sheenColor: new THREE.Color('#4ee0b8'),
    emissive: '#144438',
    emissiveMap: featherMap,
    emissiveIntensity: 0.28,
    side: THREE.DoubleSide,
  });

  // Gently arched 3D feather plane matching 1024:1280 portrait botanical proportions
  const geo = new THREE.PlaneGeometry(0.98, 1.225, 14, 18);
  const posAttr = geo.getAttribute('position');
  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    posAttr.setZ(i, -0.06 * (px * px) + 0.025 * Math.sin(py * 2.1));
  }
  posAttr.needsUpdate = true;
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 15;
  // Anchor the eye ocellus (y = 468 / 1280) near local origin so sweep arcs cleanly across card face
  mesh.position.set(0, -0.16, 0);

  const group = new THREE.Group();
  group.add(mesh);

  let smoothWipe = 0;
  let activeCardGroup: THREE.Object3D | null = null;
  const cardWorldPos = new THREE.Vector3();
  const camForward = new THREE.Vector3();
  const negCamForward = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const cardWorldScale = new THREE.Vector3();
  const alignQuat = new THREE.Quaternion();
  const baseFaceQuat = new THREE.Quaternion();
  const swayEuler = new THREE.Euler();
  const swayQuat = new THREE.Quaternion();

  return {
    group,
    update: ({ dt, elapsed, progress, camera, cardTarget }) => {
      if (cardTarget.group !== activeCardGroup) {
        activeCardGroup = cardTarget.group;
        smoothWipe = progress;
      }
      const target = progress;
      smoothWipe =
        target >= 0.9995 && smoothWipe > 0.996
          ? 1
          : target <= 0.0005 && smoothWipe < 0.002
            ? 0
            : damp(smoothWipe, target, 7.2, dt);

      const isActive = smoothWipe > 0.003 && smoothWipe < 0.996;
      group.visible = isActive;
      if (!isActive) return;

      cardTarget.group.getWorldPosition(cardWorldPos);
      cardTarget.group.getWorldScale(cardWorldScale);
      camera.getWorldDirection(camForward);
      negCamForward.copy(camForward).negate();
      camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

      const planeDist = Math.max(2.0, cardWorldPos.distanceTo(camera.position));
      const visH =
        2 * planeDist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      const visW = visH * camera.aspect;

      const dx = cardTarget.wipeDir.x;
      const dy = cardTarget.wipeDir.y;
      const px = -dy;
      const py = dx;

      const rMax = 0.5 * (Math.abs(dx) + Math.abs(dy));
      const cardSpanW = cardTarget.width * cardWorldScale.x;
      const cardSpanH = cardTarget.depth * cardWorldScale.y;

      const cardT = clamp((smoothWipe - 0.14) / 0.72, 0, 1);
      const enterStart = -Math.max(visW, visH) * 0.88;
      const cardStart =
        (-rMax - 0.08) * Math.hypot(cardSpanW * dx, cardSpanH * dy);
      const cardEnd = (rMax + 0.08) * Math.hypot(cardSpanW * dx, cardSpanH * dy);
      const exitEnd = Math.max(visW, visH) * 0.95;

      let sweepDist: number;
      if (smoothWipe < 0.14) {
        const uIn = smoothWipe / 0.14;
        const ease = uIn * uIn * (3 - 2 * uIn);
        sweepDist = enterStart + (cardStart - enterStart) * ease;
      } else if (smoothWipe > 0.86) {
        const uOut = (smoothWipe - 0.86) / 0.14;
        const ease = uOut * uOut * (3 - 2 * uOut);
        sweepDist = cardEnd + (exitEnd - cardEnd) * ease;
      } else {
        sweepDist = cardStart + (cardEnd - cardStart) * cardT;
      }

      const arcSway = Math.sin(smoothWipe * Math.PI) * 0.14;
      const hoverZ = 0.075 + Math.sin(smoothWipe * Math.PI) * 0.04;

      group.position
        .copy(cardWorldPos)
        .addScaledVector(camRight, dx * sweepDist + px * arcSway)
        .addScaledVector(camUp, dy * sweepDist + py * arcSway)
        .addScaledVector(negCamForward, hoverZ);

      baseFaceQuat.copy(camera.quaternion);
      const sweepAngle = Math.atan2(dy, dx);
      const targetRotZ = sweepAngle - Math.PI * 0.68;
      alignQuat.setFromAxisAngle(negCamForward, targetRotZ);
      swayEuler.set(
        Math.sin(elapsed * 4.2 + smoothWipe * 6) * 0.08,
        Math.cos(elapsed * 3.6 + smoothWipe * 5) * 0.08,
        Math.sin(smoothWipe * Math.PI * 2) * 0.1
      );
      swayQuat.setFromEuler(swayEuler);

      group.quaternion.copy(baseFaceQuat);
      group.quaternion.premultiply(alignQuat);
      group.quaternion.multiply(swayQuat);

      const fadeScale =
        smoothWipe < 0.08
          ? smoothWipe / 0.08
          : smoothWipe > 0.92
            ? (1 - smoothWipe) / 0.08
            : 1;
      group.scale.setScalar(
        (0.95 + 0.14 * cardWorldScale.x * 0.6) * clamp(fadeScale, 0.01, 1)
      );
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
      featherMap.dispose();
    },
  };
}
