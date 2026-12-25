"use client";

import { useState, useEffect, useRef, type CSSProperties } from "react";
import Link from "next/link";
import { getTileName, meldDisplayAssets, tileAssetName, tileImagePath } from "../../components/TileFigures";
import { categories, createDiagnosisSession, diagnosisResults, diagnosisBank, difficultyLabel, DIAGNOSIS_QUESTION_COUNT, type CategoryResult } from "./model";
import { DIAGNOSIS_CATEGORIES, type DiagnosisAnswer, type DiagnosisQuestion } from "./types";
import styles from "./skillDiagnosis.module.css";
import { createQuestionTimer, formatElapsed } from "./timer";

function Tile({tile,asset}:{tile?:string;asset?:string}) {
  const value=asset??tileAssetName(tile??"back");
  return <img src={tileImagePath(value)} alt={getTileName(value)} draggable={false}/>;
}
function Hand({tiles}:{tiles:string[]}) {
  return <div className={styles.hand} data-diagnosis-hand style={{"--tile-count":tiles.length} as CSSProperties} aria-label="手牌">{tiles.map((tile,i)=><Tile tile={tile} key={tile+"-"+i}/>)}</div>;
}
function Tiles({values,plain=false}:{values:string[];plain?:boolean}) {
  if(!values.length)return <span>未回答</span>;
  if(plain)return <strong>{values.join("・")}</strong>;
  return <span className={styles.miniTiles}>{values.map(value=><Tile tile={value} key={value}/>)}</span>;
}

function QuestionTable({question}:{question:DiagnosisQuestion}) {
  return <div className={styles.table}>
    {question.indicator && <div className={styles.tableMeta}><span>ドラ表示牌</span><Tile tile={question.indicator}/></div>}
    <Hand tiles={question.hand}/>
    {(question.winningTile || !!question.melds?.length) && <div className={styles.scoreExtra}>
      {!!question.melds?.length && <div><span>副露・カン</span><div className={styles.melds}>{question.melds.map((meld,i)=><div className={styles.meldGroup} key={i}><small>{{chi:"チー",pon:"ポン",kan:"明槓",ankan:"暗槓"}[meld.kind]??meld.kind}</small><div>{meldDisplayAssets(meld.kind,meld.tiles.map(t=>tileAssetName(t))).map((asset,j)=><Tile asset={asset} key={j}/>)}</div></div>)}</div></div>}
      {question.winningTile && <div><span>和了牌</span><div className={styles.winning}><Tile tile={question.winningTile}/></div></div>}
    </div>}
  </div>;
}

function Radar({rows}:{rows:CategoryResult[]}) {
  const cx=170,cy=142,radius=94;
  const coordinate=(i:number,ratio:number)=>[cx+Math.cos(-Math.PI/2+i*Math.PI/2)*radius*ratio,cy+Math.sin(-Math.PI/2+i*Math.PI/2)*radius*ratio];
  const polygon=(ratio:number)=>rows.map((_,i)=>coordinate(i,ratio).join(",")).join(" ");
  const data=rows.map((row,i)=>coordinate(i,row.total?row.correct/row.total:0).join(",")).join(" ");
  return <svg className={styles.radar} data-diagnosis-radar viewBox="0 0 340 284" role="img" aria-label={rows.map(row=>categories[row.category].label+" "+row.correct+"/"+row.total).join("、")}>
    {[.25,.5,.75,1].map(scale=><polygon key={scale} points={polygon(scale)} stroke="#486178" strokeWidth="1" fill="none"/>)}
    {rows.map((row,i)=>{const [x,y]=coordinate(i,1);return <line key={row.category} x1={cx} y1={cy} x2={x} y2={y} stroke={categories[row.category].color} strokeOpacity=".55"/>})}
    <polygon points={data} fill="#4cc5c7" fillOpacity=".28" stroke="#6ae2da" strokeWidth="2.5" strokeLinejoin="round"/>
    {rows.map((row,i)=>{const [x,y]=coordinate(i,row.total?row.correct/row.total:0);return <circle key={row.category} cx={x} cy={y} r="4.3" fill={categories[row.category].color} stroke="#122739" strokeWidth="1.3"/>})}
    <text x="170" y="29" textAnchor="middle" fill={categories.efficiency.color}>牌効率</text>
    <text x="278" y="147" textAnchor="start" fill={categories.value.color}>打点</text>
    <text x="170" y="259" textAnchor="middle" fill={categories.waits.color}>待ち</text>
    <text x="62" y="147" textAnchor="end" fill={categories.scoring.color}>点数計算</text>
    <text x="178" y="49" fill="#b6cbd6" fontSize="9">100%</text>
  </svg>;
}

