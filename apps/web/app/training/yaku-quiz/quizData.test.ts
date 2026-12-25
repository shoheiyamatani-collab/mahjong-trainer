import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { calculateHandScore, parseHand, TILE_NAMES, validateCounts, type Tile } from "@mahjong-trainer/mahjong-core";
import { tileAssetName } from "../../components/TileFigures";
import { getYakuArticle } from "../../rules/yakuArticleData";
import { yakuQuizQuestions, yakuQuizLegacyQuestions } from "./quizData";
import legacyYakuOracle from "./legacyYakuOracle.json";

const tileByAsset = new Map(TILE_NAMES.map((tile) => [tileAssetName(tile), tile]));
const engineName = (name: string) => ({ タンヤオ: "断么九", ツモ: "門前清自摸和" }[name] ?? name);

describe("basic yaku quiz conditions and feedback", () => {
  it("validates every question against the site engine and independent reference", () => {
    const errors: string[]=[];
    const shapes=new Set<string>();
    const positions=[0,0,0];
    for(const [i,question] of yakuQuizQuestions.entries()) {
      try {
        const tiles = question.tiles.map((asset) => {
          const tile = tileByAsset.get(asset);
          if (!tile) throw new Error(`Unknown quiz tile: ${asset}`);
          return tile;
        });
        const counts = parseHand(tiles.join(" "));
        validateCounts(counts, 14);
        const key = JSON.stringify([[0,1,2].map(s=>counts.slice(s*9,s*9+9).join("")).sort(),counts.slice(27)]);
        if(i>=11 && shapes.has(key)) throw new Error("duplicate canonical shape");
        shapes.add(key);
        if(!tiles.includes(question.condition.winningTile as Tile)) throw new Error("winning tile missing");
        const result = calculateHandScore({counts,...question.condition,isDealer:false,roundWind:"東",seatWind:"南",ippatsu:false,dora:0,honba:0,riichiSticks:0});
        const yaku=result.yaku.map(item=>item.name);
        if(JSON.stringify(question.choices.filter(choice=>yaku.includes(engineName(choice))))!==JSON.stringify([question.answer])) throw new Error("ambiguous answer: "+yaku.join(","));
        const reference=question.oracleYaku ?? legacyYakuOracle[question.id as keyof typeof legacyYakuOracle];
        if(JSON.stringify(reference.map(v=>JSON.stringify(v)).sort())!==JSON.stringify(result.yaku.map(y=>[y.name,y.han]).map(v=>JSON.stringify(v)).sort())) throw new Error("independent yaku mismatch");
        for(const choice of question.choices.filter(choice=>choice!==question.answer)) if((question.choiceFeedback[choice]?.length??0)<=10) throw new Error("missing feedback");
        if(!getYakuArticle(question.relatedRuleHref.split("/").at(-1)!)) throw new Error("invalid link");
        positions[question.choices.indexOf(question.answer)]!++;
      } catch(error) {errors.push(question.id+": "+String(error));}
    }
    expect(errors).toEqual([]);
    expect(Math.min(...positions)).toBeGreaterThan(280);
  });
  it("keeps the original eleven targets and distinct question IDs", () => {
    expect(yakuQuizLegacyQuestions.map(q=>q.id)).toEqual(["reach","tanyao","yakuhai","tsumo","pinfu","chiitoitsu","iipeikou","toitoi","sanshoku","honitsu","chinitsu"]);
    expect(yakuQuizQuestions.slice(0,11)).toEqual(yakuQuizLegacyQuestions);
    expect(createHash("sha256").update(JSON.stringify(yakuQuizLegacyQuestions)).digest("hex")).toBe("f86d740bc952dcc20bf5a973d715671fd51670943113fc203ff1dd462d5a0bf7");
    expect(yakuQuizQuestions).toHaveLength(1000);
    expect(new Set(yakuQuizQuestions.map(q=>q.id)).size).toBe(1000);
  });
});
