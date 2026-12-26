import type { Metadata } from "next";
import Link from "next/link";
import { getRobotsPolicy } from "@mahjong-trainer/content-index-policy";
import { getSiteUrl } from "../../seoConfig";
import { JsonLd } from "../../components/JsonLd";
import { SingleRoundClient } from "./SingleRoundClient";

const path="/trainer/single-round";
const title="一局何切る β版 | ツモと打牌で進める麻雀トレーニング | 雀フォリオ";
const description="固定したツモ順で18回の一人麻雀。毎巡の打牌を選び、シャンテン数・受け入れ・ドラを比べながら、門前でツモ和了を目指す練習です。";
export const metadata:Metadata={title,description,alternates:{canonical:path},robots:getRobotsPolicy(path),openGraph:{title,description,url:path,type:"website"}};
export default function SingleRoundPage(){
  return <main className="shell trainingWorkspacePage" data-tone="efficiency">
    <JsonLd data={{"@context":"https://schema.org","@type":"WebApplication",name:"一局何切る β版",url:getSiteUrl()+path,description,applicationCategory:"EducationalApplication",operatingSystem:"Web",inLanguage:"ja"}}/>
    <nav className="platformPopularSearches" aria-label="パンくず"><Link href="/trainer">麻雀トレーニング</Link><span>一局何切る β版</span></nav>
    <header className="topbar"><div><p className="eyebrow">ONE ROUND TRAINING</p><h1>一局何切る β版</h1><p>1,000局で一打ずつ考えて、ツモ和了を目指そう。</p></div></header>
    <SingleRoundClient/>
    <article className="trainerLearningContent articleReadingBody"><section className="trainerLearningBand">
      <h2>この練習で身につくこと</h2><p>一問で終わる何切ると異なり、自分の選んだ打牌が次の手牌につながります。配牌とツモ順は開始時に固定し、打牌に合わせた都合のよいツモへの変更は行いません。同じ牌順で別の打牌を選び直して、手牌の進み方の違いも試せます。</p><p>シャンテン数は通常形・七対子・国士無双を含めた最小値です。各打牌の受け入れは、手牌・自分の捨て牌・ドラ表示牌から見えていない枚数を数えます。実際の山の残り枚数や和了確率を保証する数ではありません。</p><p>東場の南家（子）・門前・赤ありの一人ツモ練習です。他家の河や防御、リーチ・裏ドラ・カンなどは再現しません。ツモ和了点は既存の点数計算モデルを利用します。実戦の期待値・最善打牌・流局時の点棒移動は判定しません。</p><p>評価は○・△・×の3段階です。○は速度と確認できる価値が良好、候補がすべて比較対象となる局面では速度を基準とした最有力候補を○にします。△は速度と打点の選択や小差・シャンテン戻し、×は同じシャンテンで明確に不利な比較結果です。牌理チェッカー改の計算を使用し、牌理チェッカー改βの既定条件（赤あり・リーチツモ・裏ドラ期待値込み）の条件付き平均打点を表示します。実際の一人ツモ和了点はリーチ・裏ドラなしの練習ルールです。イーシャンテンでは有効牌を引いて受け入れの広いテンパイを選んだ場合の比較です。2シャンテン以上では平均打点を算出せず、○と△の同向聴候補内で保有ドラと近い手役への距離を比較します。内部指標の中央値を標準とし、保有ドラ1枚分の重み以上の差があり同点でない場合だけ↗・↘。微差・同点・単独は→、×は傾向を表示しません。実戦判断や次のツモの結果を保証しません。</p><p><Link href="/analysis/mahjong-tool/beta">牌理チェッカー改で手牌を詳しく分析する</Link> / <Link href="/trainer/highest-score">最高打点何切るで打点を比較する</Link></p>
    </section></article>
  </main>;
}
