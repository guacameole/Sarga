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
    const unwrapping = computeScrollStage(0.018);
    expect(unwrapping.ribbonUnwrapProgress).toBeGreaterThan(0.4);
    expect(unwrapping.ribbonUnwrapProgress).toBeLessThan(1);
    expect(unwrapping.boxOpenProgress).toBe(0);
  });

  it('pauses inside the open box showing keepsakes stacked before lift-off', () => {
    const resting = computeScrollStage(0.06);
    expect(resting.ribbonUnwrapProgress).toBe(1);
    expect(resting.boxOpenProgress).toBe(1);
    expect(resting.pamphletLiftProgress).toBe(0);
    expect(resting.tenthCardJourneyProgress).toBe(0);
  });

  it('lifts Trikala (1st), unfolds with crimson ribbon, pans to read, then flies off to reveal Two Points', () => {
    const coverBeat = computeScrollStage(0.086);
    expect(coverBeat.pamphletLiftProgress).toBe(1);
    expect(coverBeat.pamphletUnfoldProgress).toBe(0);
    expect(coverBeat.isReadingCover).toBe(true);

    const unfolding = computeScrollStage(0.102);
    expect(unfolding.ribbonGuideProgress).toBeGreaterThan(0.4);
    expect(unfolding.pamphletUnfoldProgress).toBeGreaterThan(0.45);
    expect(unfolding.pamphletUnfoldProgress).toBeLessThan(0.55);

    const readingBottom = computeScrollStage(0.133);
    expect(readingBottom.pamphletReadPanProgress).toBe(1);
    expect(readingBottom.ribbonGuideProgress).toBeCloseTo(1, 10);
    expect(readingBottom.isReadingLetter).toBe(true);
    expect(readingBottom.backdropDim).toBeCloseTo(0.66, 4);

    const between = computeScrollStage(0.146);
    expect(between.pamphletFlyOffProgress).toBeGreaterThan(0.8);
    expect(between.secondLiftProgress).toBe(0);
  });

  it('lifts Two Points (2nd), turns via Golden Thread, then reveals Flute below', () => {
    const secondFront = computeScrollStage(0.17);
    expect(secondFront.secondLiftProgress).toBe(1);
    expect(secondFront.secondFlipProgress).toBe(0);
    expect(secondFront.isReadingSecondFront).toBe(true);

    const flipping = computeScrollStage(0.186);
    expect(flipping.secondFlipProgress).toBeGreaterThan(0.45);
    expect(flipping.secondFlipProgress).toBeLessThan(0.55);

    const secondBack = computeScrollStage(0.202);
    expect(secondBack.secondFlipProgress).toBe(1);
    expect(secondBack.isReadingSecondBack).toBe(true);

    const betweenTwoAndThree = computeScrollStage(0.218);
    expect(betweenTwoAndThree.secondFlyOffProgress).toBeGreaterThan(0.8);
    expect(betweenTwoAndThree.thirdLiftProgress).toBe(0);
  });

  it('lifts Flute (3rd), wipes via feather, then reveals Devi below', () => {
    const thirdFront = computeScrollStage(0.242);
    expect(thirdFront.thirdLiftProgress).toBe(1);
    expect(thirdFront.thirdWipeProgress).toBe(0);
    expect(thirdFront.isReadingThirdFront).toBe(true);

    const thirdWiping = computeScrollStage(0.258);
    expect(thirdWiping.thirdWipeProgress).toBeGreaterThan(0.45);
    expect(thirdWiping.thirdWipeProgress).toBeLessThan(0.55);

    const thirdBack = computeScrollStage(0.274);
    expect(thirdBack.thirdWipeProgress).toBe(1);
    expect(thirdBack.isReadingThirdBack).toBe(true);
  });

  it('lifts Devi (4th), unfolds inward bi-fold, reveals Sarga via Diya flame, then reveals Bindi', () => {
    const fourthCover = computeScrollStage(0.314);
    expect(fourthCover.fourthLiftProgress).toBe(1);
    expect(fourthCover.fourthUnfoldProgress).toBe(0);
    expect(fourthCover.isReadingFourthCover).toBe(true);

    const unrolling = computeScrollStage(0.33);
    expect(unrolling.fourthUnfoldProgress).toBeGreaterThan(0.45);
    expect(unrolling.fourthUnfoldProgress).toBeLessThan(0.55);

    const sargaDone = computeScrollStage(0.37);
    expect(sargaDone.sargaRevealProgress).toBe(1);
    expect(sargaDone.isReadingFourthLetter).toBe(true);
  });

  it('advances smoothly through Threshold (5th), Face (6th), Dusk (7th), and Leg (8th)', () => {
    expect(computeScrollStage(0.404).isReadingFifthFront).toBe(true);
    expect(computeScrollStage(0.436).isReadingFifthBack).toBe(true);
    expect(computeScrollStage(0.476).isReadingSixthFront).toBe(true);
    expect(computeScrollStage(0.508).isReadingSixthBack).toBe(true);
    expect(computeScrollStage(0.548).isReadingSeventhFront).toBe(true);
    expect(computeScrollStage(0.58).isReadingSeventhBack).toBe(true);
    expect(computeScrollStage(0.62).isReadingEighthFront).toBe(true);
    expect(computeScrollStage(0.652).isReadingEighthBack).toBe(true);
  });

  it('lifts Lotus (9th), rips down the lotus stem revealing the 7-line poem, then flies off to reveal Darshan', () => {
    const ninthFront = computeScrollStage(0.695);
    expect(ninthFront.ninthCardLiftProgress).toBe(1);
    expect(ninthFront.ninthCardRipProgress).toBe(0);
    expect(ninthFront.isReadingNinthFront).toBe(true);

    const ninthRipping = computeScrollStage(0.715);
    expect(ninthRipping.ninthCardRipProgress).toBeGreaterThan(0.45);
    expect(ninthRipping.ninthCardRipProgress).toBeLessThan(0.55);

    const ninthBack = computeScrollStage(0.733);
    expect(ninthBack.ninthCardRipProgress).toBe(1);
    expect(ninthBack.isReadingNinthBack).toBe(true);

    const betweenNineAndTen = computeScrollStage(0.749);
    expect(betweenNineAndTen.ninthCardFlyOffProgress).toBeGreaterThan(0.9);
    expect(betweenNineAndTen.tenthCardJourneyProgress).toBe(0);
  });

  it('gives Darshan (10th finale) extended lift/zoom-out camera journey, ribbon struggle, Chakra burst, and finale', () => {
    const liftClear = computeScrollStage(0.77);
    expect(liftClear.tenthCardJourneyProgress).toBeGreaterThan(0.2);
    expect(liftClear.tenthCardJourneyProgress).toBeLessThan(0.3);

    const midJourney = computeScrollStage(0.793);
    expect(midJourney.tenthCardJourneyProgress).toBeGreaterThan(0.45);
    expect(midJourney.tenthCardJourneyProgress).toBeLessThan(0.55);

    const coverArrive = computeScrollStage(0.835);
    expect(coverArrive.tenthCardJourneyProgress).toBeCloseTo(1, 10);
    expect(coverArrive.isReadingTenthCover).toBe(true);

    const ribbonStruggle = computeScrollStage(0.863);
    expect(ribbonStruggle.tenthRibbonTryProgress).toBeGreaterThan(0.45);
    expect(ribbonStruggle.tenthRibbonTryProgress).toBeLessThan(0.55);
    expect(ribbonStruggle.isTenthRibbonTrying).toBe(true);
    expect(ribbonStruggle.tenthChakraProgress).toBe(0);

    const chakraBurst = computeScrollStage(0.913);
    expect(chakraBurst.tenthChakraProgress).toBeGreaterThan(0.45);
    expect(chakraBurst.tenthChakraProgress).toBeLessThan(0.55);
    expect(chakraBurst.isTenthChakraOpening).toBe(true);

    const letterTop = computeScrollStage(0.939);
    expect(letterTop.tenthChakraProgress).toBe(1);
    expect(letterTop.tenthReadPanProgress).toBe(0);
    expect(letterTop.isReadingTenthLetter).toBe(true);

    const letterBottom = computeScrollStage(0.983);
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
