"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  countsToTiles, emptyCheckerBetaInput, parseRedHand, sumCounts, tileIndex, validateCounts,
  type BetaAverages, type BetaCandidate, type BetaNextTenpai, type BetaOneShanten, type BetaUraOutcome, type BetaWait, type BetaWinScore, type CheckerBetaInput, type HandScoreResult, type Tile
} from "@mahjong-trainer/mahjong-core";
import { getTileName, TileStrip, tileAssetName } from "../../../components/TileFigures";
import { CHECKER_SAMPLE_HAND } from "../../../tools/toolLearningExamples";
import { RedTilePicker } from "./RedTilePicker";
import { goodShapePercent, rankWithinShanten, recommendedDiscards, sortByShantenRank } from "./candidateRanks";
import styles from "./checker-beta.module.css";

const WINDS = ["東", "南", "西", "北"] as const;
const DEFAULT_FIELDS = { hand: CHECKER_SAMPLE_HAND, visible: "", river: "", indicators: "" };
type Fields = typeof DEFAULT_FIELDS;
type SortKey = "ukeire" | "average" | "shape";
const SORTS: Array<[SortKey, string]> = [["ukeire", "受け入れ順"], ["average", "平均打点順"], ["shape", "良形率順"]];
const SCORE_MODES = [["red", "赤あり"], ["plain", "赤なし"]] as const;
type ScoreMode = typeof SCORE_MODES[number][0];
const STRATEGIES = [["riichi", "リーチ"], ["dama", "ダマ"]] as const;
type Strategy = typeof STRATEGIES[number][0];
const MAX_COMPARISON = 4;
const number = (n: number) => Math.round(n).toLocaleString("ja-JP");
const shantenLabel = (n: number) => n === 0 ? "テンパイ" : n === 1 ? "一向聴" : `${n}向聴`;

