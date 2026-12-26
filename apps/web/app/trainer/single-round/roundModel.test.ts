import roundBank from "./roundBank.json";
import { EXPANDED_ROUND_COUNT, ORIGINAL_ROUND_COUNT, SHANTEN_TARGETS, structuralHandKey } from "./roundBankGeneration";
import { goodShapePercent } from "../../analysis/mahjong-tool/beta/candidateRanks";
import { describe,it,expect } from "vitest";
import { analyzeCheckerBeta, emptyCheckerBetaInput, emptyCounts, analyzeHandProgress, handProgressShanten, tileIndex, type Tile } from "@mahjong-trainer/mahjong-core";
import { advanceDraw, candidateAnalysis, checkerHref, countTiles, currentDraw, currentHand, dealFor, generateRoundDeal, canonicalStartingHand, ROUND_BANK_SIZE, nextRoundNumber, evaluateCandidateValues, baseDiscardGrade, gradeDiscard, finalizeDiscard, isRed, kind, MAX_DRAWS, startRound, totalDora, type RoundState, type Candidate } from "./roundModel";

function own(id:number[], property:number[]) {
  return id.every(x=>property.includes(x));
}
describe("single-round training model",()=>{
  it("makes a deterministic physical 136-tile deal with 3 red fives, 18 fixed draws and 2–4 shanten",()=>{
    expect(ROUND_BANK_SIZE).toBe(EXPANDED_ROUND_COUNT);const signatures=new Set<string>(),structures=new Set<string>(),sourceSeeds=new Set<number>(),indicators=new Set<Tile>(),shantens:Record<number,number>={};
    for(let seed=1;seed<=ROUND_BANK_SIZE;seed++){
      const d=dealFor(seed);
      expect(d).toEqual(dealFor(seed));
      const all=[...d.concealed,d.indicator,...d.draws,...d.hidden];
      expect(new Set(all).size).toBe(136);
      expect(all).toHaveLength(136);
      expect(countTiles(all)).toEqual(Array(34).fill(4));
      expect(all.filter(isRed).map(kind).sort()).toEqual(["5m","5p","5s"]);
      expect(d.concealed).toHaveLength(13);
      expect(d.draws).toHaveLength(MAX_DRAWS);
      const generated=generateRoundDeal(roundBank[seed-1]!.sourceSeed);expect(d.concealed).toEqual(generated.concealed);expect(d.draws).toEqual(generated.draws);expect(d.indicator).toBe(generated.indicator);
      signatures.add(canonicalStartingHand(d.concealed));structures.add(structuralHandKey(d.concealed));sourceSeeds.add(roundBank[seed-1]!.sourceSeed);indicators.add(kind(d.indicator));
      const s=handProgressShanten(countTiles(d.concealed));shantens[s]=(shantens[s]??0)+1;
      expect(s).toBeGreaterThanOrEqual(2);expect(s).toBeLessThanOrEqual(4);
    }
    expect(signatures.size).toBe(ROUND_BANK_SIZE);expect(structures.size).toBe(ROUND_BANK_SIZE);expect(sourceSeeds.size).toBe(ROUND_BANK_SIZE);expect(indicators.size).toBe(34);expect(shantens).toEqual(SHANTEN_TARGETS);console.log("BANK",shantens);
    expect(nextRoundNumber(ROUND_BANK_SIZE)).toBe(1);expect(nextRoundNumber(1)).toBe(2);expect(()=>dealFor(ROUND_BANK_SIZE+1)).toThrow();expect(dealFor(1)).not.toEqual(dealFor(2));
  });
  it("provides both wins and exhaustion under repeatable pace-only play, without adapting draws",{timeout:120000},()=>{
    let wins=0,exhausted=0,scoredTradeoffs=0,scoredDominations=0;
    for(let seed=1;seed<=ORIGINAL_ROUND_COUNT;seed++){
      let state=startRound(seed), original=state.deal.draws.slice();
      while(state.phase==="choose"){
        const chosen=candidateAnalysis(state)[0]!;
        const review=finalizeDiscard(state,chosen.id);const record=review.records.at(-1)!;
        for(const choice of record.candidates){const f=gradeDiscard(choice,record.candidates),r=f.recommended;
          if(choice.shanten!==r.shanten||choice.averagePoints==null||r.averagePoints==null)continue;
          if(f.grade==="near"&&(choice.ukeireCount-r.ukeireCount)*(choice.averagePoints-r.averagePoints)<0)scoredTradeoffs++;
          if(f.grade==="poor"&&choice.ukeireCount<=r.ukeireCount&&choice.averagePoints<=r.averagePoints)scoredDominations++;
        }
        state=advanceDraw(review);
        expect(state.deal.draws).toEqual(original);
      }
      if(state.phase==="won")wins++;else if(state.phase==="exhausted")exhausted++;
    }
    console.log("PACE AUDIT",{wins,exhausted,scoredTradeoffs,scoredDominations});
    expect(wins).toBeGreaterThan(0);expect(exhausted).toBeGreaterThan(0);expect(wins+exhausted).toBe(ORIGINAL_ROUND_COUNT);expect(scoredTradeoffs).toBeGreaterThan(0);expect(scoredDominations).toBeGreaterThan(0);
  });
  it("guarantees a circle without changing existing circles or poor classifications across diverse legal routes",{timeout:180000},()=>{
    let turns=0,promotions=0,checks=0,random=0x3ec28b9d,firstFallback:null|{seed:number;policy:number;turn:number;steps:number[];selected:number}=null;
    for(let seed=1;seed<=ORIGINAL_ROUND_COUNT;seed++) for(let policy=0;policy<4;policy++){
      let state=startRound(seed);const steps:number[]=[];
      while(state.phase==="choose"){
        const raw=candidateAnalysis(state),hand=currentHand(state);random=(Math.imul(random,1664525)+1013904223)>>>0;
        const chosen=policy===0?raw[0]!.id:policy===1?currentDraw(state):policy===2?hand[random%hand.length]!:raw.at(-1)!.id;
        const result=finalizeDiscard(state,chosen),record=result.records.at(-1)!;
        const before=record.candidates.map(c=>baseDiscardGrade(c,record.candidates)),after=record.candidates.map(c=>gradeDiscard(c,record.candidates));
        const originalGood=before.some(x=>x.grade==="good"),circles=after.filter(x=>x.grade==="good");expect(circles.length).toBeGreaterThan(0);
        if(originalGood)expect(after.map(x=>x.grade)).toEqual(before.map(x=>x.grade));
        else{
          const i=after.findIndex(x=>x.grade==="good");expect(before[i]!.grade).toBe("near");promotions++;
          after.forEach((g,j)=>{if(g.grade==="good"){expect(before[j]!.grade).toBe("near");expect(record.candidates[j]!.shanten).toBe(record.candidates[i]!.shanten);expect(record.candidates[j]!.ukeireCount).toBe(record.candidates[i]!.ukeireCount);expect(Math.round(record.candidates[j]!.averagePoints??-1)).toBe(Math.round(record.candidates[i]!.averagePoints??-1));expect(record.candidates[j]!.dora).toBe(record.candidates[i]!.dora);}});
          const promoted=record.candidates[i]!;const eligible=record.candidates.filter((_,j)=>before[j]!.grade==="near");expect(promoted.shanten).toBe(Math.min(...eligible.map(c=>c.shanten)));expect(promoted.ukeireCount).toBe(Math.max(...eligible.filter(c=>c.shanten===promoted.shanten).map(c=>c.ukeireCount)));
          if(!firstFallback)firstFallback={seed,policy,turn:record.drawIndex+1,steps:[...steps,hand.indexOf(promoted.id)],selected:promoted.id};
        }
        before.forEach((g,i)=>{if(g.grade==="poor")expect(after[i]!.grade).toBe("poor");checks++;});
        const representative=record.candidates.find(c=>c.tile===record.selected.tile&&c.red===record.selected.red)!;expect(record.feedback.grade).toBe(gradeDiscard(representative,record.candidates).grade);
        steps.push(hand.indexOf(chosen));state=advanceDraw(result);turns++;
      }
    }
    expect(turns).toBeGreaterThan(600);expect(promotions).toBeGreaterThan(0);expect(checks).toBeGreaterThan(6000);console.log("GRADE INVARIANT",{turns,promotions,checks,firstFallback});
  });
  it("never changes the fixed draw sequence, conserves physical identities through 18 draws, rejects wrong-phase actions",()=>{
    let s=startRound(2);
    const d=s.deal;
    expect(()=>advanceDraw(s)).toThrow();
    expect(()=>finalizeDiscard(s,d.indicator)).toThrow();
    for(let i=0;i<MAX_DRAWS;i++){
      expect(s.phase).toBe("choose");
      expect(currentDraw(s)).toBe(d.draws[i]);
      expect(currentHand(s)).toHaveLength(14);
      // Always discard the drawn tile: the 2+ shanten original hand cannot win.
      const review=finalizeDiscard(s,currentDraw(s));
      expect(review.phase).toBe("review");
      expect(review.concealed).toEqual(d.concealed);
      expect(review.river).toEqual(d.draws.slice(0,i+1));
      expect(currentHand(review)).toHaveLength(13);
      expect(()=>finalizeDiscard(review,review.concealed[0]!)).toThrow();
      s=advanceDraw(review);
    }
    expect(s.phase).toBe("exhausted");
    expect(s.records).toHaveLength(18);
    expect(s.deal).toEqual(d);
    expect(()=>advanceDraw(s)).toThrow();
  });
  it("counts visible river and indicator exactly, calculates every distinct candidate, preserves input and omits hidden data",()=>{
    const s=startRound(3);
    const before=structuredClone(s);
    const rows=candidateAnalysis(s);
    expect(s).toEqual(before);
    const hand=currentHand(s);
    expect(rows).toHaveLength(new Set(hand.map(id=>kind(id)+String(isRed(id)))).size);
    const known=countTiles([...hand,...s.river,s.deal.indicator]);
    for(const c of rows){
      const after=hand.filter(id=>id!==c.id);
      const p=analyzeHandProgress(countTiles(after),0,known);
      expect(c.shanten).toBe(p.shanten);
      expect(c.ukeire).toEqual(p.ukeire);
      expect(c.ukeireCount).toBe(p.ukeireCount);
      expect(c.dora).toBe(totalDora(after,s.deal.indicator));
    }
    // Changing the hidden future cannot change the current recommendation.
    const other={...s,deal:{...s.deal,draws:[s.deal.draws[0]!,...s.deal.draws.slice(1).reverse()],hidden:[...s.deal.hidden].reverse()}};
    expect(candidateAnalysis(other)).toEqual(rows);
    const selected=finalizeDiscard(s,rows[0]!.id);
    const r=selected.records[0]!;
    expect(r.bestShanten).toBe(Math.min(...rows.map(x=>x.shanten)));
    expect(r.bestUkeire).toBe(Math.max(...rows.filter(x=>x.shanten===r.bestShanten).map(x=>x.ukeireCount)));
    expect(r.selected.id).toBe(rows[0]!.id);
    expect(own(selected.concealed,hand)).toBe(true);
    expect(new Set([...selected.concealed,...selected.river,selected.deal.indicator]).size).toBe(15);
  });
  it("represents ordinary and red fives separately and translates discarding either as an actual copy",()=>{
    const s=startRound(1);
    // Find a deterministic deal where both copies exist, test all rows for distinct keys.
    let found=false;
    for(let seed=1;seed<=ROUND_BANK_SIZE;seed++){
      const t=seed===1?s:startRound(seed);
      const rows=candidateAnalysis(t);
      const pair=rows.find(c=>c.red&&rows.some(r=>r.tile===c.tile&&!r.red));
      if(!pair)continue;
      const ordinary=rows.find(r=>r.tile===pair.tile&&!r.red)!;
      expect(ordinary.dora-pair.dora).toBe(1);
      expect(ordinary.ukeireCount).toBe(pair.ukeireCount);
      expect(isRed(finalizeDiscard(t,pair.id).river[0]!)).toBe(true);
      expect(isRed(finalizeDiscard(t,ordinary.id).river[0]!)).toBe(false);
      found=true;break;
    }
    expect(found).toBe(true);
  });
  it("uses exact pre-discard hand, known river, dora and red flags in beta link",()=>{
    const s=startRound(7);
    const first=finalizeDiscard(s,currentDraw(s));
    const next=advanceDraw(first);
    expect(next.phase).toBe("choose");
    const record=finalizeDiscard(next,currentDraw(next)).records[1]!;
    const href=checkerHref(record,next.deal.indicator);
    const p=new URL("https://jongfolio.com"+href).searchParams;
    expect(p.get("hand")).toBe(countTiles(record.hand).join(","));
    expect(p.get("river")).toBe(countTiles(first.river).join(","));
    expect(p.get("indicators")).toBe(countTiles([next.deal.indicator]).join(","));
    expect(p.get("redhand")).toBe(countTiles(record.hand,true).join(","));
    expect(p.get("redriver")).toBe(countTiles(first.river,true).join(","));
    expect(p.get("redindicators")).toBe(countTiles([next.deal.indicator],true).join(","));
    expect(p.get("draws")).toBe("16");expect(p.get("strategy")).toBe("riichi");
  });
  it("ends on a closed tsumo and calculates the real nondealer payments",()=>{
    const used=new Set<number>();
    const physical=(tile:Tile)=>{
      // Choose non-red copies first for this known example.
      for(const n of [1,2,3,0]){
        const id=tileIndex(tile)*4+n;
        if(!used.has(id)){used.add(id);return id;}
      }
      throw Error("fixture exceeds 4 copies");
    };
    const concealed=(["1m","2m","3m","4m","5m","1p","2p","3p","5p","5p","1s","2s","3s"] as Tile[]).map(physical);
    const indicator=physical("4m"), prior=physical("東"), winning=physical("6m");
    const remainder=Array.from({length:136},(_,i)=>i).filter(i=>!used.has(i));
    const initial:RoundState={deal:{seed:1,concealed,indicator,draws:[prior,winning,...remainder.slice(0,16)],hidden:remainder.slice(16)},concealed,river:[prior],drawIndex:0,phase:"review",records:[],win:null};
    const won=advanceDraw(initial);
    expect(won.phase).toBe("won");
    expect(currentHand(won)).toHaveLength(14);
    expect(won.win?.score.totalPoints).toBe(8000);
    expect(won.win?.score.payments.map(x=>x.points).sort()).toEqual([2000,4000]);
    expect(won.win?.yaku.some(x=>x.name==="門前清自摸和"||x.name.includes("ツモ"))).toBe(true);
    expect(()=>finalizeDiscard(won,winning)).toThrow();
  });
});
describe("three-level discard feedback",()=>{
  const row=(id:number,shanten:number,ukeireCount:number,dora:number,averagePoints?:number):Candidate=>({id,tile:kind(id),red:isRed(id),shanten,ukeireCount,ukeire:[],dora,averagePoints});
  const fastest=row(1,1,22,1,5500), equal=row(5,1,22,1,5500);
  it("accepts equivalent efficient choices without requiring identical discard",()=>{
    expect(gradeDiscard(fastest,[fastest,equal]).grade).toBe("good");
    expect(gradeDiscard(equal,[fastest,equal]).grade).toBe("good");
  });
  it("shows both directions of a speed/value tradeoff as triangle",()=>{
    const value=row(9,1,15,2,9000);
    expect(baseDiscardGrade(fastest,[fastest,value])).toMatchObject({grade:"near",recommended:value});
    expect(gradeDiscard(fastest,[fastest,value])).toMatchObject({grade:"good",recommended:value});
    expect(gradeDiscard(value,[fastest,value])).toMatchObject({grade:"near",recommended:fastest});
    expect(gradeDiscard(row(13,2,30,3),[fastest,row(13,2,30,3)]).grade).toBe("near");
  });
  it("adds only one speed benchmark when all plausible answers would be triangles, retaining the opposing option",()=>{
    const value=row(9,1,15,2,9000),sameSpeedLower=row(13,1,22,1,5300),poor=row(21,1,12,0,4000);
    const rows=[sameSpeedLower,value,poor,fastest];
    expect(rows.every(c=>baseDiscardGrade(c,rows).grade!=="good")).toBe(true);
    expect(rows.filter(c=>gradeDiscard(c,rows).grade==="good")).toEqual([fastest]);
    expect(gradeDiscard(fastest,rows)).toMatchObject({grade:"good",recommended:value});
    expect(gradeDiscard(value,rows).grade).toBe("near");expect(gradeDiscard(poor,rows).grade).toBe("poor");
  });
  it("keeps a speed benchmark when only retained dora are known, and preserves existing circles/ties",()=>{
    const faster=row(1,3,30,1),value=row(5,3,18,2);expect(baseDiscardGrade(faster,[faster,value]).grade).toBe("near");
    expect(gradeDiscard(faster,[faster,value])).toMatchObject({grade:"good",recommended:value});expect(gradeDiscard(value,[faster,value]).grade).toBe("near");
    const higher=row(9,1,15,2,9000);expect(gradeDiscard(fastest,[fastest,equal,higher]).grade).toBe("good");expect(gradeDiscard(equal,[fastest,equal,higher]).grade).toBe("good");expect(gradeDiscard(higher,[fastest,equal,higher]).grade).toBe("near");
    expect(gradeDiscard(equal,[fastest,equal]).grade).toBe("good");expect(gradeDiscard(fastest,[fastest,equal]).grade).toBe("good");
  });
  it("marks clear dominated speed/score or equivalent speed/lower score as poor",()=>{
    for(const bad of [row(9,1,12,0,4000),row(9,1,22,0,4000)]) expect(gradeDiscard(bad,[fastest,bad])).toMatchObject({grade:"poor",recommended:fastest});
    const near=row(9,1,21,1,5200);expect(gradeDiscard(near,[fastest,near]).grade).toBe("near");
  });
  it("keeps unknown-score tradeoffs conservative and flags only major visible speed loss or same-type red discard",()=>{
    const base=row(1,3,30,1),retained=row(5,3,15,2),poor=row(9,3,12,1);
    expect(gradeDiscard(retained,[base,retained]).grade).toBe("near");
    expect(gradeDiscard(poor,[base,poor]).grade).toBe("poor");
    const red=row(16,2,20,0),regular=row(17,2,20,1);expect(gradeDiscard(red,[red,regular])).toMatchObject({grade:"poor",recommended:regular});
  });
  it("uses beta actual conditional riichi/ura scores only after discard, with exact physical known tiles",()=>{
    const used=new Set<number>();const physical=(t:Tile)=>{const id=[1,2,3,0].map(n=>tileIndex(t)*4+n).find(x=>!used.has(x))!;used.add(id);return id;};
    const concealed=(["1m","2m","3m","4m","5m","1p","2p","3p","5p","5p","1s","2s","3s"] as Tile[]).map(physical),indicator=physical("4m"),draw=physical("東");
    const remain=Array.from({length:136},(_,i)=>i).filter(i=>!used.has(i));
    const state:RoundState={deal:{seed:1,concealed,indicator,draws:[draw,...remain.slice(0,17)],hidden:remain.slice(17)},concealed,river:[],drawIndex:0,phase:"choose",records:[],win:null};
    const rows=candidateAnalysis(state);expect(rows.every(c=>c.averagePoints===undefined)).toBe(true);
    const valued=evaluateCandidateValues(state,rows);const hand=currentHand(state);
    const beta=analyzeCheckerBeta({...emptyCheckerBetaInput(),hand:countTiles(hand),indicators:countTiles([indicator]),roundWind:"東",seatWind:"南",draws:17,estimateUra:true,redFives:{hand:countTiles(hand,true),visible:emptyCounts(),river:emptyCounts(),indicators:countTiles([indicator],true)}});
    for(const c of valued){const b=beta.find(x=>x.discard===c.tile&&Boolean(x.discardRed)===c.red)!;expect(c.averagePoints).toBe(c.shanten===0?b.redAverages?.withRed.tsumoRiichi??null:c.shanten===1?b.oneShanten?.withRedAverage??null:null);expect(c.goodShapeRate).toBe(c.shanten===1&&b.oneShanten?goodShapePercent(b.oneShanten.draws):null);}
    expect(valued.some(c=>c.shanten===0&&c.averagePoints!=null)).toBe(true);
    expect(beta.some(b=>b.redAverages?.withRed.tsumoRiichi!=null&&b.redAverages.withRed.tsumoDama!=null&&b.redAverages.withRed.tsumoRiichi>b.redAverages.withRed.tsumoDama)).toBe(true);
    expect(valued.some(c=>c.shanten===1&&c.averagePoints!=null)).toBe(true);expect(valued.some(c=>c.shanten===1&&c.goodShapeRate!=null)).toBe(true);expect(valued.filter(c=>c.shanten!==1).every(c=>c.goodShapeRate==null)).toBe(true);
    const r=finalizeDiscard(state,draw).records[0]!;expect(r.feedback.grade).toBeDefined();expect(r.selected.averagePoints).not.toBeNull();
  });
});
