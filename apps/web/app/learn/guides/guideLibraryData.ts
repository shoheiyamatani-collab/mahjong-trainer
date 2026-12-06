import type { LearningGuide } from "./guideData";
import { countsToTiles, parseHand } from "@mahjong-trainer/mahjong-core";
import { tileAssetName } from "../../components/TileFigures";

export const guideLibraryCategories = [
  { id: "foundation", label: "形の基本" },
  { id: "decision", label: "牌効率・何切る" },
  { id: "defense", label: "守備・捨て牌読み" },
  { id: "judgment", label: "リーチ・鳴き・押し引き" },
  { id: "scoring", label: "点数計算・点棒状況" }
] as const;

export type GuideLibraryCategory = typeof guideLibraryCategories[number]["id"];
export type GuideLibraryFilter = "all" | GuideLibraryCategory;
type PreviewTone = "neutral" | "blue" | "green";
type PreviewSource = {
  label: string;
  tone?: PreviewTone;
  arrowBefore?: boolean;
} & (
  | { kind?: "figure"; row: number; figure?: number; result?: boolean; slice?: [number, number] }
  | { kind: "diagram"; section: number; diagram: number; slice?: [number, number] }
  | { kind: "practice"; item: number }
);
type LibraryDefinition = { slug: string; category: GuideLibraryCategory; keywords: string; preview: PreviewSource[] };

