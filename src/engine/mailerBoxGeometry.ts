import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clamp } from '@/lib/asciiRamp';
import { BOX_DIMENSIONS } from '@/lib/boxKinematics';
import type { KraftTextureSet } from './kraftTexture';

export interface MailerBoxParts {
  root: THREE.Group;
  baseGroup: THREE.Group;
  lidHingePivot: THREE.Group;
  frontFlapPivot: THREE.Group;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  papersAnchor: THREE.Group;
  interiorLight: THREE.PointLight;
  materials: THREE.Material[];
  setBackdropDim: (dim: number) => void;
  setPrologueGlowReveal: (alpha: number, glowIntensity: number) => void;
  dispose: () => void;
}

function enableShadows(mesh: THREE.Mesh): THREE.Mesh {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Remaps ExtrudeGeometry UVs into [0.06, 0.94] so flat paper panels avoid
 * edge clamping artifacts while preserving subtle interior joint AO.
 */
function normalizeGeometryUvs(geometry: THREE.BufferGeometry): void {
  const uvAttr = geometry.getAttribute('uv');
  if (!uvAttr) return;

  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;

  for (let i = 0; i < uvAttr.count; i++) {
    const u = uvAttr.getX(i);
    const v = uvAttr.getY(i);
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  const spanU = Math.max(1e-5, maxU - minU);
  const spanV = Math.max(1e-5, maxV - minV);

  for (let i = 0; i < uvAttr.count; i++) {
    const nu = 0.06 + ((uvAttr.getX(i) - minU) / spanU) * 0.88;
    const nv = 0.06 + ((uvAttr.getY(i) - minV) / spanV) * 0.88;
    uvAttr.setXY(i, nu, nv);
  }
  uvAttr.needsUpdate = true;
}

/**
 * Sorts a thin single-sheet cardstock part's triangles into outer, inner, and
 * cut-edge material groups based on each triangle's geometric face normal.
 */
function partitionPaperGroups(
  source: THREE.BufferGeometry,
  classifyFaceNormal: (normal: THREE.Vector3, centroid: THREE.Vector3) => 0 | 1 | 2,
  edgeThicknessAxis?: 'x' | 'y' | 'z',
  edgeThicknessSpan = 0.01
): THREE.BufferGeometry {
  const geo = source.index ? source.toNonIndexed() : source;
  if (geo !== source) {
    source.dispose();
  }

  const posAttr = geo.getAttribute('position');
  const normAttr = geo.getAttribute('normal');
  const uvAttr = geo.getAttribute('uv');
  const vertCount = posAttr.count;
  const triCount = Math.floor(vertCount / 3);

  const buckets: [number[], number[], number[]] = [[], [], []];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cb = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const centroid = new THREE.Vector3();

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const i1 = i0 + 1;
    const i2 = i0 + 2;

    a.fromBufferAttribute(posAttr, i0);
    b.fromBufferAttribute(posAttr, i1);
    c.fromBufferAttribute(posAttr, i2);
    cb.subVectors(c, b);
    ab.subVectors(a, b);
    cb.cross(ab).normalize();
    centroid.copy(a).add(b).add(c).divideScalar(3);

    const groupIdx = classifyFaceNormal(cb, centroid);
    buckets[groupIdx].push(i0, i1, i2);
  }

  const reorderedPos = new Float32Array(vertCount * 3);
  const reorderedNorm = normAttr ? new Float32Array(vertCount * 3) : null;
  const reorderedUv = uvAttr ? new Float32Array(vertCount * 2) : null;

  geo.clearGroups();
  let cursor = 0;

  for (let m = 0; m < 3; m++) {
    const indices = buckets[m];
    if (indices.length === 0) continue;

    const start = cursor;
    for (let k = 0; k < indices.length; k++) {
      const srcIdx = indices[k];
      const px = posAttr.getX(srcIdx);
      const py = posAttr.getY(srcIdx);
      const pz = posAttr.getZ(srcIdx);

      reorderedPos[cursor * 3] = px;
      reorderedPos[cursor * 3 + 1] = py;
      reorderedPos[cursor * 3 + 2] = pz;

      if (reorderedNorm && normAttr) {
        reorderedNorm[cursor * 3] = normAttr.getX(srcIdx);
        reorderedNorm[cursor * 3 + 1] = normAttr.getY(srcIdx);
        reorderedNorm[cursor * 3 + 2] = normAttr.getZ(srcIdx);
      }

      if (reorderedUv && uvAttr) {
        if (m === 2 && edgeThicknessAxis) {
          const halfT = edgeThicknessSpan * 0.5;
          if (edgeThicknessAxis === 'y') {
            reorderedUv[cursor * 2] = (px + pz) * 0.9;
            reorderedUv[cursor * 2 + 1] = clamp((py + halfT) / edgeThicknessSpan, 0.04, 0.96);
          } else if (edgeThicknessAxis === 'z') {
            reorderedUv[cursor * 2] = (px + py) * 0.9;
            reorderedUv[cursor * 2 + 1] = clamp((pz + halfT) / edgeThicknessSpan, 0.04, 0.96);
          } else {
            reorderedUv[cursor * 2] = (py + pz) * 0.9;
            reorderedUv[cursor * 2 + 1] = clamp((px + halfT) / edgeThicknessSpan, 0.04, 0.96);
          }
        } else {
          reorderedUv[cursor * 2] = uvAttr.getX(srcIdx);
          reorderedUv[cursor * 2 + 1] = uvAttr.getY(srcIdx);
        }
      }
      cursor++;
    }
    geo.addGroup(start, indices.length, m);
  }

  geo.setAttribute('position', new THREE.BufferAttribute(reorderedPos, 3));
  if (reorderedNorm) {
    geo.setAttribute('normal', new THREE.BufferAttribute(reorderedNorm, 3));
  }
  if (reorderedUv) {
    geo.setAttribute('uv', new THREE.BufferAttribute(reorderedUv, 2));
  }

  return geo;
}

/**
 * Builds the slim curved side dust-wing contour matching the open box photo:
 * modest height (~32% wall height) tapering smoothly to the rear hinge and rounded at front.
 */
function createSideWingShape(lidDepth: number, wingHeight: number): THREE.Shape {
  const shape = new THREE.Shape();
  const rearStartU = 0.2;
  const arcEndU = 0.85;
  const frontFlatEndU = lidDepth - 0.28;
  const frontEndU = lidDepth - 0.09;

  shape.moveTo(rearStartU, 0);
  shape.bezierCurveTo(
    rearStartU + 0.06,
    wingHeight * 0.78,
    rearStartU + 0.3,
    wingHeight,
    arcEndU,
    wingHeight
  );
  shape.lineTo(frontFlatEndU, wingHeight);
  shape.bezierCurveTo(
    frontFlatEndU + 0.12,
    wingHeight,
    frontEndU,
    wingHeight * 0.56,
    frontEndU,
    0
  );
  shape.closePath();

  return shape;
}

/**
 * Builds the tapered front tuck-flap profile matching the open box photo:
 * gently angled sides and smoothly rounded front corners.
 */
function createFrontFlapShape(flapWidth: number, flapDepth: number): THREE.Shape {
  const halfRoot = flapWidth * 0.5;
  const halfShoulder = halfRoot - 0.065;
  const halfTip = halfRoot - 0.24;
  const shoulderZ = flapDepth * 0.68;

  const shape = new THREE.Shape();
  shape.moveTo(-halfRoot, 0);
  shape.lineTo(-halfShoulder, shoulderZ);
  shape.quadraticCurveTo(-halfShoulder + 0.03, flapDepth, -halfTip, flapDepth);
  shape.lineTo(halfTip, flapDepth);
  shape.quadraticCurveTo(halfShoulder - 0.03, flapDepth, halfShoulder, shoulderZ);
  shape.lineTo(halfRoot, 0);
  shape.closePath();

  return shape;
}

/**
 * Constructs a 10 x 10 x 3 cm (2.20 x 0.66 x 2.20) single-sheet kraft paper box
 * matching the uploaded reference photos:
 * - continuous single-paper folded top lid edge (zero separate lid rim or closure gap)
 * - tapered folded front-corner outer wall detail when viewed closed
 * - straight front wall top edge (zero finger cutout)
 * - 4 matte pale stone-cream corner tapes inside corners
 * - slim curved side dust wings and tapered front tuck flap
 */
export function createMailerBoxModel(textures: KraftTextureSet): MailerBoxParts {
  const root = new THREE.Group();
  const baseGroup = new THREE.Group();
  const lidHingePivot = new THREE.Group();
  const frontFlapPivot = new THREE.Group();
  const leftWingPivot = new THREE.Group();
  const rightWingPivot = new THREE.Group();
  const papersAnchor = new THREE.Group();

  const geometries: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };

  const outerMat = new THREE.MeshStandardMaterial({
    map: textures.outerMap,
    bumpMap: textures.bumpMap,
    bumpScale: 0.022,
    roughnessMap: textures.roughnessMap,
    roughness: 0.91,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });

  const innerMat = new THREE.MeshStandardMaterial({
    map: textures.innerMap,
    bumpMap: textures.bumpMap,
    bumpScale: 0.02,
    roughnessMap: textures.roughnessMap,
    roughness: 0.93,
    metalness: 0.0,
    envMapIntensity: 0.19,
  });

  const tapeMat = new THREE.MeshStandardMaterial({
    map: textures.tapeMap,
    bumpMap: textures.bumpMap,
    bumpScale: 0.004,
    roughness: 0.84,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });

  const cutEdgeMat = new THREE.MeshStandardMaterial({
    map: textures.edgeMap,
    bumpMap: textures.edgeBumpMap,
    bumpScale: 0.006,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });

  const creaseMat = new THREE.MeshStandardMaterial({
    color: '#5c4e3e',
    bumpMap: textures.bumpMap,
    bumpScale: 0.007,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });

  const { width, depth, height, frontFlapDepth, sideWingHeight } = BOX_DIMENSIONS;

  // Thin single-sheet cardstock proportions
  const paperWallT = 0.013;
  const outerPlyT = 0.009;
  const innerLinerT = 0.004;
  const lidOuterT = 0.008;
  const lidInnerT = 0.003;
  const bevel = 0.0022;

  const baseBottomY = -height * 0.5;
  // Exact flush closure: wall tops tuck right under the continuous folded lid crease
  const wallTopY = height * 0.5 - lidOuterT;
  const wallHeight = wallTopY - baseBottomY;
  const wallCenterY = (baseBottomY + wallTopY) * 0.5;

  // 1. Base tray floor sheet + inner face
  const bottomSlabGeo = trackGeo(
    new RoundedBoxGeometry(width, outerPlyT, depth, 1, bevel)
  );
  const bottomSlab = enableShadows(new THREE.Mesh(bottomSlabGeo, outerMat));
  bottomSlab.position.y = baseBottomY + outerPlyT * 0.5;
  baseGroup.add(bottomSlab);

  const innerFloorGeo = trackGeo(
    new THREE.BoxGeometry(
      width - paperWallT * 2,
      innerLinerT,
      depth - paperWallT * 2
    )
  );
  const innerFloor = enableShadows(new THREE.Mesh(innerFloorGeo, innerMat));
  innerFloor.position.y = baseBottomY + outerPlyT + innerLinerT * 0.5;
  baseGroup.add(innerFloor);

  // 2. Four thin straight tray walls + folded paper corner gussets
  const fbOuterGeo = trackGeo(
    new RoundedBoxGeometry(width, wallHeight, outerPlyT, 1, bevel)
  );
  const frontWall = enableShadows(new THREE.Mesh(fbOuterGeo, outerMat));
  frontWall.position.set(0, wallCenterY, depth * 0.5 - outerPlyT * 0.5);
  const backWall = enableShadows(new THREE.Mesh(fbOuterGeo, outerMat));
  backWall.position.set(0, wallCenterY, -depth * 0.5 + outerPlyT * 0.5);
  baseGroup.add(frontWall, backWall);

  const sideOuterGeo = trackGeo(
    new RoundedBoxGeometry(
      outerPlyT,
      wallHeight,
      depth - outerPlyT * 2 + 0.002,
      1,
      bevel
    )
  );
  const leftWall = enableShadows(new THREE.Mesh(sideOuterGeo, outerMat));
  leftWall.position.set(-width * 0.5 + outerPlyT * 0.5, wallCenterY, 0);
  const rightWall = enableShadows(new THREE.Mesh(sideOuterGeo, outerMat));
  rightWall.position.set(width * 0.5 - outerPlyT * 0.5, wallCenterY, 0);
  baseGroup.add(leftWall, rightWall);

  const innerWallH = wallHeight - 0.002;
  const innerFBGeo = trackGeo(
    new THREE.BoxGeometry(width - paperWallT * 2, innerWallH, innerLinerT)
  );
  const innerFront = enableShadows(new THREE.Mesh(innerFBGeo, innerMat));
  innerFront.position.set(0, wallCenterY, depth * 0.5 - paperWallT + innerLinerT * 0.5);
  const innerBack = enableShadows(new THREE.Mesh(innerFBGeo, innerMat));
  innerBack.position.set(0, wallCenterY, -depth * 0.5 + paperWallT - innerLinerT * 0.5);
  baseGroup.add(innerFront, innerBack);

  const innerSideGeo = trackGeo(
    new THREE.BoxGeometry(innerLinerT, innerWallH, depth - paperWallT * 2)
  );
  const innerLeft = enableShadows(new THREE.Mesh(innerSideGeo, innerMat));
  innerLeft.position.set(-width * 0.5 + paperWallT - innerLinerT * 0.5, wallCenterY, 0);
  const innerRight = enableShadows(new THREE.Mesh(innerSideGeo, innerMat));
  innerRight.position.set(width * 0.5 - paperWallT + innerLinerT * 0.5, wallCenterY, 0);
  baseGroup.add(innerLeft, innerRight);

  // Subtle folded vertical corner seam flaps visible on front outer edges in closed photo
  const frontCornerFlapGeo = trackGeo(new THREE.BoxGeometry(0.02, wallHeight - 0.01, 0.003));
  const frontLeftCornerFlap = enableShadows(new THREE.Mesh(frontCornerFlapGeo, creaseMat));
  frontLeftCornerFlap.position.set(-width * 0.5 + 0.06, wallCenterY, depth * 0.5 + 0.0005);
  const frontRightCornerFlap = enableShadows(new THREE.Mesh(frontCornerFlapGeo, creaseMat));
  frontRightCornerFlap.position.set(width * 0.5 - 0.06, wallCenterY, depth * 0.5 + 0.0005);
  baseGroup.add(frontLeftCornerFlap, frontRightCornerFlap);

  // Thin matching cut paper top rim visible when box is open
  const cutRimT = paperWallT - 0.003;
  const cutRimH = 0.0014;
  const fbCutRimGeo = trackGeo(new THREE.BoxGeometry(width - 0.008, cutRimH, cutRimT));
  const frontCutRim = enableShadows(new THREE.Mesh(fbCutRimGeo, cutEdgeMat));
  frontCutRim.position.set(0, wallTopY - cutRimH * 0.5, depth * 0.5 - paperWallT * 0.5);
  const backCutRim = enableShadows(new THREE.Mesh(fbCutRimGeo, cutEdgeMat));
  backCutRim.position.set(0, wallTopY - cutRimH * 0.5, -depth * 0.5 + paperWallT * 0.5);
  baseGroup.add(frontCutRim, backCutRim);

  const sideCutRimGeo = trackGeo(
    new THREE.BoxGeometry(cutRimT, cutRimH, depth - paperWallT * 2 + 0.004)
  );
  const leftCutRim = enableShadows(new THREE.Mesh(sideCutRimGeo, cutEdgeMat));
  leftCutRim.position.set(-width * 0.5 + paperWallT * 0.5, wallTopY - cutRimH * 0.5, 0);
  const rightCutRim = enableShadows(new THREE.Mesh(sideCutRimGeo, cutEdgeMat));
  rightCutRim.position.set(width * 0.5 - paperWallT * 0.5, wallTopY - cutRimH * 0.5, 0);
  baseGroup.add(leftCutRim, rightCutRim);

  // Rear fold line bridging back wall seamlessly into lid
  const rearCreaseGeo = trackGeo(new THREE.BoxGeometry(width - 0.004, 0.003, 0.006));
  const rearCrease = enableShadows(new THREE.Mesh(rearCreaseGeo, creaseMat));
  rearCrease.position.set(0, wallTopY + 0.0005, -depth * 0.5 + 0.003);
  baseGroup.add(rearCrease);

  // 3. Four muted stone-cream corner tapes wrapped cleanly inside all 4 corners
  const innerFloorTopY = baseBottomY + paperWallT;
  const tapeWidth = 0.34;
  const tapeHeight = wallTopY - innerFloorTopY - 0.002;
  const tapeThick = 0.0035;
  const innerX = width * 0.5 - paperWallT;
  const innerZ = depth * 0.5 - paperWallT;
  const tabCenterY = innerFloorTopY + tapeHeight * 0.5 + 0.001;

  const tapeSideArmGeo = trackGeo(
    new RoundedBoxGeometry(tapeThick, tapeHeight, tapeWidth, 1, 0.0008)
  );
  const tapeFrontArmGeo = trackGeo(
    new RoundedBoxGeometry(tapeWidth - tapeThick, tapeHeight, tapeThick, 1, 0.0008)
  );

  const cornerSigns: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  for (const [sx, sz] of cornerSigns) {
    const sideArm = enableShadows(new THREE.Mesh(tapeSideArmGeo, tapeMat));
    sideArm.position.set(
      sx * (innerX - tapeThick * 0.5),
      tabCenterY,
      sz * (innerZ - tapeWidth * 0.5)
    );

    const frontArm = enableShadows(new THREE.Mesh(tapeFrontArmGeo, tapeMat));
    frontArm.position.set(
      sx * (innerX - tapeThick - (tapeWidth - tapeThick) * 0.5),
      tabCenterY,
      sz * (innerZ - tapeThick * 0.5)
    );

    baseGroup.add(sideArm, frontArm);
  }

  // 4. Interior anchor for handwritten note + warm cavity bounce light
  papersAnchor.position.set(0, innerFloorTopY + 0.002, 0);
  baseGroup.add(papersAnchor);

  const interiorLight = new THREE.PointLight('#fff4e4', 0, 4.8, 1.4);
  interiorLight.position.set(0, 0.92, 0.16);
  baseGroup.add(interiorLight);

  // 5. Rear-hinged single-paper top lid:
  // Uses outerMat seamlessly across ALL exterior faces & fold edges (no separate cut-edge strip!)
  // so closed lid edge reads strictly as one continuous folded sheet with the walls.
  lidHingePivot.position.set(0, height * 0.5, -depth * 0.5);

  const lidOuterGeo = trackGeo(
    new RoundedBoxGeometry(width, lidOuterT, depth, 2, 0.0032)
  );
  const lidOuter = enableShadows(new THREE.Mesh(lidOuterGeo, outerMat));
  lidOuter.position.set(0, -lidOuterT * 0.5, depth * 0.5);
  lidHingePivot.add(lidOuter);

  const lidInnerGeo = trackGeo(
    new THREE.BoxGeometry(width - paperWallT * 2.15, lidInnerT, depth - paperWallT * 2.15)
  );
  const lidInner = enableShadows(new THREE.Mesh(lidInnerGeo, innerMat));
  lidInner.position.set(0, -lidOuterT - lidInnerT * 0.5, depth * 0.5);
  lidHingePivot.add(lidInner);

  // 6. Slim curved side dust wings (~0.32 tall matching open box photo)
  const wingThickness = 0.008;
  const wingBevel = 0.0012;
  const wingShape = createSideWingShape(depth, sideWingHeight * 0.62);
  const wingExtrudeOpts: THREE.ExtrudeGeometryOptions = {
    depth: wingThickness,
    bevelEnabled: true,
    bevelThickness: wingBevel,
    bevelSize: wingBevel,
    bevelSegments: 1,
    curveSegments: 24,
  };

  const rawLeftWing = new THREE.ExtrudeGeometry(wingShape, wingExtrudeOpts);
  rawLeftWing.translate(0, 0, -wingThickness * 0.5);
  rawLeftWing.rotateX(Math.PI * 0.5);
  rawLeftWing.rotateY(-Math.PI * 0.5);
  normalizeGeometryUvs(rawLeftWing);
  const leftWingGeo = trackGeo(
    partitionPaperGroups(
      rawLeftWing,
      (n) => {
        if (n.y > 0.65) return 0;
        if (n.y < -0.65) return 1;
        return 2;
      },
      'y',
      wingThickness + wingBevel * 2
    )
  );
  const leftWingMesh = enableShadows(
    new THREE.Mesh(leftWingGeo, [outerMat, innerMat, cutEdgeMat])
  );
  leftWingPivot.position.set(-width * 0.5 + paperWallT + 0.03, -lidOuterT - 0.0015, 0);
  leftWingPivot.add(leftWingMesh);

  const rawRightWing = new THREE.ExtrudeGeometry(wingShape, wingExtrudeOpts);
  rawRightWing.translate(0, 0, -wingThickness * 0.5);
  rawRightWing.rotateX(-Math.PI * 0.5);
  rawRightWing.rotateY(-Math.PI * 0.5);
  normalizeGeometryUvs(rawRightWing);
  const rightWingGeo = trackGeo(
    partitionPaperGroups(
      rawRightWing,
      (n) => {
        if (n.y > 0.65) return 0;
        if (n.y < -0.65) return 1;
        return 2;
      },
      'y',
      wingThickness + wingBevel * 2
    )
  );
  const rightWingMesh = enableShadows(
    new THREE.Mesh(rightWingGeo, [outerMat, innerMat, cutEdgeMat])
  );
  rightWingPivot.position.set(width * 0.5 - paperWallT - 0.03, -lidOuterT - 0.0015, 0);
  rightWingPivot.add(rightWingMesh);

  const wingCreaseGeo = trackGeo(new THREE.BoxGeometry(0.005, 0.002, depth - 0.44));
  const leftWingCrease = enableShadows(new THREE.Mesh(wingCreaseGeo, creaseMat));
  leftWingCrease.position.set(-width * 0.5 + paperWallT + 0.03, -lidOuterT - lidInnerT, depth * 0.5);
  const rightWingCrease = enableShadows(new THREE.Mesh(wingCreaseGeo, creaseMat));
  rightWingCrease.position.set(width * 0.5 - paperWallT - 0.03, -lidOuterT - lidInnerT, depth * 0.5);

  lidHingePivot.add(leftWingPivot, rightWingPivot, leftWingCrease, rightWingCrease);

  // 7. Tapered front tuck flap (~0.40 deep with rounded front corners matching open box photo)
  const flapThickness = 0.008;
  const flapWidth = width - paperWallT * 2 - 0.062;
  const flapShape = createFrontFlapShape(flapWidth, frontFlapDepth * 0.8);
  const rawFrontFlap = new THREE.ExtrudeGeometry(flapShape, {
    depth: flapThickness,
    bevelEnabled: true,
    bevelThickness: 0.0012,
    bevelSize: 0.0012,
    bevelSegments: 1,
    curveSegments: 16,
  });
  rawFrontFlap.translate(0, 0, -flapThickness * 0.5);
  rawFrontFlap.rotateX(Math.PI * 0.5);
  normalizeGeometryUvs(rawFrontFlap);
  const frontFlapGeo = trackGeo(
    partitionPaperGroups(
      rawFrontFlap,
      (n) => {
        if (n.y > 0.65) return 0;
        if (n.y < -0.65) return 1;
        return 2;
      },
      'y',
      flapThickness + 0.0024
    )
  );
  const frontFlapMesh = enableShadows(
    new THREE.Mesh(frontFlapGeo, [outerMat, innerMat, cutEdgeMat])
  );
  frontFlapPivot.position.set(0, -lidOuterT - 0.0015, depth - paperWallT - 0.026);
  frontFlapPivot.add(frontFlapMesh);

  const frontCreaseGeo = trackGeo(new THREE.BoxGeometry(flapWidth - 0.04, 0.002, 0.005));
  const frontCrease = enableShadows(new THREE.Mesh(frontCreaseGeo, creaseMat));
  frontCrease.position.set(0, -lidOuterT - lidInnerT, depth - paperWallT - 0.026);
  lidHingePivot.add(frontFlapPivot, frontCrease);

  root.add(baseGroup, lidHingePivot);

  const dimTargets: Array<{ mat: THREE.MeshStandardMaterial; baseColor: THREE.Color }> = [
    outerMat,
    innerMat,
    tapeMat,
    cutEdgeMat,
    creaseMat,
  ].map((mat) => ({ mat, baseColor: mat.color.clone() }));

  return {
    root,
    baseGroup,
    lidHingePivot,
    frontFlapPivot,
    leftWingPivot,
    rightWingPivot,
    papersAnchor,
    interiorLight,
    materials: [outerMat, innerMat, tapeMat, cutEdgeMat, creaseMat],
    setBackdropDim: (dim: number) => {
      const factor = 1 - clamp(dim, 0, 1) * 0.58;
      for (const entry of dimTargets) {
        entry.mat.color.copy(entry.baseColor).multiplyScalar(factor);
      }
    },
    setPrologueGlowReveal: (alpha: number, glowIntensity: number) => {
      const a = clamp(alpha, 0, 1);
      const isRevealing = a < 0.995;
      for (const entry of dimTargets) {
        const nextTransparent = isRevealing;
        if (entry.mat.transparent !== nextTransparent) {
          entry.mat.transparent = nextTransparent;
          entry.mat.needsUpdate = true;
        }
        entry.mat.opacity = a;
        entry.mat.depthWrite = a > 0.72;
        if (glowIntensity > 0.002) {
          entry.mat.emissive.set('#ffd98c');
          entry.mat.emissiveIntensity = glowIntensity;
        } else {
          entry.mat.emissiveIntensity = 0;
        }
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      outerMat.dispose();
      innerMat.dispose();
      tapeMat.dispose();
      cutEdgeMat.dispose();
      creaseMat.dispose();
    },
  };
}
