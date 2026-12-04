import { clamp } from '@/lib/asciiRamp';

export interface ScrollStageState {
  scrollProgress: number;
  prologueProgress: number;
  spaceRevealProgress: number;
  boxRevealProgress: number;
  ribbonUnwrapProgress: number;
  boxOpenProgress: number;
  boxGlowProgress: number;
  boxShakeProgress: number;
  burstOutProgress: number;
  ribbonGatherProgress: number;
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
  epilogueCameraProgress: number;
  epilogueRibbonProgress: number;
  signatureRevealProgress: number;
  backdropDim: number;
  isOpeningBursting: boolean;
  isRibbonGathering: boolean;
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
  isEpilogueFlying: boolean;
  isReadingSignature: boolean;
  isReading: boolean;
  isFlownOff: boolean;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

export const PROLOGUE_TRACK_END = 0.082;
export const OPENING_TRACK_END = 0.171;
export const DARSHAN_TRACK_START = 0.568;
export const DARSHAN_TRACK_END = 0.867;
const OPENING_VIRTUAL_END = 0.056;
const DARSHAN_VIRTUAL_START = 0.68;
const DARSHAN_VIRTUAL_END = 0.895;

/**
 * Maps real scroll track position `s` (across 4950dvh):
 * - 0.0000 -> 0.0680 (~337dvh): Empty-space Prologue — glowing starlight emerges, camera tracks & settles, light beam reveals box
 * - 0.0680 -> 0.1590 (~450dvh): Complete ribbon exit, full backwards lid open + rising golden column, shake & burst, outer lasso gather
 * - 0.1590 -> 0.5620 (~1995dvh): Keepsakes #1..#9
 * - 0.5620 -> 0.8650 (~1500dvh): Darshan flight, moderate cover, Chakra & reading
 * - 0.8650 -> 1.0000 (~668dvh): Starlight comet & signature epilogue
 */
function mapTrackToTimeline(s: number): number {
  if (s <= PROLOGUE_TRACK_END) {
    return 0;
  }
  if (s <= OPENING_TRACK_END) {
    return (
      ((s - PROLOGUE_TRACK_END) / (OPENING_TRACK_END - PROLOGUE_TRACK_END)) *
      OPENING_VIRTUAL_END
    );
  }
  if (s <= DARSHAN_TRACK_START) {
    return (
      OPENING_VIRTUAL_END +
      ((s - OPENING_TRACK_END) / (DARSHAN_TRACK_START - OPENING_TRACK_END)) *
        (DARSHAN_VIRTUAL_START - OPENING_VIRTUAL_END)
    );
  }
  if (s <= DARSHAN_TRACK_END) {
    return (
      DARSHAN_VIRTUAL_START +
      ((s - DARSHAN_TRACK_START) / (DARSHAN_TRACK_END - DARSHAN_TRACK_START)) *
        (DARSHAN_VIRTUAL_END - DARSHAN_VIRTUAL_START)
    );
  }
  return (
    DARSHAN_VIRTUAL_END +
    ((s - DARSHAN_TRACK_END) / (1 - DARSHAN_TRACK_END)) *
      (1 - DARSHAN_VIRTUAL_END)
  );
}

/**
 * Maps normalized scroll progress [0, 1] across the empty-space light prologue,
 * dramatic box-burst opening, all ten keepsakes, and closing signature epilogue.
 */
export function computeScrollStage(rawProgress: number): ScrollStageState {
  const s = Number.isFinite(rawProgress) ? clamp(rawProgress, 0, 1) : 0;
  const prologueProgress = clamp(s / PROLOGUE_TRACK_END, 0, 1);
  const spaceRevealProgress = smoothstep((prologueProgress - 0.78) / 0.19);
  const boxRevealProgress = smoothstep((prologueProgress - 0.76) / 0.22);
  const p = mapTrackToTimeline(s);

  const ribbonUnwrapProgress = smoothstep((p - 0.0008) / 0.0102);
  // Lid opens completely backward (0 -> 2.92 rad) after ribbon has cleared offscreen, then light swells & shakes box
  const boxOpenProgress = smoothstep((p - 0.0105) / 0.0125);
  const boxGlowProgress = smoothstep((p - 0.012) / 0.02);
  const shakeUp = smoothstep((p - 0.027) / 0.0035);
  const shakeDown = 1 - smoothstep((p - 0.0315) / 0.004);
  const boxShakeProgress = clamp(shakeUp * shakeDown, 0, 1);
  const burstOutProgress = smoothstep((p - 0.031) / 0.0095);
  const ribbonGatherProgress = smoothstep((p - 0.042) / 0.0115);

  const pamphletLiftProgress = clamp((p - 0.056) / 0.015, 0, 1);
  const ribbonGuideProgress = clamp((p - 0.078) / 0.03, 0, 1);
  const pamphletUnfoldProgress = smoothstep((p - 0.082) / 0.018);
  const pamphletReadPanProgress = smoothstep((p - 0.102) / 0.016);
  const pamphletFlyOffProgress = clamp((p - 0.121) / 0.011, 0, 1);

  const secondLiftProgress = clamp((p - 0.132) / 0.014, 0, 1);
  const secondFlipProgress = smoothstep((p - 0.157) / 0.018);
  const secondFlyOffProgress = clamp((p - 0.188) / 0.01, 0, 1);

  const thirdLiftProgress = clamp((p - 0.198) / 0.014, 0, 1);
  const thirdWipeProgress = smoothstep((p - 0.223) / 0.018);
  const thirdFlyOffProgress = clamp((p - 0.254) / 0.01, 0, 1);

  const fourthLiftProgress = clamp((p - 0.264) / 0.014, 0, 1);
  const fourthUnfoldProgress = smoothstep((p - 0.29) / 0.018);
  const fourthReadPanProgress = smoothstep((p - 0.31) / 0.011);
  const sargaRevealProgress = smoothstep((p - 0.323) / 0.011);
  const fourthFlyOffProgress = clamp((p - 0.336) / 0.01, 0, 1);

  const fifthCardLiftProgress = clamp((p - 0.346) / 0.014, 0, 1);
  const fifthCardFlipProgress = smoothstep((p - 0.371) / 0.018);
  const fifthCardFlyOffProgress = clamp((p - 0.402) / 0.01, 0, 1);

  const sixthCardLiftProgress = clamp((p - 0.412) / 0.014, 0, 1);
  const sixthCardWipeProgress = smoothstep((p - 0.437) / 0.018);
  const sixthCardFlyOffProgress = clamp((p - 0.468) / 0.01, 0, 1);

  const seventhCardLiftProgress = clamp((p - 0.478) / 0.014, 0, 1);
  const seventhCardVeilProgress = smoothstep((p - 0.503) / 0.018);
  const seventhCardFlyOffProgress = clamp((p - 0.534) / 0.01, 0, 1);

  const eighthCardLiftProgress = clamp((p - 0.544) / 0.014, 0, 1);
  const eighthCardPartProgress = smoothstep((p - 0.569) / 0.018);
  const eighthCardFlyOffProgress = clamp((p - 0.6) / 0.01, 0, 1);

  const ninthCardLiftProgress = clamp((p - 0.61) / 0.016, 0, 1);
  const ninthCardRipProgress = smoothstep((p - 0.638) / 0.024);
  const ninthCardFlyOffProgress = clamp((p - 0.67) / 0.01, 0, 1);

  // 10th Finale (Darshan)
  const tenthCardJourneyProgress = clamp((p - 0.68) / 0.072, 0, 1);
  const tenthRibbonTryProgress = clamp((p - 0.755) / 0.042, 0, 1);
  const tenthChakraProgress = smoothstep((p - 0.797) / 0.042);
  const tenthReadPanProgress = smoothstep((p - 0.841) / 0.036);
  const tenthFinaleSettleProgress = smoothstep((p - 0.878) / 0.016);

  // 11th Signature Epilogue ("The Altar Tilt-Up" / Chakra Eclipse):
  // - p 0.895..0.963: Camera orbits obliquely around bowing Darshan -> cranes up over Chakra horizon into zenith
  // - p 0.916..0.984: Single crimson-gold comet streak arcs off the glowing Chakra & etches "Ahammed Yusuf B" with stardust
  // - p 0.958..0.982: Signature sweeps open + slow title-card push-in settles
  const epilogueCameraProgress = smoothstep((p - 0.895) / 0.068);
  const epilogueRibbonProgress = clamp((p - 0.916) / 0.068, 0, 1);
  const signatureRevealProgress = smoothstep((p - 0.958) / 0.024);

  const dim0 =
    smoothstep((p - 0.018) / 0.01) * (1 - smoothstep((p - 0.05) / 0.0055));
  const dim1 =
    smoothstep((p - 0.063) / 0.009) * (1 - smoothstep((p - 0.12) / 0.009));
  const dim2 =
    smoothstep((p - 0.139) / 0.009) * (1 - smoothstep((p - 0.185) / 0.009));
  const dim3 =
    smoothstep((p - 0.205) / 0.009) * (1 - smoothstep((p - 0.251) / 0.009));
  const dim4 =
    smoothstep((p - 0.271) / 0.009) * (1 - smoothstep((p - 0.333) / 0.009));
  const dim5 =
    smoothstep((p - 0.353) / 0.009) * (1 - smoothstep((p - 0.399) / 0.009));
  const dim6 =
    smoothstep((p - 0.419) / 0.009) * (1 - smoothstep((p - 0.465) / 0.009));
  const dim7 =
    smoothstep((p - 0.485) / 0.009) * (1 - smoothstep((p - 0.531) / 0.009));
  const dim8 =
    smoothstep((p - 0.551) / 0.009) * (1 - smoothstep((p - 0.597) / 0.009));
  const dim9 =
    smoothstep((p - 0.618) / 0.009) * (1 - smoothstep((p - 0.667) / 0.009));
  const dim10 =
    smoothstep((p - 0.835) / 0.01) * (1 - smoothstep((p - 0.876) / 0.01));

  const backdropDim = Math.max(
    dim0 * 0.34,
    Math.max(dim1, dim2, dim3, dim4, dim5, dim6, dim7, dim8, dim9) * 0.66,
    dim10 * 0.4
  );

  const isOpeningBursting = p >= 0.031 && p < 0.042;
  const isRibbonGathering = p >= 0.042 && p < 0.0535;
  const isReadingCover = p >= 0.071 && p < 0.082;
  const isReadingLetter = p >= 0.1 && p < 0.121;
  const isReadingSecondFront = p >= 0.146 && p < 0.157;
  const isReadingSecondBack = p >= 0.175 && p < 0.188;
  const isReadingThirdFront = p >= 0.212 && p < 0.223;
  const isReadingThirdBack = p >= 0.241 && p < 0.254;
  const isReadingFourthCover = p >= 0.278 && p < 0.29;
  const isReadingFourthLetter = p >= 0.308 && p < 0.336;
  const isReadingFifthFront = p >= 0.36 && p < 0.371;
  const isReadingFifthBack = p >= 0.389 && p < 0.402;
  const isReadingSixthFront = p >= 0.426 && p < 0.437;
  const isReadingSixthBack = p >= 0.455 && p < 0.468;
  const isReadingSeventhFront = p >= 0.492 && p < 0.503;
  const isReadingSeventhBack = p >= 0.521 && p < 0.534;
  const isReadingEighthFront = p >= 0.558 && p < 0.569;
  const isReadingEighthBack = p >= 0.587 && p < 0.6;
  const isReadingNinthFront = p >= 0.626 && p < 0.638;
  const isReadingNinthBack = p >= 0.662 && p < 0.67;
  const isReadingTenthCover = p >= 0.748 && p < 0.755;
  const isTenthRibbonTrying = p >= 0.755 && p < 0.797;
  const isTenthChakraOpening = p >= 0.797 && p < 0.839;
  const isReadingTenthLetter = p >= 0.839 && p < 0.895;
  const isEpilogueFlying = p >= 0.895 && p < 0.984;
  const isReadingSignature = p >= 0.984 && p < 0.994;

  return {
    scrollProgress: s,
    prologueProgress,
    spaceRevealProgress,
    boxRevealProgress,
    ribbonUnwrapProgress,
    boxOpenProgress,
    boxGlowProgress,
    boxShakeProgress,
    burstOutProgress,
    ribbonGatherProgress,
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
    epilogueCameraProgress,
    epilogueRibbonProgress,
    signatureRevealProgress,
    backdropDim,
    isOpeningBursting,
    isRibbonGathering,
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
    isEpilogueFlying,
    isReadingSignature,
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
      isReadingTenthLetter ||
      isReadingSignature,
    isFlownOff: p >= 0.994,
  };
}
