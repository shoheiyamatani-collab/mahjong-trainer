import { analyzeHandProgress, handProgressShanten } from "./handProgress";
import { calculateHandScore, type HandScoreResult } from "./handScore";
import { doraFromIndicator } from "./recommendation/features";
import { emptyCounts, parseHand, sumCounts, tileIndex, tileName, validateCounts, type Counts34, type Tile } from "./tiles";

export const CHECKER_BETA_MODEL = "closed-tsumo-v1";
export interface CheckerBetaInput {
  hand: Counts34; visible: Counts34; river: Counts34; indicators: Counts34;
  roundWind: Tile; seatWind: Tile; draws: number;
  redFives?: { hand: Counts34; visible: Counts34; river: Counts34; indicators: Counts34 };
}
export interface BetaWinScore { dama: HandScoreResult | null; riichi: HandScoreResult }
export interface BetaRedWait {
  red: boolean; remaining: number; ron: BetaWinScore; tsumo: BetaWinScore;
}
export type BetaAverages = Record<"ronDama" | "ronRiichi" | "tsumoDama" | "tsumoRiichi", number | null>;
export interface BetaWait {
  tile: Tile; remaining: number; furiten: boolean;
  ron: BetaWinScore; tsumo: BetaWinScore;
  redComparison?: BetaRedWait[];
}
export interface BetaMetric {
  horizon: number; winProbability: number; averageWinPoints: number | null;
  expectedWinPoints: number;
}
export interface BetaCandidate {
  discard: Tile | null; shanten: number; ukeire: Array<{ tile: Tile; remaining: number }>;
  ukeireCount: number; waits: BetaWait[]; furiten: boolean; metric: BetaMetric | null;
  discardRed?: boolean; redAverages?: { noRed: BetaAverages; withRed: BetaAverages };
}

const WINDS = ["東", "南", "西", "北"] as const;
const FIVE_INDICES = [4, 13, 22];

/** 0m/0p/0s denotes the single red five of that suit; 5 is an ordinary five. */
export function parseRedHand(text: string): { counts: Counts34; red: Counts34 } {
  const red = emptyCounts();
  const normalized = text.replace(/([0-9]+)([mps])/g, (_, digits: string, suit: string) => {
    const count = [...digits].filter(d => d === "0").length;
    if (count) red[tileIndex(`5${suit}`)]! += count;
    return `${digits.replace(/0/g, "5")}${suit}`;
  });
  return { counts: parseHand(normalized), red };
}

/** Probability of at least one hit in draws without replacement. */
export function fixedWaitProbability(total: number, hits: number, draws: number): number {
  if (![total, hits, draws].every(Number.isSafeInteger) || total < 0 || hits < 0 || hits > total || draws < 0) {
    throw new Error("未見枚数とツモ回数が不正です。");
  }
  let miss = 1;
  for (let n = 0; n < Math.min(draws, total); n++) {
    if (total - n <= hits) return 1;
    miss *= (total - hits - n) / (total - n);
  }
  return 1 - miss;
}

function validate(input: CheckerBetaInput): Counts34 {
  validateCounts(input.hand); validateCounts(input.visible); validateCounts(input.river); validateCounts(input.indicators);
  if (![13, 14].includes(sumCounts(input.hand))) throw new Error("手牌は13枚または14枚にしてください。");
  if (!WINDS.includes(input.roundWind as typeof WINDS[number]) || !WINDS.includes(input.seatWind as typeof WINDS[number])) throw new Error("場風・自風が不正です。");
  if (!Number.isInteger(input.draws) || input.draws < 0 || input.draws > 18) throw new Error("残りツモ回数は0〜18回です。");
  if (sumCounts(input.indicators) > 5) throw new Error("ドラ表示牌は5枚までです。");
  const known = input.hand.map((n, i) => n + input.visible[i]! + input.river[i]! + input.indicators[i]!);
  validateCounts(known);
  if (input.redFives) {
    const parts = ["hand", "visible", "river", "indicators"] as const;
    for (const part of parts) {
      const red = input.redFives[part]; validateCounts(red);
      if (red.some((n, i) => n > 0 && (!FIVE_INDICES.includes(i) || n > input[part][i]!))) throw new Error("赤牌の入力が不正です。");
    }
    for (const i of FIVE_INDICES) {
      const red = parts.reduce((n, part) => n + input.redFives![part][i]!, 0);
      if (red > 1 || known[i]! - red > 3) throw new Error(`${tileName(i)}は赤1枚・通常3枚です。赤5を0で入力してください。`);
    }
  }
  return known;
}

