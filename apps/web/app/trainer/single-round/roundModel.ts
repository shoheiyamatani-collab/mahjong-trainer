import roundBank from "./roundBank.json";
import { goodShapePercent } from "../../analysis/mahjong-tool/beta/candidateRanks";
import { analyzeCheckerBeta, emptyCheckerBetaInput, analyzeHandProgress, calculateHandScore, doraFromIndicator, emptyCounts, handProgressShanten, tileIndex, tileName, type Counts34, type HandScoreResult, type Tile } from "@mahjong-trainer/mahjong-core";

export const MAX_DRAWS = 18;

/** Physical tile identity: four numbered copies of each of the 34 types. */
export type PhysicalTile = number;
export const kind = (id: PhysicalTile): Tile => tileName(Math.floor(id / 4));
export function isRed(id: PhysicalTile) {
  return id % 4 === 0 && [4, 13, 22].includes(Math.floor(id / 4));
}
export function countTiles(ids: readonly PhysicalTile[], redOnly = false): Counts34 {
  const counts = emptyCounts();
  for (const id of ids) {
    if (!Number.isInteger(id) || id < 0 || id >= 136) throw Error("牌IDが不正です。");
    if (!redOnly || isRed(id)) counts[Math.floor(id / 4)]!++;
  }
  return counts;
}
export const sortTiles = (ids: readonly PhysicalTile[]) => [...ids].sort((a, b) => a - b);
export interface RoundDeal {
  seed: number;
  concealed: PhysicalTile[];
  indicator: PhysicalTile;
  draws: PhysicalTile[];
  hidden: PhysicalTile[];
}
function shuffle(seed: number) {
  let x = seed >>> 0;
  const next = () => {
    // LCG over uint32; entirely deterministic and independent of player choices.
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
  const tiles = Array.from({length:136}, (_, i) => i);
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j]!, tiles[i]!];
  }
  return tiles;
}
/** Choose the first shuffled deal whose 13-tile hand is 2–4 shanten.
 * The whole draw sequence is fixed at the start; no success-based filtering. */
