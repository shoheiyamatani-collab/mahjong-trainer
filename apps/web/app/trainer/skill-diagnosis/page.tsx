import type { Metadata } from "next";
import Link from "next/link";
import { getRobotsPolicy } from "@mahjong-trainer/content-index-policy";
import { getSiteUrl } from "../../seoConfig";
import { JsonLd } from "../../components/JsonLd";
import { SkillDiagnosisClient } from "./SkillDiagnosisClient";
import styles from "./skillDiagnosis.module.css";

const path="/trainer/skill-diagnosis";
const title="麻雀実力診断 β版 | 24問で牌効率・打点・待ち・点数計算をチェック | 雀フォリオ";
const description="4分野それぞれ6問の練習問題を解いて、今回の理解度をレーダーチャートで確認。苦手分野の解説とおすすめ練習へつなげる麻雀診断です。";
export const metadata:Metadata={title,description,alternates:{canonical:path},robots:getRobotsPolicy(path),openGraph:{title,description,url:path,type:"website"}};

export default function SkillDiagnosisPage(){
  return <main className={`shell trainingWorkspacePage ${styles.page}`} data-tone="efficiency">
    <JsonLd data={{"@context":"https://schema.org","@type":"WebApplication",name:"麻雀実力診断 β版",url:getSiteUrl()+path,description,applicationCategory:"EducationalApplication",operatingSystem:"Web",inLanguage:"ja"}}/>
    <nav className="platformPopularSearches" aria-label="パンくず"><Link href="/trainer">麻雀トレーニング</Link><span>麻雀実力診断 β版</span></nav>
    <header className="topbar"><div><p className="eyebrow">MAHJONG SKILL DIAGNOSIS</p><h1>麻雀実力診断 β版</h1><p>24問のミニチェックで、今の得意と次の課題を見つける。</p></div></header>
    <SkillDiagnosisClient/>
    <article className="trainerLearningContent articleReadingBody"><section className="trainerLearningBand"><h2>診断の採点について</h2><p>雀フォリオの検証済み問題集1,200問から、牌効率・打点・待ち・点数計算の4分野を各6問出題します。基礎・標準・応用からそれぞれ2問ずつ。難易度は出題上の目安です。どの問題も1点、待ちはすべて正しく選べたときだけ1点です。未回答は0点とします。回答時間は問題を表示している間だけ計測し、画面が非表示の時間を除きます。採点への反映はしません。</p><p>打点は牌理チェッカー改と同じ推定平均打点の条件付き比較、牌効率は通常形の一向聴の受け入れです。結果は今回の問題の正答数で、実際の麻雀の段位や実戦勝率を保証するものではありません。サーバーに診断結果を送信したり、アカウントを登録することはありません。</p><p><Link href="/trainer">すべての麻雀トレーニングを見る</Link></p></section></article>
  </main>;
}
