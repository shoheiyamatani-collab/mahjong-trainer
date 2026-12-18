import { describe, expect, it } from "vitest";
import { analyzeCheckerBeta, emptyCheckerBetaInput, fixedWaitProbability, parseRedHand } from "../src/checkerBeta";
import { emptyCounts, parseHand, tileIndex } from "../src/tiles";

function input(hand: string) { return { ...emptyCheckerBetaInput(), hand: parseHand(hand) }; }

describe("checker beta", () => {
  it("uses exact draws without replacement", () => {
    expect(fixedWaitProbability(10, 2, 2)).toBeCloseTo(1 - 8 / 10 * 7 / 9);
    expect(fixedWaitProbability(10, 0, 5)).toBe(0);
    expect(fixedWaitProbability(10, 2, 9)).toBe(1);
    expect(fixedWaitProbability(10, 2, 0)).toBe(0);
    expect(() => fixedWaitProbability(2, 3, 1)).toThrow();
  });
  it("scores all waits, counts visible tiles and applies furiten to every ron only", () => {
    const data = input("123456m789p23s55p");
    data.visible = parseHand("11s"); data.river = parseHand("1s"); data.indicators = parseHand("4p");
    const [candidate] = analyzeCheckerBeta(data);
    expect(candidate!.shanten).toBe(0);
    expect(candidate!.waits.map(w => [w.tile, w.remaining])).toEqual([["1s", 1], ["4s", 4]]);
    expect(candidate!.waits.every(w => w.furiten)).toBe(true);
    expect(candidate!.waits[0]!.tsumo.riichi.score.totalPoints).toBeGreaterThan(0);
    expect(candidate!.metric!.winProbability).toBeCloseTo(fixedWaitProbability(119, 5, 6));
  });
  it("distinguishes no-yaku ron, tsumo and dealer payments", () => {
    const data = input("123456m789p23s東東");
    data.seatWind = "東"; data.roundWind = "南";
    const [candidate] = analyzeCheckerBeta(data);
    expect(candidate!.waits[0]!.ron.dama).toBeNull();
    expect(candidate!.waits[0]!.tsumo.dama).not.toBeNull();
    expect(candidate!.waits[0]!.tsumo.riichi.score.payments[0]!.label).toBe("子全員");
  });
  it("supports special hands and rejects impossible known counts", () => {
    expect(analyzeCheckerBeta(input("1122m3344p5566s東"))[0]!.waits.map(w => w.tile)).toEqual(["東"]);
    expect(analyzeCheckerBeta(input("19m19p19s東南西北白發中"))[0]!.waits).toHaveLength(13);
    const invalid = input("123456m789p23s55p"); invalid.visible[tileIndex("5p")] = 3;
    expect(() => analyzeCheckerBeta(invalid)).toThrow();
  });
  it("is deterministic for a one-shanten draw horizon", () => {
    const data = input("123456m23455p67s東"); data.draws = 2;
    const first = analyzeCheckerBeta(data);
    expect(first.some(c => c.shanten === 1 && c.metric?.horizon === 2)).toBe(true);
    expect(analyzeCheckerBeta(data)).toEqual(first);
    expect(first.every(c => !c.metric || c.metric.winProbability >= 0 && c.metric.winProbability <= 1)).toBe(true);
  });
  it("enumerates each effective draw and weights the resulting tenpai by first-draw copies", () => {
    const data = input("345688m1234p3456s");
    data.visible = parseHand("22m");
    const candidate = analyzeCheckerBeta(data).find(c => c.discard === "1p")!;
    expect(candidate.shanten).toBe(1);
    const next = candidate.oneShanten!;
    expect(next.draws.length).toBeGreaterThanOrEqual(15);
    expect(next.draws.map(d => ({ tile: d.tile, remaining: d.remaining }))).toEqual(candidate.ukeire);
    const effective = next.draws.filter(d => d.noRed?.averagePoints != null);
    expect(next.noRedSamples).toBe(effective.reduce((n, d) => n + d.remaining, 0));
    expect(next.noRedAverage).toBeCloseTo(effective.reduce((n, d) => n + d.remaining * d.noRed!.averagePoints!, 0) / next.noRedSamples);
    const draw = effective[0]!;
    const later = { ...data, hand: data.hand.slice(), river: data.river.slice() };
    later.hand[tileIndex("1p")]!--; later.river[tileIndex("1p")]!++;
    later.hand[tileIndex(draw.tile)]!++;
    const independent = analyzeCheckerBeta(later).find(c => c.discard === draw.noRed!.discard)!;
    expect(independent.shanten).toBe(0);
    expect(draw.noRed!.averagePoints).toBeCloseTo(independent.metric!.averageWinPoints!);
    expect(draw.noRed!.waitCount).toBe(Math.max(...analyzeCheckerBeta(later).filter(c => c.shanten === 0).map(c => c.ukeireCount)));
  });
  it("splits an effective five into ordinary and red draws without counting it twice", () => {
    const data = input("345688m1234p3456s");
    data.redFives = { hand: emptyCounts(), visible: emptyCounts(), river: emptyCounts(), indicators: emptyCounts() };
    const next = analyzeCheckerBeta(data).find(c => c.discard === "1p")!.oneShanten!;
    const draw = next.draws.find(d => d.withRed?.length === 2)!;
    expect(draw).toBeDefined();
    expect(draw.withRed!.map(v => [v.red, v.remaining])).toEqual([[false, draw.remaining - 1], [true, 1]]);
    const withRed = next.draws.flatMap(d => d.withRed!).filter(v => v.tenpai?.averagePoints != null);
    const waits = withRed.flatMap(v => v.tenpai!.waits);
    expect(waits.some(w => w.variants.length === 2 && w.variants[1]!.red)).toBe(true);
    for (const wait of waits) {
      expect(wait.variants.reduce((n, v) => n + v.remaining, 0)).toBe(wait.remaining);
      expect(wait.variants.reduce((n, v) => n + v.remaining * v.points, 0) / wait.remaining).toBeCloseTo(wait.averagePoints);
    }
    expect(next.withRedSamples).toBe(withRed.reduce((n, d) => n + d.remaining, 0));
    expect(next.withRedAverage).toBeCloseTo(withRed.reduce((n, d) => n + d.remaining * d.tenpai!.averagePoints!, 0) / next.withRedSamples);
    expect(analyzeCheckerBeta({ ...data, draws: 0 }).find(c => c.discard === "1p")!.oneShanten).toEqual(next);
  });
  it("shows different leaders for width and winning value", () => {
    const data = input("23444567m345p123s"); data.indicators = parseHand("4p");
    const tenpai = analyzeCheckerBeta(data).filter(c => c.shanten === 0);
    const widest = [...tenpai].sort((a, b) => b.ukeireCount - a.ukeireCount)[0]!;
    const highest = [...tenpai].sort((a, b) => b.metric!.averageWinPoints! - a.metric!.averageWinPoints!)[0]!;
    expect([widest.discard, widest.ukeireCount]).toEqual(["2m", 13]);
    expect(highest.discard).toBe("1s");
  });
  it("scores different waits differently when a dora is involved", () => {
    const data = input("12334567m234p55s"); data.indicators = parseHand("1m");
    const waits = analyzeCheckerBeta(data)[0]!.waits;
    expect(waits.map(w => w.tile)).toEqual(["2m", "5m", "8m"]);
    expect(new Set(waits.map(w => w.tsumo.riichi.score.totalPoints)).size).toBeGreaterThan(1);
  });
  it("weights normal and red winning fives without adding a fifth tile", () => {
    const data = input("12346m234p567s東東");
    data.redFives = { hand: emptyCounts(), visible: emptyCounts(), river: emptyCounts(), indicators: emptyCounts() };
    const candidate = analyzeCheckerBeta(data)[0]!;
    const wait = candidate.waits.find(w => w.tile === "5m")!;
    expect(wait.remaining).toBe(4);
    expect(wait.redComparison!.map(v => [v.red, v.remaining])).toEqual([[false, 3], [true, 1]]);
    const [normal, red] = wait.redComparison!;
    expect(red!.tsumo.riichi.score.totalPoints).toBeGreaterThan(normal!.tsumo.riichi.score.totalPoints);
    expect(candidate.redAverages!.withRed.tsumoRiichi).toBeCloseTo((normal!.tsumo.riichi.score.totalPoints * 3 + red!.tsumo.riichi.score.totalPoints) / 4);
    expect(candidate.redAverages!.noRed.tsumoRiichi).toBe(candidate.metric!.averageWinPoints);
  });
  it("distinguishes discarding or retaining a red five and rejects extra reds", () => {
    const hand = parseRedHand("34445067m345p123s");
    const data = { ...input("34445567m345p123s"), hand: hand.counts,
      redFives: { hand: hand.red, visible: emptyCounts(), river: emptyCounts(), indicators: emptyCounts() } };
    const candidates = analyzeCheckerBeta(data).filter(c => c.discard === "5m");
    expect(candidates.map(c => c.discardRed)).toEqual([false, true]);
    const bad = { ...data, river: parseHand("5m"), redFives: { ...data.redFives, river: parseRedHand("0m").red } };
    expect(() => analyzeCheckerBeta(bad)).toThrow();
  });
  it("keeps equal scores equal when no red can win or be held", () => {
    const data = input("123456m789p23s東東");
    data.redFives = { hand: emptyCounts(), visible: emptyCounts(), river: emptyCounts(), indicators: emptyCounts() };
    const c = analyzeCheckerBeta(data)[0]!;
    expect(c.redAverages!.withRed).toEqual(c.redAverages!.noRed);
  });
  it("scores keeping a red five separately from discarding it", () => {
    const hand = parseRedHand("1235550m234p56s東東");
    const data = { ...input("1235555m234p56s東東"), hand: hand.counts,
      redFives: { hand: hand.red, visible: emptyCounts(), river: emptyCounts(), indicators: emptyCounts() } };
    const candidates = analyzeCheckerBeta(data).filter(c => c.discard === "5m");
    expect(candidates.map(c => c.shanten)).toEqual([0, 0]);
    expect(candidates[0]!.redAverages!.noRed).toEqual(candidates[1]!.redAverages!.noRed);
    expect(candidates[0]!.redAverages!.withRed.tsumoRiichi).toBeGreaterThan(candidates[1]!.redAverages!.withRed.tsumoRiichi!);
  });
});
