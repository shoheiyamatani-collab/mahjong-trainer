import { analyzeHandProgress, countsToTiles, createSeededRandom, emptyCounts, parseHand, tileIndex, tileName, type Tile } from "@mahjong-trainer/mahjong-core";
import { validateCallQuestion, compareCallQuestion, legalCallForms, forbiddenCallDiscards, type CallQuestion, type CallOption, type CallDifficulty, type Opponent } from "../call-or-pass/callModel";
import { originalCallQuestions as callQuestions } from "../call-or-pass/callQuestions";
import { prepareRiichiQuestion, winds, type RiichiQuestion } from "../riichi-or-dama/riichiModel";
import { originalRiichiQuestions as riichiQuestions } from "../riichi-or-dama/riichiQuestions";
import { makePushFoldQuestion, type PushFoldSpec } from "../push-or-fold/pushFoldFactory";
import { preparePushFoldQuestion } from "../push-or-fold/pushFoldAnalysis";
import { originalPushFoldSpecs as pushFoldSpecs } from "../push-or-fold/pushFoldQuestions";
import { writeFileSync } from "node:fs";

const rng = createSeededRandom("strategic-practice-expansion-v1");
const pick = <T>(a: readonly T[]): T => a[Math.floor(rng()*a.length)]!;
const tile = () => tileName(Math.floor(rng()*34));
const levels: CallDifficulty[] = ["beginner","intermediate","advanced"];
const text = (a: Tile[]) => a.slice().sort((a,b)=>tileIndex(a)-tileIndex(b)).join(" ");
const counts = (a: Tile[]) => parseHand(text(a));
const legal = (a: Tile[]) => { const c=emptyCounts(); a.forEach(t=>c[tileIndex(t)]++); return c.every(x=>x<=4); };
const canonical = (hand: string) => {
 const c=parseHand(hand);
 return c.slice(0,27).join("").match(/.{9}/g)!.sort().join("")+":"+c.slice(27).join("");
};
const keyset = (hands: readonly string[]) => new Set(hands.map(canonical));
const display = (tiles: readonly Tile[]) => tiles.map(t => {
 const i=tileIndex(t); return i>=27?t:(i%9+1)+["萬","筒","索"][Math.floor(i/9)]!;
}).join("・");
function group(kind: "seq"|"trip"|"honor"|"mixed"="mixed"): Tile[] {
 if(kind==="honor") {const x=pick(["白","發","中"] as const);return [x,x,x];}
 if(kind==="trip" || (kind==="mixed"&&rng()<.27)){const x=tile();return [x,x,x];}
 const i=Math.floor(rng()*3)*9+Math.floor(rng()*7);
 return [tileName(i),tileName(i+1),tileName(i+2)];
}
function full(first?:"seq"|"honor", second?: "honor") {
 const gs=[group(first),group(second),group(),group()];
 const p=tile();
 const all=[...gs.flat(),p,p];
 return legal(all) ? {gs,p,all} : null;
}
function tenpai() {
 if(rng()<.13){
   const pair=[...new Set(Array.from({length:15},tile))].slice(0,7);
   if(pair.length!==7) return null;
   const last=pair.pop()!;
   return [...pair.flatMap(t=>[t,t]),last];
 }
 const f=full();if(!f)return null;
 const arr=f.all.slice();arr.splice(Math.floor(rng()*arr.length),1);return arr;
}
const passStats={ merit:"門前を維持して、次のツモで手を変えられます。", risk:"今の鳴きで進める機会を見送ります。", valuePlan:"完成した形とその時点の役・待ちを確認します。" };
const callAdded:CallQuestion[]=[];
const seenCall=keyset(callQuestions.map(q=>q.hand));
for(const difficulty of levels) for(let i=0;i<30;i++) {
 const type=i%3; // pon, chi, pass
 let ok=false;
 for(let k=0;k<4500&&!ok;k++){
   const f=full(type===0?"honor":"seq",type===1?"honor":undefined); if(!f)continue;
   const offered=pick(f.gs[0]!);
   const consumed=f.gs[0]!.slice(); consumed.splice(consumed.indexOf(offered),1);
   // Remove one tile from a different group/pair to leave a genuine wait.
   const remaining=[...f.gs.slice(1).flat(),f.p,f.p];
   const missingAt=Math.floor(rng()*remaining.length); const missing=remaining.splice(missingAt,1)[0]!;
   const discard=tile();const hand=[...consumed,...remaining,discard];
   if(new Set([discard,offered,missing]).size!==3||!legal([...hand,offered]))continue;
   const handText=text(hand), key=canonical(handText); if(seenCall.has(key))continue;
   const from:Opponent=type===0?pick(["toimen","shimocha"] as const):"kamicha";
   const forms=legalCallForms(counts(hand),offered,from);
   if(forms.length!==1||forms[0]!.action!==(type===0?"pon":"chi")||text(forms[0]!.consumed)!==text(consumed))continue;
   const option:CallOption={action:forms[0]!.action,consumed,discard,merit:"面子を確定し、指定の打牌で形を進めます。",risk:"鳴くとリーチできず、組み替えの自由も減ります。",valuePlan:"通常和了できる役・待ちの有無は、下の実計算を確認します。"};
   if(forbiddenCallDiscards(offered,option).includes(discard))continue;
   const q:CallQuestion={id:"practice-call-"+difficulty+"-"+String(i+1).padStart(3,"0"), difficulty,category:difficulty==="advanced"?"defense":"noYaku",title:"条件に合う仕掛けを選ぶ",hand:handText,roundWind:"東",roundNumber:2,seatWind:pick(winds),turn:difficulty==="beginner"?8:difficulty==="intermediate"?11:13,scores:[25000,25000,25000,25000],doraIndicator:tile(),offered,offeredBy:from,context:"条件比較：他家の攻撃はないとします。表示された鳴き方と直後の打牌を比較し、今すぐ通常ロン可能な待ちが1種類以上ある生きたテンパイを取れる場合だけ鳴き、取れないならスルーします。これは一般的な実戦期待値の最適解を問うものではありません。",options:[option],pass:passStats,recommendedAction:type===2?"pass":option.action,confidence:"high",explanation:"",checkpoint:"形だけでなく、公開枚数・役・フリテンを確認します。"};
   if(type===2&&difficulty==="advanced"){q.rivers={self:[missing]};q.category="defense";}
   try{
     if(!legal([...hand,offered,q.doraIndicator,...(q.rivers?.self??[])]))continue;
     const r=compareCallQuestion(q), b=r.calls[0]!.analysis;
     if(r.pass.shanten!==1||b.shanten!==0||b.ukeireCount<1)continue;
     const live=b.values.filter(v=>v.remaining>0);
     const ron=live.filter(v=>v.ron);
     if(type!==2 && ron.length!==live.length)continue;
     if(type===2 && ron.length!==0)continue;
     if(type===2 && difficulty==="advanced" && !b.furiten)continue;
     const detail=live.map(v=>display([v.tile])+"（最大"+v.remaining+"枚・"+(v.ron?v.ron.points+"点":"ロン不可")+"）").join("、");
     q.title="鳴き後の通常ロン条件";
     q.explanation="スルーは1シャンテン。"+(option.action==="pon"?"ポン":"チー")+"して"+display([discard])+"を切るとテンパイで、見えていない待ちの上限は"+b.ukeireCount+"枚です。"+detail+"。"+(type===2?(b.furiten?"自分の捨て牌によるフリテンで、通常ロンできません。":"生きた待ちに通常ロン役がありません。"):"生きた待ちに通常ロン役があります。")+"指定した条件では"+(type===2?"スルー":"鳴く方")+"を選びます。";
     option.valuePlan=type===2?"生きた待ちに通常ロンできません。":"通常ロン可能な形になります。";
     validateCallQuestion(q);seenCall.add(key);callAdded.push(q);ok=true;
   }catch(e){}
 }
 if(!ok)throw new Error("call could not generate "+difficulty+" "+i);
}
console.log("call",callAdded.length);