function decodeCounts(value: string | null): number[] | null {
  if (!value) return null;
  const counts = value.split(",").map(Number);
  if (counts.length !== 34 || !counts.every(n => Number.isInteger(n) && n >= 0 && n <= 4)) return null;
  return counts;
}
function textFor(counts: number[]): string {
  return countsToTiles(counts).join(" ");
}
function textForRed(counts: number[], red: number[]): string {
  const normal = counts.map((n, i) => n - red[i]!);
  return [...countsToTiles(normal), ...countsToTiles(red).map(t => `0${t[1]}`)].join(" ");
}
const candidateKey = (c: BetaCandidate) => c.discard ? `${c.discard}${c.discardRed ? "-red" : ""}` : "現在の手牌";
const candidateLabel = (c: BetaCandidate) => c.discard ? `${getTileName(tileAssetName(c.discard, c.discardRed))}切り` : "現在の手牌";
const avg = (n: number | null | undefined) => n == null ? "対象なし" : `${number(n)}点`;
function branchAverage(data: BetaOneShanten, mode: ScoreMode, strategy: Strategy) {
  if (strategy === "dama") return mode === "red" ? data.withRedDamaAverage : data.noRedDamaAverage;
  return mode === "red" ? data.withRedAverage : data.noRedAverage;
}
function candidatePoints(candidate: BetaCandidate, mode: ScoreMode, strategy: Strategy) {
  return candidate.oneShanten ? branchAverage(candidate.oneShanten, mode, strategy)
    : candidate.redAverages?.[mode === "red" ? "withRed" : "noRed"][strategy === "riichi" ? "tsumoRiichi" : "tsumoDama"];
}
const METRICS = [
  { key: "ukeire", label: "受け入れ", unit: "枚", focus: "受け入れ重視" },
  { key: "plain", label: "赤なし平均打点", unit: "点", focus: "打点重視・赤なし" },
  { key: "red", label: "赤あり平均打点", unit: "点", focus: "打点重視・赤あり" },
  { key: "shape", label: "良形率", unit: "%", focus: "良形重視" },
] as const;
type Metric = typeof METRICS[number];
const visibleMetrics = (mode: ScoreMode) => METRICS.filter(metric => metric.key === "ukeire" || metric.key === mode || metric.key === "shape");
function metricValue(c: BetaCandidate, key: Metric["key"], strategy: Strategy) {
  if (key === "ukeire") return c.ukeireCount;
  if (key === "shape") return c.oneShanten ? goodShapePercent(c.oneShanten.draws) : null;
  return c.shanten <= 1 ? candidatePoints(c, key, strategy) : undefined;
}
function metricNumber(value: number | null | undefined, unit: string) {
  return value == null ? <span className={styles.noMetric}>—</span> : <>{number(value)}<small className={styles.metricUnit}>{unit}</small></>;
}
function UkeireNumber({ candidate }: { candidate: BetaCandidate }) {
  return <>{number(candidate.ukeire.length)}<small className={styles.metricUnit}>種</small>{" "}{metricNumber(candidate.ukeireCount, "枚")}</>;
}
function Comparison({ candidates, metrics, strategy, onRemove, onClear }: { candidates: BetaCandidate[]; metrics: Metric[]; strategy: Strategy; onRemove: (key: string) => void; onClear: () => void }) {
  return <section id="beta-comparison" className={styles.compare} aria-labelledby="beta-comparison-title" tabIndex={-1}>
    <header className={styles.compareHeader}><div><h3 id="beta-comparison-title">最大{MAX_COMPARISON}候補を比較</h3>
      <p role="status">{candidates.length}/{MAX_COMPARISON} 選択中{candidates.length === 1 ? " · 同じシャンテン数の候補を追加" : ""}</p></div>
      {candidates.length > 0 && <button type="button" className={styles.clearCompare} onClick={onClear}>選択をクリア</button>}
    </header>
    {candidates.length === 0 ? <p className={styles.compareHelp}>打牌候補の「比較に追加」を押すと、受け入れと平均打点を横並びで確認できます。</p> :
      <div className={styles.compareScroll} tabIndex={candidates.length >= 3 ? 0 : undefined} role="region" aria-label="選択した候補の比較表">
      <table className={styles.compareTable} data-count={candidates.length}>
        <thead><tr><th scope="col">比較項目</th>{candidates.map(c => {
          const key = candidateKey(c);
          return <th scope="col" key={key}><div className={styles.compareHand}>
            {c.discard && <TileStrip compact tiles={[tileAssetName(c.discard, c.discardRed)]} />}
            <span>{candidateLabel(c)}</span><button type="button" onClick={() => onRemove(key)} aria-label={candidateLabel(c) + "を比較から外す"}>外す</button>
          </div></th>;
        })}</tr></thead>
        <tbody>{metrics.map(metric => {
          const values = candidates.map(c => metricValue(c, metric.key, strategy));
          const comparable = values.flatMap(value => value == null ? [] : [Math.round(value)]);
          const best = Math.max(...comparable);
          const hasDifference = comparable.some(value => value !== best);
          return <tr key={metric.key} data-metric={metric.key}><th scope="row">{metric.label}</th>{values.map((value, i) => {
            const ahead = hasDifference && value != null && Math.round(value) === best;
            return <td key={candidateKey(candidates[i]!)} data-ahead={ahead}><strong>{metric.key === "ukeire" ? <UkeireNumber candidate={candidates[i]!} /> : metricNumber(value, metric.unit)}</strong></td>;
          })}</tr>;
        })}</tbody>
      </table></div>}
  </section>;
}
const AVERAGE_ROWS: Array<[keyof BetaAverages, string]> = [["ronDama", "ダマ・ロン"], ["ronRiichi", "リーチ・ロン"], ["tsumoDama", "ダマ・ツモ"], ["tsumoRiichi", "リーチ・ツモ"]];
function makeInput(fields: Fields, roundWind: Tile, seatWind: Tile, draws: number): CheckerBetaInput {
  const parts = { hand: parseRedHand(fields.hand), visible: parseRedHand(fields.visible), river: parseRedHand(fields.river), indicators: parseRedHand(fields.indicators) };
  const input = { hand: parts.hand.counts, visible: parts.visible.counts, river: parts.river.counts,
    indicators: parts.indicators.counts, roundWind, seatWind, draws, estimateUra: true,
    redFives: { hand: parts.hand.red, visible: parts.visible.red, river: parts.river.red, indicators: parts.indicators.red } };
  validateCounts(input.hand);
  if (![13, 14].includes(sumCounts(input.hand))) throw new Error("手牌は13枚または14枚にしてください。");
  validateCounts(input.hand.map((n, i) => n + input.visible[i]! + input.river[i]! + input.indicators[i]!));
  if (sumCounts(input.indicators) > 5) throw new Error("ドラ表示牌は5枚までです。");
  if (!Number.isInteger(draws) || draws < 0 || draws > 18) throw new Error("残りツモ回数は0〜18回です。");
  return input;
}
function queryFor(input: CheckerBetaInput) {
  const query = new URLSearchParams({ hand: input.hand.join(","), visible: input.visible.join(","), river: input.river.join(","),
    indicators: input.indicators.join(","), round: input.roundWind, seat: input.seatWind, draws: String(input.draws) }).toString();
  const params = new URLSearchParams(query);
  if (input.redFives) for (const part of ["hand", "visible", "river", "indicators"] as const) params.set(`red${part}`, input.redFives[part].join(","));
  return params.toString();
}
function ScoreLine({ score }: { score: HandScoreResult | null }) {
  if (!score) return <span>役なし</span>;
  const s = score.score;
  return <span>{score.yaku.map(y => `${y.name}${y.isYakuman ? "" : `${y.han}翻`}`).join("・")} / {s.fu == null ? s.limitLabel : `${s.han}翻${s.fu}符`} / {number(s.totalPoints)}点
    {s.payments.length > 1 || s.payments[0]?.label === "子全員" ? `（${s.payments.map(p => `${p.label} ${number(p.points)}`).join("、")}）` : ""}</span>;
}
function UraBreakdown({ outcomes }: { outcomes?: BetaUraOutcome[] }) {
  if (!outcomes?.length) return null;
  return <small className={styles.uraBreakdown}>{outcomes.map(({ han, probability }) => {
    const pct = probability * 100;
    const value = pct < .1 ? "<0.1" : pct.toFixed(1).replace(/\.0$/, "");
    return <span key={han}>{han === 0 ? "裏なし" : "裏" + han} {value}%</span>;
  })}</small>;
}

