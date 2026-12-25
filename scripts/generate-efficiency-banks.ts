/** Deterministic, offline generation for the two tile-efficiency training banks.
 * Run with tsx scripts/generate-efficiency-banks.ts from the repo root.
 * Appends to existing checked banks so previous IDs/ordering survive; refuses truncation.
 * No runtime random search is needed for these vetted questions.
 */
const compactBank = (rows: unknown[]) => "[\n" + rows.map((row) => "  " + JSON.stringify(row)).join(",\n") + "\n]\n";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { type DiscardAnalysis } from "../packages/mahjong-core/src/analyzer";
import { beginnerIishantenProblems, parseBeginnerIishantenHand } from "../packages/mahjong-core/src/beginnerIishanten";
import { normalShanten } from "../packages/mahjong-core/src/shanten";
import { parseHand, tileName, tileIndex, type Counts34 } from "../packages/mahjong-core/src/tiles";
import { buildUkeireMaxQuestion, evaluateDifficultUkeireQuestion, isObviousIsolatedTile, middleTileRatio, hasTripletOrNearShape, HARD_UKEIRE_QUESTION_CONFIG, type UkeireMaxQuestion } from "../packages/mahjong-core/src/ukeireMax";
const seedHands = [
  "1223678m3455p899s", "456789m126667p35s", "5m3333678p455678s", "22266679m444457s",
  "117m4555p677899s", "24556678m233678p", "2333567m4589p456s", "111334m7899p3666s",
  "3m4446789p222334s", "7m134556788p2234s", "467778m223p23678s", "5567789m115p1345s",
  "155678m3458889p3s", "55999m4557p34567s", "13357899m567p678s", "234m25p333667899s",
  "5789m224455668p7s", "13555m124567p123s", "77m223444579p789s", "455m34567p112223s",
  "566m3455p1113334s", "66m67899p1234556s", "23m788p234566678s", "2333m2334468p345s",
  "44m23456p1334789s", "255567888m44s777s", "4m2345667p578999s", "1455m2345677p678s",
  "56m44455677p6789s", "2335567m1113458s", "1235m445677p4556s", "456788p23355578s",
  "7889m789p3455899s", "5677m12378p12378s", "55679m234778p789s", "3334m455679p3455s"
];
const source = seedHands.map(parseHand).filter(h => h.reduce((a,b) => a+b,0) === 14);
const target = Number(process.argv[2] ?? 1000);
if(!Number.isSafeInteger(target)||target<7||target>10000) throw new Error("Unexpected target");
let state = 0x673bcc32;
const rnd = (n: number) => {state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state/4294967296*n)};
const shuffle = <T>(a:T[]) => {for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j]!,a[i]!]}return a};
function canonical(counts: Counts34) {
 const blocks=Array.from({length:3},(_,s)=>{const block=counts.slice(s*9,s*9+9); const compact=block.join("").replace(/^0+|0+$/g,"");return [compact,[...compact].reverse().join("")].sort()[0]});
 const honors=counts.slice(27).sort().join("");
 return blocks.sort().join("|")+"|"+honors;
}
function notation(counts: Counts34) {
 let hand="";
 for(const [suit,length,start] of [["m",9,0],["p",9,9],["s",9,18],["z",7,27]] as const){let ranks="";for(let k=0;k<length;k++)ranks+=String(k+1).repeat(counts[start+k]!);if(ranks)hand+=ranks+suit;}
 return hand;
}
function randomHand(useHonors:boolean):Counts34 {
 const max=useHonors?34:27;
 if (rnd(3)===0) {
   const h=Array(34).fill(0) as Counts34;
   const add=(ids:number[])=>{for(const i of ids)h[i]!++;return h.every(c=>c<=4)};
   for(let m=0;m<2;m++){const base=rnd(27);const branch=rnd(3);const start=Math.floor(base/9)*9+Math.min(base%9,6); if(!add(branch===0?[base,base,base]:[start,start+1,start+2]))return randomHand(useHonors)}
   const pair=rnd(max); if(!add([pair,pair]))return randomHand(useHonors);
   for(let n=0;n<3;n++){const v=rnd(27), start=Math.floor(v/9)*9+Math.min(v%9,6);const branch=rnd(3);if(!add(branch===0?[v,v]:[start,start+branch]))return randomHand(useHonors)}

   return h;
 }
 const accepted=useHonors?beginner:hard; const hand=accepted.length>10&&rnd(3)!==0?parseBeginnerIishantenHand(accepted[rnd(accepted.length)]!.hand):source[rnd(source.length)]!.slice();
 let recombined=false;
 if(accepted.length>20&&rnd(2)===0){
   const other=parseBeginnerIishantenHand(accepted[rnd(accepted.length)]!.hand);
   const possible=[] as [number,number][];
   for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      const a=hand.slice(i*9,i*9+9),b=other.slice(j*9,j*9+9);
      if(a.reduce((x,y)=>x+y,0)===b.reduce((x,y)=>x+y,0)&&a.join("")!==b.join(""))possible.push([i,j]);
   }
   if(possible.length){const [i,j]=possible[rnd(possible.length)]!;hand.splice(i*9,9,...other.slice(j*9,j*9+9));recombined=true;}
 }
 for(let k=0,n=recombined?rnd(2):1+rnd(3);k<n;k++){
  const held=hand.flatMap((n,i)=>Array<number>(n).fill(i));const old=held[rnd(held.length)]!;
  hand[old]!--;
  const pool=Array.from({length:max},(_,i)=>i).filter(i=>i!==old&&hand[i]!<4);
  const near=old<27?pool.filter(i=>Math.floor(i/9)===Math.floor(old/9)&&Math.abs(old-i)<=3):[];
  const choices=rnd(2)===0&&near.length?near:pool; hand[choices[rnd(choices.length)]!]!++;
 }
 return hand;
}
type UkeireSeed = { hand:string; best:string[]; types:number; tiles:number; };
type BeginnerSeed = {hand:string; choices:string[]; answer:string; expectedUkeire:number; metrics: Array<{discard:string; types:number; tiles:number; ukeire:string[]}>};
const hardPath="packages/mahjong-core/src/ukeireTrainingBank.json";
const beginnerPath="packages/mahjong-core/src/beginnerIishantenBank.json";
const hard:UkeireSeed[]=existsSync(hardPath)?JSON.parse(readFileSync(hardPath,"utf8")):[];
const beginner:BeginnerSeed[]=existsSync(beginnerPath)?JSON.parse(readFileSync(beginnerPath,"utf8")):[];
if(hard.length>target||beginner.length>target-7)throw Error("Refuse to truncate an existing question bank.");
state=(state ^ Math.imul(hard.length,65537) ^ beginner.length)>>>0;
const seen = new Set<string>(beginnerIishantenProblems.map(p=>canonical(parseBeginnerIishantenHand(p.hand))));
for(const x of hard){const key=canonical(parseHand(x.hand)); if(seen.has(key))throw Error("Duplicate persisted hard hand "+x.hand);seen.add(key)}
for(const x of beginner){const key=canonical(parseBeginnerIishantenHand(x.hand));if(seen.has(key))throw Error("Duplicate persisted beginner hand "+x.hand);seen.add(key)}
const positionDeck:number[]=[];
function nextAnswerPosition():number {
 if(!positionDeck.length){
   const counts=[0,0,0];for(const row of beginner)counts[row.choices.indexOf(row.answer)]!++;
   for(let i=0;i<30;i++){const min=Math.min(...counts),least=[0,1,2].filter(p=>counts[p]===min);const choice=least[rnd(least.length)]!;positionDeck.push(choice);counts[choice]!++}
   shuffle(positionDeck);
 }
 return positionDeck.pop()!;
}
const triedHard=new Set<string>();
const triedBeginner=new Set<string>();
// Only same-shanten discards can be eligible; avoid calculating 2-shanten draws.
function quickRank(counts:Counts34):DiscardAnalysis[]{
 const rows:DiscardAnalysis[]=[];
 for(let discard=0;discard<34;discard++){
  if(!counts[discard])continue;
  const after=counts.slice();after[discard]!--;
  if(normalShanten(after)!==1)continue;
  const ukeire=[] as DiscardAnalysis["ukeire"];
  for(let i=0;i<34;i++){
   if(counts[i]===4)continue;
   // A newly drawn tile can reduce normal shanten only if it can form a
   // pair or taatsu/meld with at least one held tile. Isolated singleton
   // draws cannot improve it.
   if(!after[i] && (i>=27 || ![-2,-1,1,2].some(d=>i+d>=0&&i+d<27&&Math.floor((i+d)/9)===Math.floor(i/9)&&after[i+d]!>0)))continue;
   after[i]!++;if(normalShanten(after)===0)ukeire.push(tileName(i));after[i]!--;
  }
  rows.push({discard:tileName(discard),afterDiscardShanten:1,isIishanten:true,ukeire,ukeireTypes:ukeire.length,ukeireTiles:ukeire.reduce((n,t)=>n+4-counts[tileIndex(t)]!,0),goodShapeTypes:0,goodShapeTiles:0,goodShapeRate:0,superGoodShapeTypes:0,superGoodShapeTiles:0,superGoodShapeRate:0,tenpaiDetails:[]});
 }
 return rows.sort((a,b)=>b.ukeireTiles-a.ukeireTiles||b.ukeireTypes-a.ukeireTypes);
}
function candidate(counts:Counts34, mode:"hard"|"beginner"){
 const key=canonical(counts), tried=mode==="hard"?triedHard:triedBeginner;
 if(seen.has(key)||tried.has(key))return; tried.add(key);
 if(mode==="hard" && (middleTileRatio(counts)<HARD_UKEIRE_QUESTION_CONFIG.minMiddleTileRatio || !hasTripletOrNearShape(counts)))return;
 if(normalShanten(counts)!==1) return;
 const ranked=quickRank(counts);
 if(ranked.length<3)return;
 const first=ranked[0]!;
 if(mode==="hard"){
   if(counts.slice(27).some(Boolean)||first.ukeireTypes<6||first.ukeireTiles-ranked[1]!.ukeireTiles>4)return;
   const pseudo:UkeireMaxQuestion={counts,results:ranked,bestDiscards:ranked.filter(x=>x.ukeireTiles===first.ukeireTiles).map(x=>x.discard),bestUkeireTypes:first.ukeireTypes,bestUkeireTiles:first.ukeireTiles};
   // Fast reject: full calculation may use shape tie-break but should not relax other filters.
   const evaluation=evaluateDifficultUkeireQuestion(pseudo,HARD_UKEIRE_QUESTION_CONFIG);
   if(evaluation.rejectReasons.some(x=>x!=="best_discard_count"))return;
   if(pseudo.bestDiscards.some(tile=>isObviousIsolatedTile(tile,counts)))return;
   const q=pseudo.bestDiscards.length===1&&evaluation.accepted?pseudo:buildUkeireMaxQuestion(counts);
   if(!q||!evaluateDifficultUkeireQuestion(q,HARD_UKEIRE_QUESTION_CONFIG).accepted)return;
   // Ukeire MAX must credit every equal-ukeire discard; do not generate cases
   // where the historical good-shape tie-break would exclude an equally wide answer.
   if(ranked.filter(x=>x.ukeireTiles===first.ukeireTiles).length!==q.bestDiscards.length)return;
   hard.push({hand:notation(counts),best:q.bestDiscards,types:q.bestUkeireTypes,tiles:q.bestUkeireTiles});seen.add(key);
 } else {
   if(first.ukeireTiles-ranked[1]!.ukeireTiles<3 || first.ukeireTypes<4 || tileIndex(first.discard)>=27 || isObviousIsolatedTile(first.discard,counts)) return;
   const alternatives=ranked.slice(1).filter(x=>first.ukeireTiles-x.ukeireTiles<=20 && x.ukeireTiles>5);
   if(alternatives.length<2)return;
   const choiceA=alternatives[0]!, choiceB=alternatives[1+rnd(Math.min(alternatives.length-1,4))]!;
   const toNotation=(x:DiscardAnalysis)=>{const i=tileIndex(x.discard);return i<27?x.discard:String(i-26)+"z"};
   const entries=[first,choiceA,choiceB];
   // Balanced, shuffled answer positions; avoid a predictable A-B-C cycle.
   const wrong=shuffle([choiceA,choiceB]);wrong.splice(nextAnswerPosition(),0,first);
   beginner.push({hand:notation(counts),choices:wrong.map(toNotation),answer:toNotation(first),expectedUkeire:first.ukeireTiles,metrics:entries.map(x=>({discard:toNotation(x),types:x.ukeireTypes,tiles:x.ukeireTiles,ukeire:x.ukeire.map(t=>{const i=tileIndex(t);return i<27?t:String(i-26)+"z"})}))});
   seen.add(key);
 }
}
for (const h of source) if(hard.length<target)candidate(h,"hard");
let attempt=0;
const maxAttempts=target*150;
while((hard.length<target || beginner.length<target-7)&&attempt++<maxAttempts) {
 if(hard.length<target)candidate(randomHand(false),"hard");
 if(beginner.length<target-7)candidate(randomHand(true),"beginner");
 if(attempt%500===0) {
  console.log({attempt,hard:hard.length,beginner:beginner.length+7});
  writeFileSync("packages/mahjong-core/src/ukeireTrainingBank.json",JSON.stringify(hard));
  writeFileSync("packages/mahjong-core/src/beginnerIishantenBank.json",JSON.stringify(beginner));
 }
}
if(hard.length!==target||beginner.length!==target-7)throw Error("Target not met: "+JSON.stringify({hard:hard.length,beginner:beginner.length+7}));
writeFileSync("packages/mahjong-core/src/ukeireTrainingBank.json",compactBank(hard));
writeFileSync("packages/mahjong-core/src/beginnerIishantenBank.json",compactBank(beginner));
console.log({attempt,hard:hard.length,beginner:beginner.length+7});