function scoreWait(hand: Counts34, tile: Tile, input: CheckerBetaInput, riichi: boolean, winMethod: "ron" | "tsumo", redDora = 0): HandScoreResult | null {
  const counts = hand.slice(); counts[tileIndex(tile)]!++;
  const dora = input.indicators.reduce((sum, n, i) => sum + n * counts[tileIndex(doraFromIndicator(tileName(i)))]!, 0);
  try {
    const result = calculateHandScore({ counts, winningTile: tile, winMethod, riichi, dora: dora + redDora,
      isDealer: input.seatWind === "東", roundWind: input.roundWind, seatWind: input.seatWind });
    if (redDora && result.yaku.some(y => y.name === "ドラ")) {
      result.yaku = result.yaku.flatMap(y => y.name !== "ドラ" ? [y] : [
        ...(dora ? [{ name: "ドラ", han: dora }] : []), { name: "赤ドラ", han: redDora }
      ]);
    }
    return result;
  } catch (error) {
    if (error instanceof Error && error.message === "役がありません。") return null;
    throw error;
  }
}

function waitsFor(hand: Counts34, known: Counts34): Array<{ tile: Tile; remaining: number }> {
  const progress = analyzeHandProgress(hand, 0, known);
  return progress.waits.map(tile => ({ tile, remaining: 4 - known[tileIndex(tile)]! }));
}

function metricFor(waits: BetaWait[], total: number, draws: number): BetaMetric {
  const hits = waits.reduce((n, w) => n + w.remaining, 0);
  const winProbability = fixedWaitProbability(total, hits, draws);
  const averageWinPoints = hits ? waits.reduce((n, w) => n + w.remaining * w.tsumo.riichi.score.totalPoints, 0) / hits : null;
  return { horizon: Math.min(draws, total), winProbability, averageWinPoints,
    expectedWinPoints: winProbability * (averageWinPoints ?? 0) };
}

function tenpaiWaits(hand: Counts34, known: Counts34, river: Counts34, input: CheckerBetaInput, handRed?: Counts34): BetaWait[] {
  const waits = waitsFor(hand, known);
  const furiten = waits.some(w => river[tileIndex(w.tile)]! > 0);
  return waits.map(({ tile, remaining }) => {
    const score = (red: number): Pick<BetaRedWait, "ron" | "tsumo"> => ({
      ron: { dama: scoreWait(hand, tile, input, false, "ron", red), riichi: scoreWait(hand, tile, input, true, "ron", red)! },
      tsumo: { dama: scoreWait(hand, tile, input, false, "tsumo", red), riichi: scoreWait(hand, tile, input, true, "tsumo", red)! }
    });
    const plain = score(0);
    const heldRed = handRed ? sumCounts(handRed) : 0;
    const index = tileIndex(tile);
    const knownRed = input.redFives ? Object.values(input.redFives).reduce((n, part) => n + part[index]!, 0) : 0;
    const redRemaining = FIVE_INDICES.includes(index) && !knownRed && remaining > 0 ? 1 : 0;
    const variants: BetaRedWait[] = handRed ? [
      ...(remaining - redRemaining > 0 ? [{ red: false, remaining: remaining - redRemaining, ...score(heldRed) }] : []),
      ...(redRemaining ? [{ red: true, remaining: 1, ...score(heldRed + 1) }] : [])
    ] : [];
    return { tile, remaining, furiten, ...plain, ...(handRed ? { redComparison: variants } : {}) };
  });
}

