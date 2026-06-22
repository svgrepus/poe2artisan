import { currencyRate, search, fetchListings } from "../src/sources/tradeLive.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
// try common caster catalyst ids
for (const id of ["caster-catalyst","arcane-catalyst","intrinsic-catalyst","skittering-catalyst"]) {
  try { const r = await currencyRate(L, id, "exalted", 6); if(r.bestRate) console.log(`  ${id}: ${r.bestRate}/${r.medianRate} ex (best/median)`); }
  catch(e){ /* skip */ }
}
// Find a +3 spell amulet that ALSO has good support mods + is q0 (the buy target)
const s = await search(L, { category:"accessory.amulet", stats:[{id:"explicit.stat_124131830",min:3,max:3}], sort:"asc" });
console.log(`\n+3 (exactly) spell amulets: ${s.total} listings. cheapest few (look for q0 + good support mods):`);
const f = await fetchListings(s.result.slice(0,5), s.id);
for (const r of f.result.filter(Boolean)) {
  const p=r.listing?.price;
  console.log(`  ${p?.amount} ${p?.currency} q${r.item?.quality||0} | ${(r.item?.explicitMods||[]).map(clean).join(", ").slice(0,110)}`);
}
process.exit(0);
