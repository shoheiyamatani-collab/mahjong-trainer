import type { EditorialDates } from "./editorial";

// Content revisions verified in Git. A commit is not evidence of the first public release.
export const verifiedArticleUpdates: Partial<Record<string, string>> = {
  // a504efd: added a detailed article section to the lesson already present at 26175dd.
  "/learn/draw-and-discard": "2026-07-03",
  // 6cbadca and 04865f4: beginner explanations and figures.
  "/learn/what-is-mahjong": "2026-07-05",
  "/learn/tiles": "2026-07-05",
  "/learn/score-later": "2026-09-11",
  // 4eb3014: revised beginner lessons.
  "/learn/winning-shape": "2026-11-20",
  "/learn/yaku-required": "2026-11-20",
  "/learn/tsumo-and-ron": "2026-11-20",
  "/learn/calling": "2026-11-20",
  "/learn/basic-nanikiru": "2026-11-20",
  // bd2f255: new worked examples.
  "/learn/meld-and-pair": "2026-12-06",
  "/learn/tenpai-and-wait": "2026-12-06",
  // 6965172, 98770bf, 53a6612 and 3938ecc: corrected examples and reproducible comparisons.
  "/learn/guides/good-shape-rate": "2026-10-24",
  "/learn/guides/visible-tiles-and-ukeire": "2026-10-25",
  "/learn/guides/score-orasu-case-study": "2026-10-25",
  "/learn/guides/tile-efficiency-and-ukeire": "2026-12-05",
  "/learn/guides/one-shanten-ukeire": "2026-12-05",
  "/learn/guides/mahjong-checker-examples": "2026-12-05",
  // 46edd2c, 6965172, 53a6612 and f74244b: rule explanations and examples.
  "/rules/chinitsu": "2026-09-24",
  "/rules/honitsu": "2026-09-24",
  "/rules/pinfu": "2026-09-24",
  "/rules/sanshoku": "2026-09-24",
  "/rules/chiitoitsu": "2026-10-24",
  "/rules/reach": "2026-10-24",
  "/rules/tanyao": "2026-10-24",
  "/rules/iipeikou": "2026-10-25",
  "/rules/toitoi": "2026-10-25",
  "/rules/tsumo": "2026-10-25",
  "/rules/yakuhai": "2026-10-25",
  "/rules/frequent-yaku": "2026-10-30",
  "/rules/practical-score": "2026-10-30",
};

export function getGuideEditorialDates(guide: { slug: string; editorial?: EditorialDates }): EditorialDates | undefined {
  const updatedAt = guide.editorial?.updatedAt ?? verifiedArticleUpdates[`/learn/guides/${guide.slug}`];
  return updatedAt ? { ...guide.editorial, updatedAt } : guide.editorial;
}
