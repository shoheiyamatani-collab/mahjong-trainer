import bank from "./diagnosisBank.json";
import { DIAGNOSIS_CATEGORIES, DIAGNOSIS_DIFFICULTIES, type DiagnosisAnswer, type DiagnosisCategory, type DiagnosisQuestion } from "./types";

export const DIAGNOSIS_QUESTION_COUNT = 24;
export const PER_CATEGORY = 6;
export const diagnosisBank = bank as DiagnosisQuestion[];

export const categories: Record<DiagnosisCategory,{ label:string; detail:string; color:string; links:{label:string;href:string}[] }> = {
  efficiency:{label:"牌効率",detail:"一向聴の打牌で受け入れを広げる",color:"#25b9af",links:[{label:"イーシャンテン何切る",href:"/trainer/iishanten"},{label:"受け入れMAX",href:"/trainer/ukeire-max"}]},
  value:{label:"打点",detail:"同じシャンテンから平均打点を比較",color:"#e9ad53",links:[{label:"最高打点何切る",href:"/trainer/highest-score"}]},
  waits:{label:"待ち",detail:"7枚形・清一色の待ちを見抜く",color:"#88b2ff",links:[{label:"7枚形 多面待ち",href:"/trainer/seven-tile"},{label:"清一色待ち",href:"/trainer/chinitsu"}]},
  scoring:{label:"点数計算",detail:"役・翻・符から支払いを算出",color:"#c397f5",links:[{label:"点数計算 基本",href:"/trainer/score"},{label:"点数計算HARD",href:"/trainer/score-hard"}]}
};
export const difficultyLabel = {basic:"基礎",standard:"標準",advanced:"応用"} as const;

export function seededRandom(seed:number) {
  let n = seed >>> 0;
  return () => {
    n = (n + 0x6d2b79f5) >>> 0;
    let t = n;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items:readonly T[],rng:()=>number):T[] {
  const copy=[...items];
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1));
    [copy[i],copy[j]]=[copy[j]!,copy[i]!];
  }
  return copy;
}

/** 3 steps, each containing two questions per category. For score tasks every
 * session has exactly three dealer/nondealer and three Ron/Tsumo items. */
export function createDiagnosisSession(seed:number, previousIds:readonly string[]=[]):DiagnosisQuestion[]{
  const previous=new Set(previousIds);
  const freshFirst=(items:DiagnosisQuestion[])=>[...shuffled(items.filter(q=>!previous.has(q.id)),rng),...shuffled(items.filter(q=>previous.has(q.id)),rng)];
  const rng=seededRandom(seed);
  const all:DiagnosisQuestion[]=[];
  for(const difficulty of DIAGNOSIS_DIFFICULTIES) {
    const selected=new Map<DiagnosisCategory,DiagnosisQuestion[]>();
    for(const category of DIAGNOSIS_CATEGORIES) {
      const pool=diagnosisBank.filter(q=>q.category===category&&q.difficulty===difficulty);
      if(category==="scoring"){
        const method=rng()<.5?"ロン":"ツモ";
        const parent=freshFirst(pool.filter(q=>q.conditions.includes("親")&&q.conditions.includes(method)))[0];
        const child=freshFirst(pool.filter(q=>q.conditions.includes("子")&&q.conditions.includes(method==="ロン"?"ツモ":"ロン")))[0];
        if(!parent||!child)throw new Error("Missing balanced scoring questions");
        selected.set(category,shuffled([parent,child],rng));
      } else if(category==="waits"&&difficulty==="basic") {
        const seven=freshFirst(pool.filter(q=>q.source==="seven-shape"))[0];
        const flush=freshFirst(pool.filter(q=>q.source==="chinitsu"))[0];
        if(!seven||!flush)throw new Error("Missing balanced wait questions");
        selected.set(category,shuffled([seven,flush],rng));
      } else {
        selected.set(category,freshFirst(pool).slice(0,2));
      }
    }
    for(const round of [0,1]) {
      for(const category of shuffled(DIAGNOSIS_CATEGORIES,rng)) {
        const q=selected.get(category)?.[round];
        if(!q)throw new Error("Missing diagnosis question");
        all.push({...q,choices:q.multi?[...q.choices]:shuffled(q.choices,rng)});
      }
    }
  }
  return all;
}

export function answerIsCorrect(question:DiagnosisQuestion, selected:readonly string[]) {
  const values=new Set(selected);
  return values.size===selected.length && selected.length===question.correct.length
    && selected.every(value=>question.choices.includes(value) && question.correct.includes(value));
}

export type CategoryResult = { category:DiagnosisCategory; correct:number; total:number; percentage:number; elapsedMs:number; averageMs:number };
export function diagnosisResults(questions:readonly DiagnosisQuestion[], answers:readonly DiagnosisAnswer[]){
  const answerById=new Map(answers.map(a=>[a.questionId,a]));
  const details=questions.map(question=>{
    const answer=answerById.get(question.id);
    const selected=answer?.selected??[], elapsedMs=Math.max(0,answer?.elapsedMs??0);
    return {question,selected,elapsedMs,correct:answerIsCorrect(question,selected)};
  });
  const breakdown:CategoryResult[]=DIAGNOSIS_CATEGORIES.map(category=>{
    const rows=details.filter(x=>x.question.category===category);
    const correct=rows.filter(x=>x.correct).length,total=rows.length;
    const elapsedMs=rows.reduce((sum,row)=>sum+row.elapsedMs,0);
    const answered=rows.filter(row=>answerById.has(row.question.id)).length;
    return {category,correct,total,percentage:total?Math.round(correct/total*100):0,elapsedMs,averageMs:answered?Math.round(elapsedMs/answered):0};
  });
  const correct=breakdown.reduce((sum,row)=>sum+row.correct,0);
  const elapsedMs=breakdown.reduce((sum,row)=>sum+row.elapsedMs,0);
  const answered=details.filter(row=>answerById.has(row.question.id)).length;
  return {details,breakdown,correct,total:questions.length,percentage:questions.length?Math.round(correct/questions.length*100):0,elapsedMs,averageMs:answered?Math.round(elapsedMs/answered):0,complete:questions.every(q=>answerById.has(q.id))};
}
