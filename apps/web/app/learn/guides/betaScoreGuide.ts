import { countsToTiles, parseHand } from "@mahjong-trainer/mahjong-core";
import { tileAssetName } from "../../components/TileFigures";
import type { LearningGuide } from "./guideData";

export const betaScoreHand = "445677m 4556p 5789s";
export const betaScoreIndicator = "4p";
export const betaScoreHref = "/analysis/mahjong-tool/beta?" + new URLSearchParams({
  hand: parseHand(betaScoreHand).join(","), indicators: parseHand(betaScoreIndicator).join(","),
  round: "東", seat: "南", draws: "6"
});
const tiles = (hand: string) => countsToTiles(parseHand(hand)).map((tile) => tileAssetName(tile));

export const betaScoreGuide: LearningGuide = {
  slug: "beta-score-vs-ukeire",
  title: "受け入れ最大が正解とは限らない？ ドラ2枚を残すイーシャンテンを比較",
  seoTitle: "麻雀の何切る｜受け入れ・平均打点・良形率を牌理チェッカー改で比較",
  description: "同じ一向聴で5筒・5索・4萬切りを比較。ドラを残す価値を受け入れ・赤あり平均打点・良形率から考えます。",
  lead: "何切るでは、受け入れが最も多い打牌が必ずしも最も魅力的とは限りません。ドラ2枚のある一向聴を使い、牌理チェッカー改（β）の3指標から打牌を考えてみましょう。",
  takeaways: ["受け入れが最大なのは5筒切り", "5索切りは受け入れ3枚差で打点と良形率が改善", "4萬切りは打点が最高だが受け入れが9枚減る"],
  sections: [
    {
      heading: "今回の問題：ドラ5筒の一向聴",
      paragraphs: ["東場・南家、門前、赤あり（手牌に赤牌なし）。ドラ表示牌は4筒。自分の河・その他の公開牌は未入力、残り自摸6回、テンパイ後はリーチを選ぶ条件です。12月23日の「今日の1問」をもとにドラ条件を加えた学習用の牌姿です。いずれも一向聴を維持する候補だけを比べます。"],
      image: { src: "/images/beta-score-vs-ukeire.png", alt: "手牌445677萬4556筒5789索。ドラ表示牌4筒。5筒切り13種44枚・6784点・50%、5索切り13種41枚・7564点・66%、4萬切り11種35枚・8339点・60%。", caption: "受け入れ・平均打点・良形率の比較（牌理チェッカー改で検証）" },
      diagrams: [{ label: "14枚の手牌", tiles: tiles(betaScoreHand) }, { label: "ドラ表示牌", tiles: tiles(betaScoreIndicator) }],
      table: { caption: "同じ一向聴の3候補（赤あり・リーチ・ツモ）", headers: ["打牌", "受け入れ", "平均打点", "良形率"], rows: [["5筒", "13種44枚", "6,784点", "50%"], ["5索", "13種41枚", "7,564点", "66%"], ["4萬", "11種35枚", "8,339点", "60%"]] },
      link: { href: betaScoreHref, label: "同じ手牌・ドラ条件を牌理チェッカー改で比較する" }
    },
    {
      heading: "5筒切り：速度を優先する",
      paragraphs: ["44枚と、最も広くテンパイに進めます。一方でドラを1枚切るため、和了時の平均打点は6,784点と他の2候補より低くなります。テンパイを急ぎたい局面で検討したい選択です。"],
      diagrams: [{ label: "打牌候補：5筒", tiles: tiles("5p") }]
    },
    {
      heading: "5索切り：速度と打点、良形のバランス",
      paragraphs: ["受け入れは41枚。5筒切りより3枚少ない代わりに、平均打点は780点高く、良形率も16ポイント上がります。最初の打牌でドラ2枚を残し、その後の手変わりから待ちを選べるのが魅力です。",
        "例えば5索切りから5萬を引き、5筒を切った場合、3萬・6萬の7枚待ちに進みます。通常5萬なら平均7,387点、赤5萬なら10,473点。赤牌を含むツモの違いも、打点内訳で確認できます。"],
      diagrams: [{ label: "打牌候補：5索", tiles: tiles("5s") }, { label: "5萬を引いて5筒切りした後の待ち", tiles: tiles("36m") }]
    },
    {
      heading: "4萬切り：打点を重視する",
      paragraphs: ["平均8,339点は、この一向聴で最も高い候補です。ただし受け入れは35枚で、5筒切りより9枚減ります。必要な打点を確保したい場面など、速度をどの程度譲れるかを考えながら検討します。"],
      diagrams: [{ label: "打牌候補：4萬", tiles: tiles("4m") }]
    },
    {
      heading: "実戦では何を優先するか",
      paragraphs: ["早くテンパイしたいなら5筒、速度を大きく落とさず打点と良形を重視したいなら5索、高打点を優先したいなら4萬も候補になります。平場の攻撃的な局面でドラを残す価値があるなら、5索切りがバランスのよい選択肢の一つです。",
        "平均打点は有効牌を引いてテンパイし、リーチしてツモ和了した場合の条件付き平均（裏ドラ込み）で、和了率や局収支ではありません。良形率は、有効牌を引いた先で最も広い待ちを選ぶとアガリ牌が5枚以上残る割合です。実戦では巡目、点棒状況、他家の攻撃、公開牌も考慮しましょう。"]
    }
  ],
  figures: [],
  toolLink: { href: betaScoreHref, label: "この手牌を牌理チェッカー改（β）で試す", description: "14枚とドラ表示牌が入力済みです。赤あり・リーチで比較し、次に赤なしやダマでも試してみましょう。" },
  additionalTools: [{ href: "/analysis/mahjong-tool/beta", label: "別の手牌を牌理チェッカー改で分析する", description: "自分の何切るで、同じシャンテン数の速度・打点・良形率を比べられます。" }],
  relatedSlugs: ["dora-versus-speed", "one-shanten-ukeire", "good-shape-rate", "mahjong-checker-examples"],
  editorial: { createdAt: "2026-12-23", publishedAt: "2026-12-23" },
  library: { category: "decision", keywords: "牌理チェッカー改 平均打点 赤あり ドラ 良形率 一向聴 何切る 受け入れ", level: "中級", themes: ["牌効率", "打点比較"] }
};
