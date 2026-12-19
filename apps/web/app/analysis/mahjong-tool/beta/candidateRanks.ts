import type { BetaCandidate, BetaNextDraw } from "@mahjong-trainer/mahjong-core";

/** Percent of effective draws which leave at least five winning tiles, weighted by copies. */
export function goodShapePercent(draws: Pick<BetaNextDraw, "remaining" | "noRed">[]): number | null {
  const total = draws.reduce((sum, draw) => sum + draw.remaining, 0);
  if (!total) return null;
  const good = goodShapeCopies(draws);
  // Red affects points, not the maximum number of winning tiles.
  return Math.round(good * 100 / total);
}

export function rankWithinShanten<T extends { shanten: number }>(candidates: T[], valueOf: (c: T) => number | null | undefined) {
  const groups = new Map<number, Array<{ candidate: T; value: number }>>();
  for (const candidate of candidates) {
    const value = valueOf(candidate);
    if (value == null || !Number.isFinite(value)) continue;
    const group = groups.get(candidate.shanten) ?? [];
    group.push({ candidate, value: Math.round(value) });
    groups.set(candidate.shanten, group);
  }
  const ranks = new Map<T, { place: number; tied: boolean; leader: boolean }>();
  for (const group of groups.values()) {
    group.sort((a, b) => b.value - a.value);
    const meaningful = group.length > 1 && group[0]!.value !== group.at(-1)!.value;
    let place = 1;
    for (const [i, row] of group.entries()) {
      if (i > 0 && row.value !== group[i - 1]!.value) place = i + 1;
      ranks.set(row.candidate, { place, tied: group[i - 1]?.value === row.value || group[i + 1]?.value === row.value, leader: meaningful && place === 1 });
    }
  }
  return ranks;
}

export function sortByShantenRank<T extends { shanten: number; ukeireCount: number }>(
  candidates: T[], ranks: ReadonlyMap<T, { place: number }>
): T[] {
  // Unranked candidates stay last in their own group; ties fall back to ukeire.
  const place = (candidate: T) => ranks.get(candidate)?.place ?? Number.MAX_SAFE_INTEGER;
  return [...candidates].sort((a, b) => a.shanten - b.shanten || place(a) - place(b) || b.ukeireCount - a.ukeireCount);
}

function goodShapeCopies(draws: Pick<BetaNextDraw, "remaining" | "noRed">[]) {
  return draws.reduce((sum, draw) => sum + ((draw.noRed?.waitCount ?? 0) >= 5 ? draw.remaining : 0), 0);
}

/** Minimum shanten and widest ukeire first; keep the best score and best shape if they differ. */
export function recommendedDiscards<T extends Pick<BetaCandidate, "discard" | "shanten" | "ukeireCount" | "oneShanten">>(
  rows: T[], scoreOf: (candidate: T) => number | null | undefined = () => null
): Set<T> {
  const candidates = rows.filter(c => c.discard != null);
  if (!candidates.length) return new Set();
  const shanten = Math.min(...candidates.map(c => c.shanten));
  const closest = candidates.filter(c => c.shanten === shanten);
  const ukeire = Math.max(...closest.map(c => c.ukeireCount));
  if (!ukeire) return new Set();
  const widest = closest.filter(c => c.ukeireCount === ukeire).map(c => {
    const score = scoreOf(c);
    return { c, score: score == null ? -1 : Math.round(score), shape: c.oneShanten ? goodShapePercent(c.oneShanten.draws) ?? -1 : -1 };
  });
  const prefer = (first: "score" | "shape", second: "score" | "shape") => {
    const primary = Math.max(...widest.map(row => row[first]));
    const matching = widest.filter(row => row[first] === primary);
    const secondary = Math.max(...matching.map(row => row[second]));
    return matching.filter(row => row[second] === secondary).map(row => row.c);
  };
  return new Set([...prefer("score", "shape"), ...prefer("shape", "score")]);
}
