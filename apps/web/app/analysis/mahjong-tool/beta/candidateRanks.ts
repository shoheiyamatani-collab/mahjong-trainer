import type { BetaNextDraw } from "@mahjong-trainer/mahjong-core";

/** Percent of effective draws which leave at least five winning tiles, weighted by copies. */
export function goodShapePercent(draws: Pick<BetaNextDraw, "remaining" | "noRed">[]): number | null {
  const total = draws.reduce((sum, draw) => sum + draw.remaining, 0);
  if (!total) return null;
  const good = draws.reduce((sum, draw) => sum + ((draw.noRed?.waitCount ?? 0) >= 5 ? draw.remaining : 0), 0);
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