// Thumbnail tiles come from the article itself, so its diagrams stay the source of truth.
const libraryDefinitions: LibraryDefinition[] = [
  { slug: "combo-theory", category: "defense", keywords: "コンボ 組み合わせ 危険牌 フリテン 放銃率 シャンポン", preview: [{ row: 0, label: "両面", tone: "blue" }, { row: 4, label: "縦待ち", tone: "green" }] },
  { slug: "five-block-theory", category: "foundation", keywords: "五ブロック 面子 メンツ ターツ 雀頭 対子", preview: [
    { row: 4, label: "対子" }, { row: 0, label: "順子", tone: "blue" }, { row: 1, label: "刻子", tone: "green" }, { row: 2, label: "ターツ" }
  ] },
  { slug: "wait-shape-basics", category: "foundation", keywords: "リャンメン カンチャン ペンチャン ターツ", preview: [
    { row: 0, label: "両面" }, { row: 1, label: "カンチャン", tone: "blue" }, { row: 2, label: "ペンチャン" }
  ] },
  { slug: "what-is-tile-efficiency", category: "decision", keywords: "牌理 有効牌 シャンテン 受け入れ", preview: [
    { row: 0, label: "両面", tone: "blue" }, { row: 0, result: true, label: "受け入れ", tone: "green", arrowBefore: true }
  ] },
  { slug: "one-shanten-ukeire", category: "decision", keywords: "一向聴 イーシャンテン テンパイ くっつき ヘッドレス", preview: [
    { row: 0, label: "両面", tone: "blue" }, { row: 1, label: "カンチャン" }, { row: 2, label: "対子", tone: "green" }
  ] },
  { slug: "suji-defense", category: "defense", keywords: "スジ 筋 安全牌 リーチ 放銃", preview: [
    { row: 0, label: "河" }, { row: 0, result: true, label: "両面のスジ", tone: "blue", arrowBefore: true }
  ] },
  { slug: "kabe-defense", category: "defense", keywords: "カベ 壁 ノーチャンス ワンチャンス 守備", preview: [
    { row: 0, label: "4枚見え", tone: "blue" }, { row: 0, result: true, label: "外側の候補", tone: "green", arrowBefore: true }
  ] },
  { slug: "beginner-nanikiru-mistakes", category: "decision", keywords: "何切る なにきる ミス 初心者 雀頭 ブロック", preview: [
    { row: 0, label: "完成面子" }, { row: 1, label: "雀頭", tone: "blue" }, { row: 2, label: "両面", tone: "green" }
  ] },
  { slug: "good-shape-rate", category: "decision", keywords: "良形 良系 良形率 リャンメン 愚形 超良形", preview: [
    { figure: 1, row: 0, label: "両面", tone: "green" }, { figure: 1, row: 1, label: "カンチャン", tone: "blue" }
  ] },
  { slug: "wait-types", category: "foundation", keywords: "何待ち テンパイ 単騎 シャンポン リャンメン", preview: [
    { row: 0, label: "両面", tone: "blue" }, { row: 3, label: "シャンポン" }, { row: 4, label: "単騎", tone: "green" }
  ] },
  { slug: "calling-decision", category: "judgment", keywords: "鳴く 鳴かない ポン チー 副露 タンヤオ 役牌", preview: [
    { row: 0, label: "役牌の対子", tone: "green" }, { row: 0, result: true, label: "出た牌", arrowBefore: true }, { row: 2, label: "役なし注意" }
  ] },
  { slug: "genbutsu-suji-kabe", category: "defense", keywords: "現物 ゲンブツ スジ 筋 カベ 壁 ベタオリ 安全度", preview: [
    { row: 0, label: "現物", tone: "green" }, { row: 1, result: true, label: "スジ", tone: "blue" }, { row: 2, label: "カベ" }
  ] },
  { slug: "tile-efficiency-and-ukeire", category: "decision", keywords: "受け入れ ウケイレ 有効牌 枚数 牌理 シャンテン", preview: [
    { kind: "diagram", section: 1, diagram: 0, slice: [0, 4], label: "受け入れが重なる形", tone: "blue" },
    { kind: "diagram", section: 1, diagram: 1, label: "場に見えた牌", tone: "green" }
  ] },
  { slug: "score-calculation-practice", category: "scoring", keywords: "符 翻 ハン ロン ツモ 点数 満貫 練習", preview: [
    { kind: "practice", item: 0, label: "点数計算の練習牌姿" }
  ] },
  { slug: "mahjong-checker-examples", category: "decision", keywords: "牌理チェッカー 解析 ツール 受け入れ 公開牌 未見枚数", preview: [
    { kind: "diagram", section: 0, diagram: 0, slice: [5, 9], label: "切り方を比べる形", tone: "blue" },
    { kind: "diagram", section: 1, diagram: 0, label: "公開牌を反映", tone: "green" }
  ] },
  { slug: "rule-differences-and-calling", category: "judgment", keywords: "天鳳 雀魂 Mリーグ ラス回避 順位 ルール 鳴き", preview: [
    { row: 0, slice: [10, 12], label: "白の対子" }, { row: 1, result: true, label: "両面待ち", tone: "green", arrowBefore: true }
  ] },
  { slug: "furiten-basics", category: "foundation", keywords: "振聴 フリテン ロンできない 同巡 見逃し", preview: [
    { row: 0, result: true, label: "両面待ち", tone: "blue" }, { row: 1, label: "自分の河", arrowBefore: true }
  ] },
  { slug: "betaori-basics", category: "defense", keywords: "ベタオリ 安全牌 現物 リーチ 放銃回避 守備", preview: [
    { row: 0, slice: [11, 13], label: "手牌の東", tone: "green" }, { row: 1, result: true, label: "相手の現物", arrowBefore: true }
  ] },
  { slug: "riichi-or-dama", category: "judgment", keywords: "立直 リーチ ダマ ダマテン 打点 手変わり", preview: [
    { row: 0, slice: [0, 2], label: "待ちを確認", tone: "blue" }, { row: 0, result: true, label: "アガリ牌", tone: "green", arrowBefore: true }
  ] },
  { slug: "visible-tiles-and-ukeire", category: "decision", keywords: "見えている牌 公開牌 残り枚数 河 副露 二重計上", preview: [
    { row: 0, result: true, label: "待ち", tone: "blue" }, { row: 1, label: "公開牌を差し引く", arrowBefore: true }
  ] },
  { slug: "orasu-score-conditions", category: "scoring", keywords: "オーラス 逆転 条件 直撃 ツモ 点棒 順位", preview: [
    { row: 0, slice: [0, 3], label: "暗刻", tone: "blue" }, { row: 1, label: "2600点のロン", tone: "green", arrowBefore: true }
  ] },
  { slug: "fu-calculation", category: "scoring", keywords: "符計算 20符 25符 30符 40符 明刻 暗刻 切り上げ", preview: [
    { row: 2, slice: [0, 3], label: "暗刻4符", tone: "blue" }, { figure: 1, row: 0, label: "カンチャン2符" }
  ] },
  { slug: "score-orasu-case-study", category: "scoring", keywords: "オーラス 直撃 トップ 点数計算 役 翻 符 ロン ツモ", preview: [
    { row: 0, label: "和了前13枚", tone: "blue" }, { row: 0, result: true, label: "ロン牌", tone: "green", arrowBefore: true }
  ] }
];

