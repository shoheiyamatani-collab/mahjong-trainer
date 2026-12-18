"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  countsToTiles, emptyCheckerBetaInput, parseRedHand, sumCounts, tileIndex, validateCounts,
  type BetaAverages, type BetaCandidate, type BetaWait, type BetaWinScore, type CheckerBetaInput, type HandScoreResult, type Tile
} from "@mahjong-trainer/mahjong-core";
import { TileStrip, tileAssetName } from "../../../components/TileFigures";
import { RedTilePicker } from "./RedTilePicker";
import styles from "./checker-beta.module.css";

const WINDS = ["東", "南", "西", "北"] as const;
const EXAMPLES = [
  { label: "打点と受け入れを比べる", hand: "23444567m345p123s", visible: "", river: "", indicators: "4p" },
  { label: "待ちごとの点数を見る", hand: "12334567m234p55s", visible: "", river: "", indicators: "1m" },
  { label: "赤5を切る・残す", hand: "34445067m345p123s", visible: "", river: "", indicators: "4p" }
];
type Fields = typeof EXAMPLES[number];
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
const candidateLabel = (c: BetaCandidate) => c.discard ? `${c.discardRed ? `赤${c.discard}` : c.discard} 切り` : "現在の手牌";
const avg = (n: number | null | undefined) => n == null ? "対象なし" : `${number(n)}点`;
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
  return <details className={styles.details}><summary>待ち別の役・点数を見る</summary>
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

