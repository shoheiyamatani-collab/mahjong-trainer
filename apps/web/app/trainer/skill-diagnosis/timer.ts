/** Monotonic active-time measurement. Hidden time is excluded; finishing is idempotent. */
export function createQuestionTimer(now:()=>number){
  let since:number|null=null,elapsed=0,finished=false;
  function pause(){if(since!==null){elapsed+=Math.max(0,now()-since);since=null;}}
  return {
    resume(){if(!finished&&since===null)since=now();},
    pause,
    finish(){if(!finished){pause();finished=true;}return Math.round(elapsed);}
  };
}
export function formatElapsed(ms:number){
  const seconds=Math.max(0,Math.round(ms/1000)),minutes=Math.floor(seconds/60);
  return minutes?`${minutes}分${String(seconds%60).padStart(2,"0")}秒`:`${seconds}秒`;
}
