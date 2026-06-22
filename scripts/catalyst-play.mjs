import { findStats } from "../src/sources/tradeStatic.js";
import { search, fetchListings, currencyRate } from "../src/sources/tradeLive.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
const maxQ = (await findStats("maximum Quality",6)).find(s=>s.type==="explicit");
console.log("max quality stat:", maxQ?.id, maxQ?.text);
// 1) input prices
for (const id of ["sibilant-catalyst","essence-of-the-breach","greater-essence-of-the-breach","perfect-essence-of-the-breach"]) {
  try{ const r=await currencyRate(L,id,"exalted",6); console.log(`  ${id}: ${r.bestRate}/${r.medianRate} ex (best/median)`);}catch{console.log(`  ${id}: n/a`);}
}
// 2) sale of +4 spell amulet WITH the +20% max quality mod (the catalyst-made "shit" ones)
if (maxQ) {
  const s = await search(L, { category:"accessory.amulet", corrupted:false, stats:[{id:"explicit.stat_124131830",min:4},{id:maxQ.id,min:20}], sort:"asc" });
  console.log(`\n+4 spell amulet WITH +20% max quality: ${s.total} listings`);
  const f = await fetchListings(s.result.slice(0,5), s.id);
  for (const r of f.result.filter(Boolean)) console.log(`  ${r.listing?.price?.amount} ${r.listing?.price?.currency} q${r.item?.quality||0} | ${(r.item?.explicitMods||[]).map(clean).join(", ").slice(0,120)}`);
}
process.exit(0);
