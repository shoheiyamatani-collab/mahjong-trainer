"use client";

import { countsToTiles, emptyCounts, parseRedHand, sumCounts, TILE_NAMES, tileIndex, type Tile } from "@mahjong-trainer/mahjong-core";
import { getTileName, tileAssetName } from "../../../components/TileFigures";
import styles from "./checker-beta.module.css";

type Part = "hand" | "visible" | "river" | "indicators";
type Fields = Record<Part, string>;
const PARTS: Part[] = ["hand", "visible", "river", "indicators"];
const FIVE = new Set(["5m", "5p", "5s"]);
const SUITS = ["萬子", "筒子", "索子", "字牌"];

function format(counts: number[], red: number[]) {
  return [...countsToTiles(counts.map((n, i) => n - red[i]!)), ...countsToTiles(red).map(t => `0${t[1]}`)].join(" ");
}

export function RedTilePicker({ fields, onChange }: { fields: Fields; onChange: (part: Part, value: string) => void }) {
  let parsed: Record<Part, ReturnType<typeof parseRedHand>>;
  try {
    parsed = { hand: parseRedHand(fields.hand), visible: parseRedHand(fields.visible),
      river: parseRedHand(fields.river), indicators: parseRedHand(fields.indicators) };
  } catch { return <p>入力中の牌表記を確認してください。</p>; }
  const known = emptyCounts(), reds = emptyCounts();
  for (const p of PARTS) for (let i = 0; i < 34; i++) {
    known[i]! += parsed[p].counts[i]!; reds[i]! += parsed[p].red[i]!;
  }
  const current = parsed.hand;
  const size = sumCounts(current.counts);
  function change(part: "hand" | "indicators", tile: Tile, red: boolean, remove: boolean) {
    const current = parsed[part];
    const counts = current.counts.slice(), nextRed = current.red.slice(), i = tileIndex(tile);
    counts[i]! += remove ? -1 : 1;
    if (red) nextRed[i]! += remove ? -1 : 1;
    onChange(part, format(counts, nextRed));
  }
  function disabled(part: "hand" | "indicators", tile: Tile, red: boolean) {
    const i = tileIndex(tile);
    return known[i]! >= 4 || (red ? reds[i]! >= 1 : FIVE.has(tile) && known[i]! - reds[i]! >= 3)
      || (part === "hand" ? size >= 14 : sumCounts(parsed.indicators.counts) >= 5);
  }
  function selected(part: "hand" | "indicators") {
    const { counts, red } = parsed[part];
    const label = part === "hand" ? "手牌" : "ドラ表示牌";
    const tiles = TILE_NAMES.flatMap((tile, i) => [
      ...Array.from({ length: counts[i]! - red[i]! }, () => ({ tile, red: false })),
      ...Array.from({ length: red[i]! }, () => ({ tile, red: true }))
    ]);
    return <div className={styles.pickerTiles} role="group" aria-label={label + "（押すと取り除きます）"}>{tiles.map(({ tile, red }, index) => {
      const asset = tileAssetName(tile, red), name = getTileName(asset);
      return <button type="button" key={`${asset}-${index}`} title={`${name}を取り除く`} aria-label={`${label}から${name}を取り除く`} onClick={() => change(part, tile, red, true)}>
        <img src={`/tiles/${asset}-66-90-l-emb.png`} alt="" /></button>;
    })}</div>;
  }
  function palette(part: "hand" | "indicators") {
    const label = part === "hand" ? "手牌" : "ドラ表示牌";
    return <div className={styles.paletteRows} aria-label={label + "の牌選択"}>{SUITS.map((suit, group) => <div key={suit} className={styles.pickerTiles} role="group" aria-label={label + "の" + suit}>{TILE_NAMES.slice(group * 9, (group + 1) * 9).flatMap(tile => (FIVE.has(tile) ? [false, true] : [false]).map(red => {
      const asset = tileAssetName(tile, red), name = getTileName(asset);
      return <button type="button" key={asset} className={red ? styles.redTile : undefined} disabled={disabled(part, tile, red)} aria-label={`${name}を${label}に追加`} title={name} onClick={() => change(part, tile, red, false)}>
        <img src={`/tiles/${asset}-66-90-l-emb.png`} alt="" /></button>;
    }))}</div>)}</div>;
  }
  const doraCount = sumCounts(parsed.indicators.counts);
  return <div className={styles.picker}>
    <section className={styles.inputCard} aria-labelledby="beta-hand">
      <header className={styles.cardHeader}><h2 id="beta-hand">手牌</h2><span>{size} / 14</span></header>
      <div className={styles.handContent}>
        {size === 0 && <p className={styles.hint}>牌を選んで手牌を入力</p>}
        {selected("hand")}
        <div className={styles.handActions}><button type="button" disabled={size === 0} onClick={() => onChange("hand", "")}>クリア</button></div>
      </div>
      <div className={styles.dora}>
        <details className={styles.details}>
          <summary>ドラ表示牌を選ぶ <span>{doraCount}枚</span></summary>
          {palette("indicators")}
        </details>
        {doraCount > 0 && selected("indicators")}
      </div>
    </section>
    <section className={styles.inputCard} aria-labelledby="beta-palette">
      <header className={styles.cardHeader}><h2 id="beta-palette">牌を追加</h2></header>
      {palette("hand")}
    </section>
  </div>;
}
