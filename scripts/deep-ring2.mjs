import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
import { currencyRate } from "../src/sources/tradeLive.js";
const L="Runes of Aldur";
const addFire=(await findStats("Adds # to # Fire damage to Attacks",6)).find(s=>s.type==="explicit")?.id;
const life="explicit.stat_3299347043";
const lres=(await findStats("to Lightning Resistance",6)).find(s=>s.type==="explicit"&&/^#% to Lightning Resistance$/.test(s.text))?.id;
console.log("addFire stat:", addFire);
// essence prices (guarantees added fire dmg to attacks)
for(const id of ["essence-of-flames","greater-essence-of-flames","perfect-essence-of-flames"]){
  try{const r=await currencyRate(L,id,"exalted",6);console.log(`  ${id}: ${r.bestRate}/${r.medianRate} ex`);}catch{console.log(`  ${id}: n/a`);}
}
// driver value: ring with high added fire to attacks
const drv=await valueItem(L,{category:"accessory.ring",corrupted:false,stats:[{id:addFire,min:25}]},3);
console.log(`\nring [adds 25+ fire to attacks] alone: ${drv.cheapest?.divines?.toFixed(2)}d (${drv.liquidity})`);
// the COMBO (driver + life + a res) = the real 2-3div target
const combo=await valueItem(L,{category:"accessory.ring",corrupted:false,stats:[{id:addFire,min:25},{id:life,min:70},{id:lres,min:30}]},3);
console.log(`ring [adds fire + 70life + 30lres]: cheapest ${combo.cheapest?.divines?.toFixed(2)}d med ${combo.median?.divines?.toFixed(2)}d (${combo.liquidity})`);
process.exit(0);
