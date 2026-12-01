import { describe, expect, it } from 'vitest';
import { computeScrollStage } from '@/lib/scrollTimeline';

describe('computeScrollStage', () => {
  it('starts fully wrapped, closed, and folded at scroll 0', () => {
    const state = computeScrollStage(0);
    expect(state.ribbonUnwrapProgress).toBe(0);
    expect(state.boxOpenProgress).toBe(0);
    expect(state.pamphletLiftProgress).toBe(0);
    expect(state.ribbonGuideProgress).toBe(0);
    expect(state.pamphletUnfoldProgress).toBe(0);
    expect(state.pamphletReadPanProgress).toBe(0);
    expect(state.pamphletFlyOffProgress).toBe(0);
    expect(state.secondLiftProgress).toBe(0);
    expect(state.secondFlipProgress).toBe(0);
    expect(state.secondFlyOffProgress).toBe(0);
    expect(state.thirdLiftProgress).toBe(0);
    expect(state.thirdWipeProgress).toBe(0);
    expect(state.thirdFlyOffProgress).toBe(0);
    expect(state.fourthLiftProgress).toBe(0);
    expect(state.fourthUnfoldProgress).toBe(0);
    expect(state.fourthReadPanProgress).toBe(0);
    expect(state.sargaRevealProgress).toBe(0);
    expect(state.fourthFlyOffProgress).toBe(0);
    expect(state.fifthCardLiftProgress).toBe(0);
    expect(state.fifthCardFlipProgress).toBe(0);
    expect(state.fifthCardFlyOffProgress).toBe(0);
    expect(state.sixthCardLiftProgress).toBe(0);
    expect(state.sixthCardWipeProgress).toBe(0);
    expect(state.sixthCardFlyOffProgress).toBe(0);
    expect(state.backdropDim).toBe(0);
    expect(state.isReading).toBe(false);
    expect(state.isFlownOff).toBe(false);
  });

  it('unwraps and spirals the crimson ribbon before opening the lid', () => {
    const unwrapping = computeScrollStage(0.036);
    expect(unwrapping.ribbonUnwrapProgress).toBeGreaterThan(0.4);
    expect(unwrapping.ribbonUnwrapProgress).toBeLessThan(1);
    expect(unwrapping.boxOpenProgress).toBe(0);
  });

  it('pauses inside the open box showing keepsakes stacked before lift-off', () => {
    const resting = computeScrollStage(0.108);
    expect(resting.ribbonUnwrapProgress).toBe(1);
    expect(resting.boxOpenProgress).toBe(1);
    expect(resting.pamphletLiftProgress).toBe(0);
    expect(resting.secondLiftProgress).toBe(0);
    expect(resting.thirdLiftProgress).toBe(0);
    expect(resting.fourthLiftProgress).toBe(0);
    expect(resting.fifthCardLiftProgress).toBe(0);
    expect(resting.sixthCardLiftProgress).toBe(0);
  });

  it('lifts the folded Trikala cover, unfolds it with the crimson ribbon, frames top-middle then pans down', () => {
    const coverBeat = computeScrollStage(0.155);
    expect(coverBeat.pamphletLiftProgress).toBe(1);
    expect(coverBeat.pamphletUnfoldProgress).toBe(0);
    expect(coverBeat.isReadingCover).toBe(true);

    const unfolding = computeScrollStage(0.188);
    expect(unfolding.ribbonGuideProgress).toBeGreaterThan(0.4);
    expect(unfolding.pamphletUnfoldProgress).toBeGreaterThan(0.45);
    expect(unfolding.pamphletUnfoldProgress).toBeLessThan(0.55);

    const readingTopMid = computeScrollStage(0.212);
    expect(readingTopMid.pamphletUnfoldProgress).toBe(1);
    expect(readingTopMid.pamphletReadPanProgress).toBe(0);
    expect(readingTopMid.isReadingLetter).toBe(true);

    const readingBottom = computeScrollStage(0.256);
    expect(readingBottom.pamphletReadPanProgress).toBe(1);
    expect(readingBottom.ribbonGuideProgress).toBeCloseTo(1, 10);
    expect(readingBottom.isReadingLetter).toBe(true);
    expect(readingBottom.backdropDim).toBeCloseTo(0.66, 4);
  });

  it('flies Trikala off to illuminate Two Points inside the box before lifting it', () => {
    const between = computeScrollStage(0.282);
    expect(between.pamphletFlyOffProgress).toBeGreaterThan(0.8);
    expect(between.secondLiftProgress).toBe(0);
    expect(between.backdropDim).toBeLessThan(0.05);
  });

  it('lifts Two Points showing its front art, rotates via crimson ribbon, then reveals Flute below', () => {
    const secondFront = computeScrollStage(0.326);
    expect(secondFront.secondLiftProgress).toBe(1);
    expect(secondFront.secondFlipProgress).toBe(0);
    expect(secondFront.isReadingSecondFront).toBe(true);
    expect(secondFront.backdropDim).toBeCloseTo(0.66, 4);

    const flipping = computeScrollStage(0.357);
    expect(flipping.secondFlipProgress).toBeGreaterThan(0.45);
    expect(flipping.secondFlipProgress).toBeLessThan(0.55);

    const secondBack = computeScrollStage(0.386);
    expect(secondBack.secondFlipProgress).toBe(1);
    expect(secondBack.isReadingSecondBack).toBe(true);
    expect(secondBack.backdropDim).toBeCloseTo(0.66, 4);

    const betweenTwoAndThree = computeScrollStage(0.418);
    expect(betweenTwoAndThree.secondFlyOffProgress).toBeGreaterThan(0.85);
    expect(betweenTwoAndThree.thirdLiftProgress).toBe(0);
    expect(betweenTwoAndThree.backdropDim).toBeLessThan(0.05);
  });

  it('lifts Flute showing the Krishna drawing, wipes via feather to the 6-line poem, then reveals Devi', () => {
    const thirdFront = computeScrollStage(0.46);
    expect(thirdFront.thirdLiftProgress).toBe(1);
    expect(thirdFront.thirdWipeProgress).toBe(0);
    expect(thirdFront.isReadingThirdFront).toBe(true);
    expect(thirdFront.backdropDim).toBeCloseTo(0.66, 4);

    const thirdWiping = computeScrollStage(0.492);
    expect(thirdWiping.thirdWipeProgress).toBeGreaterThan(0.45);
    expect(thirdWiping.thirdWipeProgress).toBeLessThan(0.55);

    const thirdBack = computeScrollStage(0.52);
    expect(thirdBack.thirdWipeProgress).toBe(1);
    expect(thirdBack.isReadingThirdBack).toBe(true);
    expect(thirdBack.backdropDim).toBeCloseTo(0.66, 4);

    const betweenThreeAndFour = computeScrollStage(0.553);
    expect(betweenThreeAndFour.thirdFlyOffProgress).toBeGreaterThan(0.85);
    expect(betweenThreeAndFour.fourthLiftProgress).toBe(0);
    expect(betweenThreeAndFour.backdropDim).toBeLessThan(0.05);
  });

  it('lifts Devi (4th), unrolls 4 inward panels, reveals Sarga via ribbon sweep, then reveals Bindi below', () => {
    const fourthCover = computeScrollStage(0.594);
    expect(fourthCover.fourthLiftProgress).toBe(1);
    expect(fourthCover.fourthUnfoldProgress).toBe(0);
    expect(fourthCover.isReadingFourthCover).toBe(true);
    expect(fourthCover.backdropDim).toBeCloseTo(0.66, 4);

    const unrolling = computeScrollStage(0.624);
    expect(unrolling.fourthUnfoldProgress).toBeGreaterThan(0.45);
    expect(unrolling.fourthUnfoldProgress).toBeLessThan(0.55);

    const fourthTopMid = computeScrollStage(0.646);
    expect(fourthTopMid.fourthUnfoldProgress).toBe(1);
    expect(fourthTopMid.fourthReadPanProgress).toBe(0);
    expect(fourthTopMid.isReadingFourthLetter).toBe(true);

    const fourthBottom = computeScrollStage(0.674);
    expect(fourthBottom.fourthReadPanProgress).toBe(1);
    expect(fourthBottom.sargaRevealProgress).toBe(0);
    expect(fourthBottom.isReadingFourthLetter).toBe(true);

    const sargaMid = computeScrollStage(0.686);
    expect(sargaMid.sargaRevealProgress).toBeGreaterThan(0.45);
    expect(sargaMid.sargaRevealProgress).toBeLessThan(0.55);

    const sargaDone = computeScrollStage(0.7);
    expect(sargaDone.sargaRevealProgress).toBe(1);
    expect(sargaDone.isReadingFourthLetter).toBe(true);

    const betweenFourAndFive = computeScrollStage(0.723);
    expect(betweenFourAndFive.fourthFlyOffProgress).toBeGreaterThan(0.85);
    expect(betweenFourAndFive.fifthCardLiftProgress).toBe(0);
    expect(betweenFourAndFive.backdropDim).toBeLessThan(0.05);
  });

  it('lifts Threshold / Bindi (5th) after Devi, turns via crimson ribbon to the 7-line grid poem, then reveals Face', () => {
    const fifthFront = computeScrollStage(0.766);
    expect(fifthFront.fifthCardLiftProgress).toBe(1);
    expect(fifthFront.fifthCardFlipProgress).toBe(0);
    expect(fifthFront.isReadingFifthFront).toBe(true);
    expect(fifthFront.backdropDim).toBeCloseTo(0.66, 4);

    const fifthFlipping = computeScrollStage(0.797);
    expect(fifthFlipping.fifthCardFlipProgress).toBeGreaterThan(0.45);
    expect(fifthFlipping.fifthCardFlipProgress).toBeLessThan(0.55);

    const fifthBack = computeScrollStage(0.824);
    expect(fifthBack.fifthCardFlipProgress).toBe(1);
    expect(fifthBack.isReadingFifthBack).toBe(true);
    expect(fifthBack.backdropDim).toBeCloseTo(0.66, 4);

    const betweenFiveAndSix = computeScrollStage(0.858);
    expect(betweenFiveAndSix.fifthCardFlyOffProgress).toBeGreaterThan(0.85);
    expect(betweenFiveAndSix.sixthCardLiftProgress).toBe(0);
    expect(betweenFiveAndSix.backdropDim).toBeLessThan(0.05);
  });

  it('lifts Face (6th) after Bindi, wipes via peacock feather to the 9-line poem, and clears cleanly', () => {
    const sixthFront = computeScrollStage(0.902);
    expect(sixthFront.sixthCardLiftProgress).toBe(1);
    expect(sixthFront.sixthCardWipeProgress).toBe(0);
    expect(sixthFront.isReadingSixthFront).toBe(true);
    expect(sixthFront.backdropDim).toBeCloseTo(0.66, 4);

    const sixthWiping = computeScrollStage(0.933);
    expect(sixthWiping.sixthCardWipeProgress).toBeGreaterThan(0.45);
    expect(sixthWiping.sixthCardWipeProgress).toBeLessThan(0.55);

    const sixthBack = computeScrollStage(0.962);
    expect(sixthBack.sixthCardWipeProgress).toBe(1);
    expect(sixthBack.isReadingSixthBack).toBe(true);
    expect(sixthBack.backdropDim).toBeCloseTo(0.66, 4);

    const end = computeScrollStage(1);
    expect(end.sixthCardFlyOffProgress).toBe(1);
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