export function generateRoundDeal(seed: number): RoundDeal {
  if (!Number.isSafeInteger(seed) || seed < 1) throw Error("局の番号が不正です。");
  let deck: PhysicalTile[] = [];
  for (let attempt = 0; attempt < 500; attempt++) {
    deck = shuffle((Math.imul(seed, 0x9e3779b9) + Math.imul(attempt, 0x85ebca6b)) >>> 0);
    const progress = handProgressShanten(countTiles(deck.slice(0, 13)));
    if (progress >= 2 && progress <= 4) break;
    if (attempt === 499) throw Error("練習配牌を作れませんでした。");
  }
  return { seed, concealed: sortTiles(deck.slice(0, 13)), indicator: deck[13]!, draws: deck.slice(14, 14 + MAX_DRAWS), hidden: deck.slice(14 + MAX_DRAWS) };
}
export const ROUND_BANK_SIZE=roundBank.length;
export function canonicalStartingHand(ids:readonly PhysicalTile[]) {
  const counts=countTiles(ids),red=countTiles(ids,true);
  const suits=[0,9,18].map(n=>counts.slice(n,n+9).join("")+":"+red.slice(n,n+9).join("")).sort();
  return suits.join("|")+"|"+counts.slice(27).join("");
}
/** Stable 1-based bank number. The authored hand/indicator/future draws never change. */
export function dealFor(seed:number):RoundDeal {
  if(!Number.isSafeInteger(seed)||seed<1||seed>ROUND_BANK_SIZE)throw Error("局の番号が範囲外です。");
  const bank=roundBank[seed-1]!;
  const used=new Set([...bank.concealed,bank.indicator,...bank.draws]);
  return {seed,concealed:[...bank.concealed],indicator:bank.indicator,draws:[...bank.draws],hidden:Array.from({length:136},(_,i)=>i).filter(id=>!used.has(id))};
}
export const nextRoundNumber=(seed:number)=>seed===ROUND_BANK_SIZE?1:seed+1;
export interface Candidate {
  id: PhysicalTile;
  tile: Tile;
  red: boolean;
  shanten: number;
  ukeireCount: number;
  ukeire: Array<{tile: Tile; remaining:number}>;
  dora: number;
  averagePoints?: number | null;
  goodShapeRate?: number | null;
}
export interface TurnRecord {
  drawIndex: number;
  draw: PhysicalTile;
  hand: PhysicalTile[];
  riverBefore: PhysicalTile[];
  selected: Candidate;
  candidates: Candidate[];
  bestShanten: number;
  bestUkeire: number;
  feedback: DiscardFeedback;
}
export interface RoundState {
  deal: RoundDeal;
  concealed: PhysicalTile[];
  river: PhysicalTile[];
  drawIndex: number;
  phase: "choose" | "review" | "won" | "exhausted";
  records: TurnRecord[];
  win: HandScoreResult | null;
}
export const currentDraw = (state: RoundState) => state.deal.draws[state.drawIndex]!;
export function currentHand(state: RoundState) {
  return state.phase === "choose" || state.phase === "won" ? [...state.concealed, currentDraw(state)] : [...state.concealed];
}
export function totalDora(ids: readonly PhysicalTile[], indicator: PhysicalTile) {
  const bonus = doraFromIndicator(kind(indicator));
  return ids.reduce((n, id) => n + Number(kind(id) === bonus) + Number(isRed(id)), 0);
}
function enterDraw(state: RoundState): RoundState {
  const hand = [...state.concealed, currentDraw(state)];
  const counts = countTiles(hand);
  if (handProgressShanten(counts) !== -1) return {...state, phase: "choose"};
  // This is a closed self draw. No riichi, ippatsu, artificial haitei or honba.
  const win = calculateHandScore({
    counts, winningTile: kind(currentDraw(state)), isDealer:false, winMethod:"tsumo",
    roundWind:"東", seatWind:"南", dora:totalDora(hand, state.deal.indicator),
  });
  return {...state, phase:"won", win};
}
export function startRound(seed = 1): RoundState {
  const deal = dealFor(seed);
  return enterDraw({deal, concealed:deal.concealed, river:[], drawIndex:0, phase:"choose", records:[], win:null});
}
export function candidateAnalysis(state: RoundState): Candidate[] {
  if (state.phase !== "choose") return [];
  const hand = currentHand(state);
  const known = countTiles([...hand, ...state.river, state.deal.indicator]);
  // A non-red duplicate yields exactly the same decision. Red and ordinary fives stay separate.
  const distinct = new Map<string, PhysicalTile>();
  for (const id of hand) distinct.set(kind(id) + (isRed(id) ? "r" : "n"), id);
  return [...distinct.values()].map(id => {
    const after = hand.filter(tile => tile !== id);
    const p = analyzeHandProgress(countTiles(after), 0, known);
    return {id, tile:kind(id), red:isRed(id), shanten:p.shanten, ukeireCount:p.ukeireCount, ukeire:p.ukeire, dora:totalDora(after, state.deal.indicator)};
  }).sort((a,b) => a.shanten-b.shanten || b.ukeireCount-a.ukeireCount || b.dora-a.dora || a.id-b.id);
}
/** Conditional hand value, not EV: beta default red/riichi self-draw with expected ura; known tiles only.
 * Same-shanten tenpai and one-shanten scores are available; farther from tenpai stays unestimated. */
