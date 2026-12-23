import { countsToTiles, parseHand, type Tile } from "@mahjong-trainer/mahjong-core";
import bank from "./questionBank.json";

export type ScoreChoice = { tile: Tile; red: boolean; average: number; ukeire: number; types: number; shape: number; shanten: number };
export type ScoreQuestion = { notation: string; indicator: Tile; choices: ScoreChoice[] };
export const scoreQuestions = bank as ScoreQuestion[];
export function questionAt(index: number) {
  const item = scoreQuestions[index % scoreQuestions.length]!;
  // Rotate independently of ranking: each correct placement occurs equally often.
  const offset = index % 3;
  const choices = [...item.choices.slice(offset), ...item.choices.slice(0, offset)];
  return { ...item, choices, hand: countsToTiles(parseHand(item.notation)) };
}
export function bestAverage(choices: ScoreChoice[]) {
  if (!choices.length || choices.some(c => c.shanten !== 1)) throw new Error("イーシャンテン同士の比較が必要です。");
  return Math.max(...choices.map(c => c.average));
}
export function checkerLink(question: ScoreQuestion) {
  return `/analysis/mahjong-tool/beta?${new URLSearchParams({ hand: parseHand(question.notation).join(","), indicators: parseHand(question.indicator).join(","), round: "東", seat: "南", draws: "6" })}`;
}
