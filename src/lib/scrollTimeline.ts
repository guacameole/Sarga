import { clamp } from '@/lib/asciiRamp';

export interface ScrollStageState {
  scrollProgress: number;
  ribbonUnwrapProgress: number;
  boxOpenProgress: number;
  pamphletLiftProgress: number;
  ribbonGuideProgress: number;
  pamphletUnfoldProgress: number;
  pamphletReadPanProgress: number;
  pamphletFlyOffProgress: number;
  secondLiftProgress: number;
  secondFlipProgress: number;
  secondFlyOffProgress: number;
  thirdLiftProgress: number;
  thirdWipeProgress: number;
  thirdFlyOffProgress: number;
  fourthLiftProgress: number;
  fourthUnfoldProgress: number;
  fourthReadPanProgress: number;
  sargaRevealProgress: number;
  fourthFlyOffProgress: number;
  fifthCardLiftProgress: number;
  fifthCardFlipProgress: number;
  fifthCardFlyOffProgress: number;
  sixthCardLiftProgress: number;
  sixthCardWipeProgress: number;
  sixthCardFlyOffProgress: number;
  seventhCardLiftProgress: number;
  seventhCardVeilProgress: number;
  seventhCardFlyOffProgress: number;
  eighthCardLiftProgress: number;
  eighthCardPartProgress: number;
  eighthCardFlyOffProgress: number;
  ninthCardLiftProgress: number;
  ninthCardRipProgress: number;
  ninthCardFlyOffProgress: number;
  tenthCardJourneyProgress: number;
  tenthRibbonTryProgress: number;
  tenthChakraProgress: number;
  tenthReadPanProgress: number;
  tenthFinaleSettleProgress: number;
  backdropDim: number;
  isReadingCover: boolean;
  isReadingLetter: boolean;
  isReadingSecondFront: boolean;
  isReadingSecondBack: boolean;
  isReadingThirdFront: boolean;
  isReadingThirdBack: boolean;
  isReadingFourthCover: boolean;
  isReadingFourthLetter: boolean;
  isReadingFifthFront: boolean;
  isReadingFifthBack: boolean;
  isReadingSixthFront: boolean;
  isReadingSixthBack: boolean;
  isReadingSeventhFront: boolean;
  isReadingSeventhBack: boolean;
  isReadingEighthFront: boolean;
  isReadingEighthBack: boolean;
  isReadingNinthFront: boolean;
  isReadingNinthBack: boolean;
  isReadingTenthCover: boolean;
  isTenthRibbonTrying: boolean;
  isTenthChakraOpening: boolean;
  isReadingTenthLetter: boolean;
  isReading: boolean;
  isFlownOff: boolean;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Maps normalized scroll progress [0, 1] across all ten keepsakes:
 * 1. Crimson ribbon unwraps, spirals around box, exits (0.004 -> 0.032)
 * 2. Kraft box lid untucks and opens backward (0.026 -> 0.056)
 * 3. 1st (Trikala): lifts, unfolds with crimson ribbon, pans, flies off (0.064 -> 0.148)
 * 4. 2nd (Two Points): lifts, turns 180 deg via Golden Sutra Thread, flies off (0.148 -> 0.220)
 * 5. 3rd (Flute): lifts, wipes front->back via peacock feather, flies off (0.220 -> 0.292)
 * 6. 4th (Devi): lifts, unfolds inward bi-fold + gate doors, reveals Sarga via Diya flame, flies off (0.292 -> 0.382)
 * 7. 5th (Threshold / Bindi): lifts, opens Kumkum Bindu Lotus iris aperture, flies off (0.382 -> 0.454)
 * 8. 6th (Face / Eye): lifts, slow almond eye blink into 9-line poem, flies off (0.454 -> 0.526)
 * 9. 7th (Temple Dusk): lifts, dusk amber silk veil light-wash into 8-line poem, flies off (0.526 -> 0.598)
 * 10. 8th (Leg): lifts, ghungroo anklet + parting make-room veil into 9-line poem, flies off (0.598 -> 0.670)
 * 11. 9th (Lotus): lifts, rips down the lotus stem peeling cotton edges into 7-line poem, flies off (0.670 -> 0.750)
 * 12. 10th Finale (Darshan): lifts clear above open box, camera zooms out and soars with it through deep starlight,
 *     zooms smoothly in to sanctuary, ribbon tries twice & fails, golden Chakra starburst bursts open the 4-panel Promise (0.750 -> 1.000)
 */
export function computeScrollStage(rawProgress: number): ScrollStageState {
  const p = Number.isFinite(rawProgress) ? clamp(rawProgress, 0, 1) : 0;

  const ribbonUnwrapProgress = smoothstep((p - 0.004) / 0.028);
  const boxOpenProgress = smoothstep((p - 0.026) / 0.03);

  const pamphletLiftProgress = clamp((p - 0.064) / 0.016, 0, 1);
  const ribbonGuideProgress = clamp((p - 0.088) / 0.034, 0, 1);
  const pamphletUnfoldProgress = smoothstep((p - 0.092) / 0.02);
  const pamphletReadPanProgress = smoothstep((p - 0.114) / 0.018);
  const pamphletFlyOffProgress = clamp((p - 0.136) / 0.012, 0, 1);

  const secondLiftProgress = clamp((p - 0.148) / 0.016, 0, 1);
  const secondFlipProgress = smoothstep((p - 0.176) / 0.02);
  const secondFlyOffProgress = clamp((p - 0.209) / 0.011, 0, 1);

  const thirdLiftProgress = clamp((p - 0.22) / 0.016, 0, 1);
  const thirdWipeProgress = smoothstep((p - 0.248) / 0.02);
  const thirdFlyOffProgress = clamp((p - 0.281) / 0.011, 0, 1);

  const fourthLiftProgress = clamp((p - 0.292) / 0.016, 0, 1);
  const fourthUnfoldProgress = smoothstep((p - 0.32) / 0.02);
  const fourthReadPanProgress = smoothstep((p - 0.342) / 0.012);
  const sargaRevealProgress = smoothstep((p - 0.356) / 0.013);
  const fourthFlyOffProgress = clamp((p - 0.371) / 0.011, 0, 1);

  const fifthCardLiftProgress = clamp((p - 0.382) / 0.016, 0, 1);
  const fifthCardFlipProgress = smoothstep((p - 0.41) / 0.02);
  const fifthCardFlyOffProgress = clamp((p - 0.443) / 0.011, 0, 1);

  const sixthCardLiftProgress = clamp((p - 0.454) / 0.016, 0, 1);
  const sixthCardWipeProgress = smoothstep((p - 0.482) / 0.02);
  const sixthCardFlyOffProgress = clamp((p - 0.515) / 0.011, 0, 1);

  const seventhCardLiftProgress = clamp((p - 0.526) / 0.016, 0, 1);
  const seventhCardVeilProgress = smoothstep((p - 0.554) / 0.02);
  const seventhCardFlyOffProgress = clamp((p - 0.587) / 0.011, 0, 1);

  const eighthCardLiftProgress = clamp((p - 0.598) / 0.016, 0, 1);
  const eighthCardPartProgress = smoothstep((p - 0.626) / 0.02);
  const eighthCardFlyOffProgress = clamp((p - 0.659) / 0.011, 0, 1);

  const ninthCardLiftProgress = clamp((p - 0.67) / 0.018, 0, 1);
  const ninthCardRipProgress = smoothstep((p - 0.702) / 0.026);
  const ninthCardFlyOffProgress = clamp((p - 0.739) / 0.011, 0, 1);

  // Extended crowning Finale (Darshan): 25% of total scroll track for unhurried lift, zoom-out chase & Chakra burst
  const tenthCardJourneyProgress = clamp((p - 0.75) / 0.085, 0, 1);
  const tenthRibbonTryProgress = clamp((p - 0.838) / 0.05, 0, 1);
  const tenthChakraProgress = smoothstep((p - 0.888) / 0.05);
  const tenthReadPanProgress = smoothstep((p - 0.94) / 0.042);
  const tenthFinaleSettleProgress = smoothstep((p - 0.984) / 0.016);

  const dim1 =
    smoothstep((p - 0.072) / 0.01) * (1 - smoothstep((p - 0.135) / 0.01));
  const dim2 =
    smoothstep((p - 0.156) / 0.01) * (1 - smoothstep((p - 0.206) / 0.01));
  const dim3 =
    smoothstep((p - 0.228) / 0.01) * (1 - smoothstep((p - 0.278) / 0.01));
  const dim4 =
    smoothstep((p - 0.3) / 0.01) * (1 - smoothstep((p - 0.368) / 0.01));
  const dim5 =
    smoothstep((p - 0.39) / 0.01) * (1 - smoothstep((p - 0.44) / 0.01));
  const dim6 =
    smoothstep((p - 0.462) / 0.01) * (1 - smoothstep((p - 0.512) / 0.01));
  const dim7 =
    smoothstep((p - 0.534) / 0.01) * (1 - smoothstep((p - 0.584) / 0.01));
  const dim8 =
    smoothstep((p - 0.606) / 0.01) * (1 - smoothstep((p - 0.656) / 0.01));
  const dim9 =
    smoothstep((p - 0.678) / 0.01) * (1 - smoothstep((p - 0.736) / 0.01));
  const dim10 =
    smoothstep((p - 0.934) / 0.012) * (1 - smoothstep((p - 0.982) / 0.012));

  const backdropDim = Math.max(
    Math.max(dim1, dim2, dim3, dim4, dim5, dim6, dim7, dim8, dim9) * 0.66,
    dim10 * 0.4
  );

  const isReadingCover = p >= 0.08 && p < 0.092;
  const isReadingLetter = p >= 0.112 && p < 0.136;
  const isReadingSecondFront = p >= 0.164 && p < 0.176;
  const isReadingSecondBack = p >= 0.196 && p < 0.209;
  const isReadingThirdFront = p >= 0.236 && p < 0.248;
  const isReadingThirdBack = p >= 0.268 && p < 0.281;
  const isReadingFourthCover = p >= 0.308 && p < 0.32;
  const isReadingFourthLetter = p >= 0.34 && p < 0.371;
  const isReadingFifthFront = p >= 0.398 && p < 0.41;
  const isReadingFifthBack = p >= 0.43 && p < 0.443;
  const isReadingSixthFront = p >= 0.47 && p < 0.482;
  const isReadingSixthBack = p >= 0.502 && p < 0.515;
  const isReadingSeventhFront = p >= 0.542 && p < 0.554;
  const isReadingSeventhBack = p >= 0.574 && p < 0.587;
  const isReadingEighthFront = p >= 0.614 && p < 0.626;
  const isReadingEighthBack = p >= 0.646 && p < 0.659;
  const isReadingNinthFront = p >= 0.688 && p < 0.702;
  const isReadingNinthBack = p >= 0.728 && p < 0.739;
  const isReadingTenthCover = p >= 0.83 && p < 0.838;
  const isTenthRibbonTrying = p >= 0.838 && p < 0.888;
  const isTenthChakraOpening = p >= 0.888 && p < 0.938;
  const isReadingTenthLetter = p >= 0.938 && p < 0.994;

  return {
    scrollProgress: p,
    ribbonUnwrapProgress,
    boxOpenProgress,
    pamphletLiftProgress,
    ribbonGuideProgress,
    pamphletUnfoldProgress,
    pamphletReadPanProgress,
    pamphletFlyOffProgress,
    secondLiftProgress,
    secondFlipProgress,
    secondFlyOffProgress,
    thirdLiftProgress,
    thirdWipeProgress,
    thirdFlyOffProgress,
    fourthLiftProgress,
    fourthUnfoldProgress,
    fourthReadPanProgress,
    sargaRevealProgress,
    fourthFlyOffProgress,
    fifthCardLiftProgress,
    fifthCardFlipProgress,
    fifthCardFlyOffProgress,
    sixthCardLiftProgress,
    sixthCardWipeProgress,
    sixthCardFlyOffProgress,
    seventhCardLiftProgress,
    seventhCardVeilProgress,
    seventhCardFlyOffProgress,
    eighthCardLiftProgress,
    eighthCardPartProgress,
    eighthCardFlyOffProgress,
    ninthCardLiftProgress,
    ninthCardRipProgress,
    ninthCardFlyOffProgress,
    tenthCardJourneyProgress,
    tenthRibbonTryProgress,
    tenthChakraProgress,
    tenthReadPanProgress,
    tenthFinaleSettleProgress,
    backdropDim,
    isReadingCover,
    isReadingLetter,
    isReadingSecondFront,
    isReadingSecondBack,
    isReadingThirdFront,
    isReadingThirdBack,
    isReadingFourthCover,
    isReadingFourthLetter,
    isReadingFifthFront,
    isReadingFifthBack,
    isReadingSixthFront,
    isReadingSixthBack,
    isReadingSeventhFront,
    isReadingSeventhBack,
    isReadingEighthFront,
    isReadingEighthBack,
    isReadingNinthFront,
    isReadingNinthBack,
    isReadingTenthCover,
    isTenthRibbonTrying,
    isTenthChakraOpening,
    isReadingTenthLetter,
    isReading:
      isReadingCover ||
      isReadingLetter ||
      isReadingSecondFront ||
      isReadingSecondBack ||
      isReadingThirdFront ||
      isReadingThirdBack ||
      isReadingFourthCover ||
      isReadingFourthLetter ||
      isReadingFifthFront ||
      isReadingFifthBack ||
      isReadingSixthFront ||
      isReadingSixthBack ||
      isReadingSeventhFront ||
      isReadingSeventhBack ||
      isReadingEighthFront ||
      isReadingEighthBack ||
      isReadingNinthFront ||
      isReadingNinthBack ||
      isReadingTenthCover ||
      isReadingTenthLetter,
    isFlownOff: p >= 0.994,
  };
}
