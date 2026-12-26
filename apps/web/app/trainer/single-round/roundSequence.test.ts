import {describe,expect,it} from "vitest";
import {recordManualRound,takeRandomRound} from "./roundSequence";
describe("one round shuffled sequence",()=>{
  it("draws every fixed round once per cycle, then avoids a repeat across the boundary",()=>{
    let seq:unknown=null;let prev=0;const seen=new Set<number>();
    for(let i=0;i<30;i++){
      const result=takeRandomRound(seq,10,()=>0.42);
      expect(result.number).not.toBe(prev);
      if(i%10===0)seen.clear();
      expect(seen.has(result.number)).toBe(false);seen.add(result.number);
      prev=result.number;seq=JSON.parse(JSON.stringify(result.sequence));
      if(i%10===9)expect(seen.size).toBe(10);
    }
  });
  it("removes a manually chosen round from remaining choices",()=>{
    const state=recordManualRound({remaining:[3,4,5],last:2},10,4);
    expect(state).toEqual({remaining:[3,5],last:4});
    expect(takeRandomRound(state,10).number).toBe(3);
  });
  it("ignores malformed stored data and out-of-range ids",()=>{
    expect(takeRandomRound({remaining:[99,2,2,1,0,"3"],last:1},10).number).toBe(2);
  });
});