/** Build a compact, reproducible diagnosis pool from the existing validated banks.
 * pnpm dlx tsx scripts/generate-skill-diagnosis.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parseHand, countsToTiles } from "../packages/mahjong-core/src/tiles";
import { parseBeginnerIishantenHand, parseBeginnerIishantenTile } from "../packages/mahjong-core/src/beginnerIishanten";
import { analyzeDiscards } from "../packages/mahjong-core/src/analyzer";
import { SEVEN_SHAPE_PATTERNS, findSevenShapeWaits } from "../packages/mahjong-core/src/sevenShapes";
import { parseChinitsuHand, findChinitsuWaits13 } from "../packages/mahjong-core/src/chinitsu";
import { calculateScore } from "../packages/mahjong-core/src/scoring";
import { calculateHandScore } from "../packages/mahjong-core/src/handScore";
import efficiencyBank from "../packages/mahjong-core/src/beginnerIishantenBank.json";
import valueBank from "../apps/web/app/trainer/highest-score/questionBank.json";
import waitsBank from "../packages/mahjong-core/src/chinitsuTrainingBank.json";
import scoreBank from "../apps/web/app/trainer/scoreQuestionAdditions.json";
import type { DiagnosisDifficulty, DiagnosisQuestion } from "../apps/web/app/trainer/skill-diagnosis/types";

const filename=new URL("../apps/web/app/trainer/skill-diagnosis/diagnosisBank.json",import.meta.url);
// Preserve the original bank records, IDs and order.
const pool: DiagnosisQuestion[] = (JSON.parse(readFileSync(filename,"utf8")) as DiagnosisQuestion[]).slice(0,144);
if(pool.length!==144)throw new Error("Original diagnosis bank missing");
const legacy = new Set(pool.map(q=>q.id));
const size = 100;
const tiers: DiagnosisDifficulty[] = ["basic", "standard", "advanced"];
function hash(key: string): number {
  let n = 2166136261;
  for (const char of key) n = Math.imul(n ^ char.charCodeAt(0), 16777619) >>> 0;
  return n;
}
function pick<T>(items: T[], key: (item: T) => string, count = size): T[] {
  if (items.length < count) throw new Error("Not enough verified source items: " + items.length);
  return [...items].sort((a,b) => hash(key(a)) - hash(key(b)) || key(a).localeCompare(key(b), "en")).slice(0,count);
}
const name = (tile: string) => /^[1-9][mps]$/.test(tile) ? tile[0] + ({m:"萬",p:"筒",s:"索"}[tile[1]!] ?? "") : tile;
const fmt = (n: number) => n.toLocaleString("ja-JP");
const label = (p: readonly number[], dealer: boolean, method: string) => method === "ron" ? fmt(p[0]!) + "点" : dealer ? fmt(p[0]!) + "オール" : "子" + fmt(p[0]!) + " / 親" + fmt(p[1]!);

const efficiencyGap = (q: typeof efficiencyBank[number]) => {
  const scores = q.metrics.map(m => m.tiles).sort((a,b)=>b-a);
  return scores[0]! - scores[1]!;
};
const valueGap = (q: typeof valueBank[number]) => {
  const scores = q.choices.map(m=>m.average).sort((a,b)=>b-a);
  return (scores[0]! - scores[1]!) / scores[0]!;
};
for (const [index,difficulty] of tiers.entries()) {
  const missing = size - 12;
  const eligible = efficiencyBank.filter(q => !legacy.has("efficiency-"+q.hand) && (index===0 ? efficiencyGap(q)>=10 : index===1 ? efficiencyGap(q)>=6 && efficiencyGap(q)<10 : efficiencyGap(q)<6));
  for (const q of pick(eligible, q=>q.hand,missing)) {
    const counts = parseBeginnerIishantenHand(q.hand), choices=q.choices.map(parseBeginnerIishantenTile), answer=parseBeginnerIishantenTile(q.answer), results = analyzeDiscards(counts, {includeTenpaiDetails:false}).filter(x=>choices.includes(x.discard));
    if (results.length!==3 || results.some(x=>x.afterDiscardShanten!==1) || results.sort((a,b)=>b.ukeireTiles-a.ukeireTiles)[0]?.discard!==answer || results[0]!.ukeireTiles===results[1]!.ukeireTiles) throw new Error("Invalid effort source "+q.hand);
    pool.push({
      id: "efficiency-"+q.hand, category:"efficiency", difficulty, source:"beginner-iishanten", sourceKey:q.hand,
      hand:countsToTiles(counts), prompt:"聴牌への受け入れ枚数が最も多い打牌は？",
      conditions:["門前・通常形の一向聴", "見えている牌は自分の手牌と打牌のみ"],
      choices, correct:[answer], multi:false,
      explanation: q.metrics.slice().sort((a,b)=>b.tiles-a.tiles).map(m=>name(parseBeginnerIishantenTile(m.discard))+"切り："+m.types+"種"+m.tiles+"枚").join("、")+"。候補はすべて一向聴を維持します。"
    });
  }
  const usedValue=new Set(pool.filter(q=>q.category==="value").map(q=>q.sourceKey));
  const eligibleValue = valueBank.filter(q=>!usedValue.has(q.notation+"/"+q.indicator) && (index===0 ? valueGap(q)>=.18 : index===1 ? valueGap(q)>=.12 : valueGap(q)<.12));
  // Reserve the widest score gaps for the easiest missing slots.
  const chosenValue = index===0 ? [...eligibleValue].sort((a,b)=>valueGap(b)-valueGap(a)||hash(a.notation)-hash(b.notation)).slice(0,missing) : pick(eligibleValue,q=>q.notation+"/"+q.indicator,missing);
  if(chosenValue.length!==missing)throw new Error("Not enough distinct value questions");
  for (const q of chosenValue) {
    const ordered=q.choices.slice().sort((a,b)=>b.average-a.average);
    if (ordered.length!==3 || ordered.some(c=>c.shanten!==1) || ordered[0]!.average===ordered[1]!.average) throw new Error("Invalid value source");
    pool.push({
      id:"value-"+q.notation+"-"+q.indicator,category:"value",difficulty,source:"highest-score",sourceKey:q.notation+"/"+q.indicator,
      hand:countsToTiles(parseHand(q.notation)), indicator:q.indicator, prompt:"この条件で平均打点が最も高い打牌は？",
      conditions:["東場・南家", "赤あり・リーチ後ツモ和了、裏ドラ込み", "すべて一向聴を維持"],
      choices:q.choices.map(c=>c.tile),correct:[ordered[0]!.tile],multi:false,
      explanation:ordered.map(c=>name(c.tile)+"切り：約"+fmt(c.average)+"点（受け入れ"+c.ukeire+"枚）").join("、")+"。平均打点の推定値で、実戦の最善打牌や和了率を示すものではありません。"
    });
  }
  if (index===0) {
    const seven = SEVEN_SHAPE_PATTERNS.filter(q=>q.difficulty!=="hard"&&!legacy.has("seven-"+q.id));
    for (const q of pick(seven,q=>String(q.id),Math.min(missing,seven.length))) {
      const suit=["m","p","s"][q.id%3]!;
      if (JSON.stringify(findSevenShapeWaits(q.tiles))!==JSON.stringify(q.waits)) throw new Error("Invalid seven source "+q.id);
      const names=q.waits.map(n=>String(n)+suit);
      pool.push({id:"seven-"+q.id,category:"waits",difficulty,source:"seven-shape",sourceKey:String(q.id),
        hand:q.tiles.map(n=>String(n)+suit),prompt:"この7枚形の待ち牌をすべて選ぶ",
        conditions:["残りの2面子は完成済み", "2面子＋雀頭が完成する牌の種類"],choices:Array.from({length:9},(_,i)=>String(i+1)+suit),correct:names,multi:true,
        explanation:"正解は"+names.map(name).join("・")+"。"+q.explanation});
    }
  }
  {
    const missingWaits=size-pool.filter(q=>q.category==="waits"&&q.difficulty===difficulty).length;
    const eligibleWaits=waitsBank.filter(q=>!legacy.has("chinitsu-"+q.hand) && (index===0 ? q.waits.length===1 : index===1 ? q.waits.length>=2 && q.waits.length<=3 : q.waits.length>=4 && q.waits.length<=6));
    for (const q of pick(eligibleWaits,q=>q.hand,missingWaits)) {
      const suit=["m","p","s"][hash(q.hand)%3]!;
      if (JSON.stringify(findChinitsuWaits13(parseChinitsuHand(q.hand,13)))!==JSON.stringify(q.waits)) throw new Error("Invalid chinitsu source");
      const names=q.waits.map(n=>String(n)+suit);
      pool.push({id:"chinitsu-"+q.hand,category:"waits",difficulty,source:"chinitsu",sourceKey:q.hand,
        hand:q.hand.split("").map(n=>n+suit),prompt:"アガリ牌をすべて選ぶ",
        conditions:["門前・清一色（七対子も含む）", "手牌だけを見て待ちを数える"],choices:Array.from({length:9},(_,i)=>String(i+1)+suit),correct:names,multi:true,
        explanation:"正解は"+names.map(name).join("・")+"（"+names.length+"種類）。雀頭の位置を変えながら4面子＋雀頭、または七対子の完成形を確認しましょう。"});
    }
  }
  const scores = index===2 ? scoreBank.hard : scoreBank.beginner;
  const eligibleScore=scores.filter(q => index===0 ? !q.melds?.length && (q.expectedFu??0)<=40 && q.expectedHan<=3 : index===1 ? (q.melds?.length??0)>0 || (q.expectedFu??0)>40 || q.expectedHan>=4 : (q.expectedFu??0)>=40 && q.expectedHan<=5);
  // Include both kinds of win and both parent roles in each band's compact pool.
  const selectedScore = [true,false].flatMap(dealer=>["ron","tsumo"].flatMap(method=>{
    const group=eligibleScore.filter(q=>q.isDealer===dealer && q.winMethod===method && !legacy.has("scoring-"+q.id));
    // Keep family and meld patterns varied by running a round-robin across families.
    const families=new Map<string,typeof group>();
    for(const q of [...group].sort((a,b)=>hash(a.id)-hash(b.id))){
      const family=q.id.replace(/-\d+$/,"");
      families.set(family,[...(families.get(family)??[]),q]);
    }
    const selected: typeof group=[];
    const need=25-3;
    while(selected.length<need){
      let added=false;
      for(const items of families.values()){
        const q=items.shift();if(!q)continue;selected.push(q);added=true;
        if(selected.length===need)break;
      }
      if(!added)throw new Error("Not enough distinct score questions");
    }
    return selected;
  }));
  for (const q of selectedScore) {
    const counts=parseHand(q.tiles.join(" "));
    const result=calculateHandScore({counts,melds:(q.melds??[]) as Parameters<typeof calculateHandScore>[0]["melds"],winningTile:q.winningTile,isDealer:q.isDealer,winMethod:q.winMethod as "ron"|"tsumo",roundWind:q.roundWind,seatWind:q.seatWind,riichi:q.riichi,dora:q.dora});
    const s=result.score;
    if(s.totalPoints!==q.oracle.total || s.han!==q.expectedHan || s.fu!==q.expectedFu || JSON.stringify(s.payments.map(p=>p.points))!==JSON.stringify(q.oracle.payments)) throw new Error("Unverified score source "+q.id);
    const correct=label(q.oracle.payments,q.isDealer,q.winMethod);
    const labels = new Map<string,number>();
    for (let han=1;han<=12;han++) for(const fu of [20,25,30,40,50,60,70,80,90,100,110]) {
      if(fu===20&&(q.winMethod!=="tsumo"||han<2))continue;
      if(fu===25&&(han<2||(q.winMethod==="tsumo"&&han<3)))continue;
      const other=calculateScore({han,fu,isDealer:q.isDealer,winMethod:q.winMethod as "ron"|"tsumo"});
      labels.set(label(other.payments.map(p=>p.points),q.isDealer,q.winMethod),other.totalPoints);
    }
    const candidates=[...labels].sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
    const pos=candidates.indexOf(correct);
    if(pos<0) throw new Error("Correct point value missing");
    const start=Math.min(Math.max(0,pos-1),candidates.length-4);
    const choices=candidates.slice(start,start+4);
    if(!choices.includes(correct)||new Set(choices).size!==4)throw new Error("Invalid score options");
    const hand=countsToTiles(counts);
    hand.splice(hand.indexOf(q.winningTile),1);
    pool.push({id:"scoring-"+q.id,category:"scoring",difficulty,source:index===2?"score-hard":"score-beginner",sourceKey:q.id,hand,
      winningTile:q.winningTile,melds:q.melds??[],prompt:"この手の支払い点数は？",
      conditions:[q.roundWind+"場・"+q.seatWind+"家",q.isDealer?"親":"子",q.winMethod==="ron"?"ロン":"ツモ", q.riichi?"リーチあり":"リーチなし","ドラ合計 "+q.dora,"本場・供託なし"],
      choices,correct:[correct],multi:false,
      explanation:q.oracle.yaku.map(([y,h])=>y+" "+h+"翻").join("・")+"。"+s.han+"翻"+(s.fu===null?"":s.fu+"符")+"、"+correct+"。"});
  }
}

writeFileSync(filename,JSON.stringify(pool,null,2)+"\n","utf8");
console.log("Diagnosis bank:",pool.length);
for(const difficulty of tiers) for(const category of ["efficiency","value","waits","scoring"]) console.log(category,difficulty,pool.filter(q=>q.category===category&&q.difficulty===difficulty).length);