const riichiAdded:RiichiQuestion[]=[];
const seenRiichi=keyset(riichiQuestions.map(q=>q.hand));
for(const difficulty of levels)for(let i=0;i<30;i++){
 const type=i%3;
 let ok=false;
 for(let k=0;k<4000&&!ok;k++){
   const hand=tenpai();if(!hand)continue;
   const h=text(hand),key=canonical(h);if(seenRiichi.has(key))continue;
   const discard=tile(),indicator=tile();if(!legal([...hand,discard,indicator]))continue;
   const seatWind=pick(difficulty==="advanced"?winds.slice(1):winds);
   const q:RiichiQuestion={id:"practice-riichi-"+difficulty+"-"+String(i+1).padStart(3,"0"),difficulty,category:"yaku",title:"リーチの条件を確認",hand:h,discard,roundWind:"東",roundNumber:2,seatWind,turn:7,wallTilesRemaining:38,scores:[25000,25000,25000,25000],doraIndicator:indicator,riichiSticks:0,context:"条件比較：相手のリーチ・副露はなく、宣言牌の危険情報はないものとします。通常ロンの機会を優先し、ダマで生きた全待ちがロンできるなら宣言せず、リーチによって全待ちでロンできるようになる場合は宣言します。",recommendedAction:type===0?"dama":"riichi",confidence:"high",explanation:"",checkpoint:"待ちごとの役・残り上限・宣言条件を区別して考えます。"};
   if(difficulty==="beginner"&&type===0){
     const index=winds.indexOf(seatWind);q.scores=[30000,30000,30000,30000];const own=i%2===0?900:1000; q.scores[index]=own;q.scores[(index+1)%4]=40000-own;q.recommendedAction=own>=1000?"riichi":"dama";
     q.category="rules";q.context="条件比較：このルールでは持ち点1,000点がリーチ宣言に必要です。残りの山は十分にあります。宣言可能ならリーチ、できなければダマとします（実戦の期待値ではなくルール確認）。";
   }
   if(difficulty==="advanced"){
     q.roundWind="南";q.roundNumber=4;q.targetRank=1;q.category="conditions";
     const self=winds.indexOf(seatWind), top=(self+1)%4, other=(self+2)%4, rest=(self+3)%4;
     q.scores=[0,0,0,0];q.scores[self]=27000;
     q.scores[top]=27000+100*(20+Math.floor(rng()*80));
     q.scores[other]=22000;q.scores[rest]=100000-q.scores[top]-q.scores[self]-q.scores[other];
     q.context="条件比較：オーラスで自分がアガれば終了。同点はトップ達成に含めない練習です。通常ロンできる生きた全待ちについて、どの相手からロンしてもトップになる最小の宣言を選びます。ダマで条件を満たせばダマ、リーチが必要ならリーチ（裏ドラ・一発・本場なし）。";
     q.recommendedAction=type===0?"dama":"riichi";
   }
   if(difficulty==="intermediate"&&type===2){
     q.category="value";q.recommendedAction="riichi";
     q.context="条件比較：他家にリーチ・副露はありません。通常ロンで全ての生きた待ちが3,900点以上になるようにする練習です。ダマで達成できればダマ、リーチが必要ならリーチにします。裏ドラ・一発・本場は数えません。";
   }
   try{
     const r=prepareRiichiQuestion(q),ri=r.branches.find(b=>b.action==="riichi")!,dm=r.branches.find(b=>b.action==="dama")!;
     const d=dm.waits.filter(w=>w.remaining>0), rr=ri.waits.filter(w=>w.remaining>0);
     const liveD=d.filter(w=>w.ron).length,liveR=rr.filter(w=>w.ron).length;
     if(!d.length||r.furiten)continue;
     if(difficulty==="beginner"&&type===0){
       if(r.canRiichi!==(q.recommendedAction==="riichi")||liveD!==d.length)continue;
       q.title="持ち点と宣言の可否";q.explanation="持ち点は"+q.scores[winds.indexOf(seatWind)]+"点。指定したルールでは"+(r.canRiichi?"リーチ宣言が可能です。":"1,000点に不足するため宣言できません。")+"ダマの通常ロンは可能です。";
     }else if(difficulty==="advanced"){
       const ronAll=(b:typeof dm)=>b.waits.filter(w=>w.remaining>0).every(w=>w.ron)&&b.outcomes.filter(o=>o.method.includes("ロン")).length===d.length*3&&b.outcomes.filter(o=>o.method.includes("ロン")).every(o=>o.achieved);
       if(!r.canRiichi||!ronAll(ri)|| (ronAll(dm)!==(q.recommendedAction==="dama")))continue;
       q.title="全てのロンでトップ条件を達成できるか";
       q.explanation="ダマの条件達成ロンは"+dm.outcomes.filter(o=>o.method.includes("ロン")&&o.achieved).length+"通り、リーチは"+ri.outcomes.filter(o=>o.method.includes("ロン")&&o.achieved).length+"通り。生きた待ち"+d.length+"種類×放銃者3人の全てを条件達成とする指定なので、"+(q.recommendedAction==="dama"?"ダマで十分です。":"リーチが必要です。");
     }else if(difficulty==="intermediate"&&type===2){
       if(!r.canRiichi||!rr.every(w=>w.ron&&w.ron.totalPoints>=3900)||d.every(w=>w.ron&&w.ron.totalPoints>=3900))continue;
       q.title="最低3,900点を満たすか";q.explanation="生きた待ち全ての通常ロンを比較すると、ダマでは3,900点未満の待ちがあり、リーチなら3,900点以上です。指定された打点条件にはリーチが必要です。";
     }else{
       if(!r.canRiichi||liveR!==d.length)continue;
       if(q.recommendedAction==="dama"&&liveD!==d.length)continue;
       if(q.recommendedAction==="riichi"&&liveD===d.length)continue;
       if(difficulty==="intermediate"&&type===1&&liveD===0)continue; // partial yaku only
       q.title="生きた全待ちの通常ロン条件";
       q.explanation="見えていない待ちの上限は"+r.liveCount+"枚。生きた待ち"+d.length+"種類のうち、ダマで通常ロン可能なのは"+liveD+"種類、リーチでは"+liveR+"種類です。指定した通常ロン機会の条件では"+(q.recommendedAction==="dama"?"ダマで十分です。":"リーチを選びます。");
     }
     const values=d.map(w=>display([w.tile])+":"+ (w.ron?w.ron.totalPoints+"点":"ロン不可")).join("、");
     q.explanation+=" ダマ："+values+"。リーチ："+(ri.available?rr.map(w=>display([w.tile])+":"+(w.ron?w.ron.totalPoints+"点":"ロン不可")).join("、"):"宣言不可")+"。";
     seenRiichi.add(key);riichiAdded.push(q);ok=true;
   }catch(e){}
 }
 if(!ok)throw new Error("riichi could not generate "+difficulty+" "+i);
}
console.log("riichi",riichiAdded.length);

