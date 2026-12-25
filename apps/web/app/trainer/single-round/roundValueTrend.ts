import { chiitoitsuShanten, tanyaoShanten, toitoiShanten, sanshokuShanten, ikkitsuukanShanten, flushTargetShanten, normalShanten, tileIndex, type Counts34, type FlushSuit } from "@mahjong-trainer/mahjong-core";
import { countTiles, gradeDiscard, type Candidate, type PhysicalTile, type TurnRecord } from "./roundModel";

export type TrendDirection="high"|"normal"|"low";
export type RoleDistance={name:string;han:number;shanten:number;gap:number};
export type TrendEvidence={dora:number;role:RoleDistance|null;rankIndex:number};
export type ValueTrend=TrendEvidence&{direction:TrendDirection;groupSize:number;tied:boolean};
export const TREND_LABEL:Record<TrendDirection,string>={high:"↗高め",normal:"→標準",low:"↘低め"};
const SUITS:FlushSuit[]=["MAN","PIN","SOU"];
const units=(r:RoleDistance)=>r.han*(r.gap===0?2:1);
export function roleDistances(counts:Counts34,available:Counts34,generalShanten:number):RoleDistance[]{
  // Closed-hand yaku only. Structural targets, not predicted yaku or probabilities.
  const targets:Array<[string,number,number]>=[
    ["タンヤオ",1,tanyaoShanten(counts,[],available)],
    ["七対子",2,chiitoitsuShanten(counts)],
    ["対々和",2,toitoiShanten(counts,[],available)],
    ["三色同順",2,sanshokuShanten(counts,[],available)],
    ["一気通貫",2,ikkitsuukanShanten(counts)],
    ["混一色",3,Math.min(...SUITS.map(s=>flushTargetShanten(counts,[],s,"HONITSU")))],
    ["清一色",6,Math.min(...SUITS.map(s=>flushTargetShanten(counts,[],s,"CHINITSU")))],
  ];
  const valueTriplets=["東","南","白","發","中"] as const;
  if(valueTriplets.some(t=>counts[tileIndex(t)]!>=3))targets.push(["役牌暗刻",1,normalShanten(counts)]);
  return targets.flatMap(([name,han,shanten])=>{
    const gap=shanten-generalShanten;
    // Ignore farther targets, impossible/dead targets where known, or an inconsistent approximation.
    return Number.isFinite(gap)&&gap>=0&&gap<=1?[{name,han,shanten,gap}]:[];
  });
}
export function valueTrendEvidence(counts:Counts34,available:Counts34,candidate:Pick<Candidate,"dora"|"shanten">):TrendEvidence {
  const roles=roleDistances(counts,available,candidate.shanten).sort((a,b)=>units(b)-units(a)||a.gap-b.gap||b.han-a.han||a.name.localeCompare(b.name,"ja"));
  const role=roles[0]??null;
  // Use one strongest credible role only: overlapping targets are not assumed simultaneous.
  // This integer is an internal ordinal index, not a number of han, points, or likelihood.
  return {dora:candidate.dora,role,rankIndex:2*candidate.dora+(role?units(role):0)};
}
/** The ordinal difference of two units is the weight of one retained dora.
 * A single-unit change (e.g. a close minor yaku route) is deliberately not graded as a trend. */
export const TREND_MIN_GAP=2;
export function rankTrendGroup(items:readonly TrendEvidence[]):ValueTrend[]{
  const scores=items.map(x=>x.rankIndex).sort((a,b)=>a-b);
  const middle=Math.floor(scores.length/2);
  const baseline=scores.length%2?scores[middle]!:((scores[middle-1]??0)+(scores[middle]??0))/2;
  return items.map(item=>{
    const tied=items.filter(x=>x.rankIndex===item.rankIndex).length>1;
    const delta=item.rankIndex-baseline;
    const direction:TrendDirection=items.length<=1||tied||Math.abs(delta)<TREND_MIN_GAP?"normal":delta>0?"high":"low";
    return {...item,direction,groupSize:items.length,tied};
  });
}
const key=(c:Candidate)=>`${c.tile}:${c.red}`;
/** Reference only, evaluated after the user discards. The grade/average calculations never read this. */
export function trendsForRound(record:TurnRecord,indicator:PhysicalTile):Map<string,ValueTrend>{
  const known=countTiles([...record.hand,...record.riverBefore,indicator]);
  const available=known.map(n=>4-n);
  const groups=new Map<number,Array<{candidate:Candidate;evidence:TrendEvidence}>>();
  for(const c of record.candidates){
    if(c.shanten<2||c.averagePoints!=null||gradeDiscard(c,record.candidates).grade==="poor")continue;
    const after=countTiles(record.hand.filter(id=>id!==c.id));
    const group=groups.get(c.shanten)??[];
    group.push({candidate:c,evidence:valueTrendEvidence(after,available,c)});groups.set(c.shanten,group);
  }
  const result=new Map<string,ValueTrend>();
  for(const group of groups.values()){
    const ranked=rankTrendGroup(group.map(x=>x.evidence));
    group.forEach((item,i)=>result.set(key(item.candidate),ranked[i]!));
  }
  return result;
}
export const trendForCandidate=(trends:Map<string,ValueTrend>,c:Candidate)=>trends.get(key(c));
export const trendRoleLabel=(trend:ValueTrend)=>trend.role?`${trend.role.name}${trend.role.gap===0?"同向聴":"+1"}`:"ドラのみ";
export const trendCompactRole=(trend:ValueTrend)=>trend.role?`${({"三色同順":"三色","一気通貫":"一通","役牌暗刻":"役牌"} as Record<string,string>)[trend.role.name]??trend.role.name}+${trend.role.gap}`:"ドラのみ";
export const trendReason=(trend:ValueTrend)=>`ドラ${trend.dora}枚・${trendRoleLabel(trend)}${trend.groupSize<=1?"（比較候補なし）":trend.tied?"（同点）":""}`;