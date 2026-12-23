"use client";
import { useState } from "react";
import Link from "next/link";
import { getTileName, tileAssetName } from "../../components/TileFigures";
import { bestAverage, checkerLink, questionAt, scoreQuestions, type ScoreChoice } from "./questionModel";
import styles from "./highestScore.module.css";

function TileImage({ tile }: { tile: string }) {
  const asset = tileAssetName(tile);
  return <img src={`/tiles/${asset}-66-90-l-emb.png`} alt={getTileName(asset)} draggable={false} />;
}
export function HighestScoreClient() {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<ScoreChoice | null>(null);
  const [correct, setCorrect] = useState(0);
  const [answered, setAnswered] = useState(0);
  const question = questionAt(index);
  const highest = bestAverage(question.choices);
  const answer = question.choices.find(c => c.average === highest)!;
  const hit = selected?.average === highest;
  function choose(choice: ScoreChoice) {
    if (selected) return;
    setSelected(choice); setAnswered(n => n + 1);
    if (choice.average === highest) setCorrect(n => n + 1);
  }
  return <div className={styles.workspace}>
    <section className={styles.question} aria-label="問題">
      <div className={styles.top}><span>QUESTION {String(index % scoreQuestions.length + 1).padStart(2, "0")} / {scoreQuestions.length}</span><span>正解 {correct} / {answered}</span></div>
      <h2>平均打点が最も高くなる一打は？</h2>
      <div className={styles.tags}><span>東場・南家</span><span>赤あり</span><span>リーチ・ツモ</span><span>裏ドラ込み</span></div>
      <div className={styles.table}>
        <div className={styles.indicator}><span>ドラ表示牌</span><TileImage tile={question.indicator} /></div>
        <div className={styles.hand} data-hand="true">{question.hand.map((tile, i) => <TileImage key={`${tile}-${i}`} tile={tile} />)}</div>
      </div>
      <p className={styles.prompt}>すべてイーシャンテンを維持する打牌です。</p>
      <div className={styles.options}>{question.choices.map((choice, i) => <button key={choice.tile} type="button" onClick={() => choose(choice)} disabled={!!selected} className={styles.choice} data-correct={selected && choice.average === highest ? "true" : undefined} data-selected={selected?.tile === choice.tile ? "true" : undefined} aria-label={`${getTileName(tileAssetName(choice.tile))}切り`}><span>{"ABC"[i]}</span><TileImage tile={choice.tile} /><b>切り</b></button>)}</div>
    </section>
    {selected && <section className={styles.results} aria-live="polite" aria-label="解答と比較">
      <div className={styles.resultHeader} data-hit={hit}><span>{hit ? "正解！" : "正解はこちら"}</span><TileImage tile={answer.tile} /><strong>{answer.average.toLocaleString("ja-JP")}<small> 点</small></strong><p>が最も高い平均打点です。</p></div>
      <div className={styles.compare}>
        <div className={styles.row + " " + styles.labels}><span>打牌</span><span>平均打点</span><span>受け入れ</span><span>良形率</span></div>
        {[...question.choices].sort((a,b)=>b.average-a.average).map((c,i) => <div className={styles.row} data-rank={i+1} key={c.tile}><div className={styles.rowTile}><span>{i+1}位</span><TileImage tile={c.tile}/></div><strong>{c.average.toLocaleString("ja-JP")}<small>点</small></strong><span>{c.types}種{c.ukeire}枚</span><span>{c.shape}%</span></div>)}
      </div>
      <p className={styles.explain}>速度と打点は別の指標です。同じイーシャンテンでも、ドラや役の残り方、テンパイ後の待ちで平均打点が変わります。</p>
      <div className={styles.actions}><Link href={checkerLink(question)} className={styles.beta}>牌理チェッカー改で詳しく比較 →</Link><button type="button" onClick={()=>{setIndex(n=>n+1);setSelected(null);}} className={styles.next}>次の問題 →</button></div>
    </section>}
  </div>;
}