const pushAdded:PushFoldSpec[]=[];
const seenPush=keyset(pushFoldSpecs.map(q=>q.hand));
for(const difficulty of levels) for(let i=0;i<20;i++){
 const action=i%2===0?"push":"fold";
 let ok=false;
 for(let k=0;k<2500&&!ok;k++){
   const tt=tenpai();if(!tt)continue;
   const h=text(tt),key=canonical(h);if(seenPush.has(key))continue;
   const drawn=tile(),indicator=tile(),f=pick(tt);
   if(drawn===f||!legal([...tt,drawn,indicator]))continue;
   // Factory excludes its red ID unless explicitly requested; avoid four copies of 5.
   if([...counts([...tt,drawn])].some((n,j)=>j<27&&j%9===4&&n>3))continue;
   const seat=pick(winds), attackSeats=pick(winds.filter(w=>w!==seat)), second=pick(winds.filter(w=>w!==seat&&w!==attackSeats));
   const attackers=difficulty==="beginner"?[attackSeats]:[attackSeats,second];
   const riverFacts=Object.fromEntries(attackers.map(w=>[w,action==="push"?drawn:""]));
   const score: [number,number,number,number]=[25000,25000,25000,25000];
   if(difficulty==="advanced"){score[winds.indexOf(seat)]=40000;const first=winds.indexOf(attackSeats), sec=winds.indexOf(second);score[first]=20000;score[sec]=20000;score[winds.findIndex(w=>w!==seat&&w!==attackSeats&&w!==second)]=20000;}
   const spec:PushFoldSpec={id:"practice-push-"+difficulty+"-"+String(i+1).padStart(3,"0"),difficulty,category:difficulty==="beginner"?"defense":difficulty==="intermediate"?"attacks":"conditions",title:"現物とテンパイ維持を比較",hand:h,drawn,push:drawn,fold:[f],shanten:0,turn:difficulty==="beginner"?8:difficulty==="intermediate"?10:13,seat,round:difficulty==="advanced"?"南":"東",roundNumber:difficulty==="advanced"?3:2,scores:score,indicator,attackSeats:attackers,riverFacts,action,strength:"clear",context:"条件比較：現在攻撃しているリーチ者全員への現物を優先し、その中でテンパイを維持できる一打があるなら維持します。次の危険牌、非リーチ者への安全、実戦期待値の最適解を問うものではありません。",valuePlan:"門前テンパイです。通常の役・点数は待ちごとの計算を確認します。",reason:"",change:"現物のない次巡や他家の新しい攻撃では、改めて押し引きを判断します。"};
   try{
     const {question}=makePushFoldQuestion(spec);const p=preparePushFoldQuestion(question);
     const push=p.branches.find(b=>question.discards.push.includes(b.discard.id))!;
     const fold=p.branches.find(b=>question.discards.fold.includes(b.discard.id))!;
     if(push.ukeireCount<=0||fold.shanten<=0||!fold.safeToAll)continue;
     if(action==="push"&&!push.safeToAll)continue;
     if(action==="fold"&&(push.safeToAll||p.branches.some(b=>b.safeToAll&&b.shanten===0)))continue;
     spec.reason=display([drawn])+"を切るとテンパイで、見えていない待ちの上限は"+push.ukeireCount+"枚。"+display([f])+"なら攻撃中の"+attackers.length+"人に対する現物ですが、手が"+fold.shanten+"シャンテンになります。"+(action==="push"?"今回はテンパイを維持できる牌も全員に現物なので押します。":"今回は現物でテンパイを維持する一打がなく、指定された安全優先でオリる方を選びます。")+" 非リーチ者への安全は別に確認します。";
     spec.title="現物とテンパイ維持を比較";
     // Same deterministic spec.id yields identical scene after explanation text is replaced.
     preparePushFoldQuestion(makePushFoldQuestion(spec).question);
     seenPush.add(key);pushAdded.push(spec);ok=true;
   }catch(e){}
 }
 if(!ok)throw new Error("push could not generate "+difficulty+" "+i);
}
console.log("push",pushAdded.length);
for(const [file,data] of [["callExtra.json",callAdded],["riichiExtra.json",riichiAdded],["pushExtra.json",pushAdded]] as const){
 writeFileSync(new URL("./"+file,import.meta.url), JSON.stringify(data,null,2)+"\n","utf8");
}
