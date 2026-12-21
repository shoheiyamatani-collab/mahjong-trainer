import { describe, expect, it } from "vitest";
import { parseHand, type HandScoreMeld, type Tile } from "@mahjong-trainer/mahjong-core";
import {
  calculateScoreDoraIndicators, getScoreDoraIndicatorLimit, scoreIndicatorToDora,
} from "./scoreDoraIndicators";

describe("score calculator dora indicators", () => {
  it.each([["9m", "1m"], ["9p", "1p"], ["9s", "1s"], ["北", "東"],
    ["中", "白"], ["白", "發"], ["發", "中"], ["5p", "6p"]] as [Tile, Tile][])(
    "maps indicator %s to %s", (indicator, dora) => expect(scoreIndicatorToDora(indicator)).toBe(dora),
  );

  it("counts dora in the full winning hand including concealed kans and the winning tile once", () => {
    const melds: HandScoreMeld[] = [{ kind: "ankan", tiles: ["1p", "1p", "1p", "1p"] }];
    expect(calculateScoreDoraIndicators({
      counts: parseHand("111m234p123s白白"), melds, visible: ["9m", "9p"], ura: ["中", null], riichi: true,
    })).toEqual({ visibleDora: 7, uraDora: 2, totalDora: 9, slotLimit: 2, uraEnabled: true, error: null });
  });

  it("counts dora in open sequences, triplets and kans, but not stale ura for an open hand", () => {
    const melds: HandScoreMeld[] = [
      { kind: "chi", tiles: ["1s", "2s", "3s"] },
      { kind: "pon", tiles: ["東", "東", "東"] },
      { kind: "kan", tiles: ["白", "白", "白", "白"] },
    ];
    expect(calculateScoreDoraIndicators({
      counts: parseHand("234m77p"), melds, visible: ["北", "中"], ura: ["白", "白"], riichi: true,
    })).toMatchObject({ visibleDora: 7, uraDora: 0, totalDora: 7, uraEnabled: false, error: null });
    expect(calculateScoreDoraIndicators({
      counts: parseHand("234m77p"), melds, visible: ["9s"], ura: [], riichi: false,
    }).totalDora).toBe(1);
  });

  it("counts repeated indicators separately when physically valid", () => {
    expect(calculateScoreDoraIndicators({
      counts: parseHand("111m234p123s白白"), melds: [{ kind: "kan", tiles: ["1p", "1p", "1p", "1p"] }],
      visible: ["9m", "9m"], ura: [], riichi: false,
    })).toMatchObject({ visibleDora: 6, totalDora: 6, error: null });
  });

  it("ignores ura for closed damaten and counts dora when riichi is active", () => {
    const input = { counts: parseHand("111m234p123789s白白"), melds: [], visible: ["9m"], ura: ["中"] };
    expect(calculateScoreDoraIndicators({ ...input, riichi: false })).toMatchObject({ visibleDora: 3, uraDora: 0, totalDora: 3, uraEnabled: false });
    expect(calculateScoreDoraIndicators({ ...input, riichi: true })).toMatchObject({ visibleDora: 3, uraDora: 2, totalDora: 5, uraEnabled: true });
  });

  it("unlocks one slot per kan up to five and allows placeholders", () => {
    expect(getScoreDoraIndicatorLimit([])).toBe(1);
    expect(getScoreDoraIndicatorLimit([], 4)).toBe(5);
    const input = { counts: parseHand("111m234p123789s白白"), melds: [], riichi: true, visible: ["9m", null, null, null, "8m"], ura: [null, null, null, null, "中"] };
    expect(calculateScoreDoraIndicators(input).error).toMatch(/1枚まで/);
    expect(calculateScoreDoraIndicators({ ...input, otherKanCount: 4 })).toMatchObject({ slotLimit: 5, totalDora: 5, error: null });
  });

  it("rejects a fifth copy across the winning hand and active indicator rows", () => {
    expect(calculateScoreDoraIndicators({
      counts: parseHand("111m234p123789s白白"), melds: [], visible: ["1m"], ura: ["1m"], riichi: true,
    }).error).toMatch(/同じ牌は4枚まで/);
    expect(calculateScoreDoraIndicators({
      counts: parseHand("111m234p123s白白"), melds: [{ kind: "ankan", tiles: ["1p", "1p", "1p", "1p"] }],
      visible: ["1p"], ura: [], riichi: false,
    }).error).toMatch(/同じ牌は4枚まで/);
  });
});
