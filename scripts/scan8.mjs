import { currencyRate } from "../src/sources/tradeLive.js";
import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
// A) desecration omen prices (for minion craft cost)
for(const id of ["omen-of-the-blackblooded","omen-of-light","omen-of-sinistral-necromancy","omen-of-dextral-necromancy","omen-of-amelioration"]){
  try{const r=await currencyRate(L,id,"exalted",5);console.log(`${id.padEnd(30)} ${r.bestRate}/${r.medianRate} ex`);}catch{console.log(`${id}: n/a`);}
}
// B) essence-slam staple: gloves with added fire dmg + attack speed (essence of flames target)
const aspd=(await findStats("increased Attack Speed",8)).find(s=>s.type==="explicit")?.id;
const addFire=(await findStats("Adds # to # Fire damage to Attacks",6)).find(s=>s.type==="explicit")?.id;
if(aspd&&addFire){
  const v=await valueItem(L,{category:"armour.gloves",corrupted:false,stats:[{id:addFire,min:20},{id:aspd,min:12}]},3);
  console.log(`\ngloves [added fire + 12% atkspd]: cheapest ${v.cheapest?.divines?.toFixed(2)}d, median ${v.median?.divines?.toFixed(2)}d (${v.liquidity} lst)`);
}
process.exit(0);
