import { describe, expect, it } from 'vitest';
import {
  computeScrollStage,
  DARSHAN_TRACK_END,
  DARSHAN_TRACK_START,
  OPENING_TRACK_END,
} from '@/lib/scrollTimeline';

/** Inverse of mapTrackToTimeline so tests probe real normalized scroll-track positions. */
function toTrack(virtualP: number): number {
  if (virtualP <= 0.056) {
    return (virtualP / 0.056) * OPENING_TRACK_END;
  }
  if (virtualP <= 0.68) {
    return (
      OPENING_TRACK_END +
      ((virtualP - 0.056) / (0.68 - 0.056)) *
        (DARSHAN_TRACK_START - OPENING_TRACK_END)
    );
  }
  if (virtualP <= 0.895) {
    return (
      DARSHAN_TRACK_START +
      ((virtualP - 0.68) / (0.895 - 0.68)) *
        (DARSHAN_TRACK_END - DARSHAN_TRACK_START)
    );
  }
  return (
    DARSHAN_TRACK_END +
    ((virtualP - 0.895) / (1 - 0.895)) * (1 - DARSHAN_TRACK_END)
  );
}

describe('computeScrollStage', () => {
  it('starts in pure black space during auto-prologue 0 and starts ready to unwrap once auto-prologue completes', () => {
    const prologueStart = computeScrollStage(0, 0);
    expect(prologueStart.prologueProgress).toBe(0);
    expect(prologueStart.spaceRevealProgress).toBe(0);
    expect(prologueStart.boxRevealProgress).toBe(0);
    expect(prologueStart.ribbonUnwrapProgress).toBe(0);
    expect(prologueStart.boxOpenProgress).toBe(0);
    expect(prologueStart.pamphletLiftProgress).toBe(0);
    expect(prologueStart.tenthCardJourneyProgress).toBe(0);
    expect(prologueStart.epilogueCameraProgress).toBe(0);
    expect(prologueStart.epilogueRibbonProgress).toBe(0);
    expect(prologueStart.signatureRevealProgress).toBe(0);
    expect(prologueStart.backdropDim).toBe(0);
    expect(prologueStart.isReading).toBe(false);
    expect(prologueStart.isFlownOff).toBe(false);

    const prologueDone = computeScrollStage(0);
    expect(prologueDone.prologueProgress).toBe(1);
    expect(prologueDone.spaceRevealProgress).toBe(1);
    expect(prologueDone.boxRevealProgress).toBe(1);
    expect(prologueDone.ribbonUnwrapProgress).toBe(0);
  });

  it('allocates expanded scroll duration to the Darshan finale chapter', () => {
    expect(DARSHAN_TRACK_END - DARSHAN_TRACK_START).toBeGreaterThan(0.29);
    expect(OPENING_TRACK_END).toBeGreaterThanOrEqual(0.085);
    expect(computeScrollStage(DARSHAN_TRACK_START).tenthCardJourneyProgress).toBeCloseTo(
      0,
      8
    );
    expect(computeScrollStage(DARSHAN_TRACK_END).tenthFinaleSettleProgress).toBe(1);
    expect(computeScrollStage(DARSHAN_TRACK_END).epilogueCameraProgress).toBeCloseTo(
      0,
      8
    );
  });

  it('unwraps the ribbon, opens the lid completely while light builds, shakes & bursts keepsakes, then gathers them back', () => {
    const unwrapping = computeScrollStage(toTrack(0.0055));
    expect(unwrapping.ribbonUnwrapProgress).toBeGreaterThan(0.35);
    expect(unwrapping.ribbonUnwrapProgress).toBeLessThan(1);
    expect(unwrapping.boxOpenProgress).toBe(0);

    const openAndGlowing = computeScrollStage(toTrack(0.025));
    expect(openAndGlowing.ribbonUnwrapProgress).toBe(1);
    expect(openAndGlowing.boxOpenProgress).toBe(1);
    expect(openAndGlowing.boxGlowProgress).toBeGreaterThan(0.5);
    expect(openAndGlowing.burstOutProgress).toBe(0);

    const bursting = computeScrollStage(toTrack(0.041));
    expect(bursting.boxOpenProgress).toBe(1);
    expect(bursting.burstOutProgress).toBeGreaterThan(0.95);
    expect(bursting.ribbonGatherProgress).toBe(0);
    expect(bursting.isOpeningBursting).toBe(true);

    const gathering = computeScrollStage(toTrack(0.04775));
    expect(gathering.ribbonGatherProgress).toBeGreaterThan(0.4);
    expect(gathering.ribbonGatherProgress).toBeLessThan(0.6);
    expect(gathering.isRibbonGathering).toBe(true);
  });

  it('pauses inside the open box with all keepsakes gathered before lift-off', () => {
    const resting = computeScrollStage(toTrack(0.0545));
    expect(resting.ribbonUnwrapProgress).toBe(1);
    expect(resting.boxOpenProgress).toBe(1);
    expect(resting.ribbonGatherProgress).toBe(1);
    expect(resting.pamphletLiftProgress).toBe(0);
    expect(resting.epilogueCameraProgress).toBe(0);
  });

  it('lifts Trikala (1st), unfolds with crimson ribbon, pans to read, then flies off to reveal Two Points', () => {
    const coverBeat = computeScrollStage(toTrack(0.076));
    expect(coverBeat.pamphletLiftProgress).toBe(1);
    expect(coverBeat.pamphletUnfoldProgress).toBe(0);
    expect(coverBeat.isReadingCover).toBe(true);

    const unfolding = computeScrollStage(toTrack(0.091));
    expect(unfolding.ribbonGuideProgress).toBeGreaterThan(0.4);
    expect(unfolding.pamphletUnfoldProgress).toBeGreaterThan(0.45);
    expect(unfolding.pamphletUnfoldProgress).toBeLessThan(0.55);

    const readingBottom = computeScrollStage(toTrack(0.119));
    expect(readingBottom.pamphletReadPanProgress).toBe(1);
    expect(readingBottom.ribbonGuideProgress).toBeCloseTo(1, 10);
    expect(readingBottom.isReadingLetter).toBe(true);
    expect(readingBottom.backdropDim).toBeCloseTo(0.66, 4);
  });

  it('advances smoothly through Two Points (2nd), Flute (3rd), and Devi (4th)', () => {
    expect(computeScrollStage(toTrack(0.151)).isReadingSecondFront).toBe(true);
    expect(computeScrollStage(toTrack(0.181)).isReadingSecondBack).toBe(true);
    expect(computeScrollStage(toTrack(0.217)).isReadingThirdFront).toBe(true);
    expect(computeScrollStage(toTrack(0.247)).isReadingThirdBack).toBe(true);
    expect(computeScrollStage(toTrack(0.284)).isReadingFourthCover).toBe(true);
    expect(computeScrollStage(toTrack(0.328)).isReadingFourthLetter).toBe(true);
  });

  it('advances smoothly through Threshold (5th), Face (6th), Dusk (7th), Leg (8th), and Lotus (9th)', () => {
    expect(computeScrollStage(toTrack(0.365)).isReadingFifthFront).toBe(true);
    expect(computeScrollStage(toTrack(0.395)).isReadingFifthBack).toBe(true);
    expect(computeScrollStage(toTrack(0.431)).isReadingSixthFront).toBe(true);
    expect(computeScrollStage(toTrack(0.461)).isReadingSixthBack).toBe(true);
    expect(computeScrollStage(toTrack(0.497)).isReadingSeventhFront).toBe(true);
    expect(computeScrollStage(toTrack(0.527)).isReadingSeventhBack).toBe(true);
    expect(computeScrollStage(toTrack(0.563)).isReadingEighthFront).toBe(true);
    expect(computeScrollStage(toTrack(0.593)).isReadingEighthBack).toBe(true);
    expect(computeScrollStage(toTrack(0.632)).isReadingNinthFront).toBe(true);
    expect(computeScrollStage(toTrack(0.65)).ninthCardRipProgress).toBeGreaterThan(
      0.45
    );
    expect(computeScrollStage(toTrack(0.666)).isReadingNinthBack).toBe(true);
  });

  it('flies Darshan (10th) out with zoom-out camera, ribbon struggle, Chakra starburst, and letter pan', () => {
    const midJourney = computeScrollStage(toTrack(0.716));
    expect(midJourney.tenthCardJourneyProgress).toBeGreaterThan(0.45);
    expect(midJourney.tenthCardJourneyProgress).toBeLessThan(0.55);

    const coverArrive = computeScrollStage(toTrack(0.752));
    expect(coverArrive.tenthCardJourneyProgress).toBeCloseTo(1, 10);
    expect(coverArrive.isReadingTenthCover).toBe(true);

    const ribbonStruggle = computeScrollStage(toTrack(0.776));
    expect(ribbonStruggle.tenthRibbonTryProgress).toBeGreaterThan(0.45);
    expect(ribbonStruggle.tenthRibbonTryProgress).toBeLessThan(0.55);
    expect(ribbonStruggle.isTenthRibbonTrying).toBe(true);

    const chakraBurst = computeScrollStage(toTrack(0.818));
    expect(chakraBurst.tenthChakraProgress).toBeGreaterThan(0.45);
    expect(chakraBurst.tenthChakraProgress).toBeLessThan(0.55);
    expect(chakraBurst.isTenthChakraOpening).toBe(true);

    const letterTop = computeScrollStage(toTrack(0.84));
    expect(letterTop.tenthChakraProgress).toBe(1);
    expect(letterTop.tenthReadPanProgress).toBe(0);
    expect(letterTop.isReadingTenthLetter).toBe(true);

    const letterBottom = computeScrollStage(toTrack(0.878));
    expect(letterBottom.tenthReadPanProgress).toBe(1);
    expect(letterBottom.isReadingTenthLetter).toBe(true);
  });

  it('transitions from Darshan to Chakra Eclipse camera arc, single comet streak, and cursive "Ahammed Yusuf B" reveal', () => {
    const altarArcEarly = computeScrollStage(toTrack(0.912));
    expect(altarArcEarly.epilogueCameraProgress).toBeGreaterThan(0.1);
    expect(altarArcEarly.epilogueCameraProgress).toBeLessThan(0.25);
    expect(altarArcEarly.epilogueRibbonProgress).toBe(0);
    expect(altarArcEarly.signatureRevealProgress).toBe(0);
    expect(altarArcEarly.isEpilogueFlying).toBe(true);

    const craneMid = computeScrollStage(toTrack(0.929));
    expect(craneMid.epilogueCameraProgress).toBeCloseTo(0.5, 4);
    expect(craneMid.epilogueRibbonProgress).toBeGreaterThan(0.15);
    expect(craneMid.signatureRevealProgress).toBe(0);
    expect(craneMid.isEpilogueFlying).toBe(true);

    const sweeping = computeScrollStage(toTrack(0.97));
    expect(sweeping.epilogueCameraProgress).toBe(1);
    expect(sweeping.signatureRevealProgress).toBeCloseTo(0.5, 4);
    expect(sweeping.isEpilogueFlying).toBe(true);

    const sigDone = computeScrollStage(toTrack(0.988));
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
