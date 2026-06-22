import { search, fetchListings } from "../src/sources/tradeLive.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
const SPELL="explicit.stat_124131830";
for (const st of ["online","securable"]) {
  const s = await search(L, { category:"accessory.amulet", rarity:"magic", stats:[{id:SPELL,min:3}], sort:"asc", corrupted:false, sanctified:false, status:st });
  console.log(`\nstatus=${st}: ${s.total} listings`);
  const f = await fetchListings(s.result.slice(0,5), s.id);
  for (const r of f.result.filter(Boolean)) console.log(`  ${r.listing?.price?.amount} ${r.listing?.price?.currency} | ${(r.item?.explicitMods||[]).map(clean).join(", ")}`);
}
process.exit(0);
