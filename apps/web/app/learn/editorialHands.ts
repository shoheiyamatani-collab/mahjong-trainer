import { analyzeHandProgress, countsToTiles, parseHand, validateCounts, type Tile } from "@mahjong-trainer/mahjong-core";
import { getTileName, tileAssetName } from "../components/TileFigures";

export const handAssets = (hand: string) => countsToTiles(parseHand(hand)).map((tile) => tileAssetName(tile));
export const tileNames = (tiles: Tile[]) => tiles.map((tile) => getTileName(tileAssetName(tile))).join("・");

export function waitExample(hand: string, publicTiles = "") {
  const counts = parseHand(hand);
  validateCounts(counts, 13);
  const visible = parseHand(publicTiles);
  const known = counts.map((count, index) => count + visible[index]!);
  validateCounts(known);
  const result = analyzeHandProgress(counts, 0, known);
  if (result.shanten !== 0) throw new Error(`Editorial example is not tenpai: ${hand}`);
  return {
    result, tiles: handAssets(hand),
    waits: result.waits.map((tile) => tileAssetName(tile)),
    unseen: result.ukeire.map(({ tile }) => tileAssetName(tile))
  };
}

export const basicWaits = [
  { label: "両面：4・5萬を順子にする", hand: "45m123p789p456s白白" },
  { label: "カンチャン：3・5萬の間を埋める", hand: "35m123p789p456s白白" },
  { label: "シャンポン：1萬と白のどちらかを刻子にする", hand: "11m123p789p456s白白" }
];
export const meldExamples = ["123m45655p789s中中中", "111222333m789p白白", "123m4565p789s白白白"];
export const efficiencyBranches = {
  start: "12356m12346p224s",
  advance: "12356m123456p22s",
  reshape: "12356m1236p2245s"
};
export const sujiExamples = [
  { label: "1萬・4萬待ち", hand: "23m123p789p456s白白", river: "4m", note: "4萬が相手自身の河にあると、この形ならフリテン。4萬だけでなく1萬でもロンできません。" },
  { label: "4萬・7萬待ち", hand: "56m123p789p456s白白", river: "1m", note: "河に1萬があるだけでは、5・6萬からの4萬待ちを否定できません。真ん中の4萬は両側を確認します。" },
  { label: "1萬・白のシャンポン", hand: basicWaits[2]!.hand, river: "4m", note: "4萬はこの手の待ちではありません。1萬は4萬のスジでも、この形にはロンされ得ます。" }
];
export const kabeExamples = [
  { label: "4萬の壁でも1萬待ちは残る", hand: sujiExamples[0]!.hand, visible: "4444m", note: "この相手は2・3萬を持てます。4萬がすべて見えても、1萬でその順子が完成します。" },
  { label: "3萬の壁でも単騎は残る", hand: "1m123p789p234456s", visible: "3333m", note: "3萬の壁で2・3萬を使った両面は作れませんが、この手は1萬単騎です。" },
  { label: "6筒の3枚見えでは両面が残る", hand: "123789m56p345s白白", visible: "666p", note: "残り1枚の6筒を相手が持つと、5・6筒の両面で4筒・7筒を待てます。3枚見えと4枚見えは同じではありません。" }
];
