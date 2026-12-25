import {describe,it,expect} from "vitest";
import {analyzeCheckerBeta,emptyCheckerBetaInput,emptyCounts,tileIndex,handProgressShanten,type Tile} from "@mahjong-trainer/mahjong-core";
import {startRound,finalizeDiscard,currentDraw,countTiles,candidateAnalysis,advanceDraw,gradeDiscard} from "./roundModel";
import {roleDistances,rankTrendGroup,trendsForRound,valueTrendEvidence,trendForCandidate,trendReason,type TrendEvidence} from "./roundValueTrend";
const mk=(n:number):TrendEvidence=>({dora:n,role:null,rankIndex:n});
const counts=(tiles:Tile[])=>{const out=emptyCounts();for(const t of tiles)out[tileIndex(t)]!++;return out;};
describe("relative round value trends",()=>{
  it("assigns a single or all identical scores the horizontal trend, ties share direction",()=>{
    expect(rankTrendGroup([mk(4)]).map(x=>x.direction)).toEqual(["normal"]);
    expect(rankTrendGroup([mk(4),mk(4)]).map(x=>x.direction)).toEqual(["normal","normal"]);
    expect(rankTrendGroup([mk(2),mk(3),mk(5),mk(5)]).map(x=>x.direction)).toEqual(["low","normal","normal","normal"]);
    expect(rankTrendGroup([mk(2),mk(3),mk(4)]).map(x=>x.direction)).toEqual(["normal","normal","normal"]);
    expect(rankTrendGroup([mk(1),mk(3),mk(5)]).map(x=>x.direction)).toEqual(["low","normal","high"]);
    expect(rankTrendGroup([mk(2),mk(4)]).map(x=>x.direction)).toEqual(["normal","normal"]);
  });
  it("keeps the photographed first-round South/West/1sou choice all standard",()=>{
    const state=startRound(1),record=finalizeDiscard(state,currentDraw(state)).records[0]!;const trends=trendsForRound(record,state.deal.indicator);
    for(const [tile,count,grade] of [["南",32,"good"],["西",32,"good"],["1s",28,"near"]] as const){const c=record.candidates.find(x=>x.tile===tile)!;expect(c).toMatchObject({shanten:2,ukeireCount:count,dora:2});expect(gradeDiscard(c,record.candidates).grade).toBe(grade);expect(trendForCandidate(trends,c)).toMatchObject({direction:"normal",groupSize:3,tied:true});}
  });
  it("uses actual closed yaku progress and retains dora as a reference, rather than combining incompatible roles",()=>{
    const c=counts(["1m","1m","2m","2m","3p","3p","4p","4p","5s","6s","7s","東","白"]);const available=c.map(n=>4-n);const shanten=handProgressShanten(c);
    const roles=roleDistances(c,available,shanten);const chiitoi=roles.find(x=>x.name==="七対子");expect(chiitoi).toMatchObject({han:2});expect(roles.every(x=>x.gap>=0&&x.gap<=1)).toBe(true);
    const noDora=valueTrendEvidence(c,available,{dora:0,shanten}),twoDora=valueTrendEvidence(c,available,{dora:2,shanten});expect(twoDora.rankIndex-noDora.rankIndex).toBe(4);expect(twoDora.role).toEqual(noDora.role);
    const best=roles.reduce((max,r)=>Math.max(max,r.han*(r.gap===0?2:1)),0);expect(twoDora.rankIndex).toBe(4+best);
  });
  it("checks all 10 frozen starting rounds, groups only same shanten, leaves decisions and actual scores unchanged",{timeout:120000},()=>{
    const validHan:Record<string,number>={タンヤオ:1,七対子:2,対々和:2,三色同順:2,一気通貫:2,混一色:3,清一色:6,役牌暗刻:1};let checked=0,high=0,low=0,normal=0;const t=performance.now();
    for(let seed=1;seed<=10;seed++){const s=startRound(seed),r=finalizeDiscard(s,currentDraw(s)).records[0]!,before=JSON.stringify(r);const map=trendsForRound(r,s.deal.indicator);expect(JSON.stringify(r)).toBe(before);const known=countTiles([...r.hand,...r.riverBefore,s.deal.indicator]);
      for(const c of r.candidates){const v=trendForCandidate(map,c);if(c.shanten<2||c.averagePoints!=null||gradeDiscard(c,r.candidates).grade==="poor"){expect(v).toBeUndefined();continue;}expect(v).toBeDefined();const row=v!;expect(row.dora).toBe(c.dora);expect(row.groupSize).toBe(r.candidates.filter(x=>x.shanten===c.shanten&&x.averagePoints==null&&gradeDiscard(x,r.candidates).grade!=="poor").length);const peers=r.candidates.filter(x=>x.shanten===c.shanten).map(x=>trendForCandidate(map,x)!).filter(Boolean);expect(peers.filter(x=>x.rankIndex===row.rankIndex).every(x=>x.direction===row.direction)).toBe(true);expect(row.tied?row.direction==="normal":true).toBe(true);expect(peers.every(x=>x.direction==="high")).toBe(false);expect(row.role===null||validHan[row.role.name]===row.role.han).toBe(true);if(row.role)expect(row.role.shanten-c.shanten).toBe(row.role.gap);expect(trendReason(row)).toContain(`ドラ${c.dora}`);checked++;if(row.direction==="high")high++;else if(row.direction==="low")low++;else normal++;}
    }
    expect(checked).toBeGreaterThan(50);expect(high+low).toBeGreaterThan(0);expect(normal).toBeGreaterThan(0);console.log("ROUND TREND",{checked,high,low,normal,ms:performance.now()-t});
  });
  it("audits the reference on every intermediate review across all ten fixed pace-only games",{timeout:120000},()=>{
    let turns=0,trends=0,numeric=0,wins=0;const start=performance.now();
    for(let seed=1;seed<=10;seed++){let state=startRound(seed);while(state.phase==="choose"){
      const chosen=candidateAnalysis(state)[0]!;const review=finalizeDiscard(state,chosen.id),record=review.records.at(-1)!;const before=JSON.stringify(record);const map=trendsForRound(record,state.deal.indicator);expect(JSON.stringify(record)).toBe(before);
      const beta=record.candidates.some(c=>c.averagePoints!=null)?analyzeCheckerBeta({...emptyCheckerBetaInput(),hand:countTiles(record.hand),river:countTiles(record.riverBefore),indicators:countTiles([state.deal.indicator]),roundWind:"東",seatWind:"南",draws:18-record.drawIndex-1,estimateUra:true,redFives:{hand:countTiles(record.hand,true),visible:emptyCounts(),river:countTiles(record.riverBefore,true),indicators:countTiles([state.deal.indicator],true)}}):[];
      for(const c of record.candidates){const value=trendForCandidate(map,c);if(c.averagePoints!=null){numeric++;expect(value).toBeUndefined();const b=beta.find(x=>x.discard===c.tile&&Boolean(x.discardRed)===c.red)!;expect(c.averagePoints).toBe(c.shanten===0?b.redAverages?.withRed.tsumoRiichi:b.oneShanten?.withRedAverage);}if(c.shanten>=2&&c.averagePoints==null&&gradeDiscard(c,record.candidates).grade==="poor")expect(value).toBeUndefined();if(c.shanten>=2&&c.averagePoints==null&&gradeDiscard(c,record.candidates).grade!=="poor"){trends++;expect(value).toBeDefined();expect(value?.role===null||value!.role!.gap<=1).toBe(true);}}
      turns++;state=advanceDraw(review);
    }if(state.phase==="won")wins++;}
    expect(turns).toBeGreaterThan(100);expect(trends).toBeGreaterThan(100);expect(numeric).toBeGreaterThan(0);expect(wins).toBe(2);console.log("FULL ROUND TREND",{turns,trends,numeric,wins,elapsed:performance.now()-start});
  });
});