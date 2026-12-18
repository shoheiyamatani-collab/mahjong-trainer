import type { Metadata } from "next";
import CheckerBeta from "./CheckerBeta";

export const metadata: Metadata = {
  title: "牌理チェッカー改（β） | 受け入れと赤あり・赤なしの平均打点を比較",
  description: "四人麻雀の門前テンパイ・一向聴で、受け入れ、待ち別の役と点数、赤あり・赤なしの和了時平均打点を比較します。",
  alternates: { canonical: "/analysis/mahjong-tool/beta" }
};

export default function CheckerBetaPage() {
  return <CheckerBeta />;
}
