import { search, fetchListings } from "../src/sources/tradeLive.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
for (const [label,cat] of [["RING","accessory.ring"],["BELT","accessory.belt"],["GLOVES","armour.gloves"],["BOOTS","armour.boots"],["HELMET","armour.helmet"],["BODY","armour.chest"]]) {
  try {
    const s = await search(L, { category:cat, minPrice:2, maxPrice:4, priceCurrency:"divine", corrupted:false, sort:"asc" });
    console.log(`\n===== ${label}: ${s.total} listings 2-4div =====`);
    const f = await fetchListings(s.result.slice(0,4), s.id);
    for (const r of f.result.filter(Boolean)) {
      console.log(`  ${r.listing?.price?.amount}${r.listing?.price?.currency?.[0]} ${r.item?.typeLine}(i${r.item?.ilvl})`);
      for (const m of (r.item?.explicitMods||[])) console.log(`     ${clean(m)}`);
    }
  } catch(e){ console.log(`${label}: err ${e.message.slice(0,40)}`); }
}
process.exit(0);