export function evaluateCandidateValues(state: RoundState, candidates: Candidate[]): Candidate[] {
  if (!candidates.some(c=>c.shanten<=1)) return candidates;
  const hand=currentHand(state), river=state.river, indicators=[state.deal.indicator];
  const beta=analyzeCheckerBeta({...emptyCheckerBetaInput(),hand:countTiles(hand),river:countTiles(river),indicators:countTiles(indicators),
    roundWind:"東",seatWind:"南",draws:Math.max(0,MAX_DRAWS-state.drawIndex-1),estimateUra:true,
    redFives:{hand:countTiles(hand,true),visible:emptyCounts(),river:countTiles(river,true),indicators:countTiles(indicators,true)}});
  return candidates.map(c=>{const b=beta.find(x=>x.discard===c.tile && Boolean(x.discardRed)===c.red);
    return {...c,averagePoints:c.shanten===0?b?.redAverages?.withRed.tsumoRiichi??null:c.shanten===1?b?.oneShanten?.withRedAverage??null:null,goodShapeRate:c.shanten===1&&b?.oneShanten?goodShapePercent(b.oneShanten.draws):null};});
}
export type DiscardGrade = "good" | "near" | "poor";
export interface DiscardFeedback { grade: DiscardGrade; reason: string; recommended: Candidate }
export const GRADE_SYMBOL: Record<DiscardGrade,string>={good:"○",near:"△",poor:"×"};
const comparable=(a:Candidate,b:Candidate)=>a.shanten===b.shanten&&a.averagePoints!=null&&b.averagePoints!=null;
const significantValue=(a:Candidate,b:Candidate)=>comparable(a,b)&&a.averagePoints!-b.averagePoints!>=Math.max(1000,b.averagePoints!*.2);
const sameTile=(a:Candidate,b:Candidate)=>a.tile===b.tile && a.red===b.red;
/** Conservative educational grade, not a fully modeled optimal match decision. */
export function baseDiscardGrade(selected: Candidate, candidates: Candidate[]): DiscardFeedback {
  const speed=[...candidates].sort((a,b)=>a.shanten-b.shanten||b.ukeireCount-a.ukeireCount||b.dora-a.dora||(b.averagePoints??0)-(a.averagePoints??0)||a.id-b.id);
  const best=speed[0]!;
  const normalTwin=selected.red?speed.find(c=>c.tile===selected.tile&&!c.red):undefined;
  const result=(grade:DiscardGrade,reason:string,recommended=best):DiscardFeedback=>({grade,reason,recommended});
  if(normalTwin&&normalTwin.dora>selected.dora) return result("poor","通常牌切りで赤ドラを残せます。",normalTwin);
  if(selected.shanten>best.shanten) return result("near",`比較候補より${selected.shanten-best.shanten}シャンテン戻り`);
  const sameStage=speed.filter(c=>c.shanten===selected.shanten&&!sameTile(c,selected));
  const loss=best.ukeireCount-selected.ukeireCount;
  const beat=sameStage.find(c=>c.ukeireCount>=selected.ukeireCount&&comparable(c,selected)&&c.averagePoints!>=selected.averagePoints!&&
    (significantValue(c,selected)||(c.ukeireCount-selected.ukeireCount>=6&&(c.ukeireCount-selected.ukeireCount)/Math.max(1,c.ukeireCount)>=.35)));
  if(beat) return result("poor","受け入れ・平均打点で優位なし",beat);
  const valueOption=sameStage.filter(c=>(comparable(c,selected)&&c.averagePoints!-selected.averagePoints!>=Math.max(100,selected.averagePoints!*.03))||(!comparable(c,selected)&&c.dora>selected.dora)).sort((a,b)=>(b.averagePoints??0)-(a.averagePoints??0)||b.dora-a.dora||b.ukeireCount-a.ukeireCount)[0];
  const valueAdvantage=selected.dora>best.dora||significantValue(selected,best)||(comparable(selected,best)&&selected.averagePoints!>best.averagePoints!);
  if(loss===0&&!valueOption) return result("good","受け入れ最大・価値も良好",selected);
  if(loss===0&&valueOption) return result("near","受け入れは最大。打点・ドラと比較",valueOption);
  if(valueAdvantage) return result("near",`受け入れ${loss}牌差、打点・ドラに優位`);
  if(!comparable(best,selected)&&loss>=6&&loss/Math.max(1,best.ukeireCount)>=.35&&best.dora>=selected.dora) return result("poor",`受け入れ${loss}牌減・保有ドラに優位なし`);
  return result("near",`同シャンテンで受け入れ${loss}牌差`);
}
/** Keep at least one defensible benchmark in every legal candidate set.
 * Never promote a poor choice: only an otherwise plausible, speed-leading alternative.
 * The original score tradeoff and recommendation remain visible. */
