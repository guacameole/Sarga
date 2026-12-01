import * as THREE from 'three';

export type GraphitePencilUpdateParams = {
  dt: number;
  elapsed: number;
  camera: THREE.Camera;
  wipeProgress: number;
  cardGroup: THREE.Group;
  wipeDir: THREE.Vector2;
  cardWidth: number;
  cardDepth: number;
};

export type GraphitePencilActor = {
  group: THREE.Group;
  update: (params: GraphitePencilUpdateParams) => void;
  dispose: () => void;
};

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * Generates an ivory white 6-petal Parijat (night-jasmine) blossom with its signature coral-orange heart.
 */
function createParijatBlossomTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(c, c);

    // 6 asymmetrical cream-white petals
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i / 6) * Math.PI * 2 + 0.15);
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.bezierCurveTo(size * 0.14, -size * 0.18, size * 0.15, -size * 0.36, 2, -size * 0.42);
      ctx.bezierCurveTo(-size * 0.08, -size * 0.34, -size * 0.09, -size * 0.16, 0, -4);
      const pg = ctx.createLinearGradient(0, -4, 0, -size * 0.42);
      pg.addColorStop(0.0, 'rgba(255, 240, 224, 0.96)');
      pg.addColorStop(0.65, 'rgba(255, 253, 248, 0.96)');
      pg.addColorStop(1.0, 'rgba(244, 242, 236, 0.86)');
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.restore();
    }

    // Coral-vermilion parijat nectar tube heart
    const heart = ctx.createRadialGradient(0, 0, 1, 0, 0, size * 0.11);
    heart.addColorStop(0.0, 'rgba(224, 86, 44, 0.98)');
    heart.addColorStop(0.6, 'rgba(232, 108, 52, 0.88)');
    heart.addColorStop(1.0, 'rgba(255, 242, 224, 0.0)');
    ctx.fillStyle = heart;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.11, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCharcoalDustTexture(size = 64): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(42, 42, 46, 0.72)');
    grad.addColorStop(0.5, 'rgba(54, 54, 58, 0.34)');
    grad.addColorStop(1.0, 'rgba(40, 40, 44, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const PETAL_COUNT = 22;
const DUST_COUNT = 26;

/**
 * Tilted carved cedar-and-graphite artist pencil sweeping in rapid shaded strokes
 * across the Face keepsake, trailed by fluttering Parijat night-jasmine blossoms
 * and soft charcoal dust motes.
 */
export function createGraphitePencilActor(): GraphitePencilActor {
  const group = new THREE.Group();
  group.visible = false;

  // Pencil assembly positioned so local origin (0, 0, 0) sits right at the sharpened graphite tip
  const pencilModel = new THREE.Group();

  const graphiteMat = new THREE.MeshStandardMaterial({
    color: '#222428',
    metalness: 0.42,
    roughness: 0.38,
    transparent: true,
    opacity: 1,
  });
  const cedarWoodMat = new THREE.MeshStandardMaterial({
    color: '#d8b084',
    roughness: 0.78,
    metalness: 0.02,
    transparent: true,
    opacity: 1,
  });
  const barrelMat = new THREE.MeshStandardMaterial({
    color: '#1b1d22',
    emissive: '#090a0c',
    emissiveIntensity: 0.25,
    roughness: 0.36,
    metalness: 0.14,
    transparent: true,
    opacity: 1,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#cfa456',
    emissive: '#3b2608',
    emissiveIntensity: 0.2,
    metalness: 0.84,
    roughness: 0.28,
    transparent: true,
    opacity: 1,
  });

  // 1. Lead tip cone extending Y: 0 .. 0.036
  const leadGeo = new THREE.ConeGeometry(0.0056, 0.036, 12);
  leadGeo.rotateX(Math.PI);
  leadGeo.translate(0, 0.018, 0);
  const leadMesh = new THREE.Mesh(leadGeo, graphiteMat);

  // 2. Faceted cedar sharpening collar extending Y: 0.036 .. 0.128
  const woodConeGeo = new THREE.CylinderGeometry(0.0175, 0.0056, 0.092, 6);
  woodConeGeo.translate(0, 0.082, 0);
  const woodMesh = new THREE.Mesh(woodConeGeo, cedarWoodMat);

  // 3. Hexagonal dark graphite barrel extending Y: 0.128 .. 1.04
  const barrelGeo = new THREE.CylinderGeometry(0.0175, 0.0175, 0.912, 6);
  barrelGeo.translate(0, 0.584, 0);
  const barrelMesh = new THREE.Mesh(barrelGeo, barrelMat);

  // 4. Antique brass ferrule + matte charcoal cap extending Y: 1.04 .. 1.15
  const ferruleGeo = new THREE.CylinderGeometry(0.0188, 0.0188, 0.072, 16);
  ferruleGeo.translate(0, 1.076, 0);
  const ferruleMesh = new THREE.Mesh(ferruleGeo, brassMat);

  const capGeo = new THREE.CylinderGeometry(0.0165, 0.0175, 0.042, 16);
  capGeo.translate(0, 1.132, 0);
  const capMesh = new THREE.Mesh(capGeo, graphiteMat);

  [leadMesh, woodMesh, barrelMesh, ferruleMesh, capMesh].forEach((m) => {
    m.renderOrder = 25;
    m.castShadow = false;
    pencilModel.add(m);
  });

  // Tilt into natural painter's grip (~42° off paper + angled diagonally up-right toward viewer)
  const pencilTiltPivot = new THREE.Group();
  pencilTiltPivot.add(pencilModel);

  const parijatTex = createParijatBlossomTexture(128);
  const dustTex = createCharcoalDustTexture(64);

  const petalPositions = new Float32Array(PETAL_COUNT * 3);
  const petalMeta = Array.from({ length: PETAL_COUNT }, (_, idx) => ({
    offsetFrac: -((idx + 0.5) / PETAL_COUNT) * 0.92,
    lateral: (((idx * 37) % 14) - 6.5) * 0.085,
    phase: idx * 1.41,
    flutterSpeed: 1.8 + (idx % 5) * 0.35,
  }));
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPositions, 3));
  const petalMat = new THREE.PointsMaterial({
    map: parijatTex,
    color: '#ffffff',
    size: 0.068,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
  });
  const petals = new THREE.Points(petalGeo, petalMat);
  petals.renderOrder = 22;
  petals.frustumCulled = false;

  const dustPositions = new Float32Array(DUST_COUNT * 3);
  const dustMeta = Array.from({ length: DUST_COUNT }, (_, idx) => ({
    lag: (idx / DUST_COUNT) * 0.34,
    spread: (((idx * 29) % 12) - 5.5) * 0.036,
    phase: idx * 0.93,
  }));
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    map: dustTex,
    color: '#323438',
    size: 0.022,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.renderOrder = 21;
  dust.frustumCulled = false;

  group.add(petals, dust, pencilTiltPivot);

  const camForward = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const sweepWorldDir = new THREE.Vector3();
  const sweepPerpWorld = new THREE.Vector3();
  const cardCenter = new THREE.Vector3();
  const leadWorld = new THREE.Vector3();
  const basisMat = new THREE.Matrix4();
  const pTmp = new THREE.Vector3();

  let smoothWipe = 0;

  return {
    group,
    update: ({
      dt,
      elapsed,
      camera,
      wipeProgress,
      cardGroup,
      wipeDir,
      cardWidth,
      cardDepth,
    }) => {
      const clampedDt = clamp(dt, 0, 0.05);
      smoothWipe =
        wipeProgress >= 0.9995 && smoothWipe > 0.996
          ? 1
          : wipeProgress <= 0.0005 && smoothWipe < 0.002
            ? 0
            : smoothWipe +
              (wipeProgress - smoothWipe) * (1 - Math.exp(-8.5 * clampedDt));

      if (smoothWipe <= 0.004 || smoothWipe >= 0.996) {
        group.visible = false;
        return;
      }
      group.visible = true;

      camera.updateMatrixWorld();
      cardGroup.updateMatrixWorld();

      camForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      camRight.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
      camUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();

      cardGroup.getWorldPosition(cardCenter);
      cardCenter.addScaledVector(camForward, -0.024);

      // Map card 2D wipeDir (right, up) into world space
      sweepWorldDir
        .set(0, 0, 0)
        .addScaledVector(camRight, wipeDir.x)
        .addScaledVector(camUp, wipeDir.y);
      if (sweepWorldDir.lengthSq() < 1e-6) {
        sweepWorldDir.copy(camRight);
      } else {
        sweepWorldDir.normalize();
      }
      sweepPerpWorld.crossVectors(camForward, sweepWorldDir).normalize();

      const maxSpan =
        0.5 * (Math.abs(wipeDir.x) * cardWidth + Math.abs(wipeDir.y) * cardDepth) +
        0.18;

      const cardT = clamp((smoothWipe - 0.14) / 0.72, 0, 1);
      const enterLift = 1 - smoothstep(0.0, 0.14, smoothWipe);
      const exitLift = smoothstep(0.86, 1.0, smoothWipe);

      const sweepAlong =
        -maxSpan * 1.35 * enterLift +
        (-maxSpan + 2 * maxSpan * cardT) * (1 - enterLift) +
        maxSpan * 0.42 * exitLift;

      // Sculptural diagonal cross-hatch stroke cadence while crossing the paper
      const activeShade = smoothstep(0.08, 0.22, smoothWipe) * (1 - smoothstep(0.78, 0.94, smoothWipe));
      const hatchOsc =
        Math.sin(smoothWipe * Math.PI * 11.0) * 0.105 * activeShade;
      const hoverForward = -(enterLift + exitLift) * 0.22 - 0.008;

      leadWorld
        .copy(cardCenter)
        .addScaledVector(sweepWorldDir, sweepAlong)
        .addScaledVector(sweepPerpWorld, hatchOsc)
        .addScaledVector(camForward, hoverForward);

      pencilTiltPivot.position.copy(leadWorld);

      // Orient pencil shaft backward and gently elevated out of paper plane toward viewer
      const axisUp = new THREE.Vector3()
        .copy(camRight)
        .multiplyScalar(0.55)
        .addScaledVector(camUp, 0.48)
        .addScaledVector(camForward, -0.68)
        .normalize();
      const axisRight = new THREE.Vector3()
        .crossVectors(axisUp, camForward)
        .normalize();
      const axisBack = new THREE.Vector3()
        .crossVectors(axisRight, axisUp)
        .normalize();
      basisMat.makeBasis(axisRight, axisUp, axisBack);
      pencilTiltPivot.quaternion.setFromRotationMatrix(basisMat);
      pencilTiltPivot.rotateZ(Math.sin(smoothWipe * Math.PI * 11.0) * 0.085 * activeShade);

      const fade =
        smoothstep(0.0, 0.10, smoothWipe) * (1 - smoothstep(0.86, 1.0, smoothWipe));
      graphiteMat.opacity = fade;
      cedarWoodMat.opacity = fade;
      barrelMat.opacity = fade;
      brassMat.opacity = fade;

      // Update trailing Parijat night-jasmine blossoms along the newly shaded region
      const petalAttr = petalGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < PETAL_COUNT; i++) {
        const m = petalMeta[i];
        const trailPos = sweepAlong + m.offsetFrac * (0.65 + 0.55 * cardT);
        const flutterX =
          m.lateral + Math.sin(elapsed * m.flutterSpeed + m.phase) * 0.032;
        const driftUp = Math.cos(elapsed * 1.4 + m.phase) * 0.018;
        pTmp
          .copy(cardCenter)
          .addScaledVector(sweepWorldDir, trailPos)
          .addScaledVector(sweepPerpWorld, flutterX)
          .addScaledVector(camUp, driftUp)
          .addScaledVector(camForward, -0.032 - (i % 3) * 0.008);
        petalPositions[i * 3] = pTmp.x;
        petalPositions[i * 3 + 1] = pTmp.y;
        petalPositions[i * 3 + 2] = pTmp.z;
      }
      petalAttr.needsUpdate = true;
      petalMat.opacity = clamp(fade * smoothstep(0.08, 0.28, smoothWipe) * 0.88, 0, 1);

      // Update fine charcoal dust settling around graphite lead stroke
      const dustAttr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < DUST_COUNT; i++) {
        const d = dustMeta[i];
        pTmp
          .copy(leadWorld)
          .addScaledVector(sweepWorldDir, -d.lag)
          .addScaledVector(
            sweepPerpWorld,
            d.spread + Math.sin(elapsed * 3.8 + d.phase) * 0.014
          )
          .addScaledVector(camForward, -0.008);
        dustPositions[i * 3] = pTmp.x;
        dustPositions[i * 3 + 1] = pTmp.y;
        dustPositions[i * 3 + 2] = pTmp.z;
      }
      dustAttr.needsUpdate = true;
      dustMat.opacity = clamp(fade * activeShade * 0.72, 0, 1);
    },
    dispose: () => {
      leadGeo.dispose();
      woodConeGeo.dispose();
      barrelGeo.dispose();
      ferruleGeo.dispose();
      capGeo.dispose();
      graphiteMat.dispose();
      cedarWoodMat.dispose();
      barrelMat.dispose();
      brassMat.dispose();
      petalGeo.dispose();
      petalMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      parijatTex.dispose();
      dustTex.dispose();
    },
  };
}
