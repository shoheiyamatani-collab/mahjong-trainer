import { countsToTiles, GOOD_WAIT_THRESHOLD, SUPER_GOOD_WAIT_THRESHOLD, parseHand } from "@mahjong-trainer/mahjong-core";
import { getTileName, tileAssetName, type TileFigure } from "../../components/TileFigures";
import { CHECKER_SAMPLE_HAND } from "../../tools/toolLearningExamples";
import { getCheckerLearningResults } from "../../tools/toolLearningResults";
import { requestedLearningGuides } from "./requestedGuideData";
import { ruleComparisonGuide } from "./ruleComparisonGuide";
import { practicalLearningGuides } from "./practicalGuideData";
import { comboTheoryGuide } from "./comboTheoryGuide";
import { scoreOrasuCaseStudy } from "./scoreOrasuCaseStudy";
import { availablePracticalGuides } from "./practicalArticles";
import type { StudyCase } from "./practicalArticles/types";
import { checkerHref } from "./practicalArticles/studyAnalysis";
import { checkerReplayHand, getCheckerReplayExample, getUkeireCountingExample } from "./ukeireWorkedExamples";
import type { EditorialDates } from "../editorial";
import { fieldGuides } from "./fieldGuides";
import { betaScoreGuide } from "./betaScoreGuide";

export type LearningGuideSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  diagrams?: { label: string; tiles: string[] }[];
  image?: { src: string; alt: string; caption: string };
  link?: { href: string; label: string };
  table?: { caption: string; headers: string[]; rows: string[][] };
  sources?: { label: string; href: string }[];
  caseStudies?: StudyCase[];
};

export type LearningGuidePracticeItem = {
  prompt: string;
  tiles: string[];
  conditions: string;
  answer: string;
  explanation: string;
};

export type LearningGuidePractice = {
  heading: string;
  description: string;
  items: LearningGuidePracticeItem[];
};

export type LearningGuide = {
  slug: string;
  title: string;
  seoTitle: string;
  description: string;
  lead: string;
  takeaways: string[];
  sections: LearningGuideSection[];
  figures: TileFigure[];
  toolLink: { href: string; label: string; description: string };
  relatedSlugs: string[];
  screenshot?: { src: string; alt: string; caption: string };
  practice?: LearningGuidePractice;
  additionalTools?: { href: string; label: string; description: string }[];
  editorial?: EditorialDates;
  library?: { category: "foundation" | "decision" | "defense" | "judgment" | "scoring"; keywords: string; level: "初級" | "中級" | "上級"; themes: string[] };
};

const goodShapeExample = getCheckerLearningResults()[0]!;
const goodShapePercent = Math.round(goodShapeExample.goodShapeRate * 100);
const superGoodShapePercent = Math.round(goodShapeExample.superGoodShapeRate * 100);
const checkerExampleHref = `/analysis/mahjong-tool?hand=${encodeURIComponent(parseHand(CHECKER_SAMPLE_HAND).join(","))}#checker-workspace`;
const countingExample = getUkeireCountingExample();
const replay = getCheckerReplayExample();
const [threePin, sevenPin] = replay.comparisons;
const tileAssets = (counts: number[]) => countsToTiles(counts).map((tile) => tileAssetName(tile));
const replayHref = checkerHref(checkerReplayHand);