export function gradeDiscard(selected: Candidate, candidates: Candidate[]): DiscardFeedback {
  const original=baseDiscardGrade(selected,candidates);
  if(original.grade!=="near")return original;
  const evaluated=candidates.map(candidate=>({candidate,feedback:baseDiscardGrade(candidate,candidates)}));
  if(evaluated.some(x=>x.feedback.grade==="good"))return original;
  const compareReference=(a:Candidate,b:Candidate)=>a.shanten-b.shanten||b.ukeireCount-a.ukeireCount||
    Math.round(b.averagePoints??-1)-Math.round(a.averagePoints??-1)||b.dora-a.dora;
  const reference=evaluated.filter(x=>x.feedback.grade==="near").map(x=>x.candidate).sort((a,b)=>compareReference(a,b)||a.id-b.id)[0];
  // Equally good visible metrics share the benchmark; arbitrary tile identity must not decide a grade.
  if(!reference||compareReference(selected,reference)!==0)return original;
  return {...original,grade:"good",reason:"速度優先の基準打牌。打点差も比較"};
}
export function finalizeDiscard(state: RoundState, id: PhysicalTile): RoundState {
  if (state.phase !== "choose") throw Error("打牌できる状態ではありません。");
  const hand = currentHand(state);
  if (!hand.includes(id)) throw Error("手牌にない牌です。");
  const candidates = evaluateCandidateValues(state, candidateAnalysis(state));
  const corresponding = candidates.find(c => c.tile === kind(id) && c.red === isRed(id));
  if (!corresponding) throw Error("打牌候補がありません。");
  const selected = {...corresponding, id};
  const record: TurnRecord = { drawIndex:state.drawIndex, draw:currentDraw(state), hand, riverBefore:[...state.river], selected, candidates,
    bestShanten:candidates[0]!.shanten, bestUkeire:candidates[0]!.ukeireCount, feedback:gradeDiscard(selected,candidates) };
  return {...state, concealed:sortTiles(hand.filter(tile => tile !== id)), river:[...state.river,id], records:[...state.records,record], phase:"review"};
}
export function advanceDraw(state: RoundState): RoundState {
  if (state.phase !== "review") throw Error("打牌後のみ進めます。");
  if (state.drawIndex + 1 >= MAX_DRAWS) return {...state, phase:"exhausted"};
  return enterDraw({...state, drawIndex:state.drawIndex + 1});
}
export function checkerHref(record: TurnRecord, indicator: PhysicalTile) {
  // The exact pre-discard snapshot, not the hand after the next draw.
  const hand = record.hand, river = record.riverBefore, indicators = [indicator];
  return "/analysis/mahjong-tool/beta?" + new URLSearchParams({
    hand:countTiles(hand).join(","), river:countTiles(river).join(","), indicators:countTiles(indicators).join(","),
    redhand:countTiles(hand,true).join(","), redriver:countTiles(river,true).join(","), redindicators:countTiles(indicators,true).join(","),
    round:"東", seat:"南", draws:String(MAX_DRAWS - record.drawIndex - 1), strategy:"riichi",
  });
}
export function speedStatus(r: TurnRecord) {
  if (r.selected.shanten > r.bestShanten) return "シャンテンを戻した一打";
  if (r.selected.ukeireCount === r.bestUkeire) return "受け入れ最大の一打";
  return "同シャンテンの別の一打";
}
