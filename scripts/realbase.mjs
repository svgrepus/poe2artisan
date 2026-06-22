import { search, fetchListings } from "../src/sources/tradeLive.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
const SPELL="explicit.stat_124131830";
async function show(label, q) {
  const s = await search(L, q);
  console.log(`\n${label}: ${s.total} listings`);
  const f = await fetchListings(s.result.slice(0,6), s.id);
  for (const r of f.result.filter(Boolean)) {
    const p=r.listing?.price;
    console.log(`  ${p?.amount} ${p?.currency} q${r.item?.quality||0}${r.item?.corrupted?" [CORRUPT]":""} | ${(r.item?.explicitMods||[]).map(clean).join(", ")}`);
  }
}
// OLD way (no corrupt/buyout filter) vs NEW (buyout only + not corrupted)
await show("OLD (any)", { category:"accessory.amulet", rarity:"magic", stats:[{id:SPELL,min:3}], sort:"asc" });
await show("NEW (buyout + non-corrupt)", { category:"accessory.amulet", rarity:"magic", stats:[{id:SPELL,min:3}], sort:"asc", buyoutOnly:true, corrupted:false });
process.exit(0);
