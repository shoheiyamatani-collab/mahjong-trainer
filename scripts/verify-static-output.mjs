import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sitemapCoverageErrors } from "./static-sitemap-checks.mjs";
import { canonicalRouteRedirects } from "./static-publication.mjs";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputRoot = path.join(repositoryRoot, "apps", "web", "out");
const sitemapPath = path.join(outputRoot, "sitemap.xml");
const publicationPolicyPath = path.join(repositoryRoot, "packages", "content-index-policy", "src", "publicationPolicy.json");
const siteOrigin = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://jongfolio.com").origin;
const isReviewMode = process.env.ADSENSE_REVIEW_MODE === "true";
const isMLeagueSeparate = Boolean(process.env.MLEAGUE_STANDALONE_URL);
const isVideoSeparate = Boolean(process.env.VIDEO_STANDALONE_URL);
const errors = [];
const checkedReferences = new Set();
let outputFilePaths = new Set();
let reviewModeNoindexRoutePrefixes = [];

async function collectFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectFiles(entryPath));
    else if (entry.isFile()) files.push(entryPath);
  }

  return files;
}

async function checkReferencesInBatches(references, batchSize = 128) {
  const uniqueReferences = [...references];
  for (let index = 0; index < uniqueReferences.length; index += batchSize) {
    const batch = uniqueReferences.slice(index, index + batchSize);
    const results = await Promise.all(batch.map(async (reference) => {
      const resolved = await resolveStaticReference(reference);
      return resolved && !resolved.exists ? reference : null;
    }));
    for (const missing of results) {
      if (missing) errors.push(`内部リンクまたはアセットの出力がありません: ${missing}`);
    }
  }
}

function stripTags(value) {
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function getMetaContent(html, name) {
  return getMetaContents(html, name)[0] ?? "";
}

function getMetaContents(html, name) {
  const values = [];
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const metaName = tag.match(/\bname=["']([^"']+)["']/i)?.[1];
    if (metaName?.toLowerCase() !== name.toLowerCase()) continue;
    values.push(tag.match(/\bcontent=["']([^"']*)["']/i)?.[1] ?? "");
  }
  return values;
}

function getCanonicalHref(html) {
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    const rel = tag.match(/\brel=["']([^"']+)["']/i)?.[1]?.toLowerCase().split(/\s+/) ?? [];
    if (!rel.includes("canonical")) continue;
    return tag.match(/\bhref=["']([^"']+)["']/i)?.[1] ?? "";
  }
  return "";
}

function htmlPathForUrl(pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  const relativePath = decodedPath.replace(/^\/+/, "");
  const candidates = path.extname(relativePath)
    ? [path.join(outputRoot, relativePath)]
    : [path.join(outputRoot, relativePath, "index.html"), path.join(outputRoot, `${relativePath}.html`)];

  for (const candidate of candidates) {
    const relative = path.relative(outputRoot, candidate);
    if (relative.startsWith("..") || path.isAbsolute(relative)) continue;
    if (outputFilePaths.has(relative.replaceAll("\\", "/"))) return candidate;
  }
  return null;
}

function resolveStaticReference(rawValue) {
  const value = rawValue.replaceAll("&amp;", "&").trim();
  if (!value || value.startsWith("#") || value.startsWith("data:") || value.startsWith("blob:") || value.startsWith("javascript:")) return null;

  let url;
  try {
    url = new URL(value, siteOrigin);
  } catch {
    return null;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.origin !== siteOrigin) return null;

  const candidate = htmlPathForUrl(url.pathname);
  if (!candidate) return { value, exists: false };
  return { value, exists: true };
}

