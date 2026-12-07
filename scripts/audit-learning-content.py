"""Inventory rendered main-site pages against the exported sitemap."""
import argparse
import csv
import re
import runpy
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
TREE = runpy.run_path(str(ROOT / "scripts/audit-existing-content.py"))["Tree"]
OUT = ROOT / "apps/web/out"
SITE = "https://jongfolio.com"


def is_route(href, prefixes):
    return any(href == prefix or href.startswith(prefix + "/") for prefix in prefixes)


def preceding_date_label(node):
    text = ""
    for sibling in node.parent.children:
        if sibling is node:
            break
        text = text + sibling if isinstance(sibling, str) else ""
    match = re.search(r"(作成|公開|更新)日?\s*$", text)
    return match[1] if match else ""


def inspect(route, path, indexed):
    nodes = list(TREE(path.read_text(encoding="utf-8")).root.walk())
    main = next((node for node in nodes if node.tag == "main"), None)
    body = list(main.walk()) if main else []
    content = main.text(exclude=True) if main else ""
    chars = len("".join(content.split()))
    links = {urlsplit(node.attrs.get("href", "")).path.rstrip("/") for node in body
             if node.tag == "a" and node.attrs.get("href", "").startswith("/")}
    author = any(re.search(r"雀フォリオ運営(?:（麻雀プロ）|\s*／\s*作成)", node.text())
                 for node in body if node.tag == "p" or node.tag == "a")
    labeled_dates = {preceding_date_label(node): node.attrs["datetime"]
                     for node in body if node.tag == "time" and node.attrs.get("datetime")}
    dates = set(labeled_dates.values())
    published = labeled_dates.get("公開", "")
    updated = labeled_dates.get("更新", "")
    sources = any(node.tag == "a" and urlsplit(node.attrs.get("href", "")).hostname
                  in {"tenhou.net", "m-league.jp", "saikouisen.com", "www.nihon-majan.org", "www.sega-mj.com"}
                  for node in body)
    tile_rows = {"tileFigureRow", "learningGuidePracticeTiles", "learningGuideInlineHand"}
    examples = sum(node.tag != "img"
                   and (tile_rows.intersection(node.attrs.get("class", "").split())
                        or (node.tag == "figure" and "studyCases_" in node.attrs.get("class", "")
                            and "_hand__" in node.attrs.get("class", "")))
                   and any(child.tag == "img" and "/tiles/" in child.attrs.get("src", "") for child in node.walk())
                   for node in body)
    related = any(link != route and is_route(link, ("/learn", "/rules")) for link in links)
    trainer = any(is_route(link, ("/trainer", "/training")) for link in links)
    tool = any(is_route(link, ("/tools", "/analysis", "/toolbox")) for link in links)
    reference = route in ("/rules/yaku", "/learn/glossary")
    lesson = route.startswith("/learn/guides/") or any("learningLessonMain" in node.attrs.get("class", "").split() for node in body)
    article = lesson or (route.startswith("/rules/") and not reference)
    flags = []
    if reference and (not content or not (related and trainer)):
        flags.append("導入・回遊を確認")
    if article:
        if chars < 1500:
            flags.append("1500字未満")
        if examples <= 2:
            flags.append("牌図2例以下")
        if not author:
            flags.append("著者なし")
        if not dates:
            flags.append("日付表示なし")
        if published and updated and updated < published:
            flags.append("更新日が公開日より前")
        if not sources:
            flags.append("公式出典なし")
    robots = next((n.attrs.get("content", "") for n in nodes if n.tag == "meta" and n.attrs.get("name") == "robots"), "")
    return [SITE + route, "掲載" if indexed else "対象外", robots,
            "学習記事" if lesson else "参照" if reference else "ルール記事" if article else "その他",
            chars, "有" if author else "", published, updated, " ".join(sorted(dates)),
            "有" if sources else "", examples, "有" if related else "", "有" if trainer else "", "有" if tool else "", "・".join(flags)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("report", type=Path)
    parser.add_argument("--check-dates", action="store_true", help="Fail if a displayed update predates publication.")
    args = parser.parse_args()
    sitemap = ET.parse(OUT / "sitemap.xml")
    urls = [entry.text for entry in sitemap.findall(".//{*}loc")]
    included = {urlsplit(url).path.rstrip("/") or "/" for url in urls}
    routes = {"/" if path.parent == OUT else "/" + path.parent.relative_to(OUT).as_posix()
              for path in OUT.rglob("index.html")}
    rows = [inspect(route, OUT / route.strip("/") / "index.html", route in included) for route in sorted(routes | included)]
    args.report.parent.mkdir(parents=True, exist_ok=True)
    with args.report.open("w", encoding="utf-8-sig", newline="") as report:
        writer = csv.writer(report)
        writer.writerow(["URL", "サイトマップ", "robots", "種別", "本文目安文字数", "著者", "公開日", "更新日",
                         "表示日付", "公式出典", "牌図例数", "関連記事", "トレーナー", "ツール", "要確認理由"])
        writer.writerows(rows)
    print(f"HTML routes: {len(rows)}, sitemap: {len(included)}, flags: {sum(bool(row[-1]) for row in rows)}")
    print(Counter(row[3] for row in rows))
    print(Counter(flag for row in rows for flag in row[-1].split("・") if flag))
    if args.check_dates:
        contradictions = [row[0] for row in rows if "更新日が公開日より前" in row[-1]]
        if contradictions:
            parser.exit(1, "Updates preceding publication:\n" + "\n".join(contradictions) + "\n")


if __name__ == "__main__":
    main()
