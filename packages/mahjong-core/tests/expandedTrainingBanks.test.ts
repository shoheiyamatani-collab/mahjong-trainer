import { describe, expect, it } from "vitest";
import {
  analyzeDiscards, beginnerIishantenProblems,
  buildUkeireMaxQuestion, chinitsuHandKey, evaluateDifficultUkeireQuestion,
  EXTENDED_SEVEN_SHAPE_PATTERNS,
  getSevenShapePatterns, HARD_UKEIRE_QUESTION_CONFIG, isObviousIsolatedTile,
  normalShanten, parseBeginnerIishantenHand, parseBeginnerIishantenTile, parseChinitsuHand,
  parseHand, SEVEN_SHAPE_PATTERNS, sortedHandText, tileIndex, tileName,
  validateSevenShapePattern, type Counts34,
} from "../src";
import { beginnerIishantenTrainingProblems, generateVettedChinitsuQuestion, generateVettedUkeireMaxQuestion } from "../src/trainingBanks";
import ukeireBank from "../src/ukeireTrainingBank.json";
import beginnerBank from "../src/beginnerIishantenBank.json";
import chinitsuBank from "../src/chinitsuTrainingBank.json";

function shapeKey(counts:Counts34){
 return [...Array.from({length:3},(_,i)=>{const block=counts.slice(i*9,i*9+9);const compact=block.join("").replace(/^0+|0+$/g,"");return [compact,[...compact].reverse().join("")].sort()[0]}).sort(),counts.slice(27).sort().join("")].join("|");
}
function rankClassKey(counts:number[]){
 const compact=counts.join("").replace(/^0+|0+$/g,"");return [compact,[...compact].reverse().join("")].sort()[0]!;
}
// Independent direct meld+pair decomposition, without invoking the shanten or wait engine.
function canWin(counts:number[],melds:number,sevenPairs=false):boolean {
 if(sevenPairs&&counts.filter(c=>c===2).length===7)return true;
 const removeAllMelds=(c:number[],n:number):boolean=>{
  if(n===0)return c.every(v=>v===0);
  const i=c.findIndex(v=>v>0);if(i<0)return false;
  if(c[i]!>=3){c[i]!-=3;const ok=removeAllMelds(c,n-1);c[i]!+=3;if(ok)return true;}
  if(i<=6&&c[i+1]!>0&&c[i+2]!>0){c[i]!--;c[i+1]!--;c[i+2]!--;const ok=removeAllMelds(c,n-1);c[i]!++;c[i+1]!++;c[i+2]!++;if(ok)return true;}
  return false;
 };
 for(let i=0;i<9;i++) if(counts[i]!>=2){const c=counts.slice();c[i]!-=2;if(removeAllMelds(c,melds))return true;}
 return false;
}
function exactWaits(counts:number[],melds:number,sevenPairs=false){
 return Array.from({length:9},(_,i)=>i).filter(i=>{if(counts[i]===4)return false;const c=counts.slice();c[i]!++;return canWin(c,melds,sevenPairs);}).map(i=>i+1);
}
describe("expanded efficiency and wait training banks", () => {
 it("keeps 1000 hard ukeire questions unique and correctly graded",()=>{
   expect(ukeireBank).toHaveLength(1000);
   const keys = new Set<string>();
   const prior: string[]=[];
   for(const entry of ukeireBank){
    const counts=parseHand(entry.hand), key=shapeKey(counts);expect(keys.has(key),entry.hand).toBe(false);keys.add(key);
    expect(normalShanten(counts),entry.hand).toBe(1);
    const q=buildUkeireMaxQuestion(counts)!;
    const ev=evaluateDifficultUkeireQuestion(q,HARD_UKEIRE_QUESTION_CONFIG);
    expect(ev.accepted,entry.hand+" "+ev.rejectReasons.join(",")).toBe(true);
    const max=Math.max(...q.results.map(r=>r.ukeireTiles));
    const allBest=q.results.filter(r=>r.ukeireTiles===max).map(r=>r.discard).sort();
    expect(allBest,entry.hand).toEqual(entry.best.slice().sort());
    expect(q.bestDiscards.slice().sort(),entry.hand).toEqual(allBest);
    expect(q.bestUkeireTiles,entry.hand).toBe(entry.tiles);
    expect(q.bestUkeireTypes,entry.hand).toBe(entry.types);
    expect(q.bestDiscards.every(tile=>!isObviousIsolatedTile(tile,counts)),entry.hand).toBe(true);
    for(const row of q.results){
      const after=counts.slice();after[tileIndex(row.discard)]!--;
      const exact=Array.from({length:34},(_,i)=>i).filter(i=>{
        if(counts[i]===4)return false;
        const drawn=after.slice();drawn[i]!++;return normalShanten(drawn)===0;
      });
      expect(exact.map(tileName),entry.hand).toEqual(row.ukeire);
      expect(exact.reduce((s,i)=>s+4-counts[i]!,0),entry.hand).toBe(row.ukeireTiles);
    }
    prior.push(sortedHandText(counts));
   }
   const remaining=prior.pop()!;
   expect(sortedHandText(generateVettedUkeireMaxQuestion(()=>0,prior).counts)).toBe(remaining);
 },600_000);

 it("keeps the seven original lessons and verifies all new beginner choices and explanations",()=>{
   expect(beginnerIishantenTrainingProblems).toHaveLength(1000);
   expect(beginnerIishantenTrainingProblems.slice(0,7)).toEqual(beginnerIishantenProblems);
   expect(new Set(beginnerIishantenTrainingProblems.map(p=>p.id)).size).toBe(1000);
   const shapes=new Set(beginnerIishantenProblems.map(p=>shapeKey(parseBeginnerIishantenHand(p.hand))));
   const hardShapes=new Set(ukeireBank.map(p=>shapeKey(parseHand(p.hand))));
   const positions=[0,0,0];
   for (const entry of beginnerBank) {
     const counts=parseBeginnerIishantenHand(entry.hand), key=shapeKey(counts);expect(shapes.has(key),entry.hand).toBe(false);expect(hardShapes.has(key),entry.hand).toBe(false);shapes.add(key);
     expect(normalShanten(counts),entry.hand).toBe(1);
     const analysis=analyzeDiscards(counts,{includeTenpaiDetails:false});
     const best=analysis.filter(r=>r.afterDiscardShanten===1).sort((a,b)=>b.ukeireTiles-a.ukeireTiles);
     const answer=parseBeginnerIishantenTile(entry.answer);
     expect(best[0]!.discard,entry.hand).toBe(answer);
     expect(best[0]!.ukeireTiles,entry.hand).toBe(entry.expectedUkeire);
     expect(best[0]!.ukeireTiles-best[1]!.ukeireTiles,entry.hand).toBeGreaterThanOrEqual(3);
     expect(isObviousIsolatedTile(answer,counts),entry.hand).toBe(false);
     expect(tileIndex(answer),entry.hand).toBeLessThan(27);
     expect(new Set(entry.choices).size, entry.hand).toBe(3);
     positions[entry.choices.indexOf(entry.answer)]!++;
     for(const m of entry.metrics){
        const row=analysis.find(r=>r.discard===parseBeginnerIishantenTile(m.discard))!;
        expect(row.afterDiscardShanten,entry.hand).toBe(1);
        expect(row.ukeireTypes).toBe(m.types);
        expect(row.ukeireTiles).toBe(m.tiles);
        expect(row.ukeire).toEqual(m.ukeire.map(parseBeginnerIishantenTile));
        // Independently enumerate 34 possible next draws; sum remaining copies from original hand.
        const after=counts.slice();after[tileIndex(row.discard)]!--;
        const exact=Array.from({length:34},(_,i)=>i).filter(i=>{
          if(counts[i]===4)return false;
          const drawn=after.slice();drawn[i]!++;return normalShanten(drawn)===0;
        });
        expect(exact.map(tileName),entry.hand).toEqual(row.ukeire);
        expect(exact.reduce((s,i)=>s+4-counts[i]!,0),entry.hand).toBe(row.ukeireTiles);
     }
   }
   expect(Math.max(...positions)-Math.min(...positions)).toBeLessThanOrEqual(1);
 },600_000);

 it("verifies all 1000 chinitsu waits with independent decomposition and never repeats a suit clone",()=>{
   expect(chinitsuBank).toHaveLength(1000);
   const keys=new Set<string>();
   const history:string[]=[];
   const distribution=Array(9).fill(0);
   for(const entry of chinitsuBank){
      const counts=parseChinitsuHand(entry.hand,13), key=rankClassKey(counts);
      expect(keys.has(key),entry.hand).toBe(false);keys.add(key);
      expect(exactWaits(counts,4,true),entry.hand).toEqual(entry.waits);
      distribution[entry.waits.length-1]!++;
      const q=generateVettedChinitsuQuestion(()=>0,"m",history);const hand=chinitsuHandKey(q.counts);
      expect(history.includes(hand)).toBe(false);history.push(hand);
      expect(q.waits).toEqual(exactWaits(q.counts,4,true));
      for(const wait of q.waits)expect(q.remainingTiles[wait]).toBe(4-q.counts[wait-1]!);
   }
   expect(distribution).toEqual([140,180,260,220,120,54,20,5,1]);
 },60_000);

 it("preserves the 19-pattern course and covers all 47 multi-wait classes exhaustively",()=>{
   expect(getSevenShapePatterns("all")).toEqual(SEVEN_SHAPE_PATTERNS);
   expect(getSevenShapePatterns("basic")).toHaveLength(16);
   expect(EXTENDED_SEVEN_SHAPE_PATTERNS.slice(0,19)).toEqual(SEVEN_SHAPE_PATTERNS);
   const keys=new Set<string>();
   for(const p of EXTENDED_SEVEN_SHAPE_PATTERNS){
     const counts=Array.from({length:9},(_,i)=>p.tiles.filter(t=>t===i+1).length),key=rankClassKey(counts);
     expect(keys.has(key)).toBe(false);keys.add(key);
     expect(p.waits.length).toBeGreaterThanOrEqual(3);
     expect(exactWaits(counts,2)).toEqual(p.waits);
     expect(()=>validateSevenShapePattern(p)).not.toThrow();
     if(p.id>19)for(const rank of p.waits)expect(p.explanation).toContain(rank+"を加えると");
   }
   const exhaustive=new Set<string>();let handCount=0;
   const counts=Array(9).fill(0);
   function enumerate(index:number,left:number){
     if(index===9){if(left!==0)return;const waits=exactWaits(counts,2);if(waits.length>=3){exhaustive.add(rankClassKey(counts));handCount++;}return;}
     for(let c=0;c<=Math.min(4,left);c++){counts[index]=c;enumerate(index+1,left-c);}
   }
   enumerate(0,7);
   expect(handCount).toBe(323);
   expect(exhaustive.size).toBe(47);
   expect(keys).toEqual(exhaustive);
 },60_000);
});