try {
  const [sitemapXml, htmlFiles, publicationPolicyJson] = await Promise.all([
    readFile(sitemapPath, "utf8"),
    collectFiles(outputRoot),
    readFile(publicationPolicyPath, "utf8")
  ]);
  reviewModeNoindexRoutePrefixes = JSON.parse(publicationPolicyJson).reviewModeNoindexRoutePrefixes;
  outputFilePaths = new Set(htmlFiles.map((file) => path.relative(outputRoot, file).replaceAll("\\", "/")));
  const sitemapUrls = [...sitemapXml.matchAll(/<loc>(.*?)<\/loc>/gi)].map((match) => match[1]);
  if (sitemapUrls.length === 0) errors.push("sitemap.xml にURLがありません。");

  if (process.env.CF_PAGES === "1") {
    const redirects = await readFile(path.join(outputRoot, "_redirects"), "utf8");
    const publishedRules = new Set(redirects.split(/\r?\n/).map((rule) => rule.trim()));
    const expectedCanonicalRedirects = canonicalRouteRedirects(sitemapUrls, siteOrigin);
    for (const rule of expectedCanonicalRedirects.split("\n").filter(Boolean)) {
      if (!publishedRules.has(rule)) {
        errors.push(`canonicalの末尾スラッシュを統一する転送がありません: ${rule}`);
      }
    }
    const manualRules = await readFile(path.join(outputRoot, "..", "public", "_redirects"), "utf8");
    const canonicalPaths = new Set(sitemapUrls.map((value) => new URL(value).pathname.replace(/\/$/, "") || "/"));
    for (const line of manualRules.split(/\r?\n/)) {
      const rule = line.trim();
      if (!rule || rule.startsWith("#")) continue;
      const [source, target] = rule.split(/\s+/);
      if (!publishedRules.has(rule)) errors.push(`手動リダイレクトが静的出力にありません: ${rule}`);
      if (canonicalPaths.has(source.replace(/\/$/, "") || "/")) errors.push(`手動リダイレクト元がサイトマップに含まれています: ${source}`);
      if (target?.startsWith("/") && !target.includes(":") && !htmlPathForUrl(new URL(target, siteOrigin).pathname)) {
        errors.push(`手動リダイレクト先の静的HTMLがありません: ${rule}`);
      }
    }
  }

  const sitemapPaths = new Set();
  for (const sitemapUrl of sitemapUrls) {
    let url;
    try {
      url = new URL(sitemapUrl);
    } catch {
      errors.push(`不正なサイトマップURL: ${sitemapUrl}`);
      continue;
    }

    const normalizedPath = url.pathname.replace(/\/$/, "") || "/";
    if (url.origin !== siteOrigin || url.search || url.hash) errors.push(`サイトマップURLが正規URLではありません: ${sitemapUrl}`);
    if (sitemapPaths.has(normalizedPath)) errors.push(`サイトマップに重複URLがあります: ${normalizedPath}`);
    sitemapPaths.add(normalizedPath);
    const htmlPath = htmlPathForUrl(url.pathname);
    if (!htmlPath) {
      errors.push(`サイトマップURLの静的HTMLがありません: ${url.pathname}`);
      continue;
    }

    const html = await readFile(htmlPath, "utf8");
    const title = stripTags(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
    const h1 = stripTags(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "");
    const description = getMetaContent(html, "description").trim();
    const robots = [...getMetaContents(html, "robots"), ...getMetaContents(html, "googlebot")].join(" ");
    const canonicalHref = getCanonicalHref(html);

    if (!title) errors.push(`title がありません: ${url.pathname}`);
    if (!h1) errors.push(`H1 がありません: ${url.pathname}`);
    if (!description) errors.push(`description がありません: ${url.pathname}`);
    if (/\bnoindex\b/i.test(robots)) errors.push(`noindexページがサイトマップに含まれています: ${url.pathname}`);
    if (!canonicalHref) {
      errors.push(`canonical がありません: ${url.pathname}`);
    } else {
      const canonical = new URL(canonicalHref, siteOrigin);
      if (canonical.href !== url.href) {
        errors.push(`canonical がサイトマップURLと一致しません: ${url.pathname} -> ${canonical.href}`);
      }
    }
  }

  if (sitemapUrls.some((sitemapUrl) => new URL(sitemapUrl).pathname.endsWith(".txt"))) {
    errors.push("Next.jsの静的ルーター用テキストデータがサイトマップに含まれています。");
  }

  if (isReviewMode) {
    for (const prefix of reviewModeNoindexRoutePrefixes) {
      if (isMLeagueSeparate && prefix === "/mleague") continue;
      if (isVideoSeparate && prefix === "/videos") continue;
      const normalizedPrefix = prefix.replace(/^\/+|\/+$/g, "");
      const routeHtmlFiles = htmlFiles.filter((file) => {
        const relative = path.relative(outputRoot, file).replaceAll("\\", "/");
        return relative.endsWith(".html") && relative.startsWith(`${normalizedPrefix}/`);
      });
      if (routeHtmlFiles.length === 0) {
        errors.push(`審査モード対象のページが静的出力にありません: ${prefix}`);
        continue;
      }
      for (const htmlFile of routeHtmlFiles) {
        const html = await readFile(htmlFile, "utf8");
        const robots = `${getMetaContent(html, "robots")} ${getMetaContent(html, "googlebot")}`;
        if (!/\bnoindex\b/i.test(robots)) {
          errors.push(`審査モード対象ページにnoindexがありません: ${path.relative(outputRoot, htmlFile)}`);
        }
      }
      const sitemapEntries = [...sitemapPaths].filter((pathname) =>
        pathname === prefix || pathname.startsWith(`${prefix.replace(/\/$/, "")}/`)
      );
      if (sitemapEntries.length) errors.push(`審査モード対象ページがサイトマップに含まれています: ${sitemapEntries.join(", ")}`);
    }
  }

  const roadmapHtmlPath = htmlPathForUrl("/learn/roadmap");
  if (roadmapHtmlPath) {
    const roadmapHtml = await readFile(roadmapHtmlPath, "utf8");
    const roadmapEntries = [...roadmapHtml.matchAll(/data-roadmap-step=["'](\d+)["']/g)].map((match) => Number(match[1]));
    const missingSteps = Array.from({ length: 11 }, (_, index) => index + 1).filter((step) => !roadmapEntries.includes(step));
    if (missingSteps.length) errors.push(`初心者ロードマップの静的HTMLに学習ステップがありません: ${missingSteps.join(", ")}`);
  } else {
    errors.push("初心者ロードマップの静的HTMLがありません。");
  }

  if (!isVideoSeparate) {
    const efficiencyArticlePath = htmlPathForUrl("/videos/strategy/intermediate-tile-efficiency-26-rules");
    if (efficiencyArticlePath) {
      const efficiencyArticleHtml = await readFile(efficiencyArticlePath, "utf8");
      const renderedRuleCount = [...efficiencyArticleHtml.matchAll(/class=["']videoTheoryRule["']/g)].length;
      if (renderedRuleCount !== 26) {
        errors.push(`牌効率26セオリー記事の静的HTMLに表示される項目数が不正です: ${renderedRuleCount}/26`);
      }
      if (!efficiencyArticleHtml.includes("約13分で読める")) {
        errors.push("牌効率26セオリー記事の個別ページと一覧で読了目安が一致していません。");
      }
    } else {
      errors.push("牌効率26セオリー記事の静的HTMLがありません。");
    }
  }

  const mleagueHomePath = htmlPathForUrl("/mleague");
  if (mleagueHomePath) {
    const mleagueHomeHtml = await readFile(mleagueHomePath, "utf8");
    const normalizedMleagueHomeHtml = mleagueHomeHtml
      .replace(/<!--.*?-->/gs, "")
      .replace(/\s+/g, " ");
    const nextMatchDate = normalizedMleagueHomeHtml.match(
      /<div class="next-match-date" aria-label="(\d{4}-\d{2}-\d{2}) ((?:日|月|火|水|木|金|土)曜日)[^"]*">[\s\S]*?<strong>(SUN|MON|TUE|WED|THU|FRI|SAT) \/ ([^<]+)<\/strong>/,
    );
    if (!nextMatchDate) {
      errors.push("Mリーグトップの次回対局日表示がありません。");
    } else {
      const [, date, fullWeekday, englishWeekday, japaneseWeekday] = nextMatchDate;
      const dateValue = new Date(`${date}T00:00:00Z`);
      const weekdayIndex = dateValue.getUTCDay();
      const weekdayEn = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
      const weekdayJa = ["日", "月", "火", "水", "木", "金", "土"];
      const weekdayFullJa = ["日曜日", "月曜日", "火曜日", "水曜日", "木曜日", "金曜日", "土曜日"];
      if (
        Number.isNaN(weekdayIndex)
        || englishWeekday !== weekdayEn[weekdayIndex]
        || japaneseWeekday !== weekdayJa[weekdayIndex]
        || fullWeekday !== weekdayFullJa[weekdayIndex]
      ) {
        errors.push(`Mリーグトップの次回対局日に誤った曜日が表示されています: ${date} ${fullWeekday} / ${englishWeekday} / ${japaneseWeekday}`);
      }
    }
    if (normalizedMleagueHomeHtml.includes("10.27") && !normalizedMleagueHomeHtml.includes("TUE / 火")) {
      errors.push("2026年10月27日のMリーグトップに火曜日の表示がありません。");
    }
  } else if (!isMLeagueSeparate) {
    errors.push("Mリーグトップの静的HTMLがありません。");
  }
  if (isMLeagueSeparate && htmlFiles.some((file) => /^mleague\/|^videos\/mleague-clips\//.test(path.relative(outputRoot, file).replaceAll("\\", "/")))) {
    errors.push("分離後の本体にMリーグの静的ファイルが残っています。");
  }
  if (isVideoSeparate) {
    const hasVideoHtml = htmlFiles.some((file) =>
      /^videos(?:\.html$|\/index\.html$|\/strategy(?:\.html$|\/))/.test(path.relative(outputRoot, file).replaceAll("\\", "/"))
    );
    if (hasVideoHtml) errors.push("分離後の本体に動画学習ページの静的HTMLが残っています。");
    if ([...sitemapPaths].some((pathname) => /^\/videos(?:\/?$|\/strategy(?:$|\/))/.test(pathname))) {
      errors.push("分離後の本体サイトマップに動画学習ページが残っています。");
    }
    const redirects = await readFile(path.join(outputRoot, "_redirects"), "utf8");
    const expectedVideoOrigin = new URL(process.env.VIDEO_STANDALONE_URL).origin;
    const redirectRules = new Set(redirects.split(/\r?\n/).map((line) => line.trim()));
    for (const [source, destination] of [
      ["/videos", "/videos/strategy"],
      ["/videos/", "/videos/strategy"],
      ["/videos/strategy/*", "/videos/strategy/:splat"],
    ]) {
      if (!redirectRules.has(`${source} ${expectedVideoOrigin}${destination} 301`)) {
        errors.push(`旧動画学習URLから動画専用サイトへの転送がありません: ${source}`);
      }
    }
  }

  for (const route of [...(!isVideoSeparate ? ["/videos/strategy"] : []), "/trainer", "/learn/guides", ...(!isMLeagueSeparate ? ["/mleague"] : [])]) {
    for (const pathVariant of [route, `${route}/`]) {
      if (!htmlPathForUrl(pathVariant)) {
        errors.push(`主要URLの静的HTMLがありません: ${pathVariant}`);
      }
    }
  }

  const references = new Set();
  const exportedPages = [];
  const htmlPages = htmlFiles.filter((file) => file.endsWith(".html"));
  const videoHtmlPages = htmlPages.filter((file) =>
    path.relative(outputRoot, file).replaceAll("\\", "/").startsWith("videos/")
  );
  for (const htmlFile of videoHtmlPages) {
    const html = await readFile(htmlFile, "utf8");
    const canonicalHref = getCanonicalHref(html);
    const pagePath = path.relative(outputRoot, htmlFile).replaceAll("\\", "/");
    if (!canonicalHref) {
      errors.push(`動画ページにcanonicalがありません: ${pagePath}`);
      continue;
    }
    const canonical = new URL(canonicalHref, siteOrigin);
    if (canonical.origin !== siteOrigin || !canonical.pathname.startsWith("/videos/")) {
      errors.push(`動画ページcanonicalが動画URLを指していません: ${pagePath} -> ${canonical.href}`);
    }
  }

  for (let index = 0; index < htmlPages.length; index += 48) {
    const pages = htmlPages.slice(index, index + 48);
    const pageReferences = await Promise.all(pages.map(async (htmlFile) => {
      const html = await readFile(htmlFile, "utf8");
      const pagePath = path.relative(outputRoot, htmlFile).replaceAll("\\", "/");
      const route = pagePath === "index.html" ? "/" : `/${pagePath.replace(/(?:\/index)?\.html$/, "")}`;
      exportedPages.push({
        route,
        canonical: getCanonicalHref(html),
        noindex: /\bnoindex\b/i.test([...getMetaContents(html, "robots"), ...getMetaContents(html, "googlebot")].join(" "))
      });
      // Verification must not depend on an ad-serving script on every route.
      if (getMetaContent(html, "google-adsense-account") !== "ca-pub-7962600450986425") {
        errors.push(`AdSense所有権確認メタタグがありません: ${pagePath}`);
      }
      if (/<script\b[^>]*\bsrc=["'][^"']*\/adsbygoogle\.js\b/i.test(html)) {
        errors.push(`配信停止中の広告スクリプトが出力されています: ${pagePath}`);
      }
      const localReferences = [];
      for (const match of html.matchAll(/\b(?:href|src)=["']([^"']+)["']/gi)) {
        const value = match[1].replaceAll("&amp;", "&").trim();
        if (!value || value.startsWith("#") || value.startsWith("data:") || value.startsWith("blob:") || value.startsWith("javascript:")) continue;
        try {
          const url = new URL(value, siteOrigin);
          if ((url.protocol === "http:" || url.protocol === "https:") && url.origin === siteOrigin) {
            localReferences.push(url.pathname);
          }
        } catch {
          continue;
        }
      }
      return localReferences;
    }));
    for (const pageReferenceList of pageReferences) {
      for (const reference of pageReferenceList) references.add(reference);
    }
  }
  for (const reference of references) checkedReferences.add(reference);
  await checkReferencesInBatches(references);
  errors.push(...sitemapCoverageErrors(exportedPages, sitemapUrls, siteOrigin));

  const adsTxt = await readFile(path.join(outputRoot, "ads.txt"), "utf8");
  if (!/^google\.com,\s*pub-7962600450986425,\s*DIRECT,\s*f08c47fec0942fa0\s*$/m.test(adsTxt)) {
    errors.push("ads.txt のパブリッシャー情報が一致しません。");
  }

  if (errors.length) {
    console.error(`静的出力チェック失敗 (${errors.length}件)`);
    for (const error of errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log(`静的出力チェック成功: サイトマップ${sitemapUrls.length}URL、内部参照${checkedReferences.size}件を確認しました。`);
  }
} catch (error) {
  if (error?.code === "ENOENT") {
    console.error("静的出力が見つかりません。先にCF_PAGES=1で pnpm build を実行してください。");
    process.exitCode = 1;
  } else {
    throw error;
  }
}
