import { describe, expect, it } from 'vitest';
import { BOX_DIMENSIONS } from '@/lib/boxKinematics';
import {
  buildBoxAndSpiralTrackPoints,
  pickRibbonEdgeExit,
} from '@/lib/ribbonKinematics';

describe('buildBoxAndSpiralTrackPoints', () => {
  it('keeps wrapped segment hugging outside walls and spirals strictly outside the box from bottom to top', () => {
    const { points, wrapFractionApprox } = buildBoxAndSpiralTrackPoints(1);
    expect(wrapFractionApprox).toBeGreaterThan(0.25);
    expect(wrapFractionApprox).toBeLessThan(0.6);

    const halfW = BOX_DIMENSIONS.width * 0.5;
    const halfD = BOX_DIMENSIONS.depth * 0.5;
    const halfH = BOX_DIMENSIONS.height * 0.5;

    let minY = Infinity;
    let maxY = -Infinity;
    for (const pt of points) {
      minY = Math.min(minY, pt.y);
      maxY = Math.max(maxY, pt.y);
      const strictlyInsideBox =
        Math.abs(pt.x) < halfW - 0.01 &&
        Math.abs(pt.z) < halfD - 0.01 &&
        Math.abs(pt.y) < halfH - 0.01;
      expect(strictlyInsideBox).toBe(false);
    }

    expect(minY).toBeLessThan(-halfH);
    expect(maxY).toBeGreaterThan(halfH + 0.25);
  });
});

describe('pickRibbonEdgeExit', () => {
  it('selects off-screen random edge exits across left, right, top-left, and top-right', () => {
    const exits = [
      pickRibbonEdgeExit(0.1, 0.5),
      pickRibbonEdgeExit(0.35, 0.5),
      pickRibbonEdgeExit(0.6, 0.5),
      pickRibbonEdgeExit(0.85, 0.5),
    ];

    for (const exit of exits) {
      expect(Math.abs(exit.xFrac)).toBeGreaterThan(1.1);
    }

    const xSigns = new Set(exits.map((e) => Math.sign(e.xFrac)));
    expect(xSigns.has(-1)).toBe(true);
    expect(xSigns.has(1)).toBe(true);
  });
});
