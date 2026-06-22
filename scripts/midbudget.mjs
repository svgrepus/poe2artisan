import { search, fetchListings } from "../src/sources/tradeLive.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
// Scan 3-4 div securable items in the highest-demand slots; dump mods to find craftable patterns.
for (const [label,cat] of [["RING","accessory.ring"],["AMULET","accessory.amulet"],["SCEPTRE (minion)","weapon.sceptre"]]) {
  const s = await search(L, { category:cat, minPrice:3, maxPrice:4, priceCurrency:"divine", corrupted:false, sort:"asc" });
  console.log(`\n===== ${label}: ${s.total} listings in 3-4 div band =====`);
  const f = await fetchListings(s.result.slice(0,4), s.id);
  for (const r of f.result.filter(Boolean)) {
    console.log(`  ${r.listing?.price?.amount} ${r.listing?.price?.currency} | ${r.item?.rarity||""} ${r.item?.typeLine} (ilvl ${r.item?.ilvl})`);
    for (const m of (r.item?.explicitMods||[])) console.log(`      ${clean(m)}`);
  }
}
process.exit(0);
