import { search, fetchListings } from "../src/sources/tradeLive.js";
const L = "Runes of Aldur";
const SPELL="explicit.stat_124131830";
const clean = s => s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
for (const min of [3,4,5]) {
  const s = await search(L, { category:"accessory.amulet", stats:[{id:SPELL,min}], sort:"asc" });
  console.log(`\n=== amulet, +${min}+ to Level of all Spell Skills: ${s.total} listings ===`);
  if (s.result.length) {
    const f = await fetchListings(s.result.slice(0,3), s.id);
    for (const r of f.result.filter(Boolean)) {
      const p=r.listing?.price;
      console.log(`  ${p?.amount} ${p?.currency} | ${r.item?.typeLine} (q${r.item?.quality||0})`);
      for (const m of (r.item?.explicitMods||[]).filter(x=>/Spell Skills|all Skills/i.test(x))) console.log(`      ${clean(m)}`);
    }
  }
}
process.exit(0);