export default function CheckerBeta() {
  const [fields, setFields] = useState<Fields>(EXAMPLES[0]!);
  const [roundWind, setRoundWind] = useState<Tile>("東");
  const [seatWind, setSeatWind] = useState<Tile>("南");
  const [draws, setDraws] = useState(6);
  const [results, setResults] = useState<BetaCandidate[] | null>(null);
  const [submitted, setSubmitted] = useState<CheckerBetaInput | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sort, setSort] = useState<SortKey>("ukeire");
  const [selected, setSelected] = useState<string[]>([]);
  const worker = useRef<Worker | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const hand = decodeCounts(q.get("hand"));
    if (hand) {
      const base = emptyCheckerBetaInput();
      const restore = (part: "hand" | "visible" | "river" | "indicators", counts: number[]) => {
        const red = decodeCounts(q.get(`red${part}`));
        return red && red.every((n, i) => n <= counts[i]!) ? textForRed(counts, red) : textFor(counts);
      };
      setFields({ label: "共有した牌姿", hand: restore("hand", hand), visible: restore("visible", decodeCounts(q.get("visible")) ?? base.visible),
        river: restore("river", decodeCounts(q.get("river")) ?? base.river), indicators: restore("indicators", decodeCounts(q.get("indicators")) ?? base.indicators) });
      if (WINDS.includes(q.get("round") as typeof WINDS[number])) setRoundWind(q.get("round") as Tile);
      if (WINDS.includes(q.get("seat") as typeof WINDS[number])) setSeatWind(q.get("seat") as Tile);
      const n = Number(q.get("draws") ?? 6); if (Number.isInteger(n) && n >= 0 && n <= 18) setDraws(n);
    }
    return () => worker.current?.terminate();
  }, []);

  function run() {
    try {
      const input = makeInput(fields, roundWind, seatWind, draws);
      worker.current?.terminate();
      const next = new Worker(new URL("./checkerBeta.worker.ts", import.meta.url));
      worker.current = next; setBusy(true); setError(""); setResults(null); setSelected([]);
      next.onmessage = (event: MessageEvent<{ results?: BetaCandidate[]; error?: string }>) => {
        setBusy(false); next.terminate(); worker.current = null;
        if (event.data.error) setError(event.data.error);
        else { setResults(event.data.results ?? []); setSubmitted(input); window.history.replaceState(null, "", `?${queryFor(input)}`); }
      };
      next.onerror = () => { setBusy(false); setError("解析処理を開始できませんでした。"); next.terminate(); worker.current = null; };
      next.postMessage(input);
    } catch (e) { setError(e instanceof Error ? e.message : "入力を確認してください。"); }
  }
  const update = (key: "hand" | "visible" | "river" | "indicators", value: string) => setFields(f => ({ ...f, [key]: value }));
  let preview: string[] = [];
  try {
    const hand = parseRedHand(fields.hand);
    preview = [...countsToTiles(hand.counts.map((n, i) => n - hand.red[i]!)).map(t => tileAssetName(t)),
      ...countsToTiles(hand.red).map(t => tileAssetName(t, true))];
  } catch { /* Invalid input is reported on analysis. */ }
  const sorted = [...(results ?? [])].sort((a, b) => a.shanten - b.shanten ||
    (sort === "ukeire" ? b.ukeireCount - a.ukeireCount :
      ((sort === "average" ? b.redAverages?.noRed.tsumoRiichi : b.redAverages?.withRed.tsumoRiichi) ?? -1) -
      ((sort === "average" ? a.redAverages?.noRed.tsumoRiichi : a.redAverages?.withRed.tsumoRiichi) ?? -1)));
  const compare = sorted.filter(c => selected.includes(candidateKey(c)));
  const comparisonGroup = compare[0];
  const oldHref = submitted && sumCounts(submitted.hand) === 14
    ? `/analysis/mahjong-tool?hand=${encodeURIComponent(submitted.hand.join(","))}&visible=${encodeURIComponent(submitted.hand.map((_, i) => submitted.visible[i]! + submitted.river[i]! + submitted.indicators[i]!).join(","))}#checker-workspace`
    : "/analysis/mahjong-tool";

  return <main className={`siteMain ${styles.page}`}>
    <nav className={styles.breadcrumb} aria-label="パンくず"><Link href="/tools">解析ツール</Link> / <Link href="/analysis/mahjong-tool">牌理チェッカー</Link> / β</nav>
    <header><p className={styles.eyebrow}>四人麻雀・門前 / β</p><h1>牌理チェッカー改（β）</h1>
      <p>受け入れと、赤あり・赤なしの和了時平均打点を比較します。</p></header>
    <section className={styles.panel} aria-labelledby="beta-input"><h2 id="beta-input">局面を入力</h2>
      <div className={styles.examples}>{EXAMPLES.map(e => <button key={e.label} type="button" onClick={() => { setFields(e); setResults(null); setError(""); }}>{e.label}</button>)}</div>
      <form onSubmit={e => { e.preventDefault(); run(); }}>
        <label>手牌（13・14枚）<input value={fields.hand} onChange={e => update("hand", e.target.value)} placeholder="123m456p789s東東白白" /></label>
        <div className={styles.hand}>{preview.length > 0 && <TileStrip tiles={preview} />}</div>
        <p className={styles.hint}>萬子 m、筒子 p、索子 s。字牌は東南西北白發中。赤5は 0m / 0p / 0s で入力できます。</p>
        <details open className={styles.details}><summary>牌をタップして入力</summary><RedTilePicker fields={fields} onChange={update} /></details>
        <div className={styles.fields}>
          <label>見え牌（河・表示牌を除く）<input value={fields.visible} onChange={e => update("visible", e.target.value)} placeholder="例：123p" /></label>
          <label>自分の捨て牌<input value={fields.river} onChange={e => update("river", e.target.value)} placeholder="例：19m東" /></label>
          <label>ドラ表示牌<input value={fields.indicators} onChange={e => update("indicators", e.target.value)} placeholder="例：4p" /></label>
          <label>場風<select value={roundWind} onChange={e => setRoundWind(e.target.value as Tile)}>{WINDS.map(w => <option key={w}>{w}</option>)}</select></label>
          <label>自風（東なら親）<select value={seatWind} onChange={e => setSeatWind(e.target.value as Tile)}>{WINDS.map(w => <option key={w}>{w}</option>)}</select></label>
          <label>残り自摸回数<input type="number" min={0} max={18} value={draws} onChange={e => setDraws(Number(e.target.value))} /></label>
        </div>
        <button className={styles.primary} disabled={busy} type="submit">{busy ? "解析中…" : "候補を比較する"}</button>
      </form>
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </section>
    {results && submitted && <section className={styles.panel} aria-labelledby="beta-results"><h2 id="beta-results">打牌候補の比較</h2>
      <p>向聴数を優先し、同じ向聴数の中で選んだ指標順に表示します。平均打点はリーチ・ツモの和了時平均です。</p>
      <div className={styles.sorts} role="group" aria-label="比較基準">{SORTS.map(([key, label]) => <button type="button" key={key} aria-pressed={sort === key} onClick={() => setSort(key)}>{label}</button>)}</div>
      {compare.length > 0 && <section className={styles.compare}><h3>選択した候補</h3><div className={styles.compareGrid}>{compare.map(c => <div key={candidateKey(c)}><strong>{candidateLabel(c)}</strong><p>受け入れ {c.ukeireCount}枚</p><p>赤なし {c.redAverages ? avg(c.redAverages.noRed.tsumoRiichi) : "未推定"}</p><p>赤あり {c.redAverages ? avg(c.redAverages.withRed.tsumoRiichi) : "未推定"}</p></div>)}</div>
        {compare.length === 2 && compare[0] && compare[1] && <p className={styles.hint}>
          {compare[0].ukeireCount === compare[1].ukeireCount ? "受け入れ枚数は同じです。" : `${compare[0].ukeireCount > compare[1].ukeireCount ? compare[0].discard : compare[1].discard}切りは受け入れが${Math.abs(compare[0].ukeireCount - compare[1].ukeireCount)}枚多い候補です。`}
          {compare[0].redAverages?.withRed.tsumoRiichi != null && compare[1].redAverages?.withRed.tsumoRiichi != null && (compare[0].redAverages.withRed.tsumoRiichi === compare[1].redAverages.withRed.tsumoRiichi ? " 赤あり平均は同じです。" : ` ${candidateLabel(compare[0].redAverages.withRed.tsumoRiichi > compare[1].redAverages.withRed.tsumoRiichi ? compare[0] : compare[1])}は赤あり平均が高い候補です。`)}
          {compare[0].furiten || compare[1].furiten ? " フリテンの候補は実戦でロンできません。" : ""}
        </p>}
      </section>}
      <div className={styles.cards}>{sorted.map(c => {
        const key = candidateKey(c);
        return <article className={styles.candidate} key={key}>
          <div className={styles.candidateHead}><h3>{candidateLabel(c)}</h3><span>{shantenLabel(c.shanten)}</span></div>
          <div className={styles.metrics}><div><small>受け入れ</small><strong>{c.ukeireCount}枚</strong></div>
            <div><small>赤なし・平均打点</small><strong>{c.redAverages ? avg(c.redAverages.noRed.tsumoRiichi) : "未推定"}</strong></div>
            <div><small>赤あり・平均打点</small><strong>{c.redAverages ? avg(c.redAverages.withRed.tsumoRiichi) : "未推定"}</strong></div>
            <div><small>赤あり − 赤なし</small><strong>{c.redAverages?.noRed.tsumoRiichi != null && c.redAverages.withRed.tsumoRiichi != null ? `${number(c.redAverages.withRed.tsumoRiichi - c.redAverages.noRed.tsumoRiichi)}点` : "未推定"}</strong></div></div>
          {c.redAverages && <details className={styles.details}><summary>ロン・ダマを含む平均と差の理由</summary>
            <dl>{AVERAGE_ROWS.map(([k, label]) => <div key={k}><dt>{label}</dt><dd>赤なし {avg(c.redAverages!.noRed[k])} / 赤あり {avg(c.redAverages!.withRed[k])}</dd></div>)}</dl>
            <p>赤5を持つ場合と、未確認の赤5を引く場合に赤ドラが加わります。満貫などの上限で点数が変わらないこともあります。</p></details>}
          {c.furiten && <p className={styles.warning}>フリテン：全待ちでロン不可。ツモは可能です。</p>}
          <p className={styles.hint}>{c.shanten === 0 ? "待ち" : "有効牌"}：{c.ukeire.map(w => `${w.tile} ${w.remaining}枚`).join(" / ") || "なし"}</p>
          {c.waits.length > 0 && <WaitDetails waits={c.waits} />}
          <label className={styles.select}><input type="checkbox" checked={selected.includes(key)} disabled={!selected.includes(key) && (selected.length >= 2 || (comparisonGroup != null && (c.shanten !== comparisonGroup.shanten || c.metric?.horizon !== comparisonGroup.metric?.horizon)))}
            onChange={e => setSelected(s => e.target.checked ? [...s, key] : s.filter(k => k !== key))} /> 2候補比較に追加</label>
        </article>;
      })}</div>
      <Link href={oldHref}>同じ牌姿を既存チェッカーで見る</Link>
    </section>}
    <section className={styles.panel}><h2>数値の前提と限界</h2>
      <p>赤ありは萬・筒・索に赤5を各1枚、通常5を各3枚とします。赤なしは赤5を通常5に置換します。特定の競技団体のルールを表すものではありません。</p>
      <p>未確認の赤5は未確認牌の中に1枚あると仮定し、通常5と赤5を残り枚数で加重します。受け入れは両者を合わせた枚数です。和了時平均は待ちを固定し、和了可能な牌の枚数で重み付けします。役なし・フリテンのロンは平均から除きます。</p>
      <p>赤あり・赤なしの平均はテンパイのみ対応。一向聴以上は未推定です。本場・供託・一発・裏ドラは両条件とも含めず、表示牌による通常ドラは反映します。</p>
      <p>フリテンは入力した自分の河と打牌を基準に全待ちへ適用します。同巡内・リーチ後の見逃しは入力できません。副露・槓・特殊ルールは対象外です。</p>
      <Link href="/analysis/mahjong-tool">既存の牌理チェッカーへ</Link>
    </section>
  </main>;
}
