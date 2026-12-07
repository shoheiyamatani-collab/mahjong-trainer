import { existsSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { addTile, analyzeHandProgress, countsToTiles, parseHand, removeTile, standardHandDecompositions, validateCounts } from "@mahjong-trainer/mahjong-core";
import { describe, expect, it } from "vitest";
import sitemap from "../../sitemap";
import { learnArticles } from "../../siteData";
import { EditorialByline, EditorialReferences } from "../editorial";
import { basicWaits, efficiencyBranches, kabeExamples, meldExamples, sujiExamples, waitExample } from "../editorialHands";
import { getLessonReferences, lessonRelated } from "../lessonEditorial";
import { verifiedArticleUpdates } from "../verifiedArticleUpdates";
import { fieldGuides } from "./fieldGuides";
import { getLearningGuide, learningGuides } from "./guideData";
import { getGuideReferences } from "./guideReferences";
import { buildGuideLibrary } from "./guideLibraryData";
import { buildLearningPaths } from "./learningPathData";
import { sanmaDiscards, sanmaHands, sanmaProgress, scoreCallCases, scoreCallResult } from "./fieldExamples";
import { knownCounts, studyDiscardRows } from "./practicalArticles/studyAnalysis";

describe("editorial worksheets and new guides", () => {
  it("uses a shared linked byline and does not invent a publication date", () => {
    const html = renderToStaticMarkup(<EditorialByline dates={{ createdAt: "2026-10-25" }} />);
    expect(html).toContain('<a href="/about#operator">雀フォリオ運営（麻雀プロ）</a>');
    expect(html).not.toContain("<time");
    const dates = renderToStaticMarkup(<EditorialByline dates={{ createdAt: "2026-10-25", publishedAt: "2026-10-27", updatedAt: "2026-12-06" }} />);
    expect(dates).toContain('公開日 <time dateTime="2026-10-27">');
    expect(dates).toContain('更新日 <time dateTime="2026-12-06">');
    expect(dates).not.toContain("2026-10-25");
    for (const lesson of learnArticles) {
      expect(lessonRelated[lesson.slug]?.length).toBeGreaterThanOrEqual(2);
      expect(getLessonReferences(lesson.slug)).toHaveLength(1);
    }
    const entries = new Map(sitemap().map((entry) => [new URL(entry.url).pathname, entry]));
    for (const [path, updated] of Object.entries(verifiedArticleUpdates)) {
      expect(entries.get(path)?.lastModified, path).toBe(updated);
    }
    expect(verifiedArticleUpdates["/learn/what-is-mahjong"]).toBe("2026-07-05");
  });

  it("preserves cited URLs and documents the basis for original guides", () => {
    for (const guide of learningGuides) {
      const references = getGuideReferences(guide);
      const actualUrls = references.sources.map(({ href }) => href);
      const citedUrls = guide.sections.flatMap(({ sources }) => sources?.map(({ href }) => href) ?? []);
      expect(actualUrls, guide.slug).toEqual([...new Set(actualUrls)]);
      expect(actualUrls, guide.slug).toEqual(expect.arrayContaining([...new Set(citedUrls)]));
      expect(actualUrls.length > 0 || Boolean(references.basis), guide.slug).toBe(true);
      const html = renderToStaticMarkup(<EditorialReferences {...references} />);
      expect(html).toContain("<h2>出典・参考情報</h2>");
      if (!actualUrls.length) expect(html).not.toMatch(/href=|<ul>/);
    }
    const fiveBlocks = getGuideReferences(getLearningGuide("five-block-theory")!);
    expect(fiveBlocks.sources).toHaveLength(0);
    expect(fiveBlocks.basis).toContain("教材用の牌図");
    expect(fiveBlocks.basis).not.toMatch(/検証|実測/);
  });

  it("validates the complete hands and both decompositions of the same 14 tiles", () => {
    const first = parseHand(meldExamples[0]!);
    const second = parseHand(meldExamples[1]!);
    validateCounts(first, 14);
    validateCounts(second, 14);
    expect(standardHandDecompositions(first).length).toBeGreaterThan(0);
    expect(standardHandDecompositions(second).length).toBeGreaterThanOrEqual(2);
    expect(waitExample(meldExamples[2]!).result.waits).toEqual(["5p"]);
    expect(basicWaits.map(({ hand }) => waitExample(hand).result.waits)).toEqual([["3m", "6m"], ["4m"], ["1m", "白"]]);
  });

  it("reproduces the three suji examples and distinguishes blocked from unblocked shapes", () => {
    expect(sujiExamples.map(({ hand, river }) => {
      const { result } = waitExample(hand, river);
      return { waits: result.waits, furiten: result.waits.includes(river as "1m" | "4m") };
    })).toEqual([
      { waits: ["1m", "4m"], furiten: true },
      { waits: ["4m", "7m"], furiten: false },
      { waits: ["1m", "白"], furiten: false }
    ]);
    expect(kabeExamples.map(({ hand, visible }) => waitExample(hand, visible).result.ukeire.map(({ tile }) => tile))).toEqual([["1m"], ["1m"], ["4p", "7p"]]);
  });

  it("shows a real shanten advance versus a reshaped hand at the same shanten", () => {
    const start = parseHand(efficiencyBranches.start);
    expect(analyzeHandProgress(start).shanten).toBe(1);
    expect(removeTile(addTile(start, "5p"), "4s")).toEqual(parseHand(efficiencyBranches.advance));
    expect(removeTile(addTile(start, "5s"), "4p")).toEqual(parseHand(efficiencyBranches.reshape));
    expect(waitExample(efficiencyBranches.advance).result.waits).toEqual(["4m", "7m"]);
    expect(analyzeHandProgress(parseHand(efficiencyBranches.reshape)).shanten).toBe(1);
  });

  it("excludes unavailable manzu, validates the pon hand and tests the north branch", () => {
    const rows = sanmaDiscards(sanmaHands.compare, ["1m", "白", "7p"]);
    expect(rows.slice(0, 2).map(({ shanten, copies }) => [shanten, copies])).toEqual([[1, 14], [1, 14]]);
    expect(rows[2]!.shanten).toBe(2);
    expect(rows.flatMap(({ tiles }) => tiles)).not.toContain("2m");
    expect(rows.flatMap(({ tiles }) => tiles).every((tile) => !/^[2-8]m$/.test(tile))).toBe(true);
    expect(sanmaProgress(sanmaHands.beforePon).shanten).toBe(1);
    expect(sanmaProgress(sanmaHands.afterPon, "白白白", "北")).toMatchObject({ shanten: 0, waits: ["1p", "4p", "7p"], ukeireCount: 11 });
    expect(sanmaProgress(sanmaHands.keepNorth)).toMatchObject({ shanten: 0, waits: ["3p", "6p"], ukeireCount: 7 });
    expect(sanmaProgress(sanmaHands.extractNorth, "", "北9m")).toMatchObject({ shanten: 1, waits: [] });
    expect(countsToTiles(parseHand(sanmaHands.extractNorth)).length).toBe(13);
  });

  it("verifies the exact han, fu, total and payments of all five score calls", () => {
    expect(scoreCallCases.map((example) => {
      const { score, fu } = scoreCallResult(example);
      return [score.han, fu?.roundedFu, score.totalPoints, score.payments.map(({ points }) => points)];
    })).toEqual([[1, 30, 1000, [1000]], [3, 20, 2700, [700, 1300]], [2, 25, 1600, [1600]], [3, 20, 3900, [1300]], [2, 30, 3600, [2600]]]);
  });

  it("reproduces both discard case comparisons, without a game-outcome assumption", () => {
    const guide = getLearningGuide("discard-review-method")!;
    const cases = guide.sections.flatMap(({ caseStudies }) => caseStudies ?? []);
    expect(cases).toHaveLength(2);
    expect(cases.map((example) => {
      const hand = example.hands![0]!;
      knownCounts(example, hand);
      return studyDiscardRows(example, hand).slice(0, 2).map(({ ukeireTiles }) => ukeireTiles);
    })).toEqual([[12, 10], [19, 19]]);
  });

  it("publishes all six routes in the static library, learning paths and sitemap without fake dates", () => {
    const library = buildGuideLibrary(learningGuides);
    const pathLinks = new Set(buildLearningPaths(learningGuides).flatMap((path) => path.steps.map(({ href }) => href)));
    for (const guide of fieldGuides) {
      const path = `/learn/guides/${guide.slug}`;
      expect(pathLinks.has(path)).toBe(true);
      expect(sitemap().filter((entry) => new URL(entry.url).pathname === path)).toHaveLength(1);
      expect(library.find(({ slug }) => slug === guide.slug)?.preview[0]?.tiles.length).toBeGreaterThan(0);
      expect(guide.editorial?.publishedAt).toBe("2026-12-06");
      expect(guide.editorial?.updatedAt).toBeUndefined();
      expect(guide.sections.some(({ sources }) => sources?.length)).toBe(true);
      expect(guide.relatedSlugs.every(getLearningGuide)).toBe(true);
      for (const { tiles } of guide.sections.flatMap(({ diagrams }) => diagrams ?? [])) {
        expect([13, 14]).toContain(tiles.length);
        for (const tile of new Set(tiles)) {
          expect(tiles.filter((item) => item === tile).length).toBeLessThanOrEqual(4);
          expect(existsSync(new URL(`../../../public/tiles/${tile}-66-90-l-emb.png`, import.meta.url))).toBe(true);
        }
      }
    }
  });
});
