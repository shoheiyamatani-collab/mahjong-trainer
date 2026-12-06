import { competitionRules, tenhouRules } from "./editorial";

const article = (href: string, label: string) => ({ href, label });

export const lessonRelated: Record<string, { href: string; label: string }[]> = {
  "what-is-mahjong": [article("/learn/tiles", "牌の種類と名前"), article("/learn/winning-shape", "アガリの基本形")],
  tiles: [article("/learn/glossary", "麻雀用語辞典"), article("/learn/meld-and-pair", "面子と雀頭")],
  "draw-and-discard": [article("/learn/calling", "鳴きが入ったときの進み方"), article("/learn/basic-nanikiru", "何を切るか考える")],
  "meld-and-pair": [article("/learn/winning-shape", "4面子1雀頭を確認する"), article("/learn/guides/five-block-theory", "5ブロック理論")],
  "winning-shape": [article("/learn/guides/wait-types", "アガリまであと1枚の形"), article("/rules/chiitoitsu", "七対子はどう完成する？")],
  "yaku-required": [article("/rules/yaku", "役一覧"), article("/rules/frequent-yaku", "頻出役から確認する")],
  "tsumo-and-ron": [article("/learn/guides/furiten-basics", "フリテンでロンできない条件"), article("/rules/tsumo", "アガリ方と役の違い")],
  calling: [article("/learn/guides/calling-decision", "鳴く前に役と進行を比べる"), article("/rules/yakuhai", "ポンしても成立する役牌")],
  "tenpai-and-wait": [article("/learn/guides/wait-types", "待ちの種類を見分ける"), article("/rules/practical-waits", "複合した待ちを探す")],
  "basic-nanikiru": [article("/learn/guides/tile-efficiency-and-ukeire", "受け入れを数える"), article("/learn/guides/mahjong-checker-examples", "牌理チェッカーで再現する")],
  "score-later": [article("/learn/guides/fu-calculation", "符計算の手順"), article("/rules/practical-score", "実戦で使う点数の組み合わせ")]
};

export function getLessonReferences(slug: string) {
  return [slug === "score-later" || slug === "yaku-required" ? tenhouRules : competitionRules];
}

export const refreshedLessonDates: Record<string, string> = {
  "meld-and-pair": "2026-12-06",
  "tenpai-and-wait": "2026-12-06",
};
