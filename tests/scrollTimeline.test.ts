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
    expect(state.seventhCardLiftProgress).toBe(0);
    expect(state.seventhCardVeilProgress).toBe(0);
    expect(state.seventhCardFlyOffProgress).toBe(0);
    expect(state.eighthCardLiftProgress).toBe(0);
    expect(state.eighthCardPartProgress).toBe(0);
    expect(state.eighthCardFlyOffProgress).toBe(0);
    expect(state.backdropDim).toBe(0);
    expect(state.isReading).toBe(false);
    expect(state.isFlownOff).toBe(false);
  });

  it('unwraps and spirals the crimson ribbon before opening the lid', () => {
    const unwrapping = computeScrollStage(0.026);
    expect(unwrapping.ribbonUnwrapProgress).toBeGreaterThan(0.4);
    expect(unwrapping.ribbonUnwrapProgress).toBeLessThan(1);
    expect(unwrapping.boxOpenProgress).toBe(0);
  });

  it('pauses inside the open box showing keepsakes stacked before lift-off', () => {
    const resting = computeScrollStage(0.085);
    expect(resting.ribbonUnwrapProgress).toBe(1);
    expect(resting.boxOpenProgress).toBe(1);
    expect(resting.pamphletLiftProgress).toBe(0);
    expect(resting.secondLiftProgress).toBe(0);
    expect(resting.thirdLiftProgress).toBe(0);
    expect(resting.fourthLiftProgress).toBe(0);
    expect(resting.fifthCardLiftProgress).toBe(0);
    expect(resting.sixthCardLiftProgress).toBe(0);
    expect(resting.seventhCardLiftProgress).toBe(0);
    expect(resting.eighthCardLiftProgress).toBe(0);
  });

  it('lifts the folded Trikala cover, unfolds it with the crimson ribbon, frames top-middle then pans down', () => {
    const coverBeat = computeScrollStage(0.121);
    expect(coverBeat.pamphletLiftProgress).toBe(1);
    expect(coverBeat.pamphletUnfoldProgress).toBe(0);
    expect(coverBeat.isReadingCover).toBe(true);

    const unfolding = computeScrollStage(0.145);
    expect(unfolding.ribbonGuideProgress).toBeGreaterThan(0.4);
    expect(unfolding.pamphletUnfoldProgress).toBeGreaterThan(0.45);
    expect(unfolding.pamphletUnfoldProgress).toBeLessThan(0.55);

    const readingTopMid = computeScrollStage(0.163);
    expect(readingTopMid.pamphletUnfoldProgress).toBe(1);
    expect(readingTopMid.pamphletReadPanProgress).toBe(0);
    expect(readingTopMid.isReadingLetter).toBe(true);

    const readingBottom = computeScrollStage(0.196);
    expect(readingBottom.pamphletReadPanProgress).toBe(1);
    expect(readingBottom.ribbonGuideProgress).toBeCloseTo(1, 10);
    expect(readingBottom.isReadingLetter).toBe(true);
    expect(readingBottom.backdropDim).toBeCloseTo(0.66, 4);
  });

  it('flies Trikala off to illuminate Two Points inside the box before lifting it', () => {
    const between = computeScrollStage(0.218);
    expect(between.pamphletFlyOffProgress).toBeGreaterThan(0.8);
    expect(between.secondLiftProgress).toBe(0);
    expect(between.backdropDim).toBeLessThan(0.05);
  });

  it('lifts Two Points showing its front art, rotates via golden thread, then reveals Flute below', () => {
    const secondFront = computeScrollStage(0.251);
    expect(secondFront.secondLiftProgress).toBe(1);
    expect(secondFront.secondFlipProgress).toBe(0);
    expect(secondFront.isReadingSecondFront).toBe(true);
    expect(secondFront.backdropDim).toBeCloseTo(0.66, 4);

    const flipping = computeScrollStage(0.274);
    expect(flipping.secondFlipProgress).toBeGreaterThan(0.45);
    expect(flipping.secondFlipProgress).toBeLessThan(0.55);

    const secondBack = computeScrollStage(0.298);
    expect(secondBack.secondFlipProgress).toBe(1);
    expect(secondBack.isReadingSecondBack).toBe(true);
    expect(secondBack.backdropDim).toBeCloseTo(0.66, 4);

    const betweenTwoAndThree = computeScrollStage(0.322);
    expect(betweenTwoAndThree.secondFlyOffProgress).toBeGreaterThan(0.85);
    expect(betweenTwoAndThree.thirdLiftProgress).toBe(0);
    expect(betweenTwoAndThree.backdropDim).toBeLessThan(0.05);
  });

  it('lifts Flute showing the Krishna drawing, wipes via feather to the 6-line poem, then reveals Devi', () => {
    const thirdFront = computeScrollStage(0.355);
    expect(thirdFront.thirdLiftProgress).toBe(1);
    expect(thirdFront.thirdWipeProgress).toBe(0);
    expect(thirdFront.isReadingThirdFront).toBe(true);
    expect(thirdFront.backdropDim).toBeCloseTo(0.66, 4);

    const thirdWiping = computeScrollStage(0.378);
    expect(thirdWiping.thirdWipeProgress).toBeGreaterThan(0.45);
    expect(thirdWiping.thirdWipeProgress).toBeLessThan(0.55);

    const thirdBack = computeScrollStage(0.402);
    expect(thirdBack.thirdWipeProgress).toBe(1);
    expect(thirdBack.isReadingThirdBack).toBe(true);
    expect(thirdBack.backdropDim).toBeCloseTo(0.66, 4);

    const betweenThreeAndFour = computeScrollStage(0.426);
    expect(betweenThreeAndFour.thirdFlyOffProgress).toBeGreaterThan(0.85);
    expect(betweenThreeAndFour.fourthLiftProgress).toBe(0);
    expect(betweenThreeAndFour.backdropDim).toBeLessThan(0.05);
  });

  it('lifts Devi (4th), unrolls 4 inward panels, reveals Sarga via Diya flame, then reveals Bindi below', () => {
    const fourthCover = computeScrollStage(0.459);
    expect(fourthCover.fourthLiftProgress).toBe(1);
    expect(fourthCover.fourthUnfoldProgress).toBe(0);
    expect(fourthCover.isReadingFourthCover).toBe(true);
    expect(fourthCover.backdropDim).toBeCloseTo(0.66, 4);

    const unrolling = computeScrollStage(0.482);
    expect(unrolling.fourthUnfoldProgress).toBeGreaterThan(0.45);
    expect(unrolling.fourthUnfoldProgress).toBeLessThan(0.55);

    const fourthTopMid = computeScrollStage(0.499);
    expect(fourthTopMid.fourthUnfoldProgress).toBe(1);
    expect(fourthTopMid.fourthReadPanProgress).toBe(0);
    expect(fourthTopMid.isReadingFourthLetter).toBe(true);

    const fourthBottom = computeScrollStage(0.519);
    expect(fourthBottom.fourthReadPanProgress).toBe(1);
    expect(fourthBottom.sargaRevealProgress).toBe(0);
    expect(fourthBottom.isReadingFourthLetter).toBe(true);

    const sargaMid = computeScrollStage(0.529);
    expect(sargaMid.sargaRevealProgress).toBeGreaterThan(0.45);
    expect(sargaMid.sargaRevealProgress).toBeLessThan(0.55);

    const sargaDone = computeScrollStage(0.54);
    expect(sargaDone.sargaRevealProgress).toBe(1);
    expect(sargaDone.isReadingFourthLetter).toBe(true);

    const betweenFourAndFive = computeScrollStage(0.556);
    expect(betweenFourAndFive.fourthFlyOffProgress).toBeGreaterThan(0.85);
    expect(betweenFourAndFive.fifthCardLiftProgress).toBe(0);
    expect(betweenFourAndFive.backdropDim).toBeLessThan(0.05);
  });

  it('lifts Threshold / Bindi (5th) after Devi, opens Kumkum Bindu Aperture to the 7-line grid poem, then reveals Face', () => {
    const fifthFront = computeScrollStage(0.589);
    expect(fifthFront.fifthCardLiftProgress).toBe(1);
    expect(fifthFront.fifthCardFlipProgress).toBe(0);
    expect(fifthFront.isReadingFifthFront).toBe(true);
    expect(fifthFront.backdropDim).toBeCloseTo(0.66, 4);

    const fifthOpening = computeScrollStage(0.612);
    expect(fifthOpening.fifthCardFlipProgress).toBeGreaterThan(0.45);
    expect(fifthOpening.fifthCardFlipProgress).toBeLessThan(0.55);

    const fifthBack = computeScrollStage(0.636);
    expect(fifthBack.fifthCardFlipProgress).toBe(1);
    expect(fifthBack.isReadingFifthBack).toBe(true);
    expect(fifthBack.backdropDim).toBeCloseTo(0.66, 4);

    const betweenFiveAndSix = computeScrollStage(0.66);
    expect(betweenFiveAndSix.fifthCardFlyOffProgress).toBeGreaterThan(0.85);
    expect(betweenFiveAndSix.sixthCardLiftProgress).toBe(0);
    expect(betweenFiveAndSix.backdropDim).toBeLessThan(0.05);
  });

  it('lifts Face (6th) after Bindi, blinks eyelids closed then open into the 9-line poem, then reveals Dusk below', () => {
    const sixthFront = computeScrollStage(0.693);
    expect(sixthFront.sixthCardLiftProgress).toBe(1);
    expect(sixthFront.sixthCardWipeProgress).toBe(0);
    expect(sixthFront.isReadingSixthFront).toBe(true);
    expect(sixthFront.backdropDim).toBeCloseTo(0.66, 4);

    const sixthBlinking = computeScrollStage(0.716);
    expect(sixthBlinking.sixthCardWipeProgress).toBeGreaterThan(0.45);
    expect(sixthBlinking.sixthCardWipeProgress).toBeLessThan(0.55);

    const sixthBack = computeScrollStage(0.74);
    expect(sixthBack.sixthCardWipeProgress).toBe(1);
    expect(sixthBack.isReadingSixthBack).toBe(true);
    expect(sixthBack.backdropDim).toBeCloseTo(0.66, 4);

    const betweenSixAndSeven = computeScrollStage(0.764);
    expect(betweenSixAndSeven.sixthCardFlyOffProgress).toBeGreaterThan(0.85);
    expect(betweenSixAndSeven.seventhCardLiftProgress).toBe(0);
    expect(betweenSixAndSeven.backdropDim).toBeLessThan(0.05);
  });

  it('lifts Temple Dusk (7th) after Face, unveils via amber veil to the 8-line poem, then reveals Leg below', () => {
    const seventhFront = computeScrollStage(0.797);
    expect(seventhFront.seventhCardLiftProgress).toBe(1);
    expect(seventhFront.seventhCardVeilProgress).toBe(0);
    expect(seventhFront.isReadingSeventhFront).toBe(true);
    expect(seventhFront.backdropDim).toBeCloseTo(0.66, 4);

    const seventhVeiling = computeScrollStage(0.82);
    expect(seventhVeiling.seventhCardVeilProgress).toBeGreaterThan(0.45);
    expect(seventhVeiling.seventhCardVeilProgress).toBeLessThan(0.55);

    const seventhBack = computeScrollStage(0.844);
    expect(seventhBack.seventhCardVeilProgress).toBe(1);
    expect(seventhBack.isReadingSeventhBack).toBe(true);
    expect(seventhBack.backdropDim).toBeCloseTo(0.66, 4);

    const betweenSevenAndEight = computeScrollStage(0.868);
    expect(betweenSevenAndEight.seventhCardFlyOffProgress).toBeGreaterThan(0.85);
    expect(betweenSevenAndEight.eighthCardLiftProgress).toBe(0);
    expect(betweenSevenAndEight.backdropDim).toBeLessThan(0.05);
  });

  it('lifts Leg (8th) after Dusk, parts via ghungroo make-room curtain to the 9-line poem, and clears cleanly', () => {
    const eighthFront = computeScrollStage(0.904);
    expect(eighthFront.eighthCardLiftProgress).toBe(1);
    expect(eighthFront.eighthCardPartProgress).toBe(0);
    expect(eighthFront.isReadingEighthFront).toBe(true);
    expect(eighthFront.backdropDim).toBeCloseTo(0.66, 4);

    const eighthParting = computeScrollStage(0.93);
    expect(eighthParting.eighthCardPartProgress).toBeGreaterThan(0.45);
    expect(eighthParting.eighthCardPartProgress).toBeLessThan(0.55);

    const eighthBack = computeScrollStage(0.961);
    expect(eighthBack.eighthCardPartProgress).toBe(1);
    expect(eighthBack.isReadingEighthBack).toBe(true);
    expect(eighthBack.backdropDim).toBeCloseTo(0.66, 4);

    const end = computeScrollStage(1);
    expect(end.eighthCardFlyOffProgress).toBe(1);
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
