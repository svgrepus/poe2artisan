import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const MINION="explicit.stat_2162097452", SPIRIT="explicit.stat_3984865854", PRES="explicit.stat_1798257884";
// salvage: +4 minion + presence% (NO spirit) -- what a failed craft sells for
const salv = await valueItem(L, { category:"weapon.sceptre", corrupted:false, stats:[{id:MINION,min:4},{id:PRES,min:50}] }, 5);
console.log(`SALVAGE (+4 minion + presence%, no spirit): cheapest ${salv.cheapest?.divines?.toFixed(2)}div, median ${salv.median?.divines?.toFixed(2)}div, ${salv.liquidity} listings`);
// also: +4 minion + spirit (no presence) as alt
const alt = await valueItem(L, { category:"weapon.sceptre", corrupted:false, stats:[{id:MINION,min:4},{id:SPIRIT,min:40}] }, 5);
console.log(`ALT (+4 minion + spirit, no presence):     cheapest ${alt.cheapest?.divines?.toFixed(2)}div, median ${alt.median?.divines?.toFixed(2)}div, ${alt.liquidity} listings`);
// cheapest magic +4 minion base (the real floor)
const base = await valueItem(L, { category:"weapon.sceptre", rarity:"magic", corrupted:false, stats:[{id:MINION,min:4}] }, 5);
console.log(`BASE (magic +4 minion):                    cheapest ${base.cheapest?.divines?.toFixed(2)}div, ${base.liquidity} listings`);
process.exit(0);
