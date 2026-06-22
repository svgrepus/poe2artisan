import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
// correct pseudo total ids
const ps=await findStats("total Resistance",20);
ps.filter(s=>s.type==="pseudo").forEach(s=>console.log(`  PSEUDO ${s.id} | ${s.text}`));
const totRes="pseudo.pseudo_total_elemental_resistance";
const totLife="pseudo.pseudo_total_life";
const life="explicit.stat_3299347043";
// value rings by REAL market thresholds (high total res + high life)
for(const [tr,tl] of [[100,80],[130,90],[150,110]]){
  const v=await valueItem(L,{category:"accessory.ring",corrupted:false,stats:[{id:totRes,min:tr},{id:totLife,min:tl}]},2);
  console.log(`ring totalRes>=${tr}% + totalLife>=${tl}: ${v.cheapest?.divines?.toFixed(2)}d (${v.liquidity})`);
}
// weighted added-damage attack ring: total added damage to attacks >= X
const af="explicit.stat_1573130764",ac=(await findStats("Adds # to # Cold damage to Attacks",4)).find(s=>s.type==="explicit")?.id,al=(await findStats("Adds # to # Lightning damage to Attacks",4)).find(s=>s.type==="explicit")?.id;
const w=await valueItem(L,{category:"accessory.ring",corrupted:false,stats:[{id:life,min:90}],statGroups:[{type:"weight",min:40,filters:[{id:af,weight:1},{id:ac,weight:1},{id:al,weight:1}]}]},2);
console.log(`\nring [90life + WEIGHTED added-dmg sum>=40]: ${w.cheapest?.divines?.toFixed(2)}d (${w.liquidity})`);
process.exit(0);
