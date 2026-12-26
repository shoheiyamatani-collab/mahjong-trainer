import { analyzeCheckerBeta, emptyCheckerBetaInput, emptyCounts, handProgressShanten } from "@mahjong-trainer/mahjong-core";
import { goodShapePercent } from "../../analysis/mahjong-tool/beta/candidateRanks";
import { expect,it } from "vitest";
import { advanceDraw, baseDiscardGrade, candidateAnalysis, countTiles, currentDraw, currentHand, finalizeDiscard, gradeDiscard, isRed, kind, MAX_DRAWS, ROUND_BANK_SIZE, startRound } from "./roundModel";
import { trendsForRound, trendForCandidate } from "./roundValueTrend";

/** A full-bank integration audit. Normal CI exercises stratified fixed IDs; set
 * SINGLE_ROUND_AUDIT_START/END to cover additional disjoint ranges before review.
 * Each checked route evaluates the same candidates + beta scores + trends as UI.
 * The audit does not assert winners or pick/modify future draws to ensure wins.
 */
const start=Number(process.env.SINGLE_ROUND_AUDIT_START??0);
const end=Number(process.env.SINGLE_ROUND_AUDIT_END??0);
const full=start>0&&end>=start;
const ids=full?Array.from({length:end-start+1},(_,i)=>start+i):[11,12,13,101,201,301,401,501,601,701,801,901,998,999,1000];
const policy=process.env.SINGLE_ROUND_AUDIT_POLICY??"pace";

