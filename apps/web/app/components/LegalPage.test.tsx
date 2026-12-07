import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LegalPage } from "./LegalPage";
import { legalConfig } from "../legalConfig";
import AboutPage from "../about/page";
import AdvertisingPage from "../advertising/page";
import PrivacyPage from "../privacy/page";
import TermsPage from "../terms/page";

describe("legal policy dates and storage transparency", () => {
  it("keeps existing dates unless a page explicitly provides its own update date", () => {
    const common = { title: "Policy", eyebrow: "Policy", description: "Description", showDates: true, children: <p>Body</p> };
    expect(renderToStaticMarkup(<LegalPage {...common} />)).toContain(legalConfig.lastUpdatedDate);
    const updated = renderToStaticMarkup(<LegalPage {...common} updatedDate="2026年10月26日" />);
    expect(updated).toContain("2026年10月26日");
    expect(updated).toContain(legalConfig.establishedDate);
    expect(updated).not.toContain(legalConfig.lastUpdatedDate);
  });

  it("distinguishes local-only records and verification from active ad serving", () => {
    const html = renderToStaticMarkup(<PrivacyPage />);
    expect(html).toContain("localStorage");
    expect(html).toContain("サーバーへ自動送信する機能はありません");
    expect(html).toContain("AdSenseの広告は表示していません");
    expect(html).toContain("Cloudflare Web Analytics");
    expect(html).toContain("https://developers.cloudflare.com/web-analytics/data-metrics/data-origin-and-collection/");
    expect(html).toContain("2026年12月7日");
    expect(html).toContain("移動先の利用条件とプライバシーポリシー");
    expect(html).not.toContain("adsbygoogle");
  });

  it("links to both ad opt-outs and distinguishes current and future affiliate use", () => {
    const html = renderToStaticMarkup(<PrivacyPage />);
    expect(html).toContain('ユーザーは、<a href="https://www.google.com/settings/ads" target="_blank" rel="noreferrer">Googleの広告設定</a>からパーソナライズ広告を無効にできます。また、<a href="https://www.aboutads.info" target="_blank" rel="noreferrer">www.aboutads.info</a>から第三者配信事業者のCookieを無効化できます。');
    expect(html).toContain("当サイトでは現在、アフィリエイトリンクを掲載していません。");
    expect(html).toContain("将来アフィリエイトを利用する場合は、広告であることが分かる形で表示し、本ポリシーにも反映します。");
    expect(html).toContain('href="/advertising"');
    expect(html).not.toContain("Amazonアソシエイト、楽天アフィリエイト");
  });

  it("keeps the external-link disclaimer without sales boilerplate", () => {
    const html = renderToStaticMarkup(<TermsPage />);
    expect(html).toContain("公式情報や参照資料など、外部サイトへのリンクが含まれる場合があります。");
    expect(html).toContain("当サイトがその内容を保証するものではありません。");
    expect(html).not.toMatch(/商品の価格|在庫、送料|購入前/);
  });

  it("describes the main site's advertising without promoting migrated content", () => {
    const html = renderToStaticMarkup(<AdvertisingPage />);
    expect(html).toContain("AdSenseの広告は表示していません");
    expect(html).toContain("雀フォリオ本体では商品紹介のためのアフィリエイトリンクを掲載していません");
    expect(html).toMatch(/別ドメインで運営する動画紹介サイトの対象リンク[^<]*<\/p><p class="amazonAssociateStatement">Amazonのアソシエイトとして、雀フォリオは適格販売により収入を得ています。/);
    expect(html).toContain("リンクの近くに広告であることを明示");
    expect(html).toContain('href="/privacy"');
    expect(html).not.toMatch(/<h2>(?:書籍紹介について|YouTube動画とアフィリエイト)<\/h2>/);
  });

  it("distinguishes source attribution from the services on separate sites", () => {
    const html = renderToStaticMarkup(<AboutPage />);
    expect(html).toContain("雀フォリオ運営");
    expect(html).toContain('id="operator"');
    expect(html).toContain("運営者は麻雀プロです");
    expect(html).toContain("牌画像には、クレジット表記不要のフリー素材を使用しています。");
    expect(html).toContain("公式情報や外部資料を参照する際");
    expect(html).toContain("Mリーグ情報とYouTube動画の紹介は、雀フォリオ本体とは別のサイトで提供しています");
  });
});
