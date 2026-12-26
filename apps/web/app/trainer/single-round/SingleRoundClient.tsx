"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { analyzeHandProgress, doraFromIndicator, type Tile } from "@mahjong-trainer/mahjong-core";
import { getTileName, tileAssetName, tileImagePath } from "../../components/TileFigures";
import { advanceDraw, checkerHref, countTiles, currentDraw, currentHand, finalizeDiscard, isRed, kind, MAX_DRAWS, ROUND_BANK_SIZE, GRADE_SYMBOL, gradeDiscard, startRound, totalDora, type Candidate, type DiscardGrade, type PhysicalTile, type TurnRecord } from "./roundModel";
import { trendsForRound, trendForCandidate, trendReason, TREND_LABEL, type ValueTrend } from "./roundValueTrend";
import { readRoundSequence, recordManualRound, takeRandomRound, migrateRoundSequence, type RoundSequence } from "./roundSequence";
import styles from "./singleRound.module.css";

const name = (id:PhysicalTile) => getTileName(tileAssetName(kind(id),isRed(id)));
const shantenLabel = (n:number) => n < 0 ? "和了" : n === 0 ? "テンパイ" : n === 1 ? "一向聴" : n + "向聴";
function Picture({id, decorative = false}: {id:PhysicalTile; decorative?:boolean}) {
  return <img src={tileImagePath(tileAssetName(kind(id),isRed(id)))} alt={decorative ? "" : name(id)} draggable={false} />;
}
function TypePicture({tile}: {tile:Tile}) {
  const asset=tileAssetName(tile);
  return <img src={tileImagePath(asset)} alt={getTileName(asset)} draggable={false}/>;
}
const GRADE_LABEL:Record<DiscardGrade,string>={good:"良い打牌",near:"比較したい打牌",poor:"改善したい打牌"};
function GradeMark({grade}:{grade:DiscardGrade}) {
  return <span className={styles.gradeMark} data-grade={grade} aria-label={GRADE_LABEL[grade]}>{GRADE_SYMBOL[grade]}</span>;
}
function CandidateValue({candidate,trend,grade}:{candidate:Candidate;trend?:ValueTrend;grade:DiscardGrade}) {
  if(!trend)return <>{candidate.shanten>=2&&candidate.averagePoints==null&&grade==="poor"?"—":averageLabel(candidate)}</>;
  return <span className={styles.trendValue} data-trend={trend.direction} title={trendReason(trend)} aria-label={`打点傾向 ${TREND_LABEL[trend.direction]}、${trendReason(trend)}`}><strong>{TREND_LABEL[trend.direction]}</strong></span>;
}
const shapeLabel=(c:Candidate)=>c.goodShapeRate==null?"—":`${c.goodShapeRate}%`;
function CandidateRow({candidate, selected, speed, grade, trend}: {candidate:Candidate; selected:boolean; speed:boolean; grade:DiscardGrade; trend?:ValueTrend}) {
  return <div className={styles.compareRow} data-selected={selected || undefined} data-best={speed || undefined} data-candidate-grade={grade} data-candidate-id={candidate.id}>
    {selected&&<span className={styles.selectedRowLabel}>あなたの打牌</span>}
    <div className={styles.rowTile}><GradeMark grade={grade}/><Picture id={candidate.id}/><span className={styles.rowRole}>{selected ? "選択" : ""}</span></div>
    <strong>{shantenLabel(candidate.shanten)}</strong><span>{candidate.ukeire.length}種 <b>{candidate.ukeireCount}牌</b></span><span>{candidate.dora}枚</span><span className={styles.rowValue}><CandidateValue candidate={candidate} trend={trend} grade={grade}/>{candidate.shanten===1&&<small data-good-shape={candidate.goodShapeRate??"none"}>良形率 {shapeLabel(candidate)}</small>}</span>
  </div>;
}
const averageLabel=(c:Candidate)=>c.averagePoints==null?"未算出":`${Math.round(c.averagePoints).toLocaleString("ja-JP")}点`;
function ComparePick({candidate,label,grade,trend,selected=false}:{candidate:Candidate;label:string;grade:DiscardGrade;trend?:ValueTrend;selected?:boolean}) {
  return <div className={styles.pickCard} data-candidate-grade={grade} data-selected={selected||undefined}><div className={styles.pickHeading}><span>{label}</span><GradeMark grade={grade}/></div><div className={styles.picked}><Picture id={candidate.id}/><strong>{name(candidate.id)}</strong></div>
    <dl><div><dt>シャンテン</dt><dd>{shantenLabel(candidate.shanten)}</dd></div><div><dt>受け入れ</dt><dd>{candidate.ukeire.length}種 {candidate.ukeireCount}牌</dd></div><div><dt>保有ドラ</dt><dd>{candidate.dora}枚</dd></div><div><dt>{candidate.shanten>=2?"打点傾向":"平均打点"}</dt><dd><CandidateValue candidate={candidate} trend={trend} grade={grade}/></dd></div>{candidate.shanten===1&&<div><dt>良形率</dt><dd data-good-shape={candidate.goodShapeRate??"none"}>{shapeLabel(candidate)}</dd></div>}</dl></div>;
}
function Review({record, indicator}: {record:TurnRecord; indicator:PhysicalTile}) {
  const trends=useMemo(()=>trendsForRound(record,indicator),[record,indicator]);
  const best=(c:Candidate)=>c.shanten===record.bestShanten && c.ukeireCount===record.bestUkeire;
  const same=(c:Candidate)=>c.tile===record.selected.tile && c.red===record.selected.red;
  const rows = record.candidates.slice(0,3);
  if (!rows.some(same)) rows.push(record.selected);
  if (!rows.some(c=>c.tile===record.feedback.recommended.tile&&c.red===record.feedback.recommended.red)) rows.push(record.feedback.recommended);
  const grade=record.feedback.grade;
  const gradeOf=(c:Candidate):DiscardGrade=>same(c)?grade:gradeDiscard(c,record.candidates).grade;
  const visibleGood=record.candidates.find(c=>gradeOf(c)==="good");
  if(visibleGood&&!rows.some(c=>c.tile===visibleGood.tile&&c.red===visibleGood.red))rows.push(visibleGood);
  return <section className={styles.review} aria-label="打牌比較" aria-live="polite">
    <div className={styles.reviewLead}>
      <div className={styles.gradeBadge} data-grade={grade}><strong>{GRADE_SYMBOL[grade]}</strong><span>{grade==="good"?"良い打牌":grade==="near"?"比較したい打牌":"改善したい打牌"}</span></div>
      <h2>第{record.drawIndex+1}巡の打牌</h2>
      <p className={styles.gradeReason}>{record.feedback.reason}</p>
      <div className={styles.pickGrid} aria-label="打牌候補の比較"><ComparePick candidate={record.selected} label="あなたの打牌" grade={grade} selected trend={trendForCandidate(trends,record.selected)}/>{(grade!=="good"||!same(record.feedback.recommended))&&<ComparePick candidate={record.feedback.recommended} label="こちらも比較" grade={gradeOf(record.feedback.recommended)} trend={trendForCandidate(trends,record.feedback.recommended)}/>}</div>
      {record.selected.ukeire.length > 0 && <div className={styles.waitLine}><span>{record.selected.shanten===0 ? "和了牌" : "有効牌"}</span><div>{record.selected.ukeire.map(e=><span key={e.tile}><TypePicture tile={e.tile}/><small>{e.remaining}</small></span>)}</div></div>}
    </div>
    <div className={styles.compareHead}><span>打牌</span><span>向聴数</span><span>有効牌</span><span>ドラ</span><span>{record.candidates.every(c=>c.shanten>=2)?"打点傾向":record.candidates.some(c=>c.shanten===1)?"打点・良形率":trends.size?"打点・傾向":"平均打点"}</span></div>
    <div>{rows.map(c=><CandidateRow key={c.tile+String(c.red)} candidate={c} selected={same(c)} speed={best(c)} grade={gradeOf(c)} trend={trendForCandidate(trends,c)}/>)}</div>
    {record.candidates.length>rows.length && <details className={styles.details}><summary>ほかの打牌候補を比較</summary>{record.candidates.filter(c=>!rows.some(r=>r.tile===c.tile&&r.red===c.red)).map(c=><CandidateRow key={c.tile+String(c.red)} candidate={c} selected={same(c)} speed={best(c)} grade={gradeOf(c)} trend={trendForCandidate(trends,c)}/>)}</details>}
    <p className={styles.hint}>平均打点：牌理チェッカー改βと同条件（赤あり・リーチツモ・裏ドラ期待値込み）。2向聴以上は○△のみ同向聴内の傾向を比較。明確な差以外は標準です。</p>
    <Link className={styles.link} href={checkerHref(record,indicator)} target="_blank" rel="noopener">この打牌を牌理チェッカー改で比較 ↗</Link>
  </section>;
}

