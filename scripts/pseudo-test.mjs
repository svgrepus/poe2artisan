import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
// find pseudo ids
const ps=await findStats("total",30);
const find=(re)=>ps.find(s=>s.type==="pseudo"&&re.test(s.text))?.id;
const totEleRes=find(/total.*Elemental Resistance/i)||find(/total Resistance/i);
const totLife=find(/total maximum Life/i);
console.log("pseudo ids:", {totEleRes, totLife});
const life="explicit.stat_3299347043";
const fire="explicit.stat_1573130764"; // added fire to attacks (a damage filter)
// 1) ring by PSEUDO totals (how market values it)
if(totEleRes&&totLife){
  for(const [tr,tl] of [[80,80],[120,90],[150,100]]){
    const v=await valueItem(L,{category:"accessory.ring",corrupted:false,stats:[{id:totEleRes,min:tr},{id:totLife,min:tl}]},2);
    console.log(`ring totalEleRes>=${tr}% + totalLife>=${tl}: ${v.cheapest?.divines?.toFixed(2)}d (${v.liquidity})`);
  }
}
// 2) ring by COUNT of resistances >=3 + life
const fr=(await findStats("to Fire Resistance",6)).find(s=>s.type==="explicit"&&/^#% to Fire Resistance$/.test(s.text))?.id;
const cr=(await findStats("to Cold Resistance",6)).find(s=>s.type==="explicit"&&/^#% to Cold Resistance$/.test(s.text))?.id;
const lr=(await findStats("to Lightning Resistance",6)).find(s=>s.type==="explicit"&&/^#% to Lightning Resistance$/.test(s.text))?.id;
const cnt=await valueItem(L,{category:"accessory.ring",corrupted:false,stats:[{id:life,min:80}],statGroups:[{type:"count",min:3,filters:[{id:fr,min:25},{id:cr,min:25},{id:lr,min:25}]}]},2);
console.log(`\nring [80life + COUNT>=3 of (fire/cold/light res >=25%)]: ${cnt.cheapest?.divines?.toFixed(2)}d (${cnt.liquidity})`);
process.exit(0);
