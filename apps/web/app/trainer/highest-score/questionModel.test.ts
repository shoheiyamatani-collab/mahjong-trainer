import { describe, expect, it } from "vitest";
import { analyzeCheckerBeta, emptyCheckerBetaInput, emptyCounts, parseHand } from "@mahjong-trainer/mahjong-core";
import { goodShapePercent } from "../../analysis/mahjong-tool/beta/candidateRanks";
import { bestAverage, checkerLink, questionAt, scoreQuestions } from "./questionModel";

describe("最高打点何切る", () => {
  it("uses three distinct same-minimum-shanten options with unambiguous global maximum in every problem", () => {
    expect(scoreQuestions.length).toBeGreaterThanOrEqual(20);
    for (const q of scoreQuestions) {
      expect(q.choices).toHaveLength(3);
      expect(new Set(q.choices.map(c=>c.tile)).size).toBe(3);
      const hand = parseHand(q.notation), indicators = parseHand(q.indicator);
      const rows = analyzeCheckerBeta({ ...emptyCheckerBetaInput(), hand, indicators, estimateUra:true, redFives:{ hand:emptyCounts(),visible:emptyCounts(),river:emptyCounts(),indicators:emptyCounts() } });
      expect(Math.min(...rows.map(c=>c.shanten)), q.notation).toBe(1);
      const maximum = Math.max(...rows.filter(c=>c.shanten===1).map(c=>Math.round(c.oneShanten?.withRedAverage ?? 0)));
      expect(bestAverage(q.choices), q.notation).toBe(maximum);
      expect(q.choices.filter(c=>c.average===maximum)).toHaveLength(1);
      for (const c of q.choices) {
        const row = rows.find(r=>r.discard===c.tile && !r.discardRed)!;
        expect(row.shanten, q.notation).toBe(1);
        expect(Math.round(row.oneShanten!.withRedAverage!)).toBe(c.average);
        expect(row.ukeireCount).toBe(c.ukeire);
        expect(row.ukeire.length).toBe(c.types);
        expect(goodShapePercent(row.oneShanten!.draws)).toBe(c.shape);
      }
      const url = new URL(checkerLink(q),"https://jongfolio.com");
      expect(url.searchParams.get("hand")).toBe(hand.join(","));
      expect(url.searchParams.get("indicators")).toBe(indicators.join(","));
      expect(url.searchParams.get("round")).toBe("東");
      expect(url.searchParams.get("seat")).toBe("南");
    }
  }, 120_000);
  it("rejects mixed shanten and rotates correct position",()=>{
    const q=questionAt(0);
    expect(()=>bestAverage([{...q.choices[0]!,shanten:2},...q.choices.slice(1)])).toThrow();
    const positions = new Set(scoreQuestions.map((_,i)=> {const q=questionAt(i);return q.choices.findIndex(c=>c.average===bestAverage(q.choices));}));
    expect(positions.size).toBe(3);
    expect(questionAt(0).hand).toHaveLength(14);
  });
});
