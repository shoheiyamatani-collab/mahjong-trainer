// Keep the expanded data out of the generic core entry point: home and standalone tools do not need it.
import { beginnerIishantenProblems, type BeginnerIishantenProblem } from "./beginnerIishanten";
import { parseChinitsuHand, remainingTilesForChinitsuWaits, type ChinitsuSuit, type ChinitsuWaitQuestion } from "./chinitsu";
import { buildUkeireMaxQuestion, type UkeireMaxQuestion } from "./ukeireMax";
import { parseHand, sortedHandText, SUITS, type Counts34 } from "./tiles";
import beginnerTrainingBank from "./beginnerIishantenBank.json";
import chinitsuTrainingBank from "./chinitsuTrainingBank.json";
import ukeireTrainingBank from "./ukeireTrainingBank.json";

export const CHINITSU_TRAINING_BANK_SIZE = chinitsuTrainingBank.length;
export const UKEIRE_TRAINING_BANK_SIZE = ukeireTrainingBank.length;
let keyedTrainingBank: Array<{ counts: Counts34; key: string }> | undefined;
function randomChinitsuSuit(rng: () => number): ChinitsuSuit {
  return SUITS[Math.floor(rng() * SUITS.length)]!;
}

function trainingTileText(notation: string): string {
  const rank = Number(notation[0]);
  const suit = notation[1];
  if (suit === "z") return ["東", "南", "西", "北", "白", "發", "中"][rank - 1] ?? notation;
  const kanji = suit === "m" ? "萬" : suit === "p" ? "筒" : "索";
  return rank + kanji;
}

/** Original seven hand-authored problems retain their IDs, order, explanations and answers.
 * Additional explanations are derived from the checked choices' exact effective tile sets.
 */
// The expansion is pure data construction; let non-training routes tree-shake it.
export const beginnerIishantenTrainingProblems: BeginnerIishantenProblem[] = /*#__PURE__*/ (() => [
  ...beginnerIishantenProblems,
  ...beginnerTrainingBank.map((entry, index) => {
    const leader = entry.metrics.find((m) => m.discard === entry.answer)!;
    const runners = entry.metrics.filter((m) => m.discard !== entry.answer).sort((a,b) => b.tiles - a.tiles);
    const runner = runners[0]!;
    const added = leader.ukeire.filter((tile) => !runner.ukeire.includes(tile)).map(trainingTileText);
    const lost = runner.ukeire.filter((tile) => !leader.ukeire.includes(tile)).map(trainingTileText);
    const gain = added.length ? `${added.join("・")}が有効牌に加わります。` : "";
    const loss = lost.length ? `一方、${lost.join("・")}は有効牌から外れます。` : "";
    const gap = leader.tiles - runner.tiles;
    const answer = trainingTileText(entry.answer);
    return {
      id: `beginner_iishanten_${String(index + 10).padStart(4,"0")}`,
      title: `${answer}切りの受け入れを比較する`,
      theme: gap <= 5 ? "わずかな受け入れ差を見抜く" : gap <= 10 ? "有効牌の広さを比べる" : "複合形を残せる打牌を考える",
      hand: entry.hand,
      choices: entry.choices,
      answer: entry.answer,
      expectedUkeire: entry.expectedUkeire,
      point: "三つの候補はいずれも一向聴です。聴牌に進む有効牌の種類と残り枚数を比べます。",
      explanation: `${answer}切りは${leader.types}種${leader.tiles}枚。${runners.map((r)=>`${trainingTileText(r.discard)}切りは${r.types}種${r.tiles}枚`).join("、")}です。${trainingTileText(runner.discard)}切りと比べると${gap}枚広く、${gain}${loss}手牌にない牌だけでなく、同じ種類でも残り枚数まで確認すると違いが見えます。`
    };
  })
])();

/** A stratified bank of 1,000 mathematically verified hands. Suit changes do not add to its count. */
export function generateVettedChinitsuQuestion(
  rng: () => number = Math.random,
  suit: ChinitsuSuit = randomChinitsuSuit(rng),
  recentHands: string[] = []
): ChinitsuWaitQuestion {
  const recent = new Set(recentHands);
  const available = chinitsuTrainingBank.filter((entry) => !recent.has(entry.hand));
  const pool = available.length ? available : chinitsuTrainingBank;
  const entry = pool[Math.floor(rng() * pool.length)]!;
  const counts = parseChinitsuHand(entry.hand, 13);
  return {
    counts,
    suit,
    waits: entry.waits.slice(),
    remainingTiles: remainingTilesForChinitsuWaits(counts, entry.waits)
  };
}

/** Verified bank for the public training mode. Other callers retain the legacy free generator. */
export function generateVettedUkeireMaxQuestion(
  rng: () => number = Math.random,
  recentHands: string[] = []
): UkeireMaxQuestion {
  const recent = new Set(recentHands);
  const keyed = keyedTrainingBank ??= ukeireTrainingBank.map((entry) => {
    const counts = parseHand(entry.hand);
    return { counts, key: sortedHandText(counts) };
  });
  const available = keyed.filter((entry) => !recent.has(entry.key));
  const pool = available.length ? available : keyed;
  const entry = pool[Math.floor(rng() * pool.length)]!;
  const question = buildUkeireMaxQuestion(entry.counts.slice());
  if (!question) throw new Error("Invalid vetted ukeire training question.");
  return question;
}