const foundationalLearningGuides: LearningGuide[] = [
  {
    slug: "tile-efficiency-and-ukeire",
    title: "牌効率と受け入れの基本",
    seoTitle: "麻雀の牌効率と受け入れとは？数え方と何切るの考え方",
    description: "麻雀の牌効率と受け入れを、シャンテン数、有効牌の種類、残り枚数の順に牌図つきで解説します。",
    lead: "牌効率の意味を理解したら、実際の牌姿で受け入れを数えてみましょう。この実践記事では、シャンテン数を悪化させない候補を残し、有効牌の種類と残り枚数を計算する手順を解説します。用語から確認したい方は「牌効率とは何か」から読むと進めやすくなります。",
    takeaways: ["シャンテン数を先に比べる", "有効牌は種類と残り枚数を分けて数える", "受け入れ最大が常に実戦の最善とは限らない"],
    sections: [
      {
        heading: "実践ではシャンテン数から候補を絞る",
        paragraphs: [
          "牌効率では、現在の手牌がアガリから何段階離れているかをシャンテン数で確認します。打牌後のシャンテン数が同じ候補同士なら、次にシャンテン数を進める牌が多い方を比べます。",
          "大切なのは、いきなり受け入れ枚数だけを見ないことです。受け入れが多く見えても、シャンテン数を戻してしまう打牌なら、通常は比較の土俵が異なります。"
        ]
      },
      {
        heading: "両方の形に効く牌は一度だけ数える",
        paragraphs: [
          "下の13枚は一向聴です。23萬は1・4萬、56萬は4・7萬で順子になります。4萬を引いたときはどちらの順子を残すか選べますが、引いた牌は1枚です。",
          `この手の受け入れは1・4・7萬の3種。二つの両面を8枚ずつと足すのではなく、4萬を一度だけ数えるので理論${countingExample.theoretical.ukeireCount}枚です。場に4萬が2枚見えていれば、4萬の残りだけが2枚に減り、合計は${countingExample.unseen.ukeireCount}枚です。`
        ],
        diagrams: [
          { label: "通常手・門前の13枚", tiles: tileAssets(countingExample.counts) },
          { label: "手牌とは別に見えた牌", tiles: tileAssets(countingExample.visible) }
        ],
        table: {
          caption: "場に4萬が2枚見えている場合の数え方",
          headers: ["有効牌", "手牌だけ", "公開牌を反映"],
          rows: countingExample.theoretical.ukeire.map(({ tile, remaining }) => [
            getTileName(tileAssetName(tile)),
            `${remaining}枚`,
            `${countingExample.unseen.ukeire.find((item) => item.tile === tile)!.remaining}枚`
          ])
        }
      },
      {
        heading: "別の手牌でも同じ順で数える",
        paragraphs: [
          "候補を一つ切った後の手牌を作り、次に引いてシャンテン数が進む牌を重複なしで書き出します。四枚から手牌と河・副露・ドラ表示牌などにある同種牌を引き、残りを足します。鳴かれた牌を河と副露で二重に引かないことも大切です。",
          "枚数を比べた後、一向聴なら次のツモでどんなテンパイが残るかも見てみましょう。"
        ],
        link: { href: "/learn/guides/one-shanten-ukeire", label: "一向聴からテンパイした後の待ちも比較する" }
      }
    ],
    figures: [],
    toolLink: { href: "/analysis/mahjong-tool", label: "牌理チェッカーで受け入れを比較する", description: "14枚の手牌を入力し、打牌候補ごとの有効牌と残り枚数を確認できます。" },
    relatedSlugs: ["what-is-tile-efficiency", "good-shape-rate", "mahjong-checker-examples", "visible-tiles-and-ukeire"]
  },
  {
    slug: "good-shape-rate",
    title: "良形率の考え方",
    seoTitle: "麻雀の良形率とは？受け入れ枚数だけでは分からない形の質",
    description: "麻雀の良形率と超良形率の意味を、両面、三面待ち、愚形の違いと受け入れ枚数との使い分けから解説します。",
    lead: "受け入れ枚数が同じでも、その先にできるテンパイの質は同じとは限りません。ここでは、雀フォリオの牌理チェッカーが何を分母にし、どんな待ちを良形と数えるかを、同じ14枚を入力して再現できる例で解説します。",
    takeaways: ["良形率はアガリ率ではなく、有効牌を引いた先の形の指標", `このチェッカーの良形は理論上${GOOD_WAIT_THRESHOLD}枚以上、超良形は${SUPER_GOOD_WAIT_THRESHOLD}枚以上の待ち`, "有効牌の種類数ではなく、引ける理論枚数で重み付けする"],
    sections: [
      {
        heading: "良形率が表しているもの",
        paragraphs: [
          `このチェッカーでは、打牌後が一向聴の候補について、有効牌を1枚引いてから最も待ち枚数の広いテンパイを選びます。その待ちが理論上${GOOD_WAIT_THRESHOLD}枚以上なら良形、${SUPER_GOOD_WAIT_THRESHOLD}枚以上なら超良形として数えます。待ちの名前だけで判定するのではありません。`,
          "分母はテンパイに進む有効牌の理論枚数です。分子は、そのうち良形のテンパイを選べるツモ牌の理論枚数。『良形になるツモの種類÷全有効牌の種類』ではありません。また、二向聴以下の候補はこの一向聴用指標の比較対象ではありません。"
        ]
      },
      {
        heading: "14枚の実例で計算を再現する",
        paragraphs: [
          `下の14枚から1筒を切ると、一向聴で受け入れは${goodShapeExample.ukeireTypes}種・${goodShapeExample.ukeireTiles}枚です。そのうち${goodShapeExample.goodShapeTiles}枚分のツモで良形テンパイを選べるため、${goodShapeExample.goodShapeTiles}÷${goodShapeExample.ukeireTiles}を整数に丸めた${goodShapePercent}%が良形率です。`,
          `超良形になるツモは${goodShapeExample.superGoodShapeTiles}枚分なので、${goodShapeExample.superGoodShapeTiles}÷${goodShapeExample.ukeireTiles}で${superGoodShapePercent}%。これは今から${goodShapePercent}%の確率でアガれる、あるいは次のツモで${goodShapePercent}%の確率でテンパイする、という意味ではありません。`
        ],
        table: {
          caption: "1筒切りの計算内訳（河・副露・ドラ表示牌を含まない理論値）",
          headers: ["項目", "数える対象", "結果"],
          rows: [
            ["受け入れ", "テンパイへ進むツモ", `${goodShapeExample.ukeireTiles}枚`],
            ["良形率", `待ち${GOOD_WAIT_THRESHOLD}枚以上を選べるツモ`, `${goodShapeExample.goodShapeTiles} / ${goodShapeExample.ukeireTiles} → ${goodShapePercent}%`],
            ["超良形率", `待ち${SUPER_GOOD_WAIT_THRESHOLD}枚以上を選べるツモ`, `${goodShapeExample.superGoodShapeTiles} / ${goodShapeExample.ukeireTiles} → ${superGoodShapePercent}%`]
          ]
        }
      },
      {
        heading: "受け入れ枚数との使い分け",
        paragraphs: [
          "最初に、シャンテン数を維持できる候補を確認します。次に受け入れ枚数で速度を比べ、差が小さいときに良形率を見ると判断しやすくなります。",
          "受け入れが少し少なくても、ほとんどが良形テンパイになる候補を選ぶ価値はあります。反対に、終盤でまずテンパイを取りたいなら、形の質より枚数を優先する場面もあります。"
        ]
      },
      {
        heading: "良形率だけで決めない",
        paragraphs: [
          "良形率は未来の形を数値にした目安であり、打点や安全度までは表しません。ドラを切る候補、役が消える候補、安全牌を失う候補は別に評価します。",
          "この計算は通常の4面子1雀頭を対象にしています。七対子・国士無双の最善手、フリテン、役の有無、他家が持つ牌やツモ順は評価しません。河・副露・ドラ表示牌の見え枚数も反映しないため、画面の枚数を実際の残り山と読み替えないでください。",
          "数値を見る順番を決めておくと便利です。シャンテン数、受け入れ枚数、良形率を確認し、打点と守備を別に比較します。高い良形率は、手を進める判断材料の一つです。"
        ],
        bullets: ["序盤は将来の良形変化を残しやすい", "終盤はテンパイ枚数を優先しやすい", "リーチを受けた後は安全度を最優先することがある"]
      }
    ],
    figures: [
      {
        title: "同じ14枚をチェッカーで確かめる",
        description: "副露なしの14枚です。1筒を切る候補の受け入れと良形率を比べてください。",
        rows: [{ label: "入力する14枚", tiles: countsToTiles(parseHand(CHECKER_SAMPLE_HAND)).map((tile) => tileAssetName(tile)) }],
        link: { href: checkerExampleHref, label: "この14枚を入力して結果を見る" }
      },
      {
        title: "テンパイした後の待ちの質",
        description: "以下は手牌全体ではなく、待ちを作る部分だけの模式図です。残りの面子や使っている同種牌により、手牌全体の待ち枚数は変わります。",
        badges: ["良形", "愚形"],
        rows: [
          { label: "両面待ち", tiles: ["pin4", "pin5"], resultLabel: "待ち", resultTiles: ["pin3", "pin6"], tone: "answer", note: "2種類を待てる基本的な良形です。" },
          { label: "カンチャン", tiles: ["sou3", "sou5"], resultLabel: "待ち", resultTiles: ["sou4"], note: "真ん中1種類だけを待つ形です。" },
          { label: "三面待ち", tiles: ["man2", "man3", "man4", "man5", "man6"], resultLabel: "待ち", resultTiles: ["man1", "man4", "man7"], tone: "answer", note: "3種類を待てるため、両面よりさらに強い形です。" }
        ]
      }
    ],
    toolLink: { href: checkerExampleHref, label: "牌理チェッカーで良形率を見る", description: "この記事と同じ14枚を読み込み、1筒切りの受け入れ・良形率・超良形率を確認できます。" },
    relatedSlugs: ["tile-efficiency-and-ukeire", "wait-types", "riichi-or-dama"]
  },
  {
    slug: "wait-types",
    title: "麻雀の待ちの種類",
    seoTitle: "麻雀の待ちの種類一覧｜両面・カンチャン・ペンチャン・シャンポン・単騎",
    description: "麻雀の基本的な待ち5種類を、牌図、最大枚数、見分け方とともに初心者向けに解説します。",
    lead: "テンパイしたときは、どの牌でアガれるかだけでなく、どの形が未完成なのかを見ると待ちを見落としにくくなります。まずは両面、カンチャン、ペンチャン、シャンポン、単騎の5種類を押さえます。",
    takeaways: ["待ちは未完成部分から探す", "同じ手牌が複数の待ち方を持つことがある", "自分で使っている牌と場に見えている牌を差し引く"],
    sections: [
      {
        heading: "順子を完成させる3つの待ち",
        paragraphs: [
          "両面待ちは連続する2枚の両側を待つ形です。最大8枚あり、最も基本的な良形です。カンチャンは数字の間、ペンチャンは1・2で3、または8・9で7を待ちます。",
          "カンチャンとペンチャンは基本的に1種類・最大4枚です。ただし、別の部分との組み合わせによって複数の待ちが生まれることがあります。"
        ]
      },
      {
        heading: "同じ牌をそろえる2つの待ち",
        paragraphs: [
          "シャンポン待ちは2つの対子のどちらかが刻子になるのを待ちます。待ちは2種類ですが、自分で各2枚を使っているため最大4枚です。",
          "単騎待ちは雀頭になる1枚を待つ形です。基本は1種類・最大3枚です。単騎は手変わりが多く、場況に合わせて待ちを選びやすい特徴があります。"
        ]
      },
      {
        heading: "複合形では分け方を変えて確認する",
        paragraphs: [
          "5枚以上が連続した形では、順子と雀頭の分け方が複数あります。一つの分け方だけで待ちを決めると、三面待ちやノベタンを見落とします。",
          "端から順子を抜く、反対側から抜く、同じ牌を雀頭として見る、という順番で確認すると見つけやすくなります。"
        ],
        bullets: ["まず完成している面子を外す", "残った部分を左から分ける", "右からも分け直す", "最後に雀頭の位置を変える"]
      }
    ],
    figures: [
      {
        title: "基本の5つの待ち",
        description: "未完成部分とアガリ牌を並べて見比べます。",
        badges: ["待ち一覧"],
        rows: [
          { label: "両面", tiles: ["man4", "man5"], resultLabel: "待ち", resultTiles: ["man3", "man6"], tone: "answer", note: "両側の2種類です。" },
          { label: "カンチャン", tiles: ["pin3", "pin5"], resultLabel: "待ち", resultTiles: ["pin4"], note: "間の1種類です。" },
          { label: "ペンチャン", tiles: ["sou1", "sou2"], resultLabel: "待ち", resultTiles: ["sou3"], note: "端を完成させる1種類です。" },
          { label: "シャンポン", tiles: ["ji1", "ji1", "ji7", "ji7"], resultLabel: "待ち", resultTiles: ["ji1", "ji7"], note: "どちらかの対子を刻子にします。" },
          { label: "単騎", tiles: ["pin5"], resultLabel: "待ち", resultTiles: ["pin5"], note: "雀頭になる同じ牌を待ちます。" }
        ]
      }
    ],
    toolLink: { href: "/rules/practical-waits", label: "実戦でよく見る複合待ちも確認する", description: "ノベタン、亜両面、三面待ちなど、実戦で迷いやすい形を牌図で確認できます。" },
    relatedSlugs: ["good-shape-rate", "mahjong-checker-examples", "furiten-basics"]
  },
  {
    slug: "mahjong-checker-examples",
    title: "牌理チェッカーの活用例",
    seoTitle: "麻雀牌理チェッカーの使い方｜何切るを受け入れ・良形率で比較",
    description: "雀フォリオの牌理チェッカーを使い、何切るの候補を受け入れ枚数、良形率、有効牌から検証する方法を解説します。",
    lead: "3筒切りと7筒切り。手牌だけ見れば同じ受け入れでも、河に8筒が2枚見えるとどう変わるでしょうか。雀フォリオの牌理チェッカーに同じ14枚を入れ、場に見えている牌だけを変えて確かめます。",
    takeaways: ["総枚数が同じでも、有効牌の中身は違う", "公開牌を入力したら「未見枚数」を見る", "牌理の比較と、打点・守備の判断を分ける"],
    sections: [
      {
        heading: "1. 手牌だけで同率になる理由を探す",
        paragraphs: [
          "門前・通常手の学習用牌姿です。まず公開牌を入れず、3筒切りと7筒切りの行を比べます。どちらも一向聴ですが、筒子でテンパイに進める牌が一部異なります。",
          "3筒切り後の467筒は5筒で456・567のどちらかを作れ、8筒では678ができます。一方、7筒切り後の346筒は2筒で234、5筒で345または456ができます。重なる5筒と萬子の有効牌は共通で、違うのは8筒と2筒の部分です。"
        ],
        diagrams: [{ label: "比較する14枚", tiles: tileAssets(replay.counts) }],
        link: { href: replayHref, label: "この14枚を牌理チェッカーに読み込む" }
      },
      {
        heading: "2. 8筒を2枚入力して未見枚数を比べる",
        paragraphs: [
          "チェッカーで「場に見えている牌を反映」を開き、8筒を2枚追加します。ほかの公開牌は入力しません。3筒切りだけが8筒を受けるため、3筒切りの未見枚数だけが2枚減ります。",
          "☆は手牌だけで比較した目安です。公開牌を入れた後は☆だけを見て判断せず、結果の「未見枚数」欄を確認してください。"
        ],
        diagrams: [{ label: "追加する公開牌", tiles: tileAssets(replay.visible) }],
        table: {
          caption: "同じ一向聴の2候補を抜粋（8筒2枚は手牌とは別に公開）",
          headers: ["打牌", "有効牌", "理論枚数", "未見枚数"],
          rows: replay.comparisons.map((row) => [
            getTileName(tileAssetName(row.discard)),
            row.ukeire.map((tile) => getTileName(tileAssetName(tile))).join("・"),
            `${row.ukeireTiles}枚`,
            `${row.unseen}枚`
          ])
        }
      },
      {
        heading: "3. 対局の判断に戻す",
        paragraphs: [
          "テンパイへの受け入れだけなら、この2候補では7筒切りが広くなります。ただし、未見牌には他家が持っている牌も含まれます。実際の山の残り枚数や、引ける確率とは別です。",
          "実戦では4筒切り・6筒切りなども表で確認します。たとえば7筒がドラなら、わずかな受け入れ差のためにドラを手放すかを別途考えます。リーチを受けているなら、安全度を先に確認します。"
        ]
      }
    ],
    figures: [],
    practice: {
      heading: "見えている牌を入れ替えてみる",
      description: "手牌は変更しません。「公開牌をクリア」を押し、次の2枚だけを追加します。",
      items: [{
        prompt: "今度は3筒切りと7筒切りのどちらが広い？",
        tiles: tileAssets(replay.practiceVisible),
        conditions: "上と同じ14枚。場に見えている牌は2筒2枚だけ。",
        answer: `3筒切りが${threePin!.practiceUnseen}枚、7筒切りが${sevenPin!.practiceUnseen}枚です。`,
        explanation: "2筒が有効なのは7筒切りの側です。手牌は同じで理論枚数も変わりませんが、公開牌を8筒から2筒へ変えると、この2候補の未見枚数の大小は逆になります。"
      }]
    },
    toolLink: { href: replayHref, label: "練習と同じ14枚を読み込む", description: "手牌14枚が入ります。公開牌は本文に合わせて手入力してください。" },
    additionalTools: [{ href: "/trainer/ukeire-max", label: "受け入れ最大を見つける練習", description: "場況を足す前に、手牌だけで受け入れを比べる練習です。" }],
    relatedSlugs: ["tile-efficiency-and-ukeire", "visible-tiles-and-ukeire", "equal-ukeire-tiebreakers"]
  }
];

export const learningGuides: LearningGuide[] = [
  ...foundationalLearningGuides,
  ...requestedLearningGuides,
  ruleComparisonGuide,
  ...practicalLearningGuides,
  comboTheoryGuide,
  scoreOrasuCaseStudy,
  ...availablePracticalGuides(),
  ...fieldGuides,
  betaScoreGuide
];

export function getLearningGuide(slug: string) {
  return learningGuides.find((guide) => guide.slug === slug);
}
