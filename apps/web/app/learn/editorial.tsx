import Link from "next/link";

export type EditorialDates = { createdAt?: string; publishedAt?: string; updatedAt?: string };
export type Reference = { label: string; href: string };
export type EditorialReferenceDetails = { sources: readonly Reference[]; basis?: string };

export const competitionRules = { label: "最高位戦日本プロ麻雀協会：競技規定", href: "https://saikouisen.com/about/rules/" };
export const tenhouRules = { label: "天鳳公式マニュアル：対局ルール・役一覧", href: "https://tenhou.net/man/#RULE" };
export const sanmaRules = [
  { label: "天鳳公式マニュアル：段位戦3人打ち", href: "https://tenhou.net/man/#RULE" },
  { label: "セガNET麻雀 MJ ARCADE：三人打ちのルール", href: "https://www.sega-mj.com/arcade/howto/play/rule/three.html" }
];

function EditorialDate({ label, date }: { label: string; date: string }) {
  return <span>{label} <time dateTime={date}>{date}</time></span>;
}

export function EditorialByline({ dates }: { dates?: EditorialDates }) {
  return <p className="editorialByline">
    <Link href="/about#operator">雀フォリオ運営（麻雀プロ）</Link>
    {dates?.publishedAt ? <> ／ <EditorialDate label="公開日" date={dates.publishedAt} /></> : null}
    {dates?.updatedAt ? <> ／ <EditorialDate label="更新日" date={dates.updatedAt} /></> : null}
  </p>;
}

export function ArticleUpdateDate({ date }: { date?: string }) {
  return date ? <p className="editorialByline"><EditorialDate label="更新" date={date} /></p> : null;
}

export function EditorialReferences({ sources, basis }: EditorialReferenceDetails) {
  return <section className="articleSection">
    <h2>出典・参考情報</h2>
    {basis ? <p>{basis}</p> : null}
    {sources.length ? <ul>{sources.map(({ label, href }) => <li key={href}><a href={href}>{label}</a></li>)}</ul> : null}
  </section>;
}
