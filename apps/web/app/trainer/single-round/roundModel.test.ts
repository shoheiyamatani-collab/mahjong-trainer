import { describe,it,expect } from "vitest";
import { analyzeHandProgress, handProgressShanten, tileIndex, type Tile } from "@mahjong-trainer/mahjong-core";
import { advanceDraw, candidateAnalysis, checkerHref, countTiles, currentDraw, currentHand, dealFor, finalizeDiscard, isRed, kind, MAX_DRAWS, startRound, totalDora, type RoundState } from "./roundModel";

function own(id:number[], property:number[]) {
  return id.every(x=>property.includes(x));
}
describe("single-round training model",()=>{
  it("makes a deterministic physical 136-tile deal with 3 red fives, 18 fixed draws and 2–4 shanten",()=>{
    for(let seed=1;seed<=100;seed++){
      const d=dealFor(seed);
      expect(d).toEqual(dealFor(seed));
      const all=[...d.concealed,d.indicator,...d.draws,...d.hidden];
      expect(new Set(all).size).toBe(136);
      expect(all).toHaveLength(136);
      expect(countTiles(all)).toEqual(Array(34).fill(4));
      expect(all.filter(isRed).map(kind).sort()).toEqual(["5m","5p","5s"]);
      expect(d.concealed).toHaveLength(13);
      expect(d.draws).toHaveLength(MAX_DRAWS);
      const s=handProgressShanten(countTiles(d.concealed));
      expect(s).toBeGreaterThanOrEqual(2);expect(s).toBeLessThanOrEqual(4);
    }
    expect(dealFor(1)).not.toEqual(dealFor(2));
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
    const s=startRound(19);
    // Find a deterministic deal where both copies exist, test all rows for distinct keys.
    let found=false;
    for(let seed=19;seed<200;seed++){
      const t=seed===19?s:startRound(seed);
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
    expect(p.get("draws")).toBe("16");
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
