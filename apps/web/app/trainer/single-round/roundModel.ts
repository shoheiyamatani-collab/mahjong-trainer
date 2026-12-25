import { analyzeHandProgress, calculateHandScore, doraFromIndicator, emptyCounts, handProgressShanten, tileIndex, tileName, type Counts34, type HandScoreResult, type Tile } from "@mahjong-trainer/mahjong-core";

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
export function dealFor(seed: number): RoundDeal {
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
export interface Candidate {
  id: PhysicalTile;
  tile: Tile;
  red: boolean;
  shanten: number;
  ukeireCount: number;
  ukeire: Array<{tile: Tile; remaining:number}>;
  dora: number;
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
export function finalizeDiscard(state: RoundState, id: PhysicalTile): RoundState {
  if (state.phase !== "choose") throw Error("打牌できる状態ではありません。");
  const hand = currentHand(state);
  if (!hand.includes(id)) throw Error("手牌にない牌です。");
  const candidates = candidateAnalysis(state);
  const corresponding = candidates.find(c => c.tile === kind(id) && c.red === isRed(id));
  if (!corresponding) throw Error("打牌候補がありません。");
  const selected = {...corresponding, id};
  const record: TurnRecord = { drawIndex:state.drawIndex, draw:currentDraw(state), hand, riverBefore:[...state.river], selected, candidates,
    bestShanten:candidates[0]!.shanten, bestUkeire:candidates[0]!.ukeireCount };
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
    round:"東", seat:"南", draws:String(MAX_DRAWS - record.drawIndex - 1),
  });
}
export function speedStatus(r: TurnRecord) {
  if (r.selected.shanten > r.bestShanten) return "シャンテンを戻した一打";
  if (r.selected.ukeireCount === r.bestUkeire) return "受け入れ最大の一打";
  return "同シャンテンの別の一打";
}
