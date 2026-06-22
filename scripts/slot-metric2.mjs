import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const pk=async(q,re)=>(await findStats(q,18)).find(s=>s.type==="explicit"&&(!re||re.test(s.text)))?.id;
const tR="pseudo.pseudo_total_elemental_resistance", tL="pseudo.pseudo_total_life";
const esPct=await pk("increased Energy Shield",/^#% increased Energy Shield$/);
const spirit="explicit.stat_3981240776";
// body: high ES% + life + spirit (the real body driver)
for(const e of [100,140]){ const v=await valueItem(L,{category:"armour.chest",corrupted:false,stats:[{id:esPct,min:e},{id:tL,min:100},{id:tR,min:60}]},2);
  console.log(`body ES${e}%+ + life100 + res60: ${v.cheapest?.divines?.toFixed(2)}d (${v.liquidity})`); }
const vsp=await valueItem(L,{category:"armour.chest",corrupted:false,stats:[{id:esPct,min:120},{id:spirit,min:30}]},2);
console.log(`body ES120%+ + spirit30+: ${vsp.cheapest?.divines?.toFixed(2)}d (${vsp.liquidity})`);
// helmet: ES% + life + res
const vh=await valueItem(L,{category:"armour.helmet",corrupted:false,stats:[{id:esPct,min:120},{id:tL,min:90},{id:tR,min:60}]},2);
console.log(`helmet ES120%+ + life90 + res60: ${vh.cheapest?.divines?.toFixed(2)}d (${vh.liquidity})`);
process.exit(0);
