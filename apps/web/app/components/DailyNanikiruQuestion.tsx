"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Lightbulb } from "lucide-react";
import {
  dailyQuestionDate,
  dailyTileDisplay,
  generateDailyNanikiru,
  millisecondsUntilNextDailyQuestion,
  type DailyNanikiruProblem,
  type Tile,
} from "@mahjong-trainer/mahjong-core";

const IMAGE_SUFFIX = "-66-90-l-emb.png";
const HONOR_IMAGE_NUMBERS = new Map<string, number>([
  ["東", 1],
  ["南", 2],
  ["西", 3],
  ["北", 4],
  ["白", 5],
  ["發", 6],
  ["中", 7],
]);

export function DailyNanikiruQuestion({ initialProblem }: { initialProblem: DailyNanikiruProblem }) {
  const [problem, setProblem] = useState(initialProblem);
  const [attempt, setAttempt] = useState<{ date: string; tile: Tile } | null>(null);
  const pickedTile = attempt?.date === problem.date ? attempt.tile : null;

  useEffect(() => {
    let timer = 0;
    const updateForJapanDate = () => {
      window.clearTimeout(timer);
      const now = new Date();
      const date = dailyQuestionDate(now);
      setProblem((current) => current.date === date ? current : generateDailyNanikiru(date));
      timer = window.setTimeout(updateForJapanDate, millisecondsUntilNextDailyQuestion(now) + 100);
    };
    updateForJapanDate();
    window.addEventListener("pageshow", updateForJapanDate);
    document.addEventListener("visibilitychange", updateForJapanDate);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", updateForJapanDate);
      document.removeEventListener("visibilitychange", updateForJapanDate);
    };
  }, []);

  const answerLabel = problem.bestDiscards.map(dailyTileDisplay).join("・");
  const answerHeading = problem.bestDiscards.length === 1
    ? `正解は${answerLabel}。`
    : `正解は${answerLabel}の${problem.bestDiscards.length}通り。`;
  const answerDetail = problem.explanation.startsWith(answerHeading)
    ? problem.explanation.slice(answerHeading.length)
    : problem.explanation;

  return (
    <section className="homeFeatureGrid homeQuestionOnly" aria-label="今日の1問">
      <article className="homeQuestionPanel">
        <div className="homePanelLabel">
          <Lightbulb aria-hidden="true" />
          <span>TODAY&apos;S QUESTION</span>
        </div>
        <h2>今日の1問 <span className="homeQuestionLevel">一向聴・実戦編</span></h2>
        <p className="homeQuestionLead">このイーシャンテン、最も受け入れが広い打牌はどれでしょう？</p>
        <div className="homeQuestionTiles" aria-label={problem.hand.map(dailyTileDisplay).join(" ")}>
          {problem.hand.map((tile, index) => (
            <img key={`${tile}-${index}`} src={tileImageSrc(tile)} alt="" />
          ))}
        </div>
        <div className="homeQuestionChoices" role="group" aria-label="打牌を選ぶ">
          {problem.choices.map((choice) => (
            <button type="button" className="homeQuestionChoice" key={choice.discard}
              aria-label={`${dailyTileDisplay(choice.discard)}切り`} aria-pressed={pickedTile === choice.discard}
              onClick={() => setAttempt({ date: problem.date, tile: choice.discard })}>
              <img src={tileImageSrc(choice.discard)} alt="" />
            </button>
          ))}
        </div>
        <p className="homeQuestionFeedback" role="status">{pickedTile
          ? problem.bestDiscards.includes(pickedTile) ? "正解。打点や良形率の違いも見てみよう。" : `${dailyTileDisplay(pickedTile)}切りを選択。答えを見るか、βで打牌候補を比べよう。`
          : "候補の牌をタップして選択"}</p>
        <details className="homeQuestionAnswer" key={problem.date}>
          <summary>答えを見る</summary>
          <div>
            <CheckCircle2 aria-hidden="true" />
            <p><strong>{answerHeading}</strong>{answerDetail}</p>
          </div>
        </details>
        <Link className="homeCheckerCta" href={problem.betaPath}>
          <span>
            <strong>この手牌を牌理チェッカー改（β）で比較</strong>
            <small>受け入れ・平均打点・良形率を見比べる</small>
          </span>
          <ArrowRight aria-hidden="true" />
        </Link>
        <p className="homeQuestionRefresh">毎朝6時更新（日本時間）</p>
      </article>
    </section>
  );
}

function tileImageSrc(tile: Tile): string {
  if (tile.endsWith("m")) return `/tiles/man${tile[0]}${IMAGE_SUFFIX}`;
  if (tile.endsWith("p")) return `/tiles/pin${tile[0]}${IMAGE_SUFFIX}`;
  if (tile.endsWith("s")) return `/tiles/sou${tile[0]}${IMAGE_SUFFIX}`;
  return `/tiles/ji${HONOR_IMAGE_NUMBERS.get(tile) ?? 1}${IMAGE_SUFFIX}`;
}
