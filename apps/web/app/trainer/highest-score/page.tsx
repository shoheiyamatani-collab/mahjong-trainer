import type { Metadata } from "next";
import Link from "next/link";
import { getRobotsPolicy } from "@mahjong-trainer/content-index-policy";
import { getSiteUrl } from "../../seoConfig";
import { JsonLd } from "../../components/JsonLd";
import { HighestScoreClient } from "./HighestScoreClient";
const path = "/trainer/highest-score";
const title = "最高打点何切る | 平均打点を比較する麻雀トレーニング | 雀フォリオ";
const description = "イーシャンテンを維持する3つの打牌から、テンパイ後の平均打点が最も高い一打を選ぶ練習。牌理チェッカー改と同じ計算で受け入れ・良形率を比較。";
export const metadata: Metadata = { title, description, alternates: { canonical: path }, robots: getRobotsPolicy(path), openGraph: { title, description, url: path, type: "website" } };
export default function HighestScorePage() {
  return <main className="shell trainingWorkspacePage" data-tone="efficiency">
    <JsonLd data={{ "@context": "https://schema.org", "@type": "WebApplication", name: "最高打点何切る", url: `${getSiteUrl()}${path}`, description, applicationCategory: "EducationalApplication", operatingSystem: "Web", inLanguage: "ja" }} />
    <nav className="platformPopularSearches" aria-label="パンくず"><Link href="/trainer">麻雀トレーニング</Link><span>最高打点何切る</span></nav>
    <header className="topbar"><div><p className="eyebrow">AVERAGE SCORE TRAINING</p><h1>最高打点何切る</h1><p>同じシャンテン数で、平均打点の高い一打を選ぶ。</p></div></header>
    <HighestScoreClient />
    <article className="trainerLearningContent articleReadingBody"><section className="trainerLearningBand"><h2>平均打点の計算条件</h2><p>牌理チェッカー改と同じモデルを使用します。門前のイーシャンテンで、赤あり・リーチ後のツモ和了、裏ドラの確率を含む推定平均打点です。テンパイに進む有効牌と各テンパイの待ち・残り枚数を考慮します。</p><p>正解はこの条件での平均打点最大であり、和了率や局収支、実戦の最善打牌を示すものではありません。受け入れや良形率とのバランスを、回答後に比較してみましょう。</p><p><Link href="/analysis/mahjong-tool/beta">牌理チェッカー改で任意の手牌を分析する</Link></p></section></article>
  </main>;
}
