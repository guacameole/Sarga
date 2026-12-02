import { describe, expect, it } from 'vitest';
import { computeScrollStage } from '@/lib/scrollTimeline';

describe('computeScrollStage', () => {
  it('starts fully wrapped, closed, and folded at scroll 0', () => {
    const state = computeScrollStage(0);
    expect(state.ribbonUnwrapProgress).toBe(0);
    expect(state.boxOpenProgress).toBe(0);
    expect(state.pamphletLiftProgress).toBe(0);
    expect(state.secondLiftProgress).toBe(0);
    expect(state.thirdLiftProgress).toBe(0);
    expect(state.fourthLiftProgress).toBe(0);
    expect(state.fifthCardLiftProgress).toBe(0);
    expect(state.sixthCardLiftProgress).toBe(0);
    expect(state.seventhCardLiftProgress).toBe(0);
    expect(state.eighthCardLiftProgress).toBe(0);
    expect(state.ninthCardLiftProgress).toBe(0);
    expect(state.tenthCardJourneyProgress).toBe(0);
    expect(state.tenthRibbonTryProgress).toBe(0);
    expect(state.tenthChakraProgress).toBe(0);
    expect(state.tenthReadPanProgress).toBe(0);
    expect(state.tenthFinaleSettleProgress).toBe(0);
    expect(state.backdropDim).toBe(0);
    expect(state.isReading).toBe(false);
    expect(state.isFlownOff).toBe(false);
  });

  it('unwraps and spirals the crimson ribbon before opening the lid', () => {
    const unwrapping = computeScrollStage(0.02);
    expect(unwrapping.ribbonUnwrapProgress).toBeGreaterThan(0.4);
    expect(unwrapping.ribbonUnwrapProgress).toBeLessThan(1);
    expect(unwrapping.boxOpenProgress).toBe(0);
  });

  it('pauses inside the open box showing keepsakes stacked before lift-off', () => {
    const resting = computeScrollStage(0.066);
    expect(resting.ribbonUnwrapProgress).toBe(1);
    expect(resting.boxOpenProgress).toBe(1);
    expect(resting.pamphletLiftProgress).toBe(0);
    expect(resting.tenthCardJourneyProgress).toBe(0);
  });

  it('lifts Trikala (1st), unfolds with crimson ribbon, pans to read, then flies off to reveal Two Points', () => {
    const coverBeat = computeScrollStage(0.097);
    expect(coverBeat.pamphletLiftProgress).toBe(1);
    expect(coverBeat.pamphletUnfoldProgress).toBe(0);
    expect(coverBeat.isReadingCover).toBe(true);

    const unfolding = computeScrollStage(0.115);
    expect(unfolding.ribbonGuideProgress).toBeGreaterThan(0.4);
    expect(unfolding.pamphletUnfoldProgress).toBeGreaterThan(0.45);
    expect(unfolding.pamphletUnfoldProgress).toBeLessThan(0.55);

    const readingBottom = computeScrollStage(0.151);
    expect(readingBottom.pamphletReadPanProgress).toBe(1);
    expect(readingBottom.ribbonGuideProgress).toBeCloseTo(1, 10);
    expect(readingBottom.isReadingLetter).toBe(true);
    expect(readingBottom.backdropDim).toBeCloseTo(0.66, 4);

    const between = computeScrollStage(0.166);
    expect(between.pamphletFlyOffProgress).toBeGreaterThan(0.8);
    expect(between.secondLiftProgress).toBe(0);
  });

  it('lifts Two Points (2nd), turns via Golden Thread, then reveals Flute below', () => {
    const secondFront = computeScrollStage(0.193);
    expect(secondFront.secondLiftProgress).toBe(1);
    expect(secondFront.secondFlipProgress).toBe(0);
    expect(secondFront.isReadingSecondFront).toBe(true);

    const flipping = computeScrollStage(0.211);
    expect(flipping.secondFlipProgress).toBeGreaterThan(0.45);
    expect(flipping.secondFlipProgress).toBeLessThan(0.55);

    const secondBack = computeScrollStage(0.229);
    expect(secondBack.secondFlipProgress).toBe(1);
    expect(secondBack.isReadingSecondBack).toBe(true);

    const betweenTwoAndThree = computeScrollStage(0.246);
    expect(betweenTwoAndThree.secondFlyOffProgress).toBeGreaterThan(0.8);
    expect(betweenTwoAndThree.thirdLiftProgress).toBe(0);
  });

  it('lifts Flute (3rd), wipes via feather, then reveals Devi below', () => {
    const thirdFront = computeScrollStage(0.273);
    expect(thirdFront.thirdLiftProgress).toBe(1);
    expect(thirdFront.thirdWipeProgress).toBe(0);
    expect(thirdFront.isReadingThirdFront).toBe(true);

    const thirdWiping = computeScrollStage(0.291);
    expect(thirdWiping.thirdWipeProgress).toBeGreaterThan(0.45);
    expect(thirdWiping.thirdWipeProgress).toBeLessThan(0.55);

    const thirdBack = computeScrollStage(0.309);
    expect(thirdBack.thirdWipeProgress).toBe(1);
    expect(thirdBack.isReadingThirdBack).toBe(true);
  });

  it('lifts Devi (4th), unfolds inward bi-fold, reveals Sarga via Diya flame, then reveals Bindi', () => {
    const fourthCover = computeScrollStage(0.353);
    expect(fourthCover.fourthLiftProgress).toBe(1);
    expect(fourthCover.fourthUnfoldProgress).toBe(0);
    expect(fourthCover.isReadingFourthCover).toBe(true);

    const unrolling = computeScrollStage(0.371);
    expect(unrolling.fourthUnfoldProgress).toBeGreaterThan(0.45);
    expect(unrolling.fourthUnfoldProgress).toBeLessThan(0.55);

    const sargaDone = computeScrollStage(0.415);
    expect(sargaDone.sargaRevealProgress).toBe(1);
    expect(sargaDone.isReadingFourthLetter).toBe(true);
  });

  it('advances smoothly through Threshold (5th), Face (6th), Dusk (7th), and Leg (8th)', () => {
    expect(computeScrollStage(0.453).isReadingFifthFront).toBe(true);
    expect(computeScrollStage(0.489).isReadingFifthBack).toBe(true);
    expect(computeScrollStage(0.533).isReadingSixthFront).toBe(true);
    expect(computeScrollStage(0.569).isReadingSixthBack).toBe(true);
    expect(computeScrollStage(0.613).isReadingSeventhFront).toBe(true);
    expect(computeScrollStage(0.649).isReadingSeventhBack).toBe(true);
    expect(computeScrollStage(0.693).isReadingEighthFront).toBe(true);
    expect(computeScrollStage(0.729).isReadingEighthBack).toBe(true);
  });

  it('lifts Lotus (9th), rips down the lotus stem revealing the 7-line poem, then flies off to reveal Darshan', () => {
    const ninthFront = computeScrollStage(0.775);
    expect(ninthFront.ninthCardLiftProgress).toBe(1);
    expect(ninthFront.ninthCardRipProgress).toBe(0);
    expect(ninthFront.isReadingNinthFront).toBe(true);

    const ninthRipping = computeScrollStage(0.796);
    expect(ninthRipping.ninthCardRipProgress).toBeGreaterThan(0.45);
    expect(ninthRipping.ninthCardRipProgress).toBeLessThan(0.55);

    const ninthBack = computeScrollStage(0.817);
    expect(ninthBack.ninthCardRipProgress).toBe(1);
    expect(ninthBack.isReadingNinthBack).toBe(true);

    const betweenNineAndTen = computeScrollStage(0.835);
    expect(betweenNineAndTen.ninthCardFlyOffProgress).toBeGreaterThan(0.9);
    expect(betweenNineAndTen.tenthCardJourneyProgress).toBe(0);
  });

  it('flies Darshan (10th finale) out with camera chase, ribbon fails to open, Chakra light bursts it open, pans, and settles', () => {
    const midJourney = computeScrollStage(0.858);
    expect(midJourney.tenthCardJourneyProgress).toBeGreaterThan(0.45);
    expect(midJourney.tenthCardJourneyProgress).toBeLessThan(0.55);

    const coverArrive = computeScrollStage(0.88);
    expect(coverArrive.tenthCardJourneyProgress).toBe(1);
    expect(coverArrive.isReadingTenthCover).toBe(true);

    const ribbonStruggle = computeScrollStage(0.9);
    expect(ribbonStruggle.tenthRibbonTryProgress).toBeGreaterThan(0.45);
    expect(ribbonStruggle.tenthRibbonTryProgress).toBeLessThan(0.55);
    expect(ribbonStruggle.isTenthRibbonTrying).toBe(true);
    expect(ribbonStruggle.tenthChakraProgress).toBe(0);

    const chakraBurst = computeScrollStage(0.935);
    expect(chakraBurst.tenthChakraProgress).toBeGreaterThan(0.45);
    expect(chakraBurst.tenthChakraProgress).toBeLessThan(0.55);
    expect(chakraBurst.isTenthChakraOpening).toBe(true);

    const letterTop = computeScrollStage(0.953);
    expect(letterTop.tenthChakraProgress).toBe(1);
    expect(letterTop.tenthReadPanProgress).toBe(0);
    expect(letterTop.isReadingTenthLetter).toBe(true);

    const letterBottom = computeScrollStage(0.985);
    expect(letterBottom.tenthReadPanProgress).toBe(1);
    expect(letterBottom.isReadingTenthLetter).toBe(true);

    const end = computeScrollStage(1);
    expect(end.tenthFinaleSettleProgress).toBe(1);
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
