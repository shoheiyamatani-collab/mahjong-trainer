import { analyzeDiscards, analyzeHandProgress, calculateVisibleUkeire, parseHand, type Tile } from "@mahjong-trainer/mahjong-core";

const countingHand = "2356m123p789s白白東";
const countingPublic = "44m";
export const checkerReplayHand = "23456m3467p23455s";
const replayDiscards: Tile[] = ["3p", "7p"];
const replayPublic = "88p";
const replayPracticePublic = "22p";

export function getUkeireCountingExample() {
  const counts = parseHand(countingHand);
  const visible = parseHand(countingPublic);
  return {
    counts,
    visible,
    theoretical: analyzeHandProgress(counts),
    unseen: analyzeHandProgress(counts, 0, counts.map((count, index) => count + visible[index]!))
  };
}

export function getCheckerReplayExample() {
  const counts = parseHand(checkerReplayHand);
  const visible = parseHand(replayPublic);
  const practiceVisible = parseHand(replayPracticePublic);
  const results = analyzeDiscards(counts);
  const unseenTotal = (discard: Tile, publicCounts: number[], ukeire: Tile[]) =>
    calculateVisibleUkeire(counts, discard, publicCounts, ukeire).reduce((sum, { remaining }) => sum + remaining, 0);
  const comparisons = replayDiscards.map((discard) => {
    const result = results.find((row) => row.discard === discard);
    if (!result) throw new Error(`Missing checker replay discard: ${discard}`);
    return {
      ...result,
      unseen: unseenTotal(discard, visible, result.ukeire),
      practiceUnseen: unseenTotal(discard, practiceVisible, result.ukeire)
    };
  });
  return { counts, visible, practiceVisible, comparisons };
}
