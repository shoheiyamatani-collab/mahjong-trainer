import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "../components/LegalPage";
import { legalConfig } from "../legalConfig";

export const metadata: Metadata = {
  title: "プライバシーポリシー",
  description: "雀フォリオにおける個人情報、Cookie、広告、アクセス解析、外部リンク等の取り扱い方針です。",
  alternates: { canonical: "/privacy" }
};

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Privacy Policy"
      title="プライバシーポリシー"
      description="雀フォリオにおける利用者情報の取り扱いについてご案内します。"
      showDates
      updatedDate="2026年12月7日"
    >
      <section>
        <h2>1. 個人情報の取得について</h2>
        <p>雀フォリオ（以下「当サイト」といいます）では、メールでお問い合わせいただいた際に、送信者名、メールアドレス、お問い合わせ内容を取得する場合があります。</p>
        <p>また、サイトの利用に伴い、Cookie、IPアドレス、ブラウザ情報、閲覧ページ、アクセス日時、その他アクセス解析に必要な情報を自動的に取得する場合があります。</p>
      </section>

      <section>
        <h2>2. 取得した情報の利用目的</h2>
        <p>取得した情報は、次の目的で利用します。</p>
        <ul>
          <li>お問い合わせへの回答および必要な連絡</li>
          <li>サイトの運営、品質向上および機能改善</li>
          <li>不具合の調査および対応</li>
          <li>不正利用の防止およびサイトの安全確保</li>
          <li>利用状況の分析</li>
          <li>広告配信および広告効果の測定</li>
        </ul>
      </section>

      <section>
        <h2>3. Google AdSenseについて</h2>
        <p>現在はサイトの所有権確認用タグを設置していますが、AdSenseの広告は表示していません。広告配信を開始する際は、利用する仕組みや対象地域に応じた同意取得を確認し、本ポリシーを更新します。</p>
        <p>当サイトでは、Google AdSenseによる広告を掲載する場合があります。広告が配信される際、Googleなどの第三者配信事業者はCookieを利用し、利用者による当サイトや他のウェブサイトへの過去のアクセス情報に基づいて広告を配信することがあります。</p>
        <p>広告配信に伴い、第三者が利用者のブラウザへCookieを配置・読み取るほか、ウェブビーコン、IPアドレス、その他の識別子を使用して情報を収集する場合があります。</p>
        <p>ユーザーは、<a href="https://www.google.com/settings/ads" target="_blank" rel="noreferrer">Googleの広告設定</a>からパーソナライズ広告を無効にできます。また、<a href="https://www.aboutads.info" target="_blank" rel="noreferrer">www.aboutads.info</a>から第三者配信事業者のCookieを無効化できます。</p>
        <div className="legalLinkList">
          <a href={legalConfig.externalLinks.googlePartnerSites} target="_blank" rel="noreferrer">Googleがパートナーのサイトやアプリを使用する際の情報利用</a>
          <a href={legalConfig.externalLinks.googlePrivacyPolicy} target="_blank" rel="noreferrer">Google プライバシーポリシー</a>
          <a href={legalConfig.externalLinks.googleAdsSettings} target="_blank" rel="noreferrer">Google 広告設定</a>
        </div>
      </section>

      <section>
        <h2>4. アフィリエイトについて</h2>
        <p>当サイトでは現在、アフィリエイトリンクを掲載していません。将来アフィリエイトを利用する場合は、広告であることが分かる形で表示し、本ポリシーにも反映します。その際、リンク先の事業者がCookie等を利用してアクセス情報を取得することがあります。</p>
        <p>広告およびアフィリエイトの表示方針は、<Link href="/advertising">広告・アフィリエイトについて</Link>をご確認ください。</p>
      </section>

      <section>
        <h2>5. 外部サイトへの移動について</h2>
        <p>麻雀動画の紹介とMリーグ情報は別サイトで提供しています。旧URLからの転送や外部リンクで移動した後は、移動先の利用条件とプライバシーポリシーをご確認ください。</p>
      </section>

      <section>
        <h2>6. Cookieについて</h2>
        <p>Cookieは、ウェブサイトが利用者のブラウザへ保存する小さな情報です。当サイトでは、広告配信、アクセス解析、利便性向上のためにCookieを使用する場合があります。</p>
        <p>Cookieはブラウザの設定から無効化できます。将来の広告配信や外部サイトの機能に影響する場合があります。</p>
        <h3>アクセス・表示速度の計測</h3>
        <p>公開サイトではCloudflare Web Analyticsの計測スクリプトを利用し、利用状況やページの表示速度を把握します。練習記録の保存とは別の仕組みです。計測情報の取り扱いは、<a href="https://developers.cloudflare.com/web-analytics/data-metrics/data-origin-and-collection/" target="_blank" rel="noreferrer">Cloudflareのデータ収集に関する説明</a>をご確認ください。</p>
        <h3>端末内の練習記録・設定</h3>
        <p>トレーニングの成績、復習用の記録、一部のツール設定には、Cookieとは別のブラウザ内保存領域（localStorage）を使います。これらの記録を当サイトのサーバーへ自動送信する機能はありません。別の端末やブラウザには同期されません。</p>
        <p>ブラウザのサイトデータを削除すると、保存した成績や設定も消えます。保存が許可されていない環境では、記録を再利用できない場合があります。お問い合わせとして利用者自身が送信する内容や、外部リンク先での情報の取り扱いとは区別してください。</p>
      </section>

      <section>
        <h2>7. 個人情報の第三者提供</h2>
        <p>法令に基づく場合、人の生命・身体・財産の保護に必要な場合などを除き、本人の同意なく個人情報を第三者へ提供しません。</p>
      </section>

      <section>
        <h2>8. 個人情報の管理</h2>
        <p>取得した情報への不正アクセス、紛失、改ざん、漏えい等を防止するため、合理的な安全管理に努めます。</p>
      </section>

      <section>
        <h2>9. ポリシーの変更</h2>
        <p>法令やサービス内容の変更等に応じて、本ポリシーの内容を変更する場合があります。重要な変更がある場合は、当サイト上で分かりやすくお知らせします。</p>
      </section>

      <section>
        <h2>10. お問い合わせ</h2>
        <p>本ポリシーおよび利用者情報の取り扱いに関するご連絡は、<Link href="/contact">お問い合わせページ</Link>からお願いします。</p>
      </section>
    </LegalPage>
  );
}
