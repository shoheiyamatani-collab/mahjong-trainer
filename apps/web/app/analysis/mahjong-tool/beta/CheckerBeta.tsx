"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  countsToTiles, emptyCheckerBetaInput, parseRedHand, sumCounts, tileIndex, validateCounts,
  type BetaAverages, type BetaCandidate, type BetaNextTenpai, type BetaOneShanten, type BetaWait, type BetaWinScore, type CheckerBetaInput, type HandScoreResult, type Tile
} from "@mahjong-trainer/mahjong-core";
import { getTileName, TileStrip, tileAssetName } from "../../../components/TileFigures";
import { RedTilePicker } from "./RedTilePicker";
import styles from "./checker-beta.module.css";

const WINDS = ["東", "南", "西", "北"] as const;
const DEFAULT_FIELDS = { hand: "34445067m345p123s", visible: "", river: "", indicators: "" };
type Fields = typeof DEFAULT_FIELDS;
type SortKey = "ukeire" | "average" | "redAverage";
const SORTS: Array<[SortKey, string]> = [["ukeire", "受け入れ"], ["average", "赤なし平均"], ["redAverage", "赤あり平均"]];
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
function candidatePoints(candidate: BetaCandidate, red: boolean) {
  return red
    ? candidate.redAverages?.withRed.tsumoRiichi ?? candidate.oneShanten?.withRedAverage
    : candidate.redAverages?.noRed.tsumoRiichi ?? candidate.oneShanten?.noRedAverage;
}
const METRICS = [
  { key: "ukeire", label: "受け入れ", unit: "枚", focus: "受け入れ重視" },
  { key: "plain", label: "赤なし平均打点", unit: "点", focus: "打点重視・赤なし" },
  { key: "red", label: "赤あり平均打点", unit: "点", focus: "打点重視・赤あり" },
] as const;
type Metric = typeof METRICS[number];
function metricValue(c: BetaCandidate, key: Metric["key"]) {
  return key === "ukeire" ? c.ukeireCount : c.shanten <= 1 ? candidatePoints(c, key === "red") : undefined;
}
function leaders(candidates: BetaCandidate[], key: Metric["key"]) {
  if (candidates.length < 2) return new Set<string>();
  const eligible = candidates.flatMap(c => { const value = metricValue(c, key); return value == null ? [] : [{ key: candidateKey(c), value: Math.round(value) }]; });
  const values = eligible.map(row => row.value);
  const max = Math.max(...values);
  return new Set(values.length > 1 && max > Math.min(...values) ? eligible.filter(row => row.value === max).map(row => row.key) : []);
}
function metricNumber(value: number | null | undefined, unit: string) {
  return value == null ? <span className={styles.noMetric}>—</span> : <>{number(value)}<small className={styles.metricUnit}>{unit}</small></>;
}
function Comparison({ candidates, onRemove, onClear }: { candidates: BetaCandidate[]; onRemove: (key: string) => void; onClear: () => void }) {
  const pair = candidates.length === 2;
  return <section id="beta-comparison" className={styles.compare} aria-labelledby="beta-comparison-title" tabIndex={-1}>
    <header className={styles.compareHeader}><div><h3 id="beta-comparison-title">2候補を比較</h3>
      <p role="status">{candidates.length}/2 選択中{candidates.length === 1 ? " · 同じシャンテン数の候補をもう1つ選択" : ""}</p></div>
      {candidates.length > 0 && <button type="button" className={styles.clearCompare} onClick={onClear}>選択をクリア</button>}
    </header>
    {candidates.length === 0 ? <p className={styles.compareHelp}>打牌候補の「比較に追加」を押すと、受け入れと平均打点を横並びで確認できます。</p> :
      <table className={styles.compareTable}>
        <thead><tr><th scope="col">比較項目</th>{[0, 1].map(i => {
          const c = candidates[i];
          return <th scope="col" key={i}>{c ? <div className={styles.compareHand}>
            {c.discard && <TileStrip compact tiles={[tileAssetName(c.discard, c.discardRed)]} />}
            <span>{candidateLabel(c)}</span><button type="button" onClick={() => onRemove(candidateKey(c))} aria-label={candidateLabel(c) + "を比較から外す"}>外す</button>
          </div> : <span className={styles.noMetric}>未選択</span>}</th>;
        })}</tr></thead>
        <tbody>{METRICS.map(metric => {
          const x = metricValue(candidates[0]!, metric.key), y = pair ? metricValue(candidates[1]!, metric.key) : undefined;
          const diff = x == null || y == null ? null : Math.round(x) - Math.round(y);
          return <tr key={metric.key} data-metric={metric.key}><th scope="row">{metric.label}</th>{[x, y].map((value, i) => {
            const ahead = diff != null && (i === 0 ? diff > 0 : diff < 0);
            return <td key={i} data-ahead={ahead}><strong>{metricNumber(value, metric.unit)}</strong>
              {ahead && <span className={styles.lead}>{metric.focus} · ＋{number(Math.abs(diff!))}{metric.unit}</span>}
              {diff === 0 && i === 1 && <span className={styles.tied}>同じ</span>}</td>;
          })}</tr>;
        })}</tbody>
      </table>}
    {candidates.some(c => c.furiten) && <p className={styles.warning}>フリテンの候補はロン不可です。</p>}
  </section>;
}
const AVERAGE_ROWS: Array<[keyof BetaAverages, string]> = [["ronDama", "ダマ・ロン"], ["ronRiichi", "リーチ・ロン"], ["tsumoDama", "ダマ・ツモ"], ["tsumoRiichi", "リーチ・ツモ"]];
function makeInput(fields: Fields, roundWind: Tile, seatWind: Tile, draws: number): CheckerBetaInput {
  const parts = { hand: parseRedHand(fields.hand), visible: parseRedHand(fields.visible), river: parseRedHand(fields.river), indicators: parseRedHand(fields.indicators) };
  const input = { hand: parts.hand.counts, visible: parts.visible.counts, river: parts.river.counts,
    indicators: parts.indicators.counts, roundWind, seatWind, draws,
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
function WaitDetails({ waits }: { waits: BetaWait[] }) {
  return <details className={styles.details}><summary>平均打点の内訳を見る（待ち別）</summary>
    {waits.map(w => <section className={styles.wait} key={w.tile}>
      <div className={styles.waitTitle}><TileStrip compact tiles={[tileAssetName(w.tile)]} /><strong>{w.remaining}枚</strong>
        {w.remaining === 0 && <span>残り0枚</span>}{w.furiten && <span>フリテン</span>}</div>
      <dl><dt>赤なし ダマ・ロン</dt><dd>{w.furiten ? "フリテンのためロン不可" : <ScoreLine score={w.ron.dama} />}</dd>
        <dt>赤なし ダマ・ツモ</dt><dd><ScoreLine score={w.tsumo.dama} /></dd>
        <dt>赤なし リーチ・ロン</dt><dd>{w.furiten ? "フリテンのためロン不可" : <ScoreLine score={w.ron.riichi} />}</dd>
        <dt>赤なし リーチ・ツモ</dt><dd><ScoreLine score={w.tsumo.riichi} /></dd></dl>
      {w.redComparison?.map(v => <div key={String(v.red)} className={styles.wait}>
        <strong>{v.red ? "赤5で和了" : "通常牌で和了"} {v.remaining}枚</strong>
        <p>リーチ・ツモの赤なしとの差：{number(v.tsumo.riichi.score.totalPoints - w.tsumo.riichi.score.totalPoints)}点
          {v.tsumo.riichi.yaku.some(y => y.name === "赤ドラ") ? "（手牌または和了牌の赤ドラを反映）" : "（赤ドラなし）"}</p>
        <dl><dt>ダマ・ロン</dt><dd>{w.furiten ? "フリテンのためロン不可" : <ScoreLine score={v.ron.dama} />}</dd>
          <dt>ダマ・ツモ</dt><dd><ScoreLine score={v.tsumo.dama} /></dd>
          <dt>リーチ・ロン</dt><dd>{w.furiten ? "フリテンのためロン不可" : <ScoreLine score={v.ron.riichi} />}</dd>
          <dt>リーチ・ツモ</dt><dd><ScoreLine score={v.tsumo.riichi} /></dd></dl>
      </div>)}
    </section>)}
  </details>;
}

function NextTenpai({ tenpai }: { tenpai: BetaNextTenpai | null }) {
  if (!tenpai || tenpai.averagePoints == null) return <span className={styles.hint}>残りの和了牌なし</span>;
  const asset = tileAssetName(tenpai.discard, tenpai.discardRed);
  return <div className={styles.branchTenpai}>
    <div><strong>平均 {avg(tenpai.averagePoints)}</strong><span>{getTileName(asset)}切り / 待ち{tenpai.waitCount}枚</span></div>
    <ul aria-label="和了牌別の点数">{tenpai.waits.flatMap(w => w.variants.map(v => <li key={w.tile + String(v.red)}>
      <TileStrip compact tiles={[tileAssetName(w.tile, v.red)]} /><small>{v.remaining}枚 × {avg(v.points)}</small>
    </li>))}</ul>
  </div>;
}

function OneShantenDetails({ data }: { data: BetaOneShanten }) {
  if (!data.draws.length) return null;
  const total = data.draws.reduce((sum, d) => sum + d.remaining, 0);
  return <details className={`${styles.details} ${styles.branches}`}>
    <summary>平均打点の内訳を見る（有効牌 {data.draws.length}種）</summary>
    <div className={styles.branchTotals}>
      <span data-metric="plain">赤なし <strong>{avg(data.noRedAverage)}</strong>（{data.noRedSamples}枚分）</span>
      {data.draws.some(d => d.withRed) && <span data-metric="red">赤あり <strong>{avg(data.withRedAverage)}</strong>（{data.withRedSamples}枚分）</span>}
    </div>
    <p className={styles.hint}>有効牌を引いた後の平均打点を、引ける枚数で重み付け。各行はリーチ・ツモの点数です。
      {data.noRedSamples < total || (data.draws.some(d => d.withRed) && data.withRedSamples < total) ? "和了牌が残っていないテンパイは平均から除きます。" : ""}</p>
    <div className={styles.branchGrid}>{data.draws.map(d => <article className={styles.branchRow} key={d.tile}>
      <div className={styles.branchDraw}><TileStrip compact tiles={[tileAssetName(d.tile)]} /><strong>{d.remaining}枚</strong></div>
      <div className={styles.branchRule} data-metric="plain"><span>赤なし</span><NextTenpai tenpai={d.noRed} /></div>
      {d.withRed?.length ? <div className={styles.branchRule} data-metric="red"><span>赤あり</span>{d.withRed.map(v => <div key={String(v.red)}>
        {d.withRed!.length > 1 || v.red ? <small>{v.red ? "赤5" : "通常5"}を引く · {v.remaining}枚</small> : null}
        <NextTenpai tenpai={v.tenpai} />
      </div>)}</div> : null}
    </article>)}</div>
    <p className={styles.hint}>引いた後は待ちの残り枚数が最多の打牌を表示。同数なら平均打点を優先します。</p>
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
  const [selected, setSelected] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const hand = decodeCounts(q.get("hand"));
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
        else { setResults(event.data.results ?? []); setSubmitted(input); window.history.replaceState(null, "", `?${queryFor(input)}`); }
      };
      next.onerror = () => { setBusy(false); setError("解析処理を開始できませんでした。"); next?.terminate(); };
      next.postMessage(input);
    } catch (e) { setBusy(false); setError(e instanceof Error ? e.message : "入力を確認してください。"); }
    }, 180);
    return () => { window.clearTimeout(timer); next?.terminate(); };
  }, [ready, fields, roundWind, seatWind, draws]);
  const update = (key: "hand" | "visible" | "river" | "indicators", value: string) => setFields(f => ({ ...f, [key]: value }));
  const sorted = [...(results ?? [])].sort((a, b) => a.shanten - b.shanten ||
    (sort === "ukeire" ? b.ukeireCount - a.ukeireCount :
      (candidatePoints(b, sort === "redAverage") ?? -1) - (candidatePoints(a, sort === "redAverage") ?? -1)));
  // Keep the compared sides stable when the candidate list is re-sorted.
  const compare = selected.flatMap(key => { const c = results?.find(candidate => candidateKey(candidate) === key); return c ? [c] : []; });
  const comparisonGroup = compare[0];
  const bestShanten = sorted[0]?.shanten;
  const primaryCandidates = sorted.filter(candidate => candidate.shanten === bestShanten);
  const categoryLeaders = Object.fromEntries(METRICS.map(metric => [metric.key, leaders(primaryCandidates, metric.key)]));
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
      <p className={styles.hint}>平均打点はリーチ・ツモで和了した場合。イーシャンテンは有効牌を引いてテンパイした先の平均です。</p>
      <div className={styles.sorts} role="group" aria-label="比較基準">{SORTS.map(([key, label]) => <button type="button" key={key} aria-pressed={sort === key} onClick={() => setSort(key)}>{label}</button>)}</div>
      <Comparison candidates={compare} onRemove={removeCandidate} onClear={() => setSelected([])} />
      <div className={styles.cards}>{sorted.map(c => {
        const key = candidateKey(c);
        const discardAsset = c.discard ? tileAssetName(c.discard, c.discardRed) : null;
        const red = metricValue(c, "red"), plain = metricValue(c, "plain");
        const picked = selected.includes(key);
        const compatible = comparisonGroup == null || (c.shanten === comparisonGroup.shanten && c.metric?.horizon === comparisonGroup.metric?.horizon);
        return <article className={styles.candidate} key={key} data-selected={picked}>
          <div className={styles.candidateHead}>
            {discardAsset && <TileStrip compact tiles={[discardAsset]} />}
            <h3>{discardAsset ? `${getTileName(discardAsset)}切り` : "現在の手牌"}</h3><span>{shantenLabel(c.shanten)}</span>
          </div>
          <dl className={styles.metrics}>{METRICS.map(metric => {
            const leading = categoryLeaders[metric.key]?.has(key);
            return <div key={metric.key} data-metric={metric.key} data-leading={leading}>
              <dt>{metric.label}</dt><dd>{metricNumber(metricValue(c, metric.key), metric.unit)}</dd>
              {leading && <span className={styles.metricLead}>{metric.focus}</span>}
            </div>;
          })}
            <div data-metric="delta"><dt>赤あり − 赤なし</dt><dd>{red == null || plain == null ? metricNumber(null, "点") : <>{red > plain ? "+" : ""}{metricNumber(red - plain, "点")}</>}</dd></div>
          </dl>
          <div className={styles.ukeire}>
            <h4>{c.shanten === 0 ? "待ち牌" : "有効牌"}</h4>
            {c.ukeire.length > 0 ? <ul>{c.ukeire.map(w => <li key={w.tile}><TileStrip compact tiles={[tileAssetName(w.tile)]} /><span>{w.remaining}枚</span></li>)}</ul> : <p className={styles.hint}>なし</p>}
          </div>
          <div className={styles.rowDetails}>
          {c.redAverages && <details className={styles.details}><summary>ロン・ダマを含む平均と差の理由</summary>
            <dl>{AVERAGE_ROWS.map(([k, label]) => <div key={k}><dt>{label}</dt><dd>赤なし {avg(c.redAverages!.noRed[k])} / 赤あり {avg(c.redAverages!.withRed[k])}</dd></div>)}</dl>
            <p>赤5を持つ場合と、未確認の赤5を引く場合に赤ドラが加わります。満貫などの上限で点数が変わらないこともあります。</p></details>}
          {c.furiten && <p className={styles.warning}>フリテン：全待ちでロン不可。ツモは可能です。</p>}
          {c.waits.length > 0 && <WaitDetails waits={c.waits} />}
          {c.oneShanten && <OneShantenDetails data={c.oneShanten} />}
          <div className={styles.compareActions}>
            <button type="button" className={styles.compareToggle} aria-pressed={picked} aria-label={candidateLabel(c) + "：比較に追加"}
              disabled={!picked && (selected.length >= 2 || !compatible)} onClick={() => picked ? removeCandidate(key) : setSelected(keys => keys.length < 2 ? [...keys, key] : keys)}>
              {picked ? "✓ 比較に追加済み" : "＋ 比較に追加"}
            </button>
            {picked && <a href="#beta-comparison">比較を見る</a>}
          </div>
          </div>
        </article>;
      })}</div>
      <Link href={oldHref}>同じ牌姿を既存チェッカーで見る</Link>
    </section>}
    <details className={styles.advanced}><summary>数値の前提と限界</summary>
      <p>赤ありは萬・筒・索に赤5を各1枚、通常5を各3枚とします。赤なしは赤5を通常5に置換します。特定の競技団体のルールを表すものではありません。</p>
      <p>未確認の赤5は未確認牌の中に1枚あると仮定し、通常5と赤5を残り枚数で加重します。受け入れは両者を合わせた枚数です。和了時平均は待ちを固定し、和了可能な牌の枚数で重み付けします。役なし・フリテンのロンは平均から除きます。</p>
      <p>平均打点はテンパイとイーシャンテンに対応します。イーシャンテンは有効牌を1枚引いた場合の条件付き平均で、和了率や局収支ではありません。本場・供託・一発・裏ドラは含めず、表示牌による通常ドラは反映します。</p>
      <p>フリテンは入力した自分の河と打牌を基準に全待ちへ適用します。同巡内・リーチ後の見逃しは入力できません。副露・槓・特殊ルールは対象外です。</p>
      <Link href="/analysis/mahjong-tool">既存の牌理チェッカーへ</Link>
    </details>
  </main>;
}