function averages(waits: BetaWait[], red: boolean): BetaAverages {
  const result: BetaAverages = { ronDama: null, ronRiichi: null, tsumoDama: null, tsumoRiichi: null };
  for (const key of Object.keys(result) as Array<keyof BetaAverages>) {
    let points = 0, count = 0;
    for (const w of waits) {
      if (key.startsWith("ron") && w.furiten) continue;
      const method = key.startsWith("ron") ? "ron" : "tsumo";
      const kind = key.endsWith("Dama") ? "dama" : "riichi";
      const variants = red ? (w.redComparison ?? []) : [{ remaining: w.remaining, ron: w.ron, tsumo: w.tsumo }];
      for (const v of variants) {
        const score = v[method][kind];
        if (score) { points += score.score.totalPoints * v.remaining; count += v.remaining; }
      }
    }
    result[key] = count ? points / count : null;
  }
  return result;
}

// Enumerate the first draw. On reaching tenpai, discard for the most remaining
// winning tiles; ties use tile order. The second draw is evaluated exactly.
function oneShantenMetric(hand: Counts34, known: Counts34, input: CheckerBetaInput): BetaMetric {
  const total = 136 - sumCounts(known);
  const horizon = Math.min(2, input.draws, total);
  let winProbability = 0, expectedWinPoints = 0;
  if (horizon === 2) for (let i = 0; i < 34; i++) {
    const remaining = 4 - known[i]!;
    if (!remaining) continue;
    const drawn = hand.slice(); drawn[i]!++;
    if (handProgressShanten(drawn) > 0) continue;
    const nextKnown = known.slice(); nextKnown[i]!++;
    let best: Counts34 | null = null, bestHits = -1;
    for (let j = 0; j < 34; j++) {
      if (!drawn[j]) continue;
      const after = drawn.slice(); after[j]!--;
      if (handProgressShanten(after) !== 0) continue;
      const hits = waitsFor(after, nextKnown).reduce((n, w) => n + w.remaining, 0);
      if (hits > bestHits) { best = after; bestHits = hits; }
    }
    if (!best) continue;
    const waits = waitsFor(best, nextKnown);
    for (const wait of waits) {
      if (!wait.remaining) continue;
      const probability = remaining / total * wait.remaining / (total - 1);
      const score = scoreWait(best, wait.tile, input, true, "tsumo")!;
      winProbability += probability;
      expectedWinPoints += probability * score.score.totalPoints;
    }
  }
  return { horizon, winProbability, expectedWinPoints,
    averageWinPoints: winProbability ? expectedWinPoints / winProbability : null };
}

export function analyzeCheckerBeta(input: CheckerBetaInput): BetaCandidate[] {
  const known = validate(input);
  const discards: Array<{ tile: Tile | null; red: boolean }> = sumCounts(input.hand) === 13 ? [{ tile: null, red: false }]
    : input.hand.flatMap((n, i) => {
      const red = input.redFives?.hand[i] ?? 0;
      return [...(n > red ? [{ tile: tileName(i), red: false }] : []), ...(red ? [{ tile: tileName(i), red: true }] : [])];
    });
  return discards.map(({ tile: discard, red: discardRed }) => {
    const hand = input.hand.slice(), river = input.river.slice();
    if (discard) { hand[tileIndex(discard)]!--; river[tileIndex(discard)]!++; }
    const shanten = handProgressShanten(hand);
    const progress = analyzeHandProgress(hand, 0, known);
    const handRed = input.redFives?.hand.slice();
    if (handRed && discard && discardRed) handRed[tileIndex(discard)]!--;
    const waits = shanten === 0 ? tenpaiWaits(hand, known, river, input, handRed) : [];
    const metric = shanten === 0 ? metricFor(waits, 136 - sumCounts(known), input.draws)
      : shanten === 1 ? oneShantenMetric(hand, known, input) : null;
    return { discard, shanten, ukeire: progress.ukeire, ukeireCount: progress.ukeireCount,
      waits, furiten: waits.some(w => w.furiten), metric,
      ...(input.redFives ? { discardRed, ...(shanten === 0 ? { redAverages: { noRed: averages(waits, false), withRed: averages(waits, true) } } : {}) } : {}) };
  });
}

export function emptyCheckerBetaInput(): CheckerBetaInput {
  return { hand: emptyCounts(), visible: emptyCounts(), river: emptyCounts(), indicators: emptyCounts(),
    roundWind: "東", seatWind: "南", draws: 6 };
}
