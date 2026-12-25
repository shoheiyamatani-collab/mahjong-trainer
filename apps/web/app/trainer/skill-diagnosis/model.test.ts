import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { analyzeCheckerBeta, emptyCheckerBetaInput, emptyCounts, analyzeDiscards, parseHand, parseBeginnerIishantenHand, parseBeginnerIishantenTile, countsToTiles, SEVEN_SHAPE_PATTERNS, findSevenShapeWaits, findChinitsuWaits13, parseChinitsuHand, calculateHandScore } from "@mahjong-trainer/mahjong-core";
import sourceValues from "../highest-score/questionBank.json";
import sourceScores from "../scoreQuestionAdditions.json";
import sourceEfficiency from "../../../../../packages/mahjong-core/src/beginnerIishantenBank.json";
import { answerIsCorrect, categories, createDiagnosisSession, diagnosisBank, diagnosisResults } from "./model";
import { DIAGNOSIS_CATEGORIES, DIAGNOSIS_DIFFICULTIES } from "./types";

const fmt=(n:number)=>n.toLocaleString("ja-JP");

describe("skill diagnosis",()=>{
  it("has 1200 unique verified prompts, 100 in every category/tier",()=>{
    expect(diagnosisBank).toHaveLength(1200);
    expect(createHash("sha256").update(JSON.stringify(diagnosisBank.slice(0,144))).digest("hex")).toBe("aa61c9c4e76034edac779ea15a4a782648f77e836a83630e6248693504a783db");
    expect(new Set(diagnosisBank.map(q=>q.id)).size).toBe(1200);
    for(const category of DIAGNOSIS_CATEGORIES) for(const difficulty of DIAGNOSIS_DIFFICULTIES){
      expect(diagnosisBank.filter(q=>q.category===category&&q.difficulty===difficulty)).toHaveLength(100);
    }
    for(const q of diagnosisBank){
      expect(new Set(q.choices).size).toBe(q.choices.length);
      expect(q.correct.every(c=>q.choices.includes(c)),q.id).toBe(true);
      expect(q.correct.length).toBeGreaterThan(0);
      if(!q.multi) expect(q.correct).toHaveLength(1);
    }
  });
  it("rejects suit-only duplicate shapes in speed, value, and waits; keeps score role/method balanced",()=>{
    const permutations=["mps","msp","pms","psm","smp","spm"];
    const shape=(hand:string[])=>permutations.map(p=>hand.map(t=>/^[1-9][mps]$/.test(t)?t[0]+p["mps".indexOf(t[1]!)]:t).sort().join("|")).sort()[0];
    for(const category of ["efficiency","value","waits"]){const rows=diagnosisBank.filter(q=>q.category===category);expect(new Set(rows.map(q=>shape(q.hand))).size).toBe(300);}
    const scores=diagnosisBank.filter(q=>q.category==="scoring");
    const scoreKey=(q:typeof scores[number])=>permutations.map(p=>{const tile=(t:string)=>/^[1-9][mps]$/.test(t)?t[0]+p["mps".indexOf(t[1]!)]:t;return [q.hand.map(tile).sort().join(),tile(q.winningTile!),q.melds?.map(m=>m.kind+":"+m.tiles.map(tile).sort().join()).sort().join(),q.conditions.join()].join("|");}).sort()[0];
    expect(new Set(scores.map(scoreKey)).size).toBe(300);
    for(const difficulty of DIAGNOSIS_DIFFICULTIES)for(const role of ["親","子"])for(const method of ["ロン","ツモ"])expect(diagnosisBank.filter(q=>q.category==="scoring"&&q.difficulty===difficulty&&q.conditions.includes(role)&&q.conditions.includes(method))).toHaveLength(25);
  });
  it("independently recalculates every efficiency question against the verified source",()=>{
    for(const q of diagnosisBank.filter(q=>q.category==="efficiency")){
      const source=sourceEfficiency.find(s=>s.hand===q.sourceKey)!;
      const counts=parseBeginnerIishantenHand(source.hand);
      expect(q.hand).toEqual(countsToTiles(counts));
      expect(q.choices).toEqual(source.choices.map(parseBeginnerIishantenTile));
      const rows=analyzeDiscards(counts,{includeTenpaiDetails:false}).filter(r=>q.choices.includes(r.discard)).sort((a,b)=>b.ukeireTiles-a.ukeireTiles);
      expect(rows.map(r=>r.afterDiscardShanten)).toEqual([1,1,1]);
      expect(rows[0]!.ukeireTiles).toBeGreaterThan(rows[1]!.ukeireTiles);
      expect(q.correct).toEqual([rows[0]!.discard]);
    }
  });
  it("independently recalculates all 300 average-point conditions and candidates with beta engine",()=>{
    for(const q of diagnosisBank.filter(q=>q.category==="value")){
      const source=sourceValues.find(s=>s.notation+"/"+s.indicator===q.sourceKey)!;
      const hand=parseHand(source.notation),indicators=parseHand(source.indicator);
      expect(q.hand).toEqual(countsToTiles(hand));
      expect(q.indicator).toBe(source.indicator);
      const rows=analyzeCheckerBeta({...emptyCheckerBetaInput(),hand,indicators,estimateUra:true,redFives:{hand:emptyCounts(),visible:emptyCounts(),river:emptyCounts(),indicators:emptyCounts()}}).filter(r=>r.shanten===1&&!r.discardRed);
      expect(q.choices).toEqual(source.choices.map(c=>c.tile));
      const scores=source.choices.map(c=>{
        const row=rows.find(r=>r.discard===c.tile)!;
        expect(Math.round(row.oneShanten!.withRedAverage!)).toBe(c.average);
        expect(row.ukeireCount).toBe(c.ukeire);
        return {tile:c.tile,score:c.average};
      }).sort((a,b)=>b.score-a.score);
      expect(scores[0]!.score).toBeGreaterThan(scores[1]!.score);
      expect(q.correct).toEqual([scores[0]!.tile]);
    }
  },300_000);
  it("recalculates all 300 waits",()=>{
    for(const q of diagnosisBank.filter(q=>q.category==="waits")){
      const suit=q.hand[0]!.slice(-1);
      const wait=q.source==="seven-shape"?findSevenShapeWaits(SEVEN_SHAPE_PATTERNS.find(s=>String(s.id)===q.sourceKey)!.tiles):findChinitsuWaits13(parseChinitsuHand(q.sourceKey,13));
      expect(q.correct).toEqual(wait.map(n=>n+suit));
      expect(q.choices).toHaveLength(9);
    }
  });
  it("independently recalculates all 300 scoring payments with both roles/methods",()=>{
    for(const q of diagnosisBank.filter(q=>q.category==="scoring")){
      const bank=q.source==="score-hard"?sourceScores.hard:sourceScores.beginner;
      const source=bank.find(s=>s.id===q.sourceKey)!;
      const score=calculateHandScore({counts:parseHand(source.tiles.join(" ")),melds:(source.melds??[]) as Parameters<typeof calculateHandScore>[0]["melds"],winningTile:source.winningTile,isDealer:source.isDealer,winMethod:source.winMethod as "ron"|"tsumo",roundWind:source.roundWind,seatWind:source.seatWind,riichi:source.riichi,dora:source.dora}).score;
      const p=score.payments.map(x=>x.points);
      expect(p).toEqual(source.oracle.payments);
      const label=source.winMethod==="ron"?fmt(p[0]!)+"点":source.isDealer?fmt(p[0]!)+"オール":"子"+fmt(p[0]!)+" / 親"+fmt(p[1]!);
      expect(q.correct).toEqual([label]);
      expect(q.winningTile).toBe(source.winningTile);
      expect(q.choices).toHaveLength(4);
      expect(q.explanation).toContain(label);
    }
  });
  it("samples 24 unique questions in balanced progressively harder blocks without correct-position bias",()=>{
    const hist=[0,0,0];
    for(let seed=0;seed<100;seed++){
      const q=createDiagnosisSession(seed);
      expect(q).toHaveLength(24);
      expect(new Set(q.map(x=>x.id)).size).toBe(24);
      for(const c of DIAGNOSIS_CATEGORIES)for(const [i,d] of DIAGNOSIS_DIFFICULTIES.entries()) expect(q.slice(i*8,i*8+8).filter(x=>x.category===c&&x.difficulty===d)).toHaveLength(2);
      expect(q.filter(x=>x.source==="seven-shape")).toHaveLength(1);
      const scores=q.filter(x=>x.category==="scoring");
      expect(scores.filter(x=>x.conditions.includes("親"))).toHaveLength(3);
      expect(scores.filter(x=>x.conditions.includes("ロン"))).toHaveLength(3);
      for(const x of q.filter(x=>x.category==="efficiency"||x.category==="value")) hist[x.choices.indexOf(x.correct[0]!)]++;
    }
    expect(Math.min(...hist)).toBeGreaterThan(300);
    expect(createDiagnosisSession(1)).toEqual(createDiagnosisSession(1));
    expect(createDiagnosisSession(1)).not.toEqual(createDiagnosisSession(2));
    for(let seed=0;seed<100;seed++){const first=createDiagnosisSession(seed),second=createDiagnosisSession(seed+1,first.map(q=>q.id));expect(second.some(q=>first.some(x=>x.id===q.id))).toBe(false);expect(second).toEqual(createDiagnosisSession(seed+1,first.map(q=>q.id)));}
  });
  it("grades exact sets, rejects partials/duplicates/skip and computes scores per axis",()=>{
    const q=createDiagnosisSession(42),wait=q.find(x=>x.multi&&x.correct.length>1)!;
    expect(answerIsCorrect(wait,[...wait.correct].reverse())).toBe(true);
    expect(answerIsCorrect(wait,wait.correct.slice(1))).toBe(false);
    expect(answerIsCorrect(wait,[wait.correct[0]!,...wait.correct])).toBe(false);
    expect(answerIsCorrect(wait,[])).toBe(false);
    expect(diagnosisResults(q,[]).complete).toBe(false);
    const all=diagnosisResults(q,q.map(x=>({questionId:x.id,selected:x.correct})));
    expect(all.complete).toBe(true);expect(all.correct).toBe(24);expect(all.percentage).toBe(100);
    const mixed=diagnosisResults(q,q.map(x=>({questionId:x.id,selected:x.category==="efficiency"||x.category==="waits"?x.correct:[]})));
    expect(mixed.complete).toBe(true);expect(mixed.correct).toBe(12);expect(mixed.percentage).toBe(50);
    expect(mixed.breakdown.map(r=>r.correct)).toEqual([6,0,6,0]);
    expect(mixed.breakdown.every(r=>r.total===6)).toBe(true);
    expect(Object.values(categories).every(c=>c.links.length>0)).toBe(true);
    const timed=diagnosisResults(q,q.map(x=>({questionId:x.id,selected:x.correct,elapsedMs:x.category==="value"?4000:2000})));
    expect(timed.correct).toBe(24);expect(timed.elapsedMs).toBe(60000);expect(timed.averageMs).toBe(2500);expect(timed.breakdown.find(x=>x.category==="value")?.averageMs).toBe(4000);
    expect(timed.details.some(x=>x.elapsedMs===4000)).toBe(true);
  });
});