it("checks legal fixed draws, scored candidates, value trends and at least one circle on every simulated turn",{timeout:1800000},()=>{
  expect(ids.at(-1)).toBeLessThanOrEqual(ROUND_BANK_SIZE);
  const result={rounds:0,turns:0,candidates:0,numeric:0,shape:0,trend:0,circles:0,triangles:0,crosses:0,fallbacks:0,wins:0,exhausted:0,tenpai:0,tradeoffs:0,dominations:0};
  const t=performance.now();
  for(const id of ids){
    let state=startRound(id),reachedTenpai=false;
    const deck=[...state.deal.concealed,state.deal.indicator,...state.deal.draws,...state.deal.hidden];
    expect(new Set(deck).size).toBe(136);
    const draws=state.deal.draws.slice();
    while(state.phase==="choose"){
      const hand=currentHand(state);
      const raw=candidateAnalysis(state);
      const chosen=policy==="draw"?currentDraw(state):policy==="alternate"?raw[Math.min(1,raw.length-1)]!.id:raw[0]!.id;
      const review=finalizeDiscard(state,chosen),r=review.records.at(-1)!;
      const message="round "+id+" turn "+(r.drawIndex+1);
      expect(currentDraw(state),message).toBe(draws[r.drawIndex]);
      expect(new Set([...hand,...state.river,state.deal.indicator]).size,message).toBe(15+r.drawIndex);
      expect(review.concealed.length,message).toBe(13);
      expect(new Set([...review.concealed,...review.river,state.deal.indicator]).size,message).toBe(15+r.drawIndex);
      expect(r.candidates.length,message).toBe(new Set(hand.map(n=>kind(n)+String(isRed(n)))).size);
      const grades=r.candidates.map(c=>gradeDiscard(c,r.candidates));
      const originals=r.candidates.map(c=>baseDiscardGrade(c,r.candidates));
      expect(grades.some(g=>g.grade==="good"),message).toBe(true);
      if(originals.some(g=>g.grade==="good"))expect(grades.map(g=>g.grade),message).toEqual(originals.map(g=>g.grade));
      else result.fallbacks++;
      // Verify exact beta conditions, including red/ura and remaining draws.
      const beta=r.candidates.some(c=>c.shanten<=1)?analyzeCheckerBeta({...emptyCheckerBetaInput(),hand:countTiles(r.hand),river:countTiles(r.riverBefore),indicators:countTiles([state.deal.indicator]),roundWind:"東",seatWind:"南",draws:MAX_DRAWS-r.drawIndex-1,estimateUra:true,redFives:{hand:countTiles(r.hand,true),visible:emptyCounts(),river:countTiles(r.riverBefore,true),indicators:countTiles([state.deal.indicator],true)}}):[];
      const snapshot=JSON.stringify(r),trends=trendsForRound(r,state.deal.indicator);
      expect(JSON.stringify(r),message).toBe(snapshot);
      for(const [i,c] of r.candidates.entries()){
        const grade=grades[i]!,b=beta.find(x=>x.discard===c.tile&&Boolean(x.discardRed)===c.red);
        if(originals[i]!.grade==="poor")expect(grade.grade,message).toBe("poor");
        expect(c.shanten,message).toBeGreaterThanOrEqual(0);
        expect(c.ukeireCount,message).toBe(c.ukeire.reduce((sum,x)=>sum+x.remaining,0));
        expect(c.ukeire.every(x=>x.remaining>=1&&x.remaining<=4),message).toBe(true);
        if(c.shanten<=1){
          expect(c.averagePoints,message).toBe(c.shanten===0?b?.redAverages?.withRed.tsumoRiichi??null:b?.oneShanten?.withRedAverage??null);
          expect(c.goodShapeRate,message).toBe(c.shanten===1&&b?.oneShanten?goodShapePercent(b.oneShanten.draws):null);
          if(c.averagePoints!=null){expect(Number.isFinite(c.averagePoints)&&c.averagePoints>0,message).toBe(true);result.numeric++}
          if(c.goodShapeRate!=null){expect(c.goodShapeRate>=0&&c.goodShapeRate<=100,message).toBe(true);result.shape++}
        }else {
          expect(c.averagePoints==null,message).toBe(true);
          expect(c.goodShapeRate==null,message).toBe(true);
        }
        const trend=trendForCandidate(trends,c);
        if(c.shanten>=2&&c.averagePoints==null&&grade.grade!=="poor"){
          expect(trend,message).toBeDefined();expect(trend!.tied?trend!.direction==="normal":true,message).toBe(true);
          const peers=r.candidates.filter(x=>x.shanten===c.shanten).map(x=>trendForCandidate(trends,x)).filter(Boolean);
          expect(peers.every(x=>x!.direction==="high"),message).toBe(false);
          result.trend++;
        }else expect(trend,message).toBeUndefined();
        if(grade.grade==="good")result.circles++;
        else if(grade.grade==="near")result.triangles++;
        else result.crosses++;
        const ref=grade.recommended;
        if(c.shanten===ref.shanten&&c.averagePoints!=null&&ref.averagePoints!=null){
          if(grade.grade==="near"&&(c.ukeireCount-ref.ukeireCount)*(c.averagePoints-ref.averagePoints)<0)result.tradeoffs++;
          if(grade.grade==="poor"&&c.ukeireCount<=ref.ukeireCount&&c.averagePoints<=ref.averagePoints)result.dominations++;
        }
        result.candidates++;
      }
      if(r.selected.shanten===0)reachedTenpai=true;
      expect(handProgressShanten(countTiles(review.concealed)),message).toBe(r.selected.shanten);
      state=advanceDraw(review);expect(state.deal.draws,message).toEqual(draws);
      result.turns++;
    }
    if(reachedTenpai||state.phase==="won")result.tenpai++;
    if(state.phase==="won"){expect(state.win?.score.totalPoints,"round "+id).toBeGreaterThan(0);result.wins++}
    else {expect(state.phase).toBe("exhausted");expect(state.records.length).toBe(MAX_DRAWS);result.exhausted++}
    result.rounds++;
    if(full&&result.rounds%25===0)console.log("ROUND AUDIT PROGRESS",JSON.stringify({start,end,policy,...result,elapsed:Math.round((performance.now()-t)/1000)}));
  }
  expect(result.rounds).toBe(ids.length);
  expect(result.wins+result.exhausted).toBe(ids.length);
  expect(result.candidates).toBe(result.circles+result.triangles+result.crosses);
  console.log("ROUND AUDIT RESULT",JSON.stringify({start:ids[0],end:ids.at(-1),policy,...result,elapsed:Math.round((performance.now()-t)/1000)}));
});
