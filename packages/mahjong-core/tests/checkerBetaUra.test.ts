import { calculateHandScore } from "../src/handScore";

import { describe, expect, it } from "vitest";
import { analyzeCheckerBeta, emptyCheckerBetaInput, uraDoraDistribution } from "../src/checkerBeta";
import { emptyCounts, parseHand, tileIndex } from "../src/tiles";

const input = (hand: string) => ({ ...emptyCheckerBetaInput(), hand: parseHand(hand), estimateUra: true,
  redFives: { hand: emptyCounts(), visible: emptyCounts(), river: emptyCounts(), indicators: emptyCounts() } });

describe("checker beta ura and dama", () => {
  it("counts two and three ura from one indicator, and adds multiple indicators without replacement", () => {
    const hand = parseHand("22m333p123s789s東東東");
    const known = Array<number>(34).fill(4);
    for (const tile of ["1m", "2p", "9p"]) known[tileIndex(tile)]!--;
    expect(uraDoraDistribution(hand, known, 1)).toEqual([0,2,3].map(han => ({ han, probability: 1/3 })));
    expect(uraDoraDistribution(hand, known, 2)).toEqual([2,3,5].map(han => ({ han, probability: 1/3 })));
    expect(uraDoraDistribution(hand, known, 4)).toEqual([]);
  });
  it("uses exactly the available indicator copies when the winning tile is known", () => {
    const data = input("123m123p123s東東東5m");
    const wait = analyzeCheckerBeta(data)[0]!.waits.find(w => w.tile === "5m")!;
    const winning = parseHand("12355m123p123s東東東");
    for (const result of wait.ura!) {
      const count = Array.from({length:34}, (_, i) => i).filter(i => {
        // This fixture only has man-zu duplicates and a triplet of East.
        const next = i < 27 ? Math.floor(i / 9) * 9 + (i + 1) % 9 : i <= 30 ? 27 + (i - 26) % 4 : 31 + (i - 30) % 3;
        return winning[next] === result.han;
      }).reduce((sum, i) => sum + 4 - winning[i]!, 0);
      expect(result.probability).toBeCloseTo(count / 122);
    }
    expect(wait.ura!.reduce((sum, row) => sum + row.probability, 0)).toBeCloseTo(1);
    expect(wait.tsumo.riichiAverage!).toBeGreaterThanOrEqual(wait.tsumo.riichi.score.totalPoints);
  });
  it("offers dama values on the same tenpai and weights them by effective first draws", () => {
    const data = input("345688m1234p3456s");
    const next = analyzeCheckerBeta(data).find(c => c.discard === "1p")!.oneShanten!;
    const valid = next.draws.filter(d => d.noRed?.damaAveragePoints != null);
    expect(valid.length).toBeGreaterThan(0);
    expect(next.noRedDamaAverage).toBeCloseTo(valid.reduce((sum, d) => sum + d.remaining * d.noRed!.damaAveragePoints!, 0) / next.noRedDamaSamples);
    expect(next.noRedAverage!).toBeGreaterThan(next.noRedDamaAverage!);
    expect(valid.some(d => d.noRed!.waits.some(w => w.variants.some(v => v.ura!.some(x => x.han >= 2))))).toBe(true);
  });
  it("does not turn yakuman into larger yakuman through ura", () => {
    const candidate = analyzeCheckerBeta(input("19m19p19s東南西北白發中"))[0]!;
    for (const wait of candidate.waits) expect(wait.tsumo.riichiAverage).toBe(wait.tsumo.riichi.score.totalPoints);
  });
});


it("uses the exact ura2 and ura3 probabilities and averages scored points, not han", () => {
  const data = input("111234m2345p678s");
  data.indicators = parseHand("北");
  const candidate = analyzeCheckerBeta(data)[0]!;
  const wait = candidate.waits.find(w => w.tile === "2p")!;
  const winning = parseHand("111234m22345p678s");
  expect(wait.ron.dama).toBeNull();
  expect(wait.tsumo.dama).not.toBeNull();
  expect(wait.ura?.find(x => x.han === 2)?.probability).toBeCloseTo(4 / 121);
  expect(wait.ura?.find(x => x.han === 3)?.probability).toBeCloseTo(4 / 121);
  const score = (dora: number) => calculateHandScore({counts: winning, winningTile: "2p", isDealer: false, winMethod: "tsumo", riichi: true, roundWind: "東", seatWind: "南", dora}).score.totalPoints;
  expect(wait.tsumo.riichiAverage).toBeCloseTo(wait.ura!.reduce((sum, row) => sum + row.probability * score(row.han), 0));
});