function WaitDetails({ waits, mode, strategy }: { waits: BetaWait[]; mode: ScoreMode; strategy: Strategy }) {
  const label = strategy === "riichi" ? "リーチ" : "ダマ";
  const line = (score: BetaWinScore) => <>
    <ScoreLine score={score[strategy]} />
    {strategy === "riichi" && score.riichiAverage != null && <small>（裏なし）／ 裏ドラ込み平均 {avg(score.riichiAverage)}</small>}
  </>;
  return <details className={styles.details}><summary>平均打点の内訳を見る（待ち別）</summary>
    {waits.map(w => {
      const variants = mode === "red" ? w.redComparison ?? [] : [{ ...w, red: false }];
      return <section className={styles.wait} key={w.tile}>
        <div className={styles.waitTitle}><TileStrip compact tiles={[tileAssetName(w.tile)]} /><strong>{w.remaining}枚</strong>
          {w.furiten && <span>フリテン</span>}</div>
        {strategy === "riichi" && <UraBreakdown outcomes={w.ura} />}
        {variants.map(v => <div key={String(v.red)} className={styles.wait}>
          {mode === "red" && <strong>{v.red ? "赤5で和了" : "通常牌で和了"} {v.remaining}枚</strong>}
          <dl><dt>{label}・ロン</dt><dd>{w.furiten ? "フリテンのためロン不可" : line(v.ron)}</dd>
            <dt>{label}・ツモ</dt><dd>{line(v.tsumo)}</dd></dl>
        </div>)}
      </section>;
    })}
  </details>;
}

function NextTenpai({ tenpai, strategy }: { tenpai: BetaNextTenpai | null; strategy: Strategy }) {
  const average = strategy === "riichi" ? tenpai?.averagePoints : tenpai?.damaAveragePoints;
  if (!tenpai || average == null) return <span className={styles.hint}>残りの和了牌なし</span>;
  const asset = tileAssetName(tenpai.discard, tenpai.discardRed);
  return <div className={styles.branchTenpai}>
    <div><strong>平均 {avg(average)}</strong><span>{getTileName(asset)}切り / 待ち{tenpai.waitCount}枚</span></div>
    <ul aria-label="和了牌別の点数">{tenpai.waits.flatMap(w => w.variants.map(v => <li key={w.tile + String(v.red)}>
      <TileStrip compact tiles={[tileAssetName(w.tile, v.red)]} /><small>{v.remaining}枚 × {avg(strategy === "riichi" ? v.points : v.damaPoints)}</small>
      {strategy === "riichi" && <UraBreakdown outcomes={v.ura} />}
    </li>))}</ul>
  </div>;
}

