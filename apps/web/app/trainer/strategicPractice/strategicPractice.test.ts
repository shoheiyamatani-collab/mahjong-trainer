import { describe, expect, it } from "vitest";
import { parseHand, tileIndex, type ComboInput, type ComboMetric, type Tile } from "@mahjong-trainer/mahjong-core";
import { originalCallQuestions, callQuestions } from "../call-or-pass/callQuestions";
import { compareCallQuestion, validateCallQuestion } from "../call-or-pass/callModel";
import { originalRiichiQuestions, riichiQuestions } from "../riichi-or-dama/riichiQuestions";
import { prepareRiichiQuestion, winds } from "../riichi-or-dama/riichiModel";
import { originalPushFoldSpecs, pushFoldSpecs } from "../push-or-fold/pushFoldQuestions";
import { makePushFoldQuestion, validatePushFoldAudit } from "../push-or-fold/pushFoldFactory";
import { preparePushFoldQuestion } from "../push-or-fold/pushFoldAnalysis";
import { generateComboQuestion, type ComboQuestion } from "../combo-theory/comboModel";

// A global permutation of the three suits does not count as a new training hand.
const canonical = (hand: string) => {
  const c=parseHand(hand);
  return [c.slice(0,9),c.slice(9,18),c.slice(18,27)].map(x=>x.join("")).sort().join(":")+":"+c.slice(27).join("");
};
function uniqueNewHands(base:readonly {hand:string}[], next:readonly {hand:string}[]){
  const seen = new Set(base.map(q=>canonical(q.hand)));
  for(const row of next.slice(base.length)){
    const key=canonical(row.hand);
    expect(seen.has(key)).toBe(false);
    seen.add(key);
  }
}
const display = (tile: Tile) => {
 const i=tileIndex(tile); return i>=27?tile:(i%9+1)+["萬","筒","索"][Math.floor(i/9)]!;
};
describe("new objective strategy drills",()=>{
 it("preserves original question order and rejects suit-swap-only new positions",()=>{
  expect(callQuestions.slice(0,30)).toEqual(originalCallQuestions);
  expect(riichiQuestions.slice(0,30)).toEqual(originalRiichiQuestions);
  expect(pushFoldSpecs.slice(0,60)).toEqual(originalPushFoldSpecs);
  uniqueNewHands(originalCallQuestions,callQuestions);
  uniqueNewHands(originalRiichiQuestions,riichiQuestions);
  uniqueNewHands(originalPushFoldSpecs,pushFoldSpecs);
 });
 it("checks all 90 added call decisions against live, legal ron after the displayed discard",()=>{
  for(const q of callQuestions.slice(30)){
   validateCallQuestion(q);
   const c=compareCallQuestion(q);
   expect(c.pass.shanten).toBe(1);
   expect(c.calls).toHaveLength(1);
   const {option,analysis:a}=c.calls[0]!;
   expect(a.shanten).toBe(0);
   expect(a.ukeireCount).toBeGreaterThan(0);
   const ron=a.values.some(v=>v.remaining>0&&v.ron!==null);
   expect(q.recommendedAction).toBe(ron?option.action:"pass");
   for(const row of a.values.filter(v=>v.remaining>0)){
    expect(q.explanation).toContain(display(row.tile)+"（最大"+row.remaining+"枚・"+(row.ron?row.ron.points+"点":"ロン不可")+"）");
   }
   expect(q.context).toContain("一般的な実戦期待値の最適解を問うものではありません");
   expect(q.title).toBe("鳴き後の通常ロン条件");
  }
 });
 it("checks all 90 added riichi decisions by declaration legality, live waits, target points and exact ranks",()=>{
  for(const q of riichiQuestions.slice(30)){
   const p=prepareRiichiQuestion(q),dm=p.branches[1]!,ri=p.branches[0]!;
   expect(p.furiten).toBe(false);
   const d=dm.waits.filter(w=>w.remaining>0),r=ri.waits.filter(w=>w.remaining>0);
   let shouldRiichi=false;
   if(q.category==="rules"){
    shouldRiichi=q.scores[winds.indexOf(q.seatWind)]!>=1000;
    expect(p.canRiichi).toBe(shouldRiichi);
   }else if(q.category==="conditions"){
    expect(q.targetRank).toBe(1);
    expect(q.seatWind).not.toBe("東");
    // Independent strict rank check: compare scores of all 4 seats directly,
    // including a tie as another player ahead of self.
    const self=["east","south","west","north"][winds.indexOf(q.seatWind)]!;
    const all=(b:typeof dm)=> {
      const rows=b.outcomes.filter(o=>o.method.includes("ロン"));
      return rows.length===d.length*3&&rows.every(o=>Object.entries(o.scores).every(([seat,points])=>seat===self || points<(o.scores as Record<string,number>)[self]!));
    };
    expect(all(ri)).toBe(true);
    shouldRiichi=!all(dm);
   }else if(q.category==="value"){
    expect(r.every(w=>w.ron&&w.ron.totalPoints>=3900)).toBe(true);
    shouldRiichi=d.some(w=>!w.ron||w.ron.totalPoints<3900);
   }else{
    expect(r.every(w=>w.ron)).toBe(true);
    shouldRiichi=d.some(w=>!w.ron);
   }
   expect(q.recommendedAction).toBe(shouldRiichi?"riichi":"dama");
   for(const wait of d) expect(q.explanation).toContain(display(wait.tile)+":"+(wait.ron?wait.ron.totalPoints+"点":"ロン不可"));
  }
 });
 it("checks all 60 added push/fold decisions by independently reading the riichi rivers",()=>{
  for(const spec of pushFoldSpecs.slice(60)){
   const {question:q,audit}=makePushFoldQuestion(spec);
   validatePushFoldAudit(q,audit);
   const p=preparePushFoldQuestion(q);
   const attackers=q.players.filter(x=>x.riichi);
   const independentlySafe=(tile:Tile)=>attackers.every(a=>a.river.some(row=>row.tile.tile===tile));
   const push=p.branches.find(b=>q.discards.push.includes(b.discard.id))!;
   const fold=p.branches.find(b=>q.discards.fold.includes(b.discard.id))!;
   for(const b of p.branches) expect(b.safeToAll).toBe(independentlySafe(b.discard.tile));
   expect(push.shanten).toBe(0);
   expect(fold.shanten).toBeGreaterThan(0);
   expect(independentlySafe(fold.discard.tile)).toBe(true);
   const safeTenpai=p.branches.some(b=>b.shanten===0&&independentlySafe(b.discard.tile));
   expect(q.recommendedAction).toBe(safeTenpai?"push":"fold");
   if(safeTenpai) expect(independentlySafe(push.discard.tile)).toBe(true);
   expect(q.reasoning[0]).toContain("上限は"+push.ukeireCount+"枚");
   expect(q.reasoning[0]).toContain(fold.shanten+"シャンテン");
   expect(q.title).toBe("現物とテンパイ維持を比較");
  }
 });
});

