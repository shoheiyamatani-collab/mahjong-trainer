import Link from "next/link";

export type EditorialDates = { createdAt?: string; publishedAt?: string; updatedAt?: string };
export type Reference = { label: string; href: string };

export const competitionRules = { label: "最高位戦日本プロ麻雀協会：競技規定", href: "https://saikouisen.com/about/rules/" };
export const tenhouRules = { label: "天鳳公式マニュアル：対局ルール・役一覧", href: "https://tenhou.net/man/#RULE" };
export const sanmaRules = [
  { label: "天鳳公式マニュアル：段位戦3人打ち", href: "https://tenhou.net/man/#RULE" },
  { label: "セガNET麻雀 MJ ARCADE：三人打ちのルール", href: "https://www.sega-mj.com/arcade/howto/play/rule/three.html" }
];

export function EditorialByline({ dates }: { dates?: EditorialDates }) {
  return <p className="editorialByline">
    <Link href="/about#operator">雀フォリオ運営（麻雀プロ）</Link>
    {dates?.createdAt ? <> ／ 作成 <time dateTime={dates.createdAt}>{dates.createdAt}</time></> : null}
    {dates?.publishedAt ? <> ／ 公開 <time dateTime={dates.publishedAt}>{dates.publishedAt}</time></> : null}
    {dates?.updatedAt ? <> ／ 更新 <time dateTime={dates.updatedAt}>{dates.updatedAt}</time></> : null}
  </p>;
}

export function EditorialReferences({ sources }: { sources: readonly Reference[] }) {
  return <section className="articleSection">
    <h2>出典・参考情報</h2>
    <ul>{sources.map(({ label, href }) => <li key={href}><a href={href}>{label}</a></li>)}</ul>
  </section>;
}
