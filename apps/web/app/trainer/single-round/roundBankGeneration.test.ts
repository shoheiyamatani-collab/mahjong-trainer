import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { expect,it } from "vitest";
import roundBank from "./roundBank.json";
import { expandRoundBank, ORIGINAL_ROUND_COUNT } from "./roundBankGeneration";

it("reproduces the bank deterministically and preserves the original ten IDs",{timeout:120000},()=>{
  const original=roundBank.slice(0,ORIGINAL_ROUND_COUNT);
  expect(createHash("sha256").update(JSON.stringify(original)).digest("hex")).toBe("5af4d79da373127b8abd8f14654141ea0f31ef21a0a473a70ac1d8473b197ca5");
  const expanded=expandRoundBank(original);
  if(process.env.REGENERATE_SINGLE_ROUND_BANK==="1"){
    // Explicit maintenance command only. One row per line keeps diffs readable.
    writeFileSync(new URL("./roundBank.json",import.meta.url),"[\n"+expanded.map(row=>"  "+JSON.stringify(row)).join(",\n")+"\n]\n");
  }else expect(expanded).toEqual(roundBank);
  console.log("BANK GENERATED",expanded.length,"last source seed",Math.max(...expanded.map(row=>row.sourceSeed)));
});
