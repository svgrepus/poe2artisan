import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const spirit="explicit.stat_3981240776";
const esPct=(await findStats("increased Energy Shield",18)).find(s=>s.type==="explicit"&&/^#% increased Energy Shield$/.test(s.text))?.id;
// body by HIGH spirit (the Spirit Walker driver) at various tiers
for(const sp of [40,50,60]){ const v=await valueItem(L,{category:"armour.chest",corrupted:false,stats:[{id:spirit,min:sp}]},2);
  console.log(`body +${sp} Spirit (alone): ${v.cheapest?.divines?.toFixed(2)}d (${v.liquidity})`); }
const combo=await valueItem(L,{category:"armour.chest",corrupted:false,stats:[{id:spirit,min:50},{id:esPct,min:120}]},2);
console.log(`body +50 Spirit + ES120%: ${combo.cheapest?.divines?.toFixed(2)}d (${combo.liquidity})`);
process.exit(0);
