import { analyzeDiscards, analyzeHandProgress, calculateHandScore, calculateVisibleUkeire, countsToTiles, parseHand, tileIndex, validateCounts, type Counts34, type Tile } from "@mahjong-trainer/mahjong-core";
import { scoreLearningExamples } from "../../tools/toolLearningExamples";

export const sanmaHands = {
  compare: "19m23467p345678s白",
  beforePon: "11m23456p789s白白北",
  afterPon: "11m23456p789s",
  keepNorth: "12345p789p456s北北",
  extractNorth: "1m12345p789p456s北",
};

const omitted = (tile: Tile) => /^[2-8]m$/.test(tile);
const deadManzu = parseHand("2222333344445555666677778888m");
function availableHand(hand: string, extra = "") {
  const counts = parseHand(hand);
  const extraCounts = parseHand(extra);
  if (countsToTiles(counts).concat(countsToTiles(extraCounts)).some(omitted)) throw new Error("Unexpected tile in sanma example");
  const known = counts.map((count, index) => count + extraCounts[index]! + deadManzu[index]!);
  validateCounts(known);
  return { counts, known };
}

export function sanmaProgress(hand: string, meld = "", exposed = "") {
  const meldCount = countsToTiles(parseHand(meld)).length / 3;
  const { counts, known } = availableHand(hand, meld + exposed);
  validateCounts(counts, 13 - 3 * meldCount);
  const result = analyzeHandProgress(counts, meldCount, known);
  return { ...result, waits: result.waits.filter((tile) => !omitted(tile)) };
}

export function sanmaDiscards(hand: string, choices: Tile[]) {
  const { counts } = availableHand(hand);
  const rows = analyzeDiscards(counts, { includeTenpaiDetails: false });
  return choices.map((discard) => {
    const row = rows.find((r) => r.discard === discard);
    if (!row) throw new Error(`Missing discard: ${discard}`);
    const visible = calculateVisibleUkeire(counts, discard, deadManzu, row.ukeire).filter((item) => item.remaining > 0);
    return { discard, shanten: row.afterDiscardShanten, tiles: visible.map(({ tile }) => tile), copies: visible.reduce((sum, item) => sum + item.remaining, 0) };
  });
}

const preset = (id: string) => {
  const example = scoreLearningExamples.find((item) => item.id === id);
  if (!example) throw new Error(`Missing score preset: ${id}`);
  return example;
};
const pinfu = preset("pinfu-tsumo");

export const scoreCallCases = [
  { ...preset("white-pon"), heading: "1. 24符を、そのまま点数表に当てない", cue: "副底20符と白の明刻4符。24符は計算途中の合計で、点数表では30符を使います。鳴いた手に門前ロン10符は足しません。", presetId: "white-pon" },
  { ...pinfu, heading: "2. 平和をツモったら、平和の20符を使う", cue: "平和ツモは20符の例外です。ツモの2符を加えて30符にせず、門前ツモの1翻を加えます。子のツモは子1人分と親1人分を分けて申告します。", presetId: "pinfu-tsumo" },
  { id: "seven-pairs", heading: "3. 七対子の25符は切り上げない", handText: "1199m2277p3388s白白",
    input: { ...pinfu.input, winningTile: "白" as Tile, winMethod: "ron" as const, riichi: false },
    cue: "七対子は25符固定です。白で対子が完成しても、白の刻子がなければ役牌の翻は加えません。この手は七対子のみです。" },
  { ...pinfu, id: "dealer-pinfu", heading: "4. 親のツモを、子と同じ言い方で申告しない",
    input: { ...pinfu.input, isDealer: true, seatWind: "東" as Tile },
    cue: "第2例と手牌・和了牌・翻符は同じです。今度は親なので、子3人が同額を支払います。子のときの「子の支払い・親の支払い」という分け方を使わず、全員からいくら受け取るか伝えます。" },
  { ...preset("honba-sticks"), heading: "5. 供託は放銃者への請求に含めない", cue: "本場を加えた支払いと、卓上の供託を足した受け取りは別です。放銃者の支払いを確認してから、供託分は卓上から受け取ります。", presetId: "honba-sticks" },
];

export function scoreCallResult(example: (typeof scoreCallCases)[number]) {
  const counts = parseHand(example.handText);
  validateCounts(counts, 14 - (example.input.melds?.length ?? 0) * 3);
  if (counts[tileIndex(example.input.winningTile)] === 0) throw new Error("Winning tile is not in the example hand");
  return calculateHandScore({ ...example.input, counts });
}
