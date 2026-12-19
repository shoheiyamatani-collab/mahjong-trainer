import { analyzeHandProgress, handProgressShanten } from "./handProgress";
import { calculateHandScore, type HandScoreResult } from "./handScore";
import { doraFromIndicator } from "./recommendation/features";
import { emptyCounts, parseHand, sumCounts, tileIndex, tileName, validateCounts, type Counts34, type Tile } from "./tiles";

export const CHECKER_BETA_MODEL = "closed-tsumo-v1";
export interface CheckerBetaInput {
  hand: Counts34; visible: Counts34; river: Counts34; indicators: Counts34;
  roundWind: Tile; seatWind: Tile; draws: number;
  estimateUra?: boolean;
  redFives?: { hand: Counts34; visible: Counts34; river: Counts34; indicators: Counts34 };
}
export interface BetaWinScore { dama: HandScoreResult | null; riichi: HandScoreResult; riichiAverage?: number }
export type BetaUraOutcome = { han: number; probability: number };
export interface BetaRedWait {
  red: boolean; remaining: number; ron: BetaWinScore; tsumo: BetaWinScore;
}
export type BetaAverages = Record<"ronDama" | "ronRiichi" | "tsumoDama" | "tsumoRiichi", number | null>;
export interface BetaWait {
  tile: Tile; remaining: number; furiten: boolean;
  ron: BetaWinScore; tsumo: BetaWinScore;
  redComparison?: BetaRedWait[];
  ura?: BetaUraOutcome[];
}
export interface BetaMetric {
  horizon: number; winProbability: number; averageWinPoints: number | null;
  expectedWinPoints: number;
}
export interface BetaNextTenpai {
  discard: Tile; discardRed: boolean;
  waits: Array<{ tile: Tile; remaining: number; averagePoints: number; variants: Array<{ red: boolean; remaining: number; points: number; damaPoints: number | null; ura?: BetaUraOutcome[] }> }>;
  waitCount: number; averagePoints: number | null; damaAveragePoints: number | null;
}
export interface BetaNextDraw {
  tile: Tile; remaining: number; noRed: BetaNextTenpai | null;
  withRed?: Array<{ red: boolean; remaining: number; tenpai: BetaNextTenpai | null }>;
}
export interface BetaOneShanten {
  draws: BetaNextDraw[];
  noRedAverage: number | null; withRedAverage: number | null;
  noRedSamples: number; withRedSamples: number;
  noRedDamaAverage: number | null; withRedDamaAverage: number | null;
  noRedDamaSamples: number; withRedDamaSamples: number;
}
export interface BetaCandidate {
  discard: Tile | null; shanten: number; ukeire: Array<{ tile: Tile; remaining: number }>;
  ukeireCount: number; waits: BetaWait[]; furiten: boolean; metric: BetaMetric | null;
  discardRed?: boolean; redAverages?: { noRed: BetaAverages; withRed: BetaAverages };
  oneShanten?: BetaOneShanten;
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

function scoreWait(hand: Counts34, tile: Tile, input: CheckerBetaInput, riichi: boolean, winMethod: "ron" | "tsumo", redDora = 0, uraDora = 0): HandScoreResult | null {
  const counts = hand.slice(); counts[tileIndex(tile)]!++;
  const dora = input.indicators.reduce((sum, n, i) => sum + n * counts[tileIndex(doraFromIndicator(tileName(i)))]!, 0);
  try {
    const result = calculateHandScore({ counts, winningTile: tile, winMethod, riichi, dora: dora + redDora + uraDora,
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

const DORA_INDEX = Array.from({length: 34}, (_, i) => tileIndex(doraFromIndicator(tileName(i))));
const combinations = (n: number, k: number) => {
  let count = 1;
  for (let i = 1; i <= k; i++) count *= (n - i + 1) / i;
  return count;
};

/** Physical indicator copies sampled uniformly without replacement from the unknown pool. */
export function uraDoraDistribution(winning: Counts34, knownAtWin: Counts34, indicators: number): BetaUraOutcome[] {
  const buckets = [0, 0, 0, 0, 0];
  for (let i = 0; i < 34; i++) buckets[winning[DORA_INDEX[i]!]!]! += 4 - knownAtWin[i]!;
  const denominator = combinations(sumCounts(buckets), indicators);
  if (!denominator) return [];
  const ways = Array.from({ length: indicators + 1 }, () => Array<number>(4 * indicators + 1).fill(0));
  ways[0]![0] = 1;
  for (let han = 0; han <= 4; han++) {
    const copies = buckets[han]!;
    for (let used = indicators - 1; used >= 0; used--) {
      for (let extra = 1; extra <= Math.min(copies, indicators - used); extra++) {
        const choose = combinations(copies, extra);
        for (let totalHan = 0; totalHan <= 4 * used; totalHan++) {
          ways[used + extra]![totalHan + extra * han]! += ways[used]![totalHan]! * choose;
        }
      }
    }
  }
  return ways[indicators]!.flatMap((weight, han) => weight ? [{ han, probability: weight / denominator }] : []);
}

function waitUra(hand: Counts34, known: Counts34, tile: Tile, input: CheckerBetaInput) {
  if (!input.estimateUra) return undefined;
  const index = tileIndex(tile);
  const winning = hand.slice(), atWin = known.slice();
  winning[index]!++; atWin[index]!++;
  return uraDoraDistribution(winning, atWin, Math.max(1, sumCounts(input.indicators)));
}

function expectedRiichi(base: HandScoreResult, ura: BetaUraOutcome[] | undefined, score: (extraHan: number) => number) {
  if (!ura?.length || base.score.limitName === "yakuman") return base.score.totalPoints;
  return ura.reduce((sum, row) => sum + row.probability * (row.han ? score(row.han) : base.score.totalPoints), 0);
}

function waitsFor(hand: Counts34, known: Counts34): Array<{ tile: Tile; remaining: number }> {
  const progress = analyzeHandProgress(hand, 0, known);
  return progress.waits.map(tile => ({ tile, remaining: 4 - known[tileIndex(tile)]! }));
}

function metricFor(waits: BetaWait[], total: number, draws: number): BetaMetric {
  const hits = waits.reduce((n, w) => n + w.remaining, 0);
  const winProbability = fixedWaitProbability(total, hits, draws);
  const averageWinPoints = hits ? waits.reduce((n, w) => n + w.remaining * (w.tsumo.riichiAverage ?? w.tsumo.riichi.score.totalPoints), 0) / hits : null;
  return { horizon: Math.min(draws, total), winProbability, averageWinPoints,
    expectedWinPoints: winProbability * (averageWinPoints ?? 0) };
}

function tenpaiWaits(hand: Counts34, known: Counts34, river: Counts34, input: CheckerBetaInput, handRed?: Counts34): BetaWait[] {
  const waits = waitsFor(hand, known);
  const furiten = waits.some(w => river[tileIndex(w.tile)]! > 0);
  return waits.map(({ tile, remaining }) => {
    const ura = remaining > 0 ? waitUra(hand, known, tile, input) : undefined;
    const scores = (method: "ron" | "tsumo", red: number): BetaWinScore => {
      const riichi = scoreWait(hand, tile, input, true, method, red)!;
      const dama = scoreWait(hand, tile, input, false, method, red);
      const riichiAverage = ura?.length ? expectedRiichi(riichi, ura, han => scoreWait(hand, tile, input, true, method, red, han)!.score.totalPoints) : undefined;
      return { riichi, dama, riichiAverage };
    };
    const score = (red: number): Pick<BetaRedWait, "ron" | "tsumo"> => ({ ron: scores("ron", red), tsumo: scores("tsumo", red) });
    const plain = score(0);
    const heldRed = handRed ? sumCounts(handRed) : 0;
    const index = tileIndex(tile);
    const knownRed = input.redFives ? Object.values(input.redFives).reduce((n, part) => n + part[index]!, 0) : 0;
    const redRemaining = FIVE_INDICES.includes(index) && !knownRed && remaining > 0 ? 1 : 0;
    const variants: BetaRedWait[] = handRed ? [
      ...(remaining - redRemaining > 0 ? [{ red: false, remaining: remaining - redRemaining, ...score(heldRed) }] : []),
      ...(redRemaining ? [{ red: true, remaining: 1, ...score(heldRed + 1) }] : [])
    ] : [];
    return { tile, remaining, furiten, ura, ...plain, ...(handRed ? { redComparison: variants } : {}) };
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
        if (score) { points += (kind === "riichi" ? v[method].riichiAverage ?? score.score.totalPoints : score.score.totalPoints) * v.remaining; count += v.remaining; }
      }
    }
    result[key] = count ? points / count : null;
  }
  return result;
}

// Choose the widest tenpai; ties prefer higher conditional riichi-tsumo points,
// then the original tile order. Weight the resulting tenpai by FIRST-draw copies.
function oneShantenOutcomes(
  hand: Counts34, known: Counts34, input: CheckerBetaInput, handRed: Counts34 | undefined,
  ukeire: BetaCandidate["ukeire"], scoreCache: Map<string, HandScoreResult | null>
): { metric: BetaMetric; oneShanten: BetaOneShanten } {
  const total = 136 - sumCounts(known);
  const horizon = Math.min(2, input.draws, total);
  let winProbability = 0, expectedWinPoints = 0;
  let noRedSum = 0, noRedSamples = 0, withRedSum = 0, withRedSamples = 0;
  let noRedDamaSum = 0, noRedDamaSamples = 0, withRedDamaSum = 0, withRedDamaSamples = 0;
  const branches: BetaNextDraw[] = [];
  const knownRed = input.redFives ? Object.values(input.redFives).reduce((sum, part) =>
    sum.map((n, i) => n + part[i]!), emptyCounts()) : undefined;
  const heldRed = handRed ? sumCounts(handRed) : 0;
  function score(after: Counts34, win: Tile, red: number, riichi: boolean, ura = 0) {
    const key = [after.join(""), win, red, riichi, ura].join(":");
    let result = scoreCache.get(key);
    if (result === undefined) {
      result = scoreWait(after, win, input, riichi, "tsumo", red, ura);
      scoreCache.set(key, result);
    }
    return result;
  }
  for (const { tile, remaining } of ukeire) {
    const i = tileIndex(tile);
    const drawn = hand.slice(); drawn[i]!++;
    const nextKnown = known.slice(); nextKnown[i]!++;
    const widest: Array<{ after: Counts34; discard: Tile; index: number; waits: ReturnType<typeof waitsFor> }> = [];
    let bestHits = 0;
    for (let j = 0; j < 34; j++) {
      if (!drawn[j]) continue;
      const after = drawn.slice(); after[j]!--;
      if (handProgressShanten(after) !== 0) continue;
      const waits = waitsFor(after, nextKnown).filter(w => w.remaining > 0);
      const hits = waits.reduce((n, w) => n + w.remaining, 0);
      if (hits < bestHits) continue;
      if (hits > bestHits) { widest.length = 0; bestHits = hits; }
      widest.push({ after, discard: tileName(j), index: j, waits });
    }
    function choose(redRule: boolean, drawRed: boolean): BetaNextTenpai | null {
      let best: BetaNextTenpai | null = null;
      for (const option of widest) {
        const redsOfDiscardKind = redRule ? handRed![option.index]! + Number(drawRed && i === option.index) : 0;
        // For the same discard kind, keeping a red tile cannot lower the score.
        const discardRed = redsOfDiscardKind > 0 && drawn[option.index] === redsOfDiscardKind;
        const retained = redRule ? heldRed + Number(drawRed) - Number(discardRed) : 0;
        const waits = option.waits.map(w => {
          const index = tileIndex(w.tile);
          const redWin = redRule && FIVE_INDICES.includes(index) && !knownRed![index] && !(drawRed && i === index) ? 1 : 0;
          const ordinary = w.remaining - redWin;
          const variants: BetaNextTenpai["waits"][number]["variants"] = [];
          const ura = waitUra(option.after, nextKnown, w.tile, input);
          const outcome = (red: boolean, remaining: number) => {
            const count = retained + Number(red);
            const base = score(option.after, w.tile, count, true)!;
            return { red, remaining, ura, points: expectedRiichi(base, ura, han => score(option.after, w.tile, count, true, han)!.score.totalPoints),
              damaPoints: score(option.after, w.tile, count, false)?.score.totalPoints ?? null };
          };
          if (ordinary) variants.push(outcome(false, ordinary));
          if (redWin) variants.push(outcome(true, 1));
          const averagePoints = variants.reduce((sum, v) => sum + v.remaining * v.points, 0) / w.remaining;
          return { ...w, averagePoints, variants };
        });
        const averagePoints = bestHits ? waits.reduce((n, w) => n + w.averagePoints * w.remaining, 0) / bestHits : null;
        const dama = waits.flatMap(w => w.variants.filter(v => v.damaPoints != null));
        const damaCopies = dama.reduce((sum, v) => sum + v.remaining, 0);
        const damaAveragePoints = damaCopies ? dama.reduce((sum, v) => sum + v.remaining * v.damaPoints!, 0) / damaCopies : null;
        if (!best || (averagePoints ?? -1) > (best.averagePoints ?? -1)) {
          best = { discard: option.discard, discardRed, waits, waitCount: bestHits, averagePoints, damaAveragePoints };
        }
      }
      return best;
    }
    const noRed = choose(false, false);
    const withRed: BetaNextDraw["withRed"] = knownRed ? [] : undefined;
    if (noRed?.damaAveragePoints != null) { noRedDamaSum += remaining * noRed.damaAveragePoints; noRedDamaSamples += remaining; }
    if (noRed?.averagePoints != null) {
      noRedSamples += remaining;
      noRedSum += remaining * noRed.averagePoints;
      if (horizon === 2) {
        const probability = remaining / total * noRed.waitCount / (total - 1);
        winProbability += probability;
        expectedWinPoints += probability * noRed.averagePoints;
      }
    }
    if (withRed) {
      const redCopies = FIVE_INDICES.includes(i) && !knownRed![i] ? 1 : 0;
      for (const [red, copies] of [[false, remaining - redCopies], [true, redCopies]] as const) {
        if (!copies) continue;
        const tenpai = choose(true, red);
        withRed.push({ red, remaining: copies, tenpai });
        if (tenpai?.damaAveragePoints != null) { withRedDamaSum += copies * tenpai.damaAveragePoints; withRedDamaSamples += copies; }
        if (tenpai?.averagePoints == null) continue;
        withRedSamples += copies;
        withRedSum += copies * tenpai.averagePoints;
      }
    }
    branches.push({ tile, remaining, noRed, withRed });
  }
  return {
    metric: { horizon, winProbability, expectedWinPoints, averageWinPoints: winProbability ? expectedWinPoints / winProbability : null },
    oneShanten: { draws: branches, noRedSamples, withRedSamples,
      noRedAverage: noRedSamples ? noRedSum / noRedSamples : null,
      withRedAverage: withRedSamples ? withRedSum / withRedSamples : null,
      noRedDamaSamples, withRedDamaSamples, noRedDamaAverage: noRedDamaSamples ? noRedDamaSum / noRedDamaSamples : null,
      withRedDamaAverage: withRedDamaSamples ? withRedDamaSum / withRedDamaSamples : null }
  };
}

export function analyzeCheckerBeta(input: CheckerBetaInput): BetaCandidate[] {
  const known = validate(input);
  const scoreCache = new Map<string, HandScoreResult | null>();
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
    const next = shanten === 1 ? oneShantenOutcomes(hand, known, input, handRed, progress.ukeire, scoreCache) : undefined;
    const metric = shanten === 0 ? metricFor(waits, 136 - sumCounts(known), input.draws)
      : next?.metric ?? null;
    return { discard, shanten, ukeire: progress.ukeire, ukeireCount: progress.ukeireCount,
      waits, furiten: waits.some(w => w.furiten), metric, ...(next ? { oneShanten: next.oneShanten } : {}),
      ...(input.redFives ? { discardRed, ...(shanten === 0 ? { redAverages: { noRed: averages(waits, false), withRed: averages(waits, true) } } : {}) } : {}) };
  });
}

export function emptyCheckerBetaInput(): CheckerBetaInput {
  return { hand: emptyCounts(), visible: emptyCounts(), river: emptyCounts(), indicators: emptyCounts(),
    roundWind: "東", seatWind: "南", draws: 6 };
}
