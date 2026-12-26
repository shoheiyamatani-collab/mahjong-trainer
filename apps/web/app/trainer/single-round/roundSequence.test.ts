import {describe,expect,it} from "vitest";
import {recordManualRound,takeRandomRound,migrateRoundSequence} from "./roundSequence";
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
it("uses all 1,000 fixed IDs exactly once, including after storage round trips",()=>{
  let seq:unknown=null,previous=0;
  for(let cycle=0;cycle<2;cycle++){
    const seen=new Set<number>();
    for(let i=0;i<1000;i++){
      const result=takeRandomRound(seq,1000,()=>0.42);
      expect(result.number).not.toBe(previous);
      expect(seen.has(result.number)).toBe(false);
      seen.add(result.number);previous=result.number;seq=JSON.parse(JSON.stringify(result.sequence));
    }
    expect(seen.size).toBe(1000);
  }
});
it("continues a ten-round sequence across the bank expansion without replaying already-seen IDs",()=>{
  let seq=migrateRoundSequence({remaining:[3,4,5],last:2},10,1000,()=>0.42);
  const seen=new Set<number>();
  expect(seq.remaining).toHaveLength(993);
  for(let i=0;i<993;i++){
    const next=takeRandomRound(seq,1000,()=>0.42);
    expect(seen.has(next.number)).toBe(false);
    seen.add(next.number);seq=next.sequence;
  }
  expect([...seen].filter(n=>n<=10).sort()).toEqual([3,4,5]);
  expect([...seen].filter(n=>n>10)).toHaveLength(990);
  expect(takeRandomRound(seq,1000,()=>0.42).number).not.toBe(seq.last);
  const completed=migrateRoundSequence({remaining:[],last:2},10,1000);
  const fresh=takeRandomRound(completed,1000,()=>0.42);
  expect(fresh.number).not.toBe(2);expect(fresh.sequence.remaining).toHaveLength(999);
});