function OneShantenDetails({ data, mode, strategy }: { data: BetaOneShanten; mode: ScoreMode; strategy: Strategy }) {
  if (!data.draws.length) return null;
  const total = data.draws.reduce((sum, d) => sum + d.remaining, 0);
  const red = mode === "red";
  const samples = strategy === "dama" ? (red ? data.withRedDamaSamples : data.noRedDamaSamples) : (red ? data.withRedSamples : data.noRedSamples);
  return <details className={`${styles.details} ${styles.branches}`}>
    <summary>平均打点の内訳を見る（有効牌 {data.draws.length}種）</summary>
    <div className={styles.branchTotals}>
      <span data-metric={mode}>{red ? "赤あり" : "赤なし"} <strong>{avg(branchAverage(data, mode, strategy))}</strong>（{samples}枚分）</span>
    </div>
    <p className={styles.hint}>有効牌を引いた後の平均打点を、引ける枚数で重み付け。各行は{strategy === "riichi" ? "リーチ・ツモ（裏ドラ込み）" : "ダマ・ツモ"}の点数です。
      {samples < total ? "和了牌が残っていないテンパイは平均から除きます。" : ""}</p>
    <div className={styles.branchGrid}>{data.draws.map(d => <article className={styles.branchRow} key={d.tile}>
      <div className={styles.branchDraw}><TileStrip compact tiles={[tileAssetName(d.tile)]} /><strong>{d.remaining}枚</strong></div>
      <div className={styles.branchRule} data-metric={mode}>{red ? (d.withRed?.length ? d.withRed.map(v => <div key={String(v.red)}>
        {d.withRed!.length > 1 || v.red ? <small>{v.red ? "赤5" : "通常5"}を引く · {v.remaining}枚</small> : null}
        <NextTenpai tenpai={v.tenpai} strategy={strategy} />
      </div>) : <span className={styles.hint}>赤ありの打点情報なし</span>) : <NextTenpai tenpai={d.noRed} strategy={strategy} />}</div>
    </article>)}</div>
    <p className={styles.hint}>待ちの残り枚数が最多の打牌を表示。同数ならリーチ時の平均打点が高い打牌を採用し、ダマでも同じ待ちを評価します。</p>
  </details>;
}

