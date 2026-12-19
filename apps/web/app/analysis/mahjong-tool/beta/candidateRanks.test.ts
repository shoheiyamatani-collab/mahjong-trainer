
import { describe, expect, it } from "vitest";
import { goodShapePercent, rankWithinShanten, recommendedDiscards, sortByShantenRank } from "./candidateRanks";

describe("candidate ranks", () => {
  it("sorts each shanten separately, including zero, ties and unranked rows", () => {
    const a = { shanten: 1, ukeireCount: 20, value: 68 };
    const b = { shanten: 1, ukeireCount: 19, value: 80 };
    const c = { shanten: 1, ukeireCount: 24, value: 68 };
    const d = { shanten: 1, ukeireCount: 30, value: null };
    const e = { shanten: 2, ukeireCount: 80, value: 95 };
    const f = { shanten: 1, ukeireCount: 6, value: 0 };
    const candidates = [e,d,a,b,c,f];
    expect(sortByShantenRank(candidates, rankWithinShanten(candidates, x => x.value))).toEqual([b,c,a,f,d,e]);
    expect(candidates[0]).toBe(e);
  });
  it("restarts rankings by shanten and skips unavailable scores", () => {
    const a = { shanten: 1, value: 10 };
    const b = { shanten: 2, value: 100 };
    const c = { shanten: 1, value: 8 };
    const d = { shanten: 2, value: null };
    const e = { shanten: 2, value: 3 };
    const ranks = rankWithinShanten([a, b, c, d, e], x => x.value);
    expect([a,b,c,d,e].map(x => ranks.get(x)?.place)).toEqual([1,1,2,undefined,2]);
  });

  it("uses displayed precision for ties, preserves zero and skips positions after a tie", () => {
    const a = { shanten: 1, value: 4.9 };
    const b = { shanten: 1, value: 5.2 };
    const c = { shanten: 1, value: 0 };
    const ranks = rankWithinShanten([c,a,b], x => x.value);
    expect(ranks.get(a)).toEqual({ place: 1, tied: true, leader: true });
    expect(ranks.get(b)).toEqual(ranks.get(a));
    expect(ranks.get(c)?.place).toBe(3);
  });
});

describe("good shape rate", () => {
  const wait = (waitCount: number) => ({ waitCount, discard: "1m" as const, discardRed: false, averagePoints: null, damaAveragePoints: null, waits: [] });
  it("counts widest waits with at least five copies and weights by the effective draw count", () => {
    expect(goodShapePercent([{ remaining: 4, noRed: wait(5) }, { remaining: 1, noRed: wait(4) }, { remaining: 3, noRed: null }])).toBe(50);
    expect(goodShapePercent([{ remaining: 1, noRed: wait(1) }])).toBe(0);
    expect(goodShapePercent([])).toBeNull();
  });
});

describe("recommended discards", () => {
  it("keeps good-shape ties and never recommends a wider but worse shanten", () => {
    const a = { discard: "1m" as const, shanten: 1, ukeireCount: 12 };
    const b = { discard: "2m" as const, shanten: 1, ukeireCount: 12 };
    const c = { discard: "3m" as const, shanten: 2, ukeireCount: 27 };
    const d = { discard: "4m" as const, shanten: 1, ukeireCount: 10 };
    expect([...recommendedDiscards([d,c,a,b])]).toEqual([a,b]);
    expect(recommendedDiscards([{...a, discard: null}]).size).toBe(0);
    expect(recommendedDiscards([{...a, ukeireCount: 0}]).size).toBe(0);
  });
});

it("recommends only score and shape leaders among equal-width cuts", () => {
  const row = (discard: "1m" | "2m" | "3m", points: number, good: number) => ({
    discard, shanten: 1, ukeireCount: 4, points,
    oneShanten: { draws: [
      { tile: "1p" as const, remaining: good, noRed: { discard, discardRed: false, waits: [], waitCount: 5, averagePoints: points, damaAveragePoints: points } },
      { tile: "2p" as const, remaining: 4 - good, noRed: null }
    ], noRedAverage: points, withRedAverage: null, noRedSamples: good, withRedSamples: 0,
    noRedDamaAverage: points, withRedDamaAverage: null, noRedDamaSamples: good, withRedDamaSamples: 0 }
  });
  const score = row("1m", 7000, 1), shape = row("2m", 4000, 3), weaker = row("3m", 3500, 1);
  expect([...recommendedDiscards([score, shape, weaker], x => x.points)]).toEqual([score, shape]);
  const winner = {...shape, points: 7000};
  expect([...recommendedDiscards([score, winner, weaker], x => x.points)]).toEqual([winner]);
});
