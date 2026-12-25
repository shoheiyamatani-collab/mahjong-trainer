import { countsToTiles, parseHand, type Tile } from "@mahjong-trainer/mahjong-core";
import bank from "./questionBank.json";

export type ScoreChoice = { tile: Tile; red: boolean; average: number; ukeire: number; types: number; shape: number; shanten: number };
export type ScoreQuestion = { notation: string; indicator: Tile; choices: ScoreChoice[] };
export const scoreQuestions = bank as ScoreQuestion[];
export function questionAt(index: number) {
  const item = scoreQuestions[index % scoreQuestions.length]!;
  // A stable per-question shuffle avoids a repeating A/C/B answer pattern and keeps SSR hydration consistent.
  const choices = [...item.choices];
  let seed = 2166136261;
  for (const char of `${item.notation}/${item.indicator}/${Math.floor(index / scoreQuestions.length)}`) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  for (let i = choices.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = Math.floor(seed / 4294967296 * (i + 1));
    [choices[i], choices[j]] = [choices[j]!, choices[i]!];
  }
  return { ...item, choices, hand: countsToTiles(parseHand(item.notation)) };
}
export function bestAverage(choices: ScoreChoice[]) {
  if (!choices.length || choices.some(c => c.shanten !== 1)) throw new Error("イーシャンテン同士の比較が必要です。");
  return Math.max(...choices.map(c => c.average));
}
export function checkerLink(question: ScoreQuestion) {
  return `/analysis/mahjong-tool/beta?${new URLSearchParams({ hand: parseHand(question.notation).join(","), indicators: parseHand(question.indicator).join(","), round: "東", seat: "南", draws: "6" })}`;
}