export default function CheckerBeta() {
  const [fields, setFields] = useState<Fields>(DEFAULT_FIELDS);
  const [roundWind, setRoundWind] = useState<Tile>("東");
  const [seatWind, setSeatWind] = useState<Tile>("南");
  const [draws, setDraws] = useState(6);
  const [results, setResults] = useState<BetaCandidate[] | null>(null);
  const [submitted, setSubmitted] = useState<CheckerBetaInput | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sort, setSort] = useState<SortKey>("ukeire");
  const [scoreMode, setScoreMode] = useState<ScoreMode>("red");
  const [strategy, setStrategy] = useState<Strategy>("riichi");
  const [selected, setSelected] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const hand = decodeCounts(q.get("hand"));
    if (q.get("strategy") === "dama") setStrategy("dama");
    if (hand) {
      const base = emptyCheckerBetaInput();
      const restore = (part: "hand" | "visible" | "river" | "indicators", counts: number[]) => {
        const red = decodeCounts(q.get(`red${part}`));
        return red && red.every((n, i) => n <= counts[i]!) ? textForRed(counts, red) : textFor(counts);
      };
      setFields({ hand: restore("hand", hand), visible: restore("visible", decodeCounts(q.get("visible")) ?? base.visible),
        river: restore("river", decodeCounts(q.get("river")) ?? base.river), indicators: restore("indicators", decodeCounts(q.get("indicators")) ?? base.indicators) });
      if (WINDS.includes(q.get("round") as typeof WINDS[number])) setRoundWind(q.get("round") as Tile);
      if (WINDS.includes(q.get("seat") as typeof WINDS[number])) setSeatWind(q.get("seat") as Tile);
      const n = Number(q.get("draws") ?? 6); if (Number.isInteger(n) && n >= 0 && n <= 18) setDraws(n);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    setResults(null); setSubmitted(null); setSelected([]); setError(""); setBusy(false);
    let next: Worker | undefined;
    const timer = window.setTimeout(() => {
    try {
      const size = sumCounts(parseRedHand(fields.hand).counts);
      if (size < 13) return;
      const input = makeInput(fields, roundWind, seatWind, draws);
      next = new Worker(new URL("./checkerBeta.worker.ts", import.meta.url));
      setBusy(true);
      next.onmessage = (event: MessageEvent<{ results?: BetaCandidate[]; error?: string }>) => {
        setBusy(false); next?.terminate();
        if (event.data.error) setError(event.data.error);
        else { setResults(event.data.results ?? []); setSubmitted(input); const restored = new URLSearchParams(queryFor(input)); if (new URLSearchParams(window.location.search).get("strategy") === "dama") restored.set("strategy", "dama"); window.history.replaceState(null, "", `?${restored.toString()}`); }
      };
      next.onerror = () => { setBusy(false); setError("解析処理を開始できませんでした。"); next?.terminate(); };
      next.postMessage(input);
    } catch (e) { setBusy(false); setError(e instanceof Error ? e.message : "入力を確認してください。"); }
    }, 180);
    return () => { window.clearTimeout(timer); next?.terminate(); };
  }, [ready, fields, roundWind, seatWind, draws]);
  const update = (key: "hand" | "visible" | "river" | "indicators", value: string) => setFields(f => ({ ...f, [key]: value }));
  const metrics = visibleMetrics(scoreMode);
  const candidates = results ?? [];
  const recommended = recommendedDiscards(candidates, c => candidatePoints(c, scoreMode, strategy));
  const ranks = new Map(metrics.map(metric => [metric.key, rankWithinShanten(candidates, c => metricValue(c, metric.key, strategy))]));
  const sorted = sortByShantenRank(candidates, ranks.get(sort === "average" ? scoreMode : sort)!);
  // Keep the compared sides stable when the candidate list is re-sorted.
  const compare = selected.flatMap(key => { const c = results?.find(candidate => candidateKey(candidate) === key); return c ? [c] : []; });
  const comparisonGroup = compare[0];
  const groups = new Map<number, BetaCandidate[]>();
  for (const c of sorted) {
    const group = groups.get(c.shanten) ?? [];
    group.push(c);
    groups.set(c.shanten, group);
  }
  const removeCandidate = (key: string) => setSelected(s => s.filter(k => k !== key));
  const oldHref = submitted && sumCounts(submitted.hand) === 14
    ? `/analysis/mahjong-tool?hand=${encodeURIComponent(submitted.hand.join(","))}&visible=${encodeURIComponent(submitted.hand.map((_, i) => submitted.visible[i]! + submitted.river[i]! + submitted.indicators[i]!).join(","))}#checker-workspace`
    : "/analysis/mahjong-tool";

  return <main className={`siteMain ${styles.page}`}>
    <nav className={styles.breadcrumb} aria-label="パンくず"><Link href="/tools">解析ツール</Link> / <Link href="/analysis/mahjong-tool">牌理チェッカー</Link> / β</nav>
    <header className={styles.hero}>
      <div><p className={styles.eyebrow}>四人麻雀・門前</p><h1>牌理チェッカー改（β）</h1>
        <p>受け入れと赤あり・赤なしの打点を、牌で見比べる。</p></div>
      <div className={styles.heroArt} aria-hidden="true"><TileStrip tiles={["man4", tileAssetName("5m", true), "man6"]} /></div>
    </header>
    <RedTilePicker fields={fields} onChange={update} />
    <details className={styles.advanced}><summary>詳しい条件・文字入力</summary>
        <div className={styles.fields}>
          <label>手牌の文字入力<input value={fields.hand} onChange={e => update("hand", e.target.value)} placeholder="赤5は 0m / 0p / 0s" /></label>
          <label>見え牌の文字入力<input value={fields.visible} onChange={e => update("visible", e.target.value)} placeholder="自分の河・表示牌を除く" /></label>
          <label>自分の捨て牌<input value={fields.river} onChange={e => update("river", e.target.value)} placeholder="例：19m東" /></label>
          <label>場風<select value={roundWind} onChange={e => setRoundWind(e.target.value as Tile)}>{WINDS.map(w => <option key={w}>{w}</option>)}</select></label>
          <label>自風（東なら親）<select value={seatWind} onChange={e => setSeatWind(e.target.value as Tile)}>{WINDS.map(w => <option key={w}>{w}</option>)}</select></label>
          <label>残り自摸回数<input type="number" min={0} max={18} value={draws} onChange={e => setDraws(Number(e.target.value))} /></label>
        </div>
    </details>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {busy && <p role="status" className={styles.hint}>解析中…</p>}
    {results && submitted && <section className={`${styles.panel} ${styles.resultPanel}`} aria-labelledby="beta-results"><header className={styles.cardHeader}><h2 id="beta-results">打牌候補の比較</h2></header>
      <p className={styles.hint}>平均打点はツモ和了時。イーシャンテンでは有効牌を引いた後、テンパイで{strategy === "riichi" ? "リーチ（裏ドラ込み）" : "ダマ"}にする場合です。</p>
      <div className={styles.resultControls}>
        <div className={styles.scoreMode} role="group" aria-label="平均打点のルール">
          <span aria-hidden="true">平均打点</span>
          {SCORE_MODES.map(([mode, label]) => <button type="button" key={mode} data-metric={mode} aria-pressed={scoreMode === mode} onClick={() => setScoreMode(mode)}>{label}</button>)}
        </div>
        <div className={styles.scoreMode} role="group" aria-label="テンパイ後の選択">
          {STRATEGIES.map(([key, label]) => <button type="button" key={key} aria-pressed={strategy === key} onClick={() => setStrategy(key)}>{label}</button>)}
        </div>
        <div className={styles.sorts} role="group" aria-label="並び替え">{SORTS.map(([key, label]) => <button type="button" key={key} aria-pressed={sort === key} onClick={() => setSort(key)}>{label}</button>)}</div>
      </div>
      <Comparison candidates={compare} strategy={strategy} metrics={metrics.filter(metric => metric.key !== "shape")} onRemove={removeCandidate} onClear={() => setSelected([])} />
      <p className={styles.hint}>☆は最小シャンテン・受け入れ最多の候補。同数なら平均打点と良形率を比べ、打点と良形のトップが違えば両方に付きます。</p>
      <div className={styles.cards}>{[...groups].map(([shanten, candidates]) => <section key={shanten} className={styles.rankGroup} aria-labelledby={`beta-shanten-${shanten}`}>
        <h3 id={`beta-shanten-${shanten}`} className={styles.rankGroupTitle}>{shantenLabel(shanten)} <small>{candidates.length}候補</small></h3>
        {candidates.map(c => {
        const key = candidateKey(c);
        const discardAsset = c.discard ? tileAssetName(c.discard, c.discardRed) : null;
        const picked = selected.includes(key);
        const isRecommended = recommended.has(c);
        const compatible = comparisonGroup == null || (c.shanten === comparisonGroup.shanten && c.metric?.horizon === comparisonGroup.metric?.horizon);
        return <article className={styles.candidate} key={key} data-selected={picked} data-recommended={isRecommended}>
          <div className={styles.candidateHead}>
            {discardAsset && <TileStrip compact tiles={[discardAsset]} />}
            <h3>{isRecommended && <span className={styles.recommendedStar} aria-label="推奨打牌" role="img">☆</span>}{discardAsset ? `${getTileName(discardAsset)}切り` : "現在の手牌"}</h3><span>{shantenLabel(c.shanten)}</span>
          </div>
          <dl className={styles.metrics}>{metrics.map(metric => {
            const rank = ranks.get(metric.key)?.get(c);
            return <div key={metric.key} data-metric={metric.key} data-leading={rank?.leader ?? false}>
              <dt>{metric.label}</dt><dd>{metric.key === "ukeire" ? <UkeireNumber candidate={c} /> : metricNumber(metricValue(c, metric.key, strategy), metric.unit)}</dd>
              {rank && <span className={styles.metricRank}>
                <span className={styles.rankBadge} data-place={rank.place <= 3 ? rank.place : "other"}>{rank.tied ? "同率" : ""}{rank.place}位</span>
                {rank.leader && <span className={styles.metricLead}>{metric.focus}</span>}
              </span>}
            </div>;
          })}</dl>
          <div className={styles.ukeire}>
            <h4>{c.shanten === 0 ? "待ち牌" : "有効牌"}</h4>
            {c.ukeire.length > 0 ? <ul>{c.ukeire.map(w => <li key={w.tile}><TileStrip compact tiles={[tileAssetName(w.tile)]} /><span>{w.remaining}枚</span></li>)}</ul> : <p className={styles.hint}>なし</p>}
          </div>
          <div className={styles.rowDetails}>
          {c.redAverages && <details className={styles.details}><summary>ロン・ダマを含む平均打点</summary>
            <dl>{AVERAGE_ROWS.filter(([k]) => k.endsWith(strategy === "riichi" ? "Riichi" : "Dama")).map(([k, label]) => <div key={k}><dt>{label}</dt><dd>{avg(c.redAverages![scoreMode === "red" ? "withRed" : "noRed"][k])}</dd></div>)}</dl>
          </details>}
          {c.furiten && <p className={styles.warning}>フリテン：全待ちでロン不可。ツモは可能です。</p>}
          {c.waits.length > 0 && <WaitDetails waits={c.waits} mode={scoreMode} strategy={strategy} />}
          {c.oneShanten && <OneShantenDetails data={c.oneShanten} mode={scoreMode} strategy={strategy} />}
          <div className={styles.compareActions}>
            <button type="button" className={styles.compareToggle} aria-pressed={picked} aria-label={candidateLabel(c) + "：比較に追加"}
              disabled={!picked && (selected.length >= MAX_COMPARISON || !compatible)} onClick={() => picked ? removeCandidate(key) : setSelected(keys => keys.length < MAX_COMPARISON ? [...keys, key] : keys)}>
              {picked ? "✓ 比較に追加済み" : "＋ 比較に追加"}
            </button>
            {picked && <a href="#beta-comparison">比較を見る</a>}
          </div>
          </div>
        </article>;
        })}
      </section>)}</div>
      <Link href={oldHref}>同じ牌姿を既存チェッカーで見る</Link>
    </section>}
    <p className={styles.hint}><Link href="/learn/guides/beta-score-vs-ukeire">実例で学ぶ：受け入れ・平均打点・良形率で打牌を比較</Link></p>
    <details className={styles.advanced}><summary>数値の前提と限界</summary>
      <p>赤ありは萬・筒・索に赤5を各1枚、通常5を各3枚とします。赤なしは赤5を通常5に置換します。特定の競技団体のルールを表すものではありません。</p>
      <p>未確認の赤5は未確認牌の中に1枚あると仮定し、通常5と赤5を残り枚数で加重します。受け入れは両者を合わせた枚数です。和了時平均は待ちを固定し、和了可能な牌の枚数で重み付けします。役なし・フリテンのロンは平均から除きます。</p>
      <p>平均打点はテンパイとイーシャンテンに対応します。イーシャンテンは有効牌を1枚引いた場合の条件付き平均で、和了率や局収支ではありません。本場・供託・一発は含めず、表示牌による通常ドラは反映します。</p>
      <p>リーチ時は和了形ごとに、手牌・見え牌・有効牌・和了牌を除いた牌から、裏表示牌を重複なしで抽選する近似です。裏表示牌の枚数は入力したドラ表示牌と同じ（未入力なら1枚）。裏ドラ0枚・1枚・2枚・3枚以上の点数を、それぞれの確率で重み付けします。</p>
      <p>良形率はイーシャンテンのみ。テンパイに進む有効牌のうち、最も広い待ちを選ぶとアガリ牌が5枚以上残る割合です。入力済みの見え牌を除いた枚数で重み付けし、和了率とは区別します。</p>
      <p>フリテンは入力した自分の河と打牌を基準に全待ちへ適用します。同巡内・リーチ後の見逃しは入力できません。副露・槓・特殊ルールは対象外です。</p>
      <Link href="/analysis/mahjong-tool">既存の牌理チェッカーへ</Link>
    </details>
  </main>;
}