const randomSeed=()=>typeof crypto!=="undefined" && crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0]! : Math.floor(Math.random()*4294967296);
export function SkillDiagnosisClient() {
  const [questions,setQuestions]=useState<DiagnosisQuestion[]>([]);
  const [answers,setAnswers]=useState<DiagnosisAnswer[]>([]);
  const [selected,setSelected]=useState<string[]>([]);
  const [reviewAll,setReviewAll]=useState(false);
  const question=questions[answers.length];
  const timer=useRef<ReturnType<typeof createQuestionTimer>|null>(null);
  const submitted=useRef<string|null>(null);
  useEffect(()=>{
    if(!question){timer.current=null;return;}
    const clock=createQuestionTimer(()=>performance.now());
    timer.current=clock;submitted.current=null;
    let frame=0;
    function update(){cancelAnimationFrame(frame);if(document.visibilityState==="visible")frame=requestAnimationFrame(()=>clock.resume());else clock.pause();}
    update();document.addEventListener("visibilitychange",update);
    return ()=>{cancelAnimationFrame(frame);clock.pause();document.removeEventListener("visibilitychange",update);};
  },[question?.id]);
  function start(){
    setQuestions(createDiagnosisSession(randomSeed(),questions.map(q=>q.id)));setAnswers([]);setSelected([]);setReviewAll(false);submitted.current=null;
  }
  function toggle(value:string){
    if(!question)return;
    setSelected(prev=>question.multi?(prev.includes(value)?prev.filter(v=>v!==value):[...prev,value]):[value]);
  }
  function submit(skip=false){
    if(!question||(!skip&&!selected.length)||submitted.current===question.id)return;
    submitted.current=question.id;
    const next:DiagnosisAnswer={questionId:question.id,selected:skip?[]:[...selected],elapsedMs:timer.current?.finish()??0};
    const expected=answers.length;
    setAnswers(prev=>prev.length===expected?[...prev,next]:prev);
    setSelected([]);
  }
  if(!questions.length) return <div className={styles.workspace}>
    <section className={styles.intro} aria-label="診断の開始">
      <div className={styles.kicker}>MAHJONG SKILL CHECK</div>
      <div className={styles.bigSummary}><span><b>24</b><small> 問</small></span><span><b>4</b><small> 分野</small></span><span><b>{diagnosisBank.length.toLocaleString("ja-JP")}</b><small> 問から出題</small></span></div>
      <h2>いまの得意分野をチェック</h2>
      <p>基礎から応用へ。各分野6問ずつ答えて、いまの理解度を見える化しよう。</p>
      <div className={styles.introGrid}>{DIAGNOSIS_CATEGORIES.map((category,i)=><div className={styles.introAxis} style={{"--accent":categories[category].color} as CSSProperties} key={category}><span className={styles.axisIndex}>0{i+1}</span><h3>{categories[category].label}</h3><p>{categories[category].detail}</p></div>)}</div>
      <button className={styles.primary} type="button" onClick={start}>実力診断をはじめる <span aria-hidden="true">→</span></button>
      <div className={styles.notes}>時間制限なし ／ 解答時間を記録 ／ 結果は保存しません</div>
    </section>
  </div>;
  if(question){
    const current=answers.length+1,cat=categories[question.category],plain=question.category==="scoring";
    return <div className={styles.workspace}>
      <section className={styles.question} aria-label="実力診断の問題">
        <div className={styles.progressMeta}><span>QUESTION <b>{String(current).padStart(2,"0")}</b> / {DIAGNOSIS_QUESTION_COUNT}</span><span>{answers.length}問回答済み</span></div>
        <div className={styles.progressTrack} role="progressbar" aria-label="診断進捗" aria-valuemin={0} aria-valuemax={DIAGNOSIS_QUESTION_COUNT} aria-valuenow={answers.length}><span style={{width:answers.length/DIAGNOSIS_QUESTION_COUNT*100+"%"}}/></div>
        <div className={styles.context}><span className={styles.category} style={{"--accent":cat.color} as CSSProperties}>{cat.label}</span><span>{difficultyLabel[question.difficulty]}</span></div>
        <h2>{question.prompt}</h2>
        <div className={styles.tags}>{question.conditions.map(condition=><span key={condition}>{condition}</span>)}</div>
        <QuestionTable question={question}/>
        <div className={styles.answerMeta}><span>{question.multi?"複数選択可・待ちをすべて選ぶ":"答えを1つ選ぶ"}</span><span>{selected.length}件選択</span></div>
        <div className={question.multi?styles.waitOptions:plain?styles.pointOptions:styles.tileOptions}>
          {question.choices.map((choice,index)=><button type="button" className={styles.option} key={choice} aria-pressed={selected.includes(choice)} aria-label={plain?choice:(question.multi?"待ち "+getTileName(tileAssetName(choice)):getTileName(tileAssetName(choice))+"切り")} onClick={()=>toggle(choice)}>
            {!question.multi && <small>{"ABCD"[index]}</small>}{plain?<strong>{choice}</strong>:<Tile tile={choice}/>}
            {!plain&&!question.multi&&<b>切り</b>}
          </button>)}
        </div>
        <div className={styles.controls}><button type="button" className={styles.skip} onClick={()=>submit(true)}>わからない</button><button type="button" className={styles.primary} disabled={!selected.length} onClick={()=>submit()}>{current===DIAGNOSIS_QUESTION_COUNT?"診断結果を見る":"次の問題"} <span aria-hidden="true">→</span></button></div>
        <p className={styles.notes}>正誤は診断終了後にまとめて確認できます。</p>
      </section>
    </div>;
  }
  const result=diagnosisResults(questions,answers);
  const low=Math.min(...result.breakdown.map(row=>row.correct)),high=Math.max(...result.breakdown.map(row=>row.correct));
  const strengths=result.breakdown.filter(row=>row.correct===high).map(row=>categories[row.category].label);
  const improvement=result.breakdown.filter(row=>row.correct===low).map(row=>categories[row.category].label);
  const missed=result.details.filter(row=>!row.correct);
  return <div className={styles.workspace}>
    <section className={styles.result} aria-label="実力診断結果" aria-live="polite">
      <div className={styles.kicker}>YOUR SKILL REPORT</div>
      <h2>診断結果</h2>
      <div className={styles.resultTotal}><strong>{result.correct}</strong><span> / {result.total} 問正解</span><b>{result.percentage}%</b></div>
      <Radar rows={result.breakdown}/>
      <div className={styles.timeSummary}><span>回答時間 <b>{formatElapsed(result.elapsedMs)}</b></span><span>1問平均 <b>{formatElapsed(result.averageMs)}</b></span></div>
      <p className={styles.resultNote}>今回の24問の正答率です。時間は画面表示中の回答時間のみ。採点には影響しません。段位・順位・実戦勝率を測るものではありません。</p>
    </section>
    <section className={styles.summary} aria-label="分野別の診断結果">
      <h2>分野別スコア</h2>
      <div className={styles.summaryCallout}>{high===low?(high===6?"今回はすべての分野で全問正解。応用トレーニングでさらに確認しましょう。":"今回は各分野の正答数が同じです。間違えた問題を振り返ってみましょう。"):<><span>今回よく解けた分野：<b>{strengths.join("・")}</b></span><span>復習から始めたい分野：<b>{improvement.join("・")}</b></span></>}</div>
      <div className={styles.breakdown}>{[...result.breakdown].sort((a,b)=>a.correct-b.correct).map(row=><article className={styles.axisCard} style={{"--accent":categories[row.category].color} as CSSProperties} key={row.category}>
        <header><h3>{categories[row.category].label}</h3><strong>{row.correct}<small> / {row.total}問</small></strong></header>
        <div className={styles.axisBar}><span style={{width:row.percentage+"%"}}/></div>
        <div className={styles.axisTime}>平均 {formatElapsed(row.averageMs)} / 問</div><p>{categories[row.category].detail}</p>
        <div className={styles.links}>{categories[row.category].links.map(link=><Link href={link.href} key={link.href}>{link.label} →</Link>)}</div>
      </article>)}</div>
    </section>
    <section className={styles.summary} aria-label="診断の復習">
      <div className={styles.reviewHeader}><div><h2>答え合わせ</h2><p>間違い・未回答 {missed.length}問</p></div><button type="button" className={styles.skip} onClick={()=>setReviewAll(v=>!v)}>{reviewAll?"間違いだけ":"全24問"}</button></div>
      {missed.length===0&&!reviewAll&&<p>全問正解です。全24問を開くと、解説も見られます。</p>}
      <div className={styles.reviewList}>{(reviewAll?result.details:missed).map(row=><details key={row.question.id}>
        <summary><span>{row.correct?"○":row.selected.length?"×":"未回答"}</span><span>{categories[row.question.category].label}・{difficultyLabel[row.question.difficulty]}</span><b>{row.question.prompt}</b></summary>
        <div className={styles.reviewBody}><QuestionTable question={row.question}/><div className={styles.reviewAnswers}><span>あなたの回答<Tiles values={row.selected} plain={row.question.category==="scoring"}/></span><span>正解<Tiles values={row.question.correct} plain={row.question.category==="scoring"}/></span></div><p className={styles.reviewTime}>回答時間：{formatElapsed(row.elapsedMs)}</p><p>{row.question.explanation}</p></div>
      </details>)}</div>
      <button type="button" className={styles.primary} onClick={start}>もう一度診断する <span aria-hidden="true">→</span></button>
    </section>
  </div>;
}
