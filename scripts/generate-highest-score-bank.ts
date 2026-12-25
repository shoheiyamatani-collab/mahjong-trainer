/** Deterministic offline bank: `tsx scripts/generate-highest-score-bank.ts 1000`. */
import { analyzeCheckerBeta, emptyCheckerBetaInput, emptyCounts, parseHand, sortedHandText, handProgressShanten, tileName, tileIndex, type Tile, type Counts34 } from '../packages/mahjong-core/src/index';
import { goodShapePercent } from '../apps/web/app/analysis/mahjong-tool/beta/candidateRanks';
import { readFileSync, writeFileSync } from 'node:fs';
const bases = ['445677m4556p5789s','345688m1234p3456s','1223678m3455p899s','456789m126667p35s','5m3333678p455678s','22266679m444457s','24556678m233678p','2333567m4589p456s','111334m7899p3666s','3m4446789p222334s','7m134556788p2234s','467778m223p23678s','5567789m115p1345s','155678m3458889p3s','55999m4557p34567s','13357899m567p678s','234m25p333667899s','5789m224455668p7s','13555m124567p123s','77m223444579p789s','455m34567p112223s','566m3455p1113334s','66m67899p1234556s','23m788p234566678s','2333m2334468p345s','44m23456p1334789s','255567888m44s777s','4m2345667p578999s','56m44455677p6789s','1235m445677p4556s','456788p23355578s','7889m789p3455899s','5677m12378p12378s','55679m234778p789s','3334m455679p3455s'];
type Choice = { tile: Tile; red: boolean; average: number; ukeire: number; types: number; shape: number; shanten: number };
type Question = { notation: string; indicator: Tile; choices: Choice[] };
const bank: Question[] = [];
const seen = new Set<string>();
const target = Number(process.argv[2] ?? '1000');
const bankPath = 'apps/web/app/trainer/highest-score/questionBank.json';
const existing = JSON.parse(readFileSync(bankPath, 'utf8')) as Question[];
if (!Number.isInteger(target) || target < existing.length || target > 10000) throw new Error(`Expected integer target from ${existing.length} to 10000; existing questions cannot be removed`);

// Canonicalization excludes suit-permuted clones of the same concealed hand, not just exact duplicates.
function shapeKey(hand: Counts34) {
  const suits = [hand.slice(0, 9).join(''), hand.slice(9, 18).join(''), hand.slice(18, 27).join('')].sort();
  return [...suits, hand.slice(27).join('')].join('|');
}
const maxBlack = (i: number) => [4, 13, 22].includes(i) ? 3 : 4;
function addQuestion(notation: string, indicator: Tile) {
  const hand = parseHand(notation);
  const key = shapeKey(hand);
  if (seen.has(key) || hand.reduce((n,c)=>n+c,0)!==14 || hand.some((c,i)=>c>maxBlack(i)) || hand[tileIndex(indicator)]! >= maxBlack(tileIndex(indicator))) return false;
  if (handProgressShanten(hand) !== 1) return false;
  let same = 0;
  for (const [i,n] of hand.entries()) if(n>0) { const after = hand.slice(); after[i]!--; if(handProgressShanten(after)===1) same++; }
  if(same<3) return false;
  const input = { ...emptyCheckerBetaInput(), hand, indicators: parseHand(indicator), estimateUra:true, redFives:{hand:emptyCounts(),visible:emptyCounts(),river:emptyCounts(),indicators:emptyCounts()} };
  const candidates = analyzeCheckerBeta(input);
  if (Math.min(...candidates.map(c=>c.shanten))!==1) return false;
  const eligible = candidates.filter(c=>c.shanten===1 && c.discard && (c.oneShanten?.withRedAverage??0)>0).map(c=>({tile:c.discard!, red:!!c.discardRed, average:Math.round(c.oneShanten!.withRedAverage!), ukeire:c.ukeireCount, types:c.ukeire.length, shape: goodShapePercent(c.oneShanten!.draws)!,shanten:c.shanten}));
  eligible.sort((a,b)=>b.average-a.average || b.ukeire-a.ukeire);
  if (eligible.length<3 || eligible[0]!.average-eligible[1]!.average<100) return false;
  const leader=eligible[0]!;
  const speed=[...eligible].sort((a,b)=>b.ukeire-a.ukeire)[0]!;
  const selected=[leader,speed,...eligible].filter((v,k,arr)=>arr.findIndex(a=>a.tile===v.tile)===k).slice(0,3);
  if(selected.length!==3 || selected.some(c=>c.ukeire<12 || !Number.isFinite(c.shape))) return false;
  bank.push({notation,indicator,choices:selected}); seen.add(key);
  return true;
}
// Retain the first 22 familiar questions in their existing order.
for (const [i, notation] of bases.entries()) addQuestion(notation, i===0 ? '4p' : (['4m','4p','4s','2m','6p','7s'][i%6] as Tile));
console.log(`Seeded bank: ${bank.length}`);

// Seeded mutations introduce new blocks, honor pairs, terminal and middle tile shapes;
// selecting distinct canonical shapes ensures the bank isn't only suit-swapped versions.
let state = 0xa6c13f09;
function rnd(n: number) { state = (Math.imul(state, 1664525)+1013904223)>>>0; return Math.floor((state/4294967296)*n); }
const source = bases.map(parseHand);
const limit = 100_000;
let attempts = 0;
while(bank.length<target && attempts++<limit) {
  const hand = source[rnd(source.length)]!.slice();
  const mutations = 1 + rnd(3);
  for(let k=0;k<mutations;k++) {
    const held = hand.flatMap((n,i)=>Array<number>(n).fill(i));
    const old = held[rnd(held.length)]!;
    hand[old]!--;
    // Prefer nearby substitutions half the time, but sample the full tile set too.
    const replacementChoices = Array.from({length:34},(_,i)=>i).filter(i=>i!==old && hand[i]!<maxBlack(i));
    const near = old<27 ? replacementChoices.filter(i=>i<27 && Math.floor(i/9)===Math.floor(old/9) && Math.abs(i-old)<=2) : [];
    const pool = rnd(2)===0 && near.length ? near : replacementChoices;
    hand[pool[rnd(pool.length)]!]!++;
  }
  const indicators = Array.from({length:34},(_,i)=>i).filter(i=>hand[i]!<maxBlack(i));
  const indicator = tileName(indicators[rnd(indicators.length)]!);
  if(addQuestion(sortedHandText(hand),indicator) && bank.length%10===0) console.log(`Generated ${bank.length}/${target}; attempts ${attempts}`);
}
if(bank.length!==target) throw new Error(`Only generated ${bank.length}/${target} after ${attempts} attempts`);
if (JSON.stringify(bank.slice(0, existing.length)) !== JSON.stringify(existing)) throw new Error('Regeneration changed existing questions; no data written');
writeFileSync(bankPath,JSON.stringify(bank,null,2)+'\n');
console.log(`Wrote ${bank.length} unique questions.`);
