import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { TileStrip } from "../../components/TileFigures";
import { ToolPreviewImage } from "../../components/ToolPreviewImage";
import { getToolCatalog } from "../../toolbox/toolCatalog";

const catalog = getToolCatalog();
const analysisTools = [
  { ...catalog.find(item => item.id === "checker")!, handSize: "14枚", href: "#checker-workspace", action: "牌理チェッカーを使う", actionLabel: "比較する" },
  { ...catalog.find(item => item.id === "checker-beta")!, handSize: "14枚", action: "牌理チェッカー改（β）を試す", actionLabel: "β版を試す" },
  { ...catalog.find(item => item.id === "starting-hand")!, handSize: "13枚", action: "配牌を分析する", actionLabel: "分析する" }
];

export function AnalysisToolPreviews({ betaHref }: { betaHref: string }) {
  return (
    <section className="analysisToolChoices" aria-labelledby="analysis-mode-heading">
      <h2 id="analysis-mode-heading">調べたい内容から選ぶ</h2>
      <div className="analysisToolPreviewGrid">
        {analysisTools.map((tool) => (
          <article className="analysisToolPreview" data-tone="analysis" data-new={tool.badge ? "true" : undefined} key={tool.id}>
            <Link className="analysisToolPreviewLink" href={tool.badge ? betaHref : tool.href} aria-label={tool.action}>
              <header className="analysisToolPreviewHeader">
                <h3>{tool.title}</h3>
                {tool.badge ? <span className="platformNewBadge"><Sparkles aria-hidden="true" />{tool.badge}</span> : <span>{tool.handSize}</span>}
              </header>
              <div className="analysisToolPreviewBody">
                {tool.screenshot ? <ToolPreviewImage screenshot={tool.screenshot} /> : <div className="analysisBetaTilePreview" aria-hidden="true"><TileStrip tiles={["man4", "aka3", "man6"]} /></div>}
                <p>{tool.description}</p>
              </div>
              <span className="analysisToolPreviewAction">
                {tool.actionLabel}<ArrowRight aria-hidden="true" />
              </span>
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
