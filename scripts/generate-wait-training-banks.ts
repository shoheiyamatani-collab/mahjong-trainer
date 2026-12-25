/** Deterministic exact one-suit wait banks: no suit-swap or rank mirror/shift padding.
 * Every candidate is obtained by removing one tile from a legal complete hand.
 * For 13 tiles, include seven distinct pairs as well as four melds and a pair.
 */
const compactBank = (rows: unknown[]) => "[\n" + rows.map((row) => "  " + JSON.stringify(row)).join(",\n") + "\n]\n";
import { writeFileSync } from "node:fs";
import { SEVEN_SHAPE_PATTERNS, findSevenShapeWaits } from "../packages/mahjong-core/src/sevenShapes";
import { findChinitsuWaits13 } from "../packages/mahjong-core/src/chinitsu";
const melds=[...Array.from({length:9},(_,i)=>[i,i,i]),...Array.from({length:7},(_,i)=>[i,i+1,i+2])];
type Entry={counts:number[];waits:number[]};
function enumerate(meldCount:number,chiitoitsu=false) {
 const map=new Map<string,Set<number>>();
 const counts=Array<number>(9).fill(0);
 const add=(ids:number[],delta:number)=>{for(const i of ids)counts[i]!+=delta;};
 function record() {
  for(let k=0;k<9;k++)if(counts[k]) {
   counts[k]!--;const key=counts.join("");const waits=map.get(key)??new Set<number>();waits.add(k+1);map.set(key,waits);counts[k]!++;
  }
 }
 function rec(start:number,left:number) {
  if(left===0){for(let i=0;i<9;i++){if(counts[i]!>2)continue;counts[i]!+=2;record();counts[i]!-=2;}return;}
  for(let i=start;i<melds.length;i++){const ids=melds[i]!;add(ids,1);if(counts.every(v=>v<=4))rec(i,left-1);add(ids,-1);}
 }
 rec(0,meldCount);
 if(chiitoitsu){for(let x=0;x<9;x++)for(let y=x+1;y<9;y++){for(let i=0;i<9;i++)counts[i]=i===x||i===y?0:2;record();}}
 return [...map.entries()].map(([key,waits])=>({counts:[...key].map(Number),waits:[...waits].sort((a,b)=>a-b)}));
}
function rankKey(counts:number[]){const compact=counts.join("").replace(/^0+|0+$/g,"");return [compact,[...compact].reverse().join("")].sort()[0]!;}
function ranks(counts:number[]){return counts.flatMap((n,i)=>Array<number>(n).fill(i+1))}
function classRepresentative(entries:Entry[]) {
 const result=new Map<string,Entry>();
 for(const e of entries) {
  const key=rankKey(e.counts), prior=result.get(key);
  if(!prior||e.waits.length>prior.waits.length||e.waits.length===prior.waits.length&&e.counts.join("")<prior.counts.join(""))result.set(key,e);
 }
 return [...result.values()];
}
function splitMelds(counts:number[],left:number):number[][]|null {
 if(left===0)return counts.every(c=>c===0)?[]:null;
 const first=counts.findIndex(c=>c>0);
 if(first<0)return null;
 for(const ids of melds.filter(m=>m[0]===first)){
  const trial=counts.slice();for(const i of ids)trial[i]!--;
  if(trial.some(c=>c<0))continue;
  const rest=splitMelds(trial,left-1);if(rest)return [ids.map(i=>i+1),...rest];
 }
 return null;
}
function decomposition(counts:number[],draw:number) {
 const won=counts.slice();won[draw-1]!++;
 for(let p=0;p<9;p++)if(won[p]!>=2){
  const other=won.slice();other[p]!-=2;
  const m=splitMelds(other,2);
  if(m)return `${m.map(v=>v.join("")).join("・")}＋雀頭${p+1}${p+1}`;
 }
 throw Error("No winning decomposition");
}
const seven=enumerate(2).filter(e=>e.waits.length>=3);
const sevenClasses=classRepresentative(seven);
const oldKeys=new Set(SEVEN_SHAPE_PATTERNS.map(p=>rankKey(Array.from({length:9},(_,i)=>p.tiles.filter(t=>t===i+1).length))));
if(oldKeys.size!==19||sevenClasses.length!==47)throw Error("Unexpected seven-shape inventory");
const additional=sevenClasses.filter(e=>!oldKeys.has(rankKey(e.counts))).sort((a,b)=>a.waits.length-b.waits.length||a.counts.join("").localeCompare(b.counts.join(""))).map((e,i)=>{
 const tiles=ranks(e.counts);
 if(findSevenShapeWaits(tiles).join(",")!==e.waits.join(","))throw Error("Seven engine mismatch");
 const triplets=e.counts.filter(c=>c===3).length;
 const category=e.counts.includes(4)?"四枚使い1個":`三枚使い${triplets}個`;
 const hint=e.counts.includes(4)?"4枚使いの牌を暗刻と単独牌に分ける見方も確認。":triplets?"暗刻を固定した形と、雀頭に使う形の両方を確認。":"雀頭候補を変えながら、残りの順子の分け方を確認。";
 return {id:20+i,category,tiles,waits:e.waits,difficulty:"hard",hint,explanation:e.waits.map(d=>`${d}を加えると${decomposition(e.counts,d)}`).join("。")+"。"};
});
writeFileSync("packages/mahjong-core/src/sevenShapeExtendedBank.json",compactBank(additional));
let state=0x7b8d0423;
const rnd=(n:number)=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state/4294967296*n);};
function shuffle<T>(a:T[]){for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j]!,a[i]!]};return a;}
const all=enumerate(4,true);
const classes=classRepresentative(all);
const quotas=[140,180,260,220,120,54,20,5,1];
let selected:Entry[]=[];
console.log("Seven:",{all:enumerate(2).length,multiwait:seven.length,canonical:sevenClasses.length,new:additional.length});
console.log("Chinitsu:",{all:all.length,canonical:classes.length,byWait:quotas.map((_,i)=>classes.filter(e=>e.waits.length===i+1).length)});
for(let index=0;index<quotas.length;index++){
 let pool=classes.filter(e=>e.waits.length===index+1).sort((a,b)=>a.counts.join("").localeCompare(b.counts.join("")));
 let take=quotas[index]!;if(pool.length<take)throw Error("Insufficient quota "+(index+1)+": "+pool.length);
 selected.push(...shuffle(pool).slice(0,take));
}
selected=shuffle(selected);
for(const e of selected)if(findChinitsuWaits13(e.counts).join(",")!==e.waits.join(","))throw Error("Chinitsu engine mismatch: "+e.counts);
writeFileSync("packages/mahjong-core/src/chinitsuTrainingBank.json",compactBank(selected.map(e=>({hand:ranks(e.counts).join(""),waits:e.waits}))));
console.log("Wrote",selected.length,"chinitsu questions");
