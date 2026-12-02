import { describe, expect, it } from 'vitest';
import { computeScrollStage } from '@/lib/scrollTimeline';

describe('computeScrollStage', () => {
  it('starts fully wrapped, closed, and folded at scroll 0', () => {
    const state = computeScrollStage(0);
    expect(state.ribbonUnwrapProgress).toBe(0);
    expect(state.boxOpenProgress).toBe(0);
    expect(state.pamphletLiftProgress).toBe(0);
    expect(state.tenthCardJourneyProgress).toBe(0);
    expect(state.epilogueCameraProgress).toBe(0);
    expect(state.epilogueRibbonProgress).toBe(0);
    expect(state.signatureRevealProgress).toBe(0);
    expect(state.backdropDim).toBe(0);
    expect(state.isReading).toBe(false);
    expect(state.isFlownOff).toBe(false);
  });

  it('unwraps and spirals the crimson ribbon before opening the lid', () => {
    const unwrapping = computeScrollStage(0.016);
    expect(unwrapping.ribbonUnwrapProgress).toBeGreaterThan(0.4);
    expect(unwrapping.ribbonUnwrapProgress).toBeLessThan(1);
    expect(unwrapping.boxOpenProgress).toBe(0);
  });

  it('pauses inside the open box showing keepsakes stacked before lift-off', () => {
    const resting = computeScrollStage(0.052);
    expect(resting.ribbonUnwrapProgress).toBe(1);
    expect(resting.boxOpenProgress).toBe(1);
    expect(resting.pamphletLiftProgress).toBe(0);
    expect(resting.epilogueCameraProgress).toBe(0);
  });

  it('lifts Trikala (1st), unfolds with crimson ribbon, pans to read, then flies off to reveal Two Points', () => {
    const coverBeat = computeScrollStage(0.076);
    expect(coverBeat.pamphletLiftProgress).toBe(1);
    expect(coverBeat.pamphletUnfoldProgress).toBe(0);
    expect(coverBeat.isReadingCover).toBe(true);

    const unfolding = computeScrollStage(0.091);
    expect(unfolding.ribbonGuideProgress).toBeGreaterThan(0.4);
    expect(unfolding.pamphletUnfoldProgress).toBeGreaterThan(0.45);
    expect(unfolding.pamphletUnfoldProgress).toBeLessThan(0.55);

    const readingBottom = computeScrollStage(0.119);
    expect(readingBottom.pamphletReadPanProgress).toBe(1);
    expect(readingBottom.ribbonGuideProgress).toBeCloseTo(1, 10);
    expect(readingBottom.isReadingLetter).toBe(true);
    expect(readingBottom.backdropDim).toBeCloseTo(0.66, 4);
  });

  it('advances smoothly through Two Points (2nd), Flute (3rd), and Devi (4th)', () => {
    expect(computeScrollStage(0.151).isReadingSecondFront).toBe(true);
    expect(computeScrollStage(0.181).isReadingSecondBack).toBe(true);
    expect(computeScrollStage(0.217).isReadingThirdFront).toBe(true);
    expect(computeScrollStage(0.247).isReadingThirdBack).toBe(true);
    expect(computeScrollStage(0.284).isReadingFourthCover).toBe(true);
    expect(computeScrollStage(0.328).isReadingFourthLetter).toBe(true);
  });

  it('advances smoothly through Threshold (5th), Face (6th), Dusk (7th), Leg (8th), and Lotus (9th)', () => {
    expect(computeScrollStage(0.365).isReadingFifthFront).toBe(true);
    expect(computeScrollStage(0.395).isReadingFifthBack).toBe(true);
    expect(computeScrollStage(0.431).isReadingSixthFront).toBe(true);
    expect(computeScrollStage(0.461).isReadingSixthBack).toBe(true);
    expect(computeScrollStage(0.497).isReadingSeventhFront).toBe(true);
    expect(computeScrollStage(0.527).isReadingSeventhBack).toBe(true);
    expect(computeScrollStage(0.563).isReadingEighthFront).toBe(true);
    expect(computeScrollStage(0.593).isReadingEighthBack).toBe(true);
    expect(computeScrollStage(0.632).isReadingNinthFront).toBe(true);
    expect(computeScrollStage(0.65).ninthCardRipProgress).toBeGreaterThan(0.45);
    expect(computeScrollStage(0.666).isReadingNinthBack).toBe(true);
  });

  it('flies Darshan (10th) out with zoom-out camera, ribbon struggle, Chakra starburst, and letter pan', () => {
    const midJourney = computeScrollStage(0.716);
    expect(midJourney.tenthCardJourneyProgress).toBeGreaterThan(0.45);
    expect(midJourney.tenthCardJourneyProgress).toBeLessThan(0.55);

    const coverArrive = computeScrollStage(0.752);
    expect(coverArrive.tenthCardJourneyProgress).toBeCloseTo(1, 10);
    expect(coverArrive.isReadingTenthCover).toBe(true);

    const ribbonStruggle = computeScrollStage(0.776);
    expect(ribbonStruggle.tenthRibbonTryProgress).toBeGreaterThan(0.45);
    expect(ribbonStruggle.tenthRibbonTryProgress).toBeLessThan(0.55);
    expect(ribbonStruggle.isTenthRibbonTrying).toBe(true);

    const chakraBurst = computeScrollStage(0.818);
    expect(chakraBurst.tenthChakraProgress).toBeGreaterThan(0.45);
    expect(chakraBurst.tenthChakraProgress).toBeLessThan(0.55);
    expect(chakraBurst.isTenthChakraOpening).toBe(true);

    const letterTop = computeScrollStage(0.84);
    expect(letterTop.tenthChakraProgress).toBe(1);
    expect(letterTop.tenthReadPanProgress).toBe(0);
    expect(letterTop.isReadingTenthLetter).toBe(true);

    const letterBottom = computeScrollStage(0.878);
    expect(letterBottom.tenthReadPanProgress).toBe(1);
    expect(letterBottom.isReadingTenthLetter).toBe(true);
  });

  it('transitions from Darshan to flying crimson ribbon epilogue that sweeps open cursive "Ahammed Yusuf B"', () => {
    const epCamMid = computeScrollStage(0.918);
    expect(epCamMid.epilogueCameraProgress).toBeGreaterThan(0.45);
    expect(epCamMid.epilogueCameraProgress).toBeLessThan(0.6);
    expect(epCamMid.epilogueRibbonProgress).toBeGreaterThan(0.05);
    expect(epCamMid.signatureRevealProgress).toBe(0);
    expect(epCamMid.isEpilogueFlying).toBe(true);

    const sweeping = computeScrollStage(0.959);
    expect(sweeping.epilogueCameraProgress).toBe(1);
    expect(sweeping.signatureRevealProgress).toBeGreaterThan(0.45);
    expect(sweeping.signatureRevealProgress).toBeLessThan(0.55);
    expect(sweeping.isEpilogueFlying).toBe(true);

    const sigDone = computeScrollStage(0.985);
    expect(sigDone.signatureRevealProgress).toBe(1);
    expect(sigDone.epilogueRibbonProgress).toBe(1);
    expect(sigDone.isReadingSignature).toBe(true);

    const end = computeScrollStage(1);
    expect(end.signatureRevealProgress).toBe(1);
    expect(end.backdropDim).toBe(0);
    expect(end.isReading).toBe(false);
    expect(end.isFlownOff).toBe(true);
  });

  it('clamps out-of-range and non-finite inputs safely', () => {
    expect(computeScrollStage(-2).scrollProgress).toBe(0);
    expect(computeScrollStage(5).scrollProgress).toBe(1);
    expect(computeScrollStage(Number.NaN).scrollProgress).toBe(0);
  });
});
