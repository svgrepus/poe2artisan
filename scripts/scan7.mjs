import { search, fetchListings, currencyRate } from "../src/sources/tradeLive.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const spell="explicit.stat_124131830", minion="explicit.stat_2162097452";
// corrupted +4 amulet values (vaal-made) — note: status must allow corrupted, so don't set corrupted:false
for(const [lbl,stat] of [["spell",spell],["minion",minion]]){
  const all=await valueItem(L,{category:"accessory.amulet",stats:[{id:stat,min:4}]},3);
  const nonC=await valueItem(L,{category:"accessory.amulet",corrupted:false,stats:[{id:stat,min:4}]},3);
  console.log(`+4 ${lbl}: ALL(incl corrupt) cheapest ${all.cheapest?.divines?.toFixed(2)}d(${all.liquidity}) | non-corrupt ${nonC.cheapest?.divines?.toFixed(2)}d(${nonC.liquidity})`);
}
const v=await currencyRate(L,"vaal","exalted",6); console.log(`\nvaal orb: ${v.bestRate}/${v.medianRate} ex`);
process.exit(0);
