import { describe, expect, it } from 'vitest';
import {
  computeSpacePrologueFrame,
  samplePrologueLightPoint,
} from '@/lib/spacePrologue';

describe('spacePrologue', () => {
  const baseCam = { x: 0, y: 2.38, z: 8.42 };
  const baseLook = { x: 0, y: 0.06, z: 0 };

  it('starts in pure empty black void with light and box completely hidden at progress 0', () => {
    const start = computeSpacePrologueFrame(0, baseCam, baseLook);
    expect(start.lightCoreIntensity).toBe(0);
    expect(start.beamIntensity).toBe(0);
    expect(start.flashIntensity).toBe(0);
    expect(start.spaceReveal).toBe(0);
    expect(start.boxReveal).toBe(0);
    expect(start.camZ).toBeLessThan(0);
  });

  it('tracks the emerging starlight smoothly across empty space before settling at center', () => {
    const mid = computeSpacePrologueFrame(0.24, baseCam, baseLook);
    expect(mid.lightCoreIntensity).toBeGreaterThan(0.5);
    expect(mid.trailOpacity).toBeGreaterThan(0.5);
    expect(mid.boxReveal).toBe(0);
    expect(mid.spaceReveal).toBe(0);
    // Camera chases from behind (-Z relative to box) looking toward wandering light
    expect(mid.camZ).toBeLessThan(baseCam.z);

    const settled = samplePrologueLightPoint(1);
    expect(settled.x).toBeCloseTo(0, 6);
    expect(settled.y).toBeCloseTo(-0.36, 6);
    expect(settled.z).toBeCloseTo(0, 6);
  });

  it('orbits ASCII characters in 3D before converging and connecting each other into the box', () => {
    const orbitPhase = computeSpacePrologueFrame(0.50, baseCam, baseLook);
    expect(orbitPhase.groundPoolOpacity).toBeGreaterThan(0.5);
    expect(orbitPhase.asciiOpacity).toBeGreaterThan(0.8);
    expect(orbitPhase.asciiOrbitProgress).toBeGreaterThan(0.25);
    expect(orbitPhase.asciiBuildProgress).toBe(0);
    expect(orbitPhase.asciiConnectProgress).toBe(0);
    expect(orbitPhase.boxReveal).toBe(0);

    const connectPhase = computeSpacePrologueFrame(0.76, baseCam, baseLook);
    expect(connectPhase.asciiOpacity).toBeGreaterThan(0.8);
    expect(connectPhase.asciiBuildProgress).toBeGreaterThan(0.45);
    expect(connectPhase.asciiConnectProgress).toBeGreaterThan(0.4);
    expect(connectPhase.boxReveal).toBe(0);

    const beamSolidify = computeSpacePrologueFrame(0.88, baseCam, baseLook);
    expect(beamSolidify.beamIntensity).toBeGreaterThan(0.6);
    expect(beamSolidify.boxReveal).toBeGreaterThan(0.1);
    expect(beamSolidify.boxReveal).toBeLessThan(0.9);

    const end = computeSpacePrologueFrame(1, baseCam, baseLook);
    expect(end.boxReveal).toBe(1);
    expect(end.spaceReveal).toBe(1);
    expect(end.beamIntensity).toBe(0);
    expect(end.flashIntensity).toBe(0);
    expect(end.camX).toBeCloseTo(baseCam.x, 6);
    expect(end.camY).toBeCloseTo(baseCam.y, 6);
    expect(end.camZ).toBeCloseTo(baseCam.z, 6);
    expect(end.lookX).toBeCloseTo(baseLook.x, 6);
    expect(end.lookY).toBeCloseTo(baseLook.y, 6);
    expect(end.lookZ).toBeCloseTo(baseLook.z, 6);
    expect(end.bankRoll).toBeCloseTo(0, 6);
    expect(end.fovDelta).toBeCloseTo(0, 6);
  });
});
