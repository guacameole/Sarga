import * as THREE from 'three';

export interface AsciiShaderUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  tScene: THREE.IUniform<THREE.Texture | null>;
  tAtlas: THREE.IUniform<THREE.Texture | null>;
  uResolution: THREE.IUniform<THREE.Vector2>;
  uGridSize: THREE.IUniform<THREE.Vector2>;
  uCellSize: THREE.IUniform<THREE.Vector2>;
  uGridOffset: THREE.IUniform<THREE.Vector2>;
  uGlyphCount: THREE.IUniform<number>;
  uBrightness: THREE.IUniform<number>;
}

const ASCII_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const ASCII_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D tScene;
  uniform sampler2D tAtlas;
  uniform vec2 uResolution;
  uniform vec2 uGridSize;
  uniform vec2 uCellSize;
  uniform vec2 uGridOffset;
  uniform float uGlyphCount;
  uniform float uBrightness;

  varying vec2 vUv;

  float getLuma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  vec3 sampleCellAverage(vec2 cellCenterUv, vec2 cellUvSpan) {
    vec2 d = cellUvSpan * 0.25;
    vec3 sum = texture2D(tScene, cellCenterUv).rgb * 2.0;
    sum += texture2D(tScene, cellCenterUv + vec2(-d.x, -d.y)).rgb;
    sum += texture2D(tScene, cellCenterUv + vec2( d.x, -d.y)).rgb;
    sum += texture2D(tScene, cellCenterUv + vec2(-d.x,  d.y)).rgb;
    sum += texture2D(tScene, cellCenterUv + vec2( d.x,  d.y)).rgb;
    return sum / 6.0;
  }

  float sampleGlyphCoverage(float glyphIndex, vec2 cellLocal) {
    vec2 paddedLocal = mix(vec2(0.03), vec2(0.97), cellLocal);
    vec2 subStep = (0.24 / max(uCellSize, vec2(1.0))) * 0.94;

    vec2 minLocal = clamp(paddedLocal - subStep, vec2(0.02), vec2(0.98));
    vec2 maxLocal = clamp(paddedLocal + subStep, vec2(0.02), vec2(0.98));

    float coverage = 0.0;
    coverage += texture2D(tAtlas, vec2((glyphIndex + minLocal.x) / uGlyphCount, minLocal.y)).r;
    coverage += texture2D(tAtlas, vec2((glyphIndex + maxLocal.x) / uGlyphCount, minLocal.y)).r;
    coverage += texture2D(tAtlas, vec2((glyphIndex + minLocal.x) / uGlyphCount, maxLocal.y)).r;
    coverage += texture2D(tAtlas, vec2((glyphIndex + maxLocal.x) / uGlyphCount, maxLocal.y)).r;

    return clamp((coverage * 0.25) * 1.06, 0.0, 1.0);
  }

  void main() {
    vec2 gridCoord = (gl_FragCoord.xy - uGridOffset) / uCellSize;
    if (
      gridCoord.x < 0.0 ||
      gridCoord.y < 0.0 ||
      gridCoord.x >= uGridSize.x ||
      gridCoord.y >= uGridSize.y
    ) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    vec2 cellIdx = floor(gridCoord);
    vec2 cellLocal = fract(gridCoord);
    vec2 cellUvSpan = 1.0 / uGridSize;
    vec2 cellCenterUv = (cellIdx + 0.5) * cellUvSpan;

    vec3 avgColor = sampleCellAverage(cellCenterUv, cellUvSpan);
    float centerLuma = getLuma(avgColor);

    // Strictly clamp dark background pixels to pure #000000 while retaining shadowed cardboard detail
    if (centerLuma < 0.018) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    // Edge, RGB chroma & thin-ridge contrast sharpens 2mm walls, tape-vs-kraft tabs, curved wings, seam, and cast shadows
    vec3 cL = texture2D(tScene, clamp(cellCenterUv - vec2(cellUvSpan.x, 0.0), 0.0, 1.0)).rgb;
    vec3 cR = texture2D(tScene, clamp(cellCenterUv + vec2(cellUvSpan.x, 0.0), 0.0, 1.0)).rgb;
    vec3 cD = texture2D(tScene, clamp(cellCenterUv - vec2(0.0, cellUvSpan.y), 0.0, 1.0)).rgb;
    vec3 cU = texture2D(tScene, clamp(cellCenterUv + vec2(0.0, cellUvSpan.y), 0.0, 1.0)).rgb;
    float lL = getLuma(cL);
    float lR = getLuma(cR);
    float lD = getLuma(cD);
    float lU = getLuma(cU);
    float lumaEdge = abs(lL - lR) + abs(lD - lU);
    float colorEdge = (length(cL - cR) + length(cD - cU)) * 0.55;
    float ridgeH = max(0.0, centerLuma - 0.5 * (lL + lR));
    float ridgeV = max(0.0, centerLuma - 0.5 * (lD + lU));
    float edgeStrength = clamp(
      max(lumaEdge, colorEdge) + (ridgeH + ridgeV) * 0.85,
      0.0,
      1.0
    );

    // Expand dynamic range across the full classic ASCII ramp (. , : ; ~ - = + * c o # % & $ @)
    float norm = clamp((centerLuma - 0.018) / (0.74 - 0.018), 0.0, 1.0);
    float contrasted = clamp(pow(norm, 0.78) + edgeStrength * 0.18, 0.0, 1.0);

    float glyphIndex = 1.0 + floor(contrasted * (uGlyphCount - 1.0001));
    float glyphMask = sampleGlyphCoverage(glyphIndex, cellLocal);

    // Preserve authentic sandy kraft-brown and pale cream tape hues across shadow -> highlight
    vec3 surfaceHue = avgColor / max(centerLuma, 0.001);
    float displayGain = mix(0.36, 0.98, contrasted);
    vec3 outRgb = surfaceHue * displayGain;
    float peak = max(1.0, max(outRgb.r, max(outRgb.g, outRgb.b)));
    outRgb /= peak;

    // Encode linear WebGL lighting output to sRGB so kraft brown stays true brown and tape stays pale cream
    vec3 srgbColor = pow(clamp(outRgb, 0.0, 1.0), vec3(1.0 / 2.2));

    gl_FragColor = vec4(srgbColor * glyphMask * uBrightness, 1.0);
  }
`;

export function createAsciiMaterial(
  atlasTexture: THREE.Texture,
  glyphCount: number
): { material: THREE.ShaderMaterial; uniforms: AsciiShaderUniforms } {
  const uniforms: AsciiShaderUniforms = {
    tScene: { value: null },
    tAtlas: { value: atlasTexture },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uGridSize: { value: new THREE.Vector2(80, 45) },
    uCellSize: { value: new THREE.Vector2(10, 18) },
    uGridOffset: { value: new THREE.Vector2(0, 0) },
    uGlyphCount: { value: glyphCount },
    uBrightness: { value: 1.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: ASCII_VERTEX_SHADER,
    fragmentShader: ASCII_FRAGMENT_SHADER,
    depthWrite: false,
    depthTest: false,
  });

  return { material, uniforms };
}
