import { search, fetchListings, currencyRate } from "../src/sources/tradeLive.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
const MINION="explicit.stat_2162097452", SPIRIT="explicit.stat_3984865854", PRES="explicit.stat_1798257884";
// 1) BASE: cheapest sceptre that already has +4 minion (any rarity, non-corrupt, securable)
for (const rar of ["magic","rare"]) {
  const s = await search(L, { category:"weapon.sceptre", rarity:rar, corrupted:false, stats:[{id:MINION,min:4}], sort:"asc" });
  console.log(`\n${rar} sceptre w/ +4 minion: ${s.total} listings`);
  const f = await fetchListings(s.result.slice(0,4), s.id);
  for (const r of f.result.filter(Boolean)) console.log(`  ${r.listing?.price?.amount} ${r.listing?.price?.currency} (ilvl${r.item?.ilvl}) | ${(r.item?.explicitMods||[]).map(clean).join(", ")}`);
}
// 2) SALE: the finished +4 minion + spirit + presence combo
const sale = await valueItem(L, { category:"weapon.sceptre", corrupted:false, stats:[{id:MINION,min:4},{id:SPIRIT,min:40},{id:PRES,min:50}] }, 5);
console.log(`\nSALE (finished combo): cheapest ${sale.cheapest?.divines?.toFixed(2)}div, median ${sale.median?.divines?.toFixed(2)}div, ${sale.liquidity} listings`);
// 3) craft input prices
for (const id of ["essence-of-command","greater-essence-of-command","regal","exalted","greater-exalted-orb","perfect-exalted-orb"]) {
  try { const r=await currencyRate(L,id,"exalted",6); if(r.bestRate) console.log(`  ${id}: ${r.bestRate}/${r.medianRate} ex`); } catch{}
}
process.exit(0);