// Independent direct formula: a target admits only the following three patterns
// with gap of +/-1, +/-2 (edge/non-edge), plus combinations of identical tiles.
// Do not use calculateTileCombos or its intermediate rows to compute the answer.
function expectedCombos(target:number,input:ComboInput,metric:ComboMetric){
 const remaining=(i:number)=>4-input.visibleCounts[i]!;
 const furiten=(a:number[])=>input.model==="riichi"&&a.some(i=>(input.riichiRiver?.[i]??0)>0);
 let good=0,bad=0;
 if(target<27){
   const rank=target%9,start=target-rank;
   if(rank>=2&&!furiten(rank===2?[target]:[target,target-3])) (rank===2?()=>{bad+=remaining(target-2)*remaining(target-1)}:()=>{good+=remaining(target-2)*remaining(target-1)})();
   if(rank<=6&&!furiten(rank===6?[target]:[target,target+3])) (rank===6?()=>{bad+=remaining(target+1)*remaining(target+2)}:()=>{good+=remaining(target+1)*remaining(target+2)})();
   if(rank>0&&rank<8&&!furiten([target])) bad+=remaining(target-1)*remaining(target+1);
 }
 const r=remaining(target);
 const vertical=furiten([target])?0:r*(r-1)/2+r;
 return metric==="ryanmen"?good:metric==="bad"?bad:good+bad+vertical;
}
// Relevant geometry only, not raw seed, unused visible counts, or suit names.
// For practical/comparison preserve the relation between targets in one suit.
function comboKey(q:ComboQuestion){
 const fingerprints=q.targets.map(t=>{
  const rank=t%9,start=t-rank;
  const relevant=t>=27?[t]:[t,...[t-3,t-2,t-1,t+1,t+2,t+3].filter(i=>i>=start&&i<start+9)];
  return [t>=27?"honor":rank,...relevant.map(i=>[q.input.visibleCounts[i],q.input.model==="riichi"&&Boolean(q.input.riichiRiver?.[i])])];
 });
 return JSON.stringify([q.metric,q.mode==="calculation"?"":q.direction,fingerprints.map(x=>JSON.stringify(x)).sort()]);
}
describe("dynamic combo bank",()=>{
 it("audits at least 1000 distinct questions per generated mode, independently checks their answers",()=>{
  for(const mode of ["calculation","comparison","practical"] as const){
   const keys=new Set<string>();let attempted=0;
   for(;attempted<4500&&keys.size<1000;attempted++){
    const d=(["beginner","intermediate","advanced"] as const)[attempted%3]!;
    const q=generateComboQuestion("bank-audit-v2-"+attempted,mode,d);
    const key=comboKey(q);if(keys.has(key))continue;
    keys.add(key);
    const values=q.targets.map(t=>expectedCombos(t,q.input,q.metric));
    expect(q.choices).toContain(q.correct);
    if(mode==="calculation") expect(q.correct).toBe(values[0]);
    else{
     const best=q.direction==="min"?Math.min(...values):Math.max(...values);
     expect(values.filter(v=>v===best)).toHaveLength(1);
     expect(q.correct).toBe(q.targets[values.indexOf(best)]);
    }
   }
   console.info("Combo bank independent audit",{mode,unique:keys.size,generated:attempted});
   expect(keys.size).toBe(1000);
  }
 },120000);
});
