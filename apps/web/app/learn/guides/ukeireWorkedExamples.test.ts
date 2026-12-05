import { countsToTiles, validateCounts } from "@mahjong-trainer/mahjong-core";
import { describe, expect, it } from "vitest";
import { tileAssetName } from "../../components/TileFigures";
import { getLearningGuide } from "./guideData";
import { getCheckerReplayExample, getUkeireCountingExample } from "./ukeireWorkedExamples";

describe("ukeire worked examples", () => {
  it("counts the shared 4m only once and removes both visible copies", () => {
    const { counts, visible, theoretical, unseen } = getUkeireCountingExample();
    validateCounts(counts, 13);
    validateCounts(counts.map((count, index) => count + visible[index]!));
    expect(theoretical).toMatchObject({ shanten: 1, ukeireCount: 12, ukeire: [
      { tile: "1m", remaining: 4 }, { tile: "4m", remaining: 4 }, { tile: "7m", remaining: 4 }
    ] });
    expect(unseen.ukeireCount).toBe(10);
    expect(unseen.ukeire[1]).toEqual({ tile: "4m", remaining: 2 });
  });

  it("has matching theoretical totals but reverses the unseen totals when changing only public tiles", () => {
    const { counts, comparisons, visible, practiceVisible } = getCheckerReplayExample();
    validateCounts(counts, 14);
    expect(countsToTiles(visible)).toEqual(["8p", "8p"]);
    expect(countsToTiles(practiceVisible)).toEqual(["2p", "2p"]);
    expect(comparisons).toMatchObject([
      { discard: "3p", afterDiscardShanten: 1, ukeire: ["1m", "4m", "7m", "5p", "8p"], ukeireTiles: 19, unseen: 17, practiceUnseen: 19 },
      { discard: "7p", afterDiscardShanten: 1, ukeire: ["1m", "4m", "7m", "2p", "5p"], ukeireTiles: 19, unseen: 19, practiceUnseen: 17 }
    ]);
  });

  it("uses the same hand for the article, the calculator link and the worked comparison", () => {
    const guide = getLearningGuide("mahjong-checker-examples")!;
    const { counts, visible } = getCheckerReplayExample();
    const first = guide.sections[0]!;
    const second = guide.sections[1]!;
    const url = new URL(first.link!.href, "https://jongfolio.com");
    expect(first.diagrams![0]!.tiles).toEqual(countsToTiles(counts).map((tile) => tileAssetName(tile)));
    expect(second.diagrams![0]!.tiles).toEqual(countsToTiles(visible).map((tile) => tileAssetName(tile)));
    expect(second.table!.rows.map((row) => row.slice(-2))).toEqual([["19枚", "17枚"], ["19枚", "19枚"]]);
    expect(url.pathname).toBe("/analysis/mahjong-tool");
    expect(url.hash).toBe("#checker-workspace");
    expect(url.searchParams.get("hand")).toBe(counts.join(","));
    expect(guide.practice!.items[0]!.answer).toContain("3筒切りが19枚、7筒切りが17枚");
  });
});
