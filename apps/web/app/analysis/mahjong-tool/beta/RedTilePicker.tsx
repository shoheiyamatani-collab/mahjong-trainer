"use client";

import { useState } from "react";
import { countsToTiles, emptyCounts, parseRedHand, sumCounts, TILE_NAMES, tileIndex, type Tile } from "@mahjong-trainer/mahjong-core";
import { getTileName, tileAssetName } from "../../../components/TileFigures";
import styles from "./checker-beta.module.css";

type Part = "hand" | "visible" | "river" | "indicators";
type Fields = Record<Part, string>;
const PARTS: Array<[Part, string]> = [["hand", "手牌"], ["visible", "見え牌"], ["river", "自分の捨て牌"], ["indicators", "ドラ表示牌"]];
const FIVE = new Set(["5m", "5p", "5s"]);

function format(counts: number[], red: number[]) {
  return [...countsToTiles(counts.map((n, i) => n - red[i]!)), ...countsToTiles(red).map(t => `0${t[1]}`)].join(" ");
}

export function RedTilePicker({ fields, onChange }: { fields: Fields; onChange: (part: Part, value: string) => void }) {
  const [part, setPart] = useState<Part>("hand");
  let parsed: Record<Part, ReturnType<typeof parseRedHand>>;
  try {
    parsed = { hand: parseRedHand(fields.hand), visible: parseRedHand(fields.visible),
      river: parseRedHand(fields.river), indicators: parseRedHand(fields.indicators) };
  } catch { return <p>入力中の牌表記を確認してください。</p>; }
  const known = emptyCounts(), reds = emptyCounts();
  for (const [p] of PARTS) for (let i = 0; i < 34; i++) {
    known[i]! += parsed[p].counts[i]!; reds[i]! += parsed[p].red[i]!;
  }
  const current = parsed[part];
  function change(tile: Tile, red: boolean, remove: boolean) {
    const counts = current.counts.slice(), nextRed = current.red.slice(), i = tileIndex(tile);
    counts[i]! += remove ? -1 : 1;
    if (red) nextRed[i]! += remove ? -1 : 1;
    onChange(part, format(counts, nextRed));
  }
  function disabled(tile: Tile, red: boolean) {
    const i = tileIndex(tile);
    return known[i]! >= 4 || (red ? reds[i]! >= 1 : FIVE.has(tile) && known[i]! - reds[i]! >= 3)
      || (part === "hand" && sumCounts(current.counts) >= 14) || (part === "indicators" && sumCounts(current.counts) >= 5);
  }
  const selected = countsToTiles(current.counts.map((n, i) => n - current.red[i]!)).map(tile => ({ tile, red: false }))
    .concat(countsToTiles(current.red).map(tile => ({ tile, red: true })));
  return <section className={styles.picker} aria-label="牌を選択">
    <div className={styles.sorts}>{PARTS.map(([p, label]) => <button key={p} type="button" aria-pressed={part === p} onClick={() => setPart(p)}>{label}に入力</button>)}</div>
    <div className={styles.pickerTiles} aria-label="入力済み。押すと取り除きます">{selected.map(({ tile, red }, index) => {
      const asset = tileAssetName(tile, red), name = getTileName(asset);
      return <button type="button" key={`${asset}-${index}`} title={`${name}を取り除く`} aria-label={`${name}を取り除く`} onClick={() => change(tile, red, true)}>
        <img src={`/tiles/${asset}-66-90-l-emb.png`} alt="" /></button>;
    })}</div>
    <div className={styles.pickerTiles}>{TILE_NAMES.flatMap(tile => (FIVE.has(tile) ? [false, true] : [false]).map(red => {
      const asset = tileAssetName(tile, red), name = getTileName(asset);
      return <button type="button" key={asset} disabled={disabled(tile, red)} aria-label={`${name}を${PARTS.find(([p]) => p === part)![1]}に追加`} title={name} onClick={() => change(tile, red, false)}>
        <img src={`/tiles/${asset}-66-90-l-emb.png`} alt="" /></button>;
    }))}</div>
  </section>;
}