function ReviewNavigation({position,tenpai,isLastDraw,onNextDraw,onNextProblem}:{position:"top"|"bottom";tenpai:boolean;isLastDraw:boolean;onNextDraw:()=>void;onNextProblem:()=>void}) {
  const nextLabel=isLastDraw?"局の結果を見る":"次のツモへ →";
  if(!tenpai)return <button type="button" data-next-position={position} className={styles.primary} onClick={onNextDraw}>{nextLabel}</button>;
  return <div className={styles.tenpaiNavigation} data-tenpai-position={position}>
    {position==="top"&&<p role="status">テンパイ到達！ 次の問題に進むことも、和了まで続けることもできます。</p>}
    <div className={styles.resetButtons}>
      <button type="button" data-next-problem={position} className={styles.primary} onClick={onNextProblem}>次の問題へ →</button>
      <button type="button" data-next-position={position} className={styles.secondary} onClick={onNextDraw}>{nextLabel}</button>
    </div>
  </div>;
}
export function SingleRoundClient() {
  const [state,setState] = useState(()=>startRound(1));
  const [roundNumber,setRoundNumber] = useState("1");
  const [selected,setSelected] = useState<PhysicalTile | null>(null);
  const [ready,setReady]=useState(false);
  const sequence=useRef<RoundSequence>({remaining:[],last:null});
  const initialized=useRef(false);
  const storageKey="jongfolio.single-round.sequence.v1."+ROUND_BANK_SIZE;
  function loadSequence(){
    try {
      const raw=localStorage.getItem(storageKey);
      if(raw!==null)return readRoundSequence(JSON.parse(raw),ROUND_BANK_SIZE);
      if(ROUND_BANK_SIZE>10){
        const previous=localStorage.getItem("jongfolio.single-round.sequence.v1.10");
        if(previous!==null)return migrateRoundSequence(JSON.parse(previous),10,ROUND_BANK_SIZE);
      }
      return sequence.current;
    }
    catch { return sequence.current; }
  }
  function saveSequence(value:RoundSequence){
    sequence.current=value;
    try { localStorage.setItem(storageKey,JSON.stringify(value)); }catch {}
  }
  function startNew(){
    const picked=takeRandomRound(loadSequence(),ROUND_BANK_SIZE);
    saveSequence(picked.sequence);setState(startRound(picked.number));setRoundNumber(String(picked.number));setSelected(null);
  }
  useEffect(()=>{
    if(initialized.current)return;
    initialized.current=true;startNew();setReady(true);
  },[]);
  const hand = currentHand(state);
  const latest = state.records[state.records.length-1];
  const done = state.phase==="won" || state.phase==="exhausted";
  const shownDraw = state.phase==="choose" || state.phase==="won";
  const hasChoice=state.phase==="choose";
  const activeProgress=analyzeHandProgress(countTiles(hand),0,countTiles([...hand,...state.river,state.deal.indicator]));
  const choices=[...new Map(hand.map(id=>[kind(id)+String(isRed(id)),id])).values()];
  const grades=["good","near","poor"] as const;
  const next=()=>{setState(s=>advanceDraw(s));setSelected(null)};
  function reset(same:boolean) {
    if(!same){startNew();return;} const n=state.deal.seed;setState(startRound(n));setRoundNumber(String(n));setSelected(null);
  }
  function discardDrawn() { if(state.phase!=="choose")return;setState(s=>s.phase==="choose"?finalizeDiscard(s,currentDraw(s)):s);setSelected(null); }
  function discard() {
    if(selected===null) return;
    setState(s=>finalizeDiscard(s,selected));setSelected(null);
  }
  if(!ready)return <div className={styles.workspace}><section className={styles.tableCard} aria-live="polite">問題を選んでいます…</section></div>;
  return <div className={styles.workspace}>
    <section className={styles.tableCard} aria-label="一局練習">
      <div className={styles.tableHeader}><div><p className={styles.kicker}>ROUND {String(state.deal.seed).padStart(4,"0")+" / "+ROUND_BANK_SIZE}</p><h2>{state.phase==="won" ? "ツモ和了" : state.phase==="exhausted" ? "練習終了" : `第${state.drawIndex+1}巡`}</h2></div>
        <div className={styles.turnMeter}><span>残りツモ</span><b>{MAX_DRAWS-state.drawIndex-1}<small> 回</small></b></div></div>
      <div className={styles.track} aria-label={`18回のツモ中${state.drawIndex+1}回`}>{Array.from({length:MAX_DRAWS},(_,i)=><span key={i} data-active={i<=state.drawIndex || undefined}/>)}</div>
      <div className={styles.tags}><span>東場・南家</span><span>門前ツモ</span><span>赤あり</span><span>一人練習</span></div>
      <div className={styles.board}>
        <div className={styles.boardStats}>
          <div className={styles.indicator}><Picture id={state.deal.indicator}/><div><span>ドラ表示牌</span><strong>ドラ {getTileName(tileAssetName(doraFromIndicator(kind(state.deal.indicator))))}</strong></div></div>
          <div className={styles.shanten}><span>現在</span><strong>{shantenLabel(activeProgress.shanten)}</strong><small>ドラ {totalDora(hand,state.deal.indicator)}枚</small></div>
        </div>
        <div className={styles.river} aria-label="自分の捨て牌">
          <div className={styles.riverTitle}>自分の河 <span>{state.river.length}枚</span></div>
          {state.river.length ? <div className={styles.riverTiles}>{state.river.map((id,i)=><Picture id={id} key={i}/>)}</div>: <p>まだ捨て牌はありません</p>}
        </div>
        <div className={styles.handLabels}><span>手牌</span><span>{shownDraw ? "ツモ牌" : "打牌後"}</span></div>
        <div className={styles.hand} data-tiles-hand aria-label={shownDraw ? "手牌14枚、右端がツモ牌" : "打牌後の手牌"}>
          {hand.map((id,i)=>hasChoice?<button type="button" key={id} aria-label={`${name(id)}を選択${i===hand.length-1 ? "（ツモ牌）" : ""}`} aria-pressed={selected===id} onClick={()=>setSelected(id)} className={styles.handTile} data-drawn={i===hand.length-1 || undefined} data-pick={selected===id || undefined}><Picture id={id} decorative /></button>:<span className={styles.handTile} key={id} data-drawn={shownDraw&&id===currentDraw(state)||undefined}><Picture id={id}/></span>)}
        </div>
      </div>
      {hasChoice && <div className={`${styles.chooseControls} ${styles.discardControls}`}>
        <label htmlFor="round-discard-select">打牌を選ぶ
          <select id="round-discard-select" value={selected??""} onChange={e=>setSelected(e.target.value===""?null:Number(e.target.value))}>
            <option value="">牌をタップ</option>{(selected!==null&&!choices.includes(selected)?[selected,...choices]:choices).map(id=><option value={id} key={id}>{name(id)}</option>)}
          </select></label>
        <button type="button" className={styles.primary} onClick={discard} disabled={selected===null}>{selected===null ? "打牌する" : `${name(selected)}を切る`}</button>
        <button type="button" className={styles.secondary} data-tsumogiri="true" onClick={discardDrawn}>ツモ切り</button>
      </div>}
      <p className={styles.small}>自分のツモと打牌だけを練習します。他家・鳴き・リーチ・カン・海底は再現しません。</p>
    </section>
    {state.phase==="review" && latest && <>
      <ReviewNavigation position="top" tenpai={latest.selected.shanten===0} isLastDraw={state.drawIndex+1===MAX_DRAWS} onNextDraw={next} onNextProblem={()=>reset(false)}/>
      <Review record={latest} indicator={state.deal.indicator}/>
      <ReviewNavigation position="bottom" tenpai={latest.selected.shanten===0} isLastDraw={state.drawIndex+1===MAX_DRAWS} onNextDraw={next} onNextProblem={()=>reset(false)}/>
    </>}
    {done && <section className={styles.review} aria-label="局の結果" aria-live="polite">
      <div className={styles.resultTitle}><p className={styles.kicker}>ROUND RESULT</p><h2>{state.win ? "おめでとう！ツモ和了" : "18回のツモが終了"}</h2>
        {state.win ? <><strong className={styles.points}>{state.win.score.totalPoints.toLocaleString("ja-JP")}<small> 点</small></strong>
          <div className={styles.tags}>{state.win.yaku.map((y,i)=><span key={i}>{y.name}{y.isYakuman?"":` ${y.han}翻`}</span>)}</div><p>{state.win.score.fu==null ? state.win.score.limitLabel : `${state.win.score.han}翻 ${state.win.score.fu}符`}・{state.win.score.payments.map(p=>p.label+" "+p.points.toLocaleString("ja-JP")+"点").join(" / ")}</p></>:<p>{shantenLabel(activeProgress.shanten)}で終了。実戦の流局時の点棒移動は計算しません。</p>}
      </div>
      <div className={styles.metrics}>{grades.map(grade=><div key={grade} data-grade={grade}><span>{grade==="good"?"良い打牌":grade==="near"?"比較したい打牌":"改善したい打牌"}</span><strong>{GRADE_SYMBOL[grade]} {state.records.filter(r=>r.feedback.grade===grade).length}回</strong></div>)}</div>
      <p className={styles.hint}>一打ごとの評価は、速度と見える価値の比較です。結果だけで判断しません。</p>
      {state.records.length>0 && <details className={styles.details}><summary>この局の打牌を振り返る</summary>
        <ol className={styles.history}>{state.records.map(r=><li key={r.drawIndex}><span>{r.drawIndex+1}巡 {GRADE_SYMBOL[r.feedback.grade]}</span><Picture id={r.selected.id}/><span>{shantenLabel(r.selected.shanten)}・{r.selected.ukeireCount}枚</span><Link href={checkerHref(r,state.deal.indicator)} target="_blank" rel="noopener">比較 ↗</Link></li>)}</ol></details>}
      <div className={styles.resetButtons}><button type="button" className={styles.secondary} onClick={()=>reset(true)}>同じ牌順で再挑戦</button><button type="button" className={styles.primary} onClick={()=>reset(false)}>別の局へ →</button></div>
    </section>}
    <details className={styles.utility}><summary>{ROUND_BANK_SIZE.toLocaleString("ja-JP")}局から局番号を選ぶ</summary><div className={styles.chooseControls}><label htmlFor="round-bank-select">局番号（1〜{ROUND_BANK_SIZE}）<input id="round-bank-select" type="number" min={1} max={ROUND_BANK_SIZE} value={roundNumber} onChange={e=>setRoundNumber(e.target.value)}/></label><button type="button" className={styles.secondary} disabled={!Number.isInteger(Number(roundNumber))||Number(roundNumber)<1||Number(roundNumber)>ROUND_BANK_SIZE} onClick={()=>{const n=Number(roundNumber);saveSequence(recordManualRound(loadSequence(),ROUND_BANK_SIZE,n));setState(startRound(n));setSelected(null)}}>この局を始める</button></div><p>選び直すと途中の記録はリセットされます。同じ局番号なら配牌とツモ順は同じです。</p></details>
    {!done && <details className={styles.utility}><summary>この局をやり直す</summary><p>途中の記録をリセットします。同じ局ではツモの順番も変わりません。</p><div className={styles.resetButtons}><button type="button" className={styles.secondary} onClick={()=>reset(true)}>同じ牌順で再挑戦</button><button type="button" className={styles.secondary} onClick={()=>reset(false)}>別の局へ</button></div></details>}
  </div>;
}
