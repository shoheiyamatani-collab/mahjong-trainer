export type RoundSequence = { remaining:number[]; last:number|null };
const valid=(n:unknown,size:number):n is number=>typeof n==="number"&&Number.isInteger(n)&&n>=1&&n<=size;
export function readRoundSequence(raw:unknown,size:number):RoundSequence {
  if(!raw||typeof raw!=="object")return {remaining:[],last:null};
  const candidate=raw as Partial<RoundSequence>;
  const last=valid(candidate.last,size)?candidate.last:null;
  return {last,remaining:Array.isArray(candidate.remaining)?[...new Set(candidate.remaining.filter(n=>valid(n,size)&&n!==last))]:[]};
}
/** Shuffle each cycle; do not repeat the last round at the cycle boundary. */
export function takeRandomRound(raw:unknown,size:number,random:()=>number=Math.random):{number:number;sequence:RoundSequence} {
  const old=readRoundSequence(raw,size);
  let remaining=old.remaining.slice();
  if(!remaining.length){
    remaining=Array.from({length:size},(_,i)=>i+1);
    for(let i=remaining.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[remaining[i],remaining[j]]=[remaining[j]!,remaining[i]!]}
    if(remaining[0]===old.last&&remaining.length>1)[remaining[0],remaining[1]]=[remaining[1]!,remaining[0]!];
  }
  const number=remaining.shift()!;
  return {number,sequence:{remaining,last:number}};
}
export function recordManualRound(raw:unknown,size:number,number:number):RoundSequence {
  const previous=readRoundSequence(raw,size);
  return {remaining:previous.remaining.filter(n=>n!==number),last:number};
}
/** Continue an in-progress ten-round cycle on bank expansion. Preserve seen
 * original rounds; append and shuffle the newly introduced IDs. If the old
 * cycle already completed, begin a fresh full cycle excluding the boundary repeat.
 */
export function migrateRoundSequence(raw:unknown,oldSize:number,newSize:number,random:()=>number=Math.random):RoundSequence {
  const old=readRoundSequence(raw,oldSize);
  if(newSize<=oldSize||old.last===null||old.remaining.length===0)return {remaining:[],last:old.last};
  const remaining=[...old.remaining,...Array.from({length:newSize-oldSize},(_,i)=>i+oldSize+1)];
  for(let i=remaining.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[remaining[i],remaining[j]]=[remaining[j]!,remaining[i]!]}
  return {remaining,last:old.last};
}