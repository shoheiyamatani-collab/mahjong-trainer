import {
  doraFromIndicator,
  tileIndex,
  validateCounts,
  type HandScoreMeld,
  type Tile,
} from "@mahjong-trainer/mahjong-core";

const MAX_INDICATORS = 5;

export type ScoreDoraIndicatorSlot = Tile | null;

export interface ScoreDoraIndicatorInput {
  /** Concealed tiles, including the winning tile exactly once. */
  counts: readonly number[];
  melds: readonly HandScoreMeld[];
  visible: readonly ScoreDoraIndicatorSlot[];
  ura: readonly ScoreDoraIndicatorSlot[];
  riichi: boolean;
  /** Additional kans by other players, when known. */
  otherKanCount?: number;
}

export interface ScoreDoraIndicatorResult {
  visibleDora: number;
  uraDora: number;
  totalDora: number;
  slotLimit: number;
  uraEnabled: boolean;
  error: string | null;
}

export const scoreIndicatorToDora = doraFromIndicator;

export function getScoreDoraIndicatorLimit(melds: readonly HandScoreMeld[], otherKanCount = 0): number {
  const ownKanCount = melds.filter(({ kind }) => kind === "kan" || kind === "ankan").length;
  const other = Number.isInteger(otherKanCount) && otherKanCount >= 0 ? otherKanCount : 0;
  return Math.min(MAX_INDICATORS, 1 + ownKanCount + other);
}

export function calculateScoreDoraIndicators(input: ScoreDoraIndicatorInput): ScoreDoraIndicatorResult {
  const { counts, melds, visible, ura, riichi, otherKanCount = 0 } = input;
  const slotLimit = getScoreDoraIndicatorLimit(melds, otherKanCount);
  const uraEnabled = riichi && melds.every(({ kind }) => kind === "ankan");
  const activeUra = uraEnabled ? ura : [];
  const fail = (error: string): ScoreDoraIndicatorResult => ({
    visibleDora: 0, uraDora: 0, totalDora: 0, slotLimit, uraEnabled, error,
  });

  if (!Number.isInteger(otherKanCount) || otherKanCount < 0 || otherKanCount >= MAX_INDICATORS) {
    return fail("他家のカンは0〜4回で指定してください。");
  }
  if (visible.slice(slotLimit).some(tile => tile != null) || activeUra.slice(slotLimit).some(tile => tile != null)) {
    return fail(`この局面で指定できる表・裏のドラ表示牌はそれぞれ${slotLimit}枚までです。`);
  }

  const winning = [...counts];
  try {
    validateCounts(winning);
    for (const meld of melds) for (const tile of meld.tiles) winning[tileIndex(tile)]! += 1;
    validateCounts(winning);

    // Physical indicators are outside the hand, but still consume copies of tiles.
    const known = winning.slice();
    for (const indicators of [visible, activeUra]) {
      for (const tile of indicators) {
        if (tile == null) continue;
        const index = tileIndex(tile);
        known[index]! += 1;
        if (known[index]! > 4) return fail("手牌・副露・ドラ表示牌を合わせて、同じ牌は4枚までです。");
      }
    }
    const sumDora = (indicators: readonly ScoreDoraIndicatorSlot[]) => indicators.reduce(
      (sum, tile) => tile == null ? sum : sum + winning[tileIndex(doraFromIndicator(tile))]!, 0,
    );
    const visibleDora = sumDora(visible);
    const uraDora = sumDora(activeUra);
    return { visibleDora, uraDora, totalDora: visibleDora + uraDora, slotLimit, uraEnabled, error: null };
  } catch {
    return fail("手牌・副露・ドラ表示牌の入力を確認してください。");
  }
}
