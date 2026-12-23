import { analyzeCheckerBeta, emptyCheckerBetaInput, emptyCounts, parseHand, countsToTiles, tileIndex, type Tile } from '../packages/mahjong-core/src/index';
import { writeFileSync } from 'node:fs';
const bases = ['445677m4556p5789s','345688m1234p3456s','1223678m3455p899s','456789m126667p35s','5m3333678p455678s','22266679m444457s','24556678m233678p','2333567m4589p456s','111334m7899p3666s','3m4446789p222334s','7m134556788p2234s','467778m223p23678s','5567789m115p1345s','155678m3458889p3s','55999m4557p34567s','13357899m567p678s','234m25p333667899s','5789m224455668p7s','13555m124567p123s','77m223444579p789s','455m34567p112223s','566m3455p1113334s','66m67899p1234556s','23m788p234566678s','2333m2334468p345s','44m23456p1334789s','255567888m44s777s','4m2345667p578999s','56m44455677p6789s','1235m445677p4556s','456788p23355578s','7889m789p3455899s','5677m12378p12378s','55679m234778p789s','3334m455679p3455s'];
const bank = [];
for (const [i, notation] of bases.entries()) {
 const hand = parseHand(notation); const tiles = countsToTiles(hand); const indicator = i===0 ? '4p' : (['4m','4p','4s','2m','6p','7s'][i%6] as Tile);
 if (hand[tileIndex(indicator)]! >=4) continue;
 const input = { ...emptyCheckerBetaInput(), hand, indicators: parseHand(indicator), estimateUra:true, redFives:{hand:emptyCounts(),visible:emptyCounts(),river:emptyCounts(),indicators:emptyCounts()} };
 const candidates = analyzeCheckerBeta(input); if (Math.min(...candidates.map(c=>c.shanten))!==1) continue;
 const eligible = candidates.filter(c=>c.shanten===1 && c.discard && (c.oneShanten?.withRedAverage??0)>0).map(c=>({tile:c.discard!, red:!!c.discardRed, average:Math.round(c.oneShanten!.withRedAverage!), ukeire:c.ukeireCount, types:c.ukeire.length, shape: Math.round(c.oneShanten!.draws.reduce((s,d)=>s+((d.noRed?.waitCount??0)>=5?d.remaining:0),0)*100/c.oneShanten!.draws.reduce((s,d)=>s+d.remaining,0)),shanten:c.shanten}));
 eligible.sort((a,b)=>b.average-a.average || b.ukeire-a.ukeire); if (eligible.length<3 || eligible[0]!.average-eligible[1]!.average<100) continue;
 const leader=eligible[0]!; const speed=[...eligible].sort((a,b)=>b.ukeire-a.ukeire)[0]!; const selected = [leader,speed,...eligible].filter((v,k,arr)=>arr.findIndex(a=>a.tile===v.tile)===k).slice(0,3); if(selected.length!==3) continue;
 if(selected.some(c=>c.ukeire<12)) continue;
 bank.push({notation,indicator,choices:selected}); console.log(notation,indicator,selected.map(c=>`${c.tile}:${c.average}/${c.ukeire}`).join(' '));
}
writeFileSync('apps/web/app/trainer/highest-score/questionBank.json',JSON.stringify(bank,null,2)+'\n');

