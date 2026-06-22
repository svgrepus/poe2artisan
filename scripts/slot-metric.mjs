import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const pk=async(q,re)=>(await findStats(q,15)).find(s=>s.type==="explicit"&&(!re||re.test(s.text)))?.id;
const tR="pseudo.pseudo_total_elemental_resistance", tL="pseudo.pseudo_total_life";
const ms=await pk("increased Movement Speed",/^#% increased Movement Speed$/);
const spirit="explicit.stat_3981240776"; const es=await pk("to maximum Energy Shield",/^\+# to maximum Energy Shield$/);
// boots: movement speed tiers + res+life
for(const m of [25,30,35]){ const v=await valueItem(L,{category:"armour.boots",corrupted:false,stats:[{id:ms,min:m},{id:tR,min:100},{id:tL,min:90}]},2);
  console.log(`boots MS${m}% + res100 + life90: ${v.cheapest?.divines?.toFixed(2)}d (${v.liquidity})`); }
// body: spirit + res + life
for(const sp of [30,50]){ const v=await valueItem(L,{category:"armour.chest",corrupted:false,stats:[{id:spirit,min:sp},{id:tR,min:80},{id:tL,min:120}]},2);
  console.log(`body spirit${sp}+ + res80 + life120: ${v.cheapest?.divines?.toFixed(2)}d (${v.liquidity})`); }
process.exit(0);
