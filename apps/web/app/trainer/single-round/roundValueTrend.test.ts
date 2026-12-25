import {describe,it,expect} from "vitest";
import {emptyCounts,tileIndex,handProgressShanten,type Tile} from "@mahjong-trainer/mahjong-core";
import {startRound,finalizeDiscard,currentDraw,countTiles,candidateAnalysis,advanceDraw} from "./roundModel";
import {roleDistances,rankTrendGroup,trendsForRound,valueTrendEvidence,trendForCandidate,trendReason,type TrendEvidence} from "./roundValueTrend";
const mk=(n:number):TrendEvidence=>({dora:n,role:null,rankIndex:n});
const counts=(tiles:Tile[])=>{const out=emptyCounts();for(const t of tiles)out[tileIndex(t)]!++;return out;};
describe("relative round value trends",()=>{
  it("assigns a single or all identical scores the horizontal trend, ties share direction",()=>{
    expect(rankTrendGroup([mk(4)]).map(x=>x.direction)).toEqual(["normal"]);
    expect(rankTrendGroup([mk(4),mk(4)]).map(x=>x.direction)).toEqual(["normal","normal"]);
    expect(rankTrendGroup([mk(2),mk(3),mk(5),mk(5)]).map(x=>x.direction)).toEqual(["low","normal","high","high"]);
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
      for(const c of r.candidates){const v=trendForCandidate(map,c);if(c.shanten<2||c.averagePoints!=null){expect(v).toBeUndefined();continue;}expect(v).toBeDefined();const row=v!;expect(row.dora).toBe(c.dora);expect(row.groupSize).toBe(r.candidates.filter(x=>x.shanten===c.shanten&&x.averagePoints==null).length);const peers=r.candidates.filter(x=>x.shanten===c.shanten).map(x=>trendForCandidate(map,x)!).filter(Boolean);expect(peers.filter(x=>x.rankIndex===row.rankIndex).every(x=>x.direction===row.direction)).toBe(true);expect(row.role===null||validHan[row.role.name]===row.role.han).toBe(true);if(row.role)expect(row.role.shanten-c.shanten).toBe(row.role.gap);expect(trendReason(row)).toContain(`ドラ${c.dora}`);checked++;if(row.direction==="high")high++;else if(row.direction==="low")low++;else normal++;}
    }
    expect(checked).toBeGreaterThan(50);expect(high).toBeGreaterThan(0);expect(low).toBeGreaterThan(0);expect(normal).toBeGreaterThan(0);console.log("ROUND TREND",{checked,high,low,normal,ms:performance.now()-t});
  });
  it("audits the reference on every intermediate review across all ten fixed pace-only games",{timeout:120000},()=>{
    let turns=0,trends=0,numeric=0,wins=0;const start=performance.now();
    for(let seed=1;seed<=10;seed++){let state=startRound(seed);while(state.phase==="choose"){
      const chosen=candidateAnalysis(state)[0]!;const review=finalizeDiscard(state,chosen.id),record=review.records.at(-1)!;const before=JSON.stringify(record);const map=trendsForRound(record,state.deal.indicator);expect(JSON.stringify(record)).toBe(before);
      for(const c of record.candidates){const value=trendForCandidate(map,c);if(c.averagePoints!=null){numeric++;expect(value).toBeUndefined();}if(c.shanten>=2&&c.averagePoints==null){trends++;expect(value).toBeDefined();expect(value?.role===null||value!.role!.gap<=1).toBe(true);}}
      turns++;state=advanceDraw(review);
    }if(state.phase==="won")wins++;}
    expect(turns).toBeGreaterThan(100);expect(trends).toBeGreaterThan(500);expect(numeric).toBeGreaterThan(0);expect(wins).toBe(2);console.log("FULL ROUND TREND",{turns,trends,numeric,wins,elapsed:performance.now()-start});
  });
});