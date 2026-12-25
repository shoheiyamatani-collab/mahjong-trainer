import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { analyzeCheckerBeta, emptyCheckerBetaInput, emptyCounts, parseHand } from "@mahjong-trainer/mahjong-core";
import { goodShapePercent } from "../../analysis/mahjong-tool/beta/candidateRanks";
import { bestAverage, checkerLink, questionAt, scoreQuestions } from "./questionModel";

describe("最高打点何切る", () => {
  it("uses three distinct same-minimum-shanten options with unambiguous global maximum in every problem", () => {
    expect(scoreQuestions.length).toBe(1000);
    // Freeze the original 300 questions, their order, metrics and IDs (indexes).
    expect(createHash("sha256").update(JSON.stringify(scoreQuestions.slice(0, 300))).digest("hex")).toBe("e14da7d5b6f5b5ebb528c96446ac4d0b94e7e55b7b8b010463853b8a31f16b6c");
    const shapeKeys = new Set<string>();
    for (const q of scoreQuestions) {
      expect(q.choices).toHaveLength(3);
      expect(new Set(q.choices.map(c=>c.tile)).size).toBe(3);
      const hand = parseHand(q.notation), indicators = parseHand(q.indicator);
      expect(hand.reduce((total,n)=>total+n,0)).toBe(14);
      expect(indicators.reduce((total,n)=>total+n,0)).toBe(1);
      expect(hand.every((n,i)=>n+(indicators[i]??0)<=([4,13,22].includes(i)?3:4)),q.notation).toBe(true);
      const shapeKey = [...[hand.slice(0,9).join(""), hand.slice(9,18).join(""), hand.slice(18,27).join("")].sort(),hand.slice(27).join("")].join("|");
      expect(shapeKeys.has(shapeKey),q.notation).toBe(false);
      shapeKeys.add(shapeKey);
      const rows = analyzeCheckerBeta({ ...emptyCheckerBetaInput(), hand, indicators, estimateUra:true, redFives:{ hand:emptyCounts(),visible:emptyCounts(),river:emptyCounts(),indicators:emptyCounts() } });
      expect(Math.min(...rows.map(c=>c.shanten)), q.notation).toBe(1);
      const averages = rows.filter(c=>c.shanten===1).map(c=>Math.round(c.oneShanten?.withRedAverage ?? 0)).sort((a,b)=>b-a);
      const maximum = averages[0]!;
      expect(maximum - averages[1]!, q.notation).toBeGreaterThanOrEqual(100);
      expect(bestAverage(q.choices), q.notation).toBe(maximum);
      expect(q.choices.filter(c=>c.average===maximum)).toHaveLength(1);
      for (const c of q.choices) {
        expect(c.ukeire, q.notation).toBeGreaterThanOrEqual(12);
        expect(c.shape, q.notation).toBeGreaterThanOrEqual(0);
        expect(c.shape, q.notation).toBeLessThanOrEqual(100);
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
  }, 300_000);
  it("keeps the expanded bank varied rather than requiring a single obvious discard", () => {
    expect(new Set(scoreQuestions.map(q=>q.indicator)).size).toBe(34);
    expect(scoreQuestions.filter(q=>parseHand(q.notation).slice(27).some(n=>n>0)).length).toBeGreaterThan(80);
    const hasSpeedTradeoff = scoreQuestions.filter(q=>{
      const leader = q.choices.find(c=>c.average===bestAverage(q.choices))!;
      return q.choices.some(c=>c.ukeire>leader.ukeire);
    });
    expect(hasSpeedTradeoff.length).toBeGreaterThan(500);
    expect(questionAt(999).notation).toBe(scoreQuestions[999]!.notation);
  });
  it("rejects mixed shanten and shuffles correct positions without a repeating pattern",()=>{
    const q=questionAt(0);
    expect(()=>bestAverage([{...q.choices[0]!,shanten:2},...q.choices.slice(1)])).toThrow();
    const positions = scoreQuestions.map((original,i)=> {const q=questionAt(i);expect(q.notation).toBe(original.notation);expect(questionAt(i)).toEqual(q);return q.choices.findIndex(c=>c.average===bestAverage(q.choices));});
    expect(new Set(positions).size).toBe(3);
    for (const position of [0,1,2]) expect(positions.filter(p=>p===position).length).toBeGreaterThanOrEqual(Math.floor(scoreQuestions.length * 0.25));
    expect(positions.some((p,i)=> i>=3 && p!==positions[i-3])).toBe(true);
    expect(questionAt(0).hand).toHaveLength(14);
    expect(questionAt(scoreQuestions.length).notation).toBe(questionAt(0).notation);
  });
});
