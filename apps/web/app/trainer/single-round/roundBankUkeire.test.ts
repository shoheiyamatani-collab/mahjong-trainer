import { expect,it } from "vitest";
import { handProgressShanten, tileIndex } from "@mahjong-trainer/mahjong-core";
import { candidateAnalysis, countTiles, currentHand, kind, ROUND_BANK_SIZE, startRound } from "./roundModel";

it("checks all candidate effective tile identities and remaining counts on every bank entry",{timeout:120000},()=>{
  let candidates=0,entries=0;
  for(let id=1;id<=ROUND_BANK_SIZE;id++){
    const state=startRound(id),hand=currentHand(state);
    const known=countTiles([...hand,state.deal.indicator]);
    for(const row of candidateAnalysis(state)){
      const after=countTiles(hand.filter(n=>n!==row.id));
      const expected=[];
      for(let i=0;i<34;i++){
        const remaining=4-known[i]!;
        if(remaining<=0)continue;
        const next=after.slice();next[i]!++;
        if(handProgressShanten(next)<row.shanten)expected.push({i,remaining});
      }
      expect(row.ukeire.map(x=>({i:tileIndex(x.tile),remaining:x.remaining})),"round "+id+" discard "+kind(row.id)).toEqual(expected);
      expect(row.ukeireCount).toBe(expected.reduce((sum,x)=>sum+x.remaining,0));
      entries+=expected.length;candidates++;
    }
  }
  console.log("INITIAL EFFECTIVE TILES AUDIT",{rounds:ROUND_BANK_SIZE,candidates,entries});
});
