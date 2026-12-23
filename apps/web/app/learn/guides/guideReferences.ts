import { competitionRules, tenhouRules, type EditorialReferenceDetails, type Reference } from "../editorial";
import type { LearningGuide } from "./guideData";

const ruleScope = (reference: Reference, scope: string): Reference => ({
  ...reference,
  label: `${reference.label}（${scope}）`
});

const ruleReferences: Partial<Record<string, Reference[]>> = {
  "wait-types": [ruleScope(tenhouRules, "和了形と待ちの符")],
  "wait-shape-basics": [ruleScope(tenhouRules, "両面・嵌張・辺張の待ちと符")],
  "kabe-defense": [ruleScope(competitionRules, "使用牌と和了形の前提")],
  "genbutsu-suji-kabe": [ruleScope(competitionRules, "現物の根拠となるフリテンの規定")],
  "calling-decision": [ruleScope(competitionRules, "鳴きと役の成立条件")],
  "score-calculation-practice": [ruleScope(tenhouRules, "得点と役のルール")],
  "betaori-basics": [ruleScope(competitionRules, "リーチとフリテンの規定")],
  "visible-tiles-and-ukeire": [ruleScope(competitionRules, "使用牌とフリテンの前提")],
  "score-orasu-case-study": [ruleScope(tenhouRules, "本場・順位と点数の前提")],
  "what-is-tile-efficiency": [ruleScope(competitionRules, "役牌の成立条件")],
  "one-shanten-ukeire": [ruleScope(competitionRules, "和了役とフリテンの条件")]
};

const editorialBasis: Partial<Record<string, string>> = {
  "beta-score-vs-ukeire": "2026年12月23日に牌理チェッカー改（β）で、手牌とドラ条件をそろえて比較した教材です。平均打点はツモ和了時の条件付き平均で、実測の和了率・局収支ではありません。",
  "five-block-theory": "手牌を5つの候補に分ける練習のため、雀フォリオ運営が教材用の牌図を構成しています。",
  "beginner-nanikiru-mistakes": "雀フォリオ運営が、何切るの考え方を練習できるよう、典型的な迷いと牌の部分形を教材として整理しています。",
  "good-shape-rate": "掲載例の良形率・超良形率は、雀フォリオの牌理チェッカーと同じ処理で計算した値です。実測のアガリ率ではありません。",
  "tile-efficiency-and-ukeire": "13枚の例の受け入れは、雀フォリオの牌理計算で、手牌だけの場合と公開牌を反映した場合を比較しています。",
  "mahjong-checker-examples": "14枚の入力例は雀フォリオの教材です。公開牌の入力前後の比較は、牌理チェッカーと同じ計算処理で再現できます。",
  "what-is-tile-efficiency": "13枚から手牌が進む例と形だけが変わる例は、雀フォリオの牌理計算を使うテストでシャンテン数とテンパイ後の待ちを確認しています。",
  "one-shanten-ukeire": "ツモ後の打牌と待ちの追い方は、雀フォリオ運営による戦術解説です。牌図は確認手順を示すための部分形です。",
  "kabe-defense": "カベから相手の手牌に残る形を考える手順は、雀フォリオ運営による守備の解説です。競技規定はルールの前提を確認するために示しています。",
  "betaori-basics": "安全牌を選ぶ順序と教材の局面は、雀フォリオ運営による守備の解説です。放銃率を実測したものではありません。"
};

export function getGuideReferences(guide: Pick<LearningGuide, "slug" | "sections">): EditorialReferenceDetails {
  const cited = guide.sections.flatMap((section) => section.sources ?? []);
  const listed = cited.length ? cited : ruleReferences[guide.slug] ?? [];
  const unique = new Map<string, Reference>();
  for (const source of listed) {
    if (!unique.has(source.href)) unique.set(source.href, source);
  }
  return { sources: [...unique.values()], basis: editorialBasis[guide.slug] };
}
