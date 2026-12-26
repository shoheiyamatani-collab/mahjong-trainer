import { handProgressShanten } from "@mahjong-trainer/mahjong-core";
import { countTiles, generateRoundDeal, type PhysicalTile } from "./roundModel";

export type BankRow={sourceSeed:number;concealed:PhysicalTile[];indicator:PhysicalTile;draws:PhysicalTile[]};
export const ORIGINAL_ROUND_COUNT=10;
export const EXPANDED_ROUND_COUNT=1000;
export const SHANTEN_TARGETS={2:300,3:400,4:300} as const;

/**
 * Bank diversity is stricter than the playable physical identity: copies and red
 * flags do not distinguish starting shapes, each suit is normalized against its
 * rank reversal, the three suits are interchangeable, and honors with the same
 * multiplicity are considered equivalent. This does not alter playable deals.
 */
export function structuralHandKey(ids:readonly PhysicalTile[]){
  const counts=countTiles(ids);
  const suits=[0,9,18].map(n=>{
    const suit=counts.slice(n,n+9).join("");
    const mirror=suit.split("").reverse().join("");
    return suit<mirror?suit:mirror;
  }).sort();
  return suits.join("|")+"|"+counts.slice(27).sort().join("");
}

/** Generate fixed deals using the existing shuffle. Only select on starting
 * shanten and nonduplicate hand structure; never filter by future draws, win
 * outcome, scores or recommendations. The ten already released IDs stay fixed.
 */
export function expandRoundBank(original:readonly BankRow[]):BankRow[]{
  if(original.length!==ORIGINAL_ROUND_COUNT)throw Error("Expected the ten frozen original IDs");
  const count:Record<2|3|4,number>={2:0,3:0,4:0};
  const shapes=new Set<string>();
  const sourceSeeds=new Set<number>();
  for(const row of original){
    const s=handProgressShanten(countTiles(row.concealed)) as 2|3|4;
    if(!(s in count))throw Error("Original hand shanten outside practice range");
    const key=structuralHandKey(row.concealed);
    if(shapes.has(key)||sourceSeeds.has(row.sourceSeed))throw Error("Original hand structure or seed collision");
    shapes.add(key);sourceSeeds.add(row.sourceSeed);count[s]++;
  }
  const queues:Record<2|3|4,BankRow[]>={2:[],3:[],4:[]};
  for(let sourceSeed=Math.max(...sourceSeeds)+1;sourceSeed<100000 && (count[2]<SHANTEN_TARGETS[2]||count[3]<SHANTEN_TARGETS[3]||count[4]<SHANTEN_TARGETS[4]);sourceSeed++){
    const deal=generateRoundDeal(sourceSeed);
    const shanten=handProgressShanten(countTiles(deal.concealed)) as 2|3|4;
    if(count[shanten]>=SHANTEN_TARGETS[shanten])continue;
    const key=structuralHandKey(deal.concealed);
    if(shapes.has(key))continue;
    shapes.add(key);count[shanten]++;
    queues[shanten].push({sourceSeed,concealed:deal.concealed,indicator:deal.indicator,draws:deal.draws});
  }
  if(Object.entries(SHANTEN_TARGETS).some(([s,target])=>count[Number(s) as 2|3|4]!==target))throw Error("Could not fill all shanten strata");
  const result=[...original];
  // Interleave strata rather than placing one difficulty behind a long ID range.
  const strata=[2,3,4,3,2,4,3,2,3,4] as const;
  for(let cycle=0;result.length<EXPANDED_ROUND_COUNT;cycle++){
    for(const s of strata){const row=queues[s].shift();if(row)result.push(row);}
    if(cycle>EXPANDED_ROUND_COUNT)throw Error("Failed to interleave strata");
  }
  return result;
}
