
import { describe, expect, it } from "vitest";
import { goodShapePercent, rankWithinShanten } from "./candidateRanks";

describe("candidate ranks", () => {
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