export type GuideLibraryItem = {
  slug: string;
  title: string;
  description: string;
  category: GuideLibraryCategory;
  keywords: string;
  level: "初級" | "中級" | "上級";
  themes: string[];
  preview: { label: string; tiles: string[]; tone: PreviewTone; arrowBefore: boolean }[];
};

export function getGuideLearningMetadata(guide: LearningGuide) {
  const definition = libraryDefinitions.find((item) => item.slug === guide.slug);
  const category = guide.library?.category ?? definition?.category;
  if (!category) throw new Error(`Missing learning category: ${guide.slug}`);
  const level = guide.library?.level ?? (guide.slug === "combo-theory" ? "上級" : ["foundation", "scoring"].includes(category) ? "初級" : "中級");
  const themes = guide.library?.themes ?? (definition?.keywords ?? "").split(" ").slice(0, 3);
  return { category, level, themes };
}

export function buildGuideLibrary(guides: readonly LearningGuide[]): GuideLibraryItem[] {
  const additionalItems: GuideLibraryItem[] = guides.filter((guide) => guide.library).map((guide) => {
    const hand = guide.sections.flatMap((section) => section.caseStudies ?? []).flatMap((example) => example.hands ?? [])[0];
    const tiles = hand ? countsToTiles(parseHand(hand.tiles)).map((tile) => tileAssetName(tile)) : guide.sections.flatMap((section) => section.diagrams ?? [])[0]?.tiles;
    if (!tiles?.length) throw new Error(`Missing practical article preview: ${guide.slug}`);
    return { slug: guide.slug, title: guide.title, description: guide.description, ...getGuideLearningMetadata(guide), keywords: `${guide.library!.keywords} ${guide.takeaways.join(" ")}`, preview: [{ label: "記事の実例", tiles: tiles.slice(0, 9), tone: "blue", arrowBefore: false }] };
  });
  return [...libraryDefinitions.map((definition) => {
    const guide = guides.find((item) => item.slug === definition.slug);
    if (!guide) throw new Error(`Missing learning guide: ${definition.slug}`);
    return {
      slug: guide.slug,
      title: guide.title,
      description: guide.description,
      ...getGuideLearningMetadata(guide),
      keywords: `${definition.keywords} ${guide.takeaways.join(" ")}`,
      preview: definition.preview.map((source) => {
        let originalTiles: string[] | undefined;
        if (source.kind === "practice") originalTiles = guide.practice?.items[source.item]?.tiles;
        else if (source.kind === "diagram") originalTiles = guide.sections[source.section]?.diagrams?.[source.diagram]?.tiles;
        else {
          const row = guide.figures[source.figure ?? 0]?.rows[source.row];
          originalTiles = source.result ? row?.resultTiles : row?.tiles;
        }
        if (!originalTiles?.length) throw new Error(`Missing preview tiles: ${guide.slug}`);
        const tiles = source.kind !== "practice" && source.slice ? originalTiles.slice(...source.slice) : [...originalTiles];
        return { label: source.label, tiles, tone: source.tone ?? "neutral", arrowBefore: source.arrowBefore ?? false };
      })
    };
  }), ...additionalItems];
}

export function filterGuideLibrary(items: readonly GuideLibraryItem[], category: GuideLibraryFilter, query: string): GuideLibraryItem[] {
  const normalize = (text: string) => text.normalize("NFKC").toLowerCase();
  const terms = normalize(query).trim().split(/\s+/u).filter(Boolean);
  return items.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    const label = guideLibraryCategories.find((candidate) => candidate.id === item.category)!.label;
    const searchable = normalize(`${item.title} ${item.description} ${label} ${item.level} ${item.themes.join(" ")} ${item.keywords}`);
    return terms.every((term) => searchable.includes(term));
  });
}
