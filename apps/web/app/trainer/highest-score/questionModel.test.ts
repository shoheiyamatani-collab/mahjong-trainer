import { describe, expect, it } from "vitest";
import { analyzeCheckerBeta, emptyCheckerBetaInput, emptyCounts, parseHand } from "@mahjong-trainer/mahjong-core";
import { goodShapePercent } from "../../analysis/mahjong-tool/beta/candidateRanks";
import { bestAverage, checkerLink, questionAt, scoreQuestions } from "./questionModel";

describe("最高打点何切る", () => {
  it("uses three distinct same-minimum-shanten options with unambiguous global maximum in every problem", () => {
    expect(scoreQuestions.length).toBe(300);
    const shapeKeys = new Set<string>();
    for (const q of scoreQuestions) {
      expect(q.choices).toHaveLength(3);
      expect(new Set(q.choices.map(c=>c.tile)).size).toBe(3);
      const hand = parseHand(q.notation), indicators = parseHand(q.indicator);
      expect(hand.reduce((total,n)=>total+n,0)).toBe(14);
      const shapeKey = [...[hand.slice(0,9).join(""), hand.slice(9,18).join(""), hand.slice(18,27).join("")].sort(),hand.slice(27).join("")].join("|");
      expect(shapeKeys.has(shapeKey),q.notation).toBe(false);
      shapeKeys.add(shapeKey);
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
  it("rejects mixed shanten and shuffles correct positions without a repeating pattern",()=>{
    const q=questionAt(0);
    expect(()=>bestAverage([{...q.choices[0]!,shanten:2},...q.choices.slice(1)])).toThrow();
    const positions = scoreQuestions.map((original,i)=> {const q=questionAt(i);expect(q.notation).toBe(original.notation);expect(questionAt(i)).toEqual(q);return q.choices.findIndex(c=>c.average===bestAverage(q.choices));});
    expect(new Set(positions).size).toBe(3);
    for (const position of [0,1,2]) expect(positions.filter(p=>p===position).length).toBeGreaterThanOrEqual(Math.floor(scoreQuestions.length * 0.2));
    expect(positions.some((p,i)=> i>=3 && p!==positions[i-3])).toBe(true);
    expect(questionAt(0).hand).toHaveLength(14);
    expect(questionAt(scoreQuestions.length).notation).toBe(questionAt(0).notation);
  });
});
