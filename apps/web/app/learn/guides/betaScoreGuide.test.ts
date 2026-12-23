import { describe, expect, it } from "vitest";
import { analyzeCheckerBeta, emptyCheckerBetaInput, emptyCounts, parseHand } from "@mahjong-trainer/mahjong-core";
import { goodShapePercent } from "../../analysis/mahjong-tool/beta/candidateRanks";
import { betaScoreGuide, betaScoreHand, betaScoreIndicator, betaScoreHref } from "./betaScoreGuide";
import { learningGuides } from "./guideData";
import { buildGuideLibrary } from "./guideLibraryData";
import { buildLearningPaths } from "./learningPathData";

describe("beta score versus ukeire worked example", () => {
  it("reproduces the published three one-shanten candidates with the real beta engine", () => {
    const input = { ...emptyCheckerBetaInput(), hand: parseHand(betaScoreHand), indicators: parseHand(betaScoreIndicator), estimateUra: true, redFives: { hand: emptyCounts(), visible: emptyCounts(), river: emptyCounts(), indicators: emptyCounts() } };
    const results = analyzeCheckerBeta(input);
    const three = ["5p", "5s", "4m"].map((tile) => results.find(c => c.discard === tile)!);
    expect(three.map(c => [c.shanten,c.ukeire.length,c.ukeireCount,Math.round(c.oneShanten!.withRedAverage!),goodShapePercent(c.oneShanten!.draws)])).toEqual([[1,13,44,6784,50],[1,13,41,7564,66],[1,11,35,8339,60]]);
    const draw = three[1]!.oneShanten!.draws.find(d => d.tile === "5m")!;
    expect(draw.withRed!.map(v => Math.round(v.tenpai!.averagePoints!))).toEqual([7387,10473]);
  });
  it("makes the guide discoverable through the library and learning path with prefilled beta inputs", () => {
    expect(buildGuideLibrary(learningGuides).some(i => i.slug === betaScoreGuide.slug)).toBe(true);
    expect(buildLearningPaths(learningGuides).some(p => p.steps.some(s=>s.href.endsWith(betaScoreGuide.slug)))).toBe(true);
    const params = new URL(betaScoreHref,"https://jongfolio.com").searchParams;
    expect(params.get("hand")).toBe(parseHand(betaScoreHand).join(","));
    expect(params.get("indicators")).toBe(parseHand(betaScoreIndicator).join(","));
  });
});
