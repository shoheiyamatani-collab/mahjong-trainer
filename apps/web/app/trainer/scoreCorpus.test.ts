import { describe, expect, it } from "vitest";
import { parseHand, TILE_NAMES, type Tile } from "@mahjong-trainer/mahjong-core";
import { BEGINNER_SCORE_QUESTIONS, BEGINNER_SCORE_LEGACY_QUESTIONS, HARD_SCORE_QUESTIONS, HARD_SCORE_LEGACY_QUESTIONS, scoreQuizResult, scoreQuizChoices, scoreQuizReadableAnswerLabel } from "./TrainerWorkspace";
import legacyOracle from "./legacyScoreOracle.json";
import { calculateScoreDoraIndicators } from "./scoreDoraIndicators";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { yakuQuizLegacyQuestions } from "../training/yaku-quiz/quizData";

type Question = (typeof BEGINNER_SCORE_QUESTIONS)[number];
const canonicalShape = (q: Question) => {
  const counts = parseHand(q.handText ?? q.tiles!.join(" "));
  const melds = q.melds?.map(m => ({kind: m.kind, tiles: m.tiles.map(t => TILE_NAMES.indexOf(t)).sort((a,b)=>a-b)})) ?? [];
  return JSON.stringify([
    [0,1,2].map(s => JSON.stringify([
      counts.slice(s*9,s*9+9), melds.filter(m=>Math.floor(m.tiles[0]!/9)===s).map(m=>[m.kind, m.tiles.map(i=>i%9)]).map(v=>JSON.stringify(v)).sort()
    ])).sort(),
    counts.slice(27), melds.filter(m=>m.tiles[0]!>=27).map(m=>[m.kind,m.tiles]).map(v=>JSON.stringify(v)).sort()
  ]);
};

describe("score question banks with independent MahjongRepository reference", () => {
  it.each([
    ["beginner", BEGINNER_SCORE_QUESTIONS, BEGINNER_SCORE_LEGACY_QUESTIONS, 16],
    ["hard", HARD_SCORE_QUESTIONS, HARD_SCORE_LEGACY_QUESTIONS, 500]
  ] as const)("%s preserves the legacy prefix and validates 1000 distinct questions", (_name, qs, legacy, count) => {
    expect(qs).toHaveLength(1000);
    expect(legacy).toHaveLength(count);
    expect(qs.slice(0,count)).toEqual(legacy);
    expect(createHash("sha256").update(JSON.stringify(legacy.map(({ title,lesson,explanation,...data }) => data))).digest("hex")).toBe(_name === "hard" ? "6d67688aafc83bf85e76b0dd94ee79a68baee1635b32851c03c2623be6a1a4c2" : "74688c0aab52edcccc43056e92d656bbebe6b172ac8330bc13a9f6fcb83df7f5");
    expect(new Set(qs.map(q=>q.id)).size).toBe(1000);
    const shapes = new Set(legacy.map(canonicalShape));
    const errors: string[]=[];
    const positions=[0,0,0,0];
    for (const [i,q] of qs.entries()) {
      if(i>=count) {
        const key=canonicalShape(q);
        if(shapes.has(key)) errors.push(q.id+": duplicate shape");
        shapes.add(key);
      }
      try {
        const actual=scoreQuizResult(q);
        if (q.oracle) {
          const dora=calculateScoreDoraIndicators({counts:parseHand(q.handText ?? q.tiles!.join(" ")), melds:q.melds ?? [], visible:q.oracle.indicators as Tile[], ura:[], riichi:q.riichi ?? false});
          if(dora.error || dora.totalDora!==(q.dora??0) || q.oracle.indicators.length !== dora.slotLimit) errors.push(q.id+": impossible dora indicators");
        }
        const expected=q.oracle ?? legacyOracle[q.id as keyof typeof legacyOracle];
        const han=q.expectedHan??("han" in expected?expected.han:undefined);
        const fu=q.expectedFu??("fu" in expected?expected.fu:undefined);
        if (actual.score.han!==han || actual.score.fu!==fu || actual.score.totalPoints!==expected.total || JSON.stringify(actual.score.payments.map(p=>p.points))!==JSON.stringify(expected.payments) ||
          JSON.stringify(actual.yaku.map(y=>[y.name,y.han]).map(v=>JSON.stringify(v)).sort())!==JSON.stringify(expected.yaku.map(v=>JSON.stringify(v)).sort()))
          errors.push(q.id+": "+JSON.stringify({actual:{han:actual.score.han,fu:actual.score.fu,total:actual.score.totalPoints,yaku:actual.yaku},expected}));
        const correct=scoreQuizReadableAnswerLabel(actual.score,q);
        const choices=scoreQuizChoices(correct,q);
        if(choices.length!==4 || new Set(choices).size!==4 || choices.filter(x=>x===correct).length!==1) errors.push(q.id+": invalid choices");
        positions[choices.indexOf(correct)]!++;
        if(i>=count&&_name==="hard"&&actual.score.fu!<40) errors.push(q.id+": not high-fu");
      } catch (error) { errors.push(q.id+": "+String(error)); }
    }
    expect(errors).toEqual([]);
    expect(Math.min(...positions)).toBeGreaterThan(200);
  });
});

// Explicit opt-in export for reproducible generation; ordinary tests do not write files.
it.skipIf(process.env.JONGFOLIO_EXPORT_SCORE_LEGACY !== "1")("exports the approved legacy prefix", () => {
  mkdirSync("work", {recursive:true});
  writeFileSync("work/training-score-legacy.json", JSON.stringify({beginner:BEGINNER_SCORE_LEGACY_QUESTIONS,hard:HARD_SCORE_LEGACY_QUESTIONS,yaku:yakuQuizLegacyQuestions}));
});